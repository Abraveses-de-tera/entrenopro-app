// =============================================================================
// CGM PERFORMANCE · PARSER ESPACIAL DE DIETAS DESDE PDF (EXCLUSIVO ADMIN · pdf.js)
// Reconstruye columnas reales usando coordenadas (x, y) de item.transform,
// fusiona cabeceras de comida en 2 líneas y descarta bloques/opciones vacías.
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
      .replace(/^[\u2022\u25CF\u25AA\u25E6\u2013\u2014\-\*·•]+\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function esSoloViñeta(str) {
    return /^[\u2022\u25CF\u25AA\u25E6\-\*·•\s]+$/.test(String(str || ''));
  }

  // Ruido y cabeceras generales que NUNCA deben convertirse en suplementos o comidas
  function esRuidoGeneral(lnNorm) {
    if (!lnNorm) return true;
    if (/^p[aá]gina\s+\d+(\s*(\/|de)\s*\d+)?$/.test(lnNorm)) return true;
    if (/^cgm(\s*performance)?$/.test(lnNorm)) return true;
    if (/^carlos\s+grana(\s*[-·]\s*cgm.*)?$/.test(lnNorm)) return true;
    if (/^(diaria|diario|toma diaria|pauta diaria)$/.test(lnNorm)) return true;
    if (/^plan\s+nutricional(\s+cgm)?$/.test(lnNorm)) return true;
    if (/^suplementacion(\s+diaria)?$/.test(lnNorm)) return true;
    if (/^suplementos(\s+diarios?)?$/.test(lnNorm)) return true;
    if (/^nutricion(\s+y\s+suplementacion)?$/.test(lnNorm)) return true;
    if (/^metodo\s+cgm/.test(lnNorm)) return true;
    return false;
  }

  function esCabeceraSuplementacion(lnNorm) {
    return /^(suplementacion(\s+diaria)?|suplementos(\s+diarios?)?|plan de suplementacion)(\b|:)/.test(lnNorm);
  }

  function esMomentoSuplemento(lnNorm) {
    // Excluir explícitamente palabras genéricas como "diaria", "suplementacion diaria"
    if (esRuidoGeneral(lnNorm)) return false;
    return /^(en ayunas|ayunas|al levantarse|pre[\s-]*entreno|antes de entrenar|intra[\s-]*entreno|durante el entreno|post[\s-]*entreno|despues de entrenar|antes de dormir|al acostarse|por la noche|noche|con el desayuno|en el desayuno|con la comida|comida principal|con la cena|almuerzo|merienda|desayuno|cena)(\b|:)/.test(lnNorm);
  }

  function esCabeceraComidaNumerada(lnNorm) {
    return /^comida\s*\d+(\b|[-–—:·])/.test(lnNorm);
  }

  function esSubtituloComida(lnRaw, lnNorm) {
    if (!lnNorm || lnRaw.length > 42) return false;
    if (esCabeceraOpcion(lnNorm) || esMomentoSuplementoSoloCabecera(lnNorm) && /^(en ayunas|intra|pre[\s-]*entreno|antes de dormir)/.test(lnNorm)) return false;
    return /^(desayuno|media\s*manana|almuerzo|comida(\s+principal)?|merienda|post[\s-]*entreno|pre[\s-]*entreno|cena|recena|tarde|noche|media\s*tarde|snack)(\s*[-–—:]\s*.+)?$/.test(lnNorm);
  }

  function esMomentoSuplementoSoloCabecera(lnNorm) {
    if (!esMomentoSuplemento(lnNorm)) return false;
    var sinColon = lnNorm.replace(/:\s*$/, '').trim();
    return sinColon.length <= 34;
  }

  function esCabeceraComida(lnRaw, lnNorm) {
    if (esCabeceraComidaNumerada(lnNorm)) return true;
    if (esSubtituloComida(lnRaw, lnNorm) && lnRaw.length <= 42) return true;
    return false;
  }

  function esCabeceraOpcion(lnNorm) {
    return /^(opcion|op\.?)\s*\d+(\b|:|-|·)/.test(lnNorm);
  }

  function esCabeceraNotas(lnNorm) {
    return /^(notas?(\s+importantes?|\s+generales?|\s+del\s+entrenador)?|observaciones?|recomendaciones?(\s+generales?)?|importante|recordatorios?)(\b|:)/.test(lnNorm);
  }

  function formatearNombreComida(cabecera, subtitulo) {
    var cab = limpiarLinea(cabecera).replace(/:$/, '').trim();
    if (!subtitulo) return cab;
    var sub = limpiarLinea(subtitulo).replace(/:$/, '').trim();
    if (!sub || norm(cab).indexOf(norm(sub)) !== -1) return cab;
    return cab + ' · ' + sub;
  }

  function detectarTituloDieta(lineas, nombreArchivo) {
    for (var i = 0; i < Math.min(5, lineas.length); i++) {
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

  // Agrupa fragmentos de una misma página en filas Y y dentro de cada fila
  // mantiene CELDAS SEPARADAS cuando hay un hueco horizontal de columna (> gapCol).
  function construirFilasEspaciales(items, pageNum) {
    var limpios = (items || []).filter(function(it) {
      return it && typeof it.str === 'string' && it.str.trim() !== '';
    });

    var filas = [];
    for (var i = 0; i < limpios.length; i++) {
      var it = limpios[i];
      var tx = it.transform || [1, 0, 0, 1, 0, 0];
      var x = Number(tx[4]) || 0;
      var y = Number(tx[5]) || 0;
      var fontSize = Math.max(Math.abs(Number(tx[0]) || 0), Math.abs(Number(tx[3]) || 0), Number(it.height) || 10);
      var w = Number(it.width) || 0;

      var filaEnc = null;
      for (var r = 0; r < filas.length; r++) {
        if (Math.abs(filas[r].y - y) <= Math.max(4, fontSize * 0.42)) {
          filaEnc = filas[r];
          break;
        }
      }
      if (!filaEnc) {
        filaEnc = { page: pageNum, y: y, fontSize: fontSize, partes: [] };
        filas.push(filaEnc);
      } else {
        filaEnc.fontSize = Math.max(filaEnc.fontSize, fontSize);
      }
      filaEnc.partes.push({ x: x, endX: x + w, w: w, y: y, fontSize: fontSize, str: it.str });
    }

    // De arriba a abajo dentro de la página
    filas.sort(function(a, b) { return b.y - a.y; });

    return filas.map(function(fila) {
      var partes = fila.partes.sort(function(a, b) { return a.x - b.x; });
      // Umbral para distinguir espacio entre palabras vs hueco entre columnas
      var umbralCol = Math.max(14, fila.fontSize * 1.5);
      var celdas = [];
      for (var k = 0; k < partes.length; k++) {
        var pt = partes[k];
        if (esSoloViñeta(pt.str) && k + 1 < partes.length) {
          // Si una viñeta está justo al lado del texto, no la aislamos como celda
          var nextPt = partes[k + 1];
          if (nextPt.x - pt.endX <= umbralCol * 1.2) continue;
        }
        if (celdas.length === 0) {
          celdas.push({
            page: fila.page,
            y: fila.y,
            x: pt.x,
            endX: pt.endX,
            w: pt.w,
            centerX: pt.x + pt.w / 2,
            str: pt.str
          });
          continue;
        }
        var prev = celdas[celdas.length - 1];
        var gap = pt.x - prev.endX;
        if (gap <= umbralCol) {
          var sep = (gap > 1.8 && !/\s$/.test(prev.str) && !/^\s/.test(pt.str)) ? ' ' : '';
          prev.str = prev.str + sep + pt.str;
          prev.endX = Math.max(prev.endX, pt.endX);
          prev.w = prev.endX - prev.x;
          prev.centerX = prev.x + prev.w / 2;
        } else {
          celdas.push({
            page: fila.page,
            y: fila.y,
            x: pt.x,
            endX: pt.endX,
            w: pt.w,
            centerX: pt.x + pt.w / 2,
            str: pt.str
          });
        }
      }

      celdas = celdas.map(function(c) {
        c.str = c.str.replace(/\s+/g, ' ').trim();
        return c;
      }).filter(function(c) { return c.str !== ''; });

      var textoFila = celdas.map(function(c) { return c.str; }).join('   ').trim();
      return {
        page: fila.page,
        y: fila.y,
        fontSize: fila.fontSize,
        celdas: celdas,
        texto: textoFila
      };
    }).filter(function(f) { return f.celdas.length > 0; });
  }

  async function extraerFilasEspacialesPdf(archivo) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('La librería PDF.js no está disponible.');
    }
    var buf = await archivo.arrayBuffer();
    var doc = await pdfjsLib.getDocument({ data: buf }).promise;
    var todasFilas = [];
    for (var p = 1; p <= doc.numPages; p++) {
      var page = await doc.getPage(p);
      var content = await page.getTextContent();
      var filasPag = construirFilasEspaciales(content.items || [], p);
      for (var i = 0; i < filasPag.length; i++) {
        todasFilas.push(filasPag[i]);
      }
    }
    return { filas: todasFilas, numPaginas: doc.numPages };
  }

  // Calcula los límites horizontales [minX, maxX) entre columnas detectadas por sus cabeceras.
  function construirRangosColumnas(cabeceras) {
    var ordenadas = cabeceras.slice().sort(function(a, b) { return a.centerX - b.centerX; });
    var rangos = [];
    for (var i = 0; i < ordenadas.length; i++) {
      var prev = ordenadas[i - 1];
      var curr = ordenadas[i];
      var next = ordenadas[i + 1];
      var minX = prev ? (prev.centerX + curr.centerX) / 2 : -Infinity;
      var maxX = next ? (curr.centerX + next.centerX) / 2 : Infinity;
      rangos.push({
        titulo: limpiarLinea(curr.titulo).replace(/:$/, ''),
        x: curr.x,
        centerX: curr.centerX,
        minX: minX,
        maxX: maxX,
        items: []
      });
    }
    return rangos;
  }

  function encontrarColumnaParaCelda(celda, rangos) {
    if (!rangos || rangos.length === 0) return -1;
    if (rangos.length === 1) return 0;
    // Usamos el inicio de la celda ligeramente desplazado (+12px máx) para tolerar
    // tarjetas con cabecera centrada y texto alineado a la izquierda.
    var puntoX = celda.x + Math.min(18, Math.max(0, celda.w * 0.12));
    for (var i = 0; i < rangos.length; i++) {
      if (puntoX >= rangos[i].minX && puntoX < rangos[i].maxX) return i;
    }
    // Fallback por distancia al centro más cercano
    var mejorIdx = 0;
    var mejorDist = Math.abs(celda.centerX - rangos[0].centerX);
    for (var j = 1; j < rangos.length; j++) {
      var d = Math.abs(celda.centerX - rangos[j].centerX);
      if (d < mejorDist) { mejorDist = d; mejorIdx = j; }
    }
    return mejorIdx;
  }

  // Reconstruye un grupo de filas en columnas independientes (1, 2, 3, 4+ columnas).
  function extraerGruposPorColumnas(filasBloque, fnEsCabeceraCol) {
    var gruposResultado = [];
    var rangosActivos = null;

    function volcarGrupoActual() {
      if (!rangosActivos) return;
      for (var i = 0; i < rangosActivos.length; i++) {
        // Ordenar cada columna estrictamente de arriba a abajo (por página y luego Y desc)
        var crudos = rangosActivos[i].items.slice().sort(function(a, b) {
          if (a.page !== b.page) return a.page - b.page;
          if (Math.abs(b.y - a.y) > 2) return b.y - a.y;
          return a.x - b.x;
        });
        var textos = [];
        for (var k = 0; k < crudos.length; k++) {
          var t = limpiarLinea(crudos[k].str);
          if (!t || esSoloViñeta(t) || esRuidoGeneral(norm(t))) continue;
          textos.push(t);
        }
        gruposResultado.push({
          titulo: rangosActivos[i].titulo,
          items: textos
        });
      }
      rangosActivos = null;
    }

    for (var r = 0; r < filasBloque.length; r++) {
      var fila = filasBloque[r];
      var cabecerasFila = [];
      for (var c = 0; c < fila.celdas.length; c++) {
        var cel = fila.celdas[c];
        var celNorm = norm(cel.str);
        if (fnEsCabeceraCol(cel.str, celNorm)) {
          cabecerasFila.push({
            titulo: cel.str,
            x: cel.x,
            centerX: cel.centerX,
            endX: cel.endX
          });
        }
      }

      if (cabecerasFila.length >= 2) {
        // Nueva fila con múltiples columnas (ej. "OPCIÓN 1 | OPCIÓN 2 | OPCIÓN 3" o
        // "EN AYUNAS | INTRA-ENTRENO | ANTES DE DORMIR")
        volcarGrupoActual();
        rangosActivos = construirRangosColumnas(cabecerasFila);

        // Si alguna celda NO cabecera está en la misma fila (raro), asignarla
        if (fila.celdas.length > cabecerasFila.length) {
          for (var c2 = 0; c2 < fila.celdas.length; c2++) {
            var cel2 = fila.celdas[c2];
            if (fnEsCabeceraCol(cel2.str, norm(cel2.str))) continue;
            var colIdx2 = encontrarColumnaParaCelda(cel2, rangosActivos);
            if (colIdx2 >= 0) rangosActivos[colIdx2].items.push(cel2);
          }
        }
        continue;
      }

      if (cabecerasFila.length === 1) {
        // Una única cabecera en esta fila (formato 1 columna o "Opción X: item")
        var unica = cabecerasFila[0];
        var celSolo = fila.celdas.filter(function(x) { return fnEsCabeceraCol(x.str, norm(x.str)); })[0];
        var dosPuntos = unica.titulo.indexOf(':');
        if (rangosActivos && rangosActivos.length >= 2) {
          // ¿Estamos viendo otra cabecera de columna que cayó ligeramente desfasada en Y?
          // Si ya tenemos ítems en alguna columna, cerramos el grupo anterior.
          var yaHayItems = rangosActivos.some(function(g) { return g.items.length > 0; });
          if (yaHayItems) {
            volcarGrupoActual();
          } else {
            // Añadir a las cabeceras del mismo bloque (tolerancia de desfase vertical entre títulos)
            var existentes = rangosActivos.map(function(g) {
              return { titulo: g.titulo, x: g.x, centerX: g.centerX };
            });
            existentes.push({ titulo: unica.titulo, x: unica.x, centerX: unica.centerX });
            rangosActivos = construirRangosColumnas(existentes);
            continue;
          }
        } else {
          volcarGrupoActual();
        }

        if (dosPuntos !== -1 && unica.titulo.slice(dosPuntos + 1).trim()) {
          rangosActivos = construirRangosColumnas([{
            titulo: unica.titulo.slice(0, dosPuntos).trim(),
            x: unica.x,
            centerX: unica.centerX
          }]);
          rangosActivos[0].items.push({
            page: fila.page,
            y: fila.y,
            x: unica.x,
            str: unica.titulo.slice(dosPuntos + 1).trim()
          });
        } else {
          rangosActivos = construirRangosColumnas([unica]);
          // Si la misma fila tiene celdas extra a la derecha, añadirlas a esa cabecera
          for (var cx = 0; cx < fila.celdas.length; cx++) {
            if (fila.celdas[cx] === celSolo) continue;
            rangosActivos[0].items.push(fila.celdas[cx]);
          }
        }
        continue;
      }

      // Fila normal de contenido (ingredientes / suplementos)
      if (!rangosActivos) {
        // Si no había cabecera explícita en el bloque, agrupar en 1 columna por defecto
        rangosActivos = [{
          titulo: '',
          x: 0,
          centerX: 0,
          minX: -Infinity,
          maxX: Infinity,
          items: []
        }];
      }

      for (var j = 0; j < fila.celdas.length; j++) {
        var celItem = fila.celdas[j];
        var celItemNorm = norm(celItem.str);
        if (!celItemNorm || esSoloViñeta(celItem.str) || esRuidoGeneral(celItemNorm)) continue;
        var colIdx = encontrarColumnaParaCelda(celItem, rangosActivos);
        if (colIdx >= 0) rangosActivos[colIdx].items.push(celItem);
      }
    }

    volcarGrupoActual();
    return gruposResultado;
  }

  function parsearFilasEspacialesADieta(filas, nombreArchivo) {
    var advertencias = [];
    var suplementacion = [];
    var comidas = [];
    var notas = [];

    var lineasCrudas = filas.map(function(f) { return f.texto; });
    var bloques = []; // { tipo: 'suple' | 'comida' | 'notas', titulo, filas: [] }
    var bloqueActual = null;

    function abrirBloque(tipo, titulo) {
      bloqueActual = { tipo: tipo, titulo: titulo || '', filas: [] };
      bloques.push(bloqueActual);
    }

    for (var i = 0; i < filas.length; i++) {
      var fila = filas[i];
      var txtLimpio = fila.celdas.map(function(c) { return c.str; }).join(' ').replace(/\s+/g, ' ').trim();
      var filaNorm = norm(txtLimpio);

      if (!filaNorm) continue;

      // 1) Cabecera de Notas
      if (esCabeceraNotas(filaNorm)) {
        abrirBloque('notas', 'Notas');
        var restoNota = txtLimpio.replace(/^[^:]+:/, '').trim();
        if (restoNota && norm(restoNota) !== filaNorm && !esRuidoGeneral(norm(restoNota))) {
          bloqueActual.filas.push({
            page: fila.page,
            y: fila.y,
            celdas: [{ page: fila.page, y: fila.y, x: 0, endX: 0, w: 0, centerX: 0, str: restoNota }],
            texto: restoNota
          });
        }
        continue;
      }

      // 2) Cabecera general de Suplementación ("SUPLEMENTACIÓN", "Suplementación diaria", etc.)
      if (esCabeceraSuplementacion(filaNorm)) {
        abrirBloque('suple', 'Suplementación');
        continue;
      }

      // 3) Cabecera de Comida numerada ("COMIDA 1", "COMIDA 2 - ALMUERZO", etc.)
      if (esCabeceraComidaNumerada(filaNorm)) {
        var tituloComida = txtLimpio;
        // Fusionar subtítulo en la línea inmediatamente siguiente si es corto ("Desayuno", "Media mañana", etc.)
        if (i + 1 < filas.length) {
          var sig = filas[i + 1];
          var sigTxt = sig.celdas.map(function(c) { return c.str; }).join(' ').replace(/\s+/g, ' ').trim();
          var sigNorm = norm(sigTxt);
          var sigTieneCabOp = sig.celdas.some(function(c) { return esCabeceraOpcion(norm(c.str)); });
          if (!sigTieneCabOp && esSubtituloComida(sigTxt, sigNorm)) {
            tituloComida = formatearNombreComida(txtLimpio, sigTxt);
            i++; // Consumir el subtítulo para no crear comida duplicada
          }
        }
        abrirBloque('comida', tituloComida);
        continue;
      }

      // 4) Cabecera de comida no numerada (solo fuera de Suplementación/Notas,
      // o cuando aparece como subtítulo de una COMIDA X vacía recién abierta)
      if ((!bloqueActual || bloqueActual.tipo === 'comida') &&
          fila.celdas.length === 1 &&
          esSubtituloComida(txtLimpio, filaNorm)) {
        if (bloqueActual && bloqueActual.tipo === 'comida' && bloqueActual.filas.length === 0 && norm(bloqueActual.titulo).indexOf(filaNorm) === -1) {
          bloqueActual.titulo = formatearNombreComida(bloqueActual.titulo, txtLimpio);
        } else {
          abrirBloque('comida', txtLimpio);
        }
        continue;
      }

      // 5) Si aún no hay bloque y vemos cabeceras de momento de suplemento (ej. "EN AYUNAS  INTRA-ENTRENO")
      if (!bloqueActual) {
        var tieneMomentos = fila.celdas.some(function(c) { return esMomentoSuplementoSoloCabecera(norm(c.str)); });
        var tieneOpciones = fila.celdas.some(function(c) { return esCabeceraOpcion(norm(c.str)); });
        if (tieneMomentos && !tieneOpciones) {
          abrirBloque('suple', 'Suplementación');
          bloqueActual.filas.push(fila);
        } else if (tieneOpciones) {
          abrirBloque('comida', 'Comida 1');
          bloqueActual.filas.push(fila);
        }
        continue;
      }

      // 6) Ignorar ruido general (ej. "Diaria", "CGM Performance", "Página 1")
      if (fila.celdas.length === 1 && esRuidoGeneral(filaNorm)) {
        continue;
      }

      // 7) Si estábamos en Suplementación y aparece una fila de "OPCIÓN 1 / OPCIÓN 2", cambiar a comida
      if (bloqueActual.tipo === 'suple' && fila.celdas.some(function(c) { return esCabeceraOpcion(norm(c.str)); })) {
        abrirBloque('comida', 'Comida 1');
      }

      bloqueActual.filas.push(fila);
    }

    // Procesar cada bloque con reconstrucción espacial por columnas
    for (var b = 0; b < bloques.length; b++) {
      var blk = bloques[b];
      if (blk.tipo === 'suple') {
        var gruposSup = extraerGruposPorColumnas(blk.filas, function(raw, n) {
          return esMomentoSuplementoSoloCabecera(n);
        });
        for (var gs = 0; gs < gruposSup.length; gs++) {
          var gSup = gruposSup[gs];
          var mom = limpiarLinea(gSup.titulo || '').replace(/:$/, '').trim();
          var itemsSup = (gSup.items || []).filter(function(x) { return !esRuidoGeneral(norm(x)); });
          if (!mom || esRuidoGeneral(norm(mom)) || itemsSup.length === 0) continue;
          suplementacion.push({ momento: mom, items: itemsSup });
        }
      } else if (blk.tipo === 'comida') {
        var gruposOp = extraerGruposPorColumnas(blk.filas, function(raw, n) {
          return esCabeceraOpcion(n);
        });
        var opcionesLimpias = [];
        for (var go = 0; go < gruposOp.length; go++) {
          var gOp = gruposOp[go];
          var itemsOp = (gOp.items || []).filter(function(x) { return !esRuidoGeneral(norm(x)); });
          if (itemsOp.length === 0) continue;
          var titOp = limpiarLinea(gOp.titulo || '').replace(/:$/, '').trim() || ('Opción ' + (opcionesLimpias.length + 1));
          opcionesLimpias.push({ titulo: titOp, items: itemsOp });
        }
        // Descartar completamente comidas vacías
        if (opcionesLimpias.length === 0) continue;
        comidas.push({
          orden: comidas.length + 1,
          nombre: limpiarLinea(blk.titulo).replace(/:$/, '').trim() || ('Comida ' + (comidas.length + 1)),
          opciones: opcionesLimpias
        });
      } else if (blk.tipo === 'notas') {
        for (var nf = 0; nf < blk.filas.length; nf++) {
          var celNotas = blk.filas[nf].celdas.map(function(c) { return c.str; }).join(' ');
          var nLim = limpiarLinea(celNotas);
          if (nLim && !esRuidoGeneral(norm(nLim))) notas.push(nLim);
        }
      }
    }

    if (comidas.length === 0) {
      advertencias.push('No se detectaron bloques de comidas con ingredientes automáticamente. Puedes añadirlos manualmente o revisar el texto extraído.');
      comidas.push({ orden: 1, nombre: 'Comida 1', opciones: [{ titulo: 'Opción 1', items: [] }] });
    }
    if (suplementacion.length === 0) {
      advertencias.push('No se detectó sección de suplementación (puedes añadirla abajo si la dieta lleva suplementos).');
    }

    var dietaBase = {
      titulo: detectarTituloDieta(lineasCrudas, nombreArchivo),
      pdfNombre: String(nombreArchivo || '').slice(0, 160),
      metaAguaLitros: detectarMetaAgua(lineasCrudas.join(' ')),
      restricciones: [],
      suplementacion: suplementacion,
      comidas: comidas,
      notas: notas,
      resumenCambios: ''
    };

    var normalizada = global.CGM_DIETAS ? global.CGM_DIETAS.normalizarDieta(dietaBase, '') : dietaBase;
    return {
      dieta: normalizada,
      textoCrudo: lineasCrudas.join('\n'),
      advertencias: advertencias
    };
  }

  // Compatibilidad con arrays planos de líneas (tests o pegado de texto)
  function parsearLineasADieta(lineas, nombreArchivo) {
    var filasSinteticas = (lineas || []).map(function(ln, idx) {
      var str = String(ln || '').trim();
      return {
        page: 1,
        y: 1000 - idx * 14,
        fontSize: 11,
        celdas: str ? [{ page: 1, y: 1000 - idx * 14, x: 40, endX: 40 + str.length * 6, w: str.length * 6, centerX: 40 + str.length * 3, str: str }] : [],
        texto: str
      };
    }).filter(function(f) { return f.celdas.length > 0; });
    return parsearFilasEspacialesADieta(filasSinteticas, nombreArchivo);
  }

  async function parsearPdfDieta(archivo) {
    if (!archivo) throw new Error('Selecciona un archivo PDF válido.');
    var extraccion = await extraerFilasEspacialesPdf(archivo);
    if (!extraccion.filas || extraccion.filas.length === 0) {
      throw new Error('El PDF no contiene texto seleccionable (puede ser una imagen escaneada).');
    }
    var res = parsearFilasEspacialesADieta(extraccion.filas, archivo.name);
    res.numPaginas = extraccion.numPaginas;
    return res;
  }

  global.CGM_DIETA_PARSER = {
    parsear: parsearPdfDieta,
    parsearLineasADieta: parsearLineasADieta,
    parsearFilasEspacialesADieta: parsearFilasEspacialesADieta,
    construirFilasEspaciales: construirFilasEspaciales
  };

})(typeof window !== 'undefined' ? window : this);
