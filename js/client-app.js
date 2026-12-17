// =============================================================================
// CGM PERFORMANCE · APLICACIÓN EXCLUSIVA DE CLIENTE (MOBILE-FIRST · RBAC)
// Sin lógica, rutas, botones ni herramientas de administración.
// =============================================================================

(function(global) {
  'use strict';

  var Storage = global.CGM_CLIENT_STORAGE;
  var DB = global.ENTRENO_DB;
  var Charts = global.ENTRENO_CHARTS;

  var entrenoActivo = null;
  var cronoSesionInterval = null;
  var cronoDescanso = { activo: false, duracion: 90, restante: 90, intervaloId: null };
  var keypadActivo = { exIdx: null, sIdx: null, campo: 'peso', buffer: '' };
  var setParaCambiarTipo = { exIdx: null, sIdx: null };
  var sesionRecienGuardadaId = null;
  var pesoDiscosRapido = 60;
  var bloqueoPantalla = null;
  var peticionPWA = null;
  var videoActual = { driveId: '', youtubeId: '', fuente: 'drive' };
  var clienteActualId = null;

  function ClientCloud() {
    return global.CGM_FIREBASE_CLIENT || null;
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
    t._timer = setTimeout(function() { t.classList.remove('show'); }, 2800);
  }

  function escaparHTML(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var SVG = {
    share: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    trash: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    play: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    history: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    weights: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>'
  };

  function traducirErrorLogin(err) {
    var msg = (err && err.message) ? String(err.message) : '';
    if (msg.indexOf('auth/invalid-credential') !== -1 || msg.indexOf('auth/wrong-password') !== -1 || msg.indexOf('auth/user-not-found') !== -1 || msg.indexOf('auth/invalid-email') !== -1) {
      return 'Usuario o contraseña incorrectos.';
    }
    if (msg.indexOf('auth/too-many-requests') !== -1) {
      return 'Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.';
    }
    if (msg.indexOf('auth/weak-password') !== -1) {
      return 'La nueva contraseña debe tener al menos 6 caracteres.';
    }
    if (msg.indexOf('auth/requires-recent-login') !== -1) {
      return 'Por seguridad, vuelve a iniciar sesión antes de cambiar tu contraseña.';
    }
    return msg || 'No se pudo completar la operación.';
  }

  // ===========================================================================
  // AUDIO Y VIBRACIÓN EN EL GIMNASIO
  // ===========================================================================
  var AudioGym = {
    ctx: null,
    init: function() {
      if (!this.ctx) {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
    },
    sonar: function(freq, tipo, dur) {
      var ajustes = Storage.obtenerDatos().ajustes;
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
    var ajustes = Storage.obtenerDatos().ajustes;
    if (ajustes.vibracionActivada && 'vibrate' in navigator) {
      try { navigator.vibrate(patron || [50]); } catch (e) {}
    }
  }

  // ===========================================================================
  // ESTADO DE AUTENTICACIÓN DEL CLIENTE (LOGIN -> APP CLIENTE)
  // ===========================================================================
  async function esperarModuloCliente() {
    if (ClientCloud()) return ClientCloud();
    return await new Promise(function(resolve) {
      var timer = setTimeout(function() { resolve(ClientCloud()); }, 5000);
      global.addEventListener('cgm-client-ready', function() {
        clearTimeout(timer);
        resolve(ClientCloud());
      }, { once: true });
    });
  }

  function actualizarVistaPorEstadoAuth(estado) {
    var loginView = $('clientLoginView');
    var mainApp = $('clientMainApp');
    var errBox = $('clientLoginErrorBox');

    if (!estado || estado.cargando) return;

    if (estado.autenticado && estado.clientId) {
      var cambioDeCuenta = clienteActualId !== estado.clientId;
      clienteActualId = estado.clientId;

      if (loginView) loginView.style.display = 'none';
      if (mainApp) mainApp.style.display = 'block';

      if (cambioDeCuenta) {
        entrenoActivo = null;
        if (cronoSesionInterval) { clearInterval(cronoSesionInterval); cronoSesionInterval = null; }
        var borrador = Storage.obtenerEntrenoEnCurso();
        if (borrador && Array.isArray(borrador.ejercicios)) {
          entrenoActivo = borrador;
        }
      }

      if (ClientCloud() && ClientCloud().reintentarPendientes) {
        ClientCloud().reintentarPendientes();
      }
      refrescarTodaLaAppCliente(estado);
      return;
    }

    // Sesión cerrada o bloqueada
    clienteActualId = null;
    entrenoActivo = null;
    detenerCronometroDescanso();
    if (cronoSesionInterval) { clearInterval(cronoSesionInterval); cronoSesionInterval = null; }
    if (loginView) loginView.style.display = 'flex';
    if (mainApp) mainApp.style.display = 'none';

    if (errBox) {
      if (estado.errorMensaje) {
        errBox.style.display = 'block';
        errBox.textContent = estado.errorMensaje;
      } else {
        errBox.style.display = 'none';
      }
    }
  }

  // ===========================================================================
  // NAVEGACIÓN DE PESTAÑAS Y REFRESCO GENERAL
  // ===========================================================================
  function cambiarPestana(tabId) {
    var vistas = document.querySelectorAll('#clientMainApp .tab-view');
    for (var i = 0; i < vistas.length; i++) vistas[i].classList.remove('active');
    var btns = document.querySelectorAll('#clientMainApp .nav-btn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].classList.toggle('active', btns[j].dataset.tab === tabId);
    }
    var target = $(tabId);
    if (target) target.classList.add('active');

    if (tabId === 'tab-progress') renderizarPestanaProgreso();
    if (tabId === 'tab-exercises') renderizarCatalogoVideos();
    if (tabId === 'tab-tools') actualizarCalculadoras();
    if (tabId === 'tab-account') renderizarMiCuenta();
  }

  function refrescarTodaLaAppCliente(estadoAuth) {
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    var datos = Storage.obtenerDatos();
    var perfil = (est && est.perfil) || datos.perfil || {};
    var nombreVisible = perfil.displayName || perfil.username || 'Atleta';

    if ($('headerProfileAvatar')) $('headerProfileAvatar').textContent = nombreVisible.charAt(0).toUpperCase();
    if ($('headerProfileName')) $('headerProfileName').textContent = nombreVisible;

    if ($('settingGymKeypad')) $('settingGymKeypad').checked = datos.ajustes.tecladoTactilGym !== false;
    if ($('settingSound')) $('settingSound').checked = datos.ajustes.sonidoActivado !== false;
    if ($('settingVibrate')) $('settingVibrate').checked = datos.ajustes.vibracionActivada !== false;
    if ($('settingDefaultRest')) $('settingDefaultRest').value = datos.ajustes.descansoDefectoSegs || 90;
    if ($('soundToggleBtn')) $('soundToggleBtn').classList.toggle('active', datos.ajustes.sonidoActivado !== false);

    if (entrenoActivo) {
      abrirVistaEntrenoActivo();
    } else {
      if ($('workoutLobbyView')) $('workoutLobbyView').style.display = 'block';
      if ($('activeWorkoutView')) $('activeWorkoutView').style.display = 'none';
      renderizarLobbyRutinaAsignada(est);
    }

    renderizarPestanaProgreso();
    renderizarCatalogoVideos();
    renderizarMiCuenta(est);
  }

  function renderizarMiCuenta(estadoAuth) {
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    var datos = Storage.obtenerDatos();
    var perfil = (est && est.perfil) || datos.perfil || {};
    var activa = Storage.obtenerRutinaActiva();

    if ($('accountDisplayNameTitle')) $('accountDisplayNameTitle').textContent = perfil.displayName || 'Mi Cuenta';
    if ($('accountUsernameSub')) $('accountUsernameSub').textContent = 'Usuario: ' + (perfil.username || clienteActualId || '---');
    if ($('accountNotesInfo')) {
      $('accountNotesInfo').textContent = activa
        ? ('Plan activo: ' + activa.titulo + (perfil.notes ? (' · ' + perfil.notes) : ''))
        : 'Tu entrenamiento se guarda de forma privada en tu ficha.';
    }
  }

  // ===========================================================================
  // PESTAÑA 1: LOBBY DE RUTINA ASIGNADA (SOLO LECTURA DE DÍAS)
  // ===========================================================================
  function renderizarLobbyRutinaAsignada(estadoAuth) {
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    var datos = Storage.obtenerDatos();
    var activa = (est && est.rutinaAsignada) || Storage.obtenerRutinaActiva();

    var heroCard = $('clientRoutineHeroCard');
    var emptyCard = $('clientNoRoutineCard');
    var strip = $('clientWeeklyStrip');
    var daysSection = $('activeRoutineDaysSection');

    // Strip semanal siempre visible si tiene rutina o historial
    var hist = datos.historial || [];
    if (strip && (activa || hist.length > 0)) {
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
    } else if (strip) {
      strip.style.display = 'none';
    }

    if (!activa || !Array.isArray(activa.dias) || activa.dias.length === 0) {
      if (heroCard) heroCard.style.display = 'none';
      if (emptyCard) emptyCard.style.display = 'block';
      if (daysSection) daysSection.style.display = 'none';
      return;
    }

    if (emptyCard) emptyCard.style.display = 'none';
    if (heroCard) {
      heroCard.style.display = 'block';
      if ($('clientRoutineTitle')) $('clientRoutineTitle').textContent = activa.titulo || 'Mi Rutina';
      if ($('clientRoutineMeta')) {
        $('clientRoutineMeta').textContent = activa.dias.length + (activa.dias.length === 1 ? ' día de entrenamiento' : ' días de entrenamiento') +
          (activa.descripcion ? (' · ' + activa.descripcion) : '');
      }
      if ($('clientRoutineNoteBox')) {
        if (activa.notes) {
          $('clientRoutineNoteBox').style.display = 'block';
          $('clientRoutineNoteBox').textContent = 'Nota de tu entrenador: ' + activa.notes;
        } else {
          $('clientRoutineNoteBox').style.display = 'none';
        }
      }
    }

    if (daysSection) {
      daysSection.style.display = 'block';
      var rutKey = activa.id || activa.routineId || 'activa';
      var idxSug = (datos.rotacionPorRutina && datos.rotacionPorRutina[rutKey]) || 0;
      if (idxSug >= activa.dias.length) idxSug = 0;
      var diaSug = activa.dias[idxSug];
      if ($('nextSuggestedDayBadge')) {
        $('nextSuggestedDayBadge').textContent = 'Toca: ' + (diaSug.titulo || 'Día ' + (idxSug + 1));
      }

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

      $('daysDirectGrid').querySelectorAll('.direct-day-card').forEach(function(card) {
        card.addEventListener('click', function() {
          iniciarEntrenamientoDesdeRutina(activa, parseInt(card.dataset.dayIdx, 10));
        });
      });
    }
  }

  // ===========================================================================
  // SESIÓN ACTIVA EN EL GIMNASIO
  // ===========================================================================
  function buscarUltimasMarcasEjercicio(dbId, exId, exNombre) {
    var datos = Storage.obtenerDatos();
    var hist = datos.historial || [];
    var normNom = DB ? DB.normalizar(exNombre) : '';

    for (var i = 0; i < hist.length; i++) {
      var exs = hist[i].ejercicios || [];
      for (var e = 0; e < exs.length; e++) {
        var ex = exs[e];
        var coincide = (dbId && ex.dbId === dbId) ||
          (exId && ex.id === exId) ||
          (normNom && DB && DB.normalizar(ex.nombre) === normNom);
        if (coincide && Array.isArray(ex.series) && ex.series.length > 0) {
          return ex.series;
        }
      }
    }
    return null;
  }

  function prepararEjercicioParaSesion(ejPlantilla, idx) {
    var dbMatch = DB ? DB.buscar(ejPlantilla.dbId || ejPlantilla.id || ejPlantilla.nombre) : null;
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

    var ajustes = Storage.obtenerDatos().ajustes;
    return {
      id: ejPlantilla.id || ('ses_ex_' + idx + '_' + Date.now()),
      dbId: dbIdFinal,
      nombre: ejPlantilla.nombre,
      indicaciones: ejPlantilla.indicaciones || '',
      descansoSegs: ejPlantilla.descansoSegs || ajustes.descansoDefectoSegs || 90,
      series: seriesPreparadas
    };
  }

  function iniciarEntrenamientoDesdeRutina(rutina, diaIdx) {
    var dia = rutina.dias[diaIdx];
    if (!dia) return;

    entrenoActivo = {
      rutinaId: rutina.id || rutina.routineId || 'activa',
      rutinaTitulo: rutina.titulo,
      diaIdx: diaIdx,
      diaTitulo: (dia.titulo || ('DÍA ' + (diaIdx + 1))) + (dia.nombre ? ' · ' + dia.nombre : ''),
      inicio: Date.now(),
      ejercicios: (dia.ejercicios || []).map(function(ex, i) {
        return prepararEjercicioParaSesion(ex, i);
      })
    };

    abrirVistaEntrenoActivo();
  }

  function abrirVistaEntrenoActivo() {
    if ($('workoutLobbyView')) $('workoutLobbyView').style.display = 'none';
    if ($('activeWorkoutView')) $('activeWorkoutView').style.display = 'block';
    if ($('activeWorkoutTitle')) $('activeWorkoutTitle').textContent = entrenoActivo.diaTitulo;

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
    entrenoActivo = null;
    Storage.limpiarEntrenoEnCurso();
    cerrarTecladoGym();
    detenerCronometroDescanso();
    if ($('restTimerBar')) $('restTimerBar').classList.remove('visible');
    if (cronoSesionInterval) { clearInterval(cronoSesionInterval); cronoSesionInterval = null; }
    if ($('activeWorkoutView')) $('activeWorkoutView').style.display = 'none';
    if ($('workoutLobbyView')) $('workoutLobbyView').style.display = 'block';
  }

  function actualizarBarraProgresoEntreno() {
    if (!entrenoActivo) return;
    var total = 0;
    var hechas = 0;
    for (var i = 0; i < entrenoActivo.ejercicios.length; i++) {
      var sr = entrenoActivo.ejercicios[i].series || [];
      total += sr.length;
      for (var j = 0; j < sr.length; j++) {
        if (sr[j].completada) hechas++;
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
      cont.innerHTML = '<div class="empty-routines-card"><h3>Día sin ejercicios</h3><p>Este día no tiene ejercicios configurados. Contacta con tu entrenador.</p></div>';
      return;
    }

    var datos = Storage.obtenerDatos();
    var usarKeypad = datos.ajustes.tecladoTactilGym !== false;
    var html = '';

    for (var exIdx = 0; exIdx < exs.length; exIdx++) {
      var ex = exs[exIdx];
      var todosCompletos = ex.series.length > 0 && ex.series.every(function(s) { return s.completada; });
      var notaMaquina = (datos.notasEjercicios && datos.notasEjercicios[ex.dbId || ex.id]) || '';
      var matchVid = DB ? DB.buscar(ex.dbId || ex.id || ex.nombre) : null;
      var vidInfo = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(matchVid) : null;
      var tieneVideo = !!(vidInfo ? vidInfo.tieneVideo : (matchVid && ((matchVid.driveId && matchVid.estado !== 'rehacer') || matchVid.youtubeId)));
      var tienePrevios = ex.series.some(function(s) { return s.pesoAnterior !== null; });

      html += '<div class="exercise-card' + (todosCompletos ? ' completed' : '') + '" data-ex-idx="' + exIdx + '">';
      html += '  <div class="exercise-header">';
      html += '    <div>';
      html += '      <span class="exercise-number">EJERCICIO ' + (exIdx + 1) + ' DE ' + exs.length + ' · Descanso ' + ex.descansoSegs + 's</span>';
      html += '      <h3 class="exercise-name">' + escaparHTML(ex.nombre) + '</h3>';
      html += '    </div>';
      html += '    <div class="exercise-tools-btns">';
      if (tieneVideo) {
        html += '      <button type="button" class="btn-video-trigger" data-ex-idx="' + exIdx + '" title="Ver vídeo demostrativo">' + SVG.play + ' Ver técnica</button>';
      }
      html += '      <button type="button" class="icon-btn btn-ex-history" data-ex-idx="' + exIdx + '" title="Ver última vez">' + SVG.history + '</button>';
      html += '      <button type="button" class="icon-btn btn-ex-plates" data-ex-idx="' + exIdx + '" title="Ver discos para la barra">' + SVG.weights + '</button>';
      html += '    </div>';
      html += '  </div>';

      if (ex.indicaciones) {
        html += '  <div class="exercise-notes-banner">' + escaparHTML(ex.indicaciones) + '</div>';
      }

      html += '  <div class="exercise-custom-note-row">';
      html += '    <input type="text" class="custom-note-input" data-ex-idx="' + exIdx + '" placeholder="Tu nota personal (ej. asiento al 4...)" value="' + escaparHTML(notaMaquina) + '">';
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
        html += '      <span class="set-tag ' + s.tipo + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" title="Cambiar tipo">' + escaparHTML(s.insignia) + '</span>';
        html += '      <span class="previous-hint' + (esCopiable ? ' copyable' : '') + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">Ant: ' + textoAnt + (esCopiable ? ' (tocar)' : '') + '</span>';
        html += '    </div>';
        html += '    <input type="text" class="set-input weight-input' + (focoPeso ? ' active-gym-focus' : '') + '"' + inputAttr + ' placeholder="' + (s.pesoAnterior || '0') + '" value="' + escaparHTML(s.peso) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <input type="text" class="set-input reps-input' + (focoReps ? ' active-gym-focus' : '') + '"' + repsAttr + ' placeholder="' + (s.repeticionesObjetivo || '10') + '" value="' + escaparHTML(s.repeticiones) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <div style="display:flex;justify-content:center;"><button type="button" class="check-btn toggle-set-btn" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">' + (s.completada ? '✓' : '○') + '</button></div>';
        html += '  </div>';
      }
      html += '  </div>';

      html += '  <div class="exercise-card-footer">';
      html += '    <div style="display:flex; gap:6px; flex-wrap:wrap;">';
      html += '      <button type="button" class="btn-ghost-sm btn-add-set" data-ex-idx="' + exIdx + '">+ Serie extra</button>';
      if (tienePrevios) {
        html += '      <button type="button" class="btn-ghost-sm btn-copy-all-prev" data-ex-idx="' + exIdx + '" style="color:var(--accent-light);">Repetir última vez</button>';
      }
      html += '    </div>';
      html += '  </div>';
      html += '</div>';
    }

    cont.innerHTML = html;
    asignarEventosEjerciciosActivos();
  }

  function asignarEventosEjerciciosActivos() {
    var cont = $('exercisesContainer');
    var usarKeypad = Storage.obtenerDatos().ajustes.tecladoTactilGym !== false;

    cont.querySelectorAll('.btn-video-trigger').forEach(function(b) {
      b.addEventListener('click', function() {
        var ex = entrenoActivo.ejercicios[b.dataset.exIdx];
        abrirModalVideo(ex.dbId || ex.id || ex.nombre, ex.nombre);
      });
    });

    cont.querySelectorAll('.btn-ex-history').forEach(function(b) {
      b.addEventListener('click', function() {
        var ex = entrenoActivo.ejercicios[b.dataset.exIdx];
        abrirModalHistorialEjercicio(ex.dbId || ex.id, ex.nombre);
      });
    });

    cont.querySelectorAll('.btn-ex-plates').forEach(function(b) {
      b.addEventListener('click', function() {
        var ex = entrenoActivo.ejercicios[b.dataset.exIdx];
        var pesoRef = 60;
        for (var s = 0; s < ex.series.length; s++) {
          var v = parseFloat(ex.series[s].peso);
          if (!isNaN(v) && v >= 20) { pesoRef = v; break; }
        }
        abrirCalculadoraDiscosRapida(pesoRef);
      });
    });

    cont.querySelectorAll('.custom-note-input').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var ex = entrenoActivo.ejercicios[inp.dataset.exIdx];
        var d = Storage.obtenerDatos();
        if (!d.notasEjercicios) d.notasEjercicios = {};
        d.notasEjercicios[ex.dbId || ex.id] = inp.value;
        Storage.guardarDatos(d);
      });
    });

    cont.querySelectorAll('.set-tag').forEach(function(tg) {
      tg.addEventListener('click', function() {
        setParaCambiarTipo = { exIdx: parseInt(tg.dataset.exIdx, 10), sIdx: parseInt(tg.dataset.setIdx, 10) };
        if ($('setTypePickerModal')) $('setTypePickerModal').classList.add('open');
      });
    });

    cont.querySelectorAll('.previous-hint.copyable').forEach(function(h) {
      h.addEventListener('click', function() {
        copiarMarcaAnterior(parseInt(h.dataset.exIdx, 10), parseInt(h.dataset.setIdx, 10));
      });
    });

    cont.querySelectorAll('.weight-input').forEach(function(inp) {
      if (usarKeypad) {
        inp.addEventListener('click', function() {
          abrirTecladoGym(parseInt(inp.dataset.exIdx, 10), parseInt(inp.dataset.setIdx, 10), 'peso');
        });
      } else {
        inp.addEventListener('input', function() {
          entrenoActivo.ejercicios[inp.dataset.exIdx].series[inp.dataset.setIdx].peso = String(inp.value || '').replace(',', '.');
          Storage.guardarEntrenoEnCurso(entrenoActivo);
        });
      }
    });

    cont.querySelectorAll('.reps-input').forEach(function(inp) {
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
    });

    cont.querySelectorAll('.toggle-set-btn').forEach(function(b) {
      b.addEventListener('click', function() {
        alternarSerieCompletada(parseInt(b.dataset.exIdx, 10), parseInt(b.dataset.setIdx, 10));
      });
    });

    cont.querySelectorAll('.btn-add-set').forEach(function(b) {
      b.addEventListener('click', function() {
        var ex = entrenoActivo.ejercicios[b.dataset.exIdx];
        var ult = ex.series[ex.series.length - 1] || {};
        ex.series.push({
          numero: ex.series.length + 1,
          tipo: 'normal',
          insignia: 'SERIE',
          repeticionesObjetivo: ult.repeticionesObjetivo || 10,
          pesoAnterior: null,
          repeticionesAnteriores: null,
          peso: ult.peso || '',
          repeticiones: ult.repeticiones || '',
          completada: false
        });
        dibujarEjerciciosActivos();
      });
    });

    cont.querySelectorAll('.btn-copy-all-prev').forEach(function(b) {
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
    });
  }

  function alternarSerieCompletada(exIdx, sIdx) {
    if (!entrenoActivo) return;
    var ex = entrenoActivo.ejercicios[exIdx];
    var s = ex ? ex.series[sIdx] : null;
    if (!s) return;

    s.completada = !s.completada;
    var ejercicioRecienCompletado = false;
    if (s.completada) {
      if (!s.peso && s.pesoAnterior !== null) s.peso = String(s.pesoAnterior);
      if (!s.repeticiones && s.repeticionesObjetivo && !isNaN(parseInt(s.repeticionesObjetivo, 10))) {
        s.repeticiones = String(s.repeticionesObjetivo);
      }
      AudioGym.serieHecha();
      vibrar([45]);
      iniciarCronometroDescanso(ex.descansoSegs || 90);

      var pesoNum = parseFloat(s.peso);
      if (!isNaN(pesoNum) && pesoNum > 0) {
        var clavePR = ex.dbId || (DB ? DB.normalizar(ex.nombre) : '') || ex.id;
        var datosAct = Storage.obtenerDatos();
        var prPrevio = (datosAct.records && datosAct.records[clavePR]) || 0;
        if (prPrevio > 0 && pesoNum > prPrevio) {
          vibrar([60, 60, 120]);
          mostrarToast('¡Nuevo récord en ' + ex.nombre + ': ' + pesoNum + ' kg!');
        }
      }
      ejercicioRecienCompletado = ex.series.every(function(sr) { return sr.completada; });
    }
    dibujarEjerciciosActivos();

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

  async function finalizarEntrenamiento() {
    if (!entrenoActivo) return;
    var durSegs = Math.max(60, Math.floor((Date.now() - entrenoActivo.inicio) / 1000));
    var durMins = Math.round(durSegs / 60);

    var datos = Storage.obtenerDatos();
    if (!datos.records) datos.records = {};
    if (!datos.rotacionPorRutina) datos.rotacionPorRutina = {};
    if (!Array.isArray(datos.historial)) datos.historial = [];

    var volumenTotal = 0;
    var seriesHechas = 0;
    var nuevosPRs = [];

    for (var i = 0; i < entrenoActivo.ejercicios.length; i++) {
      var ex = entrenoActivo.ejercicios[i];
      var clavePR = ex.dbId || (DB ? DB.normalizar(ex.nombre) : '') || ex.id;
      for (var j = 0; j < ex.series.length; j++) {
        var s = ex.series[j];
        if (s.completada) {
          seriesHechas++;
          var w = parseFloat(s.peso);
          var r = parseInt(s.repeticiones, 10);
          if (!isNaN(w) && !isNaN(r) && w > 0 && r > 0) {
            if (s.tipo !== 'calentamiento') volumenTotal += w * r;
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
      if (!global.confirm('No has marcado ninguna serie completada. ¿Quieres guardar la sesión igualmente?')) return;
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

    var rut = Storage.obtenerRutinaActiva();
    if (rut && Array.isArray(rut.dias) && rut.dias.length > 0 && entrenoActivo.rutinaId) {
      datos.rotacionPorRutina[entrenoActivo.rutinaId] = (entrenoActivo.diaIdx + 1) % rut.dias.length;
    }

    Storage.guardarDatos(datos);
    if (ClientCloud() && ClientCloud().guardarWorkoutLog) {
      ClientCloud().guardarWorkoutLog(sesionNueva).catch(function() {});
    }

    cerrarVistaEntrenoActivo();
    refrescarTodaLaAppCliente();
    lanzarConfeti();
    abrirModalEntrenoTerminado(sesionNueva.id);
  }

  function construirResumenWhatsAppSesion(ses) {
    if (!ses) return '';
    var est = ClientCloud() ? ClientCloud().obtenerEstado() : null;
    var perfil = (est && est.perfil) || Storage.obtenerDatos().perfil || {};
    var lineas = [];
    lineas.push('ENTRENAMIENTO COMPLETADO · CGM PERFORMANCE');
    lineas.push('Atleta: ' + (perfil.displayName || perfil.username || 'Cliente'));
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
    var datos = Storage.obtenerDatos();
    var tel = datos.whatsappEntrenador || '';
    return tel
      ? ('https://wa.me/' + encodeURIComponent(tel) + '?text=' + encodeURIComponent(texto))
      : ('https://wa.me/?text=' + encodeURIComponent(texto));
  }

  function actualizarVistaModalEntrenoTerminado() {
    var datos = Storage.obtenerDatos();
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
    document.querySelectorAll('#wcEffortPills .effort-pill-btn').forEach(function(p) {
      p.classList.toggle('active', ses.esfuerzo === p.dataset.effort);
    });
    if ($('btnSendWorkoutWhatsApp')) {
      $('btnSendWorkoutWhatsApp').href = construirUrlWhatsAppResumen(construirResumenWhatsAppSesion(ses));
    }
  }

  function abrirModalEntrenoTerminado(sesionId) {
    sesionRecienGuardadaId = sesionId;
    actualizarVistaModalEntrenoTerminado();
    if ($('workoutCompleteModal')) $('workoutCompleteModal').classList.add('open');
  }

  // ===========================================================================
  // CRONÓMETRO DE DESCANSO Y SMART GYM KEYPAD
  // ===========================================================================
  function iniciarCronometroDescanso(segundos) {
    detenerCronometroDescanso();
    cronoDescanso.duracion = segundos || 90;
    cronoDescanso.restante = cronoDescanso.duracion;
    cronoDescanso.finMs = Date.now() + cronoDescanso.duracion * 1000;
    cronoDescanso.activo = true;

    if ($('restTimerBar')) $('restTimerBar').classList.add('visible');
    actualizarPantallaDescanso();

    var tickDescanso = function() {
      if (!cronoDescanso.activo) return;
      var restMs = cronoDescanso.finMs - Date.now();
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
    };

    cronoDescanso.intervaloId = setInterval(tickDescanso, 250);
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
    } else if (keypadActivo.buffer.length < 6) {
      keypadActivo.buffer += k;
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
    s.peso = String(Math.max(0, Math.round((actual + delta) * 10) / 10));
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
  // PESTAÑA 2: PROGRESO DEL CLIENTE
  // ===========================================================================
  function renderizarPestanaProgreso() {
    var datos = Storage.obtenerDatos();
    var hist = datos.historial || [];
    var pesos = datos.pesosCorporales || [];

    var volTotal = 0;
    var sesSem = 0;
    var hace7 = Date.now() - (7 * 24 * 60 * 60 * 1000);
    for (var i = 0; i < hist.length; i++) {
      volTotal += (hist[i].volumenKg || 0);
      if (new Date(hist[i].fecha).getTime() >= hace7) sesSem++;
    }

    if ($('statTotalSessions')) $('statTotalSessions').textContent = hist.length;
    if ($('statTotalVolume')) $('statTotalVolume').textContent = volTotal >= 1000 ? (Math.round(volTotal / 100) / 10) + ' t' : volTotal + ' kg';
    if ($('statWeeklySessions')) $('statWeeklySessions').textContent = sesSem;
    if ($('statCurrentBodyWeight')) {
      var pesosValidos = pesos.filter(function(p) {
        var pv = p ? parseFloat(p.peso !== undefined ? p.peso : p.pesoKg) : NaN;
        return !isNaN(pv) && pv > 0;
      });
      if (pesosValidos.length > 0) {
        var ultP = pesosValidos[pesosValidos.length - 1];
        var ultNum = parseFloat(ultP.peso !== undefined ? ultP.peso : ultP.pesoKg);
        $('statCurrentBodyWeight').textContent = (Math.round(ultNum * 10) / 10) + ' kg';
      } else {
        $('statCurrentBodyWeight').textContent = '-- kg';
      }
    }

    if (Charts) {
      Charts.renderizarVolumenMuscular('muscleVolumeContainer', hist);
      Charts.renderizarGraficaPesoCorporal('bodyWeightChartContainer', pesos);
    }

    var selEx = $('progressExerciseSelect');
    if (selEx && DB) {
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
      if (Charts) Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', selEx.value, hist);
    }

    var recCont = $('recordsListContainer');
    if (recCont) {
      var prKeys = Object.keys(datos.records || {});
      if (prKeys.length === 0) {
        recCont.innerHTML = '<p class="helper-text" style="margin:0;">Completa series con peso para registrar tus récords personales automáticamente.</p>';
      } else {
        var rHtml = '<div class="catalog-grid">';
        for (var p = 0; p < prKeys.length; p++) {
          var kId = prKeys[p];
          var ejBD = DB ? DB.buscar(kId) : null;
          var nomPr = ejBD ? ejBD.nombre : kId;
          rHtml += '<div class="catalog-ex-item"><span>' + escaparHTML(nomPr) + '</span><strong style="color:var(--accent-light);">' + datos.records[kId] + ' kg</strong></div>';
        }
        rHtml += '</div>';
        recCont.innerHTML = rHtml;
      }
    }

    var hCont = $('historyListContainer');
    if ($('historyCountBadge')) $('historyCountBadge').textContent = hist.length + ' días';
    if (hCont) {
      if (hist.length === 0) {
        hCont.innerHTML = '<p class="helper-text" style="margin:0;">Todavía no hay entrenamientos guardados.</p>';
      } else {
        var hHtml = '';
        for (var s = 0; s < hist.length; s++) {
          var item = hist[s];
          var fechaStr = new Date(item.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          hHtml += '<div class="history-item-card">';
          hHtml += '  <div class="history-item-top">';
          hHtml += '    <strong>' + escaparHTML(item.diaTitulo || item.rutinaTitulo || 'Entrenamiento') + '</strong>';
          hHtml += '    <div style="display:flex; gap:6px; align-items:center;">';
          hHtml += '      <button type="button" class="btn-secondary-sm btn-share-ses-wa" data-ses-id="' + escaparHTML(item.id) + '" title="Enviar por WhatsApp">' + SVG.share + '</button>';
          hHtml += '      <button type="button" class="btn-secondary-sm btn-del-ses" data-ses-id="' + escaparHTML(item.id) + '" style="color:#f87171;">✕</button>';
          hHtml += '    </div>';
          hHtml += '  </div>';
          hHtml += '  <div style="font-size:11px; color:var(--text-dim);">' + fechaStr + ' · ' + (item.duracionMinutos || 0) + ' min · ' + (item.volumenKg || 0) + ' kg · ' + (item.seriesCompletadas || 0) + ' series</div>';
          if (item.esfuerzo) {
            hHtml += '  <span class="history-effort-tag">Sensación: ' + escaparHTML(item.esfuerzo) + '</span>';
          }
          hHtml += '</div>';
        }
        hCont.innerHTML = hHtml;

        hCont.querySelectorAll('.btn-share-ses-wa').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var dAct = Storage.obtenerDatos();
            var sesObj = (dAct.historial || []).filter(function(x) { return x.id === btn.dataset.sesId; })[0];
            if (!sesObj) return;
            global.open(construirUrlWhatsAppResumen(construirResumenWhatsAppSesion(sesObj)), '_blank', 'noopener');
          });
        });

        hCont.querySelectorAll('.btn-del-ses').forEach(function(btn) {
          btn.addEventListener('click', function() {
            if (global.confirm('¿Eliminar esta sesión de tu historial?')) {
              var dActual = Storage.obtenerDatos();
              dActual.historial = (dActual.historial || []).filter(function(x) { return x.id !== btn.dataset.sesId; });
              Storage.guardarDatos(dActual);
              if (ClientCloud() && ClientCloud().eliminarWorkoutLog) {
                ClientCloud().eliminarWorkoutLog(btn.dataset.sesId).catch(function() {});
              }
              renderizarPestanaProgreso();
            }
          });
        });
      }
    }
  }

  // ===========================================================================
  // PESTAÑA 3: CATÁLOGO DE VÍDEOS (SOLO LECTURA) Y PESTAÑA 4: CALCULADORAS
  // ===========================================================================
  function coincideBusquedaEjercicio(ex, textoNorm) {
    if (!textoNorm || !DB) return true;
    var nombreNorm = DB.normalizar(ex.nombre);
    var grupoNorm = DB.normalizar(ex.grupo || '');
    var palabras = textoNorm.split(' ').filter(Boolean);
    for (var i = 0; i < palabras.length; i++) {
      if (nombreNorm.indexOf(palabras[i]) === -1 && grupoNorm.indexOf(palabras[i]) === -1) return false;
    }
    return true;
  }

  function renderizarCatalogoVideos() {
    var cont = $('catalogListContainer');
    var grpSel = $('catalogGroupSelect');
    if (!cont || !DB) return;

    if (grpSel && grpSel.options.length <= 1) {
      var grupos = DB.grupos();
      var gHtml = '<option value="">Todos los músculos</option>';
      for (var i = 0; i < grupos.length; i++) {
        gHtml += '<option value="' + escaparHTML(grupos[i]) + '">' + escaparHTML(grupos[i]) + '</option>';
      }
      grpSel.innerHTML = gHtml;
    }

    var txt = DB.normalizar(($('catalogSearchInput') && $('catalogSearchInput').value) || '');
    var grp = grpSel ? grpSel.value : '';
    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      return coincideBusquedaEjercicio(ex, txt);
    });

    if (lista.length === 0) {
      cont.innerHTML = '<p class="helper-text">No hay ejercicios con ese filtro.</p>';
      return;
    }

    var html = '';
    for (var k = 0; k < lista.length; k++) {
      var ex = lista[k];
      var vidCatalog = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ex) : null;
      var tieneVid = !!(vidCatalog ? vidCatalog.tieneVideo : ((ex.driveId && ex.estado !== 'rehacer') || ex.youtubeId));
      html += '<div class="catalog-ex-item">';
      html += '  <div><strong>' + escaparHTML(ex.nombre) + '</strong><div style="font-size:11px; color:var(--text-dim);">' + escaparHTML(ex.grupo || '') + '</div></div>';
      if (tieneVid) {
        html += '  <button type="button" class="btn-secondary-sm btn-cat-ver" data-ex-id="' + escaparHTML(ex.id) + '">' + SVG.play + ' Ver</button>';
      } else {
        html += '  <span style="font-size:11px; color:var(--text-dim);">Sin vídeo</span>';
      }
      html += '</div>';
    }
    cont.innerHTML = html;

    cont.querySelectorAll('.btn-cat-ver').forEach(function(b) {
      b.addEventListener('click', function() {
        var ej = DB.buscar(b.dataset.exId);
        if (ej) abrirModalVideo(ej.id, ej.nombre);
      });
    });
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

  function renderizarChipsDiscos(discos) {
    if (!discos || discos.length === 0) return '';
    return discos.map(function(d) {
      var cls = 'plate-color-' + String(d.peso).replace('.', '_');
      return '<span class="quick-plate-chip ' + cls + '">' + d.cant + ' × ' + d.peso + ' kg</span>';
    }).join('');
  }

  function abrirCalculadoraDiscosRapida(peso) {
    pesoDiscosRapido = Math.max(20, Math.round((parseFloat(peso) || 60) / 2.5) * 2.5);
    actualizarModalDiscosRapida();
    if ($('quickPlateModal')) $('quickPlateModal').classList.add('open');
  }

  function actualizarModalDiscosRapida() {
    if ($('quickPlateWeightDisplay')) $('quickPlateWeightDisplay').textContent = pesoDiscosRapido;
    var info = calcularDesgloseDiscos(pesoDiscosRapido, 20);
    if ($('quickPlateSideInfo')) $('quickPlateSideInfo').textContent = 'Barra olímpica de 20 kg · ' + info.porLado + ' kg por cada lado';
    if ($('quickPlateChipsContainer')) {
      $('quickPlateChipsContainer').innerHTML = info.discos.length === 0
        ? '<span style="font-size:12px; color:var(--text-dim);">Solo la barra vacía (20 kg)</span>'
        : renderizarChipsDiscos(info.discos);
    }
  }

  function actualizarCalculadoras() {
    var wTot = parseFloat($('calcTargetWeight').value) || 0;
    var wBar = parseFloat($('calcBarWeight').value) || 0;
    var info = calcularDesgloseDiscos(wTot, wBar);
    if ($('calcPlatesResult')) {
      $('calcPlatesResult').innerHTML = '<div style="font-size:13px; margin-bottom:8px;">Carga por cada lado: <strong style="color:var(--accent-light);">' + info.porLado + ' kg</strong></div>' +
        '<div style="display:flex; flex-wrap:wrap; gap:6px;">' +
        (info.discos.length > 0 ? renderizarChipsDiscos(info.discos) : '<span style="font-size:12px; color:var(--text-dim);">Sin discos adicionales</span>') +
        '</div>';
    }

    var w1 = parseFloat($('onermWeightInput').value) || 0;
    var r1 = parseInt($('onermRepsInput').value, 10) || 1;
    var rm = r1 === 1 ? w1 : Math.round(w1 * (1 + r1 / 30) * 10) / 10;
    var pcts = [95, 90, 85, 80, 75, 70];
    if ($('onermResultBox')) {
      $('onermResultBox').innerHTML = '<div style="font-size:14px; margin-bottom:8px;">Peso máximo estimado (1 repe): <strong style="font-size:20px; color:var(--accent-light);">' + rm + ' kg</strong></div>' +
        '<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px; font-size:12px;">' +
        pcts.map(function(p) { return '<div style="background:rgba(255,255,255,0.03); padding:6px; border-radius:6px; text-align:center;"><strong>' + p + '%</strong><br>' + (Math.round((rm * p / 100) / 2.5) * 2.5) + ' kg</div>'; }).join('') +
        '</div>';
    }

    var top = parseFloat($('topSetInput').value) || 0;
    var desc = Math.round((top * 0.8) / 2.5) * 2.5;
    if ($('backOffResultBox')) {
      $('backOffResultBox').innerHTML = '<div style="font-size:13px;">Peso para la serie más ligera (−20 %): <strong style="font-size:18px; color:var(--accent-light);">' + desc + ' kg</strong></div>';
    }
  }

  // ===========================================================================
  // MODALES DE VÍDEO MINIMALISTA CON LAZY LOADING ESTRICTO Y DESTRUCCIÓN LIMPIA
  // ===========================================================================
  function abrirModalVideo(exIdOrDbId, exNombre) {
    var match = DB ? DB.buscar(exIdOrDbId || exNombre) : null;
    var vidInfo = global.CGM_VIDEO_UTILS
      ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(match)
      : { tieneVideo: false, video_type: 'none', video_url: '', driveId: '', driveUrl: '', youtubeId: '', vimeoId: '' };

    if (!vidInfo.tieneVideo) {
      mostrarToast('Este ejercicio no tiene vídeo asignado');
      return;
    }

    if ($('videoModalTitle')) $('videoModalTitle').textContent = exNombre || (match ? match.nombre : 'Técnica del Ejercicio');
    var notesEl = $('videoModalNotes');
    if (notesEl) {
      var notasTxt = match && match.notas ? String(match.notas).trim() : '';
      if (notasTxt) {
        notesEl.textContent = notasTxt;
        notesEl.style.display = 'block';
      } else {
        notesEl.textContent = '';
        notesEl.style.display = 'none';
      }
    }

    videoActual = {
      video_type: vidInfo.video_type,
      video_url: vidInfo.video_url,
      driveId: vidInfo.driveId || '',
      driveUrl: vidInfo.driveUrl || '',
      youtubeId: vidInfo.youtubeId || '',
      vimeoId: vidInfo.vimeoId || '',
      fuente: vidInfo.video_type || 'mp4'
    };

    var btnSwitch = $('btnVideoSwitchSource');
    var btnExt = $('btnVideoExternalLink');
    if (btnSwitch) {
      btnSwitch.style.display = (videoActual.driveId && videoActual.youtubeId) ? 'inline-block' : 'none';
    }
    var urlExterna = videoActual.driveUrl || videoActual.video_url;
    if (btnExt && urlExterna) {
      btnExt.href = urlExterna;
      btnExt.style.display = 'inline-block';
    } else if (btnExt) {
      btnExt.style.display = 'none';
    }

    cargarFuenteVideo(videoActual.fuente);
    if ($('videoModal')) $('videoModal').classList.add('open');
  }

  function desmontarReproductorVideo() {
    var mount = $('videoPlayerMount');
    if (!mount) return;
    var vid = mount.querySelector('video');
    if (vid) {
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch (e) {}
    }
    var ifr = mount.querySelector('iframe');
    if (ifr) {
      ifr.src = 'about:blank';
    }
    mount.innerHTML = '';
  }

  function cargarFuenteVideo(fuente) {
    var mount = $('videoPlayerMount');
    if (!mount) return;
    desmontarReproductorVideo();

    var hintEl = $('videoModalLoadingHint');
    if (hintEl) hintEl.style.display = 'block';
    var ocultarHint = function() {
      if (hintEl) hintEl.style.display = 'none';
    };

    if (fuente === 'mp4' && videoActual.video_url) {
      var vidMp4 = document.createElement('video');
      vidMp4.id = 'videoNativePlayer';
      vidMp4.preload = 'none';
      vidMp4.autoplay = true;
      vidMp4.loop = true;
      vidMp4.muted = true;
      vidMp4.playsInline = true;
      vidMp4.setAttribute('playsinline', '');
      vidMp4.setAttribute('disablePictureInPicture', '');
      vidMp4.onloadeddata = ocultarHint;
      vidMp4.onerror = ocultarHint;
      vidMp4.src = videoActual.video_url;
      mount.appendChild(vidMp4);
      try { vidMp4.play().catch(function() {}); } catch (e) {}
    } else if (fuente === 'drive' && videoActual.driveId) {
      var vidDrive = document.createElement('video');
      vidDrive.id = 'videoNativePlayer';
      vidDrive.preload = 'none';
      vidDrive.autoplay = true;
      vidDrive.loop = true;
      vidDrive.muted = true;
      vidDrive.playsInline = true;
      vidDrive.setAttribute('playsinline', '');
      vidDrive.setAttribute('disablePictureInPicture', '');
      vidDrive.onloadeddata = ocultarHint;
      vidDrive.src = 'https://drive.usercontent.google.com/download?id=' + videoActual.driveId + '&export=download';
      vidDrive.onerror = function() {
        if (videoActual.youtubeId) {
          cargarFuenteVideo('youtube');
        } else {
          cargarFuenteVideo('drive_iframe');
        }
      };
      mount.appendChild(vidDrive);
      try { vidDrive.play().catch(function() {}); } catch (e) {}
      if ($('btnVideoSwitchSource')) $('btnVideoSwitchSource').textContent = 'Ver en YouTube';
    } else if (fuente === 'drive_iframe' && videoActual.driveId) {
      var ifrDr = document.createElement('iframe');
      ifrDr.id = 'videoIframe';
      ifrDr.allow = 'autoplay; encrypted-media';
      ifrDr.allowFullscreen = true;
      ifrDr.onload = ocultarHint;
      ifrDr.src = 'https://drive.google.com/file/d/' + videoActual.driveId + '/preview';
      mount.appendChild(ifrDr);
    } else if (fuente === 'vimeo' && videoActual.vimeoId) {
      var ifrVim = document.createElement('iframe');
      ifrVim.id = 'videoIframe';
      ifrVim.allow = 'autoplay; fullscreen; picture-in-picture';
      ifrVim.allowFullscreen = true;
      ifrVim.onload = ocultarHint;
      ifrVim.src = 'https://player.vimeo.com/video/' + videoActual.vimeoId + '?autoplay=1&loop=1&muted=1&dnt=1&title=0&byline=0&portrait=0';
      mount.appendChild(ifrVim);
    } else if (fuente === 'youtube' && videoActual.youtubeId) {
      var ifrYt = document.createElement('iframe');
      ifrYt.id = 'videoIframe';
      ifrYt.allow = 'autoplay; encrypted-media';
      ifrYt.allowFullscreen = true;
      ifrYt.onload = ocultarHint;
      ifrYt.src = 'https://www.youtube-nocookie.com/embed/' + videoActual.youtubeId + '?autoplay=1&controls=0&rel=0&playsinline=1&loop=1&playlist=' + videoActual.youtubeId;
      mount.appendChild(ifrYt);
      if ($('btnVideoSwitchSource')) $('btnVideoSwitchSource').textContent = 'Ver vídeo directo';
    } else if (videoActual.video_url) {
      var ifrExt = document.createElement('iframe');
      ifrExt.id = 'videoIframe';
      ifrExt.allow = 'autoplay; encrypted-media';
      ifrExt.allowFullscreen = true;
      ifrExt.onload = ocultarHint;
      ifrExt.src = videoActual.video_url;
      mount.appendChild(ifrExt);
    } else {
      ocultarHint();
    }

    videoActual.fuente = fuente;
  }

  function cerrarModalVideo() {
    desmontarReproductorVideo();
    if ($('videoModalLoadingHint')) $('videoModalLoadingHint').style.display = 'none';
    if ($('videoModalNotes')) {
      $('videoModalNotes').textContent = '';
      $('videoModalNotes').style.display = 'none';
    }
    if ($('videoModal')) $('videoModal').classList.remove('open');
  }

  function abrirModalHistorialEjercicio(exId, exNombre) {
    if ($('exHistoryTitle')) $('exHistoryTitle').textContent = exNombre;
    var body = $('exHistoryBody');
    var hist = Storage.obtenerDatos().historial || [];
    var normNom = DB ? DB.normalizar(exNombre) : '';
    var html = '';
    var encontrados = 0;

    for (var i = 0; i < hist.length; i++) {
      var ses = hist[i];
      var exs = ses.ejercicios || [];
      for (var e = 0; e < exs.length; e++) {
        var ex = exs[e];
        if (ex.dbId === exId || ex.id === exId || (normNom && DB && DB.normalizar(ex.nombre) === normNom)) {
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
    if ($('exHistoryModal')) $('exHistoryModal').classList.add('open');
  }

  function lanzarConfeti() {
    var canvas = $('confettiCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    canvas.width = global.innerWidth;
    canvas.height = global.innerHeight;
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
      if (frames < 95) global.requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    global.requestAnimationFrame(step);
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

  // ===========================================================================
  // REGISTRO DE EVENTOS DE CLIENTE Y PWA
  // ===========================================================================
  function registrarEventosCliente() {
    // Login cliente (solo nombre de usuario + contraseña)
    escuchar($('clientLoginForm'), 'submit', async function(e) {
      e.preventDefault();
      var usuario = ($('clientUsernameInput') && $('clientUsernameInput').value || '').trim();
      var pass = ($('clientPasswordInput') && $('clientPasswordInput').value) || '';
      var errBox = $('clientLoginErrorBox');
      var btn = $('btnClientLoginSubmit');
      if (errBox) errBox.style.display = 'none';
      if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }
      try {
        await ClientCloud().loginConUsuario(usuario, pass);
      } catch (err) {
        if (errBox) {
          errBox.style.display = 'block';
          errBox.textContent = traducirErrorLogin(err);
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Entrar a mi rutina'; }
      }
    });

    // Cerrar sesión cliente
    escuchar($('btnClientLogout'), 'click', async function() {
      if (entrenoActivo && !global.confirm('Tienes un entreno empezado. ¿Seguro que quieres salir?')) return;
      await ClientCloud().cerrarSesion();
      mostrarToast('Sesión cerrada');
    });

    // Cambiar mi contraseña (cliente)
    escuchar($('btnOpenChangePassword'), 'click', function() {
      if ($('cpCurrentInput')) $('cpCurrentInput').value = '';
      if ($('cpNewInput')) $('cpNewInput').value = '';
      if ($('cpConfirmInput')) $('cpConfirmInput').value = '';
      if ($('cpErrorBox')) $('cpErrorBox').style.display = 'none';
      if ($('changePasswordModal')) $('changePasswordModal').classList.add('open');
    });
    escuchar($('closeChangePassBtn'), 'click', function() { $('changePasswordModal').classList.remove('open'); });
    escuchar($('btnCancelChangePass'), 'click', function() { $('changePasswordModal').classList.remove('open'); });
    escuchar($('btnSubmitChangePass'), 'click', async function() {
      var actual = ($('cpCurrentInput') && $('cpCurrentInput').value) || '';
      var nueva = ($('cpNewInput') && $('cpNewInput').value) || '';
      var confirmar = ($('cpConfirmInput') && $('cpConfirmInput').value) || '';
      var errBox = $('cpErrorBox');
      var btn = $('btnSubmitChangePass');
      if (errBox) errBox.style.display = 'none';

      if (nueva.length < 6) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = 'La nueva contraseña debe tener al menos 6 caracteres.'; }
        return;
      }
      if (nueva !== confirmar) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = 'Las contraseñas nuevas no coinciden.'; }
        return;
      }

      if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
      try {
        await ClientCloud().cambiarMiContrasena(actual, nueva);
        $('changePasswordModal').classList.remove('open');
        mostrarToast('Contraseña actualizada correctamente');
      } catch (err) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = traducirErrorLogin(err); }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar contraseña'; }
      }
    });

    // Navegación inferior
    document.querySelectorAll('#clientMainApp .nav-btn').forEach(function(btn) {
      btn.addEventListener('click', function() { cambiarPestana(btn.dataset.tab); });
    });

    // Cabecera
    escuchar($('soundToggleBtn'), 'click', function() {
      var d = Storage.obtenerDatos();
      d.ajustes.sonidoActivado = !d.ajustes.sonidoActivado;
      Storage.guardarDatos(d);
      refrescarTodaLaAppCliente();
      mostrarToast(d.ajustes.sonidoActivado ? 'Sonido activado' : 'Sonido silenciado');
    });
    escuchar($('plateCalcQuickBtn'), 'click', function() { abrirCalculadoraDiscosRapida(60); });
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

    // Entrenamiento activo
    escuchar($('btnCancelActiveWorkout'), 'click', function() {
      if (global.confirm('¿Salir de este entrenamiento sin guardar?')) cerrarVistaEntrenoActivo();
    });
    escuchar($('btnFinishActiveWorkout'), 'click', finalizarEntrenamiento);

    // Cronómetro descanso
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
    document.querySelectorAll('.numpad-key').forEach(function(b) {
      b.addEventListener('click', function() { presionarTeclaKeypad(b.dataset.key); });
    });
    document.querySelectorAll('#keypadWeightSteppers .keypad-step-btn').forEach(function(b) {
      b.addEventListener('click', function() { aplicarDeltaPesoKeypad(parseFloat(b.dataset.delta)); });
    });
    document.querySelectorAll('#keypadRepsSteppers .keypad-step-btn').forEach(function(b) {
      b.addEventListener('click', function() { aplicarRepsKeypad(null, parseInt(b.dataset.repDelta, 10)); });
    });
    document.querySelectorAll('#keypadRepsSteppers .keypad-preset-rep').forEach(function(b) {
      b.addEventListener('click', function() { aplicarRepsKeypad(parseInt(b.dataset.repSet, 10), 0); });
    });

    // Progreso
    escuchar($('progressExerciseSelect'), 'change', function() {
      if (Charts) Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', $('progressExerciseSelect').value, Storage.obtenerDatos().historial || []);
    });
    escuchar($('btnAddBodyWeight'), 'click', function() {
      var raw = String(($('bodyWeightInput') && $('bodyWeightInput').value) || '').replace(',', '.').trim();
      var v = parseFloat(raw);
      if (isNaN(v) || v < 25 || v > 300) return mostrarToast('Introduce un peso válido (ej. 78.5)');
      var vLimpio = Math.round(v * 10) / 10;
      var d = Storage.obtenerDatos();
      if (!Array.isArray(d.pesosCorporales)) d.pesosCorporales = [];
      d.pesosCorporales = d.pesosCorporales.filter(function(p) {
        var pv = p ? parseFloat(p.peso !== undefined ? p.peso : p.pesoKg) : NaN;
        return !isNaN(pv) && pv > 0;
      });
      d.pesosCorporales.push({ fecha: new Date().toISOString().split('T')[0], peso: vLimpio, pesoKg: vLimpio });
      Storage.guardarDatos(d);
      $('bodyWeightInput').value = '';
      renderizarPestanaProgreso();
      mostrarToast('Peso apuntado: ' + vLimpio + ' kg');
    });

    // Catálogo Vídeos (solo lectura)
    escuchar($('catalogSearchInput'), 'input', renderizarCatalogoVideos);
    escuchar($('catalogGroupSelect'), 'change', renderizarCatalogoVideos);

    // Calculadoras
    ['calcTargetWeight', 'calcBarWeight', 'onermWeightInput', 'onermRepsInput', 'topSetInput'].forEach(function(id) {
      escuchar($(id), 'input', actualizarCalculadoras);
      escuchar($(id), 'change', actualizarCalculadoras);
    });

    // Modales Fin de Entreno, Discos, Vídeo, Tipo Serie, Guía Instalación
    escuchar($('closeWorkoutCompleteBtn'), 'click', function() { $('workoutCompleteModal').classList.remove('open'); });
    escuchar($('btnCloseWorkoutComplete'), 'click', function() { $('workoutCompleteModal').classList.remove('open'); });
    escuchar($('btnCopyWorkoutSummary'), 'click', function() {
      var sesWc = (Storage.obtenerDatos().historial || []).filter(function(x) { return x.id === sesionRecienGuardadaId; })[0];
      if (!sesWc) return;
      navigator.clipboard.writeText(construirResumenWhatsAppSesion(sesWc)).then(function() { mostrarToast('Resumen copiado'); }).catch(function() {});
    });
    document.querySelectorAll('#wcEffortPills .effort-pill-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var dWc = Storage.obtenerDatos();
        var ses = (dWc.historial || []).filter(function(x) { return x.id === sesionRecienGuardadaId; })[0];
        if (!ses) return;
        ses.esfuerzo = btn.dataset.effort;
        Storage.guardarDatos(dWc);
        if (ClientCloud() && ClientCloud().actualizarEsfuerzoLog) {
          ClientCloud().actualizarEsfuerzoLog(ses.id, ses.esfuerzo);
        }
        actualizarVistaModalEntrenoTerminado();
        renderizarPestanaProgreso();
      });
    });

    escuchar($('btnOpenInstallGuide'), 'click', function() { $('installGuideModal').classList.add('open'); });
    escuchar($('btnOpenInstallGuideLogin'), 'click', function() { $('installGuideModal').classList.add('open'); });
    escuchar($('closeInstallGuideBtn'), 'click', function() { $('installGuideModal').classList.remove('open'); });
    escuchar($('btnCloseInstallGuideFooter'), 'click', function() { $('installGuideModal').classList.remove('open'); });

    escuchar($('closeVideoModalBtn'), 'click', cerrarModalVideo);
    escuchar($('videoModal'), 'click', function(e) {
      if (e.target === $('videoModal')) cerrarModalVideo();
    });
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
    document.querySelectorAll('.btn-set-type-opt').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (entrenoActivo && setParaCambiarTipo.exIdx !== null) {
          var sr = entrenoActivo.ejercicios[setParaCambiarTipo.exIdx].series[setParaCambiarTipo.sIdx];
          if (sr) {
            sr.tipo = btn.dataset.type;
            sr.insignia = btn.dataset.badge;
            dibujarEjerciciosActivos();
          }
        }
        $('setTypePickerModal').classList.remove('open');
      });
    });

    // Ajustes gimnasio
    escuchar($('settingGymKeypad'), 'change', function(e) {
      var d = Storage.obtenerDatos(); d.ajustes.tecladoTactilGym = e.target.checked; Storage.guardarDatos(d);
      if (entrenoActivo) dibujarEjerciciosActivos();
    });
    escuchar($('settingSound'), 'change', function(e) {
      var d = Storage.obtenerDatos(); d.ajustes.sonidoActivado = e.target.checked; Storage.guardarDatos(d);
      if ($('soundToggleBtn')) $('soundToggleBtn').classList.toggle('active', d.ajustes.sonidoActivado);
    });
    escuchar($('settingVibrate'), 'change', function(e) {
      var d = Storage.obtenerDatos(); d.ajustes.vibracionActivada = e.target.checked; Storage.guardarDatos(d);
    });
    escuchar($('settingDefaultRest'), 'change', function(e) {
      var d = Storage.obtenerDatos(); d.ajustes.descansoDefectoSegs = Math.max(15, parseInt(e.target.value, 10) || 90); Storage.guardarDatos(d);
    });

    // Backup personal cliente
    escuchar($('btnExportActiveProfile'), 'click', function() {
      var paq = Storage.exportarMisDatos();
      var nom = (clienteActualId || 'cliente').replace(/[^a-z0-9]/gi, '_');
      descargarArchivoJSON(paq, 'cgm_performance_datos_' + nom + '.json');
    });
    escuchar($('btnImportProfileFile'), 'click', function() { $('importProfileFileInput').click(); });
    escuchar($('importProfileFileInput'), 'change', function(e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function(ev) {
        try {
          Storage.importarMisDatos(JSON.parse(ev.target.result));
          refrescarTodaLaAppCliente();
          mostrarToast('Tus datos personales se han recuperado');
        } catch (err) {
          global.alert('Archivo no válido: ' + err.message);
        }
      };
      rd.readAsText(f);
      e.target.value = '';
    });

    // Service Worker & PWA install banner
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js?v=20').then(function(reg) {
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
    escuchar($('btnReloadNewVersion'), 'click', function() { global.location.reload(); });

    var esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    var esStandalone = (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) || global.navigator.standalone;
    if (esIOS && !esStandalone && $('pwaBanner')) {
      if ($('pwaBannerTitle')) $('pwaBannerTitle').textContent = 'Pon CGM Performance en tu iPhone';
      if ($('pwaBannerSub')) $('pwaBannerSub').textContent = 'Toca aquí para ver los 3 pasos rápidos';
      if ($('pwaInstallBtn')) $('pwaInstallBtn').textContent = 'Ver cómo';
      $('pwaBanner').classList.add('show');
    }
    global.addEventListener('beforeinstallprompt', function(e) {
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

    global.addEventListener('online', function() {
      if (ClientCloud() && ClientCloud().reintentarPendientes) {
        ClientCloud().reintentarPendientes();
      }
    });

    // Sincronizar cronómetros inmediatamente al volver tras bloquear pantalla del móvil
    document.addEventListener('visibilitychange', function() {
      if (document.visibilityState !== 'visible') return;
      if (entrenoActivo && $('activeWorkoutTimer')) {
        var segs = Math.floor((Date.now() - entrenoActivo.inicio) / 1000);
        var m = Math.floor(segs / 60);
        var s = segs % 60;
        $('activeWorkoutTimer').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
      }
      if (cronoDescanso.activo && cronoDescanso.finMs) {
        var rem = Math.ceil((cronoDescanso.finMs - Date.now()) / 1000);
        if (rem <= 0) {
          detenerCronometroDescanso();
          if ($('restTimerSeconds')) $('restTimerSeconds').textContent = '00:00';
          AudioGym.finDescanso();
          vibrar([200, 100, 200]);
          setTimeout(function() {
            if ($('restTimerBar') && !cronoDescanso.activo) $('restTimerBar').classList.remove('visible');
          }, 2500);
        } else {
          cronoDescanso.restante = rem;
          actualizarPantallaDescanso();
        }
      }
    });
  }

  async function iniciarAppCliente() {
    registrarEventosCliente();
    actualizarCalculadoras();

    var c = await esperarModuloCliente();
    if (!c) {
      if ($('clientLoginErrorBox')) {
        $('clientLoginErrorBox').style.display = 'block';
        $('clientLoginErrorBox').textContent = 'No se pudo conectar con el servicio de acceso. Recarga la página.';
      }
      return;
    }

    c.alCambiarEstado(actualizarVistaPorEstadoAuth);
    c.alCambiarRutina(function(rutinaActualizada) {
      mostrarToast('¡Tu entrenador ha actualizado tu rutina!');
      if (!entrenoActivo) {
        renderizarLobbyRutinaAsignada(c.obtenerEstado());
        renderizarMiCuenta(c.obtenerEstado());
      }
    });
    actualizarVistaPorEstadoAuth(c.obtenerEstado());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarAppCliente);
  } else {
    iniciarAppCliente();
  }
})(window);
