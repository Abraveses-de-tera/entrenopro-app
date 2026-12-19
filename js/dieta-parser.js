// =============================================================================
// CGM PERFORMANCE · PARSER DE DIETAS DESDE PDF (EXCLUSIVO ADMIN · pdf.js)
// Extrae texto respetando coordenadas (x, y) y convierte a JSON editable.
// =============================================================================

(function(global) {
  'use strict';

  if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.js';
  }

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function limpiarLinea(str) {
    return String(str || '')
      .replace(/^[\u2022\u25CF\u25AA\u25E6\-\*·•]\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function extraerLineasPdf(archivo) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('La librería PDF.js no está disponible.');
    }
    var buf = await archivo.arrayBuffer();
    var doc = await pdfjsLib.getDocument({ data: buf }).promise;
    var todasLineas = [];

    for (var p = 1; p <= doc.numPages; p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var items = (content.items || []).filter(function(it) {
        return it && typeof it.str === 'string' && it.str.trim() !== '';
      });

      // Agrupar por coordenada Y con tolerancia (4.5px) respetando orden de lectura
      var filas = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var tx = it.transform || [1, 0, 0, 1, 0, 0];
        var x = tx[4] || 0;
        var y = tx[5] || 0;
        var w = it.width || 0;
        var filaEncontrada = null;
        for (var r = 0; r < filas.length; r++) {
          if (Math.abs(filas[r].y - y) <= 4.5) {
            filaEncontrada = filas[r];
            break;
          }
        }
        if (!filaEncontrada) {
          filaEncontrada = { y: y, partes: [] };
          filas.push(filaEncontrada);
        }
        filaEncontrada.partes.push({ x: x, w: w, str: it.str });
      }

      filas.sort(function(a, b) { return b.y - a.y; });
      for (var f = 0; f < filas.length; f++) {
        var partes = filas[f].partes.sort(function(a, b) { return a.x - b.x; });
        var linea = '';
        for (var k = 0; k < partes.length; k++) {
          if (k > 0) {
            var prev = partes[k - 1];
            var gap = partes[k].x - (prev.x + prev.w);
            if (gap > 2 && !/\s$/.test(linea) && !/^\s/.test(partes[k].str)) {
              linea += ' ';
            }
          }
          linea += partes[k].str;
        }
        var txt = linea.replace(/\s+/g, ' ').trim();
        if (txt) todasLineas.push(txt);
      }
    }
    return todasLineas;
  }

  function esCabeceraSuplementacion(lnNorm) {
    return /^(suplementacion|suplementos|plan de suplementacion)(\b|:)/.test(lnNorm);
  }

  function esMomentoSuplemento(lnNorm) {
    return /^(en ayunas|ayunas|al levantarse|desayuno|pre[\s-]*entreno|antes de entrenar|intra[\s-]*entreno|durante el entreno|post[\s-]*entreno|despues de entrenar|comida principal|almuerzo|merienda|cena|antes de dormir|por la noche|noche|toma diaria|diario)(\b|:)/.test(lnNorm);
  }

  function esCabeceraComida(lnRaw, lnNorm) {
    if (/^comida\s*\d+/.test(lnNorm)) return true;
    if (/^(desayuno|media manana|almuerzo|merienda|post[\s-]*entreno|cena|recena)(\s*[-–—:]\s*.+)?$/.test(lnNorm) && lnRaw.length <= 65) return true;
    return false;
  }

  function esCabeceraOpcion(lnNorm) {
    return /^(opcion|op\.?)\s*\d+(\b|:|-)/.test(lnNorm);
  }

  function esCabeceraNotas(lnNorm) {
    return /^(notas?|observaciones?|recomendaciones?|importante|hidratacion|recordatorios?)(\b|:)/.test(lnNorm);
  }

  function detectarTituloDieta(lineas, nombreArchivo) {
    for (var i = 0; i < Math.min(4, lineas.length); i++) {
      var n = norm(lineas[i]);
      if (n.indexOf('plan nutricional') !== -1 || n.indexOf('dieta') !== -1 || n.indexOf('nutricion') !== -1) {
        return lineas[i].slice(0, 110);
      }
    }
    var base = String(nombreArchivo || 'Plan Nutricional CGM')
      .replace(/\.pdf$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    return base ? base.slice(0, 110) : 'Plan Nutricional CGM';
  }

  function detectarMetaAgua(textoCompleto) {
    var m = String(textoCompleto || '').match(/(\d+(?:[.,]\d+)?)\s*(?:l|litros?)\s*(?:de\s*)?(?:agua|hidrataci[oó]n)/i);
    if (!m) return 3;
    var val = parseFloat(m[1].replace(',', '.'));
    if (isNaN(val) || val < 0.5 || val > 12) return 3;
    return Math.round(val * 10) / 10;
  }

  function parsearLineasADieta(lineas, nombreArchivo) {
    var advertencias = [];
    var seccion = 'inicio'; // inicio | suple | comidas | notas
    var suplementacion = [];
    var comidas = [];
    var notas = [];

    var supActual = null;
    var comidaActual = null;
    var opcionActual = null;

    function asegurarSup(momento) {
      supActual = { momento: limpiarLinea(momento).replace(/:$/, ''), items: [] };
      suplementacion.push(supActual);
    }

    function asegurarComida(nombre) {
      comidaActual = { orden: comidas.length + 1, nombre: limpiarLinea(nombre).replace(/:$/, ''), opciones: [] };
      comidas.push(comidaActual);
      opcionActual = null;
    }

    function asegurarOpcion(titulo) {
      if (!comidaActual) asegurarComida('Comida ' + (comidas.length + 1));
      opcionActual = { titulo: limpiarLinea(titulo).replace(/:$/, ''), items: [] };
      comidaActual.opciones.push(opcionActual);
    }

    for (var i = 0; i < lineas.length; i++) {
      var raw = lineas[i];
      var lnNorm = norm(raw);
      if (!lnNorm || /^p[aá]gina\s+\d+/.test(lnNorm) || /^cgm\s*performance$/.test(lnNorm)) continue;

      if (esCabeceraNotas(lnNorm)) {
        seccion = 'notas';
        var restoNota = raw.replace(/^[^:]+:/, '').trim();
        if (restoNota && norm(restoNota) !== lnNorm) notas.push(limpiarLinea(restoNota));
        continue;
      }

      if (esCabeceraSuplementacion(lnNorm)) {
        seccion = 'suple';
        supActual = null;
        continue;
      }

      if (esCabeceraComida(raw, lnNorm)) {
        seccion = 'comidas';
        asegurarComida(raw);
        continue;
      }

      if (esCabeceraOpcion(lnNorm) && (seccion === 'comidas' || comidas.length > 0 || seccion === 'inicio')) {
        seccion = 'comidas';
        var dosPuntosOp = raw.indexOf(':');
        if (dosPuntosOp !== -1 && raw.slice(dosPuntosOp + 1).trim()) {
          asegurarOpcion(raw.slice(0, dosPuntosOp).trim());
          opcionActual.items.push(limpiarLinea(raw.slice(dosPuntosOp + 1)));
        } else {
          asegurarOpcion(raw);
        }
        continue;
      }

      if (seccion === 'suple') {
        if (esMomentoSuplemento(lnNorm)) {
          var idxColon = raw.indexOf(':');
          if (idxColon !== -1 && raw.slice(idxColon + 1).trim()) {
            asegurarSup(raw.slice(0, idxColon));
            supActual.items.push(limpiarLinea(raw.slice(idxColon + 1)));
          } else {
            asegurarSup(raw);
          }
        } else {
          if (!supActual) asegurarSup('Suplementación diaria');
          var itemSup = limpiarLinea(raw);
          if (itemSup) supActual.items.push(itemSup);
        }
        continue;
      }

      if (seccion === 'comidas') {
        if (!opcionActual) asegurarOpcion('Opción 1');
        var itemCom = limpiarLinea(raw);
        if (itemCom) opcionActual.items.push(itemCom);
        continue;
      }

      if (seccion === 'notas') {
        var itemNota = limpiarLinea(raw);
        if (itemNota) notas.push(itemNota);
        continue;
      }

      // Si estamos en 'inicio' y aparece un momento de suplemento antes de la primera comida
      if (esMomentoSuplemento(lnNorm) && raw.indexOf(':') !== -1) {
        seccion = 'suple';
        var colonI = raw.indexOf(':');
        asegurarSup(raw.slice(0, colonI));
        if (raw.slice(colonI + 1).trim()) supActual.items.push(limpiarLinea(raw.slice(colonI + 1)));
      }
    }

    // Limpiar bloques vacíos
    suplementacion = suplementacion.filter(function(s) { return s.items.length > 0; });
    comidas.forEach(function(c) {
      if (c.opciones.length === 0) c.opciones.push({ titulo: 'Opción 1', items: [] });
    });

    if (comidas.length === 0) {
      advertencias.push('No se detectaron bloques "Comida X" automáticamente. Puedes añadirlos manualmente o revisar el texto extraído.');
      comidas.push({ orden: 1, nombre: 'Comida 1', opciones: [{ titulo: 'Opción 1', items: [] }] });
    }
    if (suplementacion.length === 0) {
      advertencias.push('No se detectó sección de suplementación (puedes añadirla abajo si la dieta lleva suplementos).');
    }

    var dietaBase = {
      titulo: detectarTituloDieta(lineas, nombreArchivo),
      pdfNombre: String(nombreArchivo || '').slice(0, 160),
      metaAguaLitros: detectarMetaAgua(lineas.join(' ')),
      restricciones: [],
      suplementacion: suplementacion,
      comidas: comidas,
      notas: notas,
      resumenCambios: ''
    };

    var normalizada = global.CGM_DIETAS ? global.CGM_DIETAS.normalizarDieta(dietaBase, '') : dietaBase;
    return {
      dieta: normalizada,
      textoCrudo: lineas.join('\n'),
      advertencias: advertencias
    };
  }

  async function parsearPdfDieta(archivo) {
    if (!archivo) throw new Error('Selecciona un archivo PDF válido.');
    var lineas = await extraerLineasPdf(archivo);
    if (!lineas || lineas.length === 0) {
      throw new Error('El PDF no contiene texto seleccionable (puede ser una imagen escaneada).');
    }
    return parsearLineasADieta(lineas, archivo.name);
  }

  global.CGM_DIETA_PARSER = {
    parsear: parsearPdfDieta,
    parsearLineasADieta: parsearLineasADieta
  };

})(typeof window !== 'undefined' ? window : this);
