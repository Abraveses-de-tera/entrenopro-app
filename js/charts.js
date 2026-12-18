// =============================================================================
// ENTRENOPRO · MOTOR DE ANALÍTICAS Y GRÁFICAS SVG (v1.0)
// Inspirado en openGym / Hevy: Volumen por Grupo Muscular, Progresión 1RM y Peso
// 100% nativo sin librerías pesadas externas
// =============================================================================

(function(global) {
  'use strict';

  var GRUPOS_PRINCIPALES = ['Pecho', 'Espalda', 'Pierna', 'Hombro', 'Bíceps', 'Tríceps', 'Abdomen'];

  // Calcular series efectivas de los últimos 7 días por grupo muscular
  function calcularVolumenSemanalPorGrupo(historial) {
    var conteo = {};
    for (var g = 0; g < GRUPOS_PRINCIPALES.length; g++) {
      conteo[GRUPOS_PRINCIPALES[g]] = 0;
    }

    var hace7Dias = Date.now() - (7 * 24 * 60 * 60 * 1000);
    if (!Array.isArray(historial)) return conteo;

    for (var i = 0; i < historial.length; i++) {
      var ses = historial[i];
      if (!ses.fecha || new Date(ses.fecha).getTime() < hace7Dias) continue;
      if (!Array.isArray(ses.ejercicios)) continue;

      for (var e = 0; e < ses.ejercicios.length; e++) {
        var ex = ses.ejercicios[e];
        var infoBD = global.ENTRENO_DB ? global.ENTRENO_DB.buscar(ex.dbId || ex.id || ex.nombre) : null;
        var grupoBruto = (infoBD && infoBD.grupo) ? infoBD.grupo : (ex.grupo || 'Otro');
        var grupoBase = grupoBruto.split(' ')[0];

        // Normalizar subgrupos menores
        if (grupoBase === 'Trapecio') grupoBase = 'Espalda';
        if (grupoBase === 'Antebrazo') grupoBase = 'Bíceps';

        var seriesValidas = 0;
        if (Array.isArray(ex.series)) {
          for (var s = 0; s < ex.series.length; s++) {
            var sr = ex.series[s];
            if (sr.completada && sr.tipo !== 'calentamiento' && sr.tipo !== 'warmup') {
              seriesValidas++;
            }
          }
        }

        if (conteo[grupoBase] !== undefined) {
          conteo[grupoBase] += seriesValidas;
        }
      }
    }

    return conteo;
  }

  function renderizarVolumenMuscular(contenedorId, historial) {
    var cont = document.getElementById(contenedorId);
    if (!cont) return;

    var datos = calcularVolumenSemanalPorGrupo(historial);
    var maxSeries = 12;
    var keys = Object.keys(datos);
    for (var k = 0; k < keys.length; k++) {
      if (datos[keys[k]] > maxSeries) maxSeries = datos[keys[k]];
    }

    var html = '<div class="muscle-volume-grid">';
    for (var i = 0; i < keys.length; i++) {
      var grp = keys[i];
      var val = datos[grp];
      var pct = Math.min(100, Math.round((val / maxSeries) * 100));
      var estadoColor = val >= 10 ? '#22c55e' : (val >= 4 ? '#dfb85b' : '#736c60');

      html += '<div class="muscle-bar-row">';
      html += '  <div class="muscle-bar-label"><span>' + grp + '</span><strong>' + val + ' series</strong></div>';
      html += '  <div class="muscle-bar-track"><div class="muscle-bar-fill" style="width:' + pct + '%; background:' + estadoColor + ';"></div></div>';
      html += '</div>';
    }
    html += '</div>';
    cont.innerHTML = html;
  }

  // Extraer serie temporal de 1RM estimado y peso máximo para un ejercicio (filtrable por días)
  function renderizarGraficaProgresionEjercicio(contenedorId, exIdOrName, historial, rangoDias) {
    var cont = document.getElementById(contenedorId);
    if (!cont) return;

    var dias = parseInt(rangoDias, 10) || 0;
    var corteMs = dias > 0 ? (Date.now() - dias * 24 * 60 * 60 * 1000) : 0;

    if (!exIdOrName || !Array.isArray(historial) || historial.length === 0) {
      cont.innerHTML = '<div class="chart-empty-state">Cuando entrenes este ejercicio podrás ver aquí cómo vas subiendo de fuerza.</div>';
      return;
    }

    var puntos = [];
    var normTarget = global.ENTRENO_DB ? global.ENTRENO_DB.normalizar(exIdOrName) : exIdOrName.toLowerCase();

    for (var i = historial.length - 1; i >= 0; i--) {
      var ses = historial[i];
      if (!Array.isArray(ses.ejercicios)) continue;
      var sesMs = ses.fecha ? new Date(ses.fecha).getTime() : 0;
      if (corteMs > 0 && (!sesMs || sesMs < corteMs)) continue;

      for (var e = 0; e < ses.ejercicios.length; e++) {
        var ex = ses.ejercicios[e];
        var coincide = (ex.dbId === exIdOrName) || (ex.id === exIdOrName) ||
          (global.ENTRENO_DB && global.ENTRENO_DB.normalizar(ex.nombre) === normTarget);

        if (coincide && Array.isArray(ex.series)) {
          var max1rm = 0;
          var maxPeso = 0;
          for (var s = 0; s < ex.series.length; s++) {
            var sr = ex.series[s];
            if (sr.completada && sr.peso && sr.repeticiones) {
              var w = parseFloat(sr.peso);
              var r = parseInt(sr.repeticiones, 10);
              if (!isNaN(w) && !isNaN(r) && w > 0 && r > 0) {
                var est = Math.round(w * (1 + r / 30) * 10) / 10;
                if (est > max1rm) max1rm = est;
                if (w > maxPeso) maxPeso = w;
              }
            }
          }
          if (max1rm > 0) {
            var f = new Date(ses.fecha);
            puntos.push({
              fechaStr: f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
              onerm: max1rm,
              peso: maxPeso
            });
          }
          break;
        }
      }
    }

    if (puntos.length === 0) {
      cont.innerHTML = '<div class="chart-empty-state">' + (dias > 0 ? 'Sin registros de este ejercicio en ese periodo.' : 'Todavía no has anotado pesos en este ejercicio.') + '</div>';
      return;
    }

    cont.innerHTML = construirSvgLinea(puntos, 'onerm', 'Fuerza máxima estimada', 'var(--accent)');
  }

  function calcularRachaSemanas(historial) {
    if (!Array.isArray(historial) || historial.length === 0) return 0;
    var semanas = {};
    for (var i = 0; i < historial.length; i++) {
      var f = new Date(historial[i].fecha);
      if (isNaN(f.getTime())) continue;
      var day = (f.getDay() + 6) % 7;
      var lun = new Date(f.getFullYear(), f.getMonth(), f.getDate() - day);
      var clave = lun.getFullYear() + '-' + String(lun.getMonth() + 1).padStart(2, '0') + '-' + String(lun.getDate()).padStart(2, '0');
      semanas[clave] = true;
    }
    var hoy = new Date();
    var dHoy = (hoy.getDay() + 6) % 7;
    var lunAct = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dHoy);
    var racha = 0;
    for (var w = 0; w < 104; w++) {
      var check = new Date(lunAct.getFullYear(), lunAct.getMonth(), lunAct.getDate() - (w * 7));
      var ck = check.getFullYear() + '-' + String(check.getMonth() + 1).padStart(2, '0') + '-' + String(check.getDate()).padStart(2, '0');
      if (semanas[ck]) {
        racha++;
      } else if (w === 0) {
        continue;
      } else {
        break;
      }
    }
    return racha;
  }

  function renderizarGraficaPesoCorporal(contenedorId, registros) {
    var cont = document.getElementById(contenedorId);
    if (!cont) return;

    var puntos = [];
    if (Array.isArray(registros)) {
      var ultimos = registros.slice(-15);
      for (var i = 0; i < ultimos.length; i++) {
        var item = ultimos[i];
        if (!item) continue;
        var val = parseFloat(item.peso !== undefined ? item.peso : item.pesoKg);
        if (isNaN(val) || !isFinite(val) || val <= 0) continue;
        var f = new Date(item.fecha || Date.now());
        var fechaStr = isNaN(f.getTime())
          ? String(item.fecha || '')
          : f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
        puntos.push({
          fechaStr: fechaStr,
          peso: Math.round(val * 10) / 10
        });
      }
    }

    if (puntos.length === 0) {
      cont.innerHTML = '<div class="chart-empty-state">Apunta tu peso arriba para ir viendo tu evolución.</div>';
      return;
    }

    cont.innerHTML = construirSvgLinea(puntos, 'peso', 'Peso (kg)', 'var(--accent-light)');
  }

  function construirSvgLinea(puntos, campo, etiqueta, color) {
    if (puntos.length === 1) {
      return '<div class="chart-single-point">' +
        '<span>Primera marca registrada (' + puntos[0].fechaStr + '):</span>' +
        '<strong style="color:' + color + '; font-size:20px;">' + puntos[0][campo] + ' kg</strong>' +
        '</div>';
    }

    var w = 340, h = 148, padX = 28, padY = 24;
    var vals = puntos.map(function(p) { return p[campo]; });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (minV === maxV) { minV = Math.max(0, minV - 5); maxV = maxV + 5; }
    var rango = maxV - minV;

    var coords = [];
    for (var i = 0; i < puntos.length; i++) {
      var x = padX + (i / (puntos.length - 1)) * (w - padX * 2);
      var y = (h - padY) - ((puntos[i][campo] - minV) / rango) * (h - padY * 2);
      coords.push({ x: Math.round(x), y: Math.round(y), val: puntos[i][campo], fecha: puntos[i].fechaStr });
    }

    var pathD = coords.map(function(c, idx) { return (idx === 0 ? 'M' : 'L') + c.x + ',' + c.y; }).join(' ');
    var areaD = pathD + ' L' + coords[coords.length - 1].x + ',' + (h - padY) + ' L' + coords[0].x + ',' + (h - padY) + ' Z';

    var primero = puntos[0][campo];
    var ultimo = puntos[puntos.length - 1][campo];
    var diff = Math.round((ultimo - primero) * 10) / 10;
    var signo = diff > 0 ? '+' + diff : '' + diff;

    var svg = '<div class="svg-chart-summary">';
    svg += '  <span>' + etiqueta + ': <strong>' + ultimo + ' kg</strong></span>';
    svg += '  <span class="' + (diff >= 0 ? 'chart-diff-pos' : 'chart-diff-neg') + '">' + signo + ' kg</span>';
    svg += '</div>';

    svg += '<svg viewBox="0 0 ' + w + ' ' + h + '" class="entreno-svg-chart">';
    svg += '  <path d="' + areaD + '" fill="' + color + '" fill-opacity="0.12"></path>';
    svg += '  <path d="' + pathD + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>';

    for (var j = 0; j < coords.length; j++) {
      var c = coords[j];
      svg += '  <circle cx="' + c.x + '" cy="' + c.y + '" r="3.8" fill="var(--bg-body)" stroke="' + color + '" stroke-width="2.2"></circle>';
      if (j === 0 || j === coords.length - 1 || coords.length <= 6) {
        svg += '  <text x="' + c.x + '" y="' + (c.y - 8) + '" text-anchor="middle" fill="var(--text-main)" font-size="10.5" font-weight="700">' + c.val + '</text>';
      }
    }
    svg += '  <text x="' + padX + '" y="' + (h - 4) + '" text-anchor="start" fill="var(--text-dim)" font-size="10.5">' + coords[0].fecha + '</text>';
    svg += '  <text x="' + (w - padX) + '" y="' + (h - 4) + '" text-anchor="end" fill="var(--text-dim)" font-size="10.5">' + coords[coords.length - 1].fecha + '</text>';
    svg += '</svg>';

    return svg;
  }

  var trophySvgSeq = 0;

  var TROPHY_TIER_META = {
    bronce: {
      rango: 'Bronce',
      color: '#f59e0b',
      frase: 'Cada gran físico empezó con un primer entrenamiento cumplido.'
    },
    plata: {
      rango: 'Plata',
      color: '#cbd5e1',
      frase: 'Ya no dependes de las ganas de un día: estás forjando un hábito real.'
    },
    oro: {
      rango: 'Oro',
      color: '#facc15',
      frase: 'Disciplina de hierro. Tu constancia ya marca la diferencia cada semana.'
    },
    diamante: {
      rango: 'Diamante',
      color: '#38bdf8',
      frase: 'Mentalidad de élite CGM: pocos mantienen este nivel de entrega.'
    },
    leyenda: {
      rango: 'Leyenda',
      color: '#c084fc',
      frase: 'Referente absoluto en CGM Performance. El hierro ya forma parte de ti.'
    }
  };

  var HITOS_TROFEOS = [
    { id: 'tr_1', tier: 'bronce', nombre: 'Primer Paso', requisito: '1 entreno o 1 día entrenado', reqSesiones: 1, reqDias: 1, reqRacha: 1 },
    { id: 'tr_5', tier: 'plata', nombre: 'Ritmo Sólido', requisito: '5 entrenos, 5 días o 2 sem racha', reqSesiones: 5, reqDias: 5, reqRacha: 2 },
    { id: 'tr_10', tier: 'plata', nombre: 'Imparable ×10', requisito: '10 entrenos, 10 días o 3 sem racha', reqSesiones: 10, reqDias: 10, reqRacha: 3 },
    { id: 'tr_15', tier: 'oro', nombre: 'Constancia de Oro', requisito: '15 entrenos, 15 días o 4 sem racha', reqSesiones: 15, reqDias: 15, reqRacha: 4 },
    { id: 'tr_30', tier: 'diamante', nombre: 'Élite CGM', requisito: '30 entrenos, 30 días o 8 sem racha', reqSesiones: 30, reqDias: 30, reqRacha: 8 },
    { id: 'tr_50', tier: 'leyenda', nombre: 'Leyenda del Hierro', requisito: '50 entrenos, 50 días o 12 sem racha', reqSesiones: 50, reqDias: 50, reqRacha: 12 },
    { id: 'tr_75', tier: 'diamante', nombre: 'Titán Constante', requisito: '75 entrenos, 75 días o 16 sem racha', reqSesiones: 75, reqDias: 75, reqRacha: 16 },
    { id: 'tr_100', tier: 'leyenda', nombre: 'Club de los 100', requisito: '100 entrenos o 100 días entrenados', reqSesiones: 100, reqDias: 100, reqRacha: 24 }
  ];

  function contarDiasUnicosEntrenados(lista) {
    var mapaDias = {};
    var totalDias = 0;
    for (var i = 0; i < lista.length; i++) {
      var raw = lista[i] && (lista[i].fecha || lista[i].date);
      if (!raw) continue;
      var d = new Date(raw);
      if (isNaN(d.getTime())) continue;
      var clave = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!mapaDias[clave]) {
        mapaDias[clave] = true;
        totalDias++;
      }
    }
    return totalDias;
  }

  function svgTrofeoPorTier(tier, extraClass) {
    var gid = 'trf' + (++trophySvgSeq);
    var cls = 'trophy-svg' + (extraClass ? (' ' + extraClass) : '');

    if (tier === 'leyenda') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'g" x1="10" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef08a"/><stop offset="45%" stop-color="#dfb85b"/><stop offset="100%" stop-color="#9a6b16"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'v" x1="20" y1="16" x2="44" y2="46" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#f3e8ff"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#6b21a8"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="30" r="24" fill="url(#' + gid + 'v)" fill-opacity="0.18"/>' +
        '<path d="M12 22c-4 1-6 5-4 9 2 3 6 4 10 3M52 22c4 1 6 5 4 9-2 3-6 4-10 3" stroke="url(#' + gid + 'g)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M14 19 20 35h24l6-16-9 6-9-11-9 11-9-6Z" fill="url(#' + gid + 'g)" fill-opacity="0.34" stroke="url(#' + gid + 'g)" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M20 35v5a12 12 0 0 0 24 0v-5" fill="url(#' + gid + 'v)" fill-opacity="0.45" stroke="url(#' + gid + 'v)" stroke-width="2.4"/>' +
        '<polygon points="32,20 35.5,27 32,33 28.5,27" fill="#fef08a" stroke="#fff" stroke-width="1"/>' +
        '<path d="M32 51v4M22 55h20M25 51h14" stroke="url(#' + gid + 'g)" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle cx="32" cy="9" r="2.6" fill="#e9d5ff" stroke="#dfb85b" stroke-width="1.2"/>' +
        '<path d="M13 13l2 2M51 13l-2 2M32 4v2" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>' +
        '</svg>';
    }

    if (tier === 'diamante') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'd" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#e0f2fe"/><stop offset="48%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'o" x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#ca8a04"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="31" r="23" fill="#38bdf8" fill-opacity="0.14"/>' +
        '<polygon points="18,14 46,14 55,26 32,53 9,26" fill="url(#' + gid + 'd)" fill-opacity="0.32" stroke="url(#' + gid + 'd)" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<polygon points="24,14 40,14 43,26 32,53 21,26" fill="#bae6fd" fill-opacity="0.22"/>' +
        '<path d="M9 26h46M18 14l3 12 11 27 11-27 3-12" stroke="url(#' + gid + 'o)" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M24 14l8 12 8-12" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M14 9l1.5 3.5L19 14l-3.5 1.5L14 19l-1.5-3.5L9 14l3.5-1.5Z" fill="#fef08a"/>' +
        '<circle cx="51" cy="11" r="2" fill="#e0f2fe"/>' +
        '</svg>';
    }

    if (tier === 'oro') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'g" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#facc15"/><stop offset="100%" stop-color="#a16207"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="30" r="23" fill="#facc15" fill-opacity="0.14"/>' +
        '<path d="M19 13h26v15a13 13 0 0 1-26 0V13Z" fill="url(#' + gid + 'g)" fill-opacity="0.34" stroke="url(#' + gid + 'g)" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<path d="M19 17h-7v5a6 6 0 0 0 7 6M45 17h7v5a6 6 0 0 1-7 6" stroke="url(#' + gid + 'g)" stroke-width="2.5" stroke-linecap="round"/>' +
        '<polygon points="32,19 34.4,24 39.8,24.8 35.9,28.5 36.8,33.9 32,31.3 27.2,33.9 28.1,28.5 24.2,24.8 29.6,24" fill="#fef9c3" stroke="#ca8a04" stroke-width="1.2"/>' +
        '<path d="M32 41v9M24 50h16M21 54h22" stroke="url(#' + gid + 'g)" stroke-width="2.8" stroke-linecap="round"/>' +
        '<path d="M14 44c-3-4-4-8-3-12M50 44c3-4 4-8 3-12" stroke="#dfb85b" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>';
    }

    if (tier === 'plata') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 's" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="31" r="22" fill="#cbd5e1" fill-opacity="0.14"/>' +
        '<path d="M21 15h22v14a11 11 0 0 1-22 0V15Z" fill="url(#' + gid + 's)" fill-opacity="0.34" stroke="url(#' + gid + 's)" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M21 19h-6v4a5 5 0 0 0 6 5M43 19h6v4a5 5 0 0 1-6 5" stroke="#94a3b8" stroke-width="2.3" stroke-linecap="round"/>' +
        '<path d="M26 21l4-2M26 25l6-3" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M32 40v9M25 49h14M22 53h20" stroke="url(#' + gid + 's)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="32" cy="27" r="3.2" fill="#f8fafc" stroke="#64748b" stroke-width="1.3"/>' +
        '</svg>';
    }

    return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
      '<defs>' +
      '  <linearGradient id="' + gid + 'b" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">' +
      '    <stop offset="0%" stop-color="#fed7aa"/><stop offset="45%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>' +
      '  </linearGradient>' +
      '</defs>' +
      '<circle cx="32" cy="32" r="21" fill="#d97706" fill-opacity="0.14"/>' +
      '<path d="M21 16h22v13a11 11 0 0 1-22 0V16Z" fill="url(#' + gid + 'b)" fill-opacity="0.34" stroke="url(#' + gid + 'b)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M21 20h-5v3.5A4.5 4.5 0 0 0 21 28M43 20h5v3.5A4.5 4.5 0 0 1 43 28" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M32 40v8M25 48h14M23 52h18" stroke="url(#' + gid + 'b)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<polygon points="32,22 34,26 38,26.6 35,29.5 35.7,33.5 32,31.5 28.3,33.5 29,29.5 26,26.6 30,26" fill="#fed7aa" stroke="#92400e" stroke-width="1"/>' +
      '</svg>';
  }

  function calcularTrofeosCliente(sesiones, awardedTrophies) {
    var lista = Array.isArray(sesiones) ? sesiones : [];
    var total = lista.length;
    var diasUnicos = contarDiasUnicosEntrenados(lista);
    var racha = calcularRachaSemanas(lista.map(function(s) {
      return { fecha: s.fecha || s.date };
    }));

    var desbloqueados = [];
    var catalogo = [];
    var proximo = null;
    for (var i = 0; i < HITOS_TROFEOS.length; i++) {
      var h = HITOS_TROFEOS[i];
      var meta = TROPHY_TIER_META[h.tier] || TROPHY_TIER_META.bronce;
      var ok = total >= h.reqSesiones || diasUnicos >= h.reqDias || racha >= h.reqRacha;
      var pctSes = Math.min(100, Math.round((total / h.reqSesiones) * 100));
      var pctDias = Math.min(100, Math.round((diasUnicos / h.reqDias) * 100));
      var pctRacha = Math.min(100, Math.round((racha / h.reqRacha) * 100));
      var pct = ok ? 100 : Math.max(pctSes, pctDias, pctRacha);
      var detalleDias = (diasUnicos !== total) ? (' (' + diasUnicos + ' días)') : '';
      var progTxt = ok
        ? '¡Conquistado!'
        : (total + ' / ' + h.reqSesiones + ' entrenos' + detalleDias + ' · Racha ' + racha + ' / ' + h.reqRacha + ' sem');

      var item = {
        id: h.id,
        tier: h.tier,
        rangoLabel: meta.rango,
        nombre: h.nombre,
        motivo: h.requisito,
        frase: meta.frase,
        origen: 'auto',
        desbloqueado: ok,
        progresoPct: pct,
        progresoTexto: progTxt
      };
      catalogo.push(item);
      if (ok) {
        desbloqueados.push(item);
      } else if (!proximo) {
        proximo = h;
      }
    }

    var premiosCoach = [];
    if (Array.isArray(awardedTrophies)) {
      for (var c = 0; c < awardedTrophies.length; c++) {
        var pt = awardedTrophies[c];
        if (!pt || !pt.title) continue;
        var tTier = String(pt.tier || 'oro');
        var tMeta = TROPHY_TIER_META[tTier] || TROPHY_TIER_META.oro;
        premiosCoach.push({
          id: String(pt.id || ('coach_' + c)),
          tier: tTier,
          rangoLabel: tMeta.rango,
          nombre: String(pt.title),
          motivo: String(pt.reason || 'Premio del entrenador'),
          frase: 'Reconocimiento especial otorgado directamente por tu entrenador Carlos Graña.',
          awardedAt: pt.awardedAt || '',
          origen: 'coach',
          desbloqueado: true,
          progresoPct: 100,
          progresoTexto: 'Entregado por tu entrenador'
        });
      }
    }

    var mejorAuto = desbloqueados.length > 0 ? desbloqueados[desbloqueados.length - 1] : null;
    return {
      totalSesiones: total,
      diasEntrenados: diasUnicos,
      rachaSemanas: racha,
      desbloqueados: desbloqueados,
      premiosCoach: premiosCoach,
      todos: premiosCoach.concat(desbloqueados),
      catalogo: catalogo,
      mejorTier: mejorAuto ? mejorAuto.tier : (premiosCoach[0] ? premiosCoach[0].tier : 'none'),
      mejorNombre: mejorAuto ? mejorAuto.nombre : (premiosCoach[0] ? premiosCoach[0].nombre : 'Sin trofeo aún'),
      proximo: proximo
    };
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escuchar(el, ev, fn) {
    if (el) el.addEventListener(ev, fn);
  }

  function escaparHTML(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function mostrarToast(msg, toastId) {
    var t = $(toastId || 'appToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function() { t.classList.remove('show'); }, 2800);
  }

  function formatearFechaCorta(iso) {
    if (!iso) return 'Sin registros';
    try {
      return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function trazarRectRedondeado(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function dibujarTextoEnvuelto(ctx, texto, cx, startY, maxW, lineH, maxLines) {
    var palabras = String(texto || '').split(/\s+/).filter(Boolean);
    var lineas = [];
    var actual = '';
    for (var i = 0; i < palabras.length; i++) {
      var prueba = actual ? (actual + ' ' + palabras[i]) : palabras[i];
      if (ctx.measureText(prueba).width > maxW && actual) {
        lineas.push(actual);
        actual = palabras[i];
        if (maxLines && lineas.length >= maxLines) break;
      } else {
        actual = prueba;
      }
    }
    if (actual && (!maxLines || lineas.length < maxLines)) lineas.push(actual);
    for (var j = 0; j < lineas.length; j++) {
      ctx.fillText(lineas[j], cx, startY + (j * lineH));
    }
    return startY + (lineas.length * lineH);
  }

  function cargarImagenSegura(src, timeoutMs) {
    return new Promise(function(resolve) {
      var listo = false;
      var img = new Image();
      var tm = setTimeout(function() {
        if (!listo) { listo = true; resolve(null); }
      }, timeoutMs || 1500);
      img.onload = function() {
        if (!listo) { listo = true; clearTimeout(tm); resolve(img); }
      };
      img.onerror = function() {
        if (!listo) { listo = true; clearTimeout(tm); resolve(null); }
      };
      img.src = src;
    });
  }

  async function generarPosterTrofeoPNG(trf, metaAtleta) {
    var tier = (trf && trf.tier) || 'oro';
    var metaTier = TROPHY_TIER_META[tier] || TROPHY_TIER_META.oro;
    var colorAcento = metaTier.color || '#dfb85b';
    var rangoTexto = 'RANGO ' + String((trf && trf.rangoLabel) || metaTier.rango || tier).toUpperCase();
    var atleta = metaAtleta || {};
    var nombreAtleta = String(atleta.nombreAtleta || 'Atleta CGM');
    var totalSes = Number(atleta.totalSesiones || 0);
    var rachaSem = Number(atleta.rachaSemanas || 0);

    var W = 1080;
    var H = 1350;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    // Fondo degradado oscuro + halo del rango
    var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#070a12');
    bgGrad.addColorStop(0.5, '#0f1626');
    bgGrad.addColorStop(1, '#080b13');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    var halo = ctx.createRadialGradient(W / 2, 470, 30, W / 2, 470, 480);
    halo.addColorStop(0, colorAcento + '48');
    halo.addColorStop(0.45, colorAcento + '18');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Marco interior elegante
    ctx.save();
    trazarRectRedondeado(ctx, 44, 44, W - 88, H - 88, 42);
    ctx.strokeStyle = colorAcento + '66';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Cabecera CGM Performance + Logo
    var logoImg = await cargarImagenSegura('./icon-192.png', 1200);
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(146, 134, 46, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(logoImg, 100, 88, 92, 92);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(146, 134, 48, 0, Math.PI * 2);
      ctx.strokeStyle = '#dfb85b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.textAlign = logoImg ? 'left' : 'center';
    var headerX = logoImg ? 214 : W / 2;
    ctx.fillStyle = '#f6dc92';
    ctx.font = '900 32px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('CGM PERFORMANCE', headerX, 128);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('CARLOS GRAÑA · ENTRENAMIENTO PERSONAL', headerX, 160);

    // Rayos sutiles y anillo orbital detrás de la medalla
    var cx = W / 2;
    var cy = 465;
    ctx.save();
    ctx.translate(cx, cy);
    for (var r = 0; r < 12; r++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -270);
      ctx.lineTo(22, -270);
      ctx.closePath();
      ctx.fillStyle = colorAcento + '14';
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 215, 0, Math.PI * 2);
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = colorAcento + '99';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cx, cy, 185, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fill();

    // Dibujar el SVG del trofeo nítido en 380x380
    var svgMarkup = svgTrofeoPorTier(tier).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ');
    var trfImg = await cargarImagenSegura('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup), 1500);
    if (trfImg) {
      ctx.drawImage(trfImg, cx - 190, cy - 190, 380, 380);
    }

    // Pastilla de rango
    ctx.textAlign = 'center';
    ctx.font = '900 24px system-ui, -apple-system, Segoe UI, sans-serif';
    var badgeW = Math.max(250, ctx.measureText(rangoTexto).width + 72);
    trazarRectRedondeado(ctx, cx - badgeW / 2, 712, badgeW, 52, 26);
    ctx.fillStyle = colorAcento + '29';
    ctx.fill();
    ctx.strokeStyle = colorAcento;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(rangoTexto, cx, 747);

    // Título y motivo
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px system-ui, -apple-system, Segoe UI, sans-serif';
    var yDespuesTitulo = dibujarTextoEnvuelto(ctx, (trf && trf.nombre) || 'Trofeo CGM', cx, 830, 900, 66, 2);

    ctx.fillStyle = colorAcento;
    ctx.font = '800 32px system-ui, -apple-system, Segoe UI, sans-serif';
    var yDespuesMotivo = dibujarTextoEnvuelto(ctx, (trf && trf.motivo) || '', cx, yDespuesTitulo + 8, 880, 42, 2);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'italic 600 26px system-ui, -apple-system, Segoe UI, sans-serif';
    dibujarTextoEnvuelto(ctx, '«' + ((trf && trf.frase) || 'La constancia siempre paga.') + '»', cx, yDespuesMotivo + 16, 860, 36, 2);

    // Tarjeta de estadísticas del atleta abajo
    trazarRectRedondeado(ctx, 88, 1086, W - 176, 152, 26);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    var cols = [
      { label: 'ATLETA', val: nombreAtleta },
      { label: 'ENTRENOS', val: String(totalSes) },
      { label: 'RACHA', val: rachaSem + ' sem' }
    ];
    for (var c = 0; c < cols.length; c++) {
      var colX = 88 + ((W - 176) / 6) * (c * 2 + 1);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 20px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(cols[c].label, colX, 1138);
      ctx.fillStyle = c === 0 ? '#f6dc92' : '#ffffff';
      ctx.font = '900 34px system-ui, -apple-system, Segoe UI, sans-serif';
      var valTxt = cols[c].val.length > 14 ? (cols[c].val.slice(0, 13) + '…') : cols[c].val;
      ctx.fillText(valTxt, colX, 1192);
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '700 21px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('cgmperformance.web.app', cx, 1278);

    var dataUrl = canvas.toDataURL('image/png');
    var blob = await new Promise(function(resolve) {
      if (canvas.toBlob) {
        canvas.toBlob(function(b) { resolve(b); }, 'image/png');
      } else {
        resolve(null);
      }
    });
    return {
      blob: blob,
      dataUrl: dataUrl,
      fileName: 'trofeo-cgm-' + tier + '.png'
    };
  }

  global.CGM_UTILS = {
    $: $,
    escuchar: escuchar,
    escaparHTML: escaparHTML,
    mostrarToast: mostrarToast,
    formatearFechaCorta: formatearFechaCorta
  };

  global.ENTRENO_CHARTS = {
    renderizarVolumenMuscular: renderizarVolumenMuscular,
    renderizarGraficaProgresionEjercicio: renderizarGraficaProgresionEjercicio,
    renderizarGraficaPesoCorporal: renderizarGraficaPesoCorporal,
    calcularRachaSemanas: calcularRachaSemanas,
    svgTrofeoPorTier: svgTrofeoPorTier,
    calcularTrofeosCliente: calcularTrofeosCliente,
    generarPosterTrofeoPNG: generarPosterTrofeoPNG
  };

})(typeof window !== 'undefined' ? window : this);
