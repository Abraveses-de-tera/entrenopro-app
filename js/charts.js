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

    cont.innerHTML = construirSvgLinea(puntos, 'peso', 'Peso (kg)', '#f3d689');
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
    svg += '  <span style="color:' + (diff >= 0 ? '#4ade80' : '#f87171') + '; font-weight:700;">' + signo + ' kg</span>';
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

  global.ENTRENO_CHARTS = {
    renderizarVolumenMuscular: renderizarVolumenMuscular,
    renderizarGraficaProgresionEjercicio: renderizarGraficaProgresionEjercicio,
    renderizarGraficaPesoCorporal: renderizarGraficaPesoCorporal,
    calcularRachaSemanas: calcularRachaSemanas
  };

})(typeof window !== 'undefined' ? window : this);
