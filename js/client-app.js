// =============================================================================
// CGM PERFORMANCE · APLICACIÓN EXCLUSIVA DE CLIENTE (MOBILE-FIRST · RBAC)
// Sin lógica, rutas, botones ni herramientas de administración.
// =============================================================================

(function(global) {
  'use strict';

  var Storage = global.CGM_CLIENT_STORAGE;
  var DB = global.ENTRENO_DB;
  var Charts = global.ENTRENO_CHARTS;
  var Utils = global.CGM_UTILS || {};

  var entrenoActivo = null;
  var cronoSesionInterval = null;
  var cronoDescanso = { activo: false, duracion: 90, restante: 90, intervaloId: null };
  var keypadActivo = { exIdx: null, sIdx: null, campo: 'peso', buffer: '' };
  var setParaCambiarTipo = { exIdx: null, sIdx: null };
  var sesionRecienGuardadaId = null;
  var trofeoRecienDesbloqueado = null;
  var trofeoInspeccionActual = null;
  var trofeoCelebrandoActual = null;
  var vitrinaTrofeosCache = [];
  var saludoTrofeoMostrado = false;
  var trofeoAutoCierreTimer = null;
  var trofeoCountdownInterval = null;
  var ejerciciosColapsados = {};
  var cronoLibre = { modo: 'countdown', objetivoSegs: 45, segundos: 45, corriendo: false, timerId: null };
  var bloqueoPantalla = null;
  var peticionPWA = null;
  var videoActual = { video_type: 'none', video_url: '', driveId: '', vimeoId: '' };
  var clienteActualId = null;
  var rangoGraficaDias = 0;
  var sesionParaEliminarId = null;
  var videoHudTimer = null;
  var serieRecienHechaClave = null;

  function ClientCloud() {
    return global.CGM_FIREBASE_CLIENT || null;
  }

  var $ = Utils.$ || function(id) { return document.getElementById(id); };
  var escuchar = Utils.escuchar || function(el, ev, fn) { if (el) el.addEventListener(ev, fn); };
  var mostrarToast = Utils.mostrarToast || function() {};
  var escaparHTML = Utils.escaparHTML || function(str) { return String(str || ''); };
  var formatearFechaCorta = Utils.formatearFechaCorta || function(iso) { return String(iso || ''); };

  var SVG = {
    share: '<svg class="svg-icon svg-icon-sm" style="color:#4ade80;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    trash: '<svg class="svg-icon svg-icon-sm" style="color:#fb7185;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    play: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#dfb85b" fill-opacity="0.22" stroke="#f6dc92" stroke-width="1.8"/><polygon points="10 8 16 12 10 16 10 8" fill="#f6dc92"/></svg>',
    history: '<svg class="svg-icon svg-icon-sm" style="color:#38bdf8;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>'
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
    if (msg.indexOf('auth/timeout') !== -1) {
      return 'La conexión está tardando demasiado. Comprueba tu cobertura e inténtalo de nuevo.';
    }
    if (msg.indexOf('auth/network-request-failed') !== -1) {
      return 'No se detecta conexión a internet. Revisa tus datos o Wi-Fi y reintenta.';
    }
    return msg || 'No se pudo completar la operación.';
  }

  function construirUrlOlvidoPass() {
    var userVal = ($('clientUsernameInput') && $('clientUsernameInput').value || '').trim();
    var tel = '';
    try { tel = global.localStorage.getItem('cgm_last_trainer_wa') || ''; } catch (e) {}
    var texto = 'Hola Carlos, he olvidado mi contraseña en CGM Performance y necesito restablecerla.' +
      (userVal ? (' Mi usuario es: ' + userVal) : '');
    return tel
      ? ('https://wa.me/' + encodeURIComponent(tel) + '?text=' + encodeURIComponent(texto))
      : ('https://wa.me/?text=' + encodeURIComponent(texto));
  }

  function renderizarNotaExpandible(el, prefijo, cuerpoTexto) {
    if (!el) return;
    var limpio = String(cuerpoTexto || '').trim();
    if (!limpio) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'block';
    var completo = (prefijo ? (prefijo + ': ') : '') + limpio;
    if (completo.length <= 130) {
      el.textContent = completo;
      return;
    }
    var cortado = completo.slice(0, 126).trim() + '…';
    var expandida = false;
    function pintar() {
      el.innerHTML = '<span class="note-body-txt">' + escaparHTML(expandida ? completo : cortado) + '</span> ' +
        '<button type="button" class="note-expand-toggle">' + (expandida ? 'Ver menos' : 'Ver más') + '</button>';
      var tog = el.querySelector('.note-expand-toggle');
      if (tog) {
        tog.addEventListener('click', function(ev) {
          ev.stopPropagation();
          expandida = !expandida;
          pintar();
        });
      }
    }
    pintar();
  }

  function sincronizarUiWakeLock(activo) {
    var on = !!activo;
    if ($('wakeLockBtn')) {
      $('wakeLockBtn').classList.toggle('active', on);
      $('wakeLockBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if ($('settingWakeLock')) $('settingWakeLock').checked = on;
    if ($('settingWakeLockDesc') && !('wakeLock' in navigator)) {
      $('settingWakeLockDesc').textContent = 'Tu navegador actual no soporta mantener la pantalla encendida';
    }
  }

  async function establecerWakeLock(activar, silencioso) {
    var datos = Storage.obtenerDatos();
    datos.ajustes.pantallaSiempreEncendida = !!activar;
    Storage.guardarDatos(datos);
    if (!activar) {
      if (bloqueoPantalla) {
        try { await bloqueoPantalla.release(); } catch (e) {}
        bloqueoPantalla = null;
      }
      sincronizarUiWakeLock(false);
      if (!silencioso) mostrarToast('Pantalla siempre encendida desactivada');
      return false;
    }
    if (!('wakeLock' in navigator)) {
      sincronizarUiWakeLock(false);
      if (!silencioso) mostrarToast('Tu navegador no soporta bloqueo de pantalla');
      return false;
    }
    try {
      if (!bloqueoPantalla) {
        bloqueoPantalla = await navigator.wakeLock.request('screen');
        bloqueoPantalla.addEventListener('release', function() {
          bloqueoPantalla = null;
          if (!Storage.obtenerDatos().ajustes.pantallaSiempreEncendida) sincronizarUiWakeLock(false);
        });
      }
      sincronizarUiWakeLock(true);
      if (!silencioso) mostrarToast('Pantalla siempre encendida activada');
      return true;
    } catch (e) {
      sincronizarUiWakeLock(false);
      if (!silencioso) mostrarToast('No se pudo activar la pantalla encendida');
      return false;
    }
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
    },
    destelloTrofeo: function() {
      var self = this;
      self.sonar(1046.5, 'triangle', 0.08);
      setTimeout(function() { self.sonar(1318.51, 'sine', 0.14); }, 85);
    },
    fanfarriaTrofeo: function() {
      var self = this;
      self.sonar(523.25, 'triangle', 0.12);
      setTimeout(function() { self.sonar(659.25, 'triangle', 0.12); }, 110);
      setTimeout(function() { self.sonar(783.99, 'triangle', 0.14); }, 220);
      setTimeout(function() { self.sonar(1046.5, 'sine', 0.42); }, 340);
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

  function quitarSplashRestauracion() {
    document.documentElement.classList.remove('cgm-restoring-session');
    if ($('clientSessionSplash')) $('clientSessionSplash').style.display = 'none';
  }

  function actualizarVistaPorEstadoAuth(estado) {
    var loginView = $('clientLoginView');
    var mainApp = $('clientMainApp');
    var errBox = $('clientLoginErrorBox');

    if (!estado || estado.cargando) return;
    quitarSplashRestauracion();

    if (estado.autenticado && estado.clientId) {
      var cambioDeCuenta = clienteActualId !== estado.clientId;
      clienteActualId = estado.clientId;

      if (loginView) loginView.style.display = 'none';
      if (mainApp) mainApp.style.display = 'block';

      if (cambioDeCuenta) {
        entrenoActivo = null;
        saludoTrofeoMostrado = saludoTrofeoYaMostradoEnSesion(estado.clientId);
        cerrarCelebracionTrofeo();
        if (cronoSesionInterval) { clearInterval(cronoSesionInterval); cronoSesionInterval = null; }
        var borrador = Storage.obtenerEntrenoEnCurso();
        if (borrador && Array.isArray(borrador.ejercicios)) {
          entrenoActivo = borrador;
          enriquecerEntrenoActivoConHistorial(entrenoActivo);
        }
      }

      if (ClientCloud() && ClientCloud().reintentarPendientes) {
        ClientCloud().reintentarPendientes();
      }
      refrescarTodaLaAppCliente(estado);
      return;
    }

    // Sesión cerrada o bloqueada
    var prevClienteId = clienteActualId;
    clienteActualId = null;
    entrenoActivo = null;
    limpiarSaludoTrofeoEnSesion(prevClienteId);
    cerrarCelebracionTrofeo();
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
  function obtenerTemaActual() {
    try {
      return localStorage.getItem('cgm_theme_mode') === 'light' ? 'light' : 'dark';
    } catch (e) {
      return 'dark';
    }
  }

  function actualizarIconoTema(tema) {
    var btn = $('themeToggleBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', tema === 'light' ? 'true' : 'false');
      btn.title = tema === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
      btn.innerHTML = tema === 'light'
        ? '<svg class="svg-icon" style="color:#4f46e5;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" fill="#4f46e5" fill-opacity="0.18"/></svg>'
        : '<svg class="svg-icon" style="color:#f59e0b;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" fill="#f59e0b" fill-opacity="0.22"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
    }
    if ($('settingLightTheme')) $('settingLightTheme').checked = (tema === 'light');
  }

  function aplicarTemaVisual(tema) {
    var t = tema === 'light' ? 'light' : 'dark';
    if (t === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try { localStorage.setItem('cgm_theme_mode', t); } catch (e) {}
    actualizarIconoTema(t);
  }

  function cambiarPestana(tabId) {
    var vistas = document.querySelectorAll('#clientMainApp .tab-view');
    for (var i = 0; i < vistas.length; i++) vistas[i].classList.remove('active');
    var btns = document.querySelectorAll('#clientMainApp .nav-btn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].classList.toggle('active', btns[j].dataset.tab === tabId);
    }
    var target = $(tabId);
    if (target) target.classList.add('active');
    vibrar([15]);

    if (tabId === 'tab-progress') renderizarPestanaProgreso();
    if (tabId === 'tab-diet') {
      renderizarPestanaDieta();
      var dietaAct = obtenerDietaClienteActual();
      if (dietaAct && dietaAct.leidoPorUsuario === false && ClientCloud() && ClientCloud().marcarDietaLeida) {
        if ($('dietNavUnreadDot')) $('dietNavUnreadDot').style.display = 'none';
        ClientCloud().marcarDietaLeida().catch(function() {});
      }
    }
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

    if (datos.whatsappEntrenador) {
      try { global.localStorage.setItem('cgm_last_trainer_wa', String(datos.whatsappEntrenador)); } catch (e) {}
    }

    if ($('settingGymKeypad')) $('settingGymKeypad').checked = datos.ajustes.tecladoTactilGym !== false;
    if ($('settingSound')) $('settingSound').checked = datos.ajustes.sonidoActivado !== false;
    if ($('settingVibrate')) $('settingVibrate').checked = datos.ajustes.vibracionActivada !== false;
    if ($('settingWakeLock')) $('settingWakeLock').checked = !!datos.ajustes.pantallaSiempreEncendida;
    if ($('settingDefaultRest')) $('settingDefaultRest').value = datos.ajustes.descansoDefectoSegs || 90;
    if ($('soundToggleBtn')) $('soundToggleBtn').classList.toggle('active', datos.ajustes.sonidoActivado !== false);
    sincronizarUiWakeLock(!!bloqueoPantalla || !!datos.ajustes.pantallaSiempreEncendida);
    if (datos.ajustes.pantallaSiempreEncendida && !bloqueoPantalla && 'wakeLock' in navigator) {
      establecerWakeLock(true, true);
    }
    actualizarIconoTema(obtenerTemaActual());

    if (entrenoActivo) {
      enriquecerEntrenoActivoConHistorial(entrenoActivo);
      abrirVistaEntrenoActivo();
    } else {
      if ($('workoutLobbyView')) $('workoutLobbyView').style.display = 'block';
      if ($('activeWorkoutView')) $('activeWorkoutView').style.display = 'none';
      renderizarLobbyRutinaAsignada(est);
    }

    renderizarPestanaDieta(est);
    renderizarPestanaProgreso(est);
    renderizarCatalogoVideos();
    renderizarUtilidadesCliente();
    renderizarMiCuenta(est);
  }

  // ===========================================================================
  // PESTAÑA DIETA (NUTRICIÓN, SUPLEMENTACIÓN, HIDRATACIÓN Y LISTA DE COMPRA)
  // ===========================================================================
  var dietaBannerCerrado = false;
  var shopOpcionesSeleccion = {};

  function DietasUtil() {
    return global.CGM_DIETAS || null;
  }

  function obtenerDietaClienteActual(estadoAuth) {
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    if (est && est.dietaActual) return est.dietaActual;
    var util = DietasUtil();
    if (util && clienteActualId) return util.leerCacheDieta(clienteActualId);
    return null;
  }

  function actualizarIndicadorDietaNoLeida(dieta) {
    var noLeida = !!(dieta && dieta.leidoPorUsuario === false);
    var dot = $('dietNavUnreadDot');
    var banner = $('dietUpdateBanner');
    var sub = $('dietUpdateBannerSub');
    if (dot) dot.style.display = noLeida ? 'block' : 'none';
    if (banner) {
      banner.style.display = (noLeida && !dietaBannerCerrado) ? 'flex' : 'none';
    }
    if (sub && noLeida) {
      sub.textContent = dieta.resumenCambios
        ? dieta.resumenCambios
        : 'Revisa los cambios que ha publicado tu entrenador.';
    }
  }

  function renderizarAguaHoy(dieta) {
    var util = DietasUtil();
    if (!util) return;
    var estDia = util.leerEstadoDiario(clienteActualId || 'local');
    var metaLitros = (dieta && parseFloat(dieta.metaAguaLitros)) || 3;
    var metaMl = Math.max(500, Math.round(metaLitros * 1000));
    var actualMl = Math.max(0, parseInt(estDia.aguaMl, 10) || 0);
    var pct = Math.min(100, Math.round((actualMl / metaMl) * 100));
    if ($('dietWaterFill')) $('dietWaterFill').style.width = pct + '%';
    if ($('dietWaterText')) {
      $('dietWaterText').textContent = (actualMl / 1000).toFixed(2).replace(/\.?0+$/, '') + ' / ' + metaLitros + ' L (' + pct + '%)';
    }
  }

  function renderizarPestanaDieta(estadoAuth) {
    var util = DietasUtil();
    var dieta = obtenerDietaClienteActual(estadoAuth);
    var emptyCard = $('dietEmptyCard');
    var activeWrap = $('dietActiveContent');

    actualizarIndicadorDietaNoLeida(dieta);

    if (!dieta || (!util)) {
      if (emptyCard) emptyCard.style.display = 'block';
      if (activeWrap) activeWrap.style.display = 'none';
      return;
    }

    if (emptyCard) emptyCard.style.display = 'none';
    if (activeWrap) activeWrap.style.display = 'block';

    var estDia = util.leerEstadoDiario(clienteActualId || 'local');

    if ($('dietTitleDisplay')) $('dietTitleDisplay').textContent = dieta.titulo || 'Plan Nutricional CGM';
    if ($('dietMetaDisplay')) {
      var fTxt = dieta.updatedAt ? formatearFechaCorta(dieta.updatedAt) : '';
      $('dietMetaDisplay').textContent = 'Versión ' + (dieta.version || 1) + (fTxt ? (' · Actualizada ' + fTxt) : '');
    }

    var restEl = $('dietRestrictionsChips');
    if (restEl) {
      var rest = Array.isArray(dieta.restricciones) ? dieta.restricciones : [];
      if (rest.length > 0) {
        restEl.style.display = 'flex';
        restEl.innerHTML = rest.map(function(r) {
          return '<span class="diet-restriction-chip">' + escaparHTML(r) + '</span>';
        }).join('');
      } else {
        restEl.style.display = 'none';
      }
    }

    var visor = util.resolverPdfVisor(dieta.pdfUrl);
    if ($('btnDietOpenPdf')) {
      $('btnDietOpenPdf').style.display = visor.tienePdf ? 'inline-flex' : 'none';
    }

    renderizarAguaHoy(dieta);

    // Suplementación diaria (desplegable cerrado por defecto con contador total)
    var supCard = $('dietSupplementsCard');
    var supList = $('dietSupplementsList');
    var supTotalEl = $('dietSupTotalCount');
    var sups = Array.isArray(dieta.suplementacion) ? dieta.suplementacion : [];
    if (supCard && supList) {
      if (sups.length === 0) {
        supCard.style.display = 'none';
      } else {
        supCard.style.display = 'block';
        var totalSupHechos = 0;
        var totalSupItems = 0;
        supList.innerHTML = sups.map(function(blk, bIdx) {
          var items = Array.isArray(blk.items) ? blk.items : [];
          var hechos = 0;
          var rowsHtml = items.map(function(it, iIdx) {
            var key = bIdx + '_' + iIdx;
            var checked = !!estDia.suplementos[key];
            if (checked) { hechos++; totalSupHechos++; }
            totalSupItems++;
            return '<label class="diet-check-row' + (checked ? ' is-done' : '') + '">' +
              '<input type="checkbox" class="diet-sup-check" data-sup-key="' + key + '"' + (checked ? ' checked' : '') + '>' +
              '<span>' + escaparHTML(it) + '</span>' +
            '</label>';
          }).join('');
          return '<details class="diet-sup-accordion" open>' +
            '<summary class="diet-sup-summary">' +
              '<strong>' + escaparHTML(blk.momento || 'Suplementación') + '</strong>' +
              '<span class="diet-sup-count">' + hechos + '/' + items.length + '</span>' +
            '</summary>' +
            '<div class="diet-sup-body">' + rowsHtml + '</div>' +
          '</details>';
        }).join('');
        if (supTotalEl) supTotalEl.textContent = totalSupHechos + '/' + totalSupItems;
      }
    }

    // Comidas con selector de opciones
    var mealsCard = $('dietMealsCard');
    var mealsList = $('dietMealsList');
    var comidas = Array.isArray(dieta.comidas) ? dieta.comidas : [];
    if (mealsCard && mealsList) {
      if (comidas.length === 0) {
        mealsCard.style.display = 'none';
      } else {
        mealsCard.style.display = 'block';
        mealsList.innerHTML = comidas.map(function(cm, mIdx) {
          var ops = Array.isArray(cm.opciones) && cm.opciones.length > 0 ? cm.opciones : [{ titulo: 'Opción 1', items: [] }];
          var selIdx = parseInt(estDia.opciones[mIdx], 10);
          if (isNaN(selIdx) || selIdx < 0 || selIdx >= ops.length) selIdx = 0;
          var opActiva = ops[selIdx];

          var pillsHtml = ops.length > 1
            ? ('<div class="diet-option-pills" role="tablist">' + ops.map(function(op, oIdx) {
                return '<button type="button" class="diet-opt-pill' + (oIdx === selIdx ? ' active' : '') + '" data-meal-idx="' + mIdx + '" data-opt-idx="' + oIdx + '">' + escaparHTML(op.titulo || ('Opción ' + (oIdx + 1))) + '</button>';
              }).join('') + '</div>')
            : '';

          var itemsHtml = (Array.isArray(opActiva.items) && opActiva.items.length > 0)
            ? ('<ul class="diet-meal-items">' + opActiva.items.map(function(it) {
                return '<li>' + escaparHTML(it) + '</li>';
              }).join('') + '</ul>')
            : '<p class="helper-text" style="margin:6px 0 0;">Sin ingredientes detallados en esta opción.</p>';

          return '<article class="diet-meal-card">' +
            '<div class="diet-meal-head">' +
              '<strong class="diet-meal-title">' + escaparHTML(cm.nombre || ('Comida ' + (mIdx + 1))) + '</strong>' +
            '</div>' +
            pillsHtml +
            itemsHtml +
          '</article>';
        }).join('');
      }
    }

    // Notas del entrenador
    var notesCard = $('dietNotesCard');
    var notesList = $('dietNotesList');
    var notas = Array.isArray(dieta.notas) ? dieta.notas : [];
    if (notesCard && notesList) {
      if (notas.length === 0) {
        notesCard.style.display = 'none';
      } else {
        notesCard.style.display = 'block';
        notesList.innerHTML = notas.map(function(n) {
          return '<li>' + escaparHTML(n) + '</li>';
        }).join('');
      }
    }
  }

  var dietaPrintBlobUrl = null;

  function limpiarBlobPrintDieta() {
    if (dietaPrintBlobUrl) {
      try { URL.revokeObjectURL(dietaPrintBlobUrl); } catch (e) {}
      dietaPrintBlobUrl = null;
    }
  }

  function abrirModalPdfDieta() {
    var util = DietasUtil();
    var dieta = obtenerDietaClienteActual();
    if (!util || !dieta) return;
    var visor = util.resolverPdfVisor(dieta.pdfUrl);
    if (!visor.tienePdf) return mostrarToast('No hay un PDF adjunto en esta dieta.');
    limpiarBlobPrintDieta();
    if ($('dietPdfModalTitle')) $('dietPdfModalTitle').textContent = dieta.titulo || 'PDF de tu dieta';
    var iframe = $('dietPdfIframe');
    if (iframe) {
      iframe.removeAttribute('srcdoc');
      iframe.src = visor.embedUrl;
    }
    if ($('btnDietPdfPrintNow')) $('btnDietPdfPrintNow').style.display = 'none';
    if ($('btnDietPdfOpenExt')) {
      $('btnDietPdfOpenExt').style.display = 'inline-flex';
      $('btnDietPdfOpenExt').href = visor.openUrl;
    }
    if ($('btnDietPdfDownload')) {
      $('btnDietPdfDownload').style.display = 'inline-flex';
      $('btnDietPdfDownload').href = visor.downloadUrl;
    }
    if ($('dietPdfModal')) $('dietPdfModal').classList.add('open');
  }

  function abrirVistaImprimibleDieta() {
    var util = DietasUtil();
    var dieta = obtenerDietaClienteActual();
    if (!util || !dieta || !util.generarHtmlImprimibleDieta) return;
    var datos = Storage.obtenerDatos();
    var perfil = (ClientCloud() && ClientCloud().obtenerEstado().perfil) || (datos && datos.perfil) || {};
    var nombreCl = perfil.displayName || perfil.username || '';
    var htmlDoc = util.generarHtmlImprimibleDieta(dieta, nombreCl);

    limpiarBlobPrintDieta();
    var blobUrl = '';
    try {
      var blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
      dietaPrintBlobUrl = URL.createObjectURL(blob);
      blobUrl = dietaPrintBlobUrl;
    } catch (e) {}

    if ($('dietPdfModalTitle')) $('dietPdfModalTitle').textContent = 'Vista PDF / Imprimir · ' + (dieta.titulo || 'Mi Dieta');
    var iframe = $('dietPdfIframe');
    if (iframe) {
      iframe.src = 'about:blank';
      iframe.srcdoc = htmlDoc;
    }
    if ($('btnDietPdfPrintNow')) $('btnDietPdfPrintNow').style.display = 'inline-flex';
    if ($('btnDietPdfDownload')) $('btnDietPdfDownload').style.display = 'none';
    if ($('btnDietPdfOpenExt')) {
      if (blobUrl) {
        $('btnDietPdfOpenExt').style.display = 'inline-flex';
        $('btnDietPdfOpenExt').href = blobUrl;
      } else {
        $('btnDietPdfOpenExt').style.display = 'none';
      }
    }
    if ($('dietPdfModal')) $('dietPdfModal').classList.add('open');
  }

  function cerrarModalPdfDieta() {
    if ($('dietPdfModal')) $('dietPdfModal').classList.remove('open');
    var iframe = $('dietPdfIframe');
    if (iframe) {
      iframe.removeAttribute('srcdoc');
      iframe.src = 'about:blank';
    }
    limpiarBlobPrintDieta();
  }

  function renderizarListaCompraModal() {
    var util = DietasUtil();
    var dieta = obtenerDietaClienteActual();
    if (!util || !dieta) return;
    var dias = parseInt($('dietShopDaysSelect') && $('dietShopDaysSelect').value, 10) || 7;
    var comidas = Array.isArray(dieta.comidas) ? dieta.comidas : [];
    var estDia = util.leerEstadoDiario(clienteActualId || 'local');

    var optsCont = $('dietShopOptionsList');
    if (optsCont) {
      optsCont.innerHTML = comidas.map(function(cm, mIdx) {
        var ops = Array.isArray(cm.opciones) && cm.opciones.length > 0 ? cm.opciones : [{ titulo: 'Opción 1', items: [] }];
        var cur = shopOpcionesSeleccion[mIdx] !== undefined ? shopOpcionesSeleccion[mIdx] : (parseInt(estDia.opciones[mIdx], 10) || 0);
        if (cur >= ops.length) cur = 0;
        shopOpcionesSeleccion[mIdx] = cur;
        var selectOpts = ops.map(function(op, oIdx) {
          return '<option value="' + oIdx + '"' + (cur === oIdx ? ' selected' : '') + '>' + escaparHTML(op.titulo || ('Opción ' + (oIdx + 1))) + '</option>';
        }).join('') + '<option value="-1"' + (cur === -1 ? ' selected' : '') + '>No incluir</option>';
        return '<div class="diet-shop-opt-row">' +
          '<span>' + escaparHTML(cm.nombre || ('Comida ' + (mIdx + 1))) + '</span>' +
          '<select class="form-select diet-shop-opt-select" data-meal-idx="' + mIdx + '">' + selectOpts + '</select>' +
        '</div>';
      }).join('');
    }

    var itemsCont = $('dietShopItemsList');
    if (itemsCont) {
      var lista = util.construirListaCompra(dieta, shopOpcionesSeleccion, dias);
      var tachados = util.leerTachadosCompra(clienteActualId || 'local');
      if (lista.length === 0) {
        itemsCont.innerHTML = '<p class="helper-text" style="margin:4px 0;">Selecciona al menos una comida con ingredientes.</p>';
      } else {
        itemsCont.innerHTML = lista.map(function(it) {
          var ch = !!tachados[it.clave];
          return '<label class="diet-check-row' + (ch ? ' is-done' : '') + '">' +
            '<input type="checkbox" class="diet-shop-check" data-shop-key="' + escaparHTML(it.clave) + '"' + (ch ? ' checked' : '') + '>' +
            '<span>' + escaparHTML(it.texto) + '</span>' +
          '</label>';
        }).join('');
      }
    }
  }

  function registrarEventosDietaCliente() {
    escuchar($('btnDismissDietBanner'), 'click', function() {
      dietaBannerCerrado = true;
      if ($('dietUpdateBanner')) $('dietUpdateBanner').style.display = 'none';
    });

    function sumarAgua(ml) {
      var util = DietasUtil();
      if (!util) return;
      var estDia = util.leerEstadoDiario(clienteActualId || 'local');
      estDia.aguaMl = Math.max(0, (parseInt(estDia.aguaMl, 10) || 0) + ml);
      util.guardarEstadoDiario(clienteActualId || 'local', estDia);
      renderizarAguaHoy(obtenerDietaClienteActual());
      vibrar([12]);
    }
    escuchar($('btnWaterAdd250'), 'click', function() { sumarAgua(250); });
    escuchar($('btnWaterAdd500'), 'click', function() { sumarAgua(500); });
    escuchar($('btnWaterReset'), 'click', function() {
      var util = DietasUtil();
      if (!util) return;
      var estDia = util.leerEstadoDiario(clienteActualId || 'local');
      estDia.aguaMl = 0;
      util.guardarEstadoDiario(clienteActualId || 'local', estDia);
      renderizarAguaHoy(obtenerDietaClienteActual());
      mostrarToast('Agua de hoy reiniciada');
    });

    var supCont = $('dietSupplementsList');
    if (supCont) {
      supCont.addEventListener('change', function(e) {
        if (!e.target.classList.contains('diet-sup-check')) return;
        var util = DietasUtil();
        if (!util) return;
        var key = e.target.dataset.supKey;
        var estDia = util.leerEstadoDiario(clienteActualId || 'local');
        estDia.suplementos[key] = e.target.checked;
        util.guardarEstadoDiario(clienteActualId || 'local', estDia);
        vibrar([12]);
        renderizarPestanaDieta();
      });
    }

    var mealsCont = $('dietMealsList');
    if (mealsCont) {
      mealsCont.addEventListener('click', function(e) {
        var pill = e.target.closest('.diet-opt-pill');
        if (!pill) return;
        var util = DietasUtil();
        if (!util) return;
        var mIdx = parseInt(pill.dataset.mealIdx, 10);
        var oIdx = parseInt(pill.dataset.optIdx, 10);
        if (isNaN(mIdx) || isNaN(oIdx)) return;
        var estDia = util.leerEstadoDiario(clienteActualId || 'local');
        estDia.opciones[mIdx] = oIdx;
        util.guardarEstadoDiario(clienteActualId || 'local', estDia);
        vibrar([10]);
        renderizarPestanaDieta();
      });
    }

    escuchar($('btnDietOpenPdf'), 'click', abrirModalPdfDieta);
    escuchar($('btnDietPrintPdf'), 'click', abrirVistaImprimibleDieta);
    escuchar($('btnDietPdfPrintNow'), 'click', function() {
      var iframe = $('dietPdfIframe');
      try {
        if (iframe && iframe.contentWindow && iframe.contentWindow.print) {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          return;
        }
      } catch (e) {}
      if (dietaPrintBlobUrl) {
        global.open(dietaPrintBlobUrl, '_blank', 'noopener');
      } else {
        mostrarToast('Pulsa "Abrir en pestaña" para imprimir o guardar en PDF.');
      }
    });
    escuchar($('closeDietPdfModalBtn'), 'click', cerrarModalPdfDieta);
    escuchar($('dietPdfModal'), 'click', function(e) {
      if (e.target === $('dietPdfModal')) cerrarModalPdfDieta();
    });

    escuchar($('btnDietOpenShopping'), 'click', function() {
      shopOpcionesSeleccion = {};
      renderizarListaCompraModal();
      if ($('dietShoppingModal')) $('dietShoppingModal').classList.add('open');
    });
    escuchar($('closeDietShoppingBtn'), 'click', function() { $('dietShoppingModal').classList.remove('open'); });
    escuchar($('btnCloseDietShoppingFooter'), 'click', function() { $('dietShoppingModal').classList.remove('open'); });
    escuchar($('dietShoppingModal'), 'click', function(e) {
      if (e.target === $('dietShoppingModal')) $('dietShoppingModal').classList.remove('open');
    });
    escuchar($('dietShopDaysSelect'), 'change', renderizarListaCompraModal);
    var shopOptsCont = $('dietShopOptionsList');
    if (shopOptsCont) {
      shopOptsCont.addEventListener('change', function(e) {
        if (!e.target.classList.contains('diet-shop-opt-select')) return;
        var mIdx = parseInt(e.target.dataset.mealIdx, 10);
        if (!isNaN(mIdx)) {
          shopOpcionesSeleccion[mIdx] = parseInt(e.target.value, 10);
          renderizarListaCompraModal();
        }
      });
    }
    var shopItemsCont = $('dietShopItemsList');
    if (shopItemsCont) {
      shopItemsCont.addEventListener('change', function(e) {
        if (!e.target.classList.contains('diet-shop-check')) return;
        var util = DietasUtil();
        if (!util) return;
        var k = e.target.dataset.shopKey;
        var tachados = util.leerTachadosCompra(clienteActualId || 'local');
        if (e.target.checked) tachados[k] = true;
        else delete tachados[k];
        util.guardarTachadosCompra(clienteActualId || 'local', tachados);
        var row = e.target.closest('.diet-check-row');
        if (row) row.classList.toggle('is-done', e.target.checked);
      });
    }
    escuchar($('btnDietShopResetChecks'), 'click', function() {
      var util = DietasUtil();
      if (util) util.guardarTachadosCompra(clienteActualId || 'local', {});
      renderizarListaCompraModal();
      mostrarToast('Lista de la compra desmarcada');
    });
  }

  function renderizarMiCuenta(estadoAuth) {
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    var datos = Storage.obtenerDatos();
    var perfil = (est && est.perfil) || datos.perfil || {};
    var activa = Storage.obtenerRutinaActiva();

    if ($('accountDisplayNameTitle')) $('accountDisplayNameTitle').textContent = perfil.displayName || 'Mi Cuenta';
    if ($('accountUsernameSub')) $('accountUsernameSub').textContent = 'Usuario: ' + (perfil.username || clienteActualId || '---');
    if ($('accountNotesInfo')) {
      if (activa && perfil.notes) {
        renderizarNotaExpandible($('accountNotesInfo'), 'Plan activo: ' + activa.titulo + ' · Nota del entrenador', perfil.notes);
      } else if (activa) {
        $('accountNotesInfo').style.display = 'block';
        $('accountNotesInfo').textContent = 'Plan activo: ' + activa.titulo;
      } else {
        $('accountNotesInfo').style.display = 'block';
        $('accountNotesInfo').textContent = 'Tu entrenamiento se guarda de forma privada en tu ficha.';
      }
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
        '<div class="client-week-pill week-emerald"><strong>' + sesSem + '</strong><small>Esta semana</small></div>' +
        '<div class="client-week-pill"><strong>' + hist.length + '</strong><small>Total entrenos</small></div>' +
        '<div class="client-week-pill week-sky"><strong>' + escaparHTML(ultTexto) + '</strong><small>Última sesión</small></div>';
    } else if (strip) {
      strip.style.display = 'none';
    }

    if (!activa || !Array.isArray(activa.dias) || activa.dias.length === 0) {
      if (heroCard) heroCard.style.display = 'none';
      if (emptyCard) emptyCard.style.display = 'block';
      if (daysSection) daysSection.style.display = 'none';
      renderizarLobbyTrofeosMotivacion(datos, est);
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
        renderizarNotaExpandible($('clientRoutineNoteBox'), 'Nota de tu entrenador', activa.notes || '');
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
        gridHtml += '  <div class="direct-day-top">';
        gridHtml += '    <span class="direct-day-badge">' + escaparHTML(dia.titulo || ('DÍA ' + (d + 1))) + (esSug ? ' · TOCA HOY' : '') + '</span>';
        gridHtml += '    <span class="ui-ico-badge ui-ico-badge-sm ' + (esSug ? 'ico-gold' : 'ico-sky') + '">' + SVG.play + '</span>';
        gridHtml += '  </div>';
        gridHtml += '  <div class="direct-day-title">' + escaparHTML(dia.nombre || ('Día ' + (d + 1))) + '</div>';
        gridHtml += '  <div class="direct-day-sub"><span>' + numExs + (numExs === 1 ? ' ejercicio' : ' ejercicios') + '</span><span class="direct-day-go">Empezar →</span></div>';
        gridHtml += '</div>';
      }
      $('daysDirectGrid').innerHTML = gridHtml;

      $('daysDirectGrid').querySelectorAll('.direct-day-card').forEach(function(card) {
        card.addEventListener('click', function() {
          iniciarEntrenamientoDesdeRutina(activa, parseInt(card.dataset.dayIdx, 10));
        });
      });
    }

    renderizarLobbyTrofeosMotivacion(datos, est);
  }

  function renderizarLobbyTrofeosMotivacion(datos, est) {
    var hub = $('lobbyTrophyMotivationCard');
    if (!hub || !Charts || !Charts.calcularTrofeosCliente) return;

    var hist = (datos && datos.historial) || [];
    var perfTrf = (est && est.perfil && Array.isArray(est.perfil.awardedTrophies))
      ? est.perfil.awardedTrophies
      : ((datos && datos.perfil && Array.isArray(datos.perfil.awardedTrophies)) ? datos.perfil.awardedTrophies : []);
    var trfCli = Charts.calcularTrofeosCliente(hist, perfTrf);
    var catalogo = trfCli.catalogo || [];
    var actual = trfCli.desbloqueados.length > 0
      ? trfCli.desbloqueados[trfCli.desbloqueados.length - 1]
      : (trfCli.premiosCoach[0] || null);
    var proxItem = null;
    for (var i = 0; i < catalogo.length; i++) {
      if (!catalogo[i].desbloqueado) { proxItem = catalogo[i]; break; }
    }

    var actualCardItem = actual || catalogo[0];
    var totalTrofeos = trfCli.todos ? trfCli.todos.length : 0;

    var msgProx = '';
    if (proxItem) {
      var faltanSes = trfCli.proximo ? Math.max(0, trfCli.proximo.reqSesiones - trfCli.totalSesiones) : 0;
      var faltanDias = trfCli.proximo ? Math.max(0, (trfCli.proximo.reqDias || trfCli.proximo.reqSesiones) - (trfCli.diasEntrenados || 0)) : 0;
      var faltanMin = Math.min(faltanSes, faltanDias);
      var faltanSem = trfCli.proximo ? Math.max(0, trfCli.proximo.reqRacha - trfCli.rachaSemanas) : 0;
      if (proxItem.progresoPct >= 75) {
        msgProx = '¡Casi lo tienes! Te faltan ' + faltanMin + (faltanMin === 1 ? ' entreno/día' : ' entrenos/días') + ' o ' + faltanSem + ' sem de racha.';
      } else if (trfCli.totalSesiones === 0) {
        msgProx = 'Completa tu primer entreno hoy y desbloquea el rango Bronce.';
      } else {
        msgProx = 'Si sigues así: ' + proxItem.progresoTexto;
      }
    } else {
      msgProx = '¡Nivel máximo conquistado! Eres un referente en CGM Performance.';
    }

    var maxItem = actual || catalogo[catalogo.length - 1];
    var html = '<div class="lobby-trophy-hub-head">';
    html += '  <div class="lobby-trophy-hub-title">';
    html += '    <span class="badge-gold">Tu Constancia</span>';
    html += '    <span>' + totalTrofeos + (totalTrofeos === 1 ? ' trofeo ganado' : ' trofeos ganados') + '</span>';
    html += '  </div>';
    html += '  <button type="button" class="btn-ghost-sm btn-lobby-go-trophies" style="color:var(--accent-light);">Ver todos →</button>';
    html += '</div>';

    html += '<div class="lobby-trophy-split">';
    if (actualCardItem) {
      html += '  <button type="button" class="lobby-trophy-pane is-current tier-' + escaparHTML(actualCardItem.tier) + '" data-lobby-trf="actual">';
      html +=      Charts.svgTrofeoPorTier(actualCardItem);
      html += '    <div class="lobby-trophy-pane-body">';
      html += '      <span class="lobby-trophy-kicker">' + (actual ? ('Tu trofeo · Rango ' + escaparHTML(actual.rangoLabel || actual.tier)) : 'Tu primer objetivo') + '</span>';
      html += '      <span class="lobby-trophy-name">' + escaparHTML(actual ? actual.nombre : actualCardItem.nombre) + '</span>';
      html += '      <span class="lobby-trophy-sub">' + (actual ? 'Toca para verlo en 3D o compartir' : escaparHTML(actualCardItem.motivo)) + '</span>';
      html += '    </div>';
      html += '  </button>';
    }

    var objetivoItem = proxItem || maxItem;
    if (objetivoItem) {
      var pct = proxItem ? (proxItem.progresoPct || 0) : 100;
      html += '  <button type="button" class="lobby-trophy-pane is-next" data-lobby-trf="proximo">';
      html +=      Charts.svgTrofeoPorTier(objetivoItem);
      html += '    <div class="lobby-trophy-pane-body">';
      html += '      <span class="lobby-trophy-kicker">' + (proxItem ? ('Próximo logro · Rango ' + escaparHTML(proxItem.rangoLabel || proxItem.tier)) : 'Rango Máximo') + '</span>';
      html += '      <span class="lobby-trophy-name">' + escaparHTML(objetivoItem.nombre) + '</span>';
      html += '      <span class="lobby-trophy-sub">' + escaparHTML(msgProx) + '</span>';
      html += '      <div class="lobby-trophy-progress-row">';
      html += '        <div class="trophy-mini-progress"><span style="width:' + pct + '%;"></span></div>';
      html += '        <span class="lobby-trophy-pct">' + pct + '%</span>';
      html += '      </div>';
      html += '    </div>';
      html += '  </button>';
    }
    html += '</div>';

    hub.innerHTML = html;
    hub.style.display = 'block';

    var btnVerTodos = hub.querySelector('.btn-lobby-go-trophies');
    if (btnVerTodos) {
      btnVerTodos.addEventListener('click', function() {
        vibrar([15]);
        cambiarPestana('tab-progress');
        setTimeout(function() {
          if ($('clientTrophiesCard') && $('clientTrophiesCard').scrollIntoView) {
            $('clientTrophiesCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 120);
      });
    }
    var btnActual = hub.querySelector('[data-lobby-trf="actual"]');
    if (btnActual && actualCardItem) {
      btnActual.addEventListener('click', function() {
        AudioGym.destelloTrofeo();
        vibrar([18]);
        abrirModalInspeccionTrofeo(actualCardItem);
      });
    }
    var btnProx = hub.querySelector('[data-lobby-trf="proximo"]');
    if (btnProx && objetivoItem) {
      btnProx.addEventListener('click', function() {
        AudioGym.destelloTrofeo();
        vibrar([18]);
        abrirModalInspeccionTrofeo(objetivoItem);
      });
    }
  }

  // ===========================================================================
  // SESIÓN ACTIVA EN EL GIMNASIO
  // ===========================================================================
  function buscarUltimasMarcasEjercicio(dbId, exId, exNombre) {
    var datos = Storage.obtenerDatos();
    var hist = Array.isArray(datos.historial) ? datos.historial.slice() : [];
    if (hist.length === 0) return null;

    hist.sort(function(a, b) {
      var ta = a && a.fecha ? new Date(a.fecha).getTime() : 0;
      var tb = b && b.fecha ? new Date(b.fecha).getTime() : 0;
      return tb - ta;
    });

    var normNom = DB ? DB.normalizar(exNombre) : '';
    var dbMatch = DB ? DB.buscar(dbId || exId || exNombre) : null;

    for (var i = 0; i < hist.length; i++) {
      var exs = hist[i].ejercicios || [];
      for (var e = 0; e < exs.length; e++) {
        var ex = exs[e];
        if (!ex || !Array.isArray(ex.series) || ex.series.length === 0) continue;
        var tienePesoValido = ex.series.some(function(sr) {
          var w = parseFloat(sr && sr.peso);
          return !isNaN(w) && w > 0;
        });
        if (!tienePesoValido) continue;

        var normEx = DB ? DB.normalizar(ex.nombre) : '';
        var exDb = DB ? DB.buscar(ex.dbId || ex.id || ex.nombre) : null;
        var coincide = (dbId && ex.dbId === dbId) ||
          (exId && ex.id === exId) ||
          (dbMatch && exDb && dbMatch.id === exDb.id) ||
          (normNom && normEx && normEx === normNom) ||
          (normNom && normEx && normNom.length >= 6 && normEx.length >= 6 && (normEx.indexOf(normNom) !== -1 || normNom.indexOf(normEx) !== -1));

        if (coincide) {
          return ex.series;
        }
      }
    }
    return null;
  }

  function obtenerSeriePreviaDeIndice(prevSeries, sIdx) {
    if (!Array.isArray(prevSeries) || prevSeries.length === 0) return null;
    var cand = prevSeries[sIdx];
    if (cand && parseFloat(cand.peso) > 0) return cand;
    for (var k = Math.min(sIdx, prevSeries.length - 1); k >= 0; k--) {
      if (prevSeries[k] && parseFloat(prevSeries[k].peso) > 0) return prevSeries[k];
    }
    for (var j = 0; j < prevSeries.length; j++) {
      if (prevSeries[j] && parseFloat(prevSeries[j].peso) > 0) return prevSeries[j];
    }
    return null;
  }

  function enriquecerEntrenoActivoConHistorial(sesion) {
    if (!sesion || !Array.isArray(sesion.ejercicios)) return false;
    var cambio = false;
    for (var i = 0; i < sesion.ejercicios.length; i++) {
      var ex = sesion.ejercicios[i];
      if (!ex || !Array.isArray(ex.series)) continue;
      var dbMatch = DB ? DB.buscar(ex.dbId || ex.id || ex.nombre) : null;
      var dbIdFinal = ex.dbId || (dbMatch ? dbMatch.id : null);
      if (dbIdFinal && !ex.dbId) { ex.dbId = dbIdFinal; cambio = true; }
      var prevSeries = buscarUltimasMarcasEjercicio(dbIdFinal, ex.id, ex.nombre);
      if (!prevSeries) continue;

      for (var sIdx = 0; sIdx < ex.series.length; sIdx++) {
        var sr = ex.series[sIdx];
        var prev = obtenerSeriePreviaDeIndice(prevSeries, sIdx);
        if (!prev || !(parseFloat(prev.peso) > 0)) continue;
        if (sr.pesoAnterior === null || sr.pesoAnterior === undefined) {
          sr.pesoAnterior = prev.peso;
          sr.repeticionesAnteriores = prev.repeticiones || null;
          cambio = true;
        }
        if (!sr.completada && !sr.peso) {
          sr.peso = String(prev.peso);
          cambio = true;
        }
      }
    }
    return cambio;
  }

  function prepararEjercicioParaSesion(ejPlantilla, idx) {
    var dbMatch = DB ? DB.buscar(ejPlantilla.dbId || ejPlantilla.id || ejPlantilla.nombre) : null;
    var dbIdFinal = ejPlantilla.dbId || (dbMatch ? dbMatch.id : null);
    var prevSeries = buscarUltimasMarcasEjercicio(dbIdFinal, ejPlantilla.id, ejPlantilla.nombre);
    var seriesPlantilla = Array.isArray(ejPlantilla.series) && ejPlantilla.series.length > 0
      ? ejPlantilla.series
      : [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }, { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }];

    var seriesPreparadas = seriesPlantilla.map(function(s, sIdx) {
      var prevExacto = (prevSeries && prevSeries[sIdx] && parseFloat(prevSeries[sIdx].peso) > 0) ? prevSeries[sIdx] : null;
      var prev = prevExacto || obtenerSeriePreviaDeIndice(prevSeries, sIdx);
      var pesoPrevioVal = (prev && parseFloat(prev.peso) > 0) ? String(prev.peso) : null;
      return {
        numero: sIdx + 1,
        tipo: s.tipo || 'normal',
        insignia: s.insignia || 'SERIE',
        repeticionesObjetivo: s.repeticionesObjetivo || 10,
        pesoAnterior: pesoPrevioVal,
        repeticionesAnteriores: (prev && prev.repeticiones) ? prev.repeticiones : null,
        peso: pesoPrevioVal || '',
        repeticiones: '',
        completada: false
      };
    });

    // Si hay series de descarga sin peso previo exacto, calcular -20% desde la serie fuerte anterior
    for (var dIdx = 0; dIdx < seriesPreparadas.length; dIdx++) {
      var spDesc = seriesPreparadas[dIdx];
      var teniaExacto = !!(prevSeries && prevSeries[dIdx] && parseFloat(prevSeries[dIdx].peso) > 0);
      if (spDesc.tipo === 'descarga' && !teniaExacto) {
        var sugDesc = calcularPesoDescarga80({ series: seriesPreparadas }, dIdx);
        if (sugDesc) spDesc.peso = sugDesc;
      }
    }

    var ajustes = Storage.obtenerDatos().ajustes;
    var cumplidos = 0;
    var conPesoPrev = 0;
    if (prevSeries && prevSeries.length > 0) {
      for (var pIdx = 0; pIdx < seriesPreparadas.length; pIdx++) {
        var sp = seriesPreparadas[pIdx];
        if (sp.tipo === 'calentamiento' || sp.tipo === 'descarga') continue;
        var prevVal = prevSeries[pIdx];
        var objReps = parseInt(sp.repeticionesObjetivo, 10);
        if (prevVal && parseFloat(prevVal.peso) > 0) {
          conPesoPrev++;
          if (!isNaN(objReps) && parseInt(prevVal.repeticiones, 10) >= objReps) cumplidos++;
        }
      }
    }
    var sugerenciaProgresion = (conPesoPrev > 0 && cumplidos === conPesoPrev)
      ? '↑ Logrado la última vez · prueba +2,5 kg o +1 rep'
      : '';

    return {
      id: ejPlantilla.id || ('ses_ex_' + idx + '_' + Date.now()),
      dbId: dbIdFinal,
      nombre: ejPlantilla.nombre,
      indicaciones: ejPlantilla.indicaciones || '',
      sugerenciaProgresion: sugerenciaProgresion,
      descansoSegs: ejPlantilla.descansoSegs || ajustes.descansoDefectoSegs || 90,
      series: seriesPreparadas
    };
  }

  function calcularPesoDescarga80(ex, sIdx) {
    if (!ex || !Array.isArray(ex.series) || sIdx <= 0) return '';
    for (var i = sIdx - 1; i >= 0; i--) {
      var prev = ex.series[i];
      if (!prev || prev.tipo === 'calentamiento' || prev.tipo === 'descarga') continue;
      var ref = parseFloat(prev.peso);
      if (isNaN(ref) || ref <= 0) ref = parseFloat(prev.pesoAnterior);
      if (!isNaN(ref) && ref > 0) {
        var desc = Math.round((ref * 0.8) / 2.5) * 2.5;
        return desc > 0 ? String(desc) : '';
      }
    }
    return '';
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

    ejerciciosColapsados = {};
    abrirVistaEntrenoActivo();
    var conPesosPrevios = entrenoActivo.ejercicios.some(function(ex) {
      return (ex.series || []).some(function(sr) { return sr.pesoAnterior !== null; });
    });
    if (conPesosPrevios) {
      mostrarToast('Pesos de tu último entreno cargados automáticamente');
    }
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
    ejerciciosColapsados = {};
    Storage.limpiarEntrenoEnCurso();
    cerrarTecladoGym();
    detenerCronometroDescanso();
    if ($('restTimerBar')) $('restTimerBar').classList.remove('visible');
    if (document.body) document.body.classList.remove('rest-timer-active');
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
      var colapsado = !!(todosCompletos && ejerciciosColapsados[exIdx] === true);
      var notaMaquina = (datos.notasEjercicios && datos.notasEjercicios[ex.dbId || ex.id]) || '';
      var matchVid = DB ? DB.buscar(ex.dbId || ex.id || ex.nombre) : null;
      var vidInfo = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(matchVid) : null;
      var tieneVideo = !!(vidInfo && vidInfo.tieneVideo);
      var tienePrevios = ex.series.some(function(s) { return s.pesoAnterior !== null; });

      html += '<div class="exercise-card' + (todosCompletos ? ' completed' : '') + (colapsado ? ' is-collapsed' : '') + '" data-ex-idx="' + exIdx + '">';
      html += '  <div class="exercise-header">';
      html += '    <div>';
      html += '      <span class="exercise-number">EJERCICIO ' + (exIdx + 1) + ' DE ' + exs.length + ' · Descanso ' + ex.descansoSegs + 's</span>';
      html += '      <h3 class="exercise-name">' + escaparHTML(ex.nombre) + '</h3>';
      html += '    </div>';
      html += '    <div class="exercise-tools-btns">';
      if (todosCompletos) {
        html += '      <button type="button" class="btn-toggle-ex-collapse" data-ex-idx="' + exIdx + '" title="' + (colapsado ? 'Mostrar series' : 'Contraer ejercicio') + '">' + (colapsado ? 'Mostrar' : 'Ocultar') + '</button>';
      }
      if (tieneVideo && !colapsado) {
        html += '      <button type="button" class="btn-video-trigger" data-ex-idx="' + exIdx + '" title="Ver vídeo demostrativo">' + SVG.play + ' Ver técnica</button>';
      }
      if (!colapsado) {
        html += '      <button type="button" class="icon-btn btn-ex-history" data-ex-idx="' + exIdx + '" title="Ver última vez">' + SVG.history + '</button>';
      }
      html += '    </div>';
      html += '  </div>';
      if (colapsado) {
        html += '  <div class="exercise-collapsed-summary">✓ Completado (' + ex.series.length + ' series) · Pulsa «Mostrar» para editar</div>';
      }

      if (ex.indicaciones) {
        html += '  <div class="exercise-notes-banner">' + escaparHTML(ex.indicaciones) + '</div>';
      }
      if (ex.sugerenciaProgresion) {
        html += '  <div class="ex-progression-pill">' + escaparHTML(ex.sugerenciaProgresion) + '</div>';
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
        var sug80 = (s.tipo === 'descarga') ? calcularPesoDescarga80(ex, sIdx) : '';
        var phPeso = sug80 || s.pesoAnterior || '0';
        var inputAttr = usarKeypad ? ' readonly inputmode="none"' : ' type="number" step="0.5"';
        var repsAttr = usarKeypad ? ' readonly inputmode="none"' : ' type="number" step="1"';
        var focoPeso = (keypadActivo.exIdx === exIdx && keypadActivo.sIdx === sIdx && keypadActivo.campo === 'peso');
        var focoReps = (keypadActivo.exIdx === exIdx && keypadActivo.sIdx === sIdx && keypadActivo.campo === 'reps');
        var recienHecha = (serieRecienHechaClave === (exIdx + ':' + sIdx) && s.completada);

        html += '  <div class="set-row' + (s.completada ? ' done' : '') + (recienHecha ? ' just-done' : '') + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <div class="set-index">' + s.numero + '</div>';
        html += '    <div class="set-badge-col">';
        html += '      <span class="set-tag ' + s.tipo + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" title="Cambiar tipo">' + escaparHTML(s.insignia) + '</span>';
        html += '      <span class="previous-hint' + (esCopiable ? ' copyable' : '') + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">Ant: ' + textoAnt + (esCopiable ? ' (tocar)' : '') + '</span>';
        if (sug80) {
          html += '      <span class="drop80-hint" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" data-val="' + escaparHTML(sug80) + '">−20%: ' + escaparHTML(sug80) + ' kg (tocar)</span>';
        }
        html += '    </div>';
        var phReps = (s.repeticionesObjetivo && /fallo/i.test(String(s.repeticionesObjetivo))) ? 'Fallo' : (s.repeticionesObjetivo || '10');
        html += '    <input type="text" class="set-input weight-input' + (focoPeso ? ' active-gym-focus' : '') + '"' + inputAttr + ' placeholder="' + phPeso + '" value="' + escaparHTML(s.peso) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
        html += '    <input type="text" class="set-input reps-input' + (focoReps ? ' active-gym-focus' : '') + '"' + repsAttr + ' placeholder="' + escaparHTML(phReps) + '" value="' + escaparHTML(s.repeticiones) + '" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '">';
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

    cont.querySelectorAll('.btn-toggle-ex-collapse').forEach(function(b) {
      b.addEventListener('click', function() {
        var idx = parseInt(b.dataset.exIdx, 10);
        ejerciciosColapsados[idx] = !ejerciciosColapsados[idx];
        dibujarEjerciciosActivos();
      });
    });

    cont.querySelectorAll('.custom-note-input').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var ex = entrenoActivo.ejercicios[inp.dataset.exIdx];
        var d = Storage.obtenerDatos();
        if (!d.notasEjercicios) d.notasEjercicios = {};
        d.notasEjercicios[ex.dbId || ex.id] = inp.value;
        Storage.guardarDatos(d);
        if (ClientCloud() && ClientCloud().guardarMetricasCliente) {
          ClientCloud().guardarMetricasCliente(d.pesosCorporales || [], d.notasEjercicios).catch(function() {});
        }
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

    cont.querySelectorAll('.drop80-hint').forEach(function(h) {
      h.addEventListener('click', function() {
        var eI = parseInt(h.dataset.exIdx, 10);
        var sI = parseInt(h.dataset.setIdx, 10);
        if (!entrenoActivo || !entrenoActivo.ejercicios[eI] || !entrenoActivo.ejercicios[eI].series[sI]) return;
        entrenoActivo.ejercicios[eI].series[sI].peso = h.dataset.val;
        vibrar([15]);
        dibujarEjerciciosActivos();
        mostrarToast('Descarga −20%: ' + h.dataset.val + ' kg');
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
        inp.addEventListener('change', function() {
          var exCur = entrenoActivo.ejercicios[inp.dataset.exIdx];
          if (exCur && exCur.series.some(function(sr) { return sr.tipo === 'descarga'; })) {
            dibujarEjerciciosActivos();
          }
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
      serieRecienHechaClave = exIdx + ':' + sIdx;
      if (!s.peso && s.pesoAnterior !== null) s.peso = String(s.pesoAnterior);
      if (!s.repeticiones && s.repeticionesObjetivo && !isNaN(parseInt(s.repeticionesObjetivo, 10))) {
        s.repeticiones = String(s.repeticionesObjetivo);
      }
      AudioGym.serieHecha();
      vibrar([15]);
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
      if (ejercicioRecienCompletado) {
        ejerciciosColapsados[exIdx] = true;
      }
    } else {
      serieRecienHechaClave = null;
      ejerciciosColapsados[exIdx] = false;
      vibrar([15]);
    }
    dibujarEjerciciosActivos();
    serieRecienHechaClave = null;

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
    var estTrf = ClientCloud() ? ClientCloud().obtenerEstado() : null;
    var perfilTrf = (estTrf && estTrf.perfil) || datos.perfil || {};
    var trfAntes = (Charts && Charts.calcularTrofeosCliente)
      ? Charts.calcularTrofeosCliente(datos.historial || [], perfilTrf.awardedTrophies || []).desbloqueados.length
      : 0;
    datos.historial.unshift(sesionNueva);
    trofeoRecienDesbloqueado = null;
    if (Charts && Charts.calcularTrofeosCliente) {
      var trfDespues = Charts.calcularTrofeosCliente(datos.historial, perfilTrf.awardedTrophies || []);
      if (trfDespues.desbloqueados.length > trfAntes) {
        trofeoRecienDesbloqueado = trfDespues.desbloqueados[trfDespues.desbloqueados.length - 1];
      }
    }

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
    lanzarConfeti(trofeoRecienDesbloqueado ? trofeoRecienDesbloqueado.tier : null);
    abrirModalEntrenoTerminado(sesionNueva.id);
    if (trofeoRecienDesbloqueado) {
      marcarTrofeoComoVisto(trofeoRecienDesbloqueado.id);
      var trfCelebrar = trofeoRecienDesbloqueado;
      setTimeout(function() { abrirCelebracionTrofeo(trfCelebrar, false); }, 420);
    }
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
    if ($('wcTrophyBox')) {
      if (trofeoRecienDesbloqueado && Charts && Charts.svgTrofeoPorTier) {
        $('wcTrophyBox').style.display = 'flex';
        $('wcTrophyBox').style.cursor = 'pointer';
        $('wcTrophyBox').title = 'Toca para celebrar de nuevo';
        $('wcTrophyBox').innerHTML = Charts.svgTrofeoPorTier(trofeoRecienDesbloqueado) +
          '<div><strong>¡Nuevo trofeo desbloqueado: ' + escaparHTML(trofeoRecienDesbloqueado.nombre) + '!</strong>' +
          '<small>' + escaparHTML(trofeoRecienDesbloqueado.motivo || '') + ' · Toca para celebrar</small></div>';
      } else {
        $('wcTrophyBox').style.display = 'none';
        $('wcTrophyBox').innerHTML = '';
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
    if (document.body) document.body.classList.add('rest-timer-active');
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
          if ($('restTimerBar') && !cronoDescanso.activo) {
            $('restTimerBar').classList.remove('visible');
            if (document.body) document.body.classList.remove('rest-timer-active');
          }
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

  function obtenerRepsSugeridaKeypad(s) {
    if (!s) return null;
    var objNum = parseInt(s.repeticionesObjetivo, 10);
    if (!isNaN(objNum) && objNum > 0) return { valor: objNum, etiqueta: 'Obj: ' + objNum };
    var antNum = parseInt(s.repeticionesAnteriores, 10);
    if (!isNaN(antNum) && antNum > 0) return { valor: antNum, etiqueta: 'Ant: ' + antNum };
    return null;
  }

  function abrirTecladoGym(exIdx, sIdx, campo) {
    if (!entrenoActivo || !entrenoActivo.ejercicios[exIdx] || !entrenoActivo.ejercicios[exIdx].series[sIdx]) return;
    keypadActivo = { exIdx: exIdx, sIdx: sIdx, campo: campo || 'peso', buffer: '' };

    var ex = entrenoActivo.ejercicios[exIdx];
    var s = ex.series[sIdx];
    $('keypadExName').textContent = ex.nombre;
    $('keypadSetBadge').textContent = 'Serie ' + s.numero + ' (' + s.insignia + ')';
    $('keypadPrevHint').textContent = (s.pesoAnterior !== null) ? (s.pesoAnterior + 'k×' + s.repeticionesAnteriores) : 'Anterior';

    var sugReps = obtenerRepsSugeridaKeypad(s);
    if ($('keypadTargetRepsBtn')) {
      if (sugReps) {
        $('keypadTargetRepsBtn').style.display = 'inline-flex';
        $('keypadTargetRepsBtn').textContent = sugReps.etiqueta;
        $('keypadTargetRepsBtn').dataset.repSet = String(sugReps.valor);
      } else {
        $('keypadTargetRepsBtn').style.display = 'none';
      }
    }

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
  function recalcularRecordsDesdeHistorial(historial) {
    var recs = {};
    for (var i = 0; i < (historial || []).length; i++) {
      var exs = historial[i].ejercicios || [];
      for (var j = 0; j < exs.length; j++) {
        var ex = exs[j];
        var clavePR = ex.dbId || (DB ? DB.normalizar(ex.nombre) : '') || ex.id;
        var srs = ex.series || [];
        for (var k = 0; k < srs.length; k++) {
          var sr = srs[k];
          var w = parseFloat(sr.peso);
          if (sr.completada && !isNaN(w) && w > 0 && w > (recs[clavePR] || 0)) {
            recs[clavePR] = w;
          }
        }
      }
    }
    return recs;
  }

  function abrirModalEliminarSesion(sesItem) {
    if (!sesItem) return;
    sesionParaEliminarId = sesItem.id;
    if ($('deleteSessionInfo')) {
      var fechaTxt = new Date(sesItem.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      $('deleteSessionInfo').innerHTML = '<strong>' + escaparHTML(sesItem.diaTitulo || sesItem.rutinaTitulo || 'Entrenamiento') + '</strong>' +
        '<span>' + fechaTxt + ' · ' + (sesItem.volumenKg || 0) + ' kg · ' + (sesItem.seriesCompletadas || 0) + ' series</span>';
    }
    if ($('deleteSessionModal')) $('deleteSessionModal').classList.add('open');
  }

  function confirmarEliminarSesion() {
    if (!sesionParaEliminarId) return;
    var sesId = sesionParaEliminarId;
    var dActual = Storage.obtenerDatos();
    dActual.historial = (dActual.historial || []).filter(function(x) { return x.id !== sesId; });
    dActual.records = recalcularRecordsDesdeHistorial(dActual.historial);
    Storage.guardarDatos(dActual);
    if (ClientCloud() && ClientCloud().eliminarWorkoutLog) {
      ClientCloud().eliminarWorkoutLog(sesId).catch(function() {});
    }
    sesionParaEliminarId = null;
    if ($('deleteSessionModal')) $('deleteSessionModal').classList.remove('open');
    vibrar([15]);
    renderizarPestanaProgreso();
    renderizarLobbyRutinaAsignada();
    mostrarToast('Entrenamiento eliminado');
  }

  function renderizarPestanaProgreso(estadoAuth) {
    var datos = Storage.obtenerDatos();
    var hist = datos.historial || [];
    var pesos = datos.pesosCorporales || [];

    var volTotal = 0;
    var volSem = 0;
    var sesSem = 0;
    var hace7 = Date.now() - (7 * 24 * 60 * 60 * 1000);
    for (var i = 0; i < hist.length; i++) {
      volTotal += (hist[i].volumenKg || 0);
      if (new Date(hist[i].fecha).getTime() >= hace7) {
        sesSem++;
        volSem += (hist[i].volumenKg || 0);
      }
    }

    var rachaSem = Charts && Charts.calcularRachaSemanas ? Charts.calcularRachaSemanas(hist) : 0;
    if ($('statTotalSessions')) $('statTotalSessions').textContent = hist.length;
    if ($('statTotalVolume')) $('statTotalVolume').textContent = volTotal >= 1000 ? (Math.round(volTotal / 100) / 10) + ' t' : volTotal + ' kg';
    if ($('statWeeklySessions')) $('statWeeklySessions').textContent = sesSem;
    if ($('statCurrentStreak')) $('statCurrentStreak').textContent = rachaSem + (rachaSem === 1 ? ' sem' : ' sem');
    if ($('statWeeklyVolumeKg')) $('statWeeklyVolumeKg').textContent = volSem >= 1000 ? (Math.round(volSem / 100) / 10) + ' t' : volSem + ' kg';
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
      if (Charts) Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', selEx.value, hist, rangoGraficaDias);
    }

    if ($('clientTrophiesContainer') && Charts && Charts.calcularTrofeosCliente) {
      var perfTrf = (datos.perfil && Array.isArray(datos.perfil.awardedTrophies)) ? datos.perfil.awardedTrophies : [];
      var trfCli = Charts.calcularTrofeosCliente(hist, perfTrf);
      if ($('clientTrophyCountBadge')) {
        $('clientTrophyCountBadge').textContent = trfCli.todos.length + (trfCli.todos.length === 1 ? ' trofeo' : ' trofeos');
      }

      vitrinaTrofeosCache = [];
      function pintarTarjetaTrofeo(t) {
        var idx = vitrinaTrofeosCache.length;
        vitrinaTrofeosCache.push(t);
        var esCoach = t.origen === 'coach';
        var bloqueadoCls = t.desbloqueado === false ? ' is-locked' : '';
        var htmlCard = '<button type="button" class="trophy-card-client tier-' + escaparHTML(t.tier) + bloqueadoCls + '" data-trf-idx="' + idx + '">' +
          Charts.svgTrofeoPorTier(t) +
          '<div class="trophy-card-info">' +
          '  <div class="trophy-card-meta-row">' +
          '    <span class="trophy-tier-chip">' + escaparHTML(t.rangoLabel || t.tier) + '</span>' +
          (esCoach ? '<span class="badge-gold" style="font-size:9px; padding:2px 6px;">Coach</span>' : '') +
          '  </div>' +
          '  <div class="trophy-card-title">' + escaparHTML(t.nombre) + '</div>' +
          '  <div class="trophy-card-desc">' + escaparHTML(t.motivo) + '</div>';
        if (t.desbloqueado === false) {
          htmlCard += '<div class="trophy-mini-progress"><span style="width:' + (t.progresoPct || 0) + '%;"></span></div>';
        }
        htmlCard += '</div></button>';
        return htmlCard;
      }

      var tHtml = '';
      if (trfCli.todos.length === 0) {
        tHtml = '<p class="helper-text" style="margin:0 0 10px;">Completa tu primer entrenamiento para conquistar tu primer Trofeo Bronce. Toca cualquiera abajo para ver cómo conseguirlo.</p>';
      } else {
        tHtml += '<div class="trophy-shelf-client">' + trfCli.todos.map(pintarTarjetaTrofeo).join('') + '</div>';
      }

      var porConquistar = (trfCli.catalogo || []).filter(function(item) { return !item.desbloqueado; });
      if (porConquistar.length > 0) {
        tHtml += '<div class="trophy-locked-heading">Por conquistar (' + porConquistar.length + ') · Toca para inspeccionar</div>';
        tHtml += '<div class="trophy-shelf-client">' + porConquistar.map(pintarTarjetaTrofeo).join('') + '</div>';
      }

      if (trfCli.proximo) {
        tHtml += '<div class="trophy-next-goal">Siguiente objetivo: <strong>' + escaparHTML(trfCli.proximo.nombre) + '</strong> (' + escaparHTML(trfCli.proximo.requisito) + ')</div>';
      }

      var tCont = $('clientTrophiesContainer');
      tCont.innerHTML = tHtml;
      tCont.querySelectorAll('.trophy-card-client[data-trf-idx]').forEach(function(cardBtn) {
        cardBtn.addEventListener('click', function() {
          var trfSel = vitrinaTrofeosCache[parseInt(cardBtn.dataset.trfIdx, 10)];
          if (!trfSel) return;
          cardBtn.classList.remove('is-shining');
          void cardBtn.offsetWidth;
          cardBtn.classList.add('is-shining');
          AudioGym.destelloTrofeo();
          vibrar([18]);
          setTimeout(function() { abrirModalInspeccionTrofeo(trfSel); }, 140);
        });
      });

      if (estadoAuth) {
        var uidTrf = (estadoAuth.perfil && estadoAuth.perfil.id) || clienteActualId;
        var hayCoachNuevo = verificarNuevoTrofeoCoachAlEntrar(trfCli, estadoAuth);
        if (!hayCoachNuevo) {
          mostrarSaludoTrofeoAlEntrar(trfCli, estadoAuth);
        } else {
          marcarSaludoTrofeoEnSesion(uidTrf);
        }
      } else {
        mostrarSaludoTrofeoAlEntrar(trfCli, null);
      }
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
          rHtml += '<div class="catalog-ex-item"><span>' + escaparHTML(nomPr) + '</span><strong class="record-weight-val">' + datos.records[kId] + ' kg</strong></div>';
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
          hHtml += '      <button type="button" class="btn-secondary-sm btn-del-ses" data-ses-id="' + escaparHTML(item.id) + '" title="Eliminar entrenamiento" aria-label="Eliminar entrenamiento">' + SVG.trash + '</button>';
          hHtml += '    </div>';
          hHtml += '  </div>';
          hHtml += '  <div class="history-item-meta">' + fechaStr + ' · ' + (item.duracionMinutos || 0) + ' min · ' + (item.volumenKg || 0) + ' kg · ' + (item.seriesCompletadas || 0) + ' series</div>';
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
            var dAct = Storage.obtenerDatos();
            var sesObj = (dAct.historial || []).filter(function(x) { return x.id === btn.dataset.sesId; })[0];
            if (sesObj) abrirModalEliminarSesion(sesObj);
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

    var rawTxt = (($('catalogSearchInput') && $('catalogSearchInput').value) || '').trim();
    var txt = DB.normalizar(rawTxt);
    var grp = grpSel ? grpSel.value : '';
    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      return coincideBusquedaEjercicio(ex, txt);
    });

    if (lista.length === 0) {
      var vacioHtml = '<div class="catalog-empty-card">';
      if (grp && rawTxt) {
        vacioHtml += '<p class="helper-text" style="margin:0;">No hay resultados para <strong>«' + escaparHTML(rawTxt) + '»</strong> en <strong>' + escaparHTML(grp) + '</strong>.</p>';
        vacioHtml += '<button type="button" class="btn-primary-sm btn-catalog-search-all">Buscar "' + escaparHTML(rawTxt) + '" en todos los músculos</button>';
      } else {
        vacioHtml += '<p class="helper-text" style="margin:0;">No hay ejercicios con ese filtro.</p>';
        vacioHtml += '<button type="button" class="btn-secondary-sm btn-catalog-reset">Ver todos los ejercicios</button>';
      }
      vacioHtml += '</div>';
      cont.innerHTML = vacioHtml;
      var btnAllM = cont.querySelector('.btn-catalog-search-all');
      if (btnAllM) {
        btnAllM.addEventListener('click', function() {
          if (grpSel) grpSel.value = '';
          renderizarCatalogoVideos();
        });
      }
      var btnRstM = cont.querySelector('.btn-catalog-reset');
      if (btnRstM) {
        btnRstM.addEventListener('click', function() {
          if (grpSel) grpSel.value = '';
          if ($('catalogSearchInput')) $('catalogSearchInput').value = '';
          renderizarCatalogoVideos();
        });
      }
      return;
    }

    var html = '';
    for (var k = 0; k < lista.length; k++) {
      var ex = lista[k];
      var vidCatalog = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ex) : null;
      var tieneVid = !!(vidCatalog && vidCatalog.tieneVideo);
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

  function formatearRelojCrono(segs) {
    var total = Math.max(0, Math.floor(segs || 0));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function actualizarUiCronoLibre() {
    if ($('qtClockDisplay')) $('qtClockDisplay').textContent = formatearRelojCrono(cronoLibre.segundos);
    if ($('qtStatusLabel')) {
      $('qtStatusLabel').textContent = cronoLibre.modo === 'countdown'
        ? (cronoLibre.corriendo ? 'Cuenta atrás en marcha' : 'Plancha / Isométrico / Descanso')
        : (cronoLibre.corriendo ? 'Cronómetro contando' : 'Cronómetro libre listo');
    }
    if ($('qtStartPauseBtn')) {
      $('qtStartPauseBtn').textContent = cronoLibre.corriendo ? 'Pausar' : 'Iniciar';
    }
    if ($('qtModeCountdown')) $('qtModeCountdown').classList.toggle('active', cronoLibre.modo === 'countdown');
    if ($('qtModeStopwatch')) $('qtModeStopwatch').classList.toggle('active', cronoLibre.modo === 'stopwatch');
    if ($('qtPresetsRow')) $('qtPresetsRow').style.display = cronoLibre.modo === 'countdown' ? 'flex' : 'none';
    document.querySelectorAll('.qt-preset-btn').forEach(function(b) {
      b.classList.toggle('active', parseInt(b.dataset.qtPreset, 10) === cronoLibre.objetivoSegs);
    });
  }

  function detenerCronoLibre() {
    if (cronoLibre.timerId) { clearInterval(cronoLibre.timerId); cronoLibre.timerId = null; }
    cronoLibre.corriendo = false;
  }

  function alternarCronoLibre() {
    if (cronoLibre.corriendo) {
      detenerCronoLibre();
      actualizarUiCronoLibre();
      return;
    }
    if (cronoLibre.modo === 'countdown' && cronoLibre.segundos <= 0) {
      cronoLibre.segundos = cronoLibre.objetivoSegs;
    }
    cronoLibre.corriendo = true;
    actualizarUiCronoLibre();
    cronoLibre.timerId = setInterval(function() {
      if (cronoLibre.modo === 'countdown') {
        cronoLibre.segundos--;
        if (cronoLibre.segundos <= 3 && cronoLibre.segundos >= 1) {
          AudioGym.sonar(760, 'sine', 0.08);
        }
        if (cronoLibre.segundos <= 0) {
          cronoLibre.segundos = 0;
          detenerCronoLibre();
          AudioGym.finDescanso();
          vibrar([180, 90, 220]);
          mostrarToast('¡Tiempo completado!');
        }
      } else {
        cronoLibre.segundos++;
      }
      actualizarUiCronoLibre();
    }, 1000);
  }

  function abrirCronoRapido(segsOpcionales, autoIniciar) {
    if (typeof segsOpcionales === 'number') {
      detenerCronoLibre();
      if (segsOpcionales > 0) {
        cronoLibre.modo = 'countdown';
        cronoLibre.objetivoSegs = segsOpcionales;
        cronoLibre.segundos = segsOpcionales;
      } else {
        cronoLibre.modo = 'stopwatch';
        cronoLibre.segundos = 0;
      }
    }
    actualizarUiCronoLibre();
    if ($('quickTimerModal')) $('quickTimerModal').classList.add('open');
    if (autoIniciar) alternarCronoLibre();
  }

  function buscarRepsParaPesoRecord(historial, clavePr, kgObj) {
    var mejorReps = 5;
    var targetKg = parseFloat(kgObj) || 0;
    var normClave = DB ? DB.normalizar(clavePr) : String(clavePr || '').toLowerCase();
    for (var i = 0; i < (historial || []).length; i++) {
      var exs = historial[i].ejercicios || [];
      for (var j = 0; j < exs.length; j++) {
        var ex = exs[j];
        var coincide = (ex.dbId === clavePr) || (ex.id === clavePr) || (DB && DB.normalizar(ex.nombre) === normClave);
        if (!coincide || !Array.isArray(ex.series)) continue;
        for (var k = 0; k < ex.series.length; k++) {
          var sr = ex.series[k];
          if (sr.completada && parseFloat(sr.peso) === targetKg && parseInt(sr.repeticiones, 10) > 0) {
            return parseInt(sr.repeticiones, 10);
          }
        }
      }
    }
    return mejorReps;
  }

  function renderizarUtilidadesCliente() {
    var datos = Storage.obtenerDatos();
    var prChips = $('toolsPrChips');
    if (prChips) {
      var recs = datos.records || {};
      var keys = Object.keys(recs).filter(function(k) { return parseFloat(recs[k]) > 0; }).slice(0, 8);
      if (keys.length === 0) {
        prChips.style.display = 'none';
        prChips.innerHTML = '';
      } else {
        prChips.style.display = 'flex';
        prChips.innerHTML = '<span class="tools-pr-label">Toca una marca para cargar peso y repeticiones al instante:</span>' +
          keys.map(function(k) {
            var ejBD = DB ? DB.buscar(k) : null;
            var nom = ejBD ? ejBD.nombre : k;
            var kg = recs[k];
            var reps = buscarRepsParaPesoRecord(datos.historial, k, kg);
            return '<button type="button" class="pr-quick-chip" data-pr-kg="' + kg + '" data-pr-reps="' + reps + '">' + escaparHTML(nom) + ': ' + kg + ' kg</button>';
          }).join('');
        prChips.querySelectorAll('.pr-quick-chip').forEach(function(btn) {
          btn.addEventListener('click', function() {
            prChips.querySelectorAll('.pr-quick-chip').forEach(function(x) { x.classList.remove('is-selected'); });
            btn.classList.add('is-selected');
            if ($('onermWeightInput')) $('onermWeightInput').value = btn.dataset.prKg;
            if ($('onermRepsInput')) $('onermRepsInput').value = btn.dataset.prReps || 5;
            vibrar([15]);
            actualizarCalculadoras();
            mostrarToast('Cargado: ' + btn.dataset.prKg + ' kg × ' + (btn.dataset.prReps || 5) + ' reps');
          });
        });
      }
    }
    actualizarCalculadoras();
  }

  function actualizarCalculadoras() {
    var w1 = parseFloat($('onermWeightInput') && $('onermWeightInput').value) || 0;
    var r1 = Math.max(1, parseInt($('onermRepsInput') && $('onermRepsInput').value, 10) || 1);
    var rm = r1 === 1 ? w1 : Math.round(w1 * (1 + r1 / 30) * 10) / 10;
    var desc20 = Math.round((w1 * 0.8) / 2.5) * 2.5;
    var objetivos = [
      { reps: '3 reps', factor: 0.93, nota: 'Fuerza' },
      { reps: '5 reps', factor: 0.87, nota: 'Fuerza' },
      { reps: '6 reps', factor: 0.85, nota: 'Top Set' },
      { reps: '8 reps', factor: 0.80, nota: 'Hipertrofia' },
      { reps: '10 reps', factor: 0.75, nota: 'Hipertrofia' },
      { reps: '12 reps', factor: 0.70, nota: 'Metabólico' }
    ];
    var aprox = [
      { serie: 'Aprox 1 · 8 reps', pct: 0.50 },
      { serie: 'Aprox 2 · 5 reps', pct: 0.70 },
      { serie: 'Aprox 3 · 2 reps', pct: 0.85 }
    ];
    if ($('onermResultBox')) {
      $('onermResultBox').innerHTML =
        '<div class="planner-summary-row">' +
        '  <div class="planner-kpi-pill"><small>1RM máximo estimado</small><strong>' + rm + ' kg</strong></div>' +
        '  <div class="planner-kpi-pill"><small>Serie ligera (−20 %)</small><strong>' + desc20 + ' kg</strong></div>' +
        '</div>' +
        '<div class="planner-section-sub">Peso estimado según tus repeticiones</div>' +
        '<div class="planner-reps-grid">' +
        objetivos.map(function(o) {
          var kgObj = Math.round((rm * o.factor) / 2.5) * 2.5;
          return '<div class="planner-rep-cell"><strong>' + kgObj + ' kg</strong><span>' + o.reps + ' · ' + o.nota + '</span></div>';
        }).join('') +
        '</div>' +
        '<div class="planner-section-sub">Calentamiento antes de cargar ' + w1 + ' kg</div>' +
        '<div class="planner-reps-grid">' +
        aprox.map(function(a) {
          var kgAp = Math.round((w1 * a.pct) / 2.5) * 2.5;
          return '<div class="planner-rep-cell"><strong>' + kgAp + ' kg</strong><span>' + a.serie + '</span></div>';
        }).join('') +
        '</div>';
    }
  }

  // ===========================================================================
  // MODALES DE VÍDEO MINIMALISTA CON LAZY LOADING ESTRICTO Y DESTRUCCIÓN LIMPIA
  // ===========================================================================
  function abrirModalVideo(exIdOrDbId, exNombre) {
    var match = DB ? DB.buscar(exIdOrDbId || exNombre) : null;
    var vidInfo = global.CGM_VIDEO_UTILS
      ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(match)
      : { tieneVideo: false, video_type: 'none', video_url: '', driveId: '', driveUrl: '', vimeoId: '' };

    if (!vidInfo.tieneVideo) {
      mostrarToast('Este ejercicio no tiene vídeo en el catálogo');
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
      vimeoId: vidInfo.vimeoId || '',
      fuente: vidInfo.video_type || 'mp4'
    };

    var shieldEl = $('videoPopoutShield');
    if (shieldEl) {
      shieldEl.style.display = (videoActual.fuente === 'drive' || videoActual.fuente === 'drive_iframe') ? 'inline-flex' : 'none';
    }

    cargarFuenteVideo(videoActual.fuente);
    if ($('videoModal')) $('videoModal').classList.add('open');
  }

  function formatearTiempoVideo(segs) {
    if (!segs || !isFinite(segs) || segs < 0) return '0:00';
    var total = Math.floor(segs);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function programarOcultadoHudVideo() {
    clearTimeout(videoHudTimer);
    var hud = $('videoCustomHud');
    if (!hud) return;
    hud.classList.remove('hud-hidden');
    var vid = document.getElementById('videoNativePlayer');
    if (vid && !vid.paused) {
      videoHudTimer = setTimeout(function() {
        var h = $('videoCustomHud');
        var v = document.getElementById('videoNativePlayer');
        if (h && v && !v.paused) h.classList.add('hud-hidden');
      }, 2800);
    }
  }

  function actualizarIconosHudVideo(vid) {
    var playBtn = $('videoHudPlayBtn');
    if (playBtn && vid) {
      playBtn.innerHTML = vid.paused
        ? '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'
        : '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    }
    var muteBtn = $('videoHudMuteBtn');
    if (muteBtn && vid) {
      muteBtn.innerHTML = vid.muted
        ? '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
        : '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    }
  }

  var videoLoaderFallbackTimer = null;

  function ocultarCargadorVideo() {
    if (videoLoaderFallbackTimer) {
      clearTimeout(videoLoaderFallbackTimer);
      videoLoaderFallbackTimer = null;
    }
    if ($('videoPlayerLoader')) $('videoPlayerLoader').style.display = 'none';
    if ($('videoModalLoadingHint')) $('videoModalLoadingHint').style.display = 'none';
  }

  function desmontarReproductorVideo() {
    clearTimeout(videoHudTimer);
    ocultarCargadorVideo();
    if ($('videoCustomHud')) {
      $('videoCustomHud').style.display = 'none';
      $('videoCustomHud').classList.remove('hud-hidden');
    }
    if ($('videoHudProgressFill')) $('videoHudProgressFill').style.width = '0%';
    if ($('videoHudTime')) $('videoHudTime').textContent = '0:00 / 0:00';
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
    mount.style.backgroundImage = '';
    mount.innerHTML = '';
  }

  function cargarFuenteVideo(fuente) {
    var mount = $('videoPlayerMount');
    if (!mount) return;
    desmontarReproductorVideo();

    if ($('videoPlayerLoader')) $('videoPlayerLoader').style.display = 'flex';
    var ocultarHint = function() {
      ocultarCargadorVideo();
    };
    videoLoaderFallbackTimer = setTimeout(ocultarHint, 6000);

    if (fuente === 'mp4' && videoActual.video_url) {
      var vidMp4 = document.createElement('video');
      var audioBloqueadoAuto = false;
      vidMp4.id = 'videoNativePlayer';
      vidMp4.preload = 'none';
      vidMp4.autoplay = true;
      vidMp4.loop = true;
      vidMp4.muted = false;
      vidMp4.defaultMuted = false;
      vidMp4.volume = 1;
      vidMp4.playsInline = true;
      vidMp4.disablePictureInPicture = true;
      vidMp4.setAttribute('playsinline', '');
      vidMp4.setAttribute('webkit-playsinline', '');
      vidMp4.setAttribute('x5-playsinline', '');
      vidMp4.setAttribute('fetchpriority', 'high');
      vidMp4.setAttribute('controlsList', 'nodownload noplaybackrate noremoteplayback');
      vidMp4.setAttribute('disablePictureInPicture', '');
      vidMp4.setAttribute('draggable', 'false');
      vidMp4.onloadeddata = ocultarHint;
      vidMp4.oncanplay = ocultarHint;
      vidMp4.onerror = ocultarHint;
      vidMp4.ontimeupdate = function() {
        var dur = vidMp4.duration || 0;
        var cur = vidMp4.currentTime || 0;
        var pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
        if ($('videoHudProgressFill')) $('videoHudProgressFill').style.width = pct + '%';
        if ($('videoHudTime')) $('videoHudTime').textContent = formatearTiempoVideo(cur) + ' / ' + formatearTiempoVideo(dur);
        if ($('videoHudProgressTrack')) $('videoHudProgressTrack').setAttribute('aria-valuenow', String(Math.round(pct)));
      };
      vidMp4.onplay = function() { actualizarIconosHudVideo(vidMp4); programarOcultadoHudVideo(); };
      vidMp4.onpause = function() { actualizarIconosHudVideo(vidMp4); programarOcultadoHudVideo(); };
      vidMp4.onclick = function() {
        if (audioBloqueadoAuto && vidMp4.muted) {
          audioBloqueadoAuto = false;
          vidMp4.muted = false;
          actualizarIconosHudVideo(vidMp4);
        } else if (vidMp4.paused) {
          if (audioBloqueadoAuto) { audioBloqueadoAuto = false; vidMp4.muted = false; }
          vidMp4.play().catch(function() {});
        } else {
          vidMp4.pause();
        }
        programarOcultadoHudVideo();
      };
      vidMp4.src = videoActual.video_url;
      mount.appendChild(vidMp4);
      if ($('videoCustomHud')) $('videoCustomHud').style.display = 'block';
      actualizarIconosHudVideo(vidMp4);
      programarOcultadoHudVideo();
      try {
        var pPlay = vidMp4.play();
        if (pPlay && typeof pPlay.catch === 'function') {
          pPlay.catch(function() {
            audioBloqueadoAuto = true;
            vidMp4.muted = true;
            actualizarIconosHudVideo(vidMp4);
            vidMp4.play().catch(function() {});
          });
        }
      } catch (e) {}
    } else if ((fuente === 'drive' || fuente === 'drive_iframe') && videoActual.driveId) {
      mount.style.backgroundImage = 'url("https://lh3.googleusercontent.com/d/' + encodeURIComponent(videoActual.driveId) + '=w600")';
      var ifrDr = document.createElement('iframe');
      ifrDr.id = 'videoIframe';
      ifrDr.loading = 'eager';
      ifrDr.setAttribute('fetchpriority', 'high');
      ifrDr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      ifrDr.allow = 'autoplay; fullscreen; encrypted-media';
      ifrDr.allowFullscreen = true;
      ifrDr.onload = ocultarHint;
      ifrDr.onerror = ocultarHint;
      ifrDr.src = 'https://drive.google.com/file/d/' + videoActual.driveId + '/preview';
      mount.appendChild(ifrDr);
    } else if (fuente === 'vimeo' && videoActual.vimeoId) {
      var ifrVim = document.createElement('iframe');
      ifrVim.id = 'videoIframe';
      ifrVim.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      ifrVim.allow = 'autoplay; fullscreen; picture-in-picture';
      ifrVim.allowFullscreen = true;
      ifrVim.onload = ocultarHint;
      ifrVim.src = 'https://player.vimeo.com/video/' + videoActual.vimeoId + '?autoplay=1&loop=1&muted=0&dnt=1&title=0&byline=0&portrait=0';
      mount.appendChild(ifrVim);
    } else if (videoActual.video_url) {
      var ifrExt = document.createElement('iframe');
      ifrExt.id = 'videoIframe';
      ifrExt.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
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

  function obtenerClaveTrofeosVistos(uid) {
    return 'cgm_seen_trophies_' + (uid || clienteActualId || 'local');
  }

  function leerMapaTrofeosVistos(uid) {
    try {
      var raw = global.localStorage.getItem(obtenerClaveTrofeosVistos(uid));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function guardarMapaTrofeosVistos(mapa, uid) {
    try {
      global.localStorage.setItem(obtenerClaveTrofeosVistos(uid), JSON.stringify(mapa));
    } catch (e) {}
  }

  function marcarTrofeoComoVisto(id, uid) {
    if (!id) return;
    var mapa = leerMapaTrofeosVistos(uid) || {};
    mapa[id] = true;
    guardarMapaTrofeosVistos(mapa, uid);
  }

  function verificarNuevoTrofeoCoachAlEntrar(trfCli, estadoAuth) {
    var uid = (estadoAuth && estadoAuth.perfil && estadoAuth.perfil.id) || clienteActualId;
    if (!uid || !trfCli) return false;
    var mapa = leerMapaTrofeosVistos(uid);
    var primeraVez = !mapa;
    if (!mapa) {
      mapa = {};
      (trfCli.desbloqueados || []).forEach(function(t) { mapa[t.id] = true; });
    }
    var pendienteCoach = null;
    var hace30Dias = Date.now() - (30 * 24 * 60 * 60 * 1000);
    (trfCli.premiosCoach || []).forEach(function(t) {
      if (mapa[t.id]) return;
      var esReciente = !primeraVez || !t.awardedAt || (new Date(t.awardedAt).getTime() >= hace30Dias);
      if (esReciente && !pendienteCoach) {
        pendienteCoach = t;
      }
      mapa[t.id] = true;
    });
    guardarMapaTrofeosVistos(mapa, uid);
    if (pendienteCoach && !($('trophyCelebrationModal') && $('trophyCelebrationModal').classList.contains('open'))) {
      setTimeout(function() {
        abrirCelebracionTrofeo(pendienteCoach, true, { closeText: 'Quitar' });
      }, 400);
      return true;
    }
    return false;
  }

  function obtenerMejorTrofeoActual(trfCli) {
    if (!trfCli || !Array.isArray(trfCli.todos) || trfCli.todos.length === 0) return null;
    var pesoTier = { leyenda: 5, diamante: 4, oro: 3, plata: 2, bronce: 1 };
    var mejor = null;
    var mejorScore = -1;
    trfCli.todos.forEach(function(t, idx) {
      var p = (pesoTier[t.tier] || 0) * 1000 + (t.origen === 'coach' ? 200 : 0) + idx;
      if (p >= mejorScore) {
        mejorScore = p;
        mejor = t;
      }
    });
    return mejor;
  }

  function obtenerClaveSaludoTrofeoSesion(uid) {
    return 'cgm_saludo_trofeo_visto_' + (uid || clienteActualId || 'local');
  }

  function saludoTrofeoYaMostradoEnSesion(uid) {
    if (saludoTrofeoMostrado) return true;
    try {
      return !!(global.sessionStorage && global.sessionStorage.getItem(obtenerClaveSaludoTrofeoSesion(uid)) === '1');
    } catch (e) {
      return false;
    }
  }

  function marcarSaludoTrofeoEnSesion(uid) {
    saludoTrofeoMostrado = true;
    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(obtenerClaveSaludoTrofeoSesion(uid), '1');
      }
    } catch (e) {}
  }

  function limpiarSaludoTrofeoEnSesion(uid) {
    saludoTrofeoMostrado = false;
    try {
      if (global.sessionStorage && uid) {
        global.sessionStorage.removeItem(obtenerClaveSaludoTrofeoSesion(uid));
      }
    } catch (e) {}
  }

  function mostrarSaludoTrofeoAlEntrar(trfCli, estadoAuth) {
    var uid = (estadoAuth && estadoAuth.perfil && estadoAuth.perfil.id) || clienteActualId;
    if (saludoTrofeoYaMostradoEnSesion(uid) || entrenoActivo || !trfCli) return;
    if ($('trophyCelebrationModal') && $('trophyCelebrationModal').classList.contains('open')) return;
    var actual = obtenerMejorTrofeoActual(trfCli);
    if (!actual) return;
    marcarSaludoTrofeoEnSesion(uid);
    var est = estadoAuth || (ClientCloud() ? ClientCloud().obtenerEstado() : null);
    var perfil = (est && est.perfil) || Storage.obtenerDatos().perfil || {};
    var nombre = String(perfil.displayName || perfil.username || '').trim().split(/\s+/)[0];
    var kicker = nombre
      ? ('¡FELICIDADES, ' + nombre.toUpperCase() + '! TU TROFEO ACTUAL')
      : '¡FELICIDADES! TU TROFEO ACTUAL';
    abrirCelebracionTrofeo(actual, actual.origen === 'coach', {
      kicker: kicker,
      closeText: 'Quitar',
      silencioso: true
    });
  }

  function obtenerResumenAtletaParaMedalla() {
    var est = ClientCloud() ? ClientCloud().obtenerEstado() : null;
    var datos = Storage.obtenerDatos();
    var perfil = (est && est.perfil) || datos.perfil || {};
    var hist = datos.historial || [];
    var racha = (Charts && Charts.calcularRachaSemanas) ? Charts.calcularRachaSemanas(hist) : 0;
    return {
      nombreAtleta: perfil.displayName || perfil.username || 'Atleta CGM',
      totalSesiones: hist.length,
      rachaSemanas: racha
    };
  }

  function construirTextoWhatsAppTrofeo(trf, meta) {
    if (!trf) return '';
    var m = meta || obtenerResumenAtletaParaMedalla();
    var lineas = [
      '*CGM PERFORMANCE · LOGRO DESBLOQUEADO*',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '🏅 *' + trf.nombre + '* _(Rango ' + (trf.rangoLabel || trf.tier) + ')_',
      '👤 Atleta: *' + m.nombreAtleta + '*',
      '🎯 Hito: ' + (trf.motivo || 'Constancia en la rutina'),
      '🔥 Constancia: ' + m.totalSesiones + ' entrenos · Racha ' + m.rachaSemanas + ' sem',
      '',
      '_«' + (trf.frase || 'La constancia siempre paga.') + '»_',
      '',
      '📲 Entrena en:',
      'https://cgmperformance.web.app/'
    ];
    return lineas.filter(function(l) { return l !== null && l !== undefined; }).join('\n');
  }

  function descargarDataUrl(dataUrl, fileName) {
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName || 'medalla-cgm.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function compartirODescargarMedalla(trf, soloDescargar, btnEl) {
    if (!trf || !Charts || !Charts.generarPosterTrofeoPNG) return;
    var txtOrig = btnEl ? btnEl.textContent : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = soloDescargar ? 'Guardando...' : 'Preparando medalla...';
    }
    try {
      var meta = obtenerResumenAtletaParaMedalla();
      var poster = await Charts.generarPosterTrofeoPNG(trf, meta);
      var texto = construirTextoWhatsAppTrofeo(trf, meta);

      if (soloDescargar) {
        descargarDataUrl(poster.dataUrl, poster.fileName);
        mostrarToast('Medalla PNG guardada en tu dispositivo');
        return;
      }

      var archivo = null;
      try {
        if (poster.blob && typeof File === 'function') {
          archivo = new File([poster.blob], poster.fileName, { type: 'image/png' });
        }
      } catch (eFile) {}

      if (archivo && navigator.share && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({
            files: [archivo],
            title: trf.nombre + ' · CGM Performance',
            text: texto
          });
          mostrarToast('¡Medalla compartida!');
          return;
        } catch (errShare) {
          if (errShare && errShare.name === 'AbortError') return;
        }
      }

      // Respaldo en ordenador / navegador sin Web Share de archivos:
      // descarga la imagen PNG de la medalla, copia el mensaje y abre WhatsApp
      descargarDataUrl(poster.dataUrl, poster.fileName);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).catch(function() {});
      }
      mostrarToast('Medalla descargada: adjúntala en el chat de WhatsApp');
      global.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener,noreferrer');
    } catch (err) {
      mostrarToast('No se pudo generar la medalla');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = txtOrig;
      }
    }
  }

  function animarEscenarioTrofeo(stageEl, conSonido) {
    if (!stageEl) return;
    stageEl.classList.remove('is-spinning-3d', 'is-bursting');
    void stageEl.offsetWidth;
    stageEl.classList.add('is-spinning-3d', 'is-bursting');
    if (conSonido) {
      AudioGym.destelloTrofeo();
      vibrar([20, 35, 30]);
    }
    clearTimeout(stageEl._animTimer);
    stageEl._animTimer = setTimeout(function() {
      stageEl.classList.remove('is-spinning-3d', 'is-bursting');
    }, 760);
  }

  function abrirModalInspeccionTrofeo(trf) {
    if (!trf || !Charts) return;
    trofeoInspeccionActual = trf;
    var desb = trf.desbloqueado !== false;
    var tier = trf.tier || 'oro';
    if ($('trophyInspectBox')) {
      $('trophyInspectBox').className = 'modal-content trophy-inspect-box tier-' + tier;
    }
    if ($('tiStageBtn')) {
      $('tiStageBtn').classList.toggle('is-locked-stage', !desb);
    }
    if ($('tiSvgMount')) {
      $('tiSvgMount').innerHTML = Charts.svgTrofeoPorTier(trf, 'trophy-svg-hero');
    }
    if ($('tiTierBadge')) $('tiTierBadge').textContent = 'Rango ' + (trf.rangoLabel || tier);
    if ($('tiStatusBadge')) {
      $('tiStatusBadge').textContent = desb ? (trf.origen === 'coach' ? 'Premio Especial del Coach' : 'Conquistado') : 'Por conquistar';
      $('tiStatusBadge').classList.toggle('is-locked', !desb);
    }
    if ($('tiTitle')) $('tiTitle').textContent = trf.nombre || 'Trofeo';
    if ($('tiReason')) $('tiReason').textContent = trf.motivo || '';
    if ($('tiProgressBarFill')) $('tiProgressBarFill').style.width = (desb ? 100 : (trf.progresoPct || 0)) + '%';
    if ($('tiProgressText')) $('tiProgressText').textContent = trf.progresoTexto || (desb ? '¡Conquistado!' : '');
    if ($('tiQuote')) $('tiQuote').textContent = '«' + (trf.frase || 'Cada entrenamiento cuenta.') + '»';
    if ($('btnTiCelebrate')) $('btnTiCelebrate').style.display = desb ? '' : 'none';
    if ($('btnTiSaveImg')) $('btnTiSaveImg').style.display = desb ? '' : 'none';
    if ($('btnTiShareWa')) $('btnTiShareWa').style.display = desb ? '' : 'none';
    if ($('trophyInspectModal')) $('trophyInspectModal').classList.add('open');
    if ($('tiStageBtn')) {
      setTimeout(function() { animarEscenarioTrofeo($('tiStageBtn'), false); }, 120);
    }
  }

  function cancelarAutoCierreTrofeo() {
    if (trofeoAutoCierreTimer) {
      clearTimeout(trofeoAutoCierreTimer);
      trofeoAutoCierreTimer = null;
    }
    if (trofeoCountdownInterval) {
      clearInterval(trofeoCountdownInterval);
      trofeoCountdownInterval = null;
    }
    if ($('tcAutoCloseWrap')) $('tcAutoCloseWrap').style.display = 'none';
    if ($('tcAutoCloseBar')) $('tcAutoCloseBar').classList.remove('is-running');
  }

  function cerrarCelebracionTrofeo() {
    cancelarAutoCierreTrofeo();
    if ($('trophyCelebrationModal')) $('trophyCelebrationModal').classList.remove('open');
  }

  function abrirCelebracionTrofeo(trf, esDelCoach, opciones) {
    if (!trf || !Charts) return;
    var opts = opciones || {};
    cancelarAutoCierreTrofeo();
    trofeoCelebrandoActual = trf;
    var tier = trf.tier || 'oro';
    if ($('trophyCelebrationBox')) {
      $('trophyCelebrationBox').className = 'modal-content trophy-celebration-box tier-' + tier;
    }
    if ($('tcKicker')) {
      $('tcKicker').textContent = opts.kicker || (esDelCoach ? '¡RECONOCIMIENTO DE TU ENTRENADOR!' : '¡NUEVO TROFEO DESBLOQUEADO!');
    }
    if ($('tcSvgMount')) {
      $('tcSvgMount').innerHTML = Charts.svgTrofeoPorTier(trf, 'trophy-svg-hero');
    }
    if ($('tcTierBadge')) $('tcTierBadge').textContent = 'Rango ' + (trf.rangoLabel || tier);
    if ($('tcTitle')) $('tcTitle').textContent = trf.nombre || 'Trofeo';
    if ($('tcReason')) $('tcReason').textContent = trf.motivo || '';
    if ($('tcQuote')) $('tcQuote').textContent = '«' + (trf.frase || 'La constancia siempre paga.') + '»';
    if ($('btnCloseTrophyCelebration')) {
      $('btnCloseTrophyCelebration').textContent = opts.closeText || (opts.autoCloseMs ? 'Quitar' : '¡A por el siguiente!');
    }
    if ($('trophyCelebrationModal')) $('trophyCelebrationModal').classList.add('open');

    if ($('tcStageBtn')) {
      $('tcStageBtn').classList.remove('is-bursting');
      void $('tcStageBtn').offsetWidth;
      $('tcStageBtn').classList.add('is-bursting');
    }
    if (!opts.silencioso) {
      AudioGym.fanfarriaTrofeo();
      vibrar([45, 55, 45, 55, 160]);
    }
    lanzarConfeti(tier);

    if (opts.autoCloseMs && opts.autoCloseMs > 0) {
      var segsRest = Math.max(1, Math.ceil(opts.autoCloseMs / 1000));
      if ($('tcAutoCloseWrap')) $('tcAutoCloseWrap').style.display = 'block';
      if ($('tcAutoCloseNotice')) $('tcAutoCloseNotice').textContent = 'Se quita automáticamente en ' + segsRest + 's';
      if ($('tcAutoCloseBar')) {
        $('tcAutoCloseBar').classList.remove('is-running');
        void $('tcAutoCloseBar').offsetWidth;
        $('tcAutoCloseBar').style.animationDuration = (opts.autoCloseMs / 1000) + 's';
        $('tcAutoCloseBar').classList.add('is-running');
      }
      trofeoCountdownInterval = setInterval(function() {
        segsRest -= 1;
        if (segsRest <= 0) {
          clearInterval(trofeoCountdownInterval);
          trofeoCountdownInterval = null;
          return;
        }
        if ($('tcAutoCloseNotice')) $('tcAutoCloseNotice').textContent = 'Se quita automáticamente en ' + segsRest + 's';
      }, 1000);
      trofeoAutoCierreTimer = setTimeout(function() {
        cerrarCelebracionTrofeo();
      }, opts.autoCloseMs);
    }
  }

  function lanzarConfeti(tier) {
    var canvas = $('confettiCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    canvas.width = global.innerWidth;
    canvas.height = global.innerHeight;
    var pzas = [];
    var paletas = {
      leyenda: ['#c084fc', '#e9d5ff', '#f6dc92', '#dfb85b', '#ffffff'],
      diamante: ['#38bdf8', '#bae6fd', '#f6dc92', '#e0f2fe', '#ffffff'],
      oro: ['#facc15', '#fef08a', '#dfb85b', '#ca8a04', '#ffffff'],
      plata: ['#e2e8f0', '#94a3b8', '#ffffff', '#cbd5e1', '#dfb85b'],
      bronce: ['#f59e0b', '#fed7aa', '#b45309', '#dfb85b', '#ffffff']
    };
    var cols = (tier && paletas[tier]) ? paletas[tier] : ['#dfb85b', '#f3d689', '#c69a38', '#22c55e', '#ffffff'];
    var totalPiezas = tier ? 85 : 65;
    for (var i = 0; i < totalPiezas; i++) {
      pzas.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 5.5,
        vy: 3 + Math.random() * 5.5,
        size: 5 + Math.random() * 5.5,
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

  // ===========================================================================
  // REGISTRO DE EVENTOS DE CLIENTE Y PWA
  // ===========================================================================
  function registrarEventosCliente() {
    // Mostrar/ocultar contraseña en login cliente
    escuchar($('btnToggleClientPass'), 'click', function() {
      var inp = $('clientPasswordInput');
      var btn = $('btnToggleClientPass');
      if (!inp || !btn) return;
      var esPass = inp.type === 'password';
      inp.type = esPass ? 'text' : 'password';
      btn.setAttribute('aria-pressed', esPass ? 'true' : 'false');
      btn.textContent = esPass ? 'Ocultar' : 'Ver';
    });

    // Login cliente (solo nombre de usuario + contraseña + timeout 10s + reintentar + WhatsApp olvidé clave)
    var enfocarBotonLoginMovil = function() {
      setTimeout(function() {
        var submitBtn = $('btnClientLoginSubmit');
        if (submitBtn && submitBtn.scrollIntoView) {
          try { submitBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
      }, 300);
    };
    escuchar($('clientUsernameInput'), 'focus', enfocarBotonLoginMovil);
    escuchar($('clientPasswordInput'), 'focus', enfocarBotonLoginMovil);

    escuchar($('clientLoginForm'), 'submit', async function(e) {
      e.preventDefault();
      var usuario = ($('clientUsernameInput') && $('clientUsernameInput').value || '').trim();
      var pass = ($('clientPasswordInput') && $('clientPasswordInput').value) || '';
      var errBox = $('clientLoginErrorBox');
      var errActions = $('clientLoginErrorActions');
      var retryBtn = $('btnRetryClientLogin');
      var forgotLink = $('clientForgotPassLink');
      var btn = $('btnClientLoginSubmit');
      if (errBox) errBox.style.display = 'none';
      if (errActions) errActions.style.display = 'none';
      if (retryBtn) retryBtn.style.display = 'none';
      if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }
      var redirigiendo = false;
      var timeoutLoginId = null;
      try {
        var resLogin = await Promise.race([
          ClientCloud().loginConUsuario(usuario, pass),
          new Promise(function(_, reject) {
            timeoutLoginId = setTimeout(function() {
              reject(new Error('auth/timeout'));
            }, 10000);
          })
        ]);
        if (resLogin && resLogin.redirigiendoAdmin) {
          redirigiendo = true;
          if (btn) btn.textContent = 'Abriendo panel...';
        }
      } catch (err) {
        var errMsg = (err && err.message) ? String(err.message) : '';
        var esRedOTimeout = errMsg.indexOf('auth/timeout') !== -1 || errMsg.indexOf('auth/network-request-failed') !== -1;
        if (errBox) {
          errBox.style.display = 'block';
          errBox.textContent = traducirErrorLogin(err);
        }
        if (errActions) errActions.style.display = 'flex';
        if (retryBtn) retryBtn.style.display = esRedOTimeout ? 'inline-flex' : 'none';
        if (forgotLink) forgotLink.href = construirUrlOlvidoPass();
      } finally {
        if (timeoutLoginId) { clearTimeout(timeoutLoginId); timeoutLoginId = null; }
        if (btn && !redirigiendo) { btn.disabled = false; btn.textContent = 'Entrar a mi rutina'; }
      }
    });

    escuchar($('btnRetryClientLogin'), 'click', function() {
      var form = $('clientLoginForm');
      if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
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

    // Cabecera y Modo Claro / Oscuro
    escuchar($('themeToggleBtn'), 'click', function() {
      var sig = obtenerTemaActual() === 'light' ? 'dark' : 'light';
      aplicarTemaVisual(sig);
      vibrar([15]);
      mostrarToast(sig === 'light' ? 'Modo claro activado' : 'Modo oscuro activado');
    });
    escuchar($('settingLightTheme'), 'change', function(e) {
      aplicarTemaVisual(e.target.checked ? 'light' : 'dark');
      vibrar([15]);
    });
    escuchar($('soundToggleBtn'), 'click', function() {
      var d = Storage.obtenerDatos();
      d.ajustes.sonidoActivado = !d.ajustes.sonidoActivado;
      Storage.guardarDatos(d);
      refrescarTodaLaAppCliente();
      vibrar([15]);
      mostrarToast(d.ajustes.sonidoActivado ? 'Sonido activado' : 'Sonido silenciado');
    });
    escuchar($('quickTimerBtn'), 'click', function() { vibrar([15]); abrirCronoRapido(null, false); });
    escuchar($('wakeLockBtn'), 'click', function() {
      establecerWakeLock(!bloqueoPantalla && !Storage.obtenerDatos().ajustes.pantallaSiempreEncendida, false);
    });
    escuchar($('settingWakeLock'), 'change', function(e) {
      establecerWakeLock(e.target.checked, false);
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible' && Storage.obtenerDatos().ajustes.pantallaSiempreEncendida && !bloqueoPantalla) {
          establecerWakeLock(true, true);
        }
      });
    }

    // Entrenamiento activo (arriba y al final del entreno) con confirmación rápida
    var abrirModalSalirEntreno = function() {
      vibrar([15]);
      if ($('cancelWorkoutConfirmModal')) $('cancelWorkoutConfirmModal').classList.add('open');
    };
    var cerrarModalSalirEntreno = function() {
      if ($('cancelWorkoutConfirmModal')) $('cancelWorkoutConfirmModal').classList.remove('open');
    };
    escuchar($('btnCancelActiveWorkout'), 'click', abrirModalSalirEntreno);
    escuchar($('btnCancelActiveWorkoutBottom'), 'click', abrirModalSalirEntreno);
    escuchar($('closeCancelWorkoutConfirmBtn'), 'click', cerrarModalSalirEntreno);
    escuchar($('keepTrainingConfirmBtn'), 'click', cerrarModalSalirEntreno);
    escuchar($('cancelWorkoutConfirmModal'), 'click', function(ev) {
      if (ev.target === $('cancelWorkoutConfirmModal')) cerrarModalSalirEntreno();
    });
    escuchar($('confirmCancelWorkoutBtn'), 'click', function() {
      cerrarModalSalirEntreno();
      cerrarVistaEntrenoActivo();
    });
    escuchar($('btnFinishActiveWorkout'), 'click', function() { vibrar([15]); finalizarEntrenamiento(); });
    escuchar($('btnFinishActiveWorkoutBottom'), 'click', function() { vibrar([15]); finalizarEntrenamiento(); });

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
      if (document.body) document.body.classList.remove('rest-timer-active');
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
    escuchar($('keypadDrop20Btn'), 'click', function() {
      if (keypadActivo.exIdx === null || !entrenoActivo) return;
      var ex = entrenoActivo.ejercicios[keypadActivo.exIdx];
      var sIdx = keypadActivo.sIdx;
      var s = ex && ex.series[sIdx];
      if (!s) return;
      var ref = parseFloat(s.peso || s.pesoAnterior || 0) || 0;
      for (var p = sIdx - 1; p >= 0; p--) {
        var prevS = ex.series[p];
        if (prevS && prevS.tipo !== 'calentamiento' && prevS.tipo !== 'descarga') {
          var wPrev = parseFloat(prevS.peso || prevS.pesoAnterior || 0);
          if (!isNaN(wPrev) && wPrev > 0) { ref = wPrev; break; }
        }
      }
      if (ref <= 0) return mostrarToast('Introduce primero el peso de tu serie fuerte');
      var descVal = Math.round((ref * 0.8) / 2.5) * 2.5;
      s.peso = String(descVal);
      keypadActivo.buffer = '';
      seleccionarCampoKeypad('peso');
      actualizarPantallaKeypad();
      dibujarEjerciciosActivos();
      vibrar([20]);
      mostrarToast('Calculado −20 %: ' + descVal + ' kg');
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
    escuchar($('keypadTargetRepsBtn'), 'click', function() {
      var valSug = parseInt($('keypadTargetRepsBtn') && $('keypadTargetRepsBtn').dataset.repSet, 10);
      if (!isNaN(valSug) && valSug > 0) aplicarRepsKeypad(valSug, 0);
    });
    document.querySelectorAll('#keypadRepsSteppers .keypad-preset-rep').forEach(function(b) {
      if (b.id === 'keypadTargetRepsBtn') return;
      b.addEventListener('click', function() { aplicarRepsKeypad(parseInt(b.dataset.repSet, 10), 0); });
    });

    // Progreso y filtros rápidos de gráfica
    escuchar($('progressExerciseSelect'), 'change', function() {
      if (Charts) Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', $('progressExerciseSelect').value, Storage.obtenerDatos().historial || [], rangoGraficaDias);
    });
    document.querySelectorAll('#progressRangeFilters .range-filter-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        document.querySelectorAll('#progressRangeFilters .range-filter-btn').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        rangoGraficaDias = parseInt(btn.dataset.days, 10) || 0;
        vibrar([15]);
        if (Charts && $('progressExerciseSelect')) {
          Charts.renderizarGraficaProgresionEjercicio('exerciseChartContainer', $('progressExerciseSelect').value, Storage.obtenerDatos().historial || [], rangoGraficaDias);
        }
      });
    });
    // Modal confirmar eliminación de sesión
    escuchar($('closeDeleteSessionBtn'), 'click', function() { sesionParaEliminarId = null; $('deleteSessionModal').classList.remove('open'); });
    escuchar($('cancelDeleteSessionBtn'), 'click', function() { sesionParaEliminarId = null; $('deleteSessionModal').classList.remove('open'); });
    escuchar($('confirmDeleteSessionBtn'), 'click', confirmarEliminarSesion);
    escuchar($('deleteSessionModal'), 'click', function(e) {
      if (e.target === $('deleteSessionModal')) { sesionParaEliminarId = null; $('deleteSessionModal').classList.remove('open'); }
    });
    // Controles minimalistas inferiores de vídeo MP4
    escuchar($('videoHudPlayBtn'), 'click', function(e) {
      e.stopPropagation();
      var v = document.getElementById('videoNativePlayer');
      if (!v) return;
      if (v.paused) v.play().catch(function() {});
      else v.pause();
      programarOcultadoHudVideo();
    });
    escuchar($('videoHudMuteBtn'), 'click', function(e) {
      e.stopPropagation();
      var v = document.getElementById('videoNativePlayer');
      if (!v) return;
      v.muted = !v.muted;
      actualizarIconosHudVideo(v);
      programarOcultadoHudVideo();
    });
    escuchar($('videoHudProgressTrack'), 'click', function(e) {
      e.stopPropagation();
      var v = document.getElementById('videoNativePlayer');
      var tr = $('videoHudProgressTrack');
      if (!v || !tr || !v.duration) return;
      var rect = tr.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
      v.currentTime = ratio * v.duration;
      programarOcultadoHudVideo();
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
      if (ClientCloud() && ClientCloud().guardarMetricasCliente) {
        ClientCloud().guardarMetricasCliente(d.pesosCorporales, d.notasEjercicios || {}).catch(function() {});
      }
      $('bodyWeightInput').value = '';
      renderizarPestanaProgreso();
      mostrarToast('Peso apuntado: ' + vLimpio + ' kg');
    });

    // Catálogo Vídeos (solo lectura)
    escuchar($('catalogSearchInput'), 'input', renderizarCatalogoVideos);
    escuchar($('catalogGroupSelect'), 'change', renderizarCatalogoVideos);

    // Utilidades y Planificador CGM
    ['onermWeightInput', 'onermRepsInput'].forEach(function(id) {
      escuchar($(id), 'input', actualizarCalculadoras);
      escuchar($(id), 'change', actualizarCalculadoras);
    });
    document.querySelectorAll('.qt-launch-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        vibrar([15]);
        abrirCronoRapido(parseInt(btn.dataset.qtSecs, 10) || 0, true);
      });
    });

    // Cronómetro Rápido (Modal)
    escuchar($('closeQuickTimerBtn'), 'click', function() { $('quickTimerModal').classList.remove('open'); });
    escuchar($('quickTimerModal'), 'click', function(e) {
      if (e.target === $('quickTimerModal')) $('quickTimerModal').classList.remove('open');
    });
    escuchar($('qtModeCountdown'), 'click', function() {
      detenerCronoLibre();
      cronoLibre.modo = 'countdown';
      cronoLibre.segundos = cronoLibre.objetivoSegs;
      actualizarUiCronoLibre();
    });
    escuchar($('qtModeStopwatch'), 'click', function() {
      detenerCronoLibre();
      cronoLibre.modo = 'stopwatch';
      cronoLibre.segundos = 0;
      actualizarUiCronoLibre();
    });
    document.querySelectorAll('.qt-preset-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        detenerCronoLibre();
        cronoLibre.modo = 'countdown';
        cronoLibre.objetivoSegs = parseInt(btn.dataset.qtPreset, 10) || 45;
        cronoLibre.segundos = cronoLibre.objetivoSegs;
        actualizarUiCronoLibre();
      });
    });
    escuchar($('qtStartPauseBtn'), 'click', alternarCronoLibre);
    escuchar($('qtResetBtn'), 'click', function() {
      detenerCronoLibre();
      cronoLibre.segundos = cronoLibre.modo === 'countdown' ? cronoLibre.objetivoSegs : 0;
      actualizarUiCronoLibre();
    });

    // Modales Fin de Entreno, Vídeo, Tipo Serie, Guía Instalación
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

    escuchar($('btnOpenInstallGuide'), 'click', function() {
      if (peticionPWA) {
        peticionPWA.prompt();
        peticionPWA.userChoice.then(function() { peticionPWA = null; if ($('pwaBanner')) $('pwaBanner').classList.remove('show'); });
      } else {
        $('installGuideModal').classList.add('open');
      }
    });
    escuchar($('btnOpenInstallGuideLogin'), 'click', function() { $('installGuideModal').classList.add('open'); });
    escuchar($('pwaBannerCloseBtn'), 'click', function() {
      if ($('pwaBanner')) $('pwaBanner').classList.remove('show');
      try { global.localStorage.setItem('cgm_pwa_banner_hidden', '1'); } catch (e) {}
    });
    escuchar($('closeInstallGuideBtn'), 'click', function() { $('installGuideModal').classList.remove('open'); });
    escuchar($('btnCloseInstallGuideFooter'), 'click', function() { $('installGuideModal').classList.remove('open'); });

    escuchar($('closeVideoModalBtn'), 'click', cerrarModalVideo);
    escuchar($('videoModal'), 'click', function(e) {
      if (e.target === $('videoModal')) cerrarModalVideo();
    });
    escuchar($('closeExHistoryBtn'), 'click', function() { $('exHistoryModal').classList.remove('open'); });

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
      if (e.target.checked) {
        if ('vibrate' in navigator) vibrar([30]);
        else mostrarToast('Preferencia guardada (este navegador no soporta vibración)');
      }
    });
    escuchar($('settingDefaultRest'), 'change', function(e) {
      var d = Storage.obtenerDatos(); d.ajustes.descansoDefectoSegs = Math.max(15, parseInt(e.target.value, 10) || 90); Storage.guardarDatos(d);
    });

    // Protección visual anti-descarga y anti-menú contextual sobre el visor de vídeos
    escuchar($('videoModal'), 'contextmenu', function(e) { e.preventDefault(); });
    escuchar($('videoPlayerMount'), 'dragstart', function(e) { e.preventDefault(); });

    // Modales épicos de trofeos
    escuchar($('closeTrophyInspectBtn'), 'click', function() { if ($('trophyInspectModal')) $('trophyInspectModal').classList.remove('open'); });
    escuchar($('btnCloseTrophyInspectFooter'), 'click', function() { if ($('trophyInspectModal')) $('trophyInspectModal').classList.remove('open'); });
    escuchar($('trophyInspectModal'), 'click', function(e) { if (e.target === $('trophyInspectModal')) $('trophyInspectModal').classList.remove('open'); });
    escuchar($('tiStageBtn'), 'click', function() { animarEscenarioTrofeo($('tiStageBtn'), true); });
    escuchar($('btnTiCelebrate'), 'click', function() {
      if ($('trophyInspectModal')) $('trophyInspectModal').classList.remove('open');
      if (trofeoInspeccionActual) abrirCelebracionTrofeo(trofeoInspeccionActual, trofeoInspeccionActual.origen === 'coach');
    });
    escuchar($('btnTiShareWa'), 'click', function() {
      if (trofeoInspeccionActual) compartirODescargarMedalla(trofeoInspeccionActual, false, $('btnTiShareWa'));
    });
    escuchar($('btnTiSaveImg'), 'click', function() {
      if (trofeoInspeccionActual) compartirODescargarMedalla(trofeoInspeccionActual, true, $('btnTiSaveImg'));
    });

    escuchar($('trophyCelebrationBox'), 'pointerdown', cancelarAutoCierreTrofeo);
    escuchar($('closeTrophyCelebrationBtn'), 'click', function() { cerrarCelebracionTrofeo(); });
    escuchar($('btnCloseTrophyCelebration'), 'click', function() { cerrarCelebracionTrofeo(); });
    escuchar($('trophyCelebrationModal'), 'click', function(e) { if (e.target === $('trophyCelebrationModal')) cerrarCelebracionTrofeo(); });
    escuchar($('tcStageBtn'), 'click', function() {
      cancelarAutoCierreTrofeo();
      animarEscenarioTrofeo($('tcStageBtn'), true);
    });
    escuchar($('btnTcReplay'), 'click', function() {
      if (trofeoCelebrandoActual) abrirCelebracionTrofeo(trofeoCelebrandoActual, trofeoCelebrandoActual.origen === 'coach');
    });
    escuchar($('btnTcShareWa'), 'click', function() {
      cancelarAutoCierreTrofeo();
      if (trofeoCelebrandoActual) compartirODescargarMedalla(trofeoCelebrandoActual, false, $('btnTcShareWa'));
    });
    escuchar($('btnTcSaveImg'), 'click', function() {
      cancelarAutoCierreTrofeo();
      if (trofeoCelebrandoActual) compartirODescargarMedalla(trofeoCelebrandoActual, true, $('btnTcSaveImg'));
    });
    escuchar($('wcTrophyBox'), 'click', function() {
      if (trofeoRecienDesbloqueado) abrirCelebracionTrofeo(trofeoRecienDesbloqueado, false);
    });

    // Service Worker & PWA install banner
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js?v=77').then(function(reg) {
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

    var bannerOculto = false;
    try { bannerOculto = global.localStorage.getItem('cgm_pwa_banner_hidden') === '1'; } catch (e) {}
    var esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    var esStandalone = (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) || global.navigator.standalone;
    if (esIOS && !esStandalone && !bannerOculto && $('pwaBanner')) {
      if ($('pwaBannerTitle')) $('pwaBannerTitle').textContent = 'Pon CGM Performance en tu iPhone';
      if ($('pwaBannerSub')) $('pwaBannerSub').textContent = 'Toca aquí para ver los 3 pasos rápidos';
      if ($('pwaInstallBtn')) $('pwaInstallBtn').textContent = 'Ver cómo';
      $('pwaBanner').classList.add('show');
    }
    global.addEventListener('beforeinstallprompt', function(e) {
      e.preventDefault(); peticionPWA = e;
      if (!esStandalone && !bannerOculto && $('pwaBanner')) $('pwaBanner').classList.add('show');
    });
    global.addEventListener('appinstalled', function() {
      peticionPWA = null;
      if ($('pwaBanner')) $('pwaBanner').classList.remove('show');
      mostrarToast('¡CGM Performance instalada en tu móvil!');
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
    registrarEventosDietaCliente();
  }

  async function iniciarAppCliente() {
    aplicarTemaVisual(obtenerTemaActual());
    registrarEventosCliente();
    actualizarCalculadoras();

    try {
      var idGuardado = localStorage.getItem('cgm_last_client_id');
      var esPreview = String(global.location.search || '').indexOf('vista=') !== -1;
      if (idGuardado && !esPreview && Storage) {
        Storage.establecerClienteActivo(idGuardado);
        var cachePrev = Storage.obtenerDatos();
        if (cachePrev && cachePrev.perfil && (cachePrev.rutinaActiva || (cachePrev.historial && cachePrev.historial.length > 0))) {
          if (Array.isArray(cachePrev.ejerciciosNube) && cachePrev.ejerciciosNube.length > 0) {
            global.CGM_CUSTOM_EXERCISES = cachePrev.ejerciciosNube;
          }
          actualizarVistaPorEstadoAuth({
            cargando: false,
            autenticado: true,
            clientId: idGuardado,
            perfil: cachePrev.perfil,
            rutinaAsignada: cachePrev.rutinaActiva,
            errorMensaje: null
          });
        }
      }
    } catch (e) {}

    var c = await esperarModuloCliente();
    if (!c) {
      quitarSplashRestauracion();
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
    if (c.alCambiarDieta) {
      c.alCambiarDieta(function(dietaActualizada) {
        if (dietaActualizada && dietaActualizada.leidoPorUsuario === false) {
          dietaBannerCerrado = false;
          mostrarToast('¡Tu entrenador ha actualizado tu dieta!');
        }
        renderizarPestanaDieta(c.obtenerEstado());
      });
    }
    actualizarVistaPorEstadoAuth(c.obtenerEstado());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarAppCliente);
  } else {
    iniciarAppCliente();
  }
})(window);
