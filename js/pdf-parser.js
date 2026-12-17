// =============================================================================
// ENTRENOPRO · PARSER TOLERANTE DE RUTINAS DESDE PDF (v1.0)
// Procesamiento 100% privado en el navegador mediante PDF.js local
// =============================================================================

(function(global) {
  'use strict';

  if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.js';
  }

  var SINONIMOS_PDF = {
    'pull over': 'pullover',
    'pull over en polea': 'pullover',
    'pullover en polea alta': 'pullover',
    'pullover polea': 'pullover',
    'dominadas pronas': 'dominadas',
    'dominadas supinas': 'dominadas',
    'remo dorian': 'remo con barra',
    'remo dorian con barra': 'remo con barra',
    'posterior en maquina': 'pajaros en maquina',
    'pajaros maquina': 'pajaros en maquina',
    'deltoides posterior en maquina': 'pajaros en maquina',
    'remo al menton en polea': 'facepull',
    'remo al menton': 'facepull',
    'jalon agarre cerrado': 'jalon al pecho agarre cerrado',
    'jalon agarre neutro': 'jalon al pecho agarre neutro',
    'jalon al pecho': 'jalon al pecho agarre abierto',
    'press inclinado': 'press inclinado en maquina',
    'press banca inclinado': 'press inclinado en maquina',
    'aperturas': 'aperturas con mancuerna',
    'aperturas mancuernas': 'aperturas con mancuerna',
    'press declinado': 'press declinado',
    'cruce de poleas': 'cruces en polea desde abajo',
    'cruces de poleas': 'cruces en polea desde abajo',
    'cruces en polea': 'cruces en polea desde abajo',
    'press militar': 'press militar con mancuerna',
    'press de hombro': 'press militar con mancuerna',
    'elevaciones laterales': 'elevaciones laterales',
    'elevaciones frontales': 'elevaciones frontales',
    'femoral tumbado': 'femoral tumbado',
    'curl femoral tumbado': 'femoral tumbado',
    'femoral sentado': 'femoral sentado',
    'curl femoral sentado': 'femoral sentado',
    'extensiones de cuadriceps': 'extension de cuadriceps',
    'extension cuadriceps': 'extension de cuadriceps',
    'sentadilla pendular': 'sentadilla hack',
    'prensa': 'prensa de piernas',
    'prensa inclinada': 'prensa de piernas',
    'aductor': 'aductor en maquina',
    'abductor': 'aductor en maquina',
    'curl de biceps con mancuernas': 'curl biceps mancuernas',
    'curl con mancuernas': 'curl biceps mancuernas',
    'triceps en polea con cuerda': 'triceps en polea con cuerda',
    'triceps cuerda': 'triceps en polea con cuerda',
    'curl de biceps en banco scott': 'curl arana',
    'curl scott': 'curl arana',
    'curl arana': 'curl arana',
    'triceps tras nuca unilateral': 'press trasnuca con mancuerna a una mano',
    'copa triceps': 'press trasnuca con mancuerna a una mano',
    'curl martillo': 'curl martillo mancuernas',
    'press frances con barra z': 'press frances',
    'fondos': 'fondos',
    'fondos en paralelas': 'fondos'
  };

  function normalizar(texto) {
    if (!texto) return '';
    return texto.toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buscarCoincidenciaEnBD(nombreOriginal) {
    if (!nombreOriginal || !global.ENTRENO_DB) {
      return { match: null, confianza: 'sin_coincidencia' };
    }
    var base = global.ENTRENO_DB.obtenerLista();
    var normOriginal = normalizar(nombreOriginal);

    // 0. Comprobar sinónimos aprendidos por el entrenador en sesiones previas
    var aprendidos = null;
    if (typeof global.CGM_ADMIN_SYNONYMS === 'function') {
      aprendidos = global.CGM_ADMIN_SYNONYMS();
    } else if (global.CGM_ADMIN_SYNONYMS && typeof global.CGM_ADMIN_SYNONYMS === 'object') {
      aprendidos = global.CGM_ADMIN_SYNONYMS;
    } else if (global.ENTRENO_STORAGE && typeof global.ENTRENO_STORAGE.obtenerSinonimosPdf === 'function') {
      aprendidos = global.ENTRENO_STORAGE.obtenerSinonimosPdf();
    }
    if (aprendidos) {
      var dbIdAprendido = aprendidos[normOriginal];
      if (dbIdAprendido) {
        var halladoAprendido = global.ENTRENO_DB.buscar(dbIdAprendido);
        if (halladoAprendido) return { match: halladoAprendido, confianza: 'alta' };
      }
    }

    if (SINONIMOS_PDF[normOriginal]) {
      var target = normalizar(SINONIMOS_PDF[normOriginal]);
      for (var i = 0; i < base.length; i++) {
        if (normalizar(base[i].id) === target || normalizar(base[i].nombre) === target) {
          return { match: base[i], confianza: 'alta' };
        }
      }
    }

    var directo = global.ENTRENO_DB.buscar(nombreOriginal);
    if (directo) {
      return { match: directo, confianza: 'alta' };
    }

    var palabras = normOriginal.split(' ').filter(function(w) { return w.length > 2; });
    var mejor = null;
    var maxPuntos = 0;
    for (var k = 0; k < base.length; k++) {
      var cand = base[k];
      var normCand = normalizar(cand.nombre);
      var puntos = 0;
      if (normOriginal.indexOf(normCand) !== -1 || normCand.indexOf(normOriginal) !== -1) puntos += 5;
      for (var p = 0; p < palabras.length; p++) {
        if (normCand.indexOf(palabras[p]) !== -1) puntos++;
      }
      if (puntos > maxPuntos && puntos >= 2) {
        maxPuntos = puntos;
        mejor = cand;
      }
    }
    if (mejor) return { match: mejor, confianza: 'media' };

    return { match: null, confianza: 'baja' };
  }

  function interpretarSeriesYRepeticiones(textoSeries, notasPrevias) {
    var texto = ((textoSeries || '') + ' ' + (notasPrevias || '')).trim();
    var series = [];

    texto = texto.replace(/[−–—]/g, '-').replace(/[×✕]/g, 'x');

    if (/top\s*set/i.test(texto) && /back\s*off/i.test(texto)) {
      var numTotal = 2;
      if (/3\.?[ªa]?\s*serie/i.test(texto) || /3\s*series/i.test(texto)) numTotal = 3;
      series.push({ tipo: 'pesada', insignia: 'PESADA', repeticionesObjetivo: 6 });
      series.push({ tipo: 'descarga', insignia: 'DESCARGA -20%', repeticionesObjetivo: 8 });
      if (numTotal >= 3) {
        series.push({ tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: 8 });
      }
      return series;
    }

    var matchXxY = texto.match(/([0-9]{1,2})\s*[xX]\s*([0-9]{1,2})/i);
    if (matchXxY) {
      var numSeries = Math.min(12, Math.max(1, parseInt(matchXxY[1], 10)));
      var reps = parseInt(matchXxY[2], 10);
      var desc = /descendente/i.test(texto);
      for (var s = 1; s <= numSeries; s++) {
        if (s === numSeries && desc) {
          series.push({ tipo: 'descendente', insignia: 'DESCENDENTE', repeticionesObjetivo: reps });
        } else {
          series.push({ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: reps });
        }
      }
      return series;
    }

    var matchSeriesSimple = texto.match(/([0-9]{1,2})\s*series(?:\s*de\s*([0-9]{1,2}))?/i);
    if (matchSeriesSimple) {
      var cant = Math.min(12, Math.max(1, parseInt(matchSeriesSimple[1], 10)));
      var repsDetectadas = matchSeriesSimple[2] ? parseInt(matchSeriesSimple[2], 10) : 12;
      var esDesc = /descendente/i.test(texto);
      for (var j = 1; j <= cant; j++) {
        var tipo = 'normal', insignia = 'SERIE', repsObj = repsDetectadas;
        if (/lastre/i.test(texto) && j === 1) {
          tipo = 'lastre'; insignia = 'LASTRE'; repsObj = matchSeriesSimple[2] ? repsDetectadas : 8;
        } else if (/fallo/i.test(texto) && j === cant) {
          tipo = 'fallo'; insignia = 'FALLO'; repsObj = 'Al fallo';
        } else if (esDesc && j === cant) {
          tipo = 'descendente'; insignia = 'DESCENDENTE';
        }
        series.push({ tipo: tipo, insignia: insignia, repeticionesObjetivo: repsObj });
      }
      return series;
    }

    for (var d = 1; d <= 3; d++) {
      series.push({ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 });
    }
    return series;
  }

  var MAPA_SEMANA = {
    'lunes': 'Lunes', 'martes': 'Martes', 'miercoles': 'Miércoles', 'miércoles': 'Miércoles',
    'jueves': 'Jueves', 'viernes': 'Viernes', 'sabado': 'Sábado', 'sábado': 'Sábado', 'domingo': 'Domingo',
    'monday': 'Lunes', 'tuesday': 'Martes', 'wednesday': 'Miércoles', 'thursday': 'Jueves',
    'friday': 'Viernes', 'saturday': 'Sábado', 'sunday': 'Domingo'
  };

  function esEncabezadoDia(linea, conteoActual) {
    if (!linea) return null;
    var l = linea.trim();
    if (l.length > 75) return null;
    if (/lunes\s+martes/i.test(l) || /^semana\b/i.test(l) || /d1.*d2/i.test(l) || /^ejercicio\s+series/i.test(l)) return null;

    var matchNum = l.match(/^(?:[•\-\*#📌🗓️📅]*\s*)?(?:D[IÍ]A|SESI[OÓ]N|SESSION|ENTRENO|DAY)\s*[:#\-\.]*\s*([0-9]+)\b[:\s\-\/\.]*(.*)$/i);
    if (matchNum) {
      var n = parseInt(matchNum[1], 10);
      return { numero: n, titulo: 'DÍA ' + n, nombre: (matchNum[2] || '').trim() };
    }

    var matchD = l.match(/^D([0-9]+)\b[:\s\-\/\.]*(.*)$/i);
    if (matchD) {
      var nd = parseInt(matchD[1], 10);
      return { numero: nd, titulo: 'DÍA ' + nd, nombre: (matchD[2] || '').trim() };
    }

    var matchSemana = l.match(/^(LUNES|MARTES|MI[EÉ]RCOLES|MIERCOLES|JUEVES|VIERNES|S[AÁ]BADO|SABADO|DOMINGO|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)\b[:\s\-\/\.]*(.*)$/i);
    if (matchSemana) {
      var nomSem = MAPA_SEMANA[matchSemana[1].toLowerCase()] || matchSemana[1];
      var resto = (matchSemana[2] || '').trim();
      var num = (conteoActual || 0) + 1;
      return { numero: num, titulo: 'DÍA ' + num + ' (' + nomSem + ')', nombre: resto ? (nomSem + ' · ' + resto) : nomSem };
    }

    var matchLetra = l.match(/^(?:D[IÍ]A|RUTINA)\s*[:#\-\.]*\s*([A-F])\b[:\s\-\/\.]*(.*)$/i);
    if (matchLetra) {
      var letra = matchLetra[1].toUpperCase();
      return { numero: letra.charCodeAt(0) - 64, titulo: 'DÍA ' + letra, nombre: (matchLetra[2] || '').trim() };
    }

    var matchSplit = l.match(/^(TORSO|PUSH|PULL|LEGS|EMPUJE|TRACCI[OÓ]N|FULL\s*BODY|FULLBODY|UPPER|LOWER)\b[:\s\-]*(.*)$/i);
    if (matchSplit && l.split(' ').length <= 4) {
      var numSp = (conteoActual || 0) + 1;
      return { numero: numSp, titulo: 'DÍA ' + numSp, nombre: (matchSplit[2] ? matchSplit[1] + ' · ' + matchSplit[2] : matchSplit[1]).trim() };
    }

    return null;
  }

  function parsearLineas(lineasTotales, nombreArchivo) {
    var titulo = nombreArchivo ? nombreArchivo.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ') : 'Rutina Importada';
    for (var h = 0; h < Math.min(8, lineasTotales.length); h++) {
      var lh = lineasTotales[h];
      if (/ENTRENO|ENTRENAMIENTO|RUTINA|PLAN|FRECUENCIA/i.test(lh) && lh.length < 55) {
        titulo = lh;
        break;
      }
    }

    var dias = [];
    var diaActual = null;
    var ejercicioActual = null;
    var enCalendario = false;

    for (var i = 0; i < lineasTotales.length; i++) {
      var raw = lineasTotales[i].trim();
      if (!raw) continue;
      if (/^EJERCICIO\s+SERIES/i.test(raw) || raw === titulo) continue;

      if (/LUNES\s+MARTES\s+MI[EÉ]RCOLES/i.test(raw) || /^SEMANA\b/i.test(raw)) {
        enCalendario = true;
        continue;
      }
      if (enCalendario) {
        if (esEncabezadoDia(raw, dias.length + (diaActual ? 1 : 0))) {
          enCalendario = false;
        } else {
          continue;
        }
      }

      if (/^C[ÓO]MO FUNCIONA|^REGLAS METODOL|^NOTAS GENERALES/i.test(raw)) break;

      var infoDia = esEncabezadoDia(raw, dias.length + (diaActual && diaActual.ejercicios.length > 0 ? 1 : 0));
      if (infoDia) {
        if (diaActual && (diaActual.ejercicios.length > 0 || diaActual.esExplicito)) {
          dias.push(diaActual);
        }

        var nombreDia = infoDia.nombre;
        if (!nombreDia && i + 1 < lineasTotales.length) {
          var sig = lineasTotales[i + 1].trim();
          if (!esEncabezadoDia(sig, 0) && !/^[0-9]{1,2}[\.\)]/.test(sig) && !/^EJERCICIO\s+SERIES/i.test(sig) && sig.length < 50) {
            nombreDia = sig;
            i++;
          }
        }

        diaActual = {
          id: 'D' + (dias.length + 1),
          numero: dias.length + 1,
          titulo: infoDia.titulo,
          nombre: nombreDia || ('Día ' + (dias.length + 1)),
          esExplicito: true,
          ejercicios: []
        };
        ejercicioActual = null;
        continue;
      }

      if (!diaActual) {
        diaActual = { id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Día 1', esExplicito: false, ejercicios: [] };
      }

      var matchExNum = raw.match(/^([0-9]{1,2})[\.\)]\s*(.+)$/);
      var matchVineta = !matchExNum ? raw.match(/^[•\-\*>]\s*(.+)$/) : null;
      var esNotaDeSerie = matchExNum && /^\s*(?:serie|series|vuelta|ronda)\b/i.test(matchExNum[2]);

      if ((matchExNum && !esNotaDeSerie) || matchVineta) {
        var resto = matchExNum ? matchExNum[2].trim() : matchVineta[1].trim();
        var nombreEx = resto;
        var seriesTxt = '';

        var matchSeriesFin = resto.match(/^(.*?)\s+([0-9]+\s*[xX×✕]\s*[0-9]+(?:\s*-\s*[0-9]+)?|[0-9]+\s*series.*)$/i);
        if (matchSeriesFin) {
          nombreEx = matchSeriesFin[1].trim();
          seriesTxt = matchSeriesFin[2].trim();
        }

        var series = interpretarSeriesYRepeticiones(seriesTxt, '');
        var matchBD = buscarCoincidenciaEnBD(nombreEx);

        ejercicioActual = {
          id: diaActual.id.toLowerCase() + '_e' + (diaActual.ejercicios.length + 1),
          dbId: matchBD.match ? matchBD.match.id : null,
          nombre: matchBD.match ? matchBD.match.nombre : nombreEx,
          nombreOriginalPdf: nombreEx,
          indicaciones: '',
          descansoSegs: 90,
          series: series,
          confianza: matchBD.confianza
        };
        diaActual.ejercicios.push(ejercicioActual);
        continue;
      }

      if (ejercicioActual) {
        if (/top\s*set|back\s*off|descendente|lastre|fallo|[0-9]+\s*series|[0-9]+\s*[xX×✕]\s*[0-9]+/i.test(raw)) {
          var actSeries = interpretarSeriesYRepeticiones(raw, ejercicioActual.indicaciones);
          if (actSeries.length > 0) ejercicioActual.series = actSeries;
        }
        ejercicioActual.indicaciones = ejercicioActual.indicaciones ? (ejercicioActual.indicaciones + ' ' + raw) : raw;
      }
    }

    if (diaActual) dias.push(diaActual);
    if (dias.length === 0) {
      dias.push({ id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Día 1', ejercicios: [] });
    }

    return {
      titulo: titulo,
      descripcion: 'Importada desde PDF (' + (nombreArchivo || 'documento') + ')',
      dias: dias
    };
  }

  async function extraerLineasPDF(archivoPDF) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('La librería PDF.js no está disponible.');
    }
    var buf = await archivoPDF.arrayBuffer();
    var copia = buf.slice ? buf.slice(0) : buf;
    var pdf = await pdfjsLib.getDocument({ data: copia }).promise;
    var lineas = [];

    for (var p = 1; p <= pdf.numPages; p++) {
      var pagina = await pdf.getPage(p);
      var contenido = await pagina.getTextContent({ normalizeWhitespace: true });
      var items = contenido.items || [];
      var agrupadas = [];

      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var str = (it.str || '').trim();
        if (!str) continue;
        var y = it.transform ? it.transform[5] : 0;
        var x = it.transform ? it.transform[4] : 0;

        var fila = null;
        for (var l = 0; l < agrupadas.length; l++) {
          if (Math.abs(agrupadas[l].y - y) <= 6.5) { fila = agrupadas[l]; break; }
        }
        if (fila) fila.items.push({ x: x, str: it.str });
        else agrupadas.push({ y: y, items: [{ x: x, str: it.str }] });
      }

      agrupadas.sort(function(a, b) { return b.y - a.y; });
      for (var k = 0; k < agrupadas.length; k++) {
        agrupadas[k].items.sort(function(a, b) { return a.x - b.x; });
        var lTxt = agrupadas[k].items.map(function(el) { return el.str; }).join(' ').replace(/\s+/g, ' ').trim();
        if (lTxt) lineas.push(lTxt);
      }
    }
    return lineas;
  }

  async function parsearPDF(archivo) {
    if (!archivo) throw new Error('Archivo no válido.');
    var lineas = await extraerLineasPDF(archivo);
    return parsearLineas(lineas, archivo.name);
  }

  function parsearTexto(texto, nombrePlan) {
    if (!texto || !String(texto).trim()) {
      throw new Error('Pega el texto de la rutina antes de analizar.');
    }
    var lineas = String(texto).split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean);
    return parsearLineas(lineas, nombrePlan || 'Rutina desde texto');
  }

  global.ENTRENO_PDF_PARSER = {
    parsear: parsearPDF,
    parsearTexto: parsearTexto,
    buscarCoincidencia: buscarCoincidenciaEnBD
  };

})(typeof window !== 'undefined' ? window : this);
