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
          var maxReps = 0;
          var maxInsignia = 'SERIE';
          var maxTipo = 'normal';
          for (var s = 0; s < ex.series.length; s++) {
            var sr = ex.series[s];
            if (sr.completada && sr.peso && sr.repeticiones) {
              var w = parseFloat(sr.peso);
              var r = parseInt(sr.repeticiones, 10);
              if (!isNaN(w) && !isNaN(r) && w > 0 && r > 0) {
                var est = Math.round(w * (1 + r / 30) * 10) / 10;
                if (est >= max1rm) {
                  max1rm = est;
                  maxPeso = w;
                  maxReps = r;
                  maxTipo = sr.tipo || 'normal';
                  maxInsignia = sr.insignia || (maxTipo === 'pesada' ? 'FUERTE' : (maxTipo === 'descarga' ? 'LIGERA −20%' : (maxTipo === 'fallo' ? 'AL FALLO' : (maxTipo === 'descendente' ? 'DESCENDENTE' : (maxTipo === 'calentamiento' ? 'CALENTAMIENTO' : 'SERIE')))));
                }
              }
            }
          }
          if (max1rm > 0) {
            var f = new Date(ses.fecha);
            puntos.push({
              fechaStr: f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
              fechaExacta: f.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
              onerm: max1rm,
              peso: maxPeso,
              reps: maxReps,
              tipo: maxTipo,
              insignia: maxInsignia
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
    activarTooltipsGrafica(cont, puntos, 'onerm');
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

  function renderizarGraficaPesoCorporal(contenedorId, registros, rangoDias) {
    var cont = document.getElementById(contenedorId);
    if (!cont) return;

    var dias = parseInt(rangoDias, 10) || 0;
    var corteMs = dias > 0 ? (Date.now() - dias * 24 * 60 * 60 * 1000) : 0;

    var puntos = [];
    if (Array.isArray(registros)) {
      var filtrados = registros.filter(function(item) {
        if (!item) return false;
        if (corteMs <= 0) return true;
        var ms = item.fecha ? new Date(item.fecha).getTime() : 0;
        return !isNaN(ms) && ms >= corteMs;
      });
      var ultimos = dias > 0 ? filtrados : filtrados.slice(-15);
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
          fechaExacta: isNaN(f.getTime()) ? fechaStr : f.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
          peso: Math.round(val * 10) / 10
        });
      }
    }

    if (puntos.length === 0) {
      cont.innerHTML = '<div class="chart-empty-state">' + (dias > 0 ? 'Sin registros de peso corporal en ese periodo.' : 'Apunta tu peso arriba para ir viendo tu evolución.') + '</div>';
      return;
    }

    cont.innerHTML = construirSvgLinea(puntos, 'peso', 'Peso (kg)', 'var(--accent-light)');
    activarTooltipsGrafica(cont, puntos, 'peso');
  }

  function construirSvgLinea(puntos, campo, etiqueta, color) {
    if (puntos.length === 1) {
      var p0 = puntos[0];
      var detUnico = (campo === 'onerm' && p0.peso && p0.reps)
        ? ('<span style="font-size:12px; color:var(--text-muted);">' + p0.peso + ' kg × ' + p0.reps + ' reps · ' + escaparHTML(p0.insignia || 'SERIE') + '</span>')
        : '';
      return '<div class="chart-single-point">' +
        '<span>Primera marca registrada (' + (p0.fechaExacta || p0.fechaStr) + '):</span>' +
        '<strong style="color:' + color + '; font-size:20px;">' + p0[campo] + ' kg</strong>' +
        detUnico +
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

    svg += '<div class="svg-chart-wrap">';
    svg += '<div class="chart-point-tooltip" style="display:none;" role="status"></div>';
    svg += '<svg viewBox="0 0 ' + w + ' ' + h + '" class="entreno-svg-chart">';
    svg += '  <path d="' + areaD + '" fill="' + color + '" fill-opacity="0.12"></path>';
    svg += '  <path d="' + pathD + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>';
    svg += '  <circle class="chart-point-active-ring" cx="0" cy="0" r="8" fill="none" stroke="' + color + '" stroke-width="2" stroke-opacity="0.85" style="display:none;"></circle>';

    for (var j = 0; j < coords.length; j++) {
      var c = coords[j];
      svg += '  <circle class="chart-point-dot" cx="' + c.x + '" cy="' + c.y + '" r="4" fill="var(--bg-body)" stroke="' + color + '" stroke-width="2.2"></circle>';
      if (j === 0 || j === coords.length - 1 || coords.length <= 6) {
        svg += '  <text x="' + c.x + '" y="' + (c.y - 8) + '" text-anchor="middle" fill="var(--text-main)" font-size="10.5" font-weight="700">' + c.val + '</text>';
      }
      svg += '  <circle class="chart-hit-dot" cx="' + c.x + '" cy="' + c.y + '" r="13" fill="transparent" data-pt-idx="' + j + '" data-pt-x="' + c.x + '" data-pt-y="' + c.y + '" tabindex="0" aria-label="Ver detalle punto ' + c.fecha + '"></circle>';
    }
    svg += '  <text x="' + padX + '" y="' + (h - 4) + '" text-anchor="start" fill="var(--text-dim)" font-size="10.5">' + coords[0].fecha + '</text>';
    svg += '  <text x="' + (w - padX) + '" y="' + (h - 4) + '" text-anchor="end" fill="var(--text-dim)" font-size="10.5">' + coords[coords.length - 1].fecha + '</text>';
    svg += '</svg>';
    svg += '<div class="chart-tap-hint">Toca cualquier punto para ver fecha, serie y tipo</div>';
    svg += '</div>';

    return svg;
  }

  function activarTooltipsGrafica(cont, puntos, campo) {
    if (!cont || !Array.isArray(puntos) || puntos.length <= 1) return;
    var tip = cont.querySelector('.chart-point-tooltip');
    var ring = cont.querySelector('.chart-point-active-ring');
    var dots = cont.querySelectorAll('.chart-hit-dot');
    if (!tip || dots.length === 0) return;

    function mostrarPunto(dotEl) {
      var idx = parseInt(dotEl.getAttribute('data-pt-idx'), 10);
      var pt = puntos[idx];
      if (!pt) return;
      var cx = parseFloat(dotEl.getAttribute('data-pt-x')) || 170;
      var cy = parseFloat(dotEl.getAttribute('data-pt-y')) || 74;
      if (ring) {
        ring.setAttribute('cx', String(cx));
        ring.setAttribute('cy', String(cy));
        ring.style.display = '';
      }
      var htmlTip = '<div class="chart-tip-date">' + escaparHTML(pt.fechaExacta || pt.fechaStr) + '</div>';
      if (campo === 'onerm' && pt.peso && pt.reps) {
        htmlTip += '<div class="chart-tip-main"><strong>' + pt.peso + ' kg × ' + pt.reps + ' reps</strong> · 1RM ' + pt.onerm + ' kg</div>';
        if (pt.insignia) {
          htmlTip += '<span class="chart-tooltip-badge set-tag ' + escaparHTML(pt.tipo || 'normal') + '">' + escaparHTML(pt.insignia) + '</span>';
        }
      } else {
        htmlTip += '<div class="chart-tip-main"><strong>' + pt[campo] + ' kg</strong></div>';
      }
      tip.innerHTML = htmlTip;
      tip.style.display = 'block';
      var pctX = Math.max(18, Math.min(82, Math.round((cx / 340) * 100)));
      tip.style.left = pctX + '%';
      tip.style.top = (cy < 62 ? (cy + 16) : Math.max(4, cy - 58)) + 'px';
      tip.classList.toggle('is-below', cy < 62);
    }

    dots.forEach(function(dot) {
      dot.addEventListener('click', function(ev) {
        ev.stopPropagation();
        mostrarPunto(dot);
      });
      dot.addEventListener('keydown', function(ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          mostrarPunto(dot);
        }
      });
    });

    cont.addEventListener('click', function(ev) {
      if (!ev.target || !ev.target.classList || !ev.target.classList.contains('chart-hit-dot')) {
        tip.style.display = 'none';
        if (ring) ring.style.display = 'none';
      }
    });
  }

  var trophySvgSeq = 0;

  var TROPHY_TIER_META = {
    bronce: {
      rango: 'Bronce',
      color: '#f59e0b',
      frase: 'El primer golpe sobre el hierro frío. Aquí empieza tu forja.'
    },
    plata: {
      rango: 'Plata',
      color: '#cbd5e1',
      frase: 'Ya navegas con tormenta: las excusas se quedan en tierra.'
    },
    oro: {
      rango: 'Oro',
      color: '#facc15',
      frase: 'Mentalidad Spartana: sin retirada y sin regalar ni un gramo.'
    },
    diamante: {
      rango: 'Diamante',
      color: '#38bdf8',
      frase: 'Territorio conquistado. Cargas y disciplina fuera del alcance del resto.'
    },
    leyenda: {
      rango: 'Leyenda',
      color: '#c084fc',
      frase: 'Fuerza descomunal y respeto ganado a base de hierro puro en CGM.'
    }
  };

  var HITOS_TROFEOS = [
    {
      id: 'tr_1',
      tier: 'bronce',
      icon: 'forja_bronce',
      nombre: 'Sangre y Bronce',
      requisito: '1 entreno o 1 día entrenado',
      frase: 'El primer golpe sobre el hierro frío. Aquí empieza tu forja.',
      reqSesiones: 1, reqDias: 1, reqRacha: 1
    },
    {
      id: 'tr_5',
      tier: 'plata',
      icon: 'marinero',
      nombre: 'Lobo de Mar',
      requisito: '5 entrenos, 5 días o 2 sem racha',
      frase: 'El mar en calma nunca forjó a un marinero duro. Tú ya navegas en tormenta.',
      reqSesiones: 5, reqDias: 5, reqRacha: 2
    },
    {
      id: 'tr_10',
      tier: 'plata',
      icon: 'gladiador',
      nombre: 'Gladiador de Arena',
      requisito: '10 entrenos, 10 días o 3 sem racha',
      frase: 'Diez asaltos en la arena. Cuando otros aflojan, tú pides más discos.',
      reqSesiones: 10, reqDias: 10, reqRacha: 3
    },
    {
      id: 'tr_15',
      tier: 'oro',
      icon: 'spartano',
      nombre: 'Spartano 300',
      requisito: '15 entrenos, 15 días o 4 sem racha',
      frase: 'Sin retirada, sin rendición. Cada serie se pelea hasta el último gramo.',
      reqSesiones: 15, reqDias: 15, reqRacha: 4
    },
    {
      id: 'tr_30',
      tier: 'diamante',
      icon: 'conquistador',
      nombre: 'Conquistador',
      requisito: '30 entrenos, 30 días o 8 sem racha',
      frase: 'No vienes a probar máquinas: vienes a conquistar territorio.',
      reqSesiones: 30, reqDias: 30, reqRacha: 8
    },
    {
      id: 'tr_50',
      tier: 'leyenda',
      icon: 'coloso',
      nombre: 'Coloso Gamma · Modo Bestia',
      requisito: '50 entrenos, 50 días o 12 sem racha',
      frase: 'Fuerza bruta desatada. El hierro cruje cada vez que agarras la barra.',
      reqSesiones: 50, reqDias: 50, reqRacha: 12
    },
    {
      id: 'tr_75',
      tier: 'diamante',
      icon: 'acero',
      nombre: 'Hombre de Acero CGM',
      requisito: '75 entrenos, 75 días o 16 sem racha',
      frase: 'Inquebrantable. Cargas que doblarían a cualquiera para ti ya son rutina.',
      reqSesiones: 75, reqDias: 75, reqRacha: 16
    },
    {
      id: 'tr_100',
      tier: 'leyenda',
      icon: 'guerra',
      nombre: 'Dios de la Guerra CGM',
      requisito: '100 entrenos o 100 días entrenados',
      frase: 'Cien batallas vencidas. Ya eres leyenda viva de CGM Performance.',
      reqSesiones: 100, reqDias: 100, reqRacha: 24
    }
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

  function inferirIconoTrofeo(trf, tier) {
    if (trf && typeof trf === 'object' && trf.icon) return String(trf.icon);
    var idTxt = (trf && typeof trf === 'object' && trf.id) ? String(trf.id) : '';
    for (var i = 0; i < HITOS_TROFEOS.length; i++) {
      if (HITOS_TROFEOS[i].id === idTxt && HITOS_TROFEOS[i].icon) return HITOS_TROFEOS[i].icon;
    }
    var tit = (trf && typeof trf === 'object') ? String(trf.nombre || trf.title || '').toLowerCase() : '';
    if (tit.indexOf('spart') !== -1 || tit.indexOf('técnica') !== -1 || tit.indexOf('tecnica') !== -1) return 'spartano';
    if (tit.indexOf('conquist') !== -1) return 'conquistador';
    if (tit.indexOf('marin') !== -1 || tit.indexOf('lobo') !== -1 || tit.indexOf('corsar') !== -1) return 'marinero';
    if (tit.indexOf('bestia') !== -1 || tit.indexOf('gamma') !== -1 || tit.indexOf('colos') !== -1 || tit.indexOf('hulk') !== -1) return 'coloso';
    if (tit.indexOf('acero') !== -1 || tit.indexOf('superman') !== -1 || tit.indexOf('compromiso') !== -1) return 'acero';
    if (tit.indexOf('gladi') !== -1 || tit.indexOf('superac') !== -1) return 'gladiador';
    if (tit.indexOf('guerra') !== -1 || tit.indexOf('atleta') !== -1) return 'guerra';
    if (tit.indexOf('bronce') !== -1 || tit.indexOf('sangre') !== -1 || tit.indexOf('forja') !== -1) return 'forja_bronce';
    var t = (trf && typeof trf === 'object') ? trf.tier : (tier || trf);
    if (t === 'bronce') return 'forja_bronce';
    if (t === 'plata') return 'marinero';
    if (t === 'oro') return 'spartano';
    if (t === 'diamante') return 'conquistador';
    if (t === 'leyenda') return 'guerra';
    return 'spartano';
  }

  function svgTrofeoPorTier(tierOrObj, extraClass, iconOpt) {
    var gid = 'trf' + (++trophySvgSeq);
    var cls = 'trophy-svg' + (extraClass ? (' ' + extraClass) : '');
    var tier = (tierOrObj && typeof tierOrObj === 'object') ? (tierOrObj.tier || 'oro') : (tierOrObj || 'oro');
    var icono = iconOpt || inferirIconoTrofeo(tierOrObj, tier);

    if (icono === 'spartano') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'g" x1="12" y1="10" x2="52" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef9c3"/><stop offset="48%" stop-color="#eab308"/><stop offset="100%" stop-color="#713f12"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'r" x1="18" y1="4" x2="48" y2="26" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fca5a5"/><stop offset="45%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<path d="M10 14L8 56M54 14L56 56" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>' +
        '<polygon points="10,7 13,15 7,15" fill="#f8fafc"/><polygon points="54,7 57,15 51,15" fill="#f8fafc"/>' +
        '<circle cx="32" cy="34" r="22" fill="#0f172a" stroke="url(#' + gid + 'g)" stroke-width="2.8"/>' +
        '<circle cx="32" cy="34" r="18.5" fill="none" stroke="#dc2626" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="3 3"/>' +
        '<path d="M22 14C24 6 38 5 45 14C48 18 48 24 44 26L40 20H24Z" fill="url(#' + gid + 'r)" stroke="#fca5a5" stroke-width="1.2"/>' +
        '<path d="M21 25C21 17 43 17 43 25L45 37L38 50L34 45L34 37L38 34H26L30 37V45L26 50L19 37Z" fill="url(#' + gid + 'g)" stroke="#fef08a" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M24 31L30 33.5L26 36Z M40 31L34 33.5L38 36Z" fill="#090d16"/>' +
        '<path d="M31 35H33V48H31Z" fill="#090d16"/>' +
        '<circle cx="27" cy="33.5" r="1.2" fill="#f87171"/><circle cx="37" cy="33.5" r="1.2" fill="#f87171"/>' +
        '<path d="M23 22L28 24M41 22L36 24" stroke="#713f12" stroke-width="1.5" stroke-linecap="round"/>' +
        '</svg>';
    }

    if (icono === 'conquistador') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'd" x1="10" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#e0f2fe"/><stop offset="48%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#075985"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'g" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#b45309"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<path d="M12 52L52 12M52 52L12 12" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M46 10C52 12 54 18 52 24L44 16Z M18 10C12 12 10 18 12 24L20 16Z" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>' +
        '<polygon points="32,7 54,18 50,43 32,57 14,43 10,18" fill="#0f172a" stroke="url(#' + gid + 'd)" stroke-width="3" stroke-linejoin="round"/>' +
        '<polygon points="32,12 49,21 46,40 32,52 18,40 15,21" fill="url(#' + gid + 'd)" fill-opacity="0.22" stroke="url(#' + gid + 'g)" stroke-width="1.6"/>' +
        '<path d="M32 14C24 20 21 29 22 36L32 42L42 36C43 29 40 20 32 14Z" fill="url(#' + gid + 'd)" stroke="#f8fafc" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M17 34C22 39 42 39 47 34L44 39C38 43 26 43 20 39Z" fill="url(#' + gid + 'g)"/>' +
        '<path d="M32 14V41" stroke="#fef08a" stroke-width="1.8"/>' +
        '<polygon points="32,24 35,29 32,34 29,29" fill="#fef08a"/>' +
        '</svg>';
    }

    if (icono === 'coloso') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'gr" x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#bbf7d0"/><stop offset="45%" stop-color="#22c55e"/><stop offset="100%" stop-color="#14532d"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'st" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0f172a"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<polygon points="16,10 48,10 58,32 48,54 16,54 6,32" fill="url(#' + gid + 'st)" stroke="#4ade80" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<path d="M12 18L22 25L15 32 M52 18L42 25L49 32 M18 50L26 42 M46 50L38 42" stroke="#86efac" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="34" r="16" fill="#22c55e" fill-opacity="0.22"/>' +
        '<path d="M23 48L21 34L17 29C16 26 19 24 22 26V21C22 18 27 17 27 21V18C27 15 32 15 32 18V19C32 16 37 16 37 19V22C37 19 42 20 42 23V33L45 30C47 32 45 38 41 42V48Z" fill="url(#' + gid + 'gr)" stroke="#dcfce7" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M22 28H41M27 20V28M32 19V28M37 21V28" stroke="#14532d" stroke-width="1.8" stroke-linecap="round"/>' +
        '<polygon points="11,13 14,16 10,18" fill="#86efac"/><polygon points="53,13 50,16 54,18" fill="#86efac"/>' +
        '</svg>';
    }

    if (icono === 'acero') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'bl" x1="12" y1="10" x2="52" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#38bdf8"/><stop offset="45%" stop-color="#1d4ed8"/><stop offset="100%" stop-color="#0f172a"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'rd" x1="10" y1="10" x2="54" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#f87171"/><stop offset="50%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'go" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#ca8a04"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<polygon points="17,12 47,12 56,25 32,55 8,25" fill="url(#' + gid + 'rd)" stroke="url(#' + gid + 'go)" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<polygon points="20,16 44,16 51,25 32,49 13,25" fill="url(#' + gid + 'bl)" stroke="url(#' + gid + 'go)" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M40 19H25L20 26L34 29L25 38L32 45L43 32L29 28L34 23H42Z" fill="url(#' + gid + 'go)" stroke="#fef08a" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M18 10L24 12M46 10L40 12M32 6V9" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>';
    }

    if (icono === 'marinero') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 's" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="32" r="23" fill="#0f172a" stroke="url(#' + gid + 's)" stroke-width="3"/>' +
        '<circle cx="32" cy="32" r="19" fill="#0c4a6e" fill-opacity="0.45" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="4 3"/>' +
        '<circle cx="32" cy="17" r="4" stroke="url(#' + gid + 's)" stroke-width="2.6"/>' +
        '<path d="M32 21V48M22 25H42" stroke="url(#' + gid + 's)" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M17 35C17 45 25 49 32 49C39 49 47 45 47 35" stroke="url(#' + gid + 's)" stroke-width="3.2" stroke-linecap="round"/>' +
        '<polygon points="14,37 18,30 21,37" fill="#e2e8f0"/><polygon points="50,37 46,30 43,37" fill="#e2e8f0"/>' +
        '<path d="M20 44C23 40 27 42 32 39C37 36 41 38 44 33" stroke="#dfb85b" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 2"/>' +
        '</svg>';
    }

    if (icono === 'gladiador') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'st" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<path d="M13 51L51 13M51 51L13 13" stroke="url(#' + gid + 'st)" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M11 45L19 53M45 53L53 45" stroke="#d97706" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle cx="32" cy="32" r="17" fill="#1e293b" stroke="url(#' + gid + 'st)" stroke-width="3"/>' +
        '<circle cx="32" cy="32" r="12" fill="none" stroke="#64748b" stroke-width="1.4"/>' +
        '<circle cx="32" cy="32" r="5" fill="#d97706" stroke="#fef08a" stroke-width="1.4"/>' +
        '<path d="M22 22L41 41" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round"/>' +
        '</svg>';
    }

    if (icono === 'guerra') {
      return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
        '<defs>' +
        '  <linearGradient id="' + gid + 'g" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#dfb85b"/><stop offset="100%" stop-color="#9a6b16"/>' +
        '  </linearGradient>' +
        '  <linearGradient id="' + gid + 'v" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">' +
        '    <stop offset="0%" stop-color="#f3e8ff"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#581c87"/>' +
        '  </linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="33" r="24" fill="url(#' + gid + 'v)" fill-opacity="0.22" stroke="url(#' + gid + 'g)" stroke-width="2.4"/>' +
        '<path d="M7 33H57" stroke="url(#' + gid + 'g)" stroke-width="2.8" stroke-linecap="round"/>' +
        '<rect x="9" y="25" width="4" height="16" rx="1.5" fill="url(#' + gid + 'g)"/><rect x="51" y="25" width="4" height="16" rx="1.5" fill="url(#' + gid + 'g)"/>' +
        '<path d="M19 19L24 10L32 16L40 10L45 19Z" fill="url(#' + gid + 'g)" stroke="#fef9c3" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M21 24C21 19 43 19 43 24V34C43 39 39 43 37 44V49H27V44C25 43 21 39 21 34Z" fill="#f8fafc" stroke="#475569" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="27" cy="32" r="2.8" fill="#581c87"/><circle cx="37" cy="32" r="2.8" fill="#581c87"/>' +
        '<circle cx="27" cy="32" r="1.2" fill="#e9d5ff"/><circle cx="37" cy="32" r="1.2" fill="#e9d5ff"/>' +
        '<path d="M32 36L30 40H34Z M29 45V49 M32 45V49 M35 45V49" stroke="#334155" stroke-width="1.5" stroke-linecap="round"/>' +
        '</svg>';
    }

    // Default original Bronce: 'forja_bronce' (Yunque + Martillo forjado en bronce y llamas)
    return '<svg class="' + cls + '" viewBox="0 0 64 64" fill="none">' +
      '<defs>' +
      '  <linearGradient id="' + gid + 'b" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">' +
      '    <stop offset="0%" stop-color="#fed7aa"/><stop offset="48%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/>' +
      '  </linearGradient>' +
      '</defs>' +
      '<polygon points="21,9 43,9 55,21 55,43 43,55 21,55 9,43 9,21" fill="#1c1917" stroke="url(#' + gid + 'b)" stroke-width="3" stroke-linejoin="round"/>' +
      '<polygon points="23,13 41,13 51,23 51,41 41,51 23,51 13,41 13,23" fill="#d97706" fill-opacity="0.16" stroke="#b45309" stroke-width="1.2"/>' +
      '<path d="M18 33H45L41 39H25L22 46H43V50H19L22 41L15 36Z" fill="url(#' + gid + 'b)" stroke="#fed7aa" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M27 29L39 17M36 14L44 22L40 26L32 18Z" stroke="#f8fafc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="#94a3b8"/>' +
      '<path d="M19 21L21 24M24 16L25 20M45 26L48 24" stroke="#fb923c" stroke-width="2" stroke-linecap="round"/>' +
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
        icon: h.icon || inferirIconoTrofeo(h, h.tier),
        rangoLabel: meta.rango,
        nombre: h.nombre,
        motivo: h.requisito,
        frase: h.frase || meta.frase,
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
          icon: inferirIconoTrofeo({ icon: pt.icon, title: pt.title, tier: tTier }, tTier),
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
    var svgMarkup = svgTrofeoPorTier(trf || tier).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ');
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
