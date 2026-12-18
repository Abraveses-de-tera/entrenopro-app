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

  var HITOS_TROFEOS = [
    { id: 'tr_1', tier: 'bronce', nombre: 'Primer Paso', requisito: '1 entreno completado', check: function(total, racha) { return total >= 1 || racha >= 1; } },
    { id: 'tr_5', tier: 'plata', nombre: 'Ritmo Sólido', requisito: '5 entrenos o 2 sem racha', check: function(total, racha) { return total >= 5 || racha >= 2; } },
    { id: 'tr_15', tier: 'oro', nombre: 'Constancia de Oro', requisito: '15 entrenos o 4 sem racha', check: function(total, racha) { return total >= 15 || racha >= 4; } },
    { id: 'tr_30', tier: 'diamante', nombre: 'Élite CGM', requisito: '30 entrenos o 8 sem racha', check: function(total, racha) { return total >= 30 || racha >= 8; } },
    { id: 'tr_50', tier: 'leyenda', nombre: 'Leyenda del Hierro', requisito: '50 entrenos o 12 sem racha', check: function(total, racha) { return total >= 50 || racha >= 12; } }
  ];

  function svgTrofeoPorTier(tier) {
    if (tier === 'leyenda') {
      return '<svg class="trophy-svg" viewBox="0 0 36 36" fill="none"><path d="M7 11 11 21h14l4-10-6 4-5-8-5 8-6-4Z" fill="#dfb85b" fill-opacity="0.3" stroke="#f6dc92" stroke-width="2" stroke-linejoin="round"/><path d="M11 21v3a7 7 0 0 0 14 0v-3" stroke="#c084fc" stroke-width="2"/><path d="M13 29h10M18 24v5" stroke="#f6dc92" stroke-width="2.2" stroke-linecap="round"/><circle cx="18" cy="6" r="1.8" fill="#c084fc"/></svg>';
    }
    if (tier === 'diamante') {
      return '<svg class="trophy-svg" viewBox="0 0 36 36" fill="none"><polygon points="11,7 25,7 30,14 18,29 6,14" fill="#38bdf8" fill-opacity="0.22" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round"/><path d="M6 14h24M11 7l3 7 4 15 4-15 3-7" stroke="#f6dc92" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    }
    if (tier === 'oro') {
      return '<svg class="trophy-svg" viewBox="0 0 36 36" fill="none"><path d="M11 7h14v9a7 7 0 0 1-14 0V7Z" fill="#dfb85b" fill-opacity="0.28" stroke="#f6dc92" stroke-width="2.1"/><path d="M11 9H7v3a4 4 0 0 0 4 4M25 9h4v3a4 4 0 0 1-4 4" stroke="#dfb85b" stroke-width="2" stroke-linecap="round"/><path d="M18 23v5M13 28h10" stroke="#f6dc92" stroke-width="2.2" stroke-linecap="round"/></svg>';
    }
    if (tier === 'plata') {
      return '<svg class="trophy-svg" viewBox="0 0 36 36" fill="none"><path d="M12 8h12v8a6 6 0 0 1-12 0V8Z" fill="#cbd5e1" fill-opacity="0.22" stroke="#e2e8f0" stroke-width="2"/><path d="M12 10H8.5v2.5A3.5 3.5 0 0 0 12 16M24 10h3.5v2.5A3.5 3.5 0 0 1 24 16" stroke="#94a3b8" stroke-width="1.8"/><path d="M18 22v5M14 27h8" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/></svg>';
    }
    return '<svg class="trophy-svg" viewBox="0 0 36 36" fill="none"><path d="M12 9h12v7a6 6 0 0 1-12 0V9Z" fill="#d97706" fill-opacity="0.22" stroke="#f59e0b" stroke-width="2"/><path d="M18 22v5M14 27h8" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function calcularTrofeosCliente(sesiones, awardedTrophies) {
    var lista = Array.isArray(sesiones) ? sesiones : [];
    var total = lista.length;
    var racha = calcularRachaSemanas(lista.map(function(s) {
      return { fecha: s.fecha || s.date };
    }));

    var desbloqueados = [];
    var proximo = null;
    for (var i = 0; i < HITOS_TROFEOS.length; i++) {
      var h = HITOS_TROFEOS[i];
      var ok = h.check(total, racha);
      if (ok) {
        desbloqueados.push({
          id: h.id,
          tier: h.tier,
          nombre: h.nombre,
          motivo: h.requisito,
          origen: 'auto'
        });
      } else if (!proximo) {
        proximo = h;
      }
    }

    var premiosCoach = [];
    if (Array.isArray(awardedTrophies)) {
      for (var c = 0; c < awardedTrophies.length; c++) {
        var pt = awardedTrophies[c];
        if (!pt || !pt.title) continue;
        premiosCoach.push({
          id: String(pt.id || ('coach_' + c)),
          tier: String(pt.tier || 'oro'),
          nombre: String(pt.title),
          motivo: String(pt.reason || 'Premio del entrenador'),
          awardedAt: pt.awardedAt || '',
          origen: 'coach'
        });
      }
    }

    var mejorAuto = desbloqueados.length > 0 ? desbloqueados[desbloqueados.length - 1] : null;
    return {
      totalSesiones: total,
      rachaSemanas: racha,
      desbloqueados: desbloqueados,
      premiosCoach: premiosCoach,
      todos: premiosCoach.concat(desbloqueados),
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
    calcularTrofeosCliente: calcularTrofeosCliente
  };

})(typeof window !== 'undefined' ? window : this);
