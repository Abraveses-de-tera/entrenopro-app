// =============================================================================
// ENTRENOPRO · CONTROLADOR PRINCIPAL DE LA APLICACIÓN (v1.0)
// Multi-usuario · Constructor visual de rutinas · Entreno Libre · PDF · 1RM
// 100% en castellano y compatible offline (PWA)
// =============================================================================

(function() {
  'use strict';

  var Storage = window.ENTRENO_STORAGE;
  var DB = window.ENTRENO_DB;
  var Charts = window.ENTRENO_CHARTS;
  var PdfParser = window.ENTRENO_PDF_PARSER;

  // Estado volátil en memoria de la sesión actual
  var entrenoActivo = null;
  var cronoSesionInterval = null;
  var cronoDescanso = { activo: false, duracion: 90, restante: 90, intervaloId: null };
  var keypadActivo = { exIdx: null, sIdx: null, campo: 'peso', buffer: '' };
  var setParaCambiarTipo = { exIdx: null, sIdx: null };
  var rutinaEnConstruccion = null;
  var destinoPicker = { modo: 'sesion', dayIdx: 0, exIdx: 0 }; // 'builder' | 'builder-swap' | 'sesion'
  var sesionRecienGuardadaId = null;
  var editandoPerfilId = null;
  var pesoDiscosRapido = 60;
  var bloqueoPantalla = null;
  var peticionPWA = null;
  var videoActual = { driveId: '', youtubeId: '', fuente: 'drive' };
  var rutinaIdParaCompartir = null;
  var clienteNubeParaCompartirId = null;
  var clienteNubeEditandoId = null;
  var clientesNubeCache = [];
  var cargandoClientesNube = false;
  var clientesNubeYaCargados = false;
  var ultimoEstadoAdminRefresco = null;
  var modoLoginLocal = false;
  var historialNubeTextoCache = '';

  function Cloud() {
    return window.ENTRENO_CLOUD || null;
  }

  function esAdminActivo() {
    if (Storage.esAdmin()) return true;
    var c = Cloud();
    return !!(c && c.obtenerEstado().esAdminVerificado);
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escuchar(el, ev, fn) {
    if (el) el.addEventListener(ev, fn);
  }

  function mostrarToast(msg) {
    var t = $('appToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function() {
      t.classList.remove('show');
    }, 2800);
  }

  function escaparHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Iconos SVG minimalistas de trazo fino para reemplazar emojis
  var SVG = {
    edit: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    share: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    copy: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    trash: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    play: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    history: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    weights: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>'
  };

  function obtenerInicialAvatar(perfil) {
    if (!perfil) return 'A';
    var av = String(perfil.avatar || '').trim();
    if (/^[A-Za-zÁÉÍÓÚÑ0-9]{1,2}$/.test(av)) return av.toUpperCase();
    return (perfil.nombre || 'A').charAt(0).toUpperCase();
  }

  // ===========================================================================
  // AUDIO (WEB AUDIO API) Y VIBRACIÓN HÁPTICA
  // ===========================================================================
  var AudioGym = {
    ctx: null,
    init: function() {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
    },
    sonar: function(freq, tipo, dur) {
      var ajustes = Storage.obtenerDatosUsuario().ajustes;
      if (!ajustes.sonidoActivado) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.type = tipo || 'sine';
        osc.frequency.setValueAtTime(freq || 880, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + (dur || 0.15));
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + (dur || 0.15));
      } catch (e) {}
    },
    serieHecha: function() {
      this.sonar(523.25, 'triangle', 0.1);
      var self = this;
      setTimeout(function() { self.sonar(659.25, 'triangle', 0.14); }, 100);
    },
    finDescanso: function() {
      var self = this;
      self.sonar(587.33, 'sine', 0.15);
      setTimeout(function() { self.sonar(880, 'sine', 0.15); }, 170);
      setTimeout(function() { self.sonar(1174.66, 'sine', 0.35); }, 340);
    }
  };

  function vibrar(patron) {
    var ajustes = Storage.obtenerDatosUsuario().ajustes;
    if (ajustes.vibracionActivada && 'vibrate' in navigator) {
      try { navigator.vibrate(patron || [50]); } catch (e) {}
    }
  }

  // ===========================================================================
  // NAVEGACIÓN PRINCIPAL Y REFRESCO GLOBAL DE PERFIL
  // ===========================================================================
  function cambiarPestana(tabId) {
    var vistas = document.querySelectorAll('.tab-view');
    for (var i = 0; i < vistas.length; i++) vistas[i].classList.remove('active');
    var btns = document.querySelectorAll('.nav-btn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].classList.toggle('active', btns[j].dataset.tab === tabId);
    }
    var target = $(tabId);
    if (target) target.classList.add('active');

    if (tabId === 'tab-progress') renderizarPestanaProgreso();
    if (tabId === 'tab-exercises') renderizarCatalogo();
    if (tabId === 'tab-profiles') renderizarPestanaPerfiles();
    if (tabId === 'tab-tools') actualizarTodasUtilidades();
  }

  function refrescarTodaLaApp() {
    var esAdmin = esAdminActivo();
    document.body.classList.toggle('is-admin', esAdmin);

    var perfil = Storage.obtenerPerfilActivo();
    if ($('headerProfileAvatar')) $('headerProfileAvatar').textContent = obtenerInicialAvatar(perfil);
    if ($('headerProfileName')) $('headerProfileName').textContent = perfil.nombre || 'Mi Perfil';
    if ($('headerProfileSwitchBtn')) {
      $('headerProfileSwitchBtn').style.cursor = esAdmin ? 'pointer' : 'default';
      $('headerProfileSwitchBtn').title = esAdmin ? 'Cambiar de persona' : (perfil.nombre || 'Tu cuenta');
    }

    var datos = Storage.obtenerDatosUsuario();
    var act = Storage.obtenerRutinaPorId(datos.rutinaActivaId) || (datos.rutinas && datos.rutinas[0]) || null;
    if ($('clientOwnInfoText')) {
      $('clientOwnInfoText').textContent = 'Perfil activo: ' + (perfil.nombre || 'Cliente') + (act ? ' · Plan: ' + act.titulo : '') + '. Toca «Entrenar» para comenzar o revisa tu avance en «Historial».';
    }
    if ($('settingGymKeypad')) $('settingGymKeypad').checked = datos.ajustes.tecladoTactilGym !== false;
    if ($('settingSound')) $('settingSound').checked = datos.ajustes.sonidoActivado !== false;
    if ($('settingVibrate')) $('settingVibrate').checked = datos.ajustes.vibracionActivada !== false;
    if ($('settingDefaultRest')) $('settingDefaultRest').value = datos.ajustes.descansoDefectoSegs || 90;
    if ($('soundToggleBtn')) $('soundToggleBtn').classList.toggle('active', datos.ajustes.sonidoActivado !== false);
    if ($('trainerWhatsappInput')) $('trainerWhatsappInput').value = Storage.obtenerWhatsappEntrenador();

    renderizarLobbyRutinas();
    renderizarPestanaProgreso();
    renderizarCatalogo();
    renderizarPestanaPerfiles();
    actualizarPanelNubeAdmin();
  }

  // ===========================================================================
  // LOBBY DE ENTRENAMIENTO (RUTINAS PROPIAS + DÍAS)
  // ===========================================================================
  function renderizarLobbyRutinas() {
    var esAdmin = esAdminActivo();
    var datos = Storage.obtenerDatosUsuario();
    var rutinas = datos.rutinas || [];
    var cont = $('routinesListContainer');
    var countBadge = $('routinesCountBadge');
    var daysSection = $('activeRoutineDaysSection');

    if (countBadge) {
      countBadge.textContent = esAdmin
        ? (rutinas.length + (rutinas.length === 1 ? ' rutina' : ' rutinas'))
        : (rutinas.length > 0 ? 'Tu plan activo' : 'Sin plan');
    }
    if (!cont) return;

    if (rutinas.length === 0) {
      if (!esAdmin) {
        cont.innerHTML = '<div id="clientWelcomeEmptyCard" class="empty-routines-card">' +
          '<img src="icon.png" alt="CGM Performance" style="width:66px; height:66px; border-radius:14px; border:1px solid var(--border-accent); margin-bottom:8px;">' +
          '<h3>Tu app está lista</h3>' +
          '<p>Todavía no tienes cargado tu plan de entrenamiento. Abre el enlace personalizado que te envió Carlos Graña por WhatsApp para que aparezca aquí automáticamente.</p>' +
          '</div>';
      } else {
        cont.innerHTML = '<div class="empty-routines-card">' +
          '<img src="icon.png" alt="CGM Performance" style="width:62px; height:62px; border-radius:14px; border:1px solid var(--border-accent); margin-bottom:6px;">' +
          '<h3>Empieza creando un plan</h3>' +
          '<p>Sube un PDF desde el botón superior, elige la rutina oficial de Carlos Graña o crea una nueva para enviársela a un cliente por WhatsApp:</p>' +
          '<div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">' +
          '  <button class="btn-primary" id="btnEmptyLoadCGM">Usar rutina de Carlos Graña (4 días)</button>' +
          '  <button class="btn-secondary" id="btnEmptyTemplates">Ver otras rutinas</button>' +
          '  <button class="btn-secondary" id="btnEmptyCreate">Crear rutina nueva</button>' +
          '</div>' +
          '</div>';
        escuchar($('btnEmptyLoadCGM'), 'click', function() {
          var tplCGM = DB.plantillas && DB.plantillas[0] ? JSON.parse(JSON.stringify(DB.plantillas[0])) : null;
          if (!tplCGM) return;
          var g = Storage.guardarRutina({
            id: null,
            titulo: 'Rutina Carlos Graña (4 Días)',
            descripcion: 'Plan CGM Frecuencia 1,5',
            dias: tplCGM.dias
          });
          Storage.establecerRutinaActiva(g.id);
          renderizarLobbyRutinas();
          mostrarToast('¡Rutina de Carlos Graña lista para entrenar!');
        });
        escuchar($('btnEmptyCreate'), 'click', function() { abrirConstructorRutina(null); });
        escuchar($('btnEmptyTemplates'), 'click', abrirModalPlantillas);
      }
      if (daysSection) daysSection.style.display = 'none';
      if ($('clientWeeklyStrip')) $('clientWeeklyStrip').style.display = 'none';
      return;
    }

    var strip = $('clientWeeklyStrip');
    if (strip) {
      var hist = datos.historial || [];
      var hace7d = Date.now() - (7 * 24 * 60 * 60 * 1000);
      var sesSem = 0;
      for (var hs = 0; hs < hist.length; hs++) {
        if (hist[hs].fecha && new Date(hist[hs].fecha).getTime() >= hace7d) sesSem++;
      }
      var ultTexto = 'Hoy toca empezar';
      if (hist.length > 0 && hist[0].fecha) {
        var diasDif = Math.floor((Date.now() - new Date(hist[0].fecha).getTime()) / (24 * 60 * 60 * 1000));
        ultTexto = diasDif <= 0 ? 'Hoy' : (diasDif === 1 ? 'Ayer' : ('Hace ' + diasDif + ' días'));
      }
      strip.style.display = 'grid';
      strip.innerHTML =
        '<div class="client-week-pill"><strong>' + sesSem + '</strong><small>Esta semana</small></div>' +
        '<div class="client-week-pill"><strong>' + hist.length + '</strong><small>Total entrenos</small></div>' +
        '<div class="client-week-pill"><strong>' + escaparHTML(ultTexto) + '</strong><small>Última sesión</small></div>';
    }

    var activa = Storage.obtenerRutinaPorId(datos.rutinaActivaId) || rutinas[0];
    if (activa && datos.rutinaActivaId !== activa.id) {
      Storage.establecerRutinaActiva(activa.id);
    }

    var html = '';
    for (var i = 0; i < rutinas.length; i++) {
      var r = rutinas[i];
      var esActiva = activa && activa.id === r.id;
      var numDias = Array.isArray(r.dias) ? r.dias.length : 0;

      html += '<div class="routine-item-card' + (esActiva ? ' selected' : '') + '">';
      html += '  <div class="routine-card-top">';
      html += '    <div>';
      html += '      <div class="routine-card-title">' + escaparHTML(r.titulo) + '</div>';
      html += '      <div class="routine-card-meta">' + numDias + (numDias === 1 ? ' día' : ' días') + (r.descripcion ? ' · ' + escaparHTML(r.descripcion) : '') + '</div>';
      html += '    </div>';
      if (esActiva) {
        html += '    <span class="badge-gold">Elegida</span>';
      } else {
        html += '    <button class="btn-primary-sm btn-select-rutina" data-id="' + r.id + '">Elegir</button>';
      }
      html += '  </div>';
      if (esAdmin) {
        html += '  <div class="routine-card-actions">';
        html += '    <button class="btn-secondary-sm btn-edit-rutina" data-id="' + r.id + '">' + SVG.edit + ' Editar</button>';
        html += '    <button class="btn-secondary-sm btn-share-rutina" data-id="' + r.id + '">' + SVG.share + ' WhatsApp</button>';
        html += '    <button class="btn-secondary-sm btn-dup-rutina" data-id="' + r.id + '">' + SVG.copy + ' Copiar</button>';
        html += '    <button class="btn-secondary-sm btn-del-rutina" data-id="' + r.id + '" style="color:#f87171;">' + SVG.trash + ' Borrar</button>';
        html += '  </div>';
      }
      html += '</div>';
    }
    cont.innerHTML = html;

    // Eventos de lista de rutinas
    var btnsSelect = cont.querySelectorAll('.btn-select-rutina');
    for (var a = 0; a < btnsSelect.length; a++) {
      (function(b) {
        b.addEventListener('click', function() {
          Storage.establecerRutinaActiva(b.dataset.id);
          renderizarLobbyRutinas();
        });
      })(btnsSelect[a]);
    }
    if (esAdmin) {
      var btnsEdit = cont.querySelectorAll('.btn-edit-rutina');
      for (var ed = 0; ed < btnsEdit.length; ed++) {
        (function(b) {
          b.addEventListener('click', function() {
            var rut = Storage.obtenerRutinaPorId(b.dataset.id);
            if (rut) abrirConstructorRutina(rut);
          });
        })(btnsEdit[ed]);
      }
      var btnsShare = cont.querySelectorAll('.btn-share-rutina');
      for (var sh = 0; sh < btnsShare.length; sh++) {
        (function(b) {
          b.addEventListener('click', function() { abrirModalEnlaceMagico(b.dataset.id); });
        })(btnsShare[sh]);
      }
      var btnsDup = cont.querySelectorAll('.btn-dup-rutina');
      for (var dp = 0; dp < btnsDup.length; dp++) {
        (function(b) {
          b.addEventListener('click', function() {
            Storage.duplicarRutina(b.dataset.id);
            renderizarLobbyRutinas();
            mostrarToast('Copia creada');
          });
        })(btnsDup[dp]);
      }
      var btnsDel = cont.querySelectorAll('.btn-del-rutina');
      for (var dl = 0; dl < btnsDel.length; dl++) {
        (function(b) {
          b.addEventListener('click', function() {
            if (confirm('¿Quieres borrar esta rutina? Tus marcas y días entrenados anteriores seguirán guardados.')) {
              Storage.eliminarRutina(b.dataset.id);
              renderizarLobbyRutinas();
              mostrarToast('Rutina borrada');
            }
          });
        })(btnsDel[dl]);
      }
    }

    // Renderizar Días de la Rutina Activa
    if (activa && Array.isArray(activa.dias) && activa.dias.length > 0 && daysSection) {
      daysSection.style.display = 'block';
      $('activeRoutineDaysHeading').textContent = 'Toca el día que entrenas hoy:';
      var idxSug = (datos.rotacionPorRutina && datos.rotacionPorRutina[activa.id]) || 0;
      if (idxSug >= activa.dias.length) idxSug = 0;
      var diaSug = activa.dias[idxSug];
      $('nextSuggestedDayBadge').textContent = 'Toca: ' + (diaSug.titulo || 'Día ' + (idxSug + 1));

      var gridHtml = '';
      for (var d = 0; d < activa.dias.length; d++) {
        var dia = activa.dias[d];
        var esSug = (d === idxSug);
        var numExs = Array.isArray(dia.ejercicios) ? dia.ejercicios.length : 0;
        gridHtml += '<div class="direct-day-card' + (esSug ? ' suggested' : '') + '" data-day-idx="' + d + '">';
        gridHtml += '  <span class="direct-day-badge">' + escaparHTML(dia.titulo || ('DÍA ' + (d + 1))) + (esSug ? ' · TOCA HOY' : '') + '</span>';
        gridHtml += '  <div class="direct-day-title">' + escaparHTML(dia.nombre || ('Día ' + (d + 1))) + '</div>';
        gridHtml += '  <div class="direct-day-sub">' + numExs + (numExs === 1 ? ' ejercicio' : ' ejercicios') + ' · Empezar</div>';
        gridHtml += '</div>';
      }
      $('daysDirectGrid').innerHTML = gridHtml;

      var cardsDia = $('daysDirectGrid').querySelectorAll('.direct-day-card');
      for (var c = 0; c < cardsDia.length; c++) {
        (function(card) {
          card.addEventListener('click', function() {
            iniciarEntrenamientoDesdeRutina(activa, parseInt(card.dataset.dayIdx, 10));
          });
        })(cardsDia[c]);
      }
    } else if (daysSection) {
      daysSection.style.display = 'none';
    }
  }

  // ===========================================================================
  // INICIO Y CONTROL DE SESIÓN ACTIVA (RUTINA O ENTRENO LIBRE)
  // ===========================================================================
  function buscarUltimasMarcasEjercicio(dbId, exId, exNombre) {
    var datos = Storage.obtenerDatosUsuario();
    var historial = datos.historial || [];
    var normNom = DB.normalizar(exNombre);

    for (var i = 0; i < historial.length; i++) {
      var ses = historial[i];
      if (!Array.isArray(ses.ejercicios)) continue;
      for (var e = 0; e < ses.ejercicios.length; e++) {
        var ex = ses.ejercicios[e];
        var coincide = (dbId && ex.dbId === dbId) ||
          (exId && ex.id === exId) ||
          (normNom && DB.normalizar(ex.nombre) === normNom);
        if (coincide && Array.isArray(ex.series) && ex.series.length > 0) {
          return ex.series;
        }
      }
    }
    return null;
  }

  function prepararEjercicioParaSesion(ejPlantilla, idx) {
    var dbMatch = DB.buscar(ejPlantilla.dbId || ejPlantilla.id || ejPlantilla.nombre);
    var dbIdFinal = ejPlantilla.dbId || (dbMatch ? dbMatch.id : null);
    var prevSeries = buscarUltimasMarcasEjercicio(dbIdFinal, ejPlantilla.id, ejPlantilla.nombre);
    var seriesPlantilla = Array.isArray(ejPlantilla.series) && ejPlantilla.series.length > 0
      ? ejPlantilla.series
      : [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }];

    var seriesPreparadas = seriesPlantilla.map(function(s, sIdx) {
      var prev = (prevSeries && prevSeries[sIdx]) ? prevSeries[sIdx] : null;
      return {
        numero: sIdx + 1,
        tipo: s.tipo || 'normal',
        insignia: s.insignia || 'SERIE',
        repeticionesObjetivo: s.repeticionesObjetivo || 10,
        pesoAnterior: (prev && prev.peso) ? prev.peso : null,
        repeticionesAnteriores: (prev && prev.repeticiones) ? prev.repeticiones : null,
        peso: '',
        repeticiones: '',
        completada: false
      };
    });

    return {
      id: ejPlantilla.id || ('ses_ex_' + idx + '_' + Date.now()),
      dbId: dbIdFinal,
      nombre: ejPlantilla.nombre,
      indicaciones: ejPlantilla.indicaciones || '',
      descansoSegs: ejPlantilla.descansoSegs || Storage.obtenerDatosUsuario().ajustes.descansoDefectoSegs || 90,
      tieneDescarga: seriesPreparadas.some(function(s) { return s.tipo === 'descarga'; }),
      series: seriesPreparadas
    };
  }

  function iniciarEntrenamientoDesdeRutina(rutina, diaIdx) {
    var dia = rutina.dias[diaIdx];
    if (!dia) return;

    entrenoActivo = {
      rutinaId: rutina.id,
      rutinaTitulo: rutina.titulo,
      diaIdx: diaIdx,
      diaTitulo: (dia.titulo || ('DÍA ' + (diaIdx + 1))) + (dia.nombre ? ' · ' + dia.nombre : ''),
      inicio: Date.now(),
      esLibre: false,
      ejercicios: (dia.ejercicios || []).map(function(ex, i) {
        return prepararEjercicioParaSesion(ex, i);
      })
    };

    abrirVistaEntrenoActivo();
  }

  function iniciarEntrenamientoLibre() {
    entrenoActivo = {
      rutinaId: null,
      rutinaTitulo: 'Entrenamiento Libre',
      diaIdx: 0,
      diaTitulo: 'Sesión Libre',
      inicio: Date.now(),
      esLibre: true,
      ejercicios: []
    };
    abrirVistaEntrenoActivo();
    abrirBuscadorEjercicios('sesion', 0);
  }

  function abrirVistaEntrenoActivo() {
    $('workoutLobbyView').style.display = 'none';
    $('activeWorkoutView').style.display = 'block';
    $('activeWorkoutTitle').textContent = entrenoActivo.diaTitulo;

    iniciarCronoSesion();
    dibujarEjerciciosActivos();
    vibrar([40]);
  }

  function iniciarCronoSesion() {
    if (cronoSesionInterval) clearInterval(cronoSesionInterval);
    var actualizar = function() {
      if (!entrenoActivo) return;
      var segs = Math.floor((Date.now() - entrenoActivo.inicio) / 1000);
      var m = Math.floor(segs / 60);
      var s = segs % 60;
      if ($('activeWorkoutTimer')) {
        $('activeWorkoutTimer').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
      }
    };
    actualizar();
    cronoSesionInterval = setInterval(actualizar, 1000);
  }

  function cerrarVistaEntrenoActivo() {
    if (cronoSesionInterval) { clearInterval(cronoSesionInterval); cronoSesionInterval = null; }
    detenerCronometroDescanso();
    if ($('restTimerBar')) $('restTimerBar').classList.remove('visible');
    cerrarTecladoGym();
    entrenoActivo = null;
    Storage.limpiarEntrenoEnCurso();
    $('activeWorkoutView').style.display = 'none';
    $('workoutLobbyView').style.display = 'block';
  }

  function actualizarBarraProgresoEntreno() {
    if (!entrenoActivo) return;
    var total = 0;
    var hechas = 0;
    var exs = entrenoActivo.ejercicios || [];
    for (var i = 0; i < exs.length; i++) {
      var srs = exs[i].series || [];
      total += srs.length;
      for (var j = 0; j < srs.length; j++) {
        if (srs[j].completada) hechas++;
      }
    }
    var pct = total > 0 ? Math.round((hechas / total) * 100) : 0;
    if ($('activeWorkoutProgressText')) {
      $('activeWorkoutProgressText').textContent = hechas + ' / ' + total + ' series completadas (' + pct + '%)';
    }
    if ($('activeWorkoutProgressFill')) {
      $('activeWorkoutProgressFill').style.width = pct + '%';
    }
  }

  function dibujarEjerciciosActivos() {
    var cont = $('exercisesContainer');
    if (!cont || !entrenoActivo) return;

    Storage.guardarEntrenoEnCurso(entrenoActivo);
    actualizarBarraProgresoEntreno();

    var exs = entrenoActivo.ejercicios;
    if (exs.length === 0) {
      cont.innerHTML = '<div class="empty-routines-card">' +
        '<h3>Sesión Libre Iniciada</h3>' +
        '<p>Pulsa el botón inferior "+ Añadir Ejercicio" para empezar a registrar tus series.</p>' +
        '</div>';
      return;
    }

    var datos = Storage.obtenerDatosUsuario();
    var usarKeypad = datos.ajustes.tecladoTactilGym !== false;
    var html = '';

    for (var exIdx = 0; exIdx < exs.length; exIdx++) {
      var ex = exs[exIdx];
      var todosCompletos = ex.series.length > 0 && ex.series.every(function(s) { return s.completada; });
      var notaMaquina = datos.notasEjercicios[ex.dbId || ex.id] || '';
      var matchVid = DB.buscar(ex.dbId || ex.id || ex.nombre);
      var tieneVideo = !!(matchVid && ((matchVid.driveId && matchVid.estado !== 'rehacer') || matchVid.youtubeId));
      var tienePrevios = ex.series.some(function(s) { return s.pesoAnterior !== null; });

      html += '<div class="exercise-card' + (todosCompletos ? ' completed' : '') + '" data-ex-idx="' + exIdx + '">';
      html += '  <div class="exercise-header">';
      html += '    <div>';
      html += '      <span class="exercise-number">EJERCICIO ' + (exIdx + 1) + ' DE ' + exs.length + ' · Descanso ' + ex.descansoSegs + 's</span>';
      html += '      <h3 class="exercise-name">' + escaparHTML(ex.nombre) + '</h3>';
      html += '    </div>';
      html += '    <div class="exercise-tools-btns">';
      if (tieneVideo) {
        html += '      <button type="button" class="btn-video-trigger" data-ex-idx="' + exIdx + '" title="Ver cómo se hace">' + SVG.play + ' Cómo se hace</button>';
      } else {
        html += '      <span style="font-size:10px; color:var(--text-dim); padding:6px 4px;">Sin vídeo</span>';
      }
      html += '      <button type="button" class="icon-btn btn-ex-history" data-ex-idx="' + exIdx + '" title="Ver última vez">' + SVG.history + '</button>';
      html += '      <button type="button" class="icon-btn btn-ex-plates" data-ex-idx="' + exIdx + '" title="Ver discos para la barra">' + SVG.weights + '</button>';
      html += '    </div>';
      html += '  </div>';

      if (ex.indicaciones) {
        html += '  <div class="exercise-notes-banner">' + escaparHTML(ex.indicaciones) + '</div>';
      }

      html += '  <div class="exercise-custom-note-row">';
      html += '    <input type="text" class="custom-note-input" data-ex-idx="' + exIdx + '" placeholder="Apuntar nota (ej. altura del asiento al 4...)" value="' + escaparHTML(notaMaquina) + '">';
      html += '  </div>';

      html += '  <div class="sets-table">';
      html += '    <div class="set-row-header"><span>#</span><span style="text-align:left">TIPO / ÚLTIMA VEZ</span><span>KILOS</span><span>REPES</span><span>LISTO</span></div>';

      for (var sIdx = 0; sIdx < ex.series.length; sIdx++) {
        var s = ex.series[sIdx];
        var textoAnt = (s.pesoAnterior !== null && s.repeticionesAnteriores !== null) ? (s.pesoAnterior + 'kg × ' + s.repeticionesAnteriores) : '—';
        var esCopiable = (s.pesoAnterior !== null && s.repeticionesAnteriores !== null);
        var inputAttr = usarKeypad ? ' readonly inputmode="none"' : ' type="number" step="0.5"';
        var repsAttr = usarKeypad ? ' readonly inputmode="none"' : ' type="number" step="1"';
        var focoPeso = (keypadActivo.exIdx === exIdx && keypadActivo.sIdx === sIdx && keypadActivo.campo === 'peso');
        var focoReps = (keypadActivo.exIdx === exIdx && keypadActivo.sIdx === sIdx && keypadActivo.campo === 'reps');

        html += '  <div class="set-row' + (s.completada ? ' done' : '') + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <div class="set-index">' + s.numero + '</div>';
        html += '    <div class="set-badge-col">';
        html += '      <span class="set-tag ' + s.tipo + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" title="Cambiar categoría de serie">' + escaparHTML(s.insignia) + '</span>';
        html += '      <span class="previous-hint' + (esCopiable ? ' copyable' : '') + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">Ant: ' + textoAnt + (esCopiable ? ' (tocar)' : '') + '</span>';
        html += '    </div>';
        html += '    <input type="text" class="set-input weight-input' + (focoPeso ? ' active-gym-focus' : '') + '"' + inputAttr + ' placeholder="' + (s.pesoAnterior || '0') + '" value="' + escaparHTML(s.peso) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <input type="text" class="set-input reps-input' + (focoReps ? ' active-gym-focus' : '') + '"' + repsAttr + ' placeholder="' + (s.repeticionesObjetivo || '10') + '" value="' + escaparHTML(s.repeticiones) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <div style="display:flex;justify-content:center;"><button class="check-btn toggle-set-btn" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">' + (s.completada ? '✓' : '○') + '</button></div>';
        html += '  </div>';
      }
      html += '  </div>';

      html += '  <div class="exercise-card-footer">';
      html += '    <div style="display:flex; gap:6px; flex-wrap:wrap;">';
      html += '      <button type="button" class="btn-ghost-sm btn-add-set" data-ex-idx="' + exIdx + '">+ Añadir Serie</button>';
      if (tienePrevios) {
        html += '      <button type="button" class="btn-ghost-sm btn-copy-all-prev" data-ex-idx="' + exIdx + '" style="color:var(--accent-light);">Repetir última vez</button>';
      }
      html += '    </div>';
      if (esAdminActivo()) {
        html += '    <button type="button" class="btn-ghost-sm btn-remove-ex-session" data-ex-idx="' + exIdx + '" style="color:#f87171;">Quitar ejercicio</button>';
      }
      html += '  </div>';
      html += '</div>';
    }

    cont.innerHTML = html;
    asignarEventosEjerciciosActivos();
  }

  function asignarEventosEjerciciosActivos() {
    var cont = $('exercisesContainer');
    if (!cont) return;

    var usarKeypad = Storage.obtenerDatosUsuario().ajustes.tecladoTactilGym !== false;

    // Inputs KG y REPS
    var wInputs = cont.querySelectorAll('.weight-input');
    for (var i = 0; i < wInputs.length; i++) {
      (function(inp) {
        if (usarKeypad) {
          inp.addEventListener('click', function() {
            abrirTecladoGym(parseInt(inp.dataset.exIdx, 10), parseInt(inp.dataset.setIdx, 10), 'peso');
          });
        } else {
          inp.addEventListener('input', function() {
            entrenoActivo.ejercicios[inp.dataset.exIdx].series[inp.dataset.setIdx].peso = inp.value;
            Storage.guardarEntrenoEnCurso(entrenoActivo);
          });
        }
      })(wInputs[i]);
    }

    var rInputs = cont.querySelectorAll('.reps-input');
    for (var j = 0; j < rInputs.length; j++) {
      (function(inp) {
        if (usarKeypad) {
          inp.addEventListener('click', function() {
            abrirTecladoGym(parseInt(inp.dataset.exIdx, 10), parseInt(inp.dataset.setIdx, 10), 'reps');
          });
        } else {
          inp.addEventListener('input', function() {
            entrenoActivo.ejercicios[inp.dataset.exIdx].series[inp.dataset.setIdx].repeticiones = inp.value;
            Storage.guardarEntrenoEnCurso(entrenoActivo);
          });
        }
      })(rInputs[j]);
    }

    // Check de serie completada
    var checks = cont.querySelectorAll('.toggle-set-btn');
    for (var c = 0; c < checks.length; c++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          alternarSerieCompletada(parseInt(btn.dataset.exIdx, 10), parseInt(btn.dataset.setIdx, 10));
        });
      })(checks[c]);
    }

    // Copiar marca anterior con 1 toque
    var prevs = cont.querySelectorAll('.previous-hint.copyable');
    for (var p = 0; p < prevs.length; p++) {
      (function(el) {
        el.addEventListener('click', function() {
          copiarMarcaAnterior(parseInt(el.dataset.exIdx, 10), parseInt(el.dataset.setIdx, 10));
        });
      })(prevs[p]);
    }

    // Cambiar tipo de serie
    var tags = cont.querySelectorAll('.set-tag');
    for (var t = 0; t < tags.length; t++) {
      (function(tag) {
        tag.addEventListener('click', function() {
          setParaCambiarTipo = { exIdx: parseInt(tag.dataset.exIdx, 10), sIdx: parseInt(tag.dataset.setIdx, 10) };
          $('setTypePickerTitle').textContent = 'Serie ' + (setParaCambiarTipo.sIdx + 1) + ' · Categoría';
          $('setTypePickerModal').classList.add('open');
        });
      })(tags[t]);
    }

    // Notas de ajuste de máquina
    var notas = cont.querySelectorAll('.custom-note-input');
    for (var n = 0; n < notas.length; n++) {
      (function(inp) {
        inp.addEventListener('change', function() {
          var ex = entrenoActivo.ejercicios[parseInt(inp.dataset.exIdx, 10)];
          var datos = Storage.obtenerDatosUsuario();
          datos.notasEjercicios[ex.dbId || ex.id] = inp.value.trim();
          Storage.guardarDatosUsuario(datos);
          mostrarToast('Ajuste guardado en tu perfil');
        });
      })(notas[n]);
    }

    // Botones de herramientas de tarjeta
    var btnsVid = cont.querySelectorAll('.btn-video-trigger');
    for (var v = 0; v < btnsVid.length; v++) {
      (function(b) {
        b.addEventListener('click', function() {
          var ex = entrenoActivo.ejercicios[parseInt(b.dataset.exIdx, 10)];
          if (ex) abrirModalVideo(ex.dbId || ex.id, ex.nombre);
        });
      })(btnsVid[v]);
    }

    var btnsHist = cont.querySelectorAll('.btn-ex-history');
    for (var h = 0; h < btnsHist.length; h++) {
      (function(b) {
        b.addEventListener('click', function() {
          var ex = entrenoActivo.ejercicios[parseInt(b.dataset.exIdx, 10)];
          if (ex) abrirModalHistorialEjercicio(ex.dbId || ex.id, ex.nombre);
        });
      })(btnsHist[h]);
    }

    var btnsPlat = cont.querySelectorAll('.btn-ex-plates');
    for (var pl = 0; pl < btnsPlat.length; pl++) {
      (function(b) {
        b.addEventListener('click', function() {
          var ex = entrenoActivo.ejercicios[parseInt(b.dataset.exIdx, 10)];
          var w = (ex && ex.series[0] && ex.series[0].peso) ? parseFloat(ex.series[0].peso) : 60;
          abrirCalculadoraDiscosRapida(w || 60);
        });
      })(btnsPlat[pl]);
    }

    var btnsAddSet = cont.querySelectorAll('.btn-add-set');
    for (var as = 0; as < btnsAddSet.length; as++) {
      (function(b) {
        b.addEventListener('click', function() {
          var ex = entrenoActivo.ejercicios[parseInt(b.dataset.exIdx, 10)];
          if (!ex) return;
          var ult = ex.series[ex.series.length - 1];
          ex.series.push({
            numero: ex.series.length + 1,
            tipo: 'normal',
            insignia: 'SERIE',
            repeticionesObjetivo: ult ? ult.repeticionesObjetivo : 10,
            pesoAnterior: ult ? ult.pesoAnterior : null,
            repeticionesAnteriores: ult ? ult.repeticionesAnteriores : null,
            peso: ult ? ult.peso : '',
            repeticiones: '',
            completada: false
          });
          dibujarEjerciciosActivos();
        });
      })(btnsAddSet[as]);
    }

    var btnsCopyAll = cont.querySelectorAll('.btn-copy-all-prev');
    for (var ca = 0; ca < btnsCopyAll.length; ca++) {
      (function(b) {
        b.addEventListener('click', function() {
          var ex = entrenoActivo.ejercicios[parseInt(b.dataset.exIdx, 10)];
          if (!ex) return;
          var copiadas = 0;
          for (var s = 0; s < ex.series.length; s++) {
            var sr = ex.series[s];
            if (sr.pesoAnterior !== null) {
              sr.peso = String(sr.pesoAnterior);
              if (sr.repeticionesAnteriores !== null) sr.repeticiones = String(sr.repeticionesAnteriores);
              copiadas++;
            }
          }
          if (copiadas > 0) {
            vibrar([35]);
            dibujarEjerciciosActivos();
            mostrarToast('Pesos de la última vez rellenados');
          }
        });
      })(btnsCopyAll[ca]);
    }

    var btnsRemEx = cont.querySelectorAll('.btn-remove-ex-session');
    for (var re = 0; re < btnsRemEx.length; re++) {
      (function(b) {
        b.addEventListener('click', function() {
          if (confirm('¿Quitar este ejercicio de la sesión actual?')) {
            entrenoActivo.ejercicios.splice(parseInt(b.dataset.exIdx, 10), 1);
            dibujarEjerciciosActivos();
          }
        });
      })(btnsRemEx[re]);
    }
  }

  function alternarSerieCompletada(exIdx, sIdx) {
    if (!entrenoActivo) return;
    var ex = entrenoActivo.ejercicios[exIdx];
    var s = ex ? ex.series[sIdx] : null;
    if (!s) return;

    s.completada = !s.completada;
    var ejercicioRecienCompletado = false;
    if (s.completada) {
      // Si el usuario no tecleó nada pero hay placeholder anterior o objetivo, ayudar rellenando si está vacío
      if (!s.peso && s.pesoAnterior !== null) s.peso = String(s.pesoAnterior);
      if (!s.repeticiones && s.repeticionesObjetivo && !isNaN(parseInt(s.repeticionesObjetivo, 10))) {
        s.repeticiones = String(s.repeticionesObjetivo);
      }
      AudioGym.serieHecha();
      vibrar([45]);
      iniciarCronometroDescanso(ex.descansoSegs || 90);

      // Comprobar récord personal en directo
      var pesoNum = parseFloat(s.peso);
      if (!isNaN(pesoNum) && pesoNum > 0) {
        var clavePR = ex.dbId || DB.normalizar(ex.nombre) || ex.id;
        var datosAct = Storage.obtenerDatosUsuario();
        var prPrevio = (datosAct.records && datosAct.records[clavePR]) || 0;
        if (prPrevio > 0 && pesoNum > prPrevio) {
          vibrar([60, 60, 120]);
          mostrarToast('¡Nuevo récord en ' + ex.nombre + ': ' + pesoNum + ' kg!');
        }
      }
      ejercicioRecienCompletado = ex.series.every(function(sr) { return sr.completada; });
    }
    dibujarEjerciciosActivos();

    // Auto-scroll suave al siguiente ejercicio incompleto al terminar todas las series de uno
    if (ejercicioRecienCompletado) {
      setTimeout(function() {
        var sigCard = document.querySelector('#exercisesContainer .exercise-card:not(.completed)');
        if (sigCard && typeof sigCard.scrollIntoView === 'function') {
          sigCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 250);
    }
  }

  function copiarMarcaAnterior(exIdx, sIdx) {
    if (!entrenoActivo) return;
    var s = entrenoActivo.ejercicios[exIdx].series[sIdx];
    if (!s || s.pesoAnterior === null) return;
    s.peso = String(s.pesoAnterior);
    if (s.repeticionesAnteriores !== null) s.repeticiones = String(s.repeticionesAnteriores);
    vibrar([35]);
    dibujarEjerciciosActivos();
    if (keypadActivo.exIdx === exIdx && keypadActivo.sIdx === sIdx) {
      actualizarPantallaKeypad();
    }
  }

  function finalizarEntrenamiento() {
    if (!entrenoActivo) return;
    var durSegs = Math.max(60, Math.floor((Date.now() - entrenoActivo.inicio) / 1000));
    var durMins = Math.round(durSegs / 60);

    var datos = Storage.obtenerDatosUsuario();
    var volumenTotal = 0;
    var seriesHechas = 0;
    var nuevosPRs = [];

    for (var i = 0; i < entrenoActivo.ejercicios.length; i++) {
      var ex = entrenoActivo.ejercicios[i];
      var clavePR = ex.dbId || DB.normalizar(ex.nombre) || ex.id;
      for (var j = 0; j < ex.series.length; j++) {
        var s = ex.series[j];
        if (s.completada) {
          seriesHechas++;
          var w = parseFloat(s.peso);
          var r = parseInt(s.repeticiones, 10);
          if (!isNaN(w) && !isNaN(r) && w > 0 && r > 0) {
            if (s.tipo !== 'calentamiento') {
              volumenTotal += w * r;
            }
            var prActual = datos.records[clavePR] || 0;
            if (w > prActual) {
              datos.records[clavePR] = w;
              nuevosPRs.push(ex.nombre + ' (' + w + ' kg)');
            }
          }
        }
      }
    }

    if (seriesHechas === 0) {
      if (!confirm('No has marcado ninguna serie completada. ¿Quieres guardar la sesión igualmente?')) return;
    }

    var sesionNueva = {
      id: Storage.generarId('ses'),
      fecha: new Date().toISOString(),
      duracionMinutos: durMins,
      rutinaId: entrenoActivo.rutinaId,
      rutinaTitulo: entrenoActivo.rutinaTitulo,
      diaTitulo: entrenoActivo.diaTitulo,
      volumenKg: Math.round(volumenTotal),
      seriesCompletadas: seriesHechas,
      esfuerzo: null,
      prs: nuevosPRs,
      ejercicios: entrenoActivo.ejercicios
    };
    datos.historial.unshift(sesionNueva);

    // Avanzar rotación de día si venía de una rutina guardada
    if (entrenoActivo.rutinaId) {
      var rut = Storage.obtenerRutinaPorId(entrenoActivo.rutinaId);
      if (rut && rut.dias.length > 0) {
        datos.rotacionPorRutina[entrenoActivo.rutinaId] = (entrenoActivo.diaIdx + 1) % rut.dias.length;
      }
    }

    Storage.guardarDatosUsuario(datos);
    if (Cloud()) {
      Cloud().subirSesionClienteANube(sesionNueva, datos.historial.length);
    }
    cerrarVistaEntrenoActivo();
    refrescarTodaLaApp();
    lanzarConfeti();
    abrirModalEntrenoTerminado(sesionNueva.id);
  }

  function construirResumenWhatsAppSesion(ses) {
    if (!ses) return '';
    var perfil = Storage.obtenerPerfilActivo();
    var lineas = [];
    lineas.push('ENTRENAMIENTO COMPLETADO · CGM PERFORMANCE');
    lineas.push('Atleta: ' + (perfil ? perfil.nombre : 'Cliente'));
    if (ses.rutinaTitulo) lineas.push('Plan: ' + ses.rutinaTitulo);
    lineas.push('Día: ' + (ses.diaTitulo || 'Entrenamiento'));
    lineas.push('Resumen: ' + (ses.duracionMinutos || 0) + ' min · ' + (ses.seriesCompletadas || 0) + ' series · ' + (ses.volumenKg || 0) + ' kg movidos');
    if (ses.esfuerzo) lineas.push('Sensación: ' + ses.esfuerzo);
    if (Array.isArray(ses.prs) && ses.prs.length > 0) {
      lineas.push('Nuevos récords: ' + ses.prs.join(', '));
    }
    lineas.push('');

    var exs = ses.ejercicios || [];
    for (var i = 0; i < exs.length; i++) {
      var ex = exs[i];
      var hechas = (ex.series || []).filter(function(s) { return s.completada; });
      if (hechas.length === 0) continue;
      var txtSeries = hechas.map(function(s) {
        if (s.peso && s.repeticiones) return s.peso + 'kg×' + s.repeticiones;
        if (s.repeticiones) return s.repeticiones + ' reps';
        return 'hecha';
      }).join(', ');
      lineas.push('• ' + ex.nombre + ': ' + txtSeries);
    }
    return lineas.join('\n');
  }

  function construirUrlWhatsAppResumen(texto) {
    var datos = Storage.obtenerDatosUsuario();
    var tel = datos.whatsappEntrenador || Storage.obtenerWhatsappEntrenador();
    return tel
      ? ('https://wa.me/' + encodeURIComponent(tel) + '?text=' + encodeURIComponent(texto))
      : ('https://wa.me/?text=' + encodeURIComponent(texto));
  }

  function actualizarVistaModalEntrenoTerminado() {
    var datos = Storage.obtenerDatosUsuario();
    var ses = (datos.historial || []).filter(function(x) { return x.id === sesionRecienGuardadaId; })[0];
    if (!ses) return;

    if ($('wcTitle')) $('wcTitle').textContent = ses.diaTitulo || '¡Entrenamiento terminado!';
    if ($('wcStatsBox')) {
      $('wcStatsBox').innerHTML =
        '<div class="wc-stat-pill"><strong>' + (ses.duracionMinutos || 0) + ' min</strong><small>Duración</small></div>' +
        '<div class="wc-stat-pill"><strong>' + (ses.seriesCompletadas || 0) + '</strong><small>Series</small></div>' +
        '<div class="wc-stat-pill"><strong>' + (ses.volumenKg || 0) + ' kg</strong><small>Movidos</small></div>';
    }
    if ($('wcPrBox')) {
      if (Array.isArray(ses.prs) && ses.prs.length > 0) {
        $('wcPrBox').style.display = 'block';
        $('wcPrBox').textContent = '¡Nuevo récord personal! ' + ses.prs.join(' · ');
      } else {
        $('wcPrBox').style.display = 'none';
      }
    }
    var pills = document.querySelectorAll('#wcEffortPills .effort-pill-btn');
    for (var i = 0; i < pills.length; i++) {
      pills[i].classList.toggle('active', ses.esfuerzo === pills[i].dataset.effort);
    }
    var textoWa = construirResumenWhatsAppSesion(ses);
    if ($('btnSendWorkoutWhatsApp')) {
      $('btnSendWorkoutWhatsApp').href = construirUrlWhatsAppResumen(textoWa);
    }
  }

  function abrirModalEntrenoTerminado(sesionId) {
    sesionRecienGuardadaId = sesionId;
    actualizarVistaModalEntrenoTerminado();
    if ($('workoutCompleteModal')) $('workoutCompleteModal').classList.add('open');
  }

  // ===========================================================================
  // CRONÓMETRO DE DESCANSO CON AVISO 3-2-1 Y CAMPANA
  // ===========================================================================
  function iniciarCronometroDescanso(segundos) {
    detenerCronometroDescanso();
    cronoDescanso.duracion = segundos || 90;
    cronoDescanso.restante = cronoDescanso.duracion;
    cronoDescanso.activo = true;

    if ($('restTimerBar')) $('restTimerBar').classList.add('visible');
    actualizarPantallaDescanso();

    var inicio = Date.now();
    var objMs = cronoDescanso.duracion * 1000;

    cronoDescanso.intervaloId = setInterval(function() {
      var restMs = objMs - (Date.now() - inicio);
      var restSegs = Math.ceil(restMs / 1000);
      if (restSegs <= 0) {
        detenerCronometroDescanso();
        if ($('restTimerSeconds')) $('restTimerSeconds').textContent = '00:00';
        AudioGym.finDescanso();
        vibrar([200, 100, 200, 100, 350]);
        setTimeout(function() {
          if ($('restTimerBar') && !cronoDescanso.activo) $('restTimerBar').classList.remove('visible');
        }, 3000);
      } else {
        if (restSegs !== cronoDescanso.restante && restSegs <= 3 && restSegs >= 1) {
          AudioGym.sonar(760, 'sine', 0.08);
          vibrar([35]);
        }
        cronoDescanso.restante = restSegs;
        actualizarPantallaDescanso();
      }
    }, 250);
  }

  function detenerCronometroDescanso() {
    if (cronoDescanso.intervaloId) { clearInterval(cronoDescanso.intervaloId); cronoDescanso.intervaloId = null; }
    cronoDescanso.activo = false;
  }

  function actualizarPantallaDescanso() {
    var m = Math.floor(cronoDescanso.restante / 60);
    var s = cronoDescanso.restante % 60;
    if ($('restTimerSeconds')) $('restTimerSeconds').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    var circ = $('timerProgressCircle');
    if (circ) {
      var fr = Math.max(0, Math.min(1, cronoDescanso.restante / Math.max(1, cronoDescanso.duracion)));
      circ.style.strokeDashoffset = 113.1 * (1 - fr);
    }
  }

  // ===========================================================================
  // SMART GYM KEYPAD
  // ===========================================================================
  function abrirTecladoGym(exIdx, sIdx, campo) {
    if (!entrenoActivo || !entrenoActivo.ejercicios[exIdx] || !entrenoActivo.ejercicios[exIdx].series[sIdx]) return;
    keypadActivo = { exIdx: exIdx, sIdx: sIdx, campo: campo || 'peso', buffer: '' };

    var ex = entrenoActivo.ejercicios[exIdx];
    var s = ex.series[sIdx];
    $('keypadExName').textContent = ex.nombre;
    $('keypadSetBadge').textContent = 'Serie ' + s.numero + ' (' + s.insignia + ')';
    $('keypadPrevHint').textContent = (s.pesoAnterior !== null) ? (s.pesoAnterior + 'k×' + s.repeticionesAnteriores) : 'Anterior';

    seleccionarCampoKeypad(campo || 'peso');
    $('gymKeypadSheet').classList.add('open');
    dibujarEjerciciosActivos();
  }

  function cerrarTecladoGym() {
    keypadActivo = { exIdx: null, sIdx: null, campo: 'peso', buffer: '' };
    if ($('gymKeypadSheet')) $('gymKeypadSheet').classList.remove('open');
    if (entrenoActivo) dibujarEjerciciosActivos();
  }

  function seleccionarCampoKeypad(campo) {
    keypadActivo.campo = campo;
    keypadActivo.buffer = '';
    $('keypadTabWeight').classList.toggle('active', campo === 'peso');
    $('keypadTabReps').classList.toggle('active', campo === 'reps');
    $('keypadWeightSteppers').style.display = (campo === 'peso') ? 'flex' : 'none';
    $('keypadRepsSteppers').style.display = (campo === 'reps') ? 'flex' : 'none';
    actualizarPantallaKeypad();
  }

  function actualizarPantallaKeypad() {
    if (keypadActivo.exIdx === null) return;
    var s = entrenoActivo.ejercicios[keypadActivo.exIdx].series[keypadActivo.sIdx];
    $('keypadDisplayWeight').textContent = (keypadActivo.campo === 'peso' && keypadActivo.buffer !== '') ? keypadActivo.buffer : (s.peso || '0');
    $('keypadDisplayReps').textContent = (keypadActivo.campo === 'reps' && keypadActivo.buffer !== '') ? keypadActivo.buffer : (s.repeticiones || '0');
  }

  function presionarTeclaKeypad(k) {
    if (keypadActivo.exIdx === null) return;
    var s = entrenoActivo.ejercicios[keypadActivo.exIdx].series[keypadActivo.sIdx];
    if (k === 'backspace') {
      keypadActivo.buffer = keypadActivo.buffer.slice(0, -1);
    } else if (k === '.') {
      if (keypadActivo.campo === 'peso' && keypadActivo.buffer.indexOf('.') === -1) {
        keypadActivo.buffer = (keypadActivo.buffer === '' ? '0' : keypadActivo.buffer) + '.';
      }
    } else {
      if (keypadActivo.buffer.length < 6) keypadActivo.buffer += k;
    }

    if (keypadActivo.campo === 'peso') s.peso = keypadActivo.buffer;
    else s.repeticiones = keypadActivo.buffer;
    vibrar([15]);
    actualizarPantallaKeypad();
    dibujarEjerciciosActivos();
  }

  function aplicarDeltaPesoKeypad(delta) {
    if (keypadActivo.exIdx === null) return;
    var s = entrenoActivo.ejercicios[keypadActivo.exIdx].series[keypadActivo.sIdx];
    var actual = parseFloat(s.peso || s.pesoAnterior || 0) || 0;
    var nuevo = Math.max(0, Math.round((actual + delta) * 10) / 10);
    s.peso = String(nuevo);
    keypadActivo.buffer = '';
    vibrar([20]);
    actualizarPantallaKeypad();
    dibujarEjerciciosActivos();
  }

  function aplicarRepsKeypad(valorExacto, delta) {
    if (keypadActivo.exIdx === null) return;
    var s = entrenoActivo.ejercicios[keypadActivo.exIdx].series[keypadActivo.sIdx];
    var nuevo = valorExacto !== null ? valorExacto : Math.max(0, (parseInt(s.repeticiones || s.repeticionesObjetivo || 0, 10) || 0) + delta);
    s.repeticiones = String(nuevo);
    keypadActivo.buffer = '';
    vibrar([20]);
    actualizarPantallaKeypad();
    dibujarEjerciciosActivos();
  }

  // ===========================================================================
  // CONSTRUCTOR VISUAL DE RUTINAS (CREAR / EDITAR / REVISIÓN DE PDF)
  // ===========================================================================
  function abrirConstructorRutina(rutinaBase) {
    if (rutinaBase) {
      rutinaEnConstruccion = JSON.parse(JSON.stringify(rutinaBase));
      $('builderModalTitle').textContent = rutinaBase.id ? 'Editar Rutina' : 'Revisar y Guardar Rutina';
    } else {
      rutinaEnConstruccion = {
        id: null,
        titulo: '',
        descripcion: '',
        dias: [{ id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Día 1', ejercicios: [] }]
      };
      $('builderModalTitle').textContent = 'Crear Nueva Rutina';
    }

    $('builderRoutineTitle').value = rutinaEnConstruccion.titulo || '';
    $('builderRoutineDesc').value = rutinaEnConstruccion.descripcion || '';
    renderizarDiasConstructor();
    $('routineBuilderModal').classList.add('open');
  }

  function cerrarConstructorRutina() {
    $('routineBuilderModal').classList.remove('open');
    rutinaEnConstruccion = null;
    clienteNubeEditandoId = null;
  }

  function renderizarDiasConstructor() {
    var cont = $('builderDaysContainer');
    if (!cont || !rutinaEnConstruccion) return;

    var html = '';
    for (var d = 0; d < rutinaEnConstruccion.dias.length; d++) {
      var dia = rutinaEnConstruccion.dias[d];
      html += '<div class="builder-day-card" data-day-idx="' + d + '">';
      html += '  <div class="builder-day-header">';
      html += '    <span class="badge-gold">DÍA ' + (d + 1) + '</span>';
      html += '    <input type="text" class="form-input builder-day-name" data-day-idx="' + d + '" value="' + escaparHTML(dia.nombre || '') + '" placeholder="Nombre del día (ej. Torso, Pierna...)">';
      html += '    <button type="button" class="btn-secondary-sm btn-builder-dup-day" data-day-idx="' + d + '" title="Duplicar día">' + SVG.copy + '</button>';
      html += '    <button type="button" class="btn-danger-ghost btn-builder-del-day" data-day-idx="' + d + '" title="Eliminar día">' + SVG.trash + '</button>';
      html += '  </div>';

      for (var e = 0; e < dia.ejercicios.length; e++) {
        var ex = dia.ejercicios[e];
        var numSeries = Array.isArray(ex.series) ? ex.series.length : 3;
        var repsObj = (ex.series && ex.series[0]) ? ex.series[0].repeticionesObjetivo : 10;
        var dbMatch = DB.buscar(ex.dbId || ex.nombre);
        var tieneVideo = !!(dbMatch && ((dbMatch.driveId && dbMatch.estado === 'disponible') || dbMatch.youtubeId));

        html += '  <div class="builder-ex-row">';
        html += '    <div class="builder-ex-top">';
        html += '      <div><strong>' + (e + 1) + '. ' + escaparHTML(ex.nombre) + '</strong> ' + (tieneVideo ? '<span style="font-size:10px;color:#4ade80;">(con vídeo)</span>' : '<span style="font-size:10px;color:#f59e0b;">(sin vídeo)</span>') + '</div>';
        html += '      <div style="display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end;">';
        html += '        <button type="button" class="btn-secondary-sm btn-b-swap" data-d="' + d + '" data-e="' + e + '" title="Cambiar o enlazar vídeo">Vídeo</button>';
        if (e > 0) html += '<button type="button" class="btn-secondary-sm btn-b-up" data-d="' + d + '" data-e="' + e + '">▲</button>';
        if (e < dia.ejercicios.length - 1) html += '<button type="button" class="btn-secondary-sm btn-b-down" data-d="' + d + '" data-e="' + e + '">▼</button>';
        html += '        <button type="button" class="btn-secondary-sm btn-b-del" data-d="' + d + '" data-e="' + e + '" style="color:#f87171;">✕</button>';
        html += '      </div>';
        html += '    </div>';
        html += '    <div class="builder-ex-controls">';
        html += '      <div><label class="input-label">Series</label><input type="number" min="1" max="15" class="form-input b-series-count" data-d="' + d + '" data-e="' + e + '" value="' + numSeries + '"></div>';
        html += '      <div><label class="input-label">Reps Obj.</label><input type="text" class="form-input b-reps-target" data-d="' + d + '" data-e="' + e + '" value="' + escaparHTML(repsObj) + '"></div>';
        html += '      <div><label class="input-label">Descanso (s)</label><input type="number" step="15" min="15" class="form-input b-rest-secs" data-d="' + d + '" data-e="' + e + '" value="' + (ex.descansoSegs || 90) + '"></div>';
        html += '    </div>';
        html += '    <div class="builder-ex-notes-row"><input type="text" class="form-input b-ex-notes" data-d="' + d + '" data-e="' + e + '" value="' + escaparHTML(ex.indicaciones || '') + '" placeholder="Indicaciones / RIR para el cliente (opcional)..."></div>';
        html += '  </div>';
      }

      html += '  <button class="btn-secondary-sm btn-builder-add-ex" data-day-idx="' + d + '" style="width:100%; padding:8px;">+ Añadir Ejercicio al Día ' + (d + 1) + '</button>';
      html += '</div>';
    }
    cont.innerHTML = html;

    // Eventos dentro del constructor
    var dayNames = cont.querySelectorAll('.builder-day-name');
    for (var dn = 0; dn < dayNames.length; dn++) {
      (function(inp) {
        inp.addEventListener('input', function() {
          rutinaEnConstruccion.dias[inp.dataset.dayIdx].nombre = inp.value;
        });
      })(dayNames[dn]);
    }
    var dupDays = cont.querySelectorAll('.btn-builder-dup-day');
    for (var dpd = 0; dpd < dupDays.length; dpd++) {
      (function(b) {
        b.addEventListener('click', function() {
          var idxD = parseInt(b.dataset.dayIdx, 10);
          var origDia = rutinaEnConstruccion.dias[idxD];
          if (!origDia) return;
          var copiaDia = JSON.parse(JSON.stringify(origDia));
          copiaDia.id = 'D' + (rutinaEnConstruccion.dias.length + 1);
          copiaDia.numero = rutinaEnConstruccion.dias.length + 1;
          copiaDia.titulo = 'DÍA ' + copiaDia.numero;
          copiaDia.nombre = (origDia.nombre || ('Día ' + (idxD + 1))) + ' (Copia)';
          rutinaEnConstruccion.dias.splice(idxD + 1, 0, copiaDia);
          renderizarDiasConstructor();
          mostrarToast('Día duplicado');
        });
      })(dupDays[dpd]);
    }
    var delDays = cont.querySelectorAll('.btn-builder-del-day');
    for (var dd = 0; dd < delDays.length; dd++) {
      (function(b) {
        b.addEventListener('click', function() {
          if (rutinaEnConstruccion.dias.length <= 1) return mostrarToast('La rutina debe tener al menos 1 día');
          rutinaEnConstruccion.dias.splice(parseInt(b.dataset.dayIdx, 10), 1);
          renderizarDiasConstructor();
        });
      })(delDays[dd]);
    }
    var addExs = cont.querySelectorAll('.btn-builder-add-ex');
    for (var ae = 0; ae < addExs.length; ae++) {
      (function(b) {
        b.addEventListener('click', function() {
          abrirBuscadorEjercicios('builder', parseInt(b.dataset.dayIdx, 10));
        });
      })(addExs[ae]);
    }
    var bUps = cont.querySelectorAll('.btn-b-up');
    for (var u = 0; u < bUps.length; u++) {
      (function(b) {
        b.addEventListener('click', function() {
          var arr = rutinaEnConstruccion.dias[b.dataset.d].ejercicios;
          var idx = parseInt(b.dataset.e, 10);
          var tmp = arr[idx - 1]; arr[idx - 1] = arr[idx]; arr[idx] = tmp;
          renderizarDiasConstructor();
        });
      })(bUps[u]);
    }
    var bDowns = cont.querySelectorAll('.btn-b-down');
    for (var dw = 0; dw < bDowns.length; dw++) {
      (function(b) {
        b.addEventListener('click', function() {
          var arr = rutinaEnConstruccion.dias[b.dataset.d].ejercicios;
          var idx = parseInt(b.dataset.e, 10);
          var tmp = arr[idx + 1]; arr[idx + 1] = arr[idx]; arr[idx] = tmp;
          renderizarDiasConstructor();
        });
      })(bDowns[dw]);
    }
    var bDels = cont.querySelectorAll('.btn-b-del');
    for (var de = 0; de < bDels.length; de++) {
      (function(b) {
        b.addEventListener('click', function() {
          rutinaEnConstruccion.dias[b.dataset.d].ejercicios.splice(parseInt(b.dataset.e, 10), 1);
          renderizarDiasConstructor();
        });
      })(bDels[de]);
    }
    var sCounts = cont.querySelectorAll('.b-series-count');
    for (var sc = 0; sc < sCounts.length; sc++) {
      (function(inp) {
        inp.addEventListener('change', function() {
          var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
          var cant = Math.min(15, Math.max(1, parseInt(inp.value, 10) || 3));
          var repObj = (ex.series[0] ? ex.series[0].repeticionesObjetivo : 10);
          while (ex.series.length < cant) ex.series.push({ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: repObj });
          if (ex.series.length > cant) ex.series.length = cant;
        });
      })(sCounts[sc]);
    }
    var rTargets = cont.querySelectorAll('.b-reps-target');
    for (var rt = 0; rt < rTargets.length; rt++) {
      (function(inp) {
        inp.addEventListener('input', function() {
          var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
          for (var s = 0; s < ex.series.length; s++) ex.series[s].repeticionesObjetivo = inp.value;
        });
      })(rTargets[rt]);
    }
    var rSecs = cont.querySelectorAll('.b-rest-secs');
    for (var rs = 0; rs < rSecs.length; rs++) {
      (function(inp) {
        inp.addEventListener('change', function() {
          var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
          ex.descansoSegs = Math.max(15, parseInt(inp.value, 10) || 90);
        });
      })(rSecs[rs]);
    }
    var exNotes = cont.querySelectorAll('.b-ex-notes');
    for (var en = 0; en < exNotes.length; en++) {
      (function(inp) {
        inp.addEventListener('input', function() {
          var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
          ex.indicaciones = inp.value;
        });
      })(exNotes[en]);
    }
    var bSwaps = cont.querySelectorAll('.btn-b-swap');
    for (var sw = 0; sw < bSwaps.length; sw++) {
      (function(b) {
        b.addEventListener('click', function() {
          abrirBuscadorEjercicios('builder-swap', parseInt(b.dataset.d, 10), parseInt(b.dataset.e, 10));
        });
      })(bSwaps[sw]);
    }
  }

  async function guardarRutinaDesdeConstructor() {
    if (!rutinaEnConstruccion) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    rutinaEnConstruccion.titulo = ($('builderRoutineTitle') ? $('builderRoutineTitle').value : '').trim() || 'Mi Rutina Personalizada';
    rutinaEnConstruccion.descripcion = ($('builderRoutineDesc') ? $('builderRoutineDesc').value : '').trim();

    try {
      var clienteCloudId = clienteNubeEditandoId;
      var guardada = Storage.guardarRutina(rutinaEnConstruccion);
      Storage.establecerRutinaActiva(guardada.id);
      if (clienteCloudId && Cloud() && Cloud().obtenerEstado().esAdminVerificado) {
        await Cloud().actualizarRutinaClienteExistente(clienteCloudId, guardada);
        mostrarToast('Rutina actualizada y enviada al móvil del cliente');
        cargarListaClientesNube();
      } else {
        mostrarToast('Rutina "' + guardada.titulo + '" guardada correctamente');
      }
      cerrarConstructorRutina();
      renderizarLobbyRutinas();
    } catch (err) {
      alert('No se pudo guardar la rutina: ' + err.message);
    }
  }

  // ===========================================================================
  // BUSCADOR DE EJERCICIOS (PARA CONSTRUCTOR, SESIÓN ACTIVA Y CATÁLOGO)
  // ===========================================================================
  function poblarGruposEnSelect(selectEl) {
    if (!selectEl) return;
    var grupos = DB.grupos();
    var html = '<option value="">Todos los músculos</option>';
    for (var i = 0; i < grupos.length; i++) {
      html += '<option value="' + escaparHTML(grupos[i]) + '">' + escaparHTML(grupos[i]) + '</option>';
    }
    selectEl.innerHTML = html;
  }

  function abrirBuscadorEjercicios(modo, dayIdx, exIdx) {
    destinoPicker = { modo: modo, dayIdx: dayIdx || 0, exIdx: exIdx || 0 };
    poblarGruposEnSelect($('pickerGroupSelect'));
    $('pickerSearchInput').value = '';
    renderizarResultadosPicker();
    $('exercisePickerModal').classList.add('open');
  }

  function coincideBusquedaEjercicio(ex, textoNorm) {
    if (!textoNorm) return true;
    var nombreNorm = DB.normalizar(ex.nombre);
    var grupoNorm = DB.normalizar(ex.grupo || '');
    var palabras = textoNorm.split(' ').filter(Boolean);
    for (var i = 0; i < palabras.length; i++) {
      if (nombreNorm.indexOf(palabras[i]) === -1 && grupoNorm.indexOf(palabras[i]) === -1) {
        return false;
      }
    }
    return true;
  }

  function renderizarResultadosPicker() {
    var cont = $('pickerResultsContainer');
    if (!cont) return;
    var txt = DB.normalizar($('pickerSearchInput').value || '');
    var grp = $('pickerGroupSelect').value || '';
    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      return coincideBusquedaEjercicio(ex, txt);
    });

    if (lista.length === 0) {
      cont.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-dim);">No se encontraron ejercicios. Usa "+ Crear Ejercicio Nuevo" abajo.</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < lista.length; i++) {
      var ex = lista[i];
      var tieneVid = (ex.driveId && ex.estado === 'disponible') || ex.youtubeId;
      html += '<div class="catalog-ex-item" style="margin-bottom:6px; cursor:pointer;" data-db-id="' + escaparHTML(ex.id) + '">';
      html += '  <div><strong>' + escaparHTML(ex.nombre) + '</strong><div style="font-size:11px; color:var(--text-dim);">' + escaparHTML(ex.grupo) + (tieneVid ? ' · Con vídeo' : '') + '</div></div>';
      html += '  <button class="btn-primary-sm">+ Añadir</button>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var items = cont.querySelectorAll('.catalog-ex-item');
    for (var k = 0; k < items.length; k++) {
      (function(row) {
        row.addEventListener('click', function() {
          var ej = DB.buscar(row.dataset.dbId);
          if (!ej) return;
          if (destinoPicker.modo === 'builder' && rutinaEnConstruccion) {
            var dia = rutinaEnConstruccion.dias[destinoPicker.dayIdx];
            if (dia) {
              dia.ejercicios.push({
                id: 'ex_' + Date.now() + '_' + dia.ejercicios.length,
                dbId: ej.id,
                nombre: ej.nombre,
                indicaciones: '',
                descansoSegs: Storage.obtenerDatosUsuario().ajustes.descansoDefectoSegs || 90,
                series: [
                  { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
                  { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
                  { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }
                ]
              });
              renderizarDiasConstructor();
            }
          } else if (destinoPicker.modo === 'builder-swap' && rutinaEnConstruccion) {
            var diaSw = rutinaEnConstruccion.dias[destinoPicker.dayIdx];
            var exSw = diaSw ? diaSw.ejercicios[destinoPicker.exIdx] : null;
            if (exSw) {
              var origPdf = exSw.nombreOriginalPdf || exSw.nombre;
              exSw.dbId = ej.id;
              exSw.nombre = ej.nombre;
              if (origPdf) Storage.guardarSinonimoPdf(origPdf, ej.id);
              renderizarDiasConstructor();
              mostrarToast('Enlazado a "' + ej.nombre + '" y guardado para futuros PDFs');
            }
          } else if (destinoPicker.modo === 'sesion' && entrenoActivo) {
            var nuevoEx = prepararEjercicioParaSesion({ dbId: ej.id, nombre: ej.nombre }, entrenoActivo.ejercicios.length);
            entrenoActivo.ejercicios.push(nuevoEx);
            dibujarEjerciciosActivos();
          }
          $('exercisePickerModal').classList.remove('open');
        });
      })(items[k]);
    }
  }

  function renderizarCatalogo() {
    var cont = $('catalogListContainer');
    if (!cont) return;
    var selectGrp = $('catalogGroupSelect');
    if (selectGrp && selectGrp.options.length <= 1) poblarGruposEnSelect(selectGrp);

    var txt = DB.normalizar($('catalogSearchInput') ? $('catalogSearchInput').value : '');
    var grp = selectGrp ? selectGrp.value : '';
    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      return coincideBusquedaEjercicio(ex, txt);
    });

    var html = '';
    for (var i = 0; i < lista.length; i++) {
      var ex = lista[i];
      var disp = (ex.driveId && ex.estado === 'disponible') || ex.youtubeId;
      html += '<div class="catalog-ex-item">';
      html += '  <div style="min-width:0;">';
      html += '    <strong style="font-size:13px; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + escaparHTML(ex.nombre) + '</strong>';
      html += '    <small style="font-size:11px; color:var(--text-dim);">' + escaparHTML(ex.grupo) + (ex.esPropio ? ' · Propio' : '') + '</small>';
      html += '  </div>';
      if (disp) {
        html += '  <button class="btn-video-trigger btn-cat-vid" data-id="' + escaparHTML(ex.id) + '" data-nombre="' + escaparHTML(ex.nombre) + '" aria-label="Ver vídeo">' + SVG.play + '</button>';
      }
      html += '</div>';
    }
    cont.innerHTML = html;

    var btns = cont.querySelectorAll('.btn-cat-vid');
    for (var b = 0; b < btns.length; b++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          abrirModalVideo(btn.dataset.id, btn.dataset.nombre);
        });
      })(btns[b]);
    }
  }

  // ===========================================================================
  // PESTAÑA DE PROGRESO, VOLUMEN MUSCULAR, PESO CORPORAL E HISTORIAL
  // ===========================================================================
  function renderizarPestanaProgreso() {
    var datos = Storage.obtenerDatosUsuario();
    var hist = datos.historial || [];

    var volTotal = 0;
    var hace7d = Date.now() - (7 * 24 * 60 * 60 * 1000);
    var sesSemana = 0;
    for (var i = 0; i < hist.length; i++) {
      volTotal += hist[i].volumenKg || 0;
      if (hist[i].fecha && new Date(hist[i].fecha).getTime() >= hace7d) sesSemana++;
    }

    if ($('statTotalSessions')) $('statTotalSessions').textContent = hist.length;
    if ($('statTotalVolume')) $('statTotalVolume').textContent = volTotal >= 1000 ? (Math.round(volTotal / 100) / 10 + ' t') : (volTotal + ' kg');
    if ($('statWeeklySessions')) $('statWeeklySessions').textContent = sesSemana;

    var ultPeso = (datos.pesoCorporal && datos.pesoCorporal.length > 0) ? datos.pesoCorporal[datos.pesoCorporal.length - 1].pesoKg + ' kg' : '-- kg';
    if ($('statCurrentBodyWeight')) $('statCurrentBodyWeight').textContent = ultPeso;

    Charts.renderizarVolumenMuscular('muscleVolumeContainer', hist);
    Charts.renderizarGraficaPesoCorporal('bodyWeightChartContainer', datos.pesoCorporal);

    // Poblar selector de ejercicio para gráfica 1RM con ejercicios que tengan marcas o de la BD
    var selEx = $('progressExerciseSelect');
    if (selEx) {
      var usados = {};
      for (var h = 0; h < hist.length; h++) {
        var exs = hist[h].ejercicios || [];
        for (var e = 0; e < exs.length; e++) {
          var key = exs[e].dbId || exs[e].nombre;
          if (!usados[key]) usados[key] = exs[e].nombre;
        }
      }
      var selPrev = selEx.value;
      var keys = Object.keys(usados);
      if (keys.length === 0) {
        var base = DB.obtenerLista().slice(0, 15);
        for (var b = 0; b < base.length; b++) usados[base[b].id] = base[b].nombre;
        keys = Object.keys(usados);
      }
      var optHtml = '';
      for (var k = 0; k < keys.length; k++) {
        optHtml += '<option value="' + escaparHTML(keys[k]) + '">' + escaparHTML(usados[keys[k]]) + '</option>';
      }
      selEx.innerHTML = optHtml;
      if (selPrev && usados[selPrev]) selEx.value = selPrev;
      Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', selEx.value, hist);
    }

    // Récords Personales
    var recCont = $('recordsListContainer');
    if (recCont) {
      var prKeys = Object.keys(datos.records || {});
      if (prKeys.length === 0) {
        recCont.innerHTML = '<p class="helper-text" style="margin:0;">Completa series con peso para registrar tus récords personales automáticamente.</p>';
      } else {
        var rHtml = '<div class="catalog-grid">';
        for (var p = 0; p < prKeys.length; p++) {
          var kId = prKeys[p];
          var ejBD = DB.buscar(kId);
          var nomPr = ejBD ? ejBD.nombre : kId;
          rHtml += '<div class="catalog-ex-item"><span>' + escaparHTML(nomPr) + '</span><strong style="color:var(--accent-light);">' + datos.records[kId] + ' kg</strong></div>';
        }
        rHtml += '</div>';
        recCont.innerHTML = rHtml;
      }
    }

    // Historial de sesiones
    var hCont = $('historyListContainer');
    if ($('historyCountBadge')) $('historyCountBadge').textContent = hist.length + ' días';
    if (hCont) {
      if (hist.length === 0) {
        hCont.innerHTML = '<p class="helper-text" style="margin:0;">Todavía no hay entrenamientos guardados para esta persona.</p>';
      } else {
        var hHtml = '';
        for (var s = 0; s < hist.length; s++) {
          var item = hist[s];
          var fechaStr = new Date(item.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          hHtml += '<div class="history-item-card">';
          hHtml += '  <div class="history-item-top">';
          hHtml += '    <strong>' + escaparHTML(item.diaTitulo || item.rutinaTitulo || 'Entrenamiento') + '</strong>';
          hHtml += '    <div style="display:flex; gap:6px; align-items:center;">';
          hHtml += '      <button type="button" class="btn-secondary-sm btn-share-ses-wa" data-ses-id="' + item.id + '" title="Enviar por WhatsApp">' + SVG.share + '</button>';
          hHtml += '      <button type="button" class="btn-secondary-sm btn-del-ses" data-ses-id="' + item.id + '" style="color:#f87171;">✕</button>';
          hHtml += '    </div>';
          hHtml += '  </div>';
          hHtml += '  <div style="font-size:11px; color:var(--text-dim);">' + fechaStr + ' · ' + (item.duracionMinutos || 0) + ' min · ' + (item.volumenKg || 0) + ' kg · ' + (item.seriesCompletadas || 0) + ' series</div>';
          if (item.esfuerzo) {
            hHtml += '  <span class="history-effort-tag">Sensación: ' + escaparHTML(item.esfuerzo) + '</span>';
          }
          hHtml += '</div>';
        }
        hCont.innerHTML = hHtml;

        var was = hCont.querySelectorAll('.btn-share-ses-wa');
        for (var wi = 0; wi < was.length; wi++) {
          (function(btn) {
            btn.addEventListener('click', function() {
              var dAct = Storage.obtenerDatosUsuario();
              var sesObj = (dAct.historial || []).filter(function(x) { return x.id === btn.dataset.sesId; })[0];
              if (!sesObj) return;
              var txt = construirResumenWhatsAppSesion(sesObj);
              window.open(construirUrlWhatsAppResumen(txt), '_blank', 'noopener');
            });
          })(was[wi]);
        }

        var dels = hCont.querySelectorAll('.btn-del-ses');
        for (var ds = 0; ds < dels.length; ds++) {
          (function(btn) {
            btn.addEventListener('click', function() {
              if (confirm('¿Eliminar esta sesión del historial?')) {
                var dActual = Storage.obtenerDatosUsuario();
                dActual.historial = dActual.historial.filter(function(x) { return x.id !== btn.dataset.sesId; });
                Storage.guardarDatosUsuario(dActual);
                renderizarPestanaProgreso();
              }
            });
          })(dels[ds]);
        }
      }
    }
  }

  // ===========================================================================
  // PESTAÑA Y MODALES DE PERFILES MULTI-USUARIO
  // ===========================================================================
  function renderizarPestanaPerfiles() {
    var cont = $('profilesListContainer');
    if (!cont) return;
    var perfiles = Storage.obtenerPerfiles();
    var activo = Storage.obtenerPerfilActivo();

    var html = '';
    for (var i = 0; i < perfiles.length; i++) {
      var p = perfiles[i];
      var esActivo = p.id === activo.id;
      var datosP = Storage.obtenerDatosUsuario(p.id);
      var nRutinas = datosP.rutinas.length;
      var nSesiones = datosP.historial.length;

      html += '<div class="profile-row-card' + (esActivo ? ' active' : '') + '">';
      html += '  <div style="display:flex; align-items:center; gap:10px;">';
      html += '    <span class="profile-avatar-badge">' + obtenerInicialAvatar(p) + '</span>';
      html += '    <div>';
      html += '      <strong>' + escaparHTML(p.nombre) + '</strong> ' + (esActivo ? '<span class="badge-gold">En uso</span>' : '');
      html += '      <div style="font-size:11px; color:var(--text-dim);">' + nRutinas + (nRutinas === 1 ? ' rutina' : ' rutinas') + ' · ' + nSesiones + (nSesiones === 1 ? ' entreno' : ' entrenos') + (p.objetivo ? ' · ' + escaparHTML(p.objetivo) : '') + '</div>';
      html += '    </div>';
      html += '  </div>';
      html += '  <div style="display:flex; gap:6px;">';
      if (!esActivo) html += '<button class="btn-primary-sm btn-use-profile" data-id="' + p.id + '">Elegir</button>';
      html += '    <button class="btn-secondary-sm btn-edit-profile" data-id="' + p.id + '" title="Editar">' + SVG.edit + '</button>';
      if (perfiles.length > 1) html += '<button class="btn-secondary-sm btn-del-profile" data-id="' + p.id + '" style="color:#f87171;" title="Borrar">' + SVG.trash + '</button>';
      html += '  </div>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var uses = cont.querySelectorAll('.btn-use-profile');
    for (var u = 0; u < uses.length; u++) {
      (function(b) {
        b.addEventListener('click', function() {
          Storage.cambiarPerfilActivo(b.dataset.id);
          refrescarTodaLaApp();
          mostrarToast('Ahora entrena: ' + Storage.obtenerPerfilActivo().nombre);
        });
      })(uses[u]);
    }
    var edits = cont.querySelectorAll('.btn-edit-profile');
    for (var e = 0; e < edits.length; e++) {
      (function(b) {
        b.addEventListener('click', function() { abrirModalPerfil(b.dataset.id); });
      })(edits[e]);
    }
    var dels = cont.querySelectorAll('.btn-del-profile');
    for (var d = 0; d < dels.length; d++) {
      (function(b) {
        b.addEventListener('click', function() {
          if (confirm('¿Quieres borrar a esta persona y todos sus entrenamientos guardados?')) {
            Storage.eliminarPerfil(b.dataset.id);
            refrescarTodaLaApp();
            mostrarToast('Persona borrada');
          }
        });
      })(dels[d]);
    }
  }

  function abrirModalPerfil(perfilId) {
    editandoPerfilId = perfilId || null;
    var avOpts = document.querySelectorAll('#profileAvatarPicker .avatar-opt');
    var avatarActual = 'A';

    if (editandoPerfilId) {
      var perfiles = Storage.obtenerPerfiles();
      var p = perfiles.filter(function(x) { return x.id === editandoPerfilId; })[0];
      $('profileModalTitle').textContent = 'Cambiar datos';
      $('profileNameInput').value = p ? p.nombre : '';
      $('profileGoalInput').value = p ? (p.objetivo || '') : '';
      $('profileInitialWeightWrap').style.display = 'none';
      avatarActual = obtenerInicialAvatar(p);
    } else {
      $('profileModalTitle').textContent = 'Añadir persona';
      $('profileNameInput').value = '';
      $('profileGoalInput').value = '';
      $('profileWeightInput').value = '';
      $('profileInitialWeightWrap').style.display = 'block';
    }

    for (var i = 0; i < avOpts.length; i++) {
      avOpts[i].classList.toggle('active', avOpts[i].dataset.avatar === avatarActual);
    }
    $('profileModal').classList.add('open');
  }

  function abrirSelectorRapidoPerfil() {
    var cont = $('quickProfileSwitcherList');
    var perfiles = Storage.obtenerPerfiles();
    var activo = Storage.obtenerPerfilActivo();
    var html = '';

    for (var i = 0; i < perfiles.length; i++) {
      var p = perfiles[i];
      var esAct = p.id === activo.id;
      html += '<div class="profile-row-card' + (esAct ? ' active' : '') + '" style="margin-bottom:8px; cursor:pointer;" data-id="' + p.id + '">';
      html += '  <div style="display:flex; align-items:center; gap:10px;"><span class="profile-avatar-badge">' + obtenerInicialAvatar(p) + '</span><strong>' + escaparHTML(p.nombre) + '</strong></div>';
      html += esAct ? '<span class="badge-gold">Actual</span>' : '<span style="font-size:12px; color:var(--accent-light);">Cambiar</span>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var rows = cont.querySelectorAll('.profile-row-card');
    for (var r = 0; r < rows.length; r++) {
      (function(row) {
        row.addEventListener('click', function() {
          if (entrenoActivo && !confirm('Tienes un entrenamiento en curso. ¿Cambiar de perfil y pausar/salir de la sesión actual?')) return;
          if (entrenoActivo) cerrarVistaEntrenoActivo();
          Storage.cambiarPerfilActivo(row.dataset.id);
          $('quickProfileSwitcherModal').classList.remove('open');
          refrescarTodaLaApp();
          mostrarToast('Perfil activo: ' + Storage.obtenerPerfilActivo().nombre);
        });
      })(rows[r]);
    }
    $('quickProfileSwitcherModal').classList.add('open');
  }

  // ===========================================================================
  // MODALES DE VÍDEO MINIMALISTA, HISTORIAL RÁPIDO, DISCOS, PDF Y PLANTILLAS
  // ===========================================================================
  function abrirModalVideo(exIdOrDbId, exNombre) {
    var match = DB.buscar(exIdOrDbId || exNombre);
    $('videoModalTitle').textContent = exNombre || (match ? match.nombre : 'Técnica del Ejercicio');

    var driveId = (match && match.estado !== 'rehacer' && match.driveId) ? match.driveId : '';
    var ytId = (match && match.youtubeId) ? match.youtubeId : 'eGo4IYlbE5g';
    videoActual = { driveId: driveId, youtubeId: ytId, fuente: driveId ? 'drive' : 'youtube' };

    var btnSwitch = $('btnVideoSwitchSource');
    var btnExt = $('btnVideoExternalLink');
    if (btnSwitch) btnSwitch.style.display = driveId ? 'inline-block' : 'none';
    if (btnExt && match && match.driveUrl) {
      btnExt.href = match.driveUrl;
      btnExt.style.display = 'inline-block';
    } else if (btnExt) {
      btnExt.style.display = 'none';
    }

    cargarFuenteVideo(videoActual.fuente);
    $('videoModal').classList.add('open');
  }

  function cargarFuenteVideo(fuente) {
    var vid = $('videoNativePlayer');
    var ifr = $('videoIframe');
    if (fuente === 'drive' && videoActual.driveId) {
      vid.style.display = 'block';
      ifr.style.display = 'none';
      ifr.src = '';
      vid.src = 'https://drive.usercontent.google.com/download?id=' + videoActual.driveId + '&export=download';
      vid.onerror = function() { cargarFuenteVideo('youtube'); };
      try { vid.play().catch(function() {}); } catch (e) {}
      if ($('btnVideoSwitchSource')) $('btnVideoSwitchSource').textContent = 'Ver en YouTube';
    } else {
      vid.pause(); vid.src = ''; vid.style.display = 'none';
      ifr.style.display = 'block';
      ifr.src = 'https://www.youtube-nocookie.com/embed/' + (videoActual.youtubeId || 'eGo4IYlbE5g') + '?autoplay=1&controls=0&rel=0&playsinline=1&loop=1&playlist=' + (videoActual.youtubeId || 'eGo4IYlbE5g');
      if ($('btnVideoSwitchSource')) $('btnVideoSwitchSource').textContent = 'Ver vídeo de Carlos Graña';
    }
    videoActual.fuente = fuente;
  }

  function cerrarModalVideo() {
    var vid = $('videoNativePlayer');
    var ifr = $('videoIframe');
    if (vid) { vid.pause(); vid.src = ''; }
    if (ifr) ifr.src = '';
    $('videoModal').classList.remove('open');
  }

  function abrirModalHistorialEjercicio(exId, exNombre) {
    $('exHistoryTitle').textContent = exNombre;
    var body = $('exHistoryBody');
    var datos = Storage.obtenerDatosUsuario();
    var hist = datos.historial || [];
    var normNom = DB.normalizar(exNombre);
    var html = '';
    var encontrados = 0;

    for (var i = 0; i < hist.length; i++) {
      var ses = hist[i];
      var exs = ses.ejercicios || [];
      for (var e = 0; e < exs.length; e++) {
        var ex = exs[e];
        if (ex.dbId === exId || ex.id === exId || DB.normalizar(ex.nombre) === normNom) {
          var validas = (ex.series || []).filter(function(s) { return s.completada && s.peso && s.repeticiones; });
          if (validas.length > 0) {
            encontrados++;
            var fStr = new Date(ses.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
            html += '<div class="history-item-card">';
            html += '  <div style="font-size:12px; font-weight:800; color:var(--accent-light); margin-bottom:6px;">' + fStr + ' · ' + escaparHTML(ses.diaTitulo || '') + '</div>';
            for (var s = 0; s < validas.length; s++) {
              var sr = validas[s];
              var est1rm = Math.round(parseFloat(sr.peso) * (1 + parseInt(sr.repeticiones, 10) / 30) * 10) / 10;
              html += '<div style="display:flex; justify-content:space-between; font-size:12px; padding:3px 0;"><span>Serie ' + (s + 1) + ': <strong>' + sr.peso + ' kg × ' + sr.repeticiones + '</strong></span><span style="color:var(--text-dim);">Fuerza máx: ' + est1rm + ' kg</span></div>';
            }
            html += '</div>';
            break;
          }
        }
      }
      if (encontrados >= 6) break;
    }

    body.innerHTML = encontrados > 0 ? html : '<p class="helper-text" style="text-align:center; padding:20px;">Todavía no hay datos guardados para este ejercicio.</p>';
    $('exHistoryModal').classList.add('open');
  }

  function calcularDesgloseDiscos(pesoTotal, pesoBarra) {
    var porLado = Math.max(0, (pesoTotal - pesoBarra) / 2);
    var discos = [25, 20, 15, 10, 5, 2.5, 1.25];
    var rest = porLado;
    var res = [];
    for (var i = 0; i < discos.length; i++) {
      if (rest >= discos[i]) {
        var cant = Math.floor(rest / discos[i]);
        res.push({ peso: discos[i], cant: cant });
        rest = Math.round((rest - cant * discos[i]) * 100) / 100;
      }
    }
    return { porLado: porLado, discos: res };
  }

  function abrirCalculadoraDiscosRapida(peso) {
    pesoDiscosRapido = Math.max(20, Math.round((parseFloat(peso) || 60) / 2.5) * 2.5);
    actualizarModalDiscosRapida();
    $('quickPlateModal').classList.add('open');
  }

  function renderizarChipsDiscos(discos) {
    if (!discos || discos.length === 0) return '';
    return discos.map(function(d) {
      var cls = 'plate-color-' + String(d.peso).replace('.', '_');
      return '<span class="quick-plate-chip ' + cls + '">' + d.cant + ' × ' + d.peso + ' kg</span>';
    }).join('');
  }

  function actualizarModalDiscosRapida() {
    $('quickPlateWeightDisplay').textContent = pesoDiscosRapido;
    var info = calcularDesgloseDiscos(pesoDiscosRapido, 20);
    $('quickPlateSideInfo').textContent = 'Barra olímpica de 20 kg · ' + info.porLado + ' kg por cada lado';
    if (info.discos.length === 0) {
      $('quickPlateChipsContainer').innerHTML = '<span style="font-size:12px; color:var(--text-dim);">Solo la barra vacía (20 kg)</span>';
    } else {
      $('quickPlateChipsContainer').innerHTML = renderizarChipsDiscos(info.discos);
    }
  }

  function actualizarTodasUtilidades() {
    // 1. Discos
    var wTot = parseFloat($('calcTargetWeight').value) || 0;
    var wBar = parseFloat($('calcBarWeight').value) || 0;
    var info = calcularDesgloseDiscos(wTot, wBar);
    $('calcPlatesResult').innerHTML = '<div style="font-size:13px; margin-bottom:8px;">Carga por cada lado: <strong style="color:var(--accent-light);">' + info.porLado + ' kg</strong></div>' +
      '<div style="display:flex; flex-wrap:wrap; gap:6px;">' +
      (info.discos.length > 0 ? renderizarChipsDiscos(info.discos) : '<span style="font-size:12px; color:var(--text-dim);">Sin discos adicionales</span>') +
      '</div>';

    // 2. Peso máximo estimado
    var w1 = parseFloat($('onermWeightInput').value) || 0;
    var r1 = parseInt($('onermRepsInput').value, 10) || 1;
    var rm = r1 === 1 ? w1 : Math.round(w1 * (1 + r1 / 30) * 10) / 10;
    var pcts = [95, 90, 85, 80, 75, 70];
    $('onermResultBox').innerHTML = '<div style="font-size:14px; margin-bottom:8px;">Peso máximo estimado (1 repe): <strong style="font-size:20px; color:var(--accent-light);">' + rm + ' kg</strong></div>' +
      '<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px; font-size:12px;">' +
      pcts.map(function(p) { return '<div style="background:rgba(255,255,255,0.03); padding:6px; border-radius:6px; text-align:center;"><strong>' + p + '%</strong><br>' + (Math.round((rm * p / 100) / 2.5) * 2.5) + ' kg</div>'; }).join('') +
      '</div>';

    // 3. Descarga -20%
    var top = parseFloat($('topSetInput').value) || 0;
    var desc = Math.round((top * 0.8) / 2.5) * 2.5;
    $('backOffResultBox').innerHTML = '<div style="font-size:13px;">Peso para la serie más ligera (−20 %): <strong style="font-size:18px; color:var(--accent-light);">' + desc + ' kg</strong></div>';
  }

  function abrirModalPlantillas() {
    var cont = $('templatesListContainer');
    var tpls = DB.plantillas || [];
    var html = '';
    for (var i = 0; i < tpls.length; i++) {
      var t = tpls[i];
      html += '<div class="routine-item-card" style="margin-bottom:10px;">';
      html += '  <div class="routine-card-title">' + escaparHTML(t.nombre) + '</div>';
      html += '  <div class="routine-card-meta" style="margin:4px 0 8px;">' + escaparHTML(t.nivel) + ' · ' + escaparHTML(t.descripcion) + '</div>';
      html += '  <button class="btn-primary-sm btn-use-tpl" data-idx="' + i + '">Usar esta Plantilla</button>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var btns = cont.querySelectorAll('.btn-use-tpl');
    for (var b = 0; b < btns.length; b++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          var tpl = JSON.parse(JSON.stringify(tpls[parseInt(btn.dataset.idx, 10)]));
          $('templatesModal').classList.remove('open');
          abrirConstructorRutina({ id: null, titulo: tpl.nombre, descripcion: tpl.descripcion, dias: tpl.dias });
        });
      })(btns[b]);
    }
    $('templatesModal').classList.add('open');
  }

  async function procesarArchivoPDF(archivo) {
    if (!archivo || !archivo.name.toLowerCase().endsWith('.pdf')) {
      return alert('Selecciona un archivo PDF válido.');
    }
    $('pdfStatusBox').style.display = 'block';
    $('pdfStatusText').textContent = 'Analizando PDF en tu navegador...';
    try {
      var rutina = await PdfParser.parsear(archivo);
      $('pdfUploadModal').classList.remove('open');
      $('pdfStatusBox').style.display = 'none';
      abrirConstructorRutina(rutina);
      mostrarToast('PDF procesado: revisa los días y guarda tu rutina');
    } catch (err) {
      $('pdfStatusText').textContent = 'Error: ' + err.message;
    }
  }

  // ===========================================================================
  // PANEL NUBE FIREBASE (SEGUIMIENTO CLIENTES + ENLACES CORTOS + LOGIN)
  // ===========================================================================
  function aplicarPlanDesdeNubeLocal(info, mostrarBienvenida) {
    if (!info || !info.rutina) return;
    var nombreCliente = (info.nombre || '').trim();
    if (nombreCliente) {
      var perfiles = Storage.obtenerPerfiles();
      var objetivo = null;
      for (var i = 0; i < perfiles.length; i++) {
        if (perfiles[i].nombre.toLowerCase() === nombreCliente.toLowerCase()) {
          objetivo = perfiles[i];
          break;
        }
      }
      if (objetivo) {
        Storage.cambiarPerfilActivo(objetivo.id);
      } else if (perfiles.length === 1 && perfiles[0].id === 'usr_principal' && perfiles[0].nombre === 'Mi Perfil') {
        Storage.actualizarPerfil(perfiles[0].id, {
          nombre: nombreCliente,
          avatar: nombreCliente.charAt(0).toUpperCase(),
          objetivo: info.nota || 'Plan personalizado CGM Performance'
        });
      } else {
        Storage.crearPerfil({
          nombre: nombreCliente,
          avatar: nombreCliente.charAt(0).toUpperCase(),
          objetivo: info.nota || 'Plan personalizado CGM Performance'
        });
      }
    }

    var rutClon = JSON.parse(JSON.stringify(info.rutina));
    rutClon.id = 'cloud_' + info.clienteId;
    var previa = Storage.obtenerRutinaPorId(rutClon.id);
    var cambioReal = !previa || JSON.stringify(previa.dias) !== JSON.stringify(rutClon.dias) || previa.titulo !== rutClon.titulo;
    var guardada = Storage.guardarRutina(rutClon);
    Storage.establecerRutinaActiva(guardada.id);
    if (info.rutina.wa) {
      var datosWa = Storage.obtenerDatosUsuario();
      datosWa.whatsappEntrenador = String(info.rutina.wa).replace(/[^0-9]/g, '');
      Storage.guardarDatosUsuario(datosWa);
    }
    refrescarTodaLaApp();

    if (mostrarBienvenida) {
      mostrarBienvenidaCliente({ rutina: guardada, cliente: nombreCliente, nota: info.nota || '' });
    } else if (cambioReal && previa) {
      mostrarToast('¡Tu entrenador actualizó tu rutina!');
    }
  }

  function actualizarPanelNubeAdmin() {
    var badge = $('adminCloudStatusBadge');
    var setupBox = $('cloudAdminUidSetupBox');
    var uidTxt = $('cloudAdminUidText');
    var listCont = $('cloudClientsListContainer');
    var c = Cloud();
    if (!c) return;

    var st = c.obtenerEstado();
    if (st.esAdminVerificado) {
      if (badge) badge.textContent = 'Nube Activa (cgmapp-1900b)';
      if (setupBox) setupBox.style.display = 'none';
      if (esAdminActivo() && !clientesNubeYaCargados && !cargandoClientesNube) {
        cargarListaClientesNube();
      }
    } else if (st.uidAdminPendiente) {
      clientesNubeYaCargados = false;
      if (badge) badge.textContent = 'Falta autorizar en Firestore';
      if (setupBox) setupBox.style.display = 'block';
      if (uidTxt) uidTxt.textContent = st.uidAdminPendiente;
      if (listCont) listCont.innerHTML = '<p class="helper-text" style="margin:0;">Autoriza tu UID arriba en Firebase Console para ver tus clientes en vivo.</p>';
    } else {
      clientesNubeYaCargados = false;
      if (badge) badge.textContent = 'Modo Local';
      if (setupBox) setupBox.style.display = 'none';
      if (listCont) listCont.innerHTML = '<p class="helper-text" style="margin:0;">Inicia sesión con tu correo de entrenador para sincronizar clientes en la nube.</p>';
    }
  }

  async function cargarListaClientesNube() {
    var c = Cloud();
    var cont = $('cloudClientsListContainer');
    if (!c || !cont || !c.obtenerEstado().esAdminVerificado || cargandoClientesNube) return;
    cargandoClientesNube = true;
    try {
      var lista = await c.listarClientesNube();
      clientesNubeCache = lista;
      clientesNubeYaCargados = true;
      renderizarClientesNube(lista);
    } catch (err) {
      cont.innerHTML = '<p class="helper-text" style="color:#f87171;">No se pudo cargar la nube: ' + escaparHTML(err.message) + '</p>';
    } finally {
      cargandoClientesNube = false;
    }
  }

  function renderizarClientesNube(lista) {
    var cont = $('cloudClientsListContainer');
    var strip = $('cloudSummaryStrip');
    var searchInp = $('cloudClientsSearchInput');
    if (!cont) return;
    if (!lista || lista.length === 0) {
      if (strip) strip.style.display = 'none';
      if (searchInp) searchInp.style.display = 'none';
      cont.innerHTML = '<p class="helper-text" style="margin:0;">Todavía no has enviado ningún enlace en la nube. Pulsa «WhatsApp» en cualquier rutina para crear tu primer cliente.</p>';
      return;
    }

    var hace7d = Date.now() - (7 * 24 * 60 * 60 * 1000);
    var activosSemana = 0;
    var totalSesionesNube = 0;
    for (var sIdx = 0; sIdx < lista.length; sIdx++) {
      totalSesionesNube += Number(lista[sIdx].totalEntrenos || 0);
      if (lista[sIdx].ultimaActividad && new Date(lista[sIdx].ultimaActividad).getTime() >= hace7d) {
        activosSemana++;
      }
    }
    if (strip) {
      strip.style.display = 'grid';
      strip.innerHTML =
        '<div class="cloud-stat-chip"><strong>' + lista.length + '</strong><small>Clientes</small></div>' +
        '<div class="cloud-stat-chip"><strong>' + activosSemana + '</strong><small>Activos (7d)</small></div>' +
        '<div class="cloud-stat-chip"><strong>' + totalSesionesNube + '</strong><small>Entrenos</small></div>';
    }
    if (searchInp) searchInp.style.display = 'block';

    var filtro = DB.normalizar(searchInp ? searchInp.value : '');
    var filtrada = filtro
      ? lista.filter(function(cl) {
          return DB.normalizar(cl.nombre).indexOf(filtro) !== -1 ||
            DB.normalizar(cl.rutina ? cl.rutina.titulo : '').indexOf(filtro) !== -1;
        })
      : lista;

    if (filtrada.length === 0) {
      cont.innerHTML = '<p class="helper-text" style="margin:0;">Ningún cliente coincide con esa búsqueda.</p>';
      return;
    }

    var html = '';
    for (var i = 0; i < filtrada.length; i++) {
      var cl = filtrada[i];
      var ultStr = cl.ultimaActividad
        ? new Date(cl.ultimaActividad).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        : 'Aún no ha entrenado';
      var estadoMovil = cl.ownerUid ? '<span class="badge-gold">Móvil vinculado</span>' : '<span class="badge-info">Pendiente de abrir</span>';
      html += '<div class="cloud-client-card">';
      html += '  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">';
      html += '    <div>';
      html += '      <strong>' + escaparHTML(cl.nombre) + '</strong>';
      html += '      <div style="font-size:11px; color:var(--accent-light);">' + escaparHTML(cl.rutina ? cl.rutina.titulo : 'Sin rutina') + '</div>';
      html += '    </div>';
      html += '    ' + estadoMovil;
      html += '  </div>';
      html += '  <div style="font-size:11px; color:var(--text-dim); margin-top:4px;">Entrenos: <strong>' + (cl.totalEntrenos || 0) + '</strong> · Último: ' + ultStr + (cl.ultimoEsfuerzo ? ' · ' + escaparHTML(cl.ultimoEsfuerzo) : '') + '</div>';
      html += '  <div class="cloud-client-actions">';
      html += '    <button type="button" class="btn-primary-sm btn-cloud-hist" data-cid="' + cl.id + '">Ver entrenos</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cloud-edit" data-cid="' + cl.id + '">Editar rutina</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cloud-wa" data-cid="' + cl.id + '">WhatsApp</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cloud-reset" data-cid="' + cl.id + '" title="Si cambió de móvil">Nuevo móvil</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cloud-del" data-cid="' + cl.id + '" style="color:#f87171;">✕</button>';
      html += '  </div>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var buscarCl = function(id) {
      return clientesNubeCache.filter(function(x) { return x.id === id; })[0];
    };

    var bHists = cont.querySelectorAll('.btn-cloud-hist');
    for (var h = 0; h < bHists.length; h++) {
      (function(b) {
        b.addEventListener('click', function() { abrirHistorialClienteNube(b.dataset.cid); });
      })(bHists[h]);
    }
    var bEdits = cont.querySelectorAll('.btn-cloud-edit');
    for (var ed = 0; ed < bEdits.length; ed++) {
      (function(b) {
        b.addEventListener('click', function() {
          var cl = buscarCl(b.dataset.cid);
          if (!cl || !cl.rutina) return;
          clienteNubeEditandoId = cl.id;
          var rCopy = JSON.parse(JSON.stringify(cl.rutina));
          rCopy.id = 'cloud_' + cl.id;
          abrirConstructorRutina(rCopy);
        });
      })(bEdits[ed]);
    }
    var bWas = cont.querySelectorAll('.btn-cloud-wa');
    for (var wa = 0; wa < bWas.length; wa++) {
      (function(b) {
        b.addEventListener('click', function() {
          var cl = buscarCl(b.dataset.cid);
          if (!cl || !cl.rutina) return;
          var rCopy = JSON.parse(JSON.stringify(cl.rutina));
          rCopy.id = 'cloud_' + cl.id;
          var g = Storage.guardarRutina(rCopy);
          abrirModalEnlaceMagico(g.id, cl);
        });
      })(bWas[wa]);
    }
    var bRes = cont.querySelectorAll('.btn-cloud-reset');
    for (var rs = 0; rs < bRes.length; rs++) {
      (function(b) {
        b.addEventListener('click', async function() {
          if (!confirm('¿Generar un enlace nuevo para otro móvil? El móvil anterior dejará de sincronizar.')) return;
          try {
            var nuevaUrl = await Cloud().desvincularDispositivoCliente(b.dataset.cid);
            if (nuevaUrl) {
              navigator.clipboard.writeText(nuevaUrl).catch(function() {});
              mostrarToast('Enlace nuevo copiado y listo para enviar');
              cargarListaClientesNube();
            }
          } catch (err) { alert('Error: ' + err.message); }
        });
      })(bRes[rs]);
    }
    var bDels = cont.querySelectorAll('.btn-cloud-del');
    for (var dl = 0; dl < bDels.length; dl++) {
      (function(b) {
        b.addEventListener('click', async function() {
          if (!confirm('¿Borrar este cliente de la nube?')) return;
          try {
            await Cloud().eliminarClienteNube(b.dataset.cid);
            mostrarToast('Cliente eliminado de la nube');
            cargarListaClientesNube();
          } catch (err) { alert('Error: ' + err.message); }
        });
      })(bDels[dl]);
    }
  }

  async function abrirHistorialClienteNube(clienteId) {
    var cl = clientesNubeCache.filter(function(x) { return x.id === clienteId; })[0];
    if ($('cloudHistoryClientName')) $('cloudHistoryClientName').textContent = cl ? cl.nombre : 'Cliente';
    var body = $('cloudHistoryBody');
    if (body) body.innerHTML = '<p class="helper-text">Cargando entrenamientos...</p>';
    if ($('cloudClientHistoryModal')) $('cloudClientHistoryModal').classList.add('open');

    try {
      var sesiones = await Cloud().obtenerSesionesClienteNube(clienteId);
      if (!sesiones || sesiones.length === 0) {
        historialNubeTextoCache = '';
        body.innerHTML = '<p class="helper-text" style="text-align:center; padding:18px;">Este cliente aún no ha terminado ningún entrenamiento en la nube.</p>';
        return;
      }
      var html = '';
      var resumenLines = ['RESUMEN ' + (cl ? cl.nombre.toUpperCase() : 'CLIENTE') + ' · CGM PERFORMANCE', ''];
      for (var i = 0; i < sesiones.length; i++) {
        var s = sesiones[i];
        var fStr = s.fecha ? new Date(s.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
        resumenLines.push((s.diaTitulo || s.rutinaTitulo || 'Sesión') + ' (' + fStr + ') · ' + (s.volumenKg || 0) + ' kg' + (s.esfuerzo ? ' · ' + s.esfuerzo : ''));
        html += '<div class="history-item-card">';
        html += '  <div class="history-item-top"><strong>' + escaparHTML(s.diaTitulo || s.rutinaTitulo || 'Sesión') + '</strong><span style="font-size:11px; color:var(--text-dim);">' + fStr + '</span></div>';
        html += '  <div style="font-size:11px; color:var(--accent-light); margin-bottom:4px;">' + (s.duracionMinutos || 0) + ' min · ' + (s.seriesCompletadas || 0) + ' series · ' + (s.volumenKg || 0) + ' kg' + (s.esfuerzo ? ' · ' + escaparHTML(s.esfuerzo) : '') + '</div>';
        var exs = s.ejercicios || [];
        for (var e = 0; e < exs.length; e++) {
          var hechas = (exs[e].series || []).filter(function(sr) { return sr.completada; });
          if (hechas.length === 0) continue;
          var lineTxt = exs[e].nombre + ': ' + hechas.map(function(sr) { return (sr.peso || '0') + 'kg×' + (sr.repeticiones || '-'); }).join(', ');
          resumenLines.push('• ' + lineTxt);
          html += '<div style="font-size:11px; color:var(--text-muted);">• ' + escaparHTML(lineTxt) + '</div>';
        }
        resumenLines.push('');
        html += '</div>';
      }
      historialNubeTextoCache = resumenLines.join('\n');
      body.innerHTML = html;
    } catch (err) {
      body.innerHTML = '<p class="helper-text" style="color:#f87171;">Error leyendo historial: ' + escaparHTML(err.message) + '</p>';
    }
  }

  function construirMensajeWhatsAppCliente(nomCliente, tituloRutina, notaCliente, url) {
    var saludo = nomCliente ? ('¡Hola ' + nomCliente + '!') : '¡Hola!';
    return saludo + ' Aquí tienes tu aplicación CGM Performance preparada con tu rutina "' + tituloRutina + '"' +
      (notaCliente ? ' (' + notaCliente + ')' : '') +
      '.\n\nToca este enlace desde tu móvil para abrir tu plan personalizado:\n' + url;
  }

  async function actualizarPreviewEnlaceMagico(forzarGuardarNube) {
    if (!rutinaIdParaCompartir || !esAdminActivo()) return;
    try {
      var r = Storage.obtenerRutinaPorId(rutinaIdParaCompartir);
      if (!r) return;
      var nomCliente = ($('magicClientNameInput') ? $('magicClientNameInput').value : '').trim();
      var notaCliente = ($('magicClientNoteInput') ? $('magicClientNoteInput').value : '').trim();
      var c = Cloud();
      var nubeActiva = !!(c && c.obtenerEstado().esAdminVerificado);
      var url = '';

      if (nubeActiva && forzarGuardarNube) {
        if ($('btnRegenerateMagicLink')) $('btnRegenerateMagicLink').textContent = 'Guardando en nube...';
        var rutParaNube = JSON.parse(JSON.stringify(r));
        var waEnt = Storage.obtenerWhatsappEntrenador();
        if (waEnt) rutParaNube.wa = waEnt;
        var resNube = await c.guardarClienteYRutinaEnNube({
          clienteIdExistente: clienteNubeParaCompartirId,
          nombre: nomCliente || 'Cliente CGM',
          nota: notaCliente,
          rutina: rutParaNube
        });
        clienteNubeParaCompartirId = resNube.clienteId;
        url = resNube.url;
        if ($('btnRegenerateMagicLink')) $('btnRegenerateMagicLink').textContent = 'Actualizar enlace en la nube';
        cargarListaClientesNube();
        mostrarToast('Cliente guardado en la nube y enlace corto listo');
      } else if (nubeActiva && clienteNubeParaCompartirId) {
        var existente = clientesNubeCache.filter(function(x) { return x.id === clienteNubeParaCompartirId; })[0];
        if (existente && existente.accessKey) {
          url = c.construirUrlEnlaceCliente(existente.id, existente.accessKey);
        }
      }

      if (!url) {
        url = await Storage.generarEnlaceMagico(rutinaIdParaCompartir, nomCliente, notaCliente);
      }

      var msg = construirMensajeWhatsAppCliente(nomCliente, r.titulo, notaCliente, url);
      if ($('magicLinkPreviewText')) $('magicLinkPreviewText').value = msg;
      if ($('btnShareWhatsApp')) $('btnShareWhatsApp').href = 'https://wa.me/?text=' + encodeURIComponent(msg);
    } catch (err) {
      if ($('btnRegenerateMagicLink')) $('btnRegenerateMagicLink').textContent = 'Generar enlace personalizado';
      alert('No se pudo generar el enlace: ' + err.message);
    }
  }

  async function abrirModalEnlaceMagico(rutinaId, clienteNubeExistente) {
    if (!esAdminActivo()) return;
    rutinaIdParaCompartir = rutinaId;
    clienteNubeParaCompartirId = clienteNubeExistente ? clienteNubeExistente.id : null;
    if ($('magicClientNameInput')) $('magicClientNameInput').value = clienteNubeExistente ? (clienteNubeExistente.nombre || '') : '';
    if ($('magicClientNoteInput')) $('magicClientNoteInput').value = clienteNubeExistente ? (clienteNubeExistente.nota || '') : '';

    var c = Cloud();
    var nubeActiva = !!(c && c.obtenerEstado().esAdminVerificado);
    if ($('magicCloudModeHint')) {
      $('magicCloudModeHint').textContent = nubeActiva
        ? 'Nube Firebase activa: escribe el nombre de tu cliente y pulsa "Generar enlace personalizado" para crear su enlace corto y poder actualizarle la rutina a distancia.'
        : 'Escribe el nombre de tu cliente. Se creará un enlace único para que su app quede configurada con su nombre y bloqueada para que no edite nada de más.';
    }
    if ($('btnRegenerateMagicLink')) {
      $('btnRegenerateMagicLink').textContent = nubeActiva ? 'Guardar en nube y generar enlace corto' : 'Actualizar enlace';
    }
    await actualizarPreviewEnlaceMagico(false);
    if ($('magicLinkModal')) $('magicLinkModal').classList.add('open');
  }

  function actualizarModoModalLoginAdmin() {
    if ($('adminEmailWrap')) $('adminEmailWrap').style.display = modoLoginLocal ? 'none' : 'block';
    if ($('adminCreateWrap')) $('adminCreateWrap').style.display = modoLoginLocal ? 'none' : 'flex';
    if ($('adminLoginSubtitle')) {
      $('adminLoginSubtitle').textContent = modoLoginLocal
        ? 'Modo sin internet: introduce la clave local de administrador de este dispositivo.'
        : 'Entra con tu cuenta de entrenador (Firebase) para gestionar clientes y sincronizar rutinas en la nube.';
    }
    if ($('btnToggleLocalAdminMode')) {
      $('btnToggleLocalAdminMode').textContent = modoLoginLocal
        ? 'Volver a entrar con correo Firebase'
        : 'Usar clave local sin internet';
    }
  }

  function abrirModalLoginAdmin() {
    modoLoginLocal = false;
    actualizarModoModalLoginAdmin();
    if ($('adminPasswordInput')) $('adminPasswordInput').value = '';
    if ($('adminCreateAccountCheck')) $('adminCreateAccountCheck').checked = false;
    if ($('adminLoginError')) {
      $('adminLoginError').style.display = 'none';
      $('adminLoginError').textContent = '';
    }
    if ($('adminLoginModal')) $('adminLoginModal').classList.add('open');
    setTimeout(function() {
      if ($('adminEmailInput') && !modoLoginLocal) $('adminEmailInput').focus();
      else if ($('adminPasswordInput')) $('adminPasswordInput').focus();
    }, 80);
  }

  async function intentarLoginAdmin() {
    var clave = $('adminPasswordInput') ? $('adminPasswordInput').value : '';
    var errBox = $('adminLoginError');
    if (errBox) errBox.style.display = 'none';

    if (modoLoginLocal || !Cloud()) {
      var okLocal = await Storage.autenticarAdmin(clave);
      if (okLocal) {
        if ($('adminLoginModal')) $('adminLoginModal').classList.remove('open');
        if ($('adminPasswordInput')) $('adminPasswordInput').value = '';
        refrescarTodaLaApp();
        mostrarToast('Modo Entrenador local activado');
      } else if (errBox) {
        errBox.textContent = 'Clave local incorrecta. Inténtalo de nuevo.';
        errBox.style.display = 'block';
      }
      return;
    }

    var email = $('adminEmailInput') ? $('adminEmailInput').value.trim() : '';
    var crear = $('adminCreateAccountCheck') ? $('adminCreateAccountCheck').checked : false;
    try {
      var res = await Cloud().loginEntrenador(email, clave, crear);
      // Activar también sesión local para tener acceso inmediato al editor aunque falte añadir admins/{uid}
      try { sessionStorage.setItem('cgm_perf_admin_sesion', 'ok'); } catch (e) {}
      if ($('adminLoginModal')) $('adminLoginModal').classList.remove('open');
      if ($('adminPasswordInput')) $('adminPasswordInput').value = '';
      refrescarTodaLaApp();
      if (res.autorizado) {
        mostrarToast('Conectado a la nube como entrenador');
      } else {
        cambiarPestana('tab-profiles');
        mostrarToast('Sesión iniciada: revisa en Cuenta cómo autorizar tu UID en Firestore');
      }
    } catch (err) {
      if (errBox) {
        var msg = err.message || 'No se pudo iniciar sesión.';
        if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') msg = 'Correo o contraseña incorrectos.';
        else if (err.code === 'auth/email-already-in-use') msg = 'Ese correo ya existe; desmarca "Primera vez" para entrar.';
        else if (err.code === 'auth/weak-password') msg = 'La contraseña debe tener al menos 6 caracteres.';
        else if (err.code === 'auth/operation-not-allowed') msg = 'Activa Email/Contraseña en Firebase Console -> Authentication.';
        errBox.textContent = msg;
        errBox.style.display = 'block';
      }
    }
  }

  function mostrarBienvenidaCliente(importada) {
    if (!importada || !importada.rutina) return;
    if ($('welcomeClientGreeting')) {
      $('welcomeClientGreeting').textContent = importada.cliente
        ? ('¡Hola, ' + importada.cliente + '!')
        : '¡Tu plan ya está listo!';
    }
    if ($('welcomeClientRoutineName')) {
      $('welcomeClientRoutineName').textContent = importada.rutina.titulo || 'Plan personalizado CGM';
    }
    if ($('welcomeClientNote')) {
      $('welcomeClientNote').textContent = importada.nota
        ? importada.nota
        : 'Todo está preparado para ti. Toca el día que entrenas hoy para comenzar y ver los vídeos de Carlos Graña.';
    }
    if ($('welcomeClientModal')) $('welcomeClientModal').classList.add('open');
  }

  function descargarArchivoJSON(obj, nombreArchivo) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    a.click();
    URL.revokeObjectURL(url);
  }

  function lanzarConfeti() {
    var canvas = $('confettiCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    var pzas = [];
    var cols = ['#dfb85b', '#f3d689', '#c69a38', '#22c55e', '#ffffff'];
    for (var i = 0; i < 65; i++) {
      pzas.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 5,
        vy: 3 + Math.random() * 5,
        size: 5 + Math.random() * 5,
        color: cols[i % cols.length]
      });
    }
    var frames = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var i = 0; i < pzas.length; i++) {
        var p = pzas[i];
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
      }
      frames++;
      if (frames < 95) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(step);
  }

  // ===========================================================================
  // INICIALIZACIÓN DE EVENTOS
  // ===========================================================================
  async function esperarModuloNubeSiHayHash() {
    if (window.location.hash.indexOf('#id=') !== 0) return;
    if (Cloud()) return;
    await new Promise(function(resolve) {
      var timer = setTimeout(resolve, 4500);
      window.addEventListener('cgm-cloud-ready', function() {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  }

  function registrarEventosUI() {
    // Navegación inferior
    var navBtns = document.querySelectorAll('.nav-btn');
    for (var n = 0; n < navBtns.length; n++) {
      (function(btn) {
        btn.addEventListener('click', function() { cambiarPestana(btn.dataset.tab); });
      })(navBtns[n]);
    }

    // Cabecera
    escuchar($('headerProfileSwitchBtn'), 'click', function() {
      if (!esAdminActivo()) return;
      abrirSelectorRapidoPerfil();
    });
    escuchar($('plateCalcQuickBtn'), 'click', function() { abrirCalculadoraDiscosRapida(60); });
    escuchar($('soundToggleBtn'), 'click', function() {
      var d = Storage.obtenerDatosUsuario();
      d.ajustes.sonidoActivado = !d.ajustes.sonidoActivado;
      Storage.guardarDatosUsuario(d);
      refrescarTodaLaApp();
      mostrarToast(d.ajustes.sonidoActivado ? 'Sonido activado' : 'Sonido silenciado');
    });
    escuchar($('wakeLockBtn'), 'click', function() {
      if (!('wakeLock' in navigator)) return mostrarToast('Tu navegador no soporta bloqueo de pantalla');
      if (bloqueoPantalla) {
        bloqueoPantalla.release(); bloqueoPantalla = null; $('wakeLockBtn').classList.remove('active');
        mostrarToast('Bloqueo de pantalla desactivado');
      } else {
        navigator.wakeLock.request('screen').then(function(s) {
          bloqueoPantalla = s; $('wakeLockBtn').classList.add('active');
          mostrarToast('Pantalla siempre encendida activada');
        }).catch(function() {});
      }
    });

    // Lobby Entrenar (acciones de edición solo disponibles para Entrenador)
    escuchar($('btnStartEmptyWorkout'), 'click', function() {
      if (!esAdminActivo()) return;
      iniciarEntrenamientoLibre();
    });
    escuchar($('btnNewRoutineBuilder'), 'click', function() {
      if (!esAdminActivo()) return;
      abrirConstructorRutina(null);
    });
    escuchar($('btnImportPdfRoutine'), 'click', function() {
      if (!esAdminActivo()) return;
      $('pdfUploadModal').classList.add('open');
    });
    escuchar($('btnOpenTemplates'), 'click', function() {
      if (!esAdminActivo()) return;
      abrirModalPlantillas();
    });
    escuchar($('btnImportJsonRoutine'), 'click', function() {
      if (!esAdminActivo()) return;
      $('importRoutineJsonInput').click();
    });
    escuchar($('importRoutineJsonInput'), 'change', function(e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function(ev) {
        try {
          var obj = JSON.parse(ev.target.result);
          if (!obj || !Array.isArray(obj.dias)) throw new Error('Formato de rutina inválido');
          obj.id = null; // crear como nueva copia en este perfil
          var g = Storage.guardarRutina(obj);
          Storage.establecerRutinaActiva(g.id);
          renderizarLobbyRutinas();
          mostrarToast('Rutina importada: ' + g.titulo);
        } catch (err) { alert('Archivo no válido: ' + err.message); }
      };
      rd.readAsText(f);
      e.target.value = '';
    });

    // Sesión Activa
    escuchar($('btnCancelActiveWorkout'), 'click', function() {
      if (confirm('¿Cancelar y descartar este entrenamiento?')) cerrarVistaEntrenoActivo();
    });
    escuchar($('btnFinishActiveWorkout'), 'click', finalizarEntrenamiento);
    escuchar($('btnAddExerciseInSession'), 'click', function() { abrirBuscadorEjercicios('sesion', 0); });

    // Cronómetro Descanso
    escuchar($('timerSub15Btn'), 'click', function() {
      if (!cronoDescanso.activo) return;
      cronoDescanso.restante = Math.max(1, cronoDescanso.restante - 15);
      iniciarCronometroDescanso(cronoDescanso.restante);
    });
    escuchar($('timerAdd15Btn'), 'click', function() {
      if (!cronoDescanso.activo) return;
      iniciarCronometroDescanso(cronoDescanso.restante + 15);
    });
    escuchar($('timerSkipBtn'), 'click', function() {
      detenerCronometroDescanso();
      if ($('restTimerBar')) $('restTimerBar').classList.remove('visible');
    });

    // Smart Gym Keypad
    escuchar($('closeKeypadBtn'), 'click', cerrarTecladoGym);
    escuchar($('gymKeypadBackdrop'), 'click', cerrarTecladoGym);
    escuchar($('keypadTabWeight'), 'click', function() { seleccionarCampoKeypad('peso'); });
    escuchar($('keypadTabReps'), 'click', function() { seleccionarCampoKeypad('reps'); });
    escuchar($('keypadCopyPrevBtn'), 'click', function() {
      if (keypadActivo.exIdx !== null) copiarMarcaAnterior(keypadActivo.exIdx, keypadActivo.sIdx);
    });
    escuchar($('keypadNextFieldBtn'), 'click', function() {
      if (keypadActivo.campo === 'peso') seleccionarCampoKeypad('reps');
      else cerrarTecladoGym();
    });
    escuchar($('keypadDoneSetBtn'), 'click', function() {
      if (keypadActivo.exIdx !== null) {
        var exIdx = keypadActivo.exIdx, sIdx = keypadActivo.sIdx;
        if (!entrenoActivo.ejercicios[exIdx].series[sIdx].completada) alternarSerieCompletada(exIdx, sIdx);
        cerrarTecladoGym();
      }
    });
    escuchar($('keypadQuickPlateBtn'), 'click', function() {
      var s = keypadActivo.exIdx !== null ? entrenoActivo.ejercicios[keypadActivo.exIdx].series[keypadActivo.sIdx] : null;
      abrirCalculadoraDiscosRapida(s && s.peso ? parseFloat(s.peso) : 60);
    });

    var numKeys = document.querySelectorAll('.numpad-key');
    for (var nk = 0; nk < numKeys.length; nk++) {
      (function(b) { b.addEventListener('click', function() { presionarTeclaKeypad(b.dataset.key); }); })(numKeys[nk]);
    }
    var wSteps = document.querySelectorAll('#keypadWeightSteppers .keypad-step-btn');
    for (var ws = 0; ws < wSteps.length; ws++) {
      (function(b) { b.addEventListener('click', function() { aplicarDeltaPesoKeypad(parseFloat(b.dataset.delta)); }); })(wSteps[ws]);
    }
    var rSteps = document.querySelectorAll('#keypadRepsSteppers .keypad-step-btn');
    for (var rs = 0; rs < rSteps.length; rs++) {
      (function(b) { b.addEventListener('click', function() { aplicarRepsKeypad(null, parseInt(b.dataset.repDelta, 10)); }); })(rSteps[rs]);
    }
    var rPresets = document.querySelectorAll('#keypadRepsSteppers .keypad-preset-rep');
    for (var rp = 0; rp < rPresets.length; rp++) {
      (function(b) { b.addEventListener('click', function() { aplicarRepsKeypad(parseInt(b.dataset.repSet, 10), 0); }); })(rPresets[rp]);
    }

    // Constructor Visual
    escuchar($('closeBuilderModalBtn'), 'click', cerrarConstructorRutina);
    escuchar($('btnCancelBuilder'), 'click', cerrarConstructorRutina);
    escuchar($('btnSaveBuilder'), 'click', guardarRutinaDesdeConstructor);
    escuchar($('btnSaveBuilderTop'), 'click', guardarRutinaDesdeConstructor);
    escuchar($('btnBuilderAddDay'), 'click', function() {
      if (!rutinaEnConstruccion) return;
      var n = rutinaEnConstruccion.dias.length + 1;
      rutinaEnConstruccion.dias.push({ id: 'D' + n, numero: n, titulo: 'DÍA ' + n, nombre: 'Día ' + n, ejercicios: [] });
      renderizarDiasConstructor();
    });

    // Picker de Ejercicios
    escuchar($('closeExercisePickerBtn'), 'click', function() { $('exercisePickerModal').classList.remove('open'); });
    escuchar($('btnPickerCloseFooter'), 'click', function() { $('exercisePickerModal').classList.remove('open'); });
    escuchar($('pickerSearchInput'), 'input', renderizarResultadosPicker);
    escuchar($('pickerGroupSelect'), 'change', renderizarResultadosPicker);
    escuchar($('btnPickerCreateCustom'), 'click', function() {
      $('customExNameInput').value = '';
      $('customExVideoInput').value = '';
      $('customExerciseModal').classList.add('open');
    });

    // Crear Ejercicio Personalizado
    escuchar($('btnOpenNewCustomExercise'), 'click', function() {
      $('customExNameInput').value = '';
      $('customExVideoInput').value = '';
      $('customExerciseModal').classList.add('open');
    });
    escuchar($('closeCustomExerciseBtn'), 'click', function() { $('customExerciseModal').classList.remove('open'); });
    escuchar($('btnCancelCustomEx'), 'click', function() { $('customExerciseModal').classList.remove('open'); });
    escuchar($('btnSaveCustomEx'), 'click', function() {
      var nom = ($('customExNameInput').value || '').trim();
      if (!nom) return alert('Escribe un nombre para el ejercicio.');
      Storage.agregarEjercicioPropio({
        nombre: nom,
        grupo: $('customExGroupSelect').value,
        videoUrl: $('customExVideoInput').value.trim()
      });
      $('customExerciseModal').classList.remove('open');
      renderizarCatalogo();
      if ($('exercisePickerModal').classList.contains('open')) renderizarResultadosPicker();
      mostrarToast('Ejercicio añadido a tu biblioteca');
    });

    // PDF Upload
    escuchar($('closePdfUploadBtn'), 'click', function() { $('pdfUploadModal').classList.remove('open'); });
    escuchar($('pdfDropZone'), 'click', function() { $('pdfFileInput').click(); });
    escuchar($('pdfDropZone'), 'dragover', function(e) { e.preventDefault(); $('pdfDropZone').classList.add('dragover'); });
    escuchar($('pdfDropZone'), 'dragleave', function() { $('pdfDropZone').classList.remove('dragover'); });
    escuchar($('pdfDropZone'), 'drop', function(e) {
      e.preventDefault(); $('pdfDropZone').classList.remove('dragover');
      if (e.dataTransfer.files[0]) procesarArchivoPDF(e.dataTransfer.files[0]);
    });
    escuchar($('pdfFileInput'), 'change', function(e) { if (e.target.files[0]) procesarArchivoPDF(e.target.files[0]); e.target.value = ''; });
    escuchar($('btnParsePastedRoutine'), 'click', function() {
      if (!esAdminActivo()) return;
      try {
        var txt = $('pasteRoutineTextarea') ? $('pasteRoutineTextarea').value : '';
        var rutina = PdfParser.parsearTexto(txt, 'Rutina desde texto');
        $('pdfUploadModal').classList.remove('open');
        if ($('pasteRoutineTextarea')) $('pasteRoutineTextarea').value = '';
        abrirConstructorRutina(rutina);
        mostrarToast('Texto convertido: revisa los días y guarda tu rutina');
      } catch (err) {
        alert(err.message);
      }
    });
    escuchar($('btnCopyCloudHistory'), 'click', function() {
      if (!historialNubeTextoCache) return mostrarToast('Aún no hay entrenamientos para copiar');
      navigator.clipboard.writeText(historialNubeTextoCache).then(function() {
        mostrarToast('Resumen copiado al portapapeles');
      }).catch(function() {});
    });

    // Plantillas y Enlace Mágico WhatsApp
    escuchar($('closeTemplatesBtn'), 'click', function() { $('templatesModal').classList.remove('open'); });
    escuchar($('closeMagicLinkBtn'), 'click', function() { $('magicLinkModal').classList.remove('open'); });
    escuchar($('btnRegenerateMagicLink'), 'click', function() { actualizarPreviewEnlaceMagico(true); });
    escuchar($('magicClientNameInput'), 'input', function() {
      if (!Cloud() || !Cloud().obtenerEstado().esAdminVerificado) actualizarPreviewEnlaceMagico(false);
    });
    escuchar($('magicClientNoteInput'), 'input', function() {
      if (!Cloud() || !Cloud().obtenerEstado().esAdminVerificado) actualizarPreviewEnlaceMagico(false);
    });
    escuchar($('btnCopyMagicLink'), 'click', function() {
      navigator.clipboard.writeText($('magicLinkPreviewText').value).then(function() {
        mostrarToast('Mensaje y enlace copiados');
      }).catch(function() {});
    });

    // Bienvenida Cliente, Resumen Post-Entreno, Guía Instalación y Panel Admin
    escuchar($('btnCloseWelcomeClient'), 'click', function() {
      if ($('welcomeClientModal')) $('welcomeClientModal').classList.remove('open');
    });
    escuchar($('closeWorkoutCompleteBtn'), 'click', function() {
      if ($('workoutCompleteModal')) $('workoutCompleteModal').classList.remove('open');
    });
    escuchar($('btnCloseWorkoutComplete'), 'click', function() {
      if ($('workoutCompleteModal')) $('workoutCompleteModal').classList.remove('open');
    });
    escuchar($('btnCopyWorkoutSummary'), 'click', function() {
      var datosWc = Storage.obtenerDatosUsuario();
      var sesWc = (datosWc.historial || []).filter(function(x) { return x.id === sesionRecienGuardadaId; })[0];
      if (!sesWc) return;
      navigator.clipboard.writeText(construirResumenWhatsAppSesion(sesWc)).then(function() {
        mostrarToast('Resumen copiado');
      }).catch(function() {});
    });
    var wcPills = document.querySelectorAll('#wcEffortPills .effort-pill-btn');
    for (var wp = 0; wp < wcPills.length; wp++) {
      (function(btn) {
        btn.addEventListener('click', function() {
          var dWc = Storage.obtenerDatosUsuario();
          var ses = (dWc.historial || []).filter(function(x) { return x.id === sesionRecienGuardadaId; })[0];
          if (!ses) return;
          ses.esfuerzo = btn.dataset.effort;
          Storage.guardarDatosUsuario(dWc);
          if (Cloud()) Cloud().actualizarEsfuerzoSesionNube(ses.id, ses.esfuerzo);
          actualizarVistaModalEntrenoTerminado();
          renderizarPestanaProgreso();
        });
      })(wcPills[wp]);
    }
    escuchar($('btnOpenInstallGuide'), 'click', function() {
      if ($('installGuideModal')) $('installGuideModal').classList.add('open');
    });
    escuchar($('closeInstallGuideBtn'), 'click', function() {
      if ($('installGuideModal')) $('installGuideModal').classList.remove('open');
    });
    escuchar($('btnCloseInstallGuideFooter'), 'click', function() {
      if ($('installGuideModal')) $('installGuideModal').classList.remove('open');
    });
    escuchar($('btnOpenAdminLogin'), 'click', abrirModalLoginAdmin);
    escuchar($('closeAdminLoginBtn'), 'click', function() { $('adminLoginModal').classList.remove('open'); });
    escuchar($('btnCancelAdminLogin'), 'click', function() { $('adminLoginModal').classList.remove('open'); });
    escuchar($('btnSubmitAdminLogin'), 'click', intentarLoginAdmin);
    escuchar($('btnToggleLocalAdminMode'), 'click', function() {
      modoLoginLocal = !modoLoginLocal;
      actualizarModoModalLoginAdmin();
    });
    escuchar($('adminPasswordInput'), 'keydown', function(e) {
      if (e.key === 'Enter') { e.preventDefault(); intentarLoginAdmin(); }
    });
    escuchar($('btnAdminLogout'), 'click', async function() {
      Storage.cerrarSesionAdmin();
      if (Cloud()) await Cloud().logoutEntrenador().catch(function() {});
      refrescarTodaLaApp();
      mostrarToast('Has salido del modo entrenador');
    });
    escuchar($('btnCopyAdminUid'), 'click', function() {
      var u = $('cloudAdminUidText') ? $('cloudAdminUidText').textContent : '';
      if (!u) return;
      navigator.clipboard.writeText(u).then(function() {
        mostrarToast('Código UID copiado');
      }).catch(function() {});
    });
    escuchar($('btnRevalidateCloudAdmin'), 'click', async function() {
      if (!Cloud()) return;
      var ok = await Cloud().revalidarAdmin();
      refrescarTodaLaApp();
      if (ok) mostrarToast('¡Cuenta autorizada y conectada a la nube!');
      else alert('Aún no aparece tu documento en la colección "admins" de Firestore (cgmapp-1900b) o falta publicar las reglas.');
    });
    escuchar($('btnRefreshCloudClients'), 'click', cargarListaClientesNube);
    escuchar($('cloudClientsSearchInput'), 'input', function() {
      renderizarClientesNube(clientesNubeCache);
    });
    escuchar($('trainerWhatsappInput'), 'change', function(e) {
      var guardado = Storage.guardarWhatsappEntrenador(e.target.value);
      e.target.value = guardado;
      mostrarToast(guardado ? ('WhatsApp guardado: +' + guardado) : 'WhatsApp borrado');
    });
    escuchar($('closeCloudHistoryBtn'), 'click', function() {
      if ($('cloudClientHistoryModal')) $('cloudClientHistoryModal').classList.remove('open');
    });
    escuchar($('btnAdminGoToRoutines'), 'click', function() {
      cambiarPestana('tab-workout');
    });
    escuchar($('btnAdminOpenPdf'), 'click', function() {
      if (!esAdminActivo()) return;
      cambiarPestana('tab-workout');
      if ($('pdfUploadModal')) $('pdfUploadModal').classList.add('open');
    });
    escuchar($('btnAdminChangePass'), 'click', async function() {
      if (!esAdminActivo()) return;
      var nueva = prompt('Escribe la nueva contraseña de entrenador (mínimo 4 caracteres):');
      if (!nueva) return;
      if (nueva.trim().length < 4) return alert('La contraseña debe tener al menos 4 caracteres.');
      var ok = await Storage.cambiarPasswordAdmin(nueva.trim());
      if (ok) mostrarToast('Contraseña de entrenador actualizada en este dispositivo');
    });

    // Vídeo, Historial, Discos rápidos, Tipo Serie
    escuchar($('closeVideoModalBtn'), 'click', cerrarModalVideo);
    escuchar($('btnVideoSwitchSource'), 'click', function() {
      cargarFuenteVideo(videoActual.fuente === 'drive' ? 'youtube' : 'drive');
    });
    escuchar($('closeExHistoryBtn'), 'click', function() { $('exHistoryModal').classList.remove('open'); });
    escuchar($('closeQuickPlateBtn'), 'click', function() { $('quickPlateModal').classList.remove('open'); });
    escuchar($('btnCloseQuickPlateFooter'), 'click', function() { $('quickPlateModal').classList.remove('open'); });
    escuchar($('btnQPMinus5'), 'click', function() { pesoDiscosRapido = Math.max(20, pesoDiscosRapido - 5); actualizarModalDiscosRapida(); });
    escuchar($('btnQPMinus25'), 'click', function() { pesoDiscosRapido = Math.max(20, pesoDiscosRapido - 2.5); actualizarModalDiscosRapida(); });
    escuchar($('btnQPPlus25'), 'click', function() { pesoDiscosRapido += 2.5; actualizarModalDiscosRapida(); });
    escuchar($('btnQPPlus5'), 'click', function() { pesoDiscosRapido += 5; actualizarModalDiscosRapida(); });

    escuchar($('closeSetTypePickerBtn'), 'click', function() { $('setTypePickerModal').classList.remove('open'); });
    var tipoOpts = document.querySelectorAll('.btn-set-type-opt');
    for (var to = 0; to < tipoOpts.length; to++) {
      (function(b) {
        b.addEventListener('click', function() {
          if (setParaCambiarTipo.exIdx !== null && entrenoActivo) {
            var sr = entrenoActivo.ejercicios[setParaCambiarTipo.exIdx].series[setParaCambiarTipo.sIdx];
            sr.tipo = b.dataset.type;
            sr.insignia = b.dataset.badge;
            dibujarEjerciciosActivos();
          }
          $('setTypePickerModal').classList.remove('open');
        });
      })(tipoOpts[to]);
    }

    // Progreso, Catálogo, Utilidades
    escuchar($('progressExerciseSelect'), 'change', function(e) {
      Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', e.target.value, Storage.obtenerDatosUsuario().historial);
    });
    escuchar($('btnAddBodyWeight'), 'click', function() {
      var val = parseFloat($('bodyWeightInput').value);
      if (isNaN(val) || val <= 20 || val > 350) return alert('Introduce un peso corporal válido en kg.');
      var datos = Storage.obtenerDatosUsuario();
      datos.pesoCorporal.push({ fecha: new Date().toISOString(), pesoKg: val });
      Storage.guardarDatosUsuario(datos);
      $('bodyWeightInput').value = '';
      renderizarPestanaProgreso();
      mostrarToast('Peso corporal guardado: ' + val + ' kg');
    });
    escuchar($('catalogSearchInput'), 'input', renderizarCatalogo);
    escuchar($('catalogGroupSelect'), 'change', renderizarCatalogo);
    escuchar($('calcTargetWeight'), 'input', actualizarTodasUtilidades);
    escuchar($('calcBarWeight'), 'change', actualizarTodasUtilidades);
    escuchar($('onermWeightInput'), 'input', actualizarTodasUtilidades);
    escuchar($('onermRepsInput'), 'input', actualizarTodasUtilidades);
    escuchar($('topSetInput'), 'input', actualizarTodasUtilidades);

    // Perfiles y Copias de Seguridad
    escuchar($('closeQuickProfileSwitcherBtn'), 'click', function() { $('quickProfileSwitcherModal').classList.remove('open'); });
    escuchar($('btnQuickNewProfile'), 'click', function() {
      $('quickProfileSwitcherModal').classList.remove('open');
      abrirModalPerfil(null);
    });
    escuchar($('btnOpenCreateProfile'), 'click', function() { abrirModalPerfil(null); });
    escuchar($('closeProfileModalBtn'), 'click', function() { $('profileModal').classList.remove('open'); });
    escuchar($('btnCancelProfileModal'), 'click', function() { $('profileModal').classList.remove('open'); });
    var avBtns = document.querySelectorAll('#profileAvatarPicker .avatar-opt');
    for (var av = 0; av < avBtns.length; av++) {
      (function(b) {
        b.addEventListener('click', function() {
          for (var k = 0; k < avBtns.length; k++) avBtns[k].classList.remove('active');
          b.classList.add('active');
        });
      })(avBtns[av]);
    }
    escuchar($('btnSaveProfileModal'), 'click', function() {
      var nom = ($('profileNameInput').value || '').trim();
      if (!nom) return alert('Introduce un nombre para el perfil.');
      var avAct = document.querySelector('#profileAvatarPicker .avatar-opt.active');
      var avatar = avAct ? avAct.dataset.avatar : nom.charAt(0).toUpperCase();
      var obj = ($('profileGoalInput').value || '').trim();

      if (editandoPerfilId) {
        Storage.actualizarPerfil(editandoPerfilId, { nombre: nom, avatar: avatar, objetivo: obj });
        mostrarToast('Perfil actualizado');
      } else {
        Storage.crearPerfil({ nombre: nom, avatar: avatar, objetivo: obj, pesoInicialKg: $('profileWeightInput').value });
        mostrarToast('Perfil "' + nom + '" creado y activado');
      }
      $('profileModal').classList.remove('open');
      refrescarTodaLaApp();
    });

    // Ajustes
    escuchar($('settingGymKeypad'), 'change', function(e) {
      var d = Storage.obtenerDatosUsuario(); d.ajustes.tecladoTactilGym = e.target.checked; Storage.guardarDatosUsuario(d);
    });
    escuchar($('settingSound'), 'change', function(e) {
      var d = Storage.obtenerDatosUsuario(); d.ajustes.sonidoActivado = e.target.checked; Storage.guardarDatosUsuario(d); refrescarTodaLaApp();
    });
    escuchar($('settingVibrate'), 'change', function(e) {
      var d = Storage.obtenerDatosUsuario(); d.ajustes.vibracionActivada = e.target.checked; Storage.guardarDatosUsuario(d);
    });
    escuchar($('settingDefaultRest'), 'change', function(e) {
      var d = Storage.obtenerDatosUsuario(); d.ajustes.descansoDefectoSegs = Math.max(15, parseInt(e.target.value, 10) || 90); Storage.guardarDatosUsuario(d);
    });

    // Exportar / Importar Personas y Copia Global
    escuchar($('btnExportActiveProfile'), 'click', function() {
      var paq = Storage.exportarPerfilActual();
      var nom = paq.perfil.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      descargarArchivoJSON(paq, 'cgm_performance_datos_' + nom + '.json');
    });
    escuchar($('btnImportProfileFile'), 'click', function() { $('importProfileFileInput').click(); });
    escuchar($('importProfileFileInput'), 'change', function(e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function(ev) {
        try {
          var paq = JSON.parse(ev.target.result);
          var nuevo = Storage.importarPerfilComoNuevoOActualizar(paq, false);
          refrescarTodaLaApp();
          mostrarToast('Datos cargados para: ' + nuevo.nombre);
        } catch (err) { alert('Ese archivo no es válido: ' + err.message); }
      };
      rd.readAsText(f);
      e.target.value = '';
    });
    escuchar($('btnExportGlobalBackup'), 'click', function() {
      descargarArchivoJSON(Storage.exportarTodoElSistema(), 'cgm_performance_copia_total_' + new Date().toISOString().split('T')[0] + '.json');
    });
    escuchar($('btnImportGlobalBackup'), 'click', function() { $('importGlobalBackupInput').click(); });
    escuchar($('importGlobalBackupInput'), 'change', function(e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function(ev) {
        try {
          Storage.importarTodoElSistema(JSON.parse(ev.target.result));
          refrescarTodaLaApp();
          mostrarToast('Copia recuperada correctamente');
        } catch (err) { alert('Ese archivo no es válido: ' + err.message); }
      };
      rd.readAsText(f);
      e.target.value = '';
    });

    // Registrar Service Worker PWA y detectar actualizaciones
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js?v=15').then(function(reg) {
        reg.addEventListener('updatefound', function() {
          var nuevoSw = reg.installing;
          if (!nuevoSw) return;
          nuevoSw.addEventListener('statechange', function() {
            if (nuevoSw.state === 'installed' && navigator.serviceWorker.controller) {
              if ($('swUpdateBanner')) $('swUpdateBanner').classList.add('show');
            }
          });
        });
      }).catch(function() {});
    }
    escuchar($('btnReloadNewVersion'), 'click', function() {
      window.location.reload();
    });

    // Banner instalación Android / guía iPhone
    var esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    var esStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (esIOS && !esStandalone && $('pwaBanner')) {
      if ($('pwaBannerTitle')) $('pwaBannerTitle').textContent = 'Pon CGM Performance en tu iPhone';
      if ($('pwaBannerSub')) $('pwaBannerSub').textContent = 'Toca aquí para ver los 3 pasos rápidos';
      if ($('pwaInstallBtn')) $('pwaInstallBtn').textContent = 'Ver cómo';
      $('pwaBanner').classList.add('show');
    }

    window.addEventListener('beforeinstallprompt', function(e) {
      e.preventDefault(); peticionPWA = e;
      if ($('pwaBanner')) $('pwaBanner').classList.add('show');
    });
    escuchar($('pwaInstallBtn'), 'click', function() {
      if (peticionPWA) {
        peticionPWA.prompt();
        peticionPWA.userChoice.then(function() { peticionPWA = null; $('pwaBanner').classList.remove('show'); });
      } else if ($('installGuideModal')) {
        $('installGuideModal').classList.add('open');
      }
    });
  }

  async function procesarEnlaceEnHashActual() {
    var hash = window.location.hash || '';
    if (!hash) return;

    await esperarModuloNubeSiHayHash();

    var importadaNube = null;
    if (Cloud() && (window.location.hash || '').indexOf('#id=') === 0) {
      try {
        Storage.cerrarSesionAdmin();
        importadaNube = await Cloud().procesarEnlaceNubeEnHash();
      } catch (err) {
        alert('No se pudo abrir el enlace de entrenamiento: ' + (err.message || err));
      }
    }

    var importada = null;
    try {
      importada = await Storage.procesarEnlaceMagicoEnHash();
    } catch (errHash) {
      console.error('Error procesando hash:', errHash);
    }

    if (importadaNube && importadaNube.rutina) {
      aplicarPlanDesdeNubeLocal(importadaNube, true);
    } else if (importada) {
      ultimoEstadoAdminRefresco = esAdminActivo();
      refrescarTodaLaApp();
      mostrarBienvenidaCliente(importada);
    }
  }

  async function iniciarAplicacion() {
    // 1. Registrar SIEMPRE todos los botones y navegación al instante antes de cualquier operación asíncrona
    try {
      registrarEventosUI();
    } catch (errUI) {
      console.error('Error registrando eventos UI:', errUI);
    }

    try {
      ultimoEstadoAdminRefresco = esAdminActivo();
      refrescarTodaLaApp();
      actualizarTodasUtilidades();
    } catch (errInit) {
      console.error('Error en pintado inicial:', errInit);
    }

    // 2. Procesar enlace personalizado si viene en la URL inicial o si cambia el hash en una pestaña abierta
    await procesarEnlaceEnHashActual();
    window.addEventListener('hashchange', procesarEnlaceEnHashActual);

    // 3. Recuperar sesión en curso si se recargó la página a mitad de entreno
    if (!entrenoActivo) {
      var borrador = Storage.obtenerEntrenoEnCurso();
      if (borrador && Array.isArray(borrador.ejercicios) && borrador.ejercicios.length > 0) {
        entrenoActivo = borrador;
        abrirVistaEntrenoActivo();
        mostrarToast('Entrenamiento en curso recuperado');
      }
    }
    window.addEventListener('beforeunload', function(e) {
      if (entrenoActivo && entrenoActivo.ejercicios && entrenoActivo.ejercicios.some(function(ex) {
        return (ex.series || []).some(function(s) { return s.completada; });
      })) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // 4. Conectar actualizaciones automáticas desde la nube sin provocar bucles de redibujo
    var conectarEscuchaNube = function() {
      if (!Cloud()) return;
      Cloud().iniciarEscuchaClienteNube(function(info) {
        if (!esAdminActivo()) aplicarPlanDesdeNubeLocal(info, false);
      });
      Cloud().reintentarPendientesNube();
    };
    conectarEscuchaNube();

    window.addEventListener('cgm-cloud-ready', function() {
      conectarEscuchaNube();
      var ahoraAdmin = esAdminActivo();
      if (ahoraAdmin !== ultimoEstadoAdminRefresco) {
        ultimoEstadoAdminRefresco = ahoraAdmin;
        refrescarTodaLaApp();
      } else {
        actualizarPanelNubeAdmin();
      }
    });

    window.addEventListener('cgm-cloud-state', function() {
      var ahoraAdmin = esAdminActivo();
      if (ahoraAdmin !== ultimoEstadoAdminRefresco) {
        ultimoEstadoAdminRefresco = ahoraAdmin;
        refrescarTodaLaApp();
      } else {
        actualizarPanelNubeAdmin();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarAplicacion);
  } else {
    iniciarAplicacion();
  }

})();
