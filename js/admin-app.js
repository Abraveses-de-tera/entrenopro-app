// =============================================================================
// CGM PERFORMANCE · PANEL DE ADMINISTRACIÓN (COACH / RBAC)
// Completamente separado de la App de Cliente (index.html).
// =============================================================================

(function(global) {
  'use strict';

  var DB = global.ENTRENO_DB;
  var PdfParser = global.ENTRENO_PDF_PARSER;

  var CLAVE_SINONIMOS_PDF = 'cgm_admin_sinonimos_pdf_v1';
  var CLAVE_WA_ADMIN = 'cgm_admin_wa_v1';
  var sinonimosNubeCache = {};
  var logsSuscripcionActiva = false;

  // Exponer sinónimos aprendidos (local + nube Firestore) para pdf-parser.js sin tocar cliente
  function obtenerSinonimosPdfAdmin() {
    var locales = {};
    try {
      var raw = global.localStorage.getItem(CLAVE_SINONIMOS_PDF);
      locales = raw ? JSON.parse(raw) : {};
    } catch (e) {
      locales = {};
    }
    return Object.assign({}, sinonimosNubeCache, locales);
  }

  function guardarSinonimoPdfAdmin(textoPdf, dbId) {
    if (!textoPdf || !dbId || !DB) return;
    try {
      var norm = DB.normalizar(textoPdf);
      if (!norm) return;
      var mapa = obtenerSinonimosPdfAdmin();
      mapa[norm] = dbId;
      sinonimosNubeCache[norm] = dbId;
      global.localStorage.setItem(CLAVE_SINONIMOS_PDF, JSON.stringify(mapa));
      var c = AdminCloud();
      if (c && c.guardarConfigAdmin && c.obtenerEstado().esAdminVerificado) {
        c.guardarConfigAdmin({ synonyms: mapa, trainerWhatsapp: obtenerWaAdmin() }).catch(function() {});
      }
    } catch (e) {}
  }

  global.CGM_ADMIN_SYNONYMS = obtenerSinonimosPdfAdmin;

  function obtenerWaAdmin() {
    try {
      return String(global.localStorage.getItem(CLAVE_WA_ADMIN) || '').replace(/[^0-9]/g, '');
    } catch (e) {
      return '';
    }
  }

  function guardarWaAdmin(tel) {
    try {
      global.localStorage.setItem(CLAVE_WA_ADMIN, String(tel || '').replace(/[^0-9]/g, ''));
    } catch (e) {}
  }

  function AdminCloud() {
    return global.CGM_FIREBASE_ADMIN || null;
  }

  var Utils = global.CGM_UTILS || {};
  var $ = Utils.$ || function(id) { return document.getElementById(id); };
  var escuchar = Utils.escuchar || function(el, ev, fn) { if (el) el.addEventListener(ev, fn); };
  var escaparHTML = Utils.escaparHTML || function(str) { return String(str || ''); };
  var mostrarToast = Utils.mostrarToast || function() {};
  var formatearFechaCorta = Utils.formatearFechaCorta || function(iso) { return String(iso || ''); };

  function construirUrlWhatsApp(texto, telefono) {
    var tel = telefono ? String(telefono).replace(/[^0-9]/g, '') : '';
    return (tel ? ('https://wa.me/' + tel) : 'https://wa.me/') + '?text=' + encodeURIComponent(texto || '');
  }

  var vistaCompactaClientes = false;
  try { vistaCompactaClientes = global.localStorage.getItem('cgm_admin_compact_view') === '1'; } catch (e) {}
  var clientePremiandoId = null;

  var SVG = {
    copy: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    trash: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    whatsapp: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    play: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    trophy: '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>'
  };

  // Estado local del panel admin
  var clientesCache = [];
  var asignacionesCache = [];
  var rutinasMaestrasCache = [];
  var logsRecientesCache = [];
  var ejerciciosNubeCache = [];
  var metricasClientesCache = {};
  var dietasCache = {};
  var dietasPlantillasCache = [];
  var dietaPlantillaEditandoId = null;
  var dietaClienteActualId = null;
  var dietaEnEdicion = null;
  var dietaHistorialCache = [];
  var historialClienteActualCharts = [];
  var pesosClienteActualCharts = [];
  var adminHistoryRangoDias = 0;

  function capitalizarNombre(str) {
    var limpio = String(str || '').trim();
    if (!limpio) return '';
    return limpio.replace(/\S+/g, function(w) {
      return w.charAt(0).toLocaleUpperCase('es-ES') + w.slice(1);
    });
  }

  function formatearTituloRutinaConDias(titulo, numDias) {
    var base = String(titulo || 'Rutina').trim();
    if (!numDias || numDias <= 0) return base;
    if (/\(\s*\d+\s*d[ií]as?\s*\)|\b\d+\s*d[ií]as?\b/i.test(base)) return base;
    return base + ' (' + numDias + (numDias === 1 ? ' día)' : ' días)');
  }

  function contarSemanasUnicas(sesiones) {
    var mapa = {};
    var total = 0;
    for (var i = 0; i < (sesiones || []).length; i++) {
      var raw = sesiones[i] && (sesiones[i].date || sesiones[i].fecha);
      if (!raw) continue;
      var f = new Date(raw);
      if (isNaN(f.getTime())) continue;
      var day = (f.getDay() + 6) % 7;
      var lun = new Date(f.getFullYear(), f.getMonth(), f.getDate() - day);
      var k = lun.getFullYear() + '-' + (lun.getMonth() + 1) + '-' + lun.getDate();
      if (!mapa[k]) { mapa[k] = true; total++; }
    }
    return total;
  }

  var clienteEditandoId = null;
  var clienteResetPassId = null;
  var clienteAsignandoId = null;

  // Contexto del constructor:
  // modo: 'master' (guardar en routines) | 'client_direct' (guardar en client_routines) | 'client_assign' (asignar nueva a cliente)
  var builderContext = { modo: 'master', clientId: null, assignmentId: null };
  var rutinaEnConstruccion = null;
  var destinoPicker = { modo: 'builder', dayIdx: 0, exIdx: 0 };
  var pdfDestinoClienteId = null;
  var historialClienteWaTexto = '';
  var editandoEjercicioCatalogo = null;

  function traducirErrorFirebase(err) {
    var msg = (err && err.message) ? String(err.message) : 'Error inesperado';
    if (msg.indexOf('auth/invalid-credential') !== -1 || msg.indexOf('auth/wrong-password') !== -1 || msg.indexOf('auth/user-not-found') !== -1) {
      return 'Correo o contraseña incorrectos.';
    }
    if (msg.indexOf('auth/too-many-requests') !== -1) {
      return 'Demasiados intentos seguidos. Espera unos segundos e inténtalo de nuevo.';
    }
    if (msg.indexOf('auth/weak-password') !== -1) {
      return 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (msg.indexOf('permission-denied') !== -1 || msg.indexOf('Missing or insufficient permissions') !== -1) {
      return 'Permiso denegado en Firestore. Verifica que tu cuenta tiene rol de administrador.';
    }
    return msg;
  }

  function sugerirUsernameDesdeNombre(nombre) {
    return String(nombre || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 16);
  }

  function generarClaveLegible() {
    var chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    var res = 'cgm';
    for (var i = 0; i < 5; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return res;
  }

  function obtenerUrlAppCliente() {
    try {
      return new URL('./', global.location.href).href;
    } catch (e) {
      return 'https://cgmperformance.web.app/';
    }
  }

  function construirTextoWhatsAppRutina(cl, asig) {
    var url = obtenerUrlAppCliente();
    var nombre = (cl && (cl.displayName || cl.username)) || 'atleta';
    var usuario = (cl && (cl.username || cl.id)) || '';
    var lineas = [
      '*CGM PERFORMANCE · CARLOS GRAÑA*',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '¡Hola, *' + nombre + '*!',
      'Tu planificación personalizada ya está activa y lista para entrenar.',
      '',
      '▸ *Plan asignado:* ' + (asig && asig.titulo ? asig.titulo : 'Tu rutina activa'),
      '▸ *Acceso a tu App:* ' + url,
      '',
      '*Tus credenciales privadas*',
      '• *Usuario:* `' + usuario + '`',
      '• *Contraseña inicial:* igual que el nombre (`' + usuario + '`)',
      '',
      '_Te recomendamos personalizar tu clave al entrar en_ *Cuenta > Cambiar mi contraseña*.',
      '_Consejo: guarda la web en tu pantalla de inicio para usarla como app en el gimnasio._'
    ];

    return lineas.join('\n');
  }

  function actualizarEnlaceWhatsAppRutina() {
    var tel = $('waRoutinePhoneInput') ? $('waRoutinePhoneInput').value : '';
    var texto = ($('waRoutinePreviewTextarea') && $('waRoutinePreviewTextarea').value) || '';
    var btn = $('btnSendRoutineWhatsApp');
    if (btn) btn.href = construirUrlWhatsApp(texto, tel);
  }

  function abrirModalWhatsAppRutina(cl, asig) {
    if (!cl || !asig) return;
    if ($('waRoutineModalTitle')) $('waRoutineModalTitle').textContent = 'Enviar rutina a ' + (cl.displayName || cl.username);
    if ($('waRoutinePhoneInput')) {
      $('waRoutinePhoneInput').value = String(cl.clientPhone || '').replace(/[^0-9]/g, '');
    }
    if ($('waRoutinePreviewTextarea')) {
      $('waRoutinePreviewTextarea').value = construirTextoWhatsAppRutina(cl, asig);
    }
    actualizarEnlaceWhatsAppRutina();
    if ($('shareRoutineWhatsAppModal')) $('shareRoutineWhatsAppModal').classList.add('open');
  }

  function abrirModalCredenciales(nombre, username, password, tituloRutina) {
    var url = obtenerUrlAppCliente();
    var texto = [
      '*CGM PERFORMANCE · CARLOS GRAÑA*',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '¡Hola, *' + (nombre || username) + '*!',
      'Ya tienes listo tu acceso privado a tu portal de entrenamiento.',
      '',
      tituloRutina ? ('▸ *Plan asignado:* ' + tituloRutina) : '',
      '▸ *Acceso a tu App:* ' + url,
      '',
      '*Tus credenciales privadas*',
      '• *Usuario:* `' + username + '`',
      '• *Contraseña:* `' + password + '`',
      '',
      '_Puedes cambiar tu clave cuando quieras en_ *Cuenta > Cambiar mi contraseña*.'
    ].filter(Boolean).join('\n');

    if ($('credModalTitle')) $('credModalTitle').textContent = 'Acceso de ' + (nombre || username);
    if ($('credShareTextarea')) $('credShareTextarea').value = texto;
    if ($('btnSendCredWhatsApp')) {
      $('btnSendCredWhatsApp').href = construirUrlWhatsApp(texto);
    }
    if ($('clientCredentialsModal')) $('clientCredentialsModal').classList.add('open');
  }

  function cambiarPestanaAdmin(tabId) {
    var btns = document.querySelectorAll('.admin-nav-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].dataset.adminTab === tabId);
    }
    var vistas = document.querySelectorAll('#adminMainApp .tab-view');
    for (var j = 0; j < vistas.length; j++) {
      vistas[j].classList.toggle('active', vistas[j].id === tabId);
    }
    if (tabId === 'admin-tab-activity') renderizarFeedActividadGlobal();
    if (tabId === 'admin-tab-exercises') renderizarCatalogoAdmin();
    if (tabId === 'admin-tab-routines') renderizarRutinasMaestras();
    if (tabId === 'admin-tab-diets') renderizarPestanaDietasAdmin();
  }

  // ===========================================================================
  // SINCRONIZACIÓN DE ESTADO DE AUTENTICACIÓN ADMIN
  // ===========================================================================
  async function esperarAdminCloud() {
    if (AdminCloud()) return AdminCloud();
    return await new Promise(function(resolve) {
      var timer = setTimeout(function() { resolve(AdminCloud()); }, 5000);
      global.addEventListener('cgm-admin-ready', function() {
        clearTimeout(timer);
        resolve(AdminCloud());
      }, { once: true });
    });
  }

  function actualizarVistaPorEstadoAdmin(estado) {
    var loginView = $('adminLoginView');
    var mainApp = $('adminMainApp');
    var unauthBox = $('adminUnauthorizedBox');
    var errBox = $('adminLoginErrorBox');

    if (!estado) return;

    if (estado.cargando) {
      return;
    }

    if (estado.autenticado && estado.esAdminVerificado) {
      if (loginView) loginView.style.display = 'none';
      if (mainApp) mainApp.style.display = 'block';
      if ($('adminLoggedEmail')) $('adminLoggedEmail').textContent = estado.email || '';
      if ($('adminPassAccountLabel')) $('adminPassAccountLabel').textContent = 'Sesión activa: ' + (estado.email || estado.uid || 'Entrenador');
      if ($('adminTrainerWaInput')) $('adminTrainerWaInput').value = obtenerWaAdmin();
      cargarTodosLosDatosAdmin();
      var cAdmin = AdminCloud();
      if (!logsSuscripcionActiva && cAdmin && cAdmin.suscribirLogsAdmin) {
        logsSuscripcionActiva = true;
        cAdmin.suscribirLogsAdmin(function(nuevosLogs, ultimoCambio) {
          if (Array.isArray(nuevosLogs)) logsRecientesCache = nuevosLogs;
          renderizarDashboardClientes();
          renderizarFeedActividadGlobal();
          if (ultimoCambio && ultimoCambio.clientId) {
            var clCambio = clientesCache.filter(function(c) { return c.id === ultimoCambio.clientId; })[0];
            mostrarToast('Nuevo entreno recibido de ' + (clCambio ? (clCambio.displayName || clCambio.username) : ultimoCambio.clientId));
          }
        });
      }
      return;
    }

    logsSuscripcionActiva = false;

    if (loginView) loginView.style.display = 'flex';
    if (mainApp) mainApp.style.display = 'none';

    if (estado.autenticado && !estado.esAdminVerificado) {
      if (unauthBox) unauthBox.style.display = 'block';
      if ($('adminUnauthorizedUid')) $('adminUnauthorizedUid').textContent = estado.uid || '---';
    } else {
      if (unauthBox) unauthBox.style.display = 'none';
    }

    if (estado.errorMensaje && errBox) {
      errBox.style.display = 'block';
      errBox.textContent = estado.errorMensaje;
    }
  }

  async function cargarTodosLosDatosAdmin() {
    var c = AdminCloud();
    if (!c || !c.obtenerEstado().esAdminVerificado) return;

    try {
      var res = await Promise.all([
        c.listarClientes(),
        c.listarAsignacionesClientes(),
        c.listarRutinasMaestras(),
        c.listarTodosLosLogsRecientes(),
        c.listarEjerciciosNube(),
        c.listarTodasLasMetricasClientes ? c.listarTodasLasMetricasClientes() : Promise.resolve({}),
        c.obtenerConfigAdmin ? c.obtenerConfigAdmin() : Promise.resolve({}),
        c.listarTodasLasDietas ? c.listarTodasLasDietas() : Promise.resolve({}),
        c.listarPlantillasDietas ? c.listarPlantillasDietas() : Promise.resolve([])
      ]);

      clientesCache = res[0] || [];
      asignacionesCache = res[1] || [];
      rutinasMaestrasCache = res[2] || [];
      logsRecientesCache = res[3] || [];
      ejerciciosNubeCache = res[4] || [];
      metricasClientesCache = res[5] || {};
      var cfgAdmin = res[6] || {};
      dietasCache = res[7] || {};
      dietasPlantillasCache = res[8] || [];
      if (cfgAdmin.synonyms && typeof cfgAdmin.synonyms === 'object') {
        sinonimosNubeCache = Object.assign({}, cfgAdmin.synonyms);
        try {
          var sinComb = obtenerSinonimosPdfAdmin();
          global.localStorage.setItem(CLAVE_SINONIMOS_PDF, JSON.stringify(sinComb));
        } catch (e) {}
      }
      if (cfgAdmin.trainerWhatsapp && !obtenerWaAdmin()) {
        guardarWaAdmin(cfgAdmin.trainerWhatsapp);
        if ($('adminTrainerWaInput')) $('adminTrainerWaInput').value = cfgAdmin.trainerWhatsapp;
      }
      global.CGM_CUSTOM_EXERCISES = ejerciciosNubeCache;

      renderizarDashboardClientes();
      renderizarFeedActividadGlobal();
      renderizarRutinasMaestras();
      renderizarCatalogoAdmin();
      if ($('admin-tab-diets') && $('admin-tab-diets').classList.contains('active')) {
        renderizarPestanaDietasAdmin();
      }
    } catch (err) {
      mostrarToast('Error cargando datos: ' + traducirErrorFirebase(err));
    }
  }

  // ===========================================================================
  // DASHBOARD DE CLIENTES
  // ===========================================================================
  function obtenerAsignacionActivaCliente(clientId) {
    for (var i = 0; i < asignacionesCache.length; i++) {
      if (asignacionesCache[i].clientId === clientId && asignacionesCache[i].status === 'active') {
        return asignacionesCache[i];
      }
    }
    return null;
  }

  function obtenerStatsLogsCliente(clientId) {
    var logs = logsRecientesCache.filter(function(l) { return l.clientId === clientId; });
    var hace7d = Date.now() - (7 * 86400000);
    var sesSem = 0;
    for (var i = 0; i < logs.length; i++) {
      var t = new Date(logs[i].date || 0).getTime();
      if (!isNaN(t) && t >= hace7d) sesSem++;
    }
    var Charts = global.ENTRENO_CHARTS;
    var racha = (Charts && Charts.calcularRachaSemanas)
      ? Charts.calcularRachaSemanas(logs.map(function(l) { return { fecha: l.date }; }))
      : 0;
    return {
      total: logs.length,
      sesionesSemana: sesSem,
      racha: racha,
      ultimo: logs[0] || null
    };
  }

  function calcularFechaRelativa(iso) {
    if (!iso) return 'Sin datos';
    var ms = new Date(iso).getTime();
    if (isNaN(ms)) return iso;
    var diffMins = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (diffMins < 60) return diffMins <= 1 ? 'Hace 1 min' : ('Hace ' + diffMins + ' min');
    var diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return diffHrs === 1 ? 'Hace 1 h' : ('Hace ' + diffHrs + ' h');
    var diffDias = Math.floor(diffHrs / 24);
    if (diffDias <= 6) return diffDias === 1 ? 'Ayer' : ('Hace ' + diffDias + ' días');
    return formatearFechaCorta(iso);
  }

  function renderizarFeedActividadGlobal() {
    var cont = $('adminActivityFeedList');
    if (!cont) return;

    var ahora = Date.now();
    var hoyStr = new Date().toISOString().slice(0, 10);
    var hace7d = ahora - (7 * 86400000);
    var entrenosHoy = 0;
    var entrenos7d = 0;
    var vol7d = 0;
    var clientes7d = {};

    for (var i = 0; i < logsRecientesCache.length; i++) {
      var l = logsRecientesCache[i];
      var dStr = String(l.date || '').slice(0, 10);
      var dMs = new Date(l.date || 0).getTime();
      if (dStr === hoyStr) entrenosHoy++;
      if (!isNaN(dMs) && dMs >= hace7d) {
        entrenos7d++;
        vol7d += Number(l.volumeKg) || 0;
        if (l.clientId) clientes7d[l.clientId] = true;
      }
    }

    if ($('actKpiToday')) $('actKpiToday').textContent = entrenosHoy;
    if ($('adminActivityTodayBadge')) {
      if (entrenosHoy > 0) {
        $('adminActivityTodayBadge').style.display = 'inline-flex';
        $('adminActivityTodayBadge').textContent = entrenosHoy;
      } else {
        $('adminActivityTodayBadge').style.display = 'none';
      }
    }
    if ($('actKpiWeek')) $('actKpiWeek').textContent = entrenos7d;
    if ($('actKpiVol7d')) {
      $('actKpiVol7d').textContent = vol7d >= 1000 ? ((Math.round(vol7d / 100) / 10) + ' t') : (vol7d + ' kg');
    }
    if ($('actKpiClientsWeek')) $('actKpiClientsWeek').textContent = Object.keys(clientes7d).length;

    var selCl = $('activityClientFilter');
    if (selCl) {
      var prevVal = selCl.value || 'all';
      var optHtml = '<option value="all">Todos los clientes</option>';
      var sortedCls = clientesCache.slice().sort(function(a, b) {
        return String(a.displayName || a.username || '').localeCompare(String(b.displayName || b.username || ''), 'es');
      });
      for (var c = 0; c < sortedCls.length; c++) {
        var clOpt = sortedCls[c];
        optHtml += '<option value="' + escaparHTML(clOpt.id) + '">' + escaparHTML(clOpt.displayName || clOpt.username || clOpt.id) + '</option>';
      }
      selCl.innerHTML = optHtml;
      selCl.value = prevVal;
      if (selCl.value !== prevVal) selCl.value = 'all';
    }

    var filtroCl = selCl ? selCl.value : 'all';
    var q = DB ? DB.normalizar(($('activitySearchInput') && $('activitySearchInput').value) || '') : '';

    var items = logsRecientesCache.filter(function(s) {
      if (filtroCl !== 'all' && s.clientId !== filtroCl) return false;
      if (!q) return true;
      var cl = clientesCache.filter(function(x) { return x.id === s.clientId; })[0];
      var ejNames = (s.exercises || []).map(function(e) { return e.nombre || ''; }).join(' ');
      var blob = DB.normalizar((cl ? (cl.displayName + ' ' + cl.username) : s.clientId) + ' ' + (s.dayTitle || '') + ' ' + (s.routineTitle || '') + ' ' + ejNames + ' ' + (s.effort || ''));
      return blob.indexOf(q) !== -1;
    }).slice(0, 40);

    if (items.length === 0) {
      cont.innerHTML = '<div class="empty-routines-card"><h3>Sin sesiones que mostrar</h3><p>Cuando tus clientes completen sus entrenos aparecerán aquí en tiempo real.</p></div>';
      return;
    }

    var html = '';
    for (var k = 0; k < items.length; k++) {
      var ses = items[k];
      var cli = clientesCache.filter(function(x) { return x.id === ses.clientId; })[0];
      var nombreCli = capitalizarNombre(cli ? (cli.displayName || cli.username) : (ses.clientId || 'Cliente'));
      var exs = Array.isArray(ses.exercises) ? ses.exercises : [];
      var esVacia = (parseInt(ses.completedSets, 10) || 0) === 0 && (parseFloat(ses.volumeKg) || 0) === 0;
      var msgWa = '¡Buenas ' + nombreCli + '! Acabo de revisar tu entreno "' + (ses.dayTitle || ses.routineTitle || 'de hoy') + '" (' + (ses.completedSets || 0) + ' series · ' + (ses.volumeKg || 0) + ' kg). ';
      var urlWa = construirUrlWhatsApp(msgWa, cli && cli.clientPhone);

      html += '<article class="activity-card' + (esVacia ? ' is-empty-log' : '') + '">';
      html += '  <div class="activity-card-head">';
      html += '    <div style="display:flex; align-items:center; gap:10px; min-width:0;">';
      html += '      <span class="profile-avatar-badge" style="width:32px; height:32px; font-size:13px;">' + escaparHTML(nombreCli.charAt(0).toUpperCase()) + '</span>';
      html += '      <div style="min-width:0;">';
      html += '        <div class="activity-client-title">' + escaparHTML(nombreCli) + ' <span class="activity-time-pill">' + escaparHTML(calcularFechaRelativa(ses.date)) + '</span></div>';
      html += '        <div class="activity-day-sub">' + escaparHTML(ses.dayTitle || ses.routineTitle || 'Entrenamiento') + '</div>';
      html += '      </div>';
      html += '    </div>';
      html += '    <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap; justify-content:flex-end;">';
      if (esVacia) {
        html += '      <span class="adherence-pill activity-empty-pill">Vacía / Prueba</span>';
      }
      if (ses.effort) {
        html += '      <span class="adherence-pill adh-ok">' + escaparHTML(ses.effort) + '</span>';
      }
      html += '    </div>';
      html += '  </div>';
      html += '  <div class="activity-metrics-line">' + (ses.durationMinutes || 0) + ' min · ' + (ses.completedSets || 0) + ' series · <strong>' + (ses.volumeKg || 0) + ' kg movidos</strong></div>';
      if (exs.length > 0) {
        html += '  <details class="activity-details">';
        html += '    <summary>Ver ejercicios y pesos (' + exs.length + ')</summary>';
        html += '    <div class="activity-ex-list">';
        for (var e = 0; e < exs.length; e++) {
          var hechas = (exs[e].series || []).filter(function(sr) { return sr.completada; });
          if (hechas.length === 0) continue;
          html += '      <div>• <strong>' + escaparHTML(exs[e].nombre) + ':</strong> ' + escaparHTML(hechas.map(function(sr) { return (sr.peso || '0') + 'kg×' + (sr.repeticiones || '-'); }).join(', ')) + '</div>';
        }
        html += '    </div>';
        html += '  </details>';
      }
      html += '  <div class="activity-card-actions">';
      html += '    <button type="button" class="btn-secondary-sm btn-act-client-hist" data-cid="' + escaparHTML(ses.clientId) + '">Ver ficha y gráficas</button>';
      html += '    <a href="' + urlWa + '" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-sm">' + SVG.whatsapp + ' Feedback WA</a>';
      if (esVacia && ses.id) {
        html += '    <button type="button" class="btn-danger-ghost btn-act-del-log" data-lid="' + escaparHTML(ses.id) + '" data-cname="' + escaparHTML(nombreCli) + '">Eliminar</button>';
      }
      html += '  </div>';
      html += '</article>';
    }
    cont.innerHTML = html;

    cont.querySelectorAll('.btn-act-client-hist').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirModalHistorialCliente(b.dataset.cid);
      });
    });

    cont.querySelectorAll('.btn-act-del-log').forEach(function(b) {
      b.addEventListener('click', async function() {
        var lid = b.dataset.lid;
        var cname = b.dataset.cname || 'este cliente';
        if (!lid) return;
        if (!global.confirm('¿Eliminar esta sesión vacía/de prueba de "' + cname + '"?')) return;
        try {
          await AdminCloud().eliminarLogEntreno(lid);
          mostrarToast('Sesión vacía eliminada');
          await cargarTodosLosDatosAdmin();
        } catch (err) {
          global.alert('Error eliminando sesión: ' + traducirErrorFirebase(err));
        }
      });
    });
  }

  function calcularAdherenciaCliente(cl, stats) {
    var estaActivo = cl.active !== false;
    if (!estaActivo) {
      return { clase: 'adh-none', texto: 'De baja', diasSin: 999, esAlerta: false, enRacha: false };
    }
    if (!stats.ultimo || !stats.ultimo.date) {
      return { clase: 'adh-none', texto: 'Sin iniciar', diasSin: 999, esAlerta: true, enRacha: false };
    }
    var ms = new Date(stats.ultimo.date).getTime();
    var diasSin = isNaN(ms) ? 999 : Math.max(0, Math.floor((Date.now() - ms) / 86400000));
    if (diasSin <= 3) {
      return { clase: 'adh-ok', texto: diasSin === 0 ? 'Hoy' : ('Hace ' + diasSin + 'd · Al día'), diasSin: diasSin, esAlerta: false, enRacha: true };
    }
    if (diasSin <= 5) {
      return { clase: 'adh-warn', texto: 'Hace ' + diasSin + 'd · Vigilar', diasSin: diasSin, esAlerta: diasSin >= 5, enRacha: diasSin <= 4 };
    }
    return { clase: 'adh-alert', texto: 'Inactivo ' + diasSin + 'd', diasSin: diasSin, esAlerta: true, enRacha: false };
  }

  function renderizarDashboardClientes() {
    var activos = clientesCache.filter(function(c) { return c.active !== false; }).length;
    var conRutina = clientesCache.filter(function(c) { return !!obtenerAsignacionActivaCliente(c.id); }).length;

    if ($('kpiTotalClients')) $('kpiTotalClients').textContent = clientesCache.length;
    if ($('kpiActiveClients')) $('kpiActiveClients').textContent = activos;
    if ($('kpiAssignedClients')) $('kpiAssignedClients').textContent = conRutina;
    if ($('kpiTotalLogs')) $('kpiTotalLogs').textContent = logsRecientesCache.length;

    var enAlertaCount = clientesCache.filter(function(c) {
      if (c.active === false) return false;
      return calcularAdherenciaCliente(c, obtenerStatsLogsCliente(c.id)).esAlerta;
    }).length;
    var alertStrip = $('adminAlertQuickStrip');
    if (alertStrip) {
      if (enAlertaCount > 0) {
        alertStrip.style.display = 'flex';
        if ($('adminAlertQuickText')) {
          $('adminAlertQuickText').textContent = enAlertaCount === 1
            ? '1 cliente lleva +5 días sin entrenar o sin iniciar'
            : (enAlertaCount + ' clientes llevan +5 días sin entrenar o sin iniciar');
        }
      } else {
        alertStrip.style.display = 'none';
      }
    }

    var cont = $('adminClientsContainer');
    if (!cont) return;

    var q = DB ? DB.normalizar(($('adminClientsSearch') && $('adminClientsSearch').value) || '') : '';
    var filtroEstado = $('adminClientsStatusFilter') ? $('adminClientsStatusFilter').value : 'all';
    var ordenClientes = $('adminClientsSort') ? $('adminClientsSort').value : 'recent';

    var filtrados = clientesCache.filter(function(cl) {
      var estaActivo = cl.active !== false;
      var statsCl = obtenerStatsLogsCliente(cl.id);
      var adh = calcularAdherenciaCliente(cl, statsCl);
      if (filtroEstado === 'active' && !estaActivo) return false;
      if (filtroEstado === 'inactive' && estaActivo) return false;
      if (filtroEstado === 'attention' && (!estaActivo || !adh.esAlerta)) return false;
      if (filtroEstado === 'ontrack' && (!estaActivo || !adh.enRacha)) return false;
      if (!q) return true;
      var asig = obtenerAsignacionActivaCliente(cl.id);
      var blob = DB.normalizar((cl.displayName || '') + ' ' + (cl.username || '') + ' ' + (asig ? asig.titulo : '') + ' ' + (cl.notes || '') + ' ' + (cl.privateNote || ''));
      return blob.indexOf(q) !== -1;
    });

    filtrados.sort(function(a, b) {
      if (ordenClientes === 'name') {
        return String(a.displayName || a.username || '').localeCompare(String(b.displayName || b.username || ''), 'es');
      }
      var stA = obtenerStatsLogsCliente(a.id);
      var stB = obtenerStatsLogsCliente(b.id);
      if (ordenClientes === 'urgent') {
        var actA = a.active !== false ? 0 : 1;
        var actB = b.active !== false ? 0 : 1;
        if (actA !== actB) return actA - actB;
        return calcularAdherenciaCliente(b, stB).diasSin - calcularAdherenciaCliente(a, stA).diasSin;
      }
      var tA = stA.ultimo && stA.ultimo.date ? new Date(stA.ultimo.date).getTime() : 0;
      var tB = stB.ultimo && stB.ultimo.date ? new Date(stB.ultimo.date).getTime() : 0;
      return tB - tA;
    });

    if (filtrados.length === 0) {
      cont.innerHTML = '<div class="empty-routines-card"><h3>Sin clientes que coincidan</h3><p>Pulsa "+ Nuevo Cliente" para crear una cuenta por usuario y asignarle su rutina.</p></div>';
      return;
    }

    if ($('btnToggleClientViewMode')) {
      $('btnToggleClientViewMode').textContent = vistaCompactaClientes ? 'Vista tarjetas' : 'Vista compacta';
    }

    var Charts = global.ENTRENO_CHARTS;
    var html = vistaCompactaClientes ? '<div class="admin-clients-compact-list">' : '<div class="admin-clients-grid">';
    for (var i = 0; i < filtrados.length; i++) {
      var cl = filtrados[i];
      var asig = obtenerAsignacionActivaCliente(cl.id);
      var stats = obtenerStatsLogsCliente(cl.id);
      var adh = calcularAdherenciaCliente(cl, stats);
      var metCl = metricasClientesCache[cl.id] || {};
      var pesosCl = Array.isArray(metCl.pesosCorporales) ? metCl.pesosCorporales : [];
      var ultPesoObj = pesosCl.length > 0 ? pesosCl[pesosCl.length - 1] : null;
      var ultPesoTxt = ultPesoObj && (ultPesoObj.peso || ultPesoObj.pesoKg) ? ((ultPesoObj.peso || ultPesoObj.pesoKg) + ' kg') : '';
      var estaActivo = cl.active !== false;
      var numDias = asig && Array.isArray(asig.dias) ? asig.dias.length : 0;
      var logsCl = logsRecientesCache.filter(function(l) { return l.clientId === cl.id; });
      var trf = (Charts && Charts.calcularTrofeosCliente) ? Charts.calcularTrofeosCliente(logsCl, cl.awardedTrophies) : null;
      var totalTrofeos = trf ? trf.todos.length : 0;

      var nombreClCap = capitalizarNombre(cl.displayName || cl.username || 'Cliente');
      var tituloRutMostrar = asig ? formatearTituloRutinaConDias(asig.titulo, numDias) : '';

      if (vistaCompactaClientes) {
        html += '<div class="admin-client-row' + (estaActivo ? '' : ' is-disabled') + '">';
        html += '  <div class="admin-client-row-info">';
        html += '    <span class="profile-avatar-badge" style="width:32px; height:32px; font-size:13px;">' + escaparHTML(nombreClCap.charAt(0).toUpperCase()) + '</span>';
        html += '    <div style="min-width:0;">';
        html += '      <div class="admin-client-row-title"><strong>' + escaparHTML(nombreClCap) + '</strong> <span class="adherence-pill ' + adh.clase + '">' + escaparHTML(adh.texto) + '</span></div>';
        html += '      <div class="admin-client-row-sub">@' + escaparHTML(cl.username || cl.id) + ' · ' + (asig ? escaparHTML(tituloRutMostrar) : 'Sin rutina') + (stats.ultimo ? (' · ' + calcularFechaRelativa(stats.ultimo.date)) : '') + (totalTrofeos > 0 ? (' · ' + totalTrofeos + ' trofeos') : '') + '</div>';
        html += '    </div>';
        html += '  </div>';
        html += '  <div class="admin-client-row-btns">';
        if (asig) {
          html += '    <button type="button" class="btn-primary-sm btn-cl-edit-routine" data-cid="' + escaparHTML(cl.id) + '">Editar</button>';
          html += '    <button type="button" class="btn-whatsapp-sm btn-cl-wa-routine" data-cid="' + escaparHTML(cl.id) + '" title="Enviar rutina por WhatsApp">' + SVG.whatsapp + '</button>';
        } else {
          html += '    <button type="button" class="btn-secondary-sm btn-cl-assign" data-cid="' + escaparHTML(cl.id) + '">Asignar</button>';
        }
        html += '    <button type="button" class="btn-secondary-sm btn-cl-logs" data-cid="' + escaparHTML(cl.id) + '">Sesiones (' + stats.total + ')</button>';
        html += '    <button type="button" class="btn-secondary-sm btn-cl-diet" data-cid="' + escaparHTML(cl.id) + '" title="Gestionar dieta">Dieta</button>';
        html += '    <button type="button" class="btn-secondary-sm btn-cl-trophies" data-cid="' + escaparHTML(cl.id) + '" title="Trofeos y reconocimientos">' + SVG.trophy + (totalTrofeos > 0 ? ' ' + totalTrofeos : '') + '</button>';
        html += '    <button type="button" class="btn-secondary-sm btn-cl-edit" data-cid="' + escaparHTML(cl.id) + '">Datos</button>';
        html += '  </div>';
        html += '</div>';
        continue;
      }

      html += '<article class="admin-client-card' + (estaActivo ? '' : ' is-disabled') + '">';
      html += '  <div class="admin-client-head">';
      html += '    <div style="display:flex; align-items:center; gap:10px; min-width:0;">';
      html += '      <span class="profile-avatar-badge">' + escaparHTML(nombreClCap.charAt(0).toUpperCase()) + '</span>';
      html += '      <div style="min-width:0;">';
      html += '        <div class="admin-client-name">' + escaparHTML(nombreClCap) + '</div>';
      html += '        <div class="admin-client-username">Usuario: <strong>' + escaparHTML(cl.username || cl.id) + '</strong>' + (cl.clientPhone ? ' · Tel listo' : '') + '</div>';
      html += '      </div>';
      html += '    </div>';
      html += '    <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap; justify-content:flex-end;">';
      html += '      <span class="adherence-pill ' + adh.clase + '">' + escaparHTML(adh.texto) + '</span>';
      html += '      <span class="status-pill ' + (estaActivo ? 'status-active' : 'status-inactive') + '">' + (estaActivo ? 'Activo' : 'De baja') + '</span>';
      html += '    </div>';
      html += '  </div>';

      html += '  <div class="admin-client-meta">';
      if (asig) {
        html += '    <div class="meta-line"><span>Rutina activa:</span> <strong style="color:var(--accent-light);">' + escaparHTML(tituloRutMostrar) + '</strong></div>';
      } else {
        html += '    <div class="meta-line"><span>Rutina activa:</span> <strong style="color:#f59e0b;">Sin rutina asignada</strong></div>';
      }
      if (stats.ultimo) {
        html += '    <div class="meta-line"><span>Último entreno:</span> <span>' + formatearFechaCorta(stats.ultimo.date) + ' · ' + escaparHTML(stats.ultimo.dayTitle || '') + ' (' + (stats.ultimo.volumeKg || 0) + ' kg' + (stats.ultimo.effort ? ' · ' + escaparHTML(stats.ultimo.effort) : '') + ')</span></div>';
      } else {
        html += '    <div class="meta-line"><span>Último entreno:</span> <span>Aún no ha registrado sesiones</span></div>';
      }
      if (estaActivo && (stats.sesionesSemana > 0 || stats.racha > 0 || totalTrofeos > 0)) {
        html += '    <div class="meta-line"><span>Seguimiento:</span> <span class="client-follow-chips"><strong>' + stats.sesionesSemana + ' esta sem</strong> · Racha ' + stats.racha + ' sem' + (trf && totalTrofeos > 0 ? (' · ' + totalTrofeos + ' trofeos (' + escaparHTML(trf.mejorNombre) + ')') : '') + '</span></div>';
      }
      if (ultPesoTxt) {
        html += '    <div class="meta-line"><span>Peso corporal:</span> <strong style="color:#38bdf8;">' + escaparHTML(ultPesoTxt) + '</strong></div>';
      }
      if (cl.notes) {
        html += '    <div class="meta-line"><span>Nota al cliente:</span> <span>' + escaparHTML(cl.notes) + '</span></div>';
      }
      if (cl.privateNote) {
        html += '    <div class="meta-line admin-client-private-note"><span>Nota privada (solo tú):</span> <span>' + escaparHTML(cl.privateNote) + '</span></div>';
      }
      html += '  </div>';

      html += '  <div class="admin-client-actions">';
      if (asig) {
        html += '    <button type="button" class="btn-primary-sm btn-cl-edit-routine" data-cid="' + escaparHTML(cl.id) + '">Editar rutina</button>';
        html += '    <button type="button" class="btn-whatsapp-sm btn-cl-wa-routine" data-cid="' + escaparHTML(cl.id) + '">' + SVG.whatsapp + ' WhatsApp rutina</button>';
      }
      if (estaActivo && adh.esAlerta) {
        var nomChk = nombreClCap.split(' ')[0] || 'cliente';
        var msgChk = '¡Buenas ' + nomChk + '! Hace unos días que no veo registros tuyos en CGM Performance. ¿Todo bien con los entrenos esta semana o ajustamos algún ejercicio?';
        var urlChk = construirUrlWhatsApp(msgChk, cl.clientPhone);
        html += '    <a href="' + urlChk + '" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-sm btn-cl-wa-checkin" title="Enviar recordatorio por WhatsApp">' + SVG.whatsapp + ' Check-in WA</a>';
      }
      html += '    <button type="button" class="btn-secondary-sm btn-cl-logs" data-cid="' + escaparHTML(cl.id) + '">Sesiones (' + stats.total + ')</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cl-diet" data-cid="' + escaparHTML(cl.id) + '" title="Plan nutricional y dieta">' + (dietasCache && dietasCache[cl.id] ? 'Dieta ✓' : 'Dieta') + '</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cl-trophies" data-cid="' + escaparHTML(cl.id) + '" title="Premios y trofeos">' + SVG.trophy + ' Premios (' + totalTrofeos + ')</button>';
      html += '  </div>';
      html += '  <div class="admin-client-actions admin-client-actions-sec">';
      html += '    <button type="button" class="btn-secondary-sm btn-cl-assign" data-cid="' + escaparHTML(cl.id) + '">' + (asig ? 'Cambiar rutina' : 'Asignar rutina') + '</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-cl-edit" data-cid="' + escaparHTML(cl.id) + '">Datos</button>';
      html += '    <details class="admin-more-menu" style="margin-left:auto;">';
      html += '      <summary class="btn-secondary-sm admin-more-trigger">⋮ Más</summary>';
      html += '      <div class="admin-more-dropdown">';
      html += '        <button type="button" class="admin-more-item btn-cl-pass" data-cid="' + escaparHTML(cl.id) + '">Clave</button>';
      html += '        <button type="button" class="admin-more-item btn-cl-toggle" data-cid="' + escaparHTML(cl.id) + '">' + (estaActivo ? 'Dar baja' : 'Reactivar') + '</button>';
      html += '        <button type="button" class="admin-more-item is-danger btn-cl-delete" data-cid="' + escaparHTML(cl.id) + '">Eliminar</button>';
      html += '      </div>';
      html += '    </details>';
      html += '  </div>';
      html += '</article>';
    }
    html += '</div>';
    cont.innerHTML = html;

    // Eventos tarjetas de clientes
    enlazarEventosClientes(cont);
  }

  function enlazarEventosClientes(cont) {
    function buscarCl(cid) {
      return clientesCache.filter(function(x) { return x.id === cid; })[0];
    }

    cont.querySelectorAll('.btn-cl-edit-routine').forEach(function(b) {
      b.addEventListener('click', function() {
        var cid = b.dataset.cid;
        var cl = buscarCl(cid);
        var asig = obtenerAsignacionActivaCliente(cid);
        if (!cl || !asig) return;
        builderContext = { modo: 'client_direct', clientId: cid, assignmentId: asig.id };
        abrirConstructorRutina(asig, 'Editando rutina asignada de ' + (cl.displayName || cl.username));
      });
    });

    cont.querySelectorAll('.btn-cl-wa-routine').forEach(function(b) {
      b.addEventListener('click', function() {
        var cid = b.dataset.cid;
        var cl = buscarCl(cid);
        var asig = obtenerAsignacionActivaCliente(cid);
        if (!cl || !asig) return;
        abrirModalWhatsAppRutina(cl, asig);
      });
    });

    cont.querySelectorAll('.btn-cl-assign').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirModalAsignarRutina(b.dataset.cid);
      });
    });

    cont.querySelectorAll('.btn-cl-logs').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirModalHistorialCliente(b.dataset.cid);
      });
    });

    cont.querySelectorAll('.btn-cl-pass').forEach(function(b) {
      b.addEventListener('click', function() {
        var cl = buscarCl(b.dataset.cid);
        if (!cl) return;
        clienteResetPassId = cl.id;
        if ($('resetPassClientLabel')) $('resetPassClientLabel').textContent = (cl.displayName || cl.username) + ' (@' + cl.username + ')';
        if ($('resetPassNewInput')) $('resetPassNewInput').value = generarClaveLegible();
        if ($('resetPassErrorBox')) $('resetPassErrorBox').style.display = 'none';
        if ($('resetPasswordModal')) $('resetPasswordModal').classList.add('open');
      });
    });

    cont.querySelectorAll('.btn-cl-edit').forEach(function(b) {
      b.addEventListener('click', function() {
        var cl = buscarCl(b.dataset.cid);
        if (!cl) return;
        clienteEditandoId = cl.id;
        if ($('editClientUsernameReadonly')) $('editClientUsernameReadonly').value = cl.username || cl.id;
        if ($('editClientNameInput')) $('editClientNameInput').value = cl.displayName || '';
        if ($('editClientNotesInput')) $('editClientNotesInput').value = cl.notes || '';
        if ($('editClientPrivateNoteInput')) $('editClientPrivateNoteInput').value = cl.privateNote || '';
        if ($('editClientPhoneInput')) $('editClientPhoneInput').value = cl.clientPhone || '';
        if ($('editClientWaInput')) $('editClientWaInput').value = cl.trainerWhatsapp || obtenerWaAdmin();
        if ($('editClientModal')) $('editClientModal').classList.add('open');
      });
    });

    cont.querySelectorAll('.btn-cl-trophies').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirModalTrofeosCliente(b.dataset.cid);
      });
    });

    cont.querySelectorAll('.btn-cl-diet').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirPestanaDietaCliente(b.dataset.cid);
      });
    });

    cont.querySelectorAll('.btn-cl-toggle').forEach(function(b) {
      b.addEventListener('click', async function() {
        var cl = buscarCl(b.dataset.cid);
        if (!cl) return;
        var nuevoEstado = cl.active === false;
        var msg = nuevoEstado
          ? ('¿Reactivar el acceso de "' + (cl.displayName || cl.username) + '"?')
          : ('¿Dar de baja a "' + (cl.displayName || cl.username) + '"? No podrá iniciar sesión hasta que le reactives.');
        if (!global.confirm(msg)) return;
        try {
          await AdminCloud().cambiarEstadoActivoCliente(cl.id, nuevoEstado);
          mostrarToast(nuevoEstado ? 'Cliente reactivado' : 'Cliente dado de baja');
          await cargarTodosLosDatosAdmin();
        } catch (err) {
          global.alert('Error: ' + traducirErrorFirebase(err));
        }
      });
    });

    cont.querySelectorAll('.btn-cl-delete').forEach(function(b) {
      b.addEventListener('click', async function() {
        var cl = buscarCl(b.dataset.cid);
        if (!cl) return;
        if (!global.confirm('¿Eliminar definitivamente la ficha de "' + (cl.displayName || cl.username) + '" y su rutina asignada?')) return;
        try {
          await AdminCloud().eliminarClienteCompleto(cl.id);
          mostrarToast('Cliente eliminado');
          await cargarTodosLosDatosAdmin();
        } catch (err) {
          global.alert('Error: ' + traducirErrorFirebase(err));
        }
      });
    });
  }

  // ===========================================================================
  // ALTA DE NUEVO CLIENTE
  // ===========================================================================
  function rellenarSelectorRutinaInicial() {
    var sel = $('newClientRoutineSelect');
    if (!sel) return;
    var html = '<option value="">-- Sin rutina de momento (asignar luego) --</option>';

    if (rutinasMaestrasCache.length > 0) {
      html += '<optgroup label="Tus Rutinas Guardadas">';
      for (var i = 0; i < rutinasMaestrasCache.length; i++) {
        var r = rutinasMaestrasCache[i];
        html += '<option value="master:' + escaparHTML(r.id) + '">' + escaparHTML(formatearTituloRutinaConDias(r.titulo, (r.dias && r.dias.length) || 0)) + '</option>';
      }
      html += '</optgroup>';
    }

    var tpls = (DB && DB.plantillas) || [];
    if (tpls.length > 0) {
      html += '<optgroup label="Plantillas CGM Listas">';
      for (var t = 0; t < tpls.length; t++) {
        html += '<option value="tpl:' + t + '">' + escaparHTML(tpls[t].nombre) + ' (' + tpls[t].dias.length + ' días)</option>';
      }
      html += '</optgroup>';
    }
    sel.innerHTML = html;
  }

  function resolverRutinaDeSelect(valor) {
    if (!valor) return null;
    if (valor.indexOf('master:') === 0) {
      var id = valor.slice(7);
      var encontrada = rutinasMaestrasCache.filter(function(r) { return r.id === id; })[0];
      return encontrada ? JSON.parse(JSON.stringify(encontrada)) : null;
    }
    if (valor.indexOf('tpl:') === 0) {
      var idx = parseInt(valor.slice(4), 10);
      var tpl = (DB && DB.plantillas && DB.plantillas[idx]) ? DB.plantillas[idx] : null;
      return tpl ? { id: 'rut_tpl_' + idx, titulo: tpl.nombre, descripcion: tpl.descripcion, dias: JSON.parse(JSON.stringify(tpl.dias)) } : null;
    }
    return null;
  }

  async function manejarCrearCliente() {
    var nombre = ($('newClientNameInput') && $('newClientNameInput').value || '').trim();
    var username = ($('newClientUsernameInput') && $('newClientUsernameInput').value || '').trim();
    var password = ($('newClientPasswordInput') && $('newClientPasswordInput').value || '').trim();
    var notes = ($('newClientNotesInput') && $('newClientNotesInput').value || '').trim();
    var clientPhone = ($('newClientPhoneInput') && $('newClientPhoneInput').value || '').replace(/[^0-9]/g, '');
    var rutVal = $('newClientRoutineSelect') ? $('newClientRoutineSelect').value : '';
    var errBox = $('newClientErrorBox');
    var btn = $('btnSubmitNewClient');

    if (errBox) errBox.style.display = 'none';
    var routineObj = resolverRutinaDeSelect(rutVal);

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Creando cuenta...';
    }
    try {
      var creado = await AdminCloud().crearCliente({
        username: username,
        displayName: nombre || username,
        password: password,
        notes: notes,
        routineObj: routineObj,
        trainerWhatsapp: obtenerWaAdmin(),
        clientPhone: clientPhone
      });

      if ($('newClientModal')) $('newClientModal').classList.remove('open');
      mostrarToast('Cliente creado sin cerrar tu sesión');
      await cargarTodosLosDatosAdmin();
      abrirModalCredenciales(creado.displayName, creado.username, password, routineObj ? routineObj.titulo : '');
    } catch (err) {
      if (errBox) {
        errBox.style.display = 'block';
        errBox.textContent = traducirErrorFirebase(err);
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Crear cliente';
      }
    }
  }

  // ===========================================================================
  // ASIGNAR RUTINA A CLIENTE
  // ===========================================================================
  function abrirModalAsignarRutina(clientId) {
    var cl = clientesCache.filter(function(c) { return c.id === clientId; })[0];
    if (!cl) return;
    clienteAsignandoId = clientId;
    if ($('assignRoutineClientTitle')) $('assignRoutineClientTitle').textContent = 'Rutina para ' + (cl.displayName || cl.username);
    if ($('assignRoutineSearchInput')) $('assignRoutineSearchInput').value = '';
    renderizarOpcionesAsignarRutina();
    if ($('assignRoutineModal')) $('assignRoutineModal').classList.add('open');
  }

  function renderizarOpcionesAsignarRutina() {
    var clientId = clienteAsignandoId;
    if (!clientId) return;
    var qAsig = DB ? DB.normalizar(($('assignRoutineSearchInput') && $('assignRoutineSearchInput').value) || '') : '';
    var cont = $('assignRoutineOptionsList');
    if (!cont) return;
    var html = '';

    var maestrasFil = rutinasMaestrasCache.filter(function(r) {
      return !qAsig || (DB && DB.normalizar(r.titulo + ' ' + (r.descripcion || '')).indexOf(qAsig) !== -1);
    });

    if (maestrasFil.length > 0) {
      html += '<div style="font-size:11px; color:var(--accent-light); font-weight:800; margin-top:4px;">TUS RUTINAS MAESTRAS</div>';
      for (var i = 0; i < maestrasFil.length; i++) {
        var r = maestrasFil[i];
        html += '<div class="routine-item-card" style="padding:10px 12px;">';
        html += '  <div class="routine-card-top">';
        html += '    <div><div class="routine-card-title" style="font-size:14px;">' + escaparHTML(r.titulo) + '</div><div class="routine-card-meta">' + ((r.dias && r.dias.length) || 0) + ' días</div></div>';
        html += '    <button type="button" class="btn-primary-sm btn-pick-assign-master" data-rid="' + escaparHTML(r.id) + '">Asignar</button>';
        html += '  </div>';
        html += '</div>';
      }
    }

    var tpls = ((DB && DB.plantillas) || []).map(function(tp, idx) { return { tp: tp, idx: idx }; }).filter(function(x) {
      return !qAsig || (DB && DB.normalizar(x.tp.nombre + ' ' + (x.tp.nivel || '')).indexOf(qAsig) !== -1);
    });
    if (tpls.length > 0) {
      html += '<div style="font-size:11px; color:var(--text-dim); font-weight:800; margin-top:8px;">PLANTILLAS CGM</div>';
      for (var t = 0; t < tpls.length; t++) {
        var tp = tpls[t].tp;
        html += '<div class="routine-item-card" style="padding:10px 12px;">';
        html += '  <div class="routine-card-top">';
        html += '    <div><div class="routine-card-title" style="font-size:14px;">' + escaparHTML(tp.nombre) + '</div><div class="routine-card-meta">' + tp.dias.length + ' días · ' + escaparHTML(tp.nivel || '') + '</div></div>';
        html += '    <button type="button" class="btn-secondary-sm btn-pick-assign-tpl" data-tidx="' + tpls[t].idx + '">Asignar</button>';
        html += '  </div>';
        html += '</div>';
      }
    }

    var otrasAsig = asignacionesCache.filter(function(a) {
      if (a.status !== 'active' || a.clientId === clientId) return false;
      return !qAsig || (DB && DB.normalizar(a.titulo || '').indexOf(qAsig) !== -1);
    });
    if (otrasAsig.length > 0) {
      html += '<div style="font-size:11px; color:var(--text-dim); font-weight:800; margin-top:8px;">DUPLICAR DE OTRO CLIENTE</div>';
      for (var o = 0; o < otrasAsig.length; o++) {
        var oa = otrasAsig[o];
        var clOrig = clientesCache.filter(function(c) { return c.id === oa.clientId; })[0];
        var nomOrig = clOrig ? (clOrig.displayName || clOrig.username) : oa.clientId;
        html += '<div class="routine-item-card" style="padding:10px 12px;">';
        html += '  <div class="routine-card-top">';
        html += '    <div><div class="routine-card-title" style="font-size:14px;">' + escaparHTML(oa.titulo) + '</div><div class="routine-card-meta">Copia de ' + escaparHTML(nomOrig) + ' · ' + ((oa.dias && oa.dias.length) || 0) + ' días</div></div>';
        html += '    <button type="button" class="btn-secondary-sm btn-pick-assign-clone" data-aid="' + escaparHTML(oa.id) + '">Duplicar y asignar</button>';
        html += '  </div>';
        html += '</div>';
      }
    }

    cont.innerHTML = html || '<p class="helper-text" style="text-align:center;">Sin rutinas que coincidan con la búsqueda.</p>';
    cont.querySelectorAll('.btn-pick-assign-master').forEach(function(b) {
      b.addEventListener('click', async function() {
        var rut = rutinasMaestrasCache.filter(function(x) { return x.id === b.dataset.rid; })[0];
        if (!rut) return;
        await confirmarAsignacionCliente(clientId, rut);
      });
    });
    cont.querySelectorAll('.btn-pick-assign-tpl').forEach(function(b) {
      b.addEventListener('click', async function() {
        var listaT = (DB && DB.plantillas) || [];
        var tp = listaT[parseInt(b.dataset.tidx, 10)];
        if (!tp) return;
        await confirmarAsignacionCliente(clientId, { id: 'tpl_' + b.dataset.tidx, titulo: tp.nombre, descripcion: tp.descripcion, dias: tp.dias });
      });
    });
    cont.querySelectorAll('.btn-pick-assign-clone').forEach(function(b) {
      b.addEventListener('click', async function() {
        var asigOrig = asignacionesCache.filter(function(x) { return x.id === b.dataset.aid; })[0];
        if (!asigOrig) return;
        await confirmarAsignacionCliente(clientId, {
          id: asigOrig.routineId || ('rut_' + Date.now().toString(36)),
          titulo: asigOrig.titulo,
          descripcion: asigOrig.descripcion || '',
          dias: JSON.parse(JSON.stringify(asigOrig.dias || []))
        });
      });
    });
  }

  async function confirmarAsignacionCliente(clientId, rutObj) {
    var cl = clientesCache.filter(function(c) { return c.id === clientId; })[0];
    try {
      await AdminCloud().asignarRutinaACliente(clientId, rutObj, {
        notes: cl ? (cl.notes || '') : '',
        trainerWhatsapp: (cl && cl.trainerWhatsapp) || obtenerWaAdmin()
      });
      if ($('assignRoutineModal')) $('assignRoutineModal').classList.remove('open');
      mostrarToast('Rutina asignada a ' + (cl ? cl.displayName : clientId));
      await cargarTodosLosDatosAdmin();
    } catch (err) {
      global.alert('Error al asignar: ' + traducirErrorFirebase(err));
    }
  }

  // ===========================================================================
  // BIBLIOTECA DE RUTINAS MAESTRAS Y CONSTRUCTOR VISUAL + REVISIÓN PDF
  // ===========================================================================
  function abrirModalAsignarDesdeBiblioteca(rut) {
    if (!rut) return;
    var modal = $('templatesModal');
    var cont = $('templatesListContainer');
    var hdr = modal ? modal.querySelector('.modal-header h3') : null;
    if (hdr) hdr.textContent = 'Asignar "' + rut.titulo + '" a cliente';
    if (!cont) return;

    var activos = clientesCache.filter(function(c) { return c.active !== false; });
    if (activos.length === 0) {
      cont.innerHTML = '<p class="helper-text">Todavía no tienes clientes activos creados.</p>';
    } else {
      cont.innerHTML = activos.map(function(c) {
        var asigAct = obtenerAsignacionActivaCliente(c.id);
        return '<div class="routine-item-card" style="margin-bottom:8px; padding:10px 12px;">' +
          '<div class="routine-card-top">' +
          '  <div><div class="routine-card-title" style="font-size:14px;">' + escaparHTML(c.displayName || c.username) + '</div>' +
          '  <div class="routine-card-meta">@' + escaparHTML(c.username) + ' · Plan actual: ' + escaparHTML(asigAct ? asigAct.titulo : 'Ninguno') + '</div></div>' +
          '  <button type="button" class="btn-primary-sm btn-pick-cl-for-master" data-cid="' + escaparHTML(c.id) + '">Asignar</button>' +
          '</div></div>';
      }).join('');
      cont.querySelectorAll('.btn-pick-cl-for-master').forEach(function(b) {
        b.addEventListener('click', async function() {
          await confirmarAsignacionCliente(b.dataset.cid, rut);
          if (modal) modal.classList.remove('open');
        });
      });
    }
    if (modal) modal.classList.add('open');
  }

  function renderizarRutinasMaestras() {
    var cont = $('adminMasterRoutinesList');
    if (!cont) return;

    var qRut = DB ? DB.normalizar(($('adminRoutinesSearchInput') && $('adminRoutinesSearchInput').value) || '') : '';
    var listaRut = rutinasMaestrasCache.filter(function(r) {
      if (!qRut || !DB) return true;
      var exsTxt = (r.dias || []).map(function(d) {
        return (d.nombre || '') + ' ' + (d.ejercicios || []).map(function(e) { return e.nombre || ''; }).join(' ');
      }).join(' ');
      return DB.normalizar((r.titulo || '') + ' ' + (r.descripcion || '') + ' ' + exsTxt).indexOf(qRut) !== -1;
    });

    if (listaRut.length === 0) {
      cont.innerHTML = rutinasMaestrasCache.length === 0
        ? '<div class="empty-routines-card"><h3>Sin rutinas maestras todavía</h3><p>Crea una manualmente o sube un PDF con "Crear desde PDF" para guardarla aquí y asignarla a cualquier cliente.</p></div>'
        : '<p class="helper-text" style="text-align:center; padding:16px;">No hay rutinas que coincidan con la búsqueda.</p>';
      return;
    }

    var usoPorRutina = {};
    for (var a = 0; a < asignacionesCache.length; a++) {
      var asg = asignacionesCache[a];
      if (asg.status === 'active' && asg.routineId) {
        usoPorRutina[asg.routineId] = (usoPorRutina[asg.routineId] || 0) + 1;
      }
    }

    var html = '';
    for (var i = 0; i < listaRut.length; i++) {
      var r = listaRut[i];
      var numDias = Array.isArray(r.dias) ? r.dias.length : 0;
      var totalEx = 0;
      for (var d = 0; d < numDias; d++) totalEx += (r.dias[d].ejercicios || []).length;
      var usos = usoPorRutina[r.id] || 0;
      var descTxt = String(r.descripcion || '').trim();
      var descLarga = descTxt.length > 90;

      html += '<div class="routine-item-card">';
      html += '  <div class="routine-card-top">';
      html += '    <div style="min-width:0; flex:1;">';
      html += '      <div class="routine-card-title">' + escaparHTML(r.titulo) + (usos > 0 ? ' <span class="badge-info" style="font-size:10px; vertical-align:middle;">Usada por ' + usos + '</span>' : '') + '</div>';
      html += '      <div class="routine-card-meta' + (descLarga ? ' admin-routine-desc' : '') + '">' + numDias + ' días · ' + totalEx + ' ejercicios' + (descTxt ? ' · ' + escaparHTML(descTxt) : '') + '</div>';
      if (descLarga) {
        html += '      <button type="button" class="note-expand-toggle btn-mr-toggle-desc">Ver más</button>';
      }
      html += '    </div>';
      html += '  </div>';
      html += '  <div class="routine-card-actions">';
      html += '    <button type="button" class="btn-primary-sm btn-mr-assign" data-rid="' + escaparHTML(r.id) + '">Asignar a cliente</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-mr-edit" data-rid="' + escaparHTML(r.id) + '">Editar</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-mr-dup" data-rid="' + escaparHTML(r.id) + '">Duplicar</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-mr-export" data-rid="' + escaparHTML(r.id) + '">Exportar JSON</button>';
      html += '    <details class="admin-more-menu" style="margin-left:auto;">';
      html += '      <summary class="btn-secondary-sm admin-more-trigger" aria-label="Más opciones">⋮</summary>';
      html += '      <div class="admin-more-dropdown">';
      html += '        <button type="button" class="admin-more-item is-danger btn-mr-del" data-rid="' + escaparHTML(r.id) + '">Eliminar</button>';
      html += '      </div>';
      html += '    </details>';
      html += '  </div>';
      html += '</div>';
    }
    cont.innerHTML = html;

    cont.querySelectorAll('.btn-mr-toggle-desc').forEach(function(b) {
      b.addEventListener('click', function() {
        var meta = b.previousElementSibling;
        if (!meta) return;
        var exp = meta.classList.toggle('is-expanded');
        b.textContent = exp ? 'Ver menos' : 'Ver más';
      });
    });

    cont.querySelectorAll('.btn-mr-assign').forEach(function(b) {
      b.addEventListener('click', function() {
        var r = rutinasMaestrasCache.filter(function(x) { return x.id === b.dataset.rid; })[0];
        if (r) abrirModalAsignarDesdeBiblioteca(r);
      });
    });

    cont.querySelectorAll('.btn-mr-edit').forEach(function(b) {
      b.addEventListener('click', function() {
        var r = rutinasMaestrasCache.filter(function(x) { return x.id === b.dataset.rid; })[0];
        if (!r) return;
        builderContext = { modo: 'master', clientId: null, assignmentId: null };
        abrirConstructorRutina(r, null);
      });
    });

    cont.querySelectorAll('.btn-mr-dup').forEach(function(b) {
      b.addEventListener('click', async function() {
        var r = rutinasMaestrasCache.filter(function(x) { return x.id === b.dataset.rid; })[0];
        if (!r) return;
        var copia = JSON.parse(JSON.stringify(r));
        copia.id = 'rut_' + Date.now().toString(36);
        copia.createdAt = new Date().toISOString();
        copia.titulo = (copia.titulo || 'Rutina') + ' (Copia)';
        try {
          await AdminCloud().guardarRutinaMaestra(copia);
          mostrarToast('Rutina duplicada');
          await cargarTodosLosDatosAdmin();
        } catch (err) {
          global.alert('Error: ' + traducirErrorFirebase(err));
        }
      });
    });

    cont.querySelectorAll('.btn-mr-export').forEach(function(b) {
      b.addEventListener('click', function() {
        var r = rutinasMaestrasCache.filter(function(x) { return x.id === b.dataset.rid; })[0];
        if (!r) return;
        descargarJSON(r, 'rutina-cgm-' + sugerirUsernameDesdeNombre(r.titulo || 'plan') + '.json');
      });
    });

    cont.querySelectorAll('.btn-mr-del').forEach(function(b) {
      b.addEventListener('click', async function() {
        if (!global.confirm('¿Eliminar esta rutina de tu biblioteca? (No borra rutinas ya asignadas a clientes)')) return;
        try {
          await AdminCloud().eliminarRutinaMaestra(b.dataset.rid);
          mostrarToast('Rutina eliminada');
          await cargarTodosLosDatosAdmin();
        } catch (err) {
          global.alert('Error: ' + traducirErrorFirebase(err));
        }
      });
    });
  }

  function descargarJSON(obj, nombreArchivo) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    a.click();
    URL.revokeObjectURL(url);
  }

  function abrirConstructorRutina(rutinaBase, bannerTexto) {
    if (rutinaBase) {
      rutinaEnConstruccion = JSON.parse(JSON.stringify(rutinaBase));
      if ($('builderModalTitle')) $('builderModalTitle').textContent = rutinaBase.id ? 'Revisar / Editar Rutina' : 'Revisar y Guardar Rutina';
    } else {
      rutinaEnConstruccion = {
        id: null,
        titulo: '',
        descripcion: '',
        dias: [{ id: 'D1', numero: 1, titulo: 'DÍA 1', nombre: 'Día 1', ejercicios: [] }]
      };
      if ($('builderModalTitle')) $('builderModalTitle').textContent = 'Crear Nueva Rutina';
    }

    if ($('builderContextBadge')) {
      $('builderContextBadge').textContent = builderContext.modo === 'master' ? 'Biblioteca Maestra' : 'Plan de Cliente';
    }
    var banner = $('builderTargetClientBanner');
    if (banner) {
      if (bannerTexto) {
        banner.style.display = 'block';
        banner.textContent = bannerTexto;
      } else {
        banner.style.display = 'none';
      }
    }

    if ($('builderRoutineTitle')) $('builderRoutineTitle').value = rutinaEnConstruccion.titulo || '';
    if ($('builderRoutineDesc')) $('builderRoutineDesc').value = rutinaEnConstruccion.descripcion || '';
    if ($('btnSaveBuilderAsMaster')) {
      $('btnSaveBuilderAsMaster').style.display = (builderContext.modo === 'client_direct') ? 'inline-flex' : 'none';
    }
    renderizarDiasConstructor();
    if ($('routineBuilderModal')) $('routineBuilderModal').classList.add('open');
  }

  function cerrarConstructorRutina() {
    if ($('routineBuilderModal')) $('routineBuilderModal').classList.remove('open');
    rutinaEnConstruccion = null;
    builderContext = { modo: 'master', clientId: null, assignmentId: null };
  }

  function renderizarDiasConstructor() {
    var cont = $('builderDaysContainer');
    if (!cont || !rutinaEnConstruccion) return;

    var abiertosDetails = {};
    cont.querySelectorAll('.builder-sets-details[open]').forEach(function(det) {
      if (det.dataset.key) abiertosDetails[det.dataset.key] = true;
    });

    var totalEjBuilder = 0;
    var sinVideoBuilder = 0;
    var html = '';
    for (var d = 0; d < rutinaEnConstruccion.dias.length; d++) {
      var dia = rutinaEnConstruccion.dias[d];
      html += '<div class="builder-day-card" data-day-idx="' + d + '">';
      html += '  <div class="builder-day-header">';
      html += '    <span class="badge-gold">DÍA ' + (d + 1) + '</span>';
      html += '    <input type="text" class="form-input builder-day-name" data-day-idx="' + d + '" value="' + escaparHTML(dia.nombre || '') + '" placeholder="Nombre del día (ej. Torso, Pierna...)">';
      if (d > 0) html += '    <button type="button" class="btn-secondary-sm btn-builder-up-day" data-day-idx="' + d + '" title="Subir día">▲</button>';
      if (d < rutinaEnConstruccion.dias.length - 1) html += '    <button type="button" class="btn-secondary-sm btn-builder-down-day" data-day-idx="' + d + '" title="Bajar día">▼</button>';
      html += '    <button type="button" class="btn-secondary-sm btn-builder-dup-day" data-day-idx="' + d + '" title="Duplicar día">' + SVG.copy + '</button>';
      html += '    <button type="button" class="btn-danger-ghost btn-builder-del-day" data-day-idx="' + d + '" title="Eliminar día">' + SVG.trash + '</button>';
      html += '  </div>';

      for (var e = 0; e < (dia.ejercicios || []).length; e++) {
        var ex = dia.ejercicios[e];
        totalEjBuilder++;
        var numSeries = Array.isArray(ex.series) ? ex.series.length : 3;
        var repsObj = (ex.series && ex.series[0]) ? ex.series[0].repeticionesObjetivo : 10;
        var dbMatch = (DB && ex.dbId) ? DB.buscar(ex.dbId) : null;
        var vidInfo = global.CGM_VIDEO_UTILS && dbMatch ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(dbMatch) : null;
        var tieneVideo = !!(vidInfo && vidInfo.tieneVideo);
        if (!tieneVideo) sinVideoBuilder++;
        var badgeEstado = tieneVideo
          ? '<span style="font-size:10px; color:#4ade80; font-weight:700;">Vídeo Excel listo' + (vidInfo && vidInfo.video_type ? ' (' + vidInfo.video_type.toUpperCase() + ')' : '') + '</span>'
          : (dbMatch ? '<span style="font-size:10px; color:#f59e0b; font-weight:700;">Sin vídeo en Excel</span>' : '<span style="font-size:10px; color:#f87171; font-weight:700;">Sin vídeo enlazado</span>');

        html += '  <div class="builder-ex-row">';
        html += '    <div class="builder-ex-top" style="gap:8px;">';
        html += '      <div style="flex:1; min-width:0;">';
        html += '        <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">';
        html += '          <span style="font-size:11px; color:var(--text-dim); font-weight:800;">#' + (e + 1) + '</span>';
        html += '          <input type="text" class="form-input b-ex-name" data-d="' + d + '" data-e="' + e + '" value="' + escaparHTML(ex.nombre) + '" style="padding:5px 8px; font-size:13px; font-weight:700;">';
        html += '        </div>';
        html += '        <div>' + badgeEstado + (ex.nombreOriginalPdf && ex.nombreOriginalPdf !== ex.nombre ? ' <span style="font-size:10px; color:var(--text-dim);">· PDF: ' + escaparHTML(ex.nombreOriginalPdf) + '</span>' : '') + '</div>';
        html += '      </div>';
        html += '      <div style="display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end;">';
        html += '        <button type="button" class="btn-secondary-sm btn-b-cgm-drop" data-d="' + d + '" data-e="' + e + '" title="Aplicar estructura Top Set + Descarga −20%">Top + −20%</button>';
        html += '        <button type="button" class="btn-secondary-sm btn-b-swap" data-d="' + d + '" data-e="' + e + '">Asociar BD</button>';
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
        html += '    <div class="builder-ex-notes-row"><input type="text" class="form-input b-ex-notes" data-d="' + d + '" data-e="' + e + '" value="' + escaparHTML(ex.indicaciones || '') + '" placeholder="Indicaciones / RIR / RPE para el cliente..."></div>';
        html += '    <details class="builder-sets-details" data-key="' + d + ':' + e + '"' + (abiertosDetails[d + ':' + e] ? ' open' : '') + '>';
        html += '      <summary>Personalizar cada serie (' + (ex.series ? ex.series.length : 0) + ')</summary>';
        html += '      <div class="builder-sets-list">';
        for (var srIdx = 0; srIdx < (ex.series || []).length; srIdx++) {
          var srObj = ex.series[srIdx];
          html += '        <div class="builder-set-line">';
          html += '          <span class="builder-set-num">#' + (srIdx + 1) + '</span>';
          html += '          <select class="form-select b-set-type" data-d="' + d + '" data-e="' + e + '" data-s="' + srIdx + '">';
          var optsTipo = [
            ['normal', 'SERIE', 'Normal'],
            ['calentamiento', 'CAL', 'Calentamiento'],
            ['pesada', 'FUERTE', 'Top Set / Fuerte'],
            ['descarga', 'LIGERA -20%', 'Ligera −20%'],
            ['descendente', 'BAJANDO', 'Drop / Bajando'],
            ['fallo', 'AL LÍMITE', 'Al fallo']
          ];
          for (var ot = 0; ot < optsTipo.length; ot++) {
            html += '            <option value="' + optsTipo[ot][0] + '" data-badge="' + optsTipo[ot][1] + '"' + ((srObj.tipo || 'normal') === optsTipo[ot][0] ? ' selected' : '') + '>' + optsTipo[ot][2] + '</option>';
          }
          html += '          </select>';
          html += '          <input type="text" class="form-input b-set-reps" data-d="' + d + '" data-e="' + e + '" data-s="' + srIdx + '" value="' + escaparHTML(srObj.repeticionesObjetivo || '10') + '" placeholder="Reps">';
          html += '        </div>';
        }
        html += '      </div>';
        html += '      <div class="builder-sets-actions">';
        html += '        <button type="button" class="btn-builder-set-op b-set-add" data-d="' + d + '" data-e="' + e + '">+ Añadir serie</button>';
        if ((ex.series || []).length > 1) {
          html += '      <button type="button" class="btn-builder-set-op b-set-rem" data-d="' + d + '" data-e="' + e + '">− Quitar última</button>';
        }
        html += '      </div>';
        html += '    </details>';
        html += '  </div>';
      }

      html += '  <button type="button" class="btn-secondary-sm btn-builder-add-ex" data-day-idx="' + d + '" style="width:100%; padding:8px;">+ Añadir Ejercicio al Día ' + (d + 1) + '</button>';
      html += '</div>';
    }
    cont.innerHTML = html;

    var warnBanner = $('builderVideoWarningBanner');
    if (warnBanner) {
      if (totalEjBuilder === 0) {
        warnBanner.style.display = 'none';
      } else if (sinVideoBuilder > 0) {
        warnBanner.className = 'builder-video-banner is-warn';
        warnBanner.style.display = 'block';
        warnBanner.textContent = (sinVideoBuilder === 1 ? '1 ejercicio sin vídeo enlazado' : (sinVideoBuilder + ' ejercicios sin vídeo enlazado')) + ' · Pulsa "Asociar BD" para vincular su vídeo del catálogo.';
      } else {
        warnBanner.className = 'builder-video-banner is-ok';
        warnBanner.style.display = 'block';
        warnBanner.textContent = 'Todos los ejercicios (' + totalEjBuilder + '/' + totalEjBuilder + ') tienen vídeo listo.';
      }
    }

    cont.querySelectorAll('.builder-day-name').forEach(function(inp) {
      inp.addEventListener('input', function() {
        rutinaEnConstruccion.dias[inp.dataset.dayIdx].nombre = inp.value;
      });
    });

    cont.querySelectorAll('.b-ex-name').forEach(function(inp) {
      inp.addEventListener('input', function() {
        rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e].nombre = inp.value;
      });
    });

    cont.querySelectorAll('.btn-builder-up-day').forEach(function(b) {
      b.addEventListener('click', function() {
        var idxD = parseInt(b.dataset.dayIdx, 10);
        if (idxD <= 0) return;
        var tmpD = rutinaEnConstruccion.dias[idxD - 1];
        rutinaEnConstruccion.dias[idxD - 1] = rutinaEnConstruccion.dias[idxD];
        rutinaEnConstruccion.dias[idxD] = tmpD;
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.btn-builder-down-day').forEach(function(b) {
      b.addEventListener('click', function() {
        var idxD = parseInt(b.dataset.dayIdx, 10);
        if (idxD >= rutinaEnConstruccion.dias.length - 1) return;
        var tmpD = rutinaEnConstruccion.dias[idxD + 1];
        rutinaEnConstruccion.dias[idxD + 1] = rutinaEnConstruccion.dias[idxD];
        rutinaEnConstruccion.dias[idxD] = tmpD;
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.btn-builder-dup-day').forEach(function(b) {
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
      });
    });

    cont.querySelectorAll('.btn-builder-del-day').forEach(function(b) {
      b.addEventListener('click', function() {
        if (rutinaEnConstruccion.dias.length <= 1) return mostrarToast('La rutina debe tener al menos 1 día');
        rutinaEnConstruccion.dias.splice(parseInt(b.dataset.dayIdx, 10), 1);
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.btn-builder-add-ex').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirBuscadorEjercicios('builder', parseInt(b.dataset.dayIdx, 10), 0);
      });
    });

    cont.querySelectorAll('.btn-b-up').forEach(function(b) {
      b.addEventListener('click', function() {
        var arr = rutinaEnConstruccion.dias[b.dataset.d].ejercicios;
        var idx = parseInt(b.dataset.e, 10);
        var tmp = arr[idx - 1]; arr[idx - 1] = arr[idx]; arr[idx] = tmp;
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.btn-b-down').forEach(function(b) {
      b.addEventListener('click', function() {
        var arr = rutinaEnConstruccion.dias[b.dataset.d].ejercicios;
        var idx = parseInt(b.dataset.e, 10);
        var tmp = arr[idx + 1]; arr[idx + 1] = arr[idx]; arr[idx] = tmp;
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.btn-b-del').forEach(function(b) {
      b.addEventListener('click', function() {
        rutinaEnConstruccion.dias[b.dataset.d].ejercicios.splice(parseInt(b.dataset.e, 10), 1);
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.b-series-count').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
        var cant = Math.min(15, Math.max(1, parseInt(inp.value, 10) || 3));
        var repObj = (ex.series[0] ? ex.series[0].repeticionesObjetivo : 10);
        while (ex.series.length < cant) ex.series.push({ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: repObj });
        if (ex.series.length > cant) ex.series.length = cant;
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.b-reps-target').forEach(function(inp) {
      inp.addEventListener('input', function() {
        var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
        for (var s = 0; s < ex.series.length; s++) ex.series[s].repeticionesObjetivo = inp.value;
      });
    });

    cont.querySelectorAll('.b-rest-secs').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
        ex.descansoSegs = Math.max(15, parseInt(inp.value, 10) || 90);
      });
    });

    cont.querySelectorAll('.b-ex-notes').forEach(function(inp) {
      inp.addEventListener('input', function() {
        var ex = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e];
        ex.indicaciones = inp.value;
      });
    });

    cont.querySelectorAll('.btn-b-swap').forEach(function(b) {
      b.addEventListener('click', function() {
        abrirBuscadorEjercicios('builder-swap', parseInt(b.dataset.d, 10), parseInt(b.dataset.e, 10));
      });
    });

    cont.querySelectorAll('.btn-b-cgm-drop').forEach(function(b) {
      b.addEventListener('click', function() {
        var ex = rutinaEnConstruccion.dias[b.dataset.d].ejercicios[b.dataset.e];
        if (!ex) return;
        ex.series = [
          { tipo: 'calentamiento', insignia: 'CAL', repeticionesObjetivo: 12 },
          { tipo: 'pesada', insignia: 'FUERTE', repeticionesObjetivo: 8 },
          { tipo: 'descarga', insignia: 'LIGERA -20%', repeticionesObjetivo: 10 },
          { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 12 }
        ];
        renderizarDiasConstructor();
        mostrarToast('Series Top Set + −20% aplicadas a ' + ex.nombre);
      });
    });

    cont.querySelectorAll('.b-set-type').forEach(function(sel) {
      sel.addEventListener('change', function() {
        var sr = rutinaEnConstruccion.dias[sel.dataset.d].ejercicios[sel.dataset.e].series[sel.dataset.s];
        if (!sr) return;
        sr.tipo = sel.value;
        var opt = sel.options[sel.selectedIndex];
        sr.insignia = (opt && opt.dataset.badge) ? opt.dataset.badge : 'SERIE';
      });
    });

    cont.querySelectorAll('.b-set-reps').forEach(function(inp) {
      inp.addEventListener('input', function() {
        var sr = rutinaEnConstruccion.dias[inp.dataset.d].ejercicios[inp.dataset.e].series[inp.dataset.s];
        if (sr) sr.repeticionesObjetivo = inp.value;
      });
    });

    cont.querySelectorAll('.b-set-add').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ex = rutinaEnConstruccion.dias[btn.dataset.d].ejercicios[btn.dataset.e];
        if (!ex) return;
        if (!Array.isArray(ex.series)) ex.series = [];
        var ult = ex.series.length > 0 ? ex.series[ex.series.length - 1] : { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 };
        ex.series.push({ tipo: ult.tipo || 'normal', insignia: ult.insignia || 'SERIE', repeticionesObjetivo: ult.repeticionesObjetivo || 10 });
        renderizarDiasConstructor();
      });
    });

    cont.querySelectorAll('.b-set-rem').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ex = rutinaEnConstruccion.dias[btn.dataset.d].ejercicios[btn.dataset.e];
        if (!ex || !Array.isArray(ex.series) || ex.series.length <= 1) return;
        ex.series.pop();
        renderizarDiasConstructor();
      });
    });
  }

  async function guardarRutinaDesdeConstructor() {
    if (!rutinaEnConstruccion) return;
    var titulo = ($('builderRoutineTitle') && $('builderRoutineTitle').value || '').trim();
    if (!titulo) return global.alert('Escribe un nombre para la rutina.');

    rutinaEnConstruccion.titulo = titulo;
    rutinaEnConstruccion.descripcion = ($('builderRoutineDesc') && $('builderRoutineDesc').value || '').trim();
    for (var d = 0; d < rutinaEnConstruccion.dias.length; d++) {
      rutinaEnConstruccion.dias[d].numero = d + 1;
      rutinaEnConstruccion.dias[d].titulo = 'DÍA ' + (d + 1);
      if (!rutinaEnConstruccion.dias[d].id) rutinaEnConstruccion.dias[d].id = 'D' + (d + 1);
    }

    var btn = $('btnSaveBuilder');
    var btnTop = $('btnSaveBuilderTop');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    if (btnTop) btnTop.disabled = true;

    try {
      if (builderContext.modo === 'client_direct' && builderContext.assignmentId) {
        await AdminCloud().actualizarRutinaAsignadaDirecta(builderContext.assignmentId, rutinaEnConstruccion);
        mostrarToast('Rutina del cliente actualizada en la nube');
      } else if (builderContext.modo === 'client_assign' && builderContext.clientId) {
        // Guardar también en biblioteca maestra si es nueva y asignar al cliente
        if (!rutinaEnConstruccion.id) {
          rutinaEnConstruccion.id = 'rut_' + Date.now().toString(36);
        }
        await AdminCloud().guardarRutinaMaestra(rutinaEnConstruccion);
        await confirmarAsignacionCliente(builderContext.clientId, rutinaEnConstruccion);
      } else {
        await AdminCloud().guardarRutinaMaestra(rutinaEnConstruccion);
        mostrarToast('Rutina guardada en Biblioteca Maestra');
      }

      cerrarConstructorRutina();
      await cargarTodosLosDatosAdmin();
    } catch (err) {
      global.alert('Error guardando rutina: ' + traducirErrorFirebase(err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar rutina'; }
      if (btnTop) btnTop.disabled = false;
    }
  }

  // ===========================================================================
  // BUSCADOR DE EJERCICIOS, CATÁLOGO Y PDF
  // ===========================================================================
  function poblarGruposEnSelect(selectEl) {
    if (!selectEl || !DB) return;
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
    if ($('pickerSearchInput')) $('pickerSearchInput').value = '';
    if ($('btnPickerCustomNoVideo')) {
      $('btnPickerCustomNoVideo').style.display = (modo === 'builder-swap') ? 'inline-flex' : 'none';
    }
    renderizarResultadosPicker();
    if ($('exercisePickerModal')) $('exercisePickerModal').classList.add('open');
  }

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

  function renderizarResultadosPicker() {
    var cont = $('pickerResultsContainer');
    if (!cont || !DB) return;
    var txt = DB.normalizar(($('pickerSearchInput') && $('pickerSearchInput').value) || '');
    var grp = ($('pickerGroupSelect') && $('pickerGroupSelect').value) || '';
    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      return coincideBusquedaEjercicio(ex, txt);
    });

    if (lista.length === 0) {
      cont.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-dim);">No hay coincidencias. Usa "Marcar sin vídeo" o "+ Crear Ejercicio Nuevo".</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < lista.length; i++) {
      var ex = lista[i];
      var vidP = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ex) : null;
      var tieneVid = !!(vidP && vidP.tieneVideo);
      html += '<div class="catalog-ex-item" style="margin-bottom:6px; cursor:pointer;" data-db-id="' + escaparHTML(ex.id) + '">';
      html += '  <div><strong>' + escaparHTML(ex.nombre) + '</strong><div style="font-size:11px; color:var(--text-dim);">' + escaparHTML(ex.grupo || 'General') + (tieneVid ? ' · Con vídeo' : ' · Sin vídeo') + '</div></div>';
      html += '  <button type="button" class="btn-primary-sm">Elegir</button>';
      html += '</div>';
    }
    cont.innerHTML = html;

    cont.querySelectorAll('.catalog-ex-item').forEach(function(row) {
      row.addEventListener('click', function() {
        var ej = DB.buscar(row.dataset.dbId);
        if (!ej || !rutinaEnConstruccion) return;
        if (destinoPicker.modo === 'builder') {
          var dia = rutinaEnConstruccion.dias[destinoPicker.dayIdx];
          if (dia) {
            dia.ejercicios.push({
              id: 'ex_' + Date.now().toString(36) + '_' + dia.ejercicios.length,
              dbId: ej.id,
              nombre: ej.nombre,
              indicaciones: '',
              descansoSegs: 90,
              series: [
                { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
                { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 },
                { tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }
              ]
            });
            renderizarDiasConstructor();
          }
        } else if (destinoPicker.modo === 'builder-swap') {
          var diaSw = rutinaEnConstruccion.dias[destinoPicker.dayIdx];
          var exSw = diaSw ? diaSw.ejercicios[destinoPicker.exIdx] : null;
          if (exSw) {
            var origPdf = exSw.nombreOriginalPdf || exSw.nombre;
            exSw.dbId = ej.id;
            exSw.nombre = ej.nombre;
            if (origPdf) guardarSinonimoPdfAdmin(origPdf, ej.id);
            renderizarDiasConstructor();
            mostrarToast('Enlazado a "' + ej.nombre + '"');
          }
        }
        if ($('exercisePickerModal')) $('exercisePickerModal').classList.remove('open');
      });
    });
  }

  function abrirModalEjercicioCatalogo(exExistente) {
    editandoEjercicioCatalogo = exExistente || null;
    if ($('customExerciseModalTitle')) {
      $('customExerciseModalTitle').textContent = exExistente ? 'Editar Ejercicio y Vídeo' : 'Nuevo Ejercicio en Catálogo';
    }
    if ($('customExNameInput')) $('customExNameInput').value = exExistente ? (exExistente.nombre || '') : '';
    if ($('customExGroupSelect')) {
      var g = exExistente && exExistente.grupo ? exExistente.grupo.split(' ')[0] : 'Pecho';
      $('customExGroupSelect').value = g;
      if ($('customExGroupSelect').value !== g) $('customExGroupSelect').value = 'Pecho';
    }
    if ($('customExVideoInput')) {
      var vidAct = exExistente && global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(exExistente) : null;
      $('customExVideoInput').value = (exExistente && (exExistente.video_url || (vidAct && vidAct.tieneVideo ? vidAct.video_url : ''))) || '';
    }
    if ($('customExVideoVerifyMsg')) {
      $('customExVideoVerifyMsg').style.display = 'none';
      $('customExVideoVerifyMsg').textContent = '';
    }
    if ($('customExerciseModal')) $('customExerciseModal').classList.add('open');
  }

  function renderizarCatalogoAdmin() {
    var cont = $('adminCatalogList');
    if (!cont || !DB) return;
    poblarGruposEnSelectPreservando($('adminCatalogGroup'));

    var txt = DB.normalizar(($('adminCatalogSearch') && $('adminCatalogSearch').value) || '');
    var grp = ($('adminCatalogGroup') && $('adminCatalogGroup').value) || '';
    var vFilt = ($('adminCatalogVideoFilter') && $('adminCatalogVideoFilter').value) || 'all';

    var lista = DB.obtenerLista().filter(function(ex) {
      if (grp && (ex.grupo || '').indexOf(grp) === -1) return false;
      if (!coincideBusquedaEjercicio(ex, txt)) return false;
      var vidInfo = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ex) : null;
      var tieneVid = !!(vidInfo && vidInfo.tieneVideo);
      if (vFilt === 'with_video' && !tieneVid) return false;
      if (vFilt === 'no_video' && tieneVid) return false;
      return true;
    });

    if ($('adminCatalogCountBadge')) {
      $('adminCatalogCountBadge').textContent = lista.length;
    }

    if (lista.length === 0) {
      cont.innerHTML = '<p class="helper-text">No hay ejercicios con ese filtro.</p>';
      return;
    }

    var html = '';
    for (var i = 0; i < lista.length; i++) {
      var ex = lista[i];
      var vidInfo = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ex) : null;
      var tieneVid = !!(vidInfo && vidInfo.tieneVideo);
      var badgeVid = tieneVid
        ? '<span class="status-pill status-active">' + escaparHTML((vidInfo && vidInfo.video_type ? vidInfo.video_type : 'OK').toUpperCase()) + '</span>'
        : '<span class="status-pill status-inactive">Sin vídeo</span>';

      html += '<div class="catalog-ex-item admin-catalog-card">';
      html += '  <div class="catalog-card-head">';
      html += '    <div class="catalog-card-title-wrap">';
      html += '      <strong class="catalog-card-title"><span class="catalog-video-dot ' + (tieneVid ? 'has-video' : 'missing-video') + '" title="' + (tieneVid ? 'Vídeo configurado' : 'Sin vídeo configurado') + '"></span>' + escaparHTML(ex.nombre) + '</strong>';
      html += '      <div class="catalog-card-sub">' + escaparHTML(ex.grupo || 'General') + ' · ' + (ex.video_url ? 'Cloudflare R2' : (ex.id.indexOf('ex_custom_') === 0 ? 'Nube' : 'Base CGM')) + '</div>';
      html += '    </div>';
      html += '    ' + badgeVid;
      html += '  </div>';
      html += '  <div class="catalog-card-actions">';
      if (tieneVid) {
        html += '    <button type="button" class="btn-primary-sm btn-admin-play-ex" data-ex-id="' + escaparHTML(ex.id) + '" title="Ver vídeo">' + SVG.play + ' Ver</button>';
      }
      html += '    <button type="button" class="btn-secondary-sm btn-admin-edit-ex" data-ex-id="' + escaparHTML(ex.id) + '">Editar vídeo</button>';
      html += '  </div>';
      html += '</div>';
    }
    cont.innerHTML = html;

    cont.querySelectorAll('.btn-admin-play-ex').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ej = DB.buscar(btn.dataset.exId);
        if (ej) abrirPrevisualizacionVideoAdmin(ej);
      });
    });

    cont.querySelectorAll('.btn-admin-edit-ex').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ej = DB.buscar(btn.dataset.exId);
        if (ej) abrirModalEjercicioCatalogo(ej);
      });
    });
  }

  function poblarGruposEnSelectPreservando(selectEl) {
    if (!selectEl || selectEl.options.length > 1) return;
    poblarGruposEnSelect(selectEl);
  }

  async function procesarArchivoPDFAdmin(archivo) {
    if (!archivo || !archivo.name.toLowerCase().endsWith('.pdf')) {
      return global.alert('Selecciona un archivo PDF válido.');
    }
    if (!PdfParser) return global.alert('El lector PDF no se ha cargado.');
    if ($('pdfStatusBox')) $('pdfStatusBox').style.display = 'block';
    if ($('pdfStatusText')) $('pdfStatusText').textContent = 'Analizando PDF en tu navegador...';

    try {
      var rutina = await PdfParser.parsear(archivo);
      if ($('pdfUploadModal')) $('pdfUploadModal').classList.remove('open');
      if ($('pdfStatusBox')) $('pdfStatusBox').style.display = 'none';
      abrirConstructorPostPdf(rutina);
    } catch (err) {
      if ($('pdfStatusText')) $('pdfStatusText').textContent = 'Error: ' + err.message;
    }
  }

  function abrirConstructorPostPdf(rutina) {
    if (pdfDestinoClienteId) {
      var cl = clientesCache.filter(function(c) { return c.id === pdfDestinoClienteId; })[0];
      builderContext = { modo: 'client_assign', clientId: pdfDestinoClienteId, assignmentId: null };
      pdfDestinoClienteId = null;
      abrirConstructorRutina(rutina, 'Se guardará en biblioteca y se asignará a ' + (cl ? (cl.displayName || cl.username) : 'este cliente'));
    } else {
      builderContext = { modo: 'master', clientId: null, assignmentId: null };
      abrirConstructorRutina(rutina, 'Revisa los días, ejercicios y vídeos detectados antes de guardar');
    }
    mostrarToast('Rutina procesada: revisa las coincidencias y guarda');
  }

  // ===========================================================================
  // HISTORIAL DE SESIONES DE CLIENTE
  // ===========================================================================
  async function abrirModalHistorialCliente(clientId) {
    var cl = clientesCache.filter(function(c) { return c.id === clientId; })[0];
    if ($('clientHistoryNameTitle')) $('clientHistoryNameTitle').textContent = cl ? (cl.displayName || cl.username) : clientId;
    var body = $('clientHistoryBody');
    var analyticsWrap = $('clientHistoryAnalyticsWrap');
    if (analyticsWrap) analyticsWrap.style.display = 'none';
    if (body) body.innerHTML = '<p class="helper-text">Cargando sesiones y métricas...</p>';
    if ($('clientHistoryModal')) $('clientHistoryModal').classList.add('open');

    try {
      var resHist = await Promise.all([
        AdminCloud().listarLogsCliente(clientId),
        AdminCloud().obtenerMetricasCliente ? AdminCloud().obtenerMetricasCliente(clientId) : Promise.resolve(metricasClientesCache[clientId] || {})
      ]);
      var sesiones = resHist[0] || [];
      var metricas = resHist[1] || {};
      metricasClientesCache[clientId] = metricas;

      var pesos = Array.isArray(metricas.pesosCorporales) ? metricas.pesosCorporales : [];
      var notasObj = (metricas.notasEjercicios && typeof metricas.notasEjercicios === 'object') ? metricas.notasEjercicios : {};

      historialClienteActualCharts = sesiones.map(function(s) {
        return {
          fecha: s.date,
          volumenKg: s.volumeKg || 0,
          ejercicios: s.exercises || []
        };
      });

      pesosClienteActualCharts = pesos.slice();
      adminHistoryRangoDias = 0;
      document.querySelectorAll('#adminHistoryRangeBtns .range-pill-btn').forEach(function(b) {
        b.classList.toggle('active', parseInt(b.dataset.adminDays, 10) === 0);
      });
      var Charts = global.ENTRENO_CHARTS;
      if (analyticsWrap && (sesiones.length > 0 || pesos.length > 0 || Object.keys(notasObj).length > 0 || (cl && Array.isArray(cl.awardedTrophies) && cl.awardedTrophies.length > 0))) {
        analyticsWrap.style.display = 'block';
        var ahoraMs = Date.now();
        var hace7 = ahoraMs - (7 * 86400000);
        var hace14 = ahoraMs - (14 * 86400000);
        var vol7 = 0;
        var volPrev7 = 0;
        for (var v = 0; v < sesiones.length; v++) {
          var tSes = new Date(sesiones[v].date).getTime();
          if (tSes >= hace7) vol7 += (sesiones[v].volumeKg || 0);
          else if (tSes >= hace14) volPrev7 += (sesiones[v].volumeKg || 0);
        }
        var diffPct = volPrev7 > 0 ? Math.round(((vol7 - volPrev7) / volPrev7) * 100) : null;
        var trendStr = diffPct !== null ? ((diffPct >= 0 ? ' +' : ' ') + diffPct + '% vs sem. ant.') : '';
        var racha = Charts && Charts.calcularRachaSemanas ? Charts.calcularRachaSemanas(historialClienteActualCharts) : 0;
        var ultPeso = pesos.length > 0 ? pesos[pesos.length - 1] : null;
        var pesoTxt = ultPeso && (ultPeso.peso || ultPeso.pesoKg) ? ((ultPeso.peso || ultPeso.pesoKg) + ' kg') : '--';

        if ($('adminHistoryKpisRow')) {
          $('adminHistoryKpisRow').innerHTML =
            '<div class="cloud-stat-chip"><strong>' + sesiones.length + '</strong><small>Sesiones</small></div>' +
            '<div class="cloud-stat-chip"><strong>' + racha + ' sem</strong><small>Racha</small></div>' +
            '<div class="cloud-stat-chip"><strong>' + (vol7 >= 1000 ? (Math.round(vol7 / 100) / 10) + ' t' : vol7 + ' kg') + '</strong><small>Vol. 7d' + escaparHTML(trendStr) + '</small></div>' +
            '<div class="cloud-stat-chip"><strong>' + escaparHTML(pesoTxt) + '</strong><small>Peso actual</small></div>';
        }

        var selEx = $('adminHistoryExSelect');
        var chartCard = $('adminHistoryChartCard');
        var usados = {};
        for (var h = 0; h < historialClienteActualCharts.length; h++) {
          var exLista = historialClienteActualCharts[h].ejercicios || [];
          for (var eIdx = 0; eIdx < exLista.length; eIdx++) {
            var kEx = exLista[eIdx].dbId || exLista[eIdx].nombre;
            if (kEx && !usados[kEx]) usados[kEx] = exLista[eIdx].nombre || kEx;
          }
        }
        var exKeys = Object.keys(usados);
        if (chartCard && selEx && exKeys.length > 0 && Charts) {
          chartCard.style.display = 'block';
          selEx.innerHTML = exKeys.map(function(k) {
            return '<option value="' + escaparHTML(k) + '">' + escaparHTML(usados[k]) + '</option>';
          }).join('');
          Charts.renderizarGraficaProgresionEjercicio('adminHistoryExChart', exKeys[0], historialClienteActualCharts, 0);
        } else if (chartCard) {
          chartCard.style.display = 'none';
        }

        var wCard = $('adminHistoryWeightCard');
        if (wCard && Charts && pesos.length > 0) {
          wCard.style.display = 'block';
          Charts.renderizarGraficaPesoCorporal('adminHistoryBodyWeightChart', pesos);
        } else if (wCard) {
          wCard.style.display = 'none';
        }

        var nCard = $('adminHistoryNotesCard');
        var notaKeys = Object.keys(notasObj).filter(function(k) { return String(notasObj[k] || '').trim(); });
        if (nCard && notaKeys.length > 0) {
          nCard.style.display = 'block';
          nCard.innerHTML = '<strong style="font-size:12px; display:block; margin-bottom:6px; color:var(--accent-light);">Notas de máquina del cliente</strong>' +
            notaKeys.map(function(k) {
              var ejInfo = DB ? DB.buscar(k) : null;
              return '<div style="font-size:11px; color:var(--text-muted); margin-bottom:2px;">• <strong>' + escaparHTML(ejInfo ? ejInfo.nombre : k) + ':</strong> ' + escaparHTML(notasObj[k]) + '</div>';
            }).join('');
        } else if (nCard) {
          nCard.style.display = 'none';
        }

        var prsCard = $('adminHistoryPrsCard');
        var prsMapa = {};
        for (var pS = 0; pS < sesiones.length; pS++) {
          var pExs = sesiones[pS].exercises || [];
          for (var pE = 0; pE < pExs.length; pE++) {
            var pEx = pExs[pE];
            var pKey = pEx.dbId || pEx.nombre;
            if (!pKey) continue;
            var hechasPr = (pEx.series || []).filter(function(sr) { return sr.completada && parseFloat(sr.peso) > 0; });
            for (var pR = 0; pR < hechasPr.length; pR++) {
              var kgVal = parseFloat(hechasPr[pR].peso) || 0;
              var repsVal = parseInt(hechasPr[pR].repeticiones, 10) || 0;
              if (!prsMapa[pKey] || kgVal > prsMapa[pKey].kg) {
                prsMapa[pKey] = { nombre: pEx.nombre || pKey, kg: kgVal, reps: repsVal };
              }
            }
          }
        }
        var topPrs = Object.keys(prsMapa).map(function(k) { return prsMapa[k]; }).sort(function(a, b) { return b.kg - a.kg; }).slice(0, 6);
        if (prsCard && topPrs.length > 0) {
          prsCard.style.display = 'block';
          prsCard.innerHTML = '<strong style="font-size:12px; display:block; margin-bottom:6px; color:#4ade80;">Mejores marcas actuales</strong>' +
            '<div class="pr-chips-grid">' +
            topPrs.map(function(pr) {
              return '<div class="pr-chip-item"><span>' + escaparHTML(pr.nombre) + '</span><strong>' + pr.kg + ' kg × ' + (pr.reps || '-') + '</strong></div>';
            }).join('') +
            '</div>';
        } else if (prsCard) {
          prsCard.style.display = 'none';
        }

        var trfCard = $('adminHistoryTrophiesCard');
        if (trfCard && Charts && Charts.calcularTrofeosCliente) {
          var trfInfo = Charts.calcularTrofeosCliente(sesiones, cl ? cl.awardedTrophies : []);
          trfCard.style.display = 'block';
          var trfHtml = '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">' +
            '<strong style="font-size:12px; color:var(--accent-light);">Trofeos y reconocimientos (' + trfInfo.todos.length + ')</strong>' +
            '<button type="button" class="btn-secondary-sm btn-hist-open-trophy">+ Entregar premio</button></div>';
          if (trfInfo.todos.length === 0) {
            trfHtml += '<div style="font-size:11px; color:var(--text-dim);">Aún no ha desbloqueado trofeos.</div>';
          } else {
            trfHtml += '<div class="trophy-shelf-mini">' + trfInfo.todos.map(function(t) {
              return '<div class="trophy-mini-badge tier-' + escaparHTML(t.tier) + '">' + Charts.svgTrofeoPorTier(t) +
                '<div><strong>' + escaparHTML(t.nombre) + '</strong><small>' + escaparHTML(t.motivo) + '</small></div></div>';
            }).join('') + '</div>';
          }
          trfCard.innerHTML = trfHtml;
          var btnHT = trfCard.querySelector('.btn-hist-open-trophy');
          if (btnHT) btnHT.addEventListener('click', function() { abrirModalTrofeosCliente(clientId); });
        }
      }

      var waHistBtn = $('btnSendClientHistoryWa');
      if (waHistBtn) {
        var nomWa = cl ? (cl.displayName || cl.username) : clientId;
        var ultSes = sesiones && sesiones[0] ? sesiones[0] : null;
        var msgHistWa = ultSes
          ? ('¡Buenas ' + nomWa + '! Acabo de revisar tu último entreno "' + (ultSes.dayTitle || ultSes.routineTitle || '') + '" (' + (ultSes.volumeKg || 0) + ' kg movidos). ')
          : ('¡Buenas ' + nomWa + '! ¿Cómo va la semana de entrenos? Recuerda registrar tus series en la app para que podamos ir ajustando pesos.');
        waHistBtn.href = construirUrlWhatsApp(msgHistWa, cl && cl.clientPhone);
      }

      if (!sesiones || sesiones.length === 0) {
        historialClienteWaTexto = '';
        body.innerHTML = '<p class="helper-text" style="text-align:center; padding:18px;">Este cliente todavía no ha registrado entrenamientos.</p>';
        return;
      }

      var html = '';
      var lineas = ['RESUMEN ' + ((cl ? cl.displayName : clientId) || '').toUpperCase() + ' · CGM PERFORMANCE', ''];
      for (var i = 0; i < sesiones.length; i++) {
        var s = sesiones[i];
        var fStr = formatearFechaCorta(s.date);
        lineas.push((s.dayTitle || s.routineTitle || 'Sesión') + ' (' + fStr + ') · ' + (s.volumeKg || 0) + ' kg' + (s.effort ? ' · ' + s.effort : ''));
        html += '<div class="history-item-card">';
        html += '  <div class="history-item-top"><strong>' + escaparHTML(s.dayTitle || s.routineTitle || 'Sesión') + '</strong><span style="font-size:11px; color:var(--text-dim);">' + escaparHTML(fStr) + '</span></div>';
        html += '  <div style="font-size:11px; color:var(--accent-light); margin-bottom:4px;">' + (s.durationMinutes || 0) + ' min · ' + (s.completedSets || 0) + ' series · ' + (s.volumeKg || 0) + ' kg' + (s.effort ? ' · ' + escaparHTML(s.effort) : '') + '</div>';
        var exs = s.exercises || [];
        for (var e = 0; e < exs.length; e++) {
          var hechas = (exs[e].series || []).filter(function(sr) { return sr.completada; });
          if (hechas.length === 0) continue;
          var lineTxt = exs[e].nombre + ': ' + hechas.map(function(sr) { return (sr.peso || '0') + 'kg×' + (sr.repeticiones || '-'); }).join(', ');
          lineas.push('• ' + lineTxt);
          html += '<div style="font-size:11px; color:var(--text-muted);">• ' + escaparHTML(lineTxt) + '</div>';
        }
        lineas.push('');
        html += '</div>';
      }
      historialClienteWaTexto = lineas.join('\n');
      body.innerHTML = html;
    } catch (err) {
      body.innerHTML = '<p class="helper-text" style="color:#f87171;">Error leyendo sesiones: ' + escaparHTML(traducirErrorFirebase(err)) + '</p>';
    }
  }

  // ===========================================================================
  // PLANTILLAS Y EJERCICIOS CUSTOM
  // ===========================================================================
  function abrirPrevisualizacionVideoAdmin(ej) {
    var vidInfo = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.resolverVideoDeEjercicio(ej) : null;
    if (!vidInfo || !vidInfo.tieneVideo) return;
    if ($('adminVideoPreviewTitle')) $('adminVideoPreviewTitle').textContent = ej.nombre || 'Vídeo';
    var mount = $('adminVideoPreviewMount');
    if (mount) {
      mount.innerHTML = '';
      if (vidInfo.video_type === 'mp4') {
        var v = document.createElement('video');
        v.src = vidInfo.video_url;
        v.controls = true;
        v.autoplay = true;
        v.loop = true;
        v.muted = false;
        v.defaultMuted = false;
        v.volume = 1;
        v.playsInline = true;
        v.setAttribute('playsinline', '');
        v.setAttribute('webkit-playsinline', '');
        v.style.width = '100%';
        v.style.maxHeight = '65vh';
        mount.appendChild(v);
        try {
          var pAdm = v.play();
          if (pAdm && typeof pAdm.catch === 'function') {
            pAdm.catch(function() { v.muted = true; v.play().catch(function() {}); });
          }
        } catch (e) {}
      } else {
        var ifr = document.createElement('iframe');
        ifr.src = vidInfo.embed_url || vidInfo.video_url;
        ifr.style.width = '100%';
        ifr.style.height = '380px';
        ifr.style.border = '0';
        ifr.allowFullscreen = true;
        mount.appendChild(ifr);
      }
    }
    if ($('adminVideoPreviewModal')) $('adminVideoPreviewModal').classList.add('open');
  }

  function cerrarPrevisualizacionVideoAdmin() {
    var mount = $('adminVideoPreviewMount');
    if (mount) {
      var v = mount.querySelector('video');
      if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} }
      mount.innerHTML = '';
    }
    if ($('adminVideoPreviewModal')) $('adminVideoPreviewModal').classList.remove('open');
  }

  function abrirModalTrofeosCliente(clientId) {
    var cl = clientesCache.filter(function(c) { return c.id === clientId; })[0];
    if (!cl) return;
    clientePremiandoId = clientId;
    if ($('awardTrophyClientLabel')) $('awardTrophyClientLabel').textContent = 'Premiar a ' + (cl.displayName || cl.username);
    if ($('awardTrophyTitleInput')) $('awardTrophyTitleInput').value = '';
    if ($('awardTrophyReasonInput')) $('awardTrophyReasonInput').value = '';
    if ($('awardTrophyTierSelect')) $('awardTrophyTierSelect').value = 'oro';
    if ($('awardTrophyIconSelect')) $('awardTrophyIconSelect').value = 'spartano';

    var Charts = global.ENTRENO_CHARTS;
    var logsCl = logsRecientesCache.filter(function(l) { return l.clientId === clientId; });
    var trf = (Charts && Charts.calcularTrofeosCliente) ? Charts.calcularTrofeosCliente(logsCl, cl.awardedTrophies) : null;
    var curList = $('awardTrophyCurrentList');
    if (curList && trf) {
      var totalAuto = Array.isArray(trf.catalogo) ? trf.catalogo.length : 8;
      var out = '<div style="font-size:11.5px; color:var(--text-dim); font-weight:700; margin-bottom:6px;">Logros automáticos (' + trf.desbloqueados.length + '/' + totalAuto + ' · ' + trf.totalSesiones + ' entrenos, ' + (trf.diasEntrenados || 0) + ' días · ' + contarSemanasUnicas(logsCl) + ' sem totales · Racha actual: ' + trf.rachaSemanas + ' sem): <strong style="color:var(--text-main);">' + escaparHTML(trf.mejorNombre) + '</strong></div>';
      if (trf.desbloqueados.length > 0) {
        out += '<div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:8px;">' + trf.desbloqueados.map(function(d) {
          return '<span class="badge-gold" style="font-size:10px; padding:3px 7px;">' + escaparHTML(d.nombre) + '</span>';
        }).join('') + '</div>';
      }
      if (trf.premiosCoach.length > 0) {
        out += '<div style="font-size:11px; color:var(--accent-light); font-weight:700; margin-bottom:4px;">Trofeos entregados por ti:</div>';
        out += trf.premiosCoach.map(function(p) {
          return '<div class="trophy-admin-item">' + Charts.svgTrofeoPorTier(p) +
            '<div style="flex:1; min-width:0;"><strong>' + escaparHTML(p.nombre) + '</strong><small>' + escaparHTML(p.motivo) + '</small></div>' +
            '<button type="button" class="btn-danger-ghost btn-revoke-trophy" data-tid="' + escaparHTML(p.id) + '" style="padding:4px 8px; font-size:11px;">Quitar</button></div>';
        }).join('');
      }
      curList.innerHTML = out;
      curList.querySelectorAll('.btn-revoke-trophy').forEach(function(b) {
        b.addEventListener('click', async function() {
          await AdminCloud().revocarTrofeoCliente(clientId, b.dataset.tid);
          mostrarToast('Trofeo retirado');
          await cargarTodosLosDatosAdmin();
          abrirModalTrofeosCliente(clientId);
        });
      });
    }
    if ($('awardTrophyModal')) $('awardTrophyModal').classList.add('open');
  }

  function abrirModalPlantillasAdmin() {
    var modal = $('templatesModal');
    var hdr = modal ? modal.querySelector('.modal-header h3') : null;
    if (hdr) hdr.textContent = 'Plantillas CGM listas para usar';
    var cont = $('templatesListContainer');
    var tpls = (DB && DB.plantillas) || [];
    var html = '';
    for (var i = 0; i < tpls.length; i++) {
      var t = tpls[i];
      html += '<div class="routine-item-card" style="margin-bottom:10px;">';
      html += '  <div class="routine-card-title">' + escaparHTML(t.nombre) + '</div>';
      html += '  <div class="routine-card-meta" style="margin:4px 0 8px;">' + escaparHTML(t.nivel || '') + ' · ' + escaparHTML(t.descripcion || '') + '</div>';
      html += '  <button type="button" class="btn-primary-sm btn-use-tpl" data-idx="' + i + '">Editar / Guardar como Rutina</button>';
      html += '</div>';
    }
    cont.innerHTML = html;
    cont.querySelectorAll('.btn-use-tpl').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var tpl = JSON.parse(JSON.stringify(tpls[parseInt(btn.dataset.idx, 10)]));
        if ($('templatesModal')) $('templatesModal').classList.remove('open');
        builderContext = { modo: 'master', clientId: null, assignmentId: null };
        abrirConstructorRutina({ id: null, titulo: tpl.nombre, descripcion: tpl.descripcion, dias: tpl.dias }, null);
      });
    });
    if ($('templatesModal')) $('templatesModal').classList.add('open');
  }

  // ===========================================================================
  // IMPORTADOR IDEMPOTENTE DESDE EXCEL (.xlsx / .csv)
  // ===========================================================================
  var excelSyncPlanActual = null;

  function abrirModalImportarExcel() {
    excelSyncPlanActual = null;
    if ($('excelPreviewWrap')) $('excelPreviewWrap').style.display = 'none';
    if ($('excelPreviewWarnings')) $('excelPreviewWarnings').style.display = 'none';
    if ($('excelPreviewList')) $('excelPreviewList').innerHTML = '';
    if ($('btnConfirmExcelSync')) {
      $('btnConfirmExcelSync').disabled = true;
      $('btnConfirmExcelSync').textContent = 'Sincronizar catálogo';
    }
    if ($('excelImportModal')) $('excelImportModal').classList.add('open');
  }

  function cerrarModalImportarExcel() {
    excelSyncPlanActual = null;
    if ($('excelImportModal')) $('excelImportModal').classList.remove('open');
  }

  async function procesarArchivoExcelAdmin(archivo) {
    if (!global.CGM_EXCEL_IMPORTER) return;
    try {
      var res = await global.CGM_EXCEL_IMPORTER.leerArchivoExcel(archivo);
      previsualizarFilasExcel(res.filas, archivo.name);
    } catch (err) {
      global.alert('Error leyendo el Excel: ' + err.message);
    }
  }

  function previsualizarFilasExcel(filas, nombreFuente) {
    if (!global.CGM_EXCEL_IMPORTER) return;
    var plan = global.CGM_EXCEL_IMPORTER.prepararSincronizacionFilas(
      filas,
      ejerciciosNubeCache,
      DB ? DB.listaBase : []
    );
    excelSyncPlanActual = plan;

    if ($('excelPreviewWrap')) $('excelPreviewWrap').style.display = 'block';
    if ($('excelPreviewStats')) {
      $('excelPreviewStats').innerHTML =
        '<div class="cloud-stat-chip"><strong>' + plan.total + '</strong><small>Total leídos</small></div>' +
        '<div class="cloud-stat-chip"><strong>' + plan.nuevos + '</strong><small>Nuevos</small></div>' +
        '<div class="cloud-stat-chip"><strong>' + plan.actualizados + '</strong><small>Actualizar</small></div>' +
        '<div class="cloud-stat-chip"><strong>' + plan.conVideo + '</strong><small>Con vídeo</small></div>';
    }

    var warnBox = $('excelPreviewWarnings');
    if (warnBox) {
      if (plan.advertencias.length > 0) {
        warnBox.style.display = 'block';
        warnBox.innerHTML = plan.advertencias.map(function(w) { return escaparHTML(w); }).join('<br>');
      } else {
        warnBox.style.display = 'none';
      }
    }

    var listEl = $('excelPreviewList');
    if (listEl) {
      if (plan.operaciones.length === 0) {
        listEl.innerHTML = '<p class="helper-text">No se detectó ninguna fila con la columna <code>nombre_ejercicio</code>.</p>';
      } else {
        listEl.innerHTML = plan.operaciones.map(function(op) {
          var badgeAcc = op.accion === 'actualizar'
            ? '<span class="badge-info">Actualizar</span>'
            : '<span class="badge-gold">Nuevo</span>';
          var badgeVid = op.tieneVideo
            ? ('<span style="color:#4ade80; font-size:11px; font-weight:700;">' + escaparHTML(op.video_type.toUpperCase()) + '</span>')
            : '<span style="color:var(--text-dim); font-size:11px;">Sin vídeo</span>';
          return '<div class="catalog-ex-item" style="padding:8px 10px;">' +
            '<div style="min-width:0; flex:1;"><strong>' + escaparHTML(op.nombre) + '</strong>' +
            '<div style="font-size:11px; color:var(--text-dim);">' + escaparHTML(op.grupo) + ' · ID: <code>' + escaparHTML(op.id) + '</code></div></div>' +
            '<div style="display:flex; gap:6px; align-items:center;">' + badgeVid + ' ' + badgeAcc + '</div>' +
            '</div>';
        }).join('');
      }
    }

    if ($('btnConfirmExcelSync')) {
      $('btnConfirmExcelSync').disabled = plan.operaciones.length === 0;
      $('btnConfirmExcelSync').textContent = 'Sincronizar ' + plan.operaciones.length + ' ejercicios (' + (nombreFuente || 'Excel') + ')';
    }
  }

  async function ejecutarSincronizacionExcelAdmin() {
    if (!excelSyncPlanActual || excelSyncPlanActual.operaciones.length === 0) return;
    var btn = $('btnConfirmExcelSync');
    if (btn) { btn.disabled = true; btn.textContent = 'Sincronizando en Firebase...'; }

    try {
      var res = await AdminCloud().sincronizarCatalogoEjerciciosExcel(excelSyncPlanActual.operaciones);
      cerrarModalImportarExcel();
      mostrarToast('Catálogo sincronizado: ' + res.procesados + ' ejercicios actualizados');
      await cargarTodosLosDatosAdmin();
    } catch (err) {
      global.alert('Error sincronizando Excel: ' + traducirErrorFirebase(err));
      if (btn) { btn.disabled = false; btn.textContent = 'Reintentar sincronización'; }
    }
  }

  function extraerIdsVideo(url) {
    if (global.CGM_VIDEO_UTILS) {
      return global.CGM_VIDEO_UTILS.detectarVideoDesdeUrl(url);
    }
    return { tieneVideo: false, video_url: '', video_type: 'none', driveUrl: '', driveId: '', vimeoId: '' };
  }

  // ===========================================================================
  // EVENTOS Y ARRANQUE
  // ===========================================================================
  function registrarEventosAdmin() {
    // Login entrenador
    escuchar($('adminLoginForm'), 'submit', async function(e) {
      e.preventDefault();
      var email = ($('adminLoginEmailInput') && $('adminLoginEmailInput').value || '').trim();
      var pass = ($('adminLoginPasswordInput') && $('adminLoginPasswordInput').value) || '';
      var errBox = $('adminLoginErrorBox');
      var btn = $('btnAdminLoginSubmit');
      if (errBox) errBox.style.display = 'none';
      if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }
      try {
        await AdminCloud().loginEntrenador(email, pass);
      } catch (err) {
        if (errBox) {
          errBox.style.display = 'block';
          errBox.textContent = traducirErrorFirebase(err);
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Entrar al Panel Admin'; }
      }
    });

    escuchar($('btnCopyAdminUid'), 'click', function() {
      var txt = $('adminUnauthorizedUid') ? $('adminUnauthorizedUid').textContent : '';
      if (txt && navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(function() { mostrarToast('UID copiado'); });
      }
    });
    escuchar($('btnAdminRetryAuth'), 'click', function() { global.location.reload(); });
    var salirAlLoginUnico = async function() {
      try { await AdminCloud().cerrarSesion(); } catch (e) {}
      global.location.replace('./');
    };
    escuchar($('btnAdminForceSignout'), 'click', salirAlLoginUnico);
    escuchar($('btnAdminLogout'), 'click', salirAlLoginUnico);
    escuchar($('btnAdminOpenMyPass'), 'click', function() {
      cambiarPestanaAdmin('admin-tab-settings');
      if ($('adminChangePassErrorBox')) $('adminChangePassErrorBox').style.display = 'none';
      if ($('adminCurPassInput')) {
        $('adminCurPassInput').scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(function() { if ($('adminCurPassInput')) $('adminCurPassInput').focus(); }, 180);
      }
    });
    escuchar($('btnAdminRefreshAll'), 'click', async function() {
      var btn = $('btnAdminRefreshAll');
      if (btn) { btn.disabled = true; btn.textContent = 'Actualizando...'; }
      try {
        await cargarTodosLosDatosAdmin();
        mostrarToast('Datos actualizados al día');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Actualizar'; }
      }
    });
    escuchar($('adminAlertQuickStrip'), 'click', function() {
      if ($('adminClientsStatusFilter')) $('adminClientsStatusFilter').value = 'attention';
      renderizarDashboardClientes();
      if ($('adminClientsContainer')) $('adminClientsContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Navegación pestañas admin
    document.querySelectorAll('.admin-nav-btn').forEach(function(btn) {
      btn.addEventListener('click', function() { cambiarPestanaAdmin(btn.dataset.adminTab); });
    });

    // Filtros clientes y feed actividad
    escuchar($('adminClientsSearch'), 'input', renderizarDashboardClientes);
    escuchar($('adminClientsStatusFilter'), 'change', renderizarDashboardClientes);
    escuchar($('adminClientsSort'), 'change', renderizarDashboardClientes);
    escuchar($('btnToggleClientViewMode'), 'click', function() {
      vistaCompactaClientes = !vistaCompactaClientes;
      try { global.localStorage.setItem('cgm_admin_compact_view', vistaCompactaClientes ? '1' : '0'); } catch (e) {}
      renderizarDashboardClientes();
    });
    escuchar($('adminRoutinesSearchInput'), 'input', renderizarRutinasMaestras);
    escuchar($('assignRoutineSearchInput'), 'input', renderizarOpcionesAsignarRutina);
    escuchar($('activitySearchInput'), 'input', renderizarFeedActividadGlobal);
    escuchar($('activityClientFilter'), 'change', renderizarFeedActividadGlobal);

    // Nuevo cliente
    escuchar($('btnOpenNewClientModal'), 'click', function() {
      rellenarSelectorRutinaInicial();
      if ($('newClientNameInput')) $('newClientNameInput').value = '';
      if ($('newClientUsernameInput')) {
        $('newClientUsernameInput').value = '';
        $('newClientUsernameInput').dataset.editadoManual = '0';
      }
      if ($('newClientPasswordInput')) $('newClientPasswordInput').value = generarClaveLegible();
      if ($('newClientPhoneInput')) $('newClientPhoneInput').value = '';
      if ($('newClientNotesInput')) $('newClientNotesInput').value = '';
      if ($('newClientErrorBox')) $('newClientErrorBox').style.display = 'none';
      if ($('newClientModal')) $('newClientModal').classList.add('open');
    });
    escuchar($('newClientNameInput'), 'input', function(e) {
      var uInp = $('newClientUsernameInput');
      if (uInp && uInp.dataset.editadoManual !== '1') {
        uInp.value = sugerirUsernameDesdeNombre(e.target.value);
      }
    });
    escuchar($('newClientUsernameInput'), 'input', function(e) {
      e.target.dataset.editadoManual = '1';
    });
    escuchar($('btnGenClientPass'), 'click', function() {
      if ($('newClientPasswordInput')) $('newClientPasswordInput').value = generarClaveLegible();
    });
    escuchar($('closeNewClientBtn'), 'click', function() { $('newClientModal').classList.remove('open'); });
    escuchar($('btnCancelNewClient'), 'click', function() { $('newClientModal').classList.remove('open'); });
    escuchar($('btnSubmitNewClient'), 'click', manejarCrearCliente);

    // Credenciales WhatsApp modal
    escuchar($('closeCredModalBtn'), 'click', function() { $('clientCredentialsModal').classList.remove('open'); });
    escuchar($('btnDoneCredModal'), 'click', function() { $('clientCredentialsModal').classList.remove('open'); });
    escuchar($('btnCopyCredText'), 'click', function() {
      var t = $('credShareTextarea') ? $('credShareTextarea').value : '';
      if (t && navigator.clipboard) navigator.clipboard.writeText(t).then(function() { mostrarToast('Credenciales copiadas'); });
    });

    // Editar cliente
    escuchar($('closeEditClientBtn'), 'click', function() { $('editClientModal').classList.remove('open'); });
    escuchar($('btnCancelEditClient'), 'click', function() { $('editClientModal').classList.remove('open'); });
    escuchar($('btnSaveEditClient'), 'click', async function() {
      if (!clienteEditandoId) return;
      try {
        await AdminCloud().actualizarDatosCliente(clienteEditandoId, {
          displayName: $('editClientNameInput').value,
          notes: $('editClientNotesInput').value,
          privateNote: $('editClientPrivateNoteInput') ? $('editClientPrivateNoteInput').value : '',
          clientPhone: $('editClientPhoneInput') ? $('editClientPhoneInput').value : '',
          trainerWhatsapp: $('editClientWaInput').value
        });
        $('editClientModal').classList.remove('open');
        mostrarToast('Datos del cliente guardados');
        await cargarTodosLosDatosAdmin();
      } catch (err) {
        global.alert('Error: ' + traducirErrorFirebase(err));
      }
    });

    escuchar($('adminHistoryExSelect'), 'change', function() {
      if (global.ENTRENO_CHARTS && $('adminHistoryExSelect')) {
        global.ENTRENO_CHARTS.renderizarGraficaProgresionEjercicio('adminHistoryExChart', $('adminHistoryExSelect').value, historialClienteActualCharts, adminHistoryRangoDias);
      }
    });
    document.querySelectorAll('#adminHistoryRangeBtns .range-pill-btn').forEach(function(b) {
      b.addEventListener('click', function() {
        adminHistoryRangoDias = parseInt(b.dataset.adminDays, 10) || 0;
        document.querySelectorAll('#adminHistoryRangeBtns .range-pill-btn').forEach(function(x) {
          x.classList.toggle('active', x === b);
        });
        if (global.ENTRENO_CHARTS && $('adminHistoryExSelect') && $('adminHistoryExSelect').value) {
          global.ENTRENO_CHARTS.renderizarGraficaProgresionEjercicio('adminHistoryExChart', $('adminHistoryExSelect').value, historialClienteActualCharts, adminHistoryRangoDias);
        }
        if (global.ENTRENO_CHARTS && pesosClienteActualCharts.length > 0) {
          global.ENTRENO_CHARTS.renderizarGraficaPesoCorporal('adminHistoryBodyWeightChart', pesosClienteActualCharts, adminHistoryRangoDias);
        }
      });
    });
    document.addEventListener('toggle', function(ev) {
      var target = ev.target;
      if (!target || !target.matches || !target.matches('details.admin-more-menu')) return;
      var card = target.closest('.admin-client-card, .routine-item-card');
      if (target.open) {
        document.querySelectorAll('details.admin-more-menu[open]').forEach(function(other) {
          if (other !== target) other.removeAttribute('open');
        });
        if (card) card.classList.add('has-open-menu');
      } else if (card) {
        card.classList.remove('has-open-menu');
      }
    }, true);
    document.addEventListener('click', function(ev) {
      document.querySelectorAll('details.admin-more-menu[open]').forEach(function(det) {
        if (!det.contains(ev.target) || (ev.target && ev.target.classList && ev.target.classList.contains('admin-more-item'))) {
          det.removeAttribute('open');
        }
      });
    });

    // Restablecer contraseña
    escuchar($('closeResetPassBtn'), 'click', function() { $('resetPasswordModal').classList.remove('open'); });
    escuchar($('btnCancelResetPass'), 'click', function() { $('resetPasswordModal').classList.remove('open'); });
    escuchar($('btnGenResetPass'), 'click', function() {
      if ($('resetPassNewInput')) $('resetPassNewInput').value = generarClaveLegible();
    });
    escuchar($('btnSubmitResetPass'), 'click', async function() {
      if (!clienteResetPassId) return;
      var nuevaPass = ($('resetPassNewInput') && $('resetPassNewInput').value || '').trim();
      var errBox = $('resetPassErrorBox');
      if (errBox) errBox.style.display = 'none';
      try {
        await AdminCloud().restablecerContrasenaCliente(clienteResetPassId, nuevaPass);
        var cl = clientesCache.filter(function(c) { return c.id === clienteResetPassId; })[0];
        var asig = obtenerAsignacionActivaCliente(clienteResetPassId);
        $('resetPasswordModal').classList.remove('open');
        mostrarToast('Contraseña actualizada sin cerrar tu sesión');
        if (cl) abrirModalCredenciales(cl.displayName, cl.username, nuevaPass, asig ? asig.titulo : '');
      } catch (err) {
        if (errBox) {
          errBox.style.display = 'block';
          errBox.textContent = traducirErrorFirebase(err);
        }
      }
    });

    // Asignar rutina
    escuchar($('closeWaRoutineModalBtn'), 'click', function() { $('shareRoutineWhatsAppModal').classList.remove('open'); });
    escuchar($('btnDoneWaRoutineModal'), 'click', function() { $('shareRoutineWhatsAppModal').classList.remove('open'); });
    escuchar($('waRoutinePhoneInput'), 'input', actualizarEnlaceWhatsAppRutina);
    escuchar($('waRoutinePreviewTextarea'), 'input', actualizarEnlaceWhatsAppRutina);
    escuchar($('btnCopyWaRoutineText'), 'click', function() {
      var txt = $('waRoutinePreviewTextarea') ? $('waRoutinePreviewTextarea').value : '';
      if (txt && navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(function() { mostrarToast('Rutina copiada para WhatsApp'); });
      }
    });
    escuchar($('closeAssignRoutineBtn'), 'click', function() { $('assignRoutineModal').classList.remove('open'); });
    escuchar($('btnAssignFromPdf'), 'click', function() {
      pdfDestinoClienteId = clienteAsignandoId;
      $('assignRoutineModal').classList.remove('open');
      if ($('pdfStatusBox')) $('pdfStatusBox').style.display = 'none';
      if ($('pdfUploadModal')) $('pdfUploadModal').classList.add('open');
    });
    escuchar($('btnAssignNewBlank'), 'click', function() {
      var cid = clienteAsignandoId;
      var cl = clientesCache.filter(function(c) { return c.id === cid; })[0];
      $('assignRoutineModal').classList.remove('open');
      builderContext = { modo: 'client_assign', clientId: cid, assignmentId: null };
      abrirConstructorRutina(null, 'Nueva rutina para ' + (cl ? (cl.displayName || cl.username) : cid));
    });

    // Biblioteca de rutinas y constructor
    escuchar($('btnAdminNewRoutine'), 'click', function() {
      builderContext = { modo: 'master', clientId: null, assignmentId: null };
      abrirConstructorRutina(null, null);
    });
    escuchar($('btnAdminOpenTemplates'), 'click', abrirModalPlantillasAdmin);
    escuchar($('closeTemplatesBtn'), 'click', function() { $('templatesModal').classList.remove('open'); });

    escuchar($('btnAdminImportPdf'), 'click', function() {
      pdfDestinoClienteId = null;
      if ($('pdfStatusBox')) $('pdfStatusBox').style.display = 'none';
      if ($('pdfFileInput')) $('pdfFileInput').value = '';
      if ($('pdfUploadModal')) $('pdfUploadModal').classList.add('open');
    });
    escuchar($('closePdfUploadBtn'), 'click', function() { $('pdfUploadModal').classList.remove('open'); });
    escuchar($('pdfDropZone'), 'click', function() { if ($('pdfFileInput')) $('pdfFileInput').click(); });
    escuchar($('pdfFileInput'), 'change', function(e) {
      if (e.target.files && e.target.files[0]) procesarArchivoPDFAdmin(e.target.files[0]);
    });
    if ($('pdfDropZone')) {
      $('pdfDropZone').addEventListener('dragover', function(e) { e.preventDefault(); $('pdfDropZone').classList.add('dragover'); });
      $('pdfDropZone').addEventListener('dragleave', function() { $('pdfDropZone').classList.remove('dragover'); });
      $('pdfDropZone').addEventListener('drop', function(e) {
        e.preventDefault();
        $('pdfDropZone').classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) procesarArchivoPDFAdmin(e.dataTransfer.files[0]);
      });
    }
    escuchar($('btnParsePastedRoutine'), 'click', function() {
      var txt = ($('pasteRoutineTextarea') && $('pasteRoutineTextarea').value || '').trim();
      if (!txt) return global.alert('Pega primero el texto de la rutina.');
      try {
        var rutina = PdfParser.parsearTexto(txt, 'Rutina importada');
        $('pdfUploadModal').classList.remove('open');
        abrirConstructorPostPdf(rutina);
      } catch (err) {
        if ($('pdfStatusBox')) $('pdfStatusBox').style.display = 'block';
        if ($('pdfStatusText')) $('pdfStatusText').textContent = 'Error: ' + err.message;
      }
    });

    // Importar JSON rutina maestra
    escuchar($('btnAdminImportJsonRoutine'), 'click', function() { $('adminImportRoutineJsonInput').click(); });
    escuchar($('adminImportRoutineJsonInput'), 'change', async function(e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        var txt = await f.text();
        var obj = JSON.parse(txt);
        if (!obj || !Array.isArray(obj.dias)) throw new Error('El JSON no tiene estructura de rutina válida.');
        obj.id = 'rut_' + Date.now().toString(36);
        obj.createdAt = new Date().toISOString();
        await AdminCloud().guardarRutinaMaestra(obj);
        mostrarToast('Rutina JSON importada a la biblioteca');
        await cargarTodosLosDatosAdmin();
      } catch (err) {
        global.alert('Error importando JSON: ' + err.message);
      }
      e.target.value = '';
    });

    // Constructor guardar / añadir día / cerrar
    escuchar($('closeBuilderModalBtn'), 'click', cerrarConstructorRutina);
    escuchar($('btnCancelBuilder'), 'click', cerrarConstructorRutina);
    escuchar($('btnSaveBuilder'), 'click', guardarRutinaDesdeConstructor);
    escuchar($('btnSaveBuilderTop'), 'click', guardarRutinaDesdeConstructor);
    escuchar($('btnSaveBuilderAsMaster'), 'click', async function() {
      if (!rutinaEnConstruccion) return;
      var titulo = ($('builderRoutineTitle') && $('builderRoutineTitle').value || '').trim();
      if (!titulo) return global.alert('Escribe un nombre para la rutina.');
      var copiaMaestra = JSON.parse(JSON.stringify(rutinaEnConstruccion));
      copiaMaestra.id = 'rut_' + Date.now().toString(36);
      copiaMaestra.titulo = titulo;
      copiaMaestra.descripcion = ($('builderRoutineDesc') && $('builderRoutineDesc').value || '').trim();
      copiaMaestra.createdAt = new Date().toISOString();
      try {
        await AdminCloud().guardarRutinaMaestra(copiaMaestra);
        mostrarToast('Copia guardada en tu Biblioteca Maestra');
        await cargarTodosLosDatosAdmin();
      } catch (err) {
        global.alert('Error guardando en biblioteca: ' + traducirErrorFirebase(err));
      }
    });
    escuchar($('btnBuilderAddDay'), 'click', function() {
      if (!rutinaEnConstruccion) return;
      var n = rutinaEnConstruccion.dias.length + 1;
      rutinaEnConstruccion.dias.push({ id: 'D' + n, numero: n, titulo: 'DÍA ' + n, nombre: 'Día ' + n, ejercicios: [] });
      renderizarDiasConstructor();
    });

    // Picker de ejercicios
    escuchar($('closeExercisePickerBtn'), 'click', function() { $('exercisePickerModal').classList.remove('open'); });
    escuchar($('btnPickerCloseFooter'), 'click', function() { $('exercisePickerModal').classList.remove('open'); });
    escuchar($('pickerSearchInput'), 'input', renderizarResultadosPicker);
    escuchar($('pickerGroupSelect'), 'change', renderizarResultadosPicker);
    escuchar($('btnPickerCustomNoVideo'), 'click', function() {
      if (!rutinaEnConstruccion || destinoPicker.modo !== 'builder-swap') return;
      var dia = rutinaEnConstruccion.dias[destinoPicker.dayIdx];
      var ex = dia ? dia.ejercicios[destinoPicker.exIdx] : null;
      if (ex) {
        ex.dbId = null;
        renderizarDiasConstructor();
        mostrarToast('Marcado como ejercicio personalizado sin vídeo');
      }
      $('exercisePickerModal').classList.remove('open');
    });
    escuchar($('btnPickerCreateCustom'), 'click', function() {
      abrirModalEjercicioCatalogo(null);
      if ($('customExNameInput')) $('customExNameInput').value = ($('pickerSearchInput') && $('pickerSearchInput').value) || '';
    });

    // Catálogo & crear/editar ejercicio en Firestore (vídeos únicamente desde Excel / nube)
    escuchar($('adminCatalogSearch'), 'input', renderizarCatalogoAdmin);
    escuchar($('adminCatalogGroup'), 'change', renderizarCatalogoAdmin);
    escuchar($('adminCatalogVideoFilter'), 'change', renderizarCatalogoAdmin);
    escuchar($('btnAdminOpenNewExercise'), 'click', function() {
      abrirModalEjercicioCatalogo(null);
    });
    escuchar($('btnVerifyCustomExVideo'), 'click', function() {
      var url = ($('customExVideoInput') && $('customExVideoInput').value || '').trim();
      var box = $('customExVideoVerifyMsg');
      if (!box) return;
      if (!url) {
        box.style.display = 'block';
        box.style.color = 'var(--text-dim)';
        box.textContent = 'Pega un enlace MP4, Google Drive o Vimeo para comprobarlo.';
        return;
      }
      var det = global.CGM_VIDEO_UTILS ? global.CGM_VIDEO_UTILS.detectarVideoDesdeUrl(url) : null;
      if (!det || !det.tieneVideo) {
        box.style.display = 'block';
        box.style.color = '#f87171';
        box.textContent = 'URL no válida (usa http:// o https:// hacia MP4, Drive o Vimeo).';
        return;
      }
      box.style.display = 'block';
      box.style.color = '#4ade80';
      box.textContent = 'Enlace válido · Formato detectado: ' + det.video_type.toUpperCase();
    });
    escuchar($('closeCustomExerciseBtn'), 'click', function() { $('customExerciseModal').classList.remove('open'); });
    escuchar($('btnCancelCustomEx'), 'click', function() { $('customExerciseModal').classList.remove('open'); });
    escuchar($('btnSaveCustomEx'), 'click', async function() {
      var nombre = ($('customExNameInput') && $('customExNameInput').value || '').trim();
      var grupo = ($('customExGroupSelect') && $('customExGroupSelect').value) || 'Pecho';
      var videoUrl = ($('customExVideoInput') && $('customExVideoInput').value || '').trim();
      if (!nombre) return global.alert('Escribe el nombre del ejercicio.');
      var idsVid = extraerIdsVideo(videoUrl);
      var idGuardar = editandoEjercicioCatalogo ? editandoEjercicioCatalogo.id : ('ex_custom_' + Date.now().toString(36));
      var createdPrev = editandoEjercicioCatalogo && editandoEjercicioCatalogo.createdAt ? editandoEjercicioCatalogo.createdAt : undefined;
      try {
        var guardado = await AdminCloud().guardarEjercicioNube({
          id: idGuardar,
          nombre: nombre,
          grupo: grupo,
          video_url: idsVid.video_url || '',
          video_type: idsVid.video_type || 'none',
          driveUrl: idsVid.driveUrl || '',
          driveId: idsVid.driveId || '',
          vimeoId: idsVid.vimeoId || '',
          notas: (editandoEjercicioCatalogo && editandoEjercicioCatalogo.notas) || '',
          createdAt: createdPrev
        });
        ejerciciosNubeCache = [guardado].concat(ejerciciosNubeCache.filter(function(x) { return x.id !== guardado.id; }));
        global.CGM_CUSTOM_EXERCISES = ejerciciosNubeCache;
        $('customExerciseModal').classList.remove('open');
        editandoEjercicioCatalogo = null;
        mostrarToast('Ejercicio guardado en Firebase');
        renderizarCatalogoAdmin();
        if ($('exercisePickerModal') && $('exercisePickerModal').classList.contains('open')) {
          renderizarResultadosPicker();
        }
      } catch (err) {
        global.alert('Error guardando ejercicio: ' + traducirErrorFirebase(err));
      }
    });

    // Ajustes WhatsApp y Excel
    escuchar($('btnAdminOpenExcelImport'), 'click', abrirModalImportarExcel);
    escuchar($('closeExcelImportBtn'), 'click', cerrarModalImportarExcel);
    escuchar($('btnCancelExcelImport'), 'click', cerrarModalImportarExcel);
    escuchar($('btnDownloadExcelTemplate'), 'click', function() {
      if (global.CGM_EXCEL_IMPORTER) global.CGM_EXCEL_IMPORTER.descargarPlantillaExcel();
    });
    escuchar($('btnLoadMockExcel'), 'click', function() {
      if (!global.CGM_EXCEL_IMPORTER) return;
      previsualizarFilasExcel(global.CGM_EXCEL_IMPORTER.PLANTILLA_EJEMPLO_FILAS, 'datos-ejemplo-mock.xlsx');
    });
    escuchar($('excelDropZone'), 'click', function() {
      if ($('excelFileInput')) $('excelFileInput').click();
    });
    escuchar($('excelFileInput'), 'change', function(e) {
      if (e.target.files && e.target.files[0]) procesarArchivoExcelAdmin(e.target.files[0]);
      e.target.value = '';
    });
    if ($('excelDropZone')) {
      $('excelDropZone').addEventListener('dragover', function(e) { e.preventDefault(); $('excelDropZone').classList.add('dragover'); });
      $('excelDropZone').addEventListener('dragleave', function() { $('excelDropZone').classList.remove('dragover'); });
      $('excelDropZone').addEventListener('drop', function(e) {
        e.preventDefault();
        $('excelDropZone').classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) procesarArchivoExcelAdmin(e.dataTransfer.files[0]);
      });
    }
    escuchar($('btnConfirmExcelSync'), 'click', ejecutarSincronizacionExcelAdmin);

    escuchar($('btnSaveAdminWa'), 'click', function() {
      var tel = ($('adminTrainerWaInput') && $('adminTrainerWaInput').value || '').replace(/[^0-9]/g, '');
      guardarWaAdmin(tel);
      if ($('adminTrainerWaInput')) $('adminTrainerWaInput').value = tel;
      var c = AdminCloud();
      if (c && c.guardarConfigAdmin && c.obtenerEstado().esAdminVerificado) {
        c.guardarConfigAdmin({ synonyms: obtenerSinonimosPdfAdmin(), trainerWhatsapp: tel }).catch(function() {});
      }
      mostrarToast(tel ? 'WhatsApp guardado: +' + tel : 'WhatsApp borrado');
    });

    escuchar($('btnSaveAdminPass'), 'click', async function() {
      var actual = ($('adminCurPassInput') && $('adminCurPassInput').value) || '';
      var nueva = ($('adminNewPassInput') && $('adminNewPassInput').value) || '';
      var conf = ($('adminConfirmPassInput') && $('adminConfirmPassInput').value) || '';
      var errBox = $('adminChangePassErrorBox');
      var btn = $('btnSaveAdminPass');
      if (errBox) errBox.style.display = 'none';

      if (!actual) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = 'Escribe tu contraseña actual.'; }
        return;
      }
      if (nueva.length < 6) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = 'La nueva contraseña debe tener al menos 6 caracteres.'; }
        return;
      }
      if (nueva !== conf) {
        if (errBox) { errBox.style.display = 'block'; errBox.textContent = 'Las contraseñas nuevas no coinciden.'; }
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Actualizando...'; }
      try {
        await AdminCloud().cambiarMiPasswordAdmin(actual, nueva);
        if ($('adminCurPassInput')) $('adminCurPassInput').value = '';
        if ($('adminNewPassInput')) $('adminNewPassInput').value = '';
        if ($('adminConfirmPassInput')) $('adminConfirmPassInput').value = '';
        mostrarToast('Contraseña de administrador actualizada correctamente');
      } catch (err) {
        if (errBox) {
          errBox.style.display = 'block';
          errBox.textContent = traducirErrorFirebase(err);
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Actualizar mi contraseña'; }
      }
    });

    // Historial cliente + Previsualización vídeo + Trofeos Admin
    escuchar($('closeAdminVideoPreviewBtn'), 'click', cerrarPrevisualizacionVideoAdmin);
    escuchar($('adminVideoPreviewModal'), 'click', function(e) {
      if (e.target === $('adminVideoPreviewModal')) cerrarPrevisualizacionVideoAdmin();
    });
    escuchar($('closeAwardTrophyBtn'), 'click', function() { $('awardTrophyModal').classList.remove('open'); });
    escuchar($('btnCancelAwardTrophy'), 'click', function() { $('awardTrophyModal').classList.remove('open'); });
    document.querySelectorAll('.btn-trophy-preset').forEach(function(b) {
      b.addEventListener('click', function() {
        if ($('awardTrophyTitleInput')) $('awardTrophyTitleInput').value = b.dataset.title || '';
        if ($('awardTrophyTierSelect')) $('awardTrophyTierSelect').value = b.dataset.tier || 'oro';
        if ($('awardTrophyIconSelect') && b.dataset.icon) $('awardTrophyIconSelect').value = b.dataset.icon;
        if ($('awardTrophyReasonInput')) $('awardTrophyReasonInput').value = b.dataset.reason || '';
      });
    });
    escuchar($('btnSubmitAwardTrophy'), 'click', async function() {
      if (!clientePremiandoId) return;
      var titulo = ($('awardTrophyTitleInput') && $('awardTrophyTitleInput').value || '').trim();
      var tier = ($('awardTrophyTierSelect') && $('awardTrophyTierSelect').value) || 'oro';
      var icon = ($('awardTrophyIconSelect') && $('awardTrophyIconSelect').value) || '';
      var reason = ($('awardTrophyReasonInput') && $('awardTrophyReasonInput').value || '').trim();
      if (!titulo) return global.alert('Escribe o elige un título para el trofeo.');
      try {
        await AdminCloud().otorgarTrofeoCliente(clientePremiandoId, { title: titulo, tier: tier, icon: icon, reason: reason });
        mostrarToast('Trofeo entregado al cliente');
        await cargarTodosLosDatosAdmin();
        abrirModalTrofeosCliente(clientePremiandoId);
      } catch (err) {
        global.alert('Error entregando trofeo: ' + traducirErrorFirebase(err));
      }
    });
    escuchar($('closeClientHistoryBtn'), 'click', function() { $('clientHistoryModal').classList.remove('open'); });
    escuchar($('btnCopyClientHistoryWa'), 'click', function() {
      if (!historialClienteWaTexto) return mostrarToast('No hay sesiones para copiar');
      navigator.clipboard.writeText(historialClienteWaTexto).then(function() {
        mostrarToast('Resumen copiado para WhatsApp');
      }).catch(function() {
        global.prompt('Copia este resumen:', historialClienteWaTexto);
      });
    });

    registrarEventosDietasAdmin();
  }

  // ===========================================================================
  // MÓDULO DE NUTRICIÓN Y DIETAS (PANEL ENTRENADOR)
  // ===========================================================================
  function DietasUtil() {
    return global.CGM_DIETAS || null;
  }

  function DietaParser() {
    return global.CGM_DIETA_PARSER || null;
  }

  function buscarClientePorId(cid) {
    return clientesCache.filter(function(x) { return x.id === cid; })[0] || null;
  }

  function cambiarSubVistaDietas(modo) {
    var esAlmacen = modo === 'warehouse';
    var vEd = $('dietSubViewEditor');
    var vWh = $('dietSubViewWarehouse');
    var bEd = $('btnDietSubTabEditor');
    var bWh = $('btnDietSubTabWarehouse');
    if (vEd) vEd.style.display = esAlmacen ? 'none' : 'block';
    if (vWh) vWh.style.display = esAlmacen ? 'block' : 'none';
    if (bEd) {
      bEd.classList.toggle('active', !esAlmacen);
      bEd.setAttribute('aria-selected', esAlmacen ? 'false' : 'true');
    }
    if (bWh) {
      bWh.classList.toggle('active', esAlmacen);
      bWh.setAttribute('aria-selected', esAlmacen ? 'true' : 'false');
    }
    if (esAlmacen) renderizarAlmacenDietas();
  }

  function abrirPestanaDietaCliente(cid) {
    dietaClienteActualId = cid || null;
    dietaPlantillaEditandoId = null;
    dietaEnEdicion = null;
    cambiarPestanaAdmin('admin-tab-diets');
    cambiarSubVistaDietas('editor');
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function poblarSelectoresDieta() {
    var sel = $('dietClientSelect');
    var cloneSel = $('dietCloneSelect');
    if (!sel) return;

    var ordenados = clientesCache.slice().sort(function(a, b) {
      return capitalizarNombre(a.displayName || a.username || a.id).localeCompare(
        capitalizarNombre(b.displayName || b.username || b.id), 'es'
      );
    });

    if (!dietaClienteActualId && ordenados.length > 0) {
      dietaClienteActualId = ordenados[0].id;
    } else if (dietaClienteActualId && !buscarClientePorId(dietaClienteActualId) && ordenados.length > 0) {
      dietaClienteActualId = ordenados[0].id;
    }

    var opts = ordenados.length === 0
      ? '<option value="">No hay clientes creados</option>'
      : ordenados.map(function(cl) {
          var nom = capitalizarNombre(cl.displayName || cl.username || cl.id);
          var d = dietasCache[cl.id];
          var suf = d ? (' · v' + (d.version || 1) + (d.leidoPorUsuario === false ? ' (sin leer)' : '')) : ' · Sin dieta';
          return '<option value="' + escaparHTML(cl.id) + '"' + (cl.id === dietaClienteActualId ? ' selected' : '') + '>' + escaparHTML(nom + ' (@' + (cl.username || cl.id) + ')' + suf) + '</option>';
        }).join('');
    sel.innerHTML = opts;

    if (cloneSel) {
      var conDieta = ordenados.filter(function(cl) { return !!dietasCache[cl.id] && cl.id !== dietaClienteActualId; });
      var tpls = Array.isArray(dietasPlantillasCache) ? dietasPlantillasCache : [];
      if (conDieta.length === 0 && tpls.length === 0) {
        cloneSel.innerHTML = '<option value="">Sin otras dietas ni plantillas</option>';
      } else {
        var optHtml = '<option value="">Elegir origen...</option>';
        if (tpls.length > 0) {
          optHtml += '<optgroup label="Plantillas del Almacén">';
          optHtml += tpls.map(function(tp) {
            return '<option value="tpl:' + escaparHTML(tp.id) + '">' + escaparHTML((tp.titulo || 'Plantilla') + (tp.etiqueta ? (' [' + tp.etiqueta + ']') : '')) + '</option>';
          }).join('');
          optHtml += '</optgroup>';
        }
        if (conDieta.length > 0) {
          optHtml += '<optgroup label="Dietas de clientes">';
          optHtml += conDieta.map(function(cl) {
            var nom = capitalizarNombre(cl.displayName || cl.username || cl.id);
            var d = dietasCache[cl.id];
            return '<option value="cli:' + escaparHTML(cl.id) + '">' + escaparHTML(nom + ' · ' + ((d && d.titulo) || 'Dieta')) + '</option>';
          }).join('');
          optHtml += '</optgroup>';
        }
        cloneSel.innerHTML = optHtml;
      }
    }
  }

  function renderizarEstadoDietaCliente() {
    var statusBox = $('dietClientStatusBox');
    var restAlert = $('dietRestrictionsAlertBox');
    var actionsBar = $('dietQuickActionsBar');
    var dietaGuardada = dietaClienteActualId ? dietasCache[dietaClienteActualId] : null;
    var cl = buscarClientePorId(dietaClienteActualId);

    if (!cl) {
      if (statusBox) statusBox.style.display = 'none';
      if (restAlert) restAlert.style.display = 'none';
      if (actionsBar) actionsBar.style.display = 'none';
      return;
    }

    if (statusBox) {
      statusBox.style.display = 'flex';
      if (dietaGuardada) {
        var leido = dietaGuardada.leidoPorUsuario === true;
        var numCom = Array.isArray(dietaGuardada.comidas) ? dietaGuardada.comidas.length : 0;
        var numSup = Array.isArray(dietaGuardada.suplementacion) ? dietaGuardada.suplementacion.length : 0;
        statusBox.innerHTML =
          '<div class="diet-status-main">' +
            '<strong>' + escaparHTML(dietaGuardada.titulo || 'Plan Nutricional CGM') + '</strong>' +
            '<span class="diet-status-meta">v' + (dietaGuardada.version || 1) + ' · ' + numCom + ' comidas · ' + numSup + ' momentos sup. · Actualizada ' + escaparHTML(formatearFechaCorta(dietaGuardada.updatedAt)) + '</span>' +
          '</div>' +
          '<span class="adherence-pill ' + (leido ? 'adh-ok' : 'adh-warn') + '">' + (leido ? 'Vista por cliente' : 'Pendiente de leer') + '</span>';
      } else {
        statusBox.innerHTML =
          '<div class="diet-status-main">' +
            '<strong>Sin dieta asignada aún</strong>' +
            '<span class="diet-status-meta">Sube un PDF, clona la de otro cliente o rellena el editor y pulsa Guardar y publicar.</span>' +
          '</div>' +
          '<span class="adherence-pill adh-none">Sin dieta</span>';
      }
    }

    var restArr = (dietaEnEdicion && Array.isArray(dietaEnEdicion.restricciones) && dietaEnEdicion.restricciones.length > 0)
      ? dietaEnEdicion.restricciones
      : (dietaGuardada && Array.isArray(dietaGuardada.restricciones) ? dietaGuardada.restricciones : []);
    if (restAlert) {
      if (restArr.length > 0) {
        restAlert.style.display = 'flex';
        restAlert.innerHTML = '<strong>Restricciones / Alergias:</strong> ' + restArr.map(function(r) {
          return '<span class="diet-restriction-chip">' + escaparHTML(r) + '</span>';
        }).join('');
      } else {
        restAlert.style.display = 'none';
      }
    }

    if (actionsBar) {
      actionsBar.style.display = dietaGuardada ? 'flex' : 'none';
    }
  }

  function renderizarEditoresSuplementos() {
    var cont = $('dietSupplementsEditor');
    if (!cont || !dietaEnEdicion) return;
    var lista = Array.isArray(dietaEnEdicion.suplementacion) ? dietaEnEdicion.suplementacion : [];
    if (lista.length === 0) {
      cont.innerHTML = '<p class="helper-text" style="margin:0;">Sin suplementos configurados. Pulsa "+ Añadir momento" si aplica.</p>';
      return;
    }
    cont.innerHTML = lista.map(function(blk, idx) {
      var itemsText = Array.isArray(blk.items) ? blk.items.join('\n') : '';
      return '<div class="diet-editor-card" data-sup-idx="' + idx + '">' +
        '<div class="diet-editor-card-head">' +
          '<input type="text" class="form-input diet-sup-moment-input" data-sup-idx="' + idx + '" value="' + escaparHTML(blk.momento || '') + '" placeholder="Ej. En ayunas / Intra-entreno / Antes de dormir">' +
          '<button type="button" class="btn-danger-ghost btn-diet-remove-sup" data-sup-idx="' + idx + '" title="Quitar momento">Quitar</button>' +
        '</div>' +
        '<label class="input-label" style="margin-top:6px;">Suplementos (uno por línea)</label>' +
        '<textarea class="form-input diet-sup-items-input" data-sup-idx="' + idx + '" rows="2" placeholder="Ej. 5 g de creatina&#10;10 g de glutamina">' + escaparHTML(itemsText) + '</textarea>' +
      '</div>';
    }).join('');
  }

  function renderizarEditoresComidas() {
    var cont = $('dietMealsEditor');
    if (!cont || !dietaEnEdicion) return;
    var comidas = Array.isArray(dietaEnEdicion.comidas) ? dietaEnEdicion.comidas : [];
    if (comidas.length === 0) {
      cont.innerHTML = '<p class="helper-text" style="margin:0;">Añade al menos una comida con el botón "+ Añadir comida".</p>';
      return;
    }
    cont.innerHTML = comidas.map(function(cm, cIdx) {
      var ops = Array.isArray(cm.opciones) ? cm.opciones : [{ titulo: 'Opción 1', items: [] }];
      var opsHtml = ops.map(function(op, oIdx) {
        var txt = Array.isArray(op.items) ? op.items.join('\n') : '';
        return '<div class="diet-editor-option" data-meal-idx="' + cIdx + '" data-opt-idx="' + oIdx + '">' +
          '<div class="diet-editor-card-head">' +
            '<input type="text" class="form-input diet-opt-title-input" data-meal-idx="' + cIdx + '" data-opt-idx="' + oIdx + '" value="' + escaparHTML(op.titulo || ('Opción ' + (oIdx + 1))) + '" placeholder="Opción ' + (oIdx + 1) + '">' +
            (ops.length > 1 ? '<button type="button" class="btn-danger-ghost btn-diet-remove-opt" data-meal-idx="' + cIdx + '" data-opt-idx="' + oIdx + '" title="Quitar opción">✕</button>' : '') +
          '</div>' +
          '<textarea class="form-input diet-opt-items-input" data-meal-idx="' + cIdx + '" data-opt-idx="' + oIdx + '" rows="3" placeholder="Un alimento o ingrediente por línea (ej. 50 g de copos de avena)">' + escaparHTML(txt) + '</textarea>' +
        '</div>';
      }).join('');
      return '<div class="diet-editor-card diet-editor-meal-card" data-meal-idx="' + cIdx + '">' +
        '<div class="diet-editor-card-head">' +
          '<input type="text" class="form-input diet-meal-name-input" data-meal-idx="' + cIdx + '" value="' + escaparHTML(cm.nombre || ('Comida ' + (cIdx + 1))) + '" placeholder="Ej. Comida 1 - Desayuno">' +
          '<button type="button" class="btn-secondary-sm btn-diet-add-opt" data-meal-idx="' + cIdx + '">+ Opción</button>' +
          '<button type="button" class="btn-danger-ghost btn-diet-remove-meal" data-meal-idx="' + cIdx + '" title="Quitar comida">Quitar</button>' +
        '</div>' +
        '<div class="diet-editor-options-stack">' + opsHtml + '</div>' +
      '</div>';
    }).join('');
  }

  function poblarFormularioDieta(dieta) {
    var util = DietasUtil();
    dietaEnEdicion = util
      ? util.normalizarDieta(dieta || util.crearDietaVacia(dietaClienteActualId), dietaClienteActualId)
      : (dieta || { titulo: 'Plan Nutricional CGM', metaAguaLitros: 3, restricciones: [], suplementacion: [], comidas: [], notas: [] });

    if ($('dietTitleInput')) $('dietTitleInput').value = dietaEnEdicion.titulo || 'Plan Nutricional CGM';
    if ($('dietWaterGoalInput')) $('dietWaterGoalInput').value = dietaEnEdicion.metaAguaLitros || 3;
    if ($('dietPdfUrlInput')) $('dietPdfUrlInput').value = dietaEnEdicion.pdfUrl || '';
    if ($('dietRestrictionsInput')) $('dietRestrictionsInput').value = (dietaEnEdicion.restricciones || []).join(', ');
    if ($('dietChangesSummaryInput')) $('dietChangesSummaryInput').value = dietaEnEdicion.resumenCambios || '';
    if ($('dietNotesEditor')) $('dietNotesEditor').value = (dietaEnEdicion.notas || []).join('\n');

    renderizarEditoresSuplementos();
    renderizarEditoresComidas();
    renderizarEstadoDietaCliente();
  }

  function leerDietaDesdeFormulario() {
    var util = DietasUtil();
    if (!dietaEnEdicion) {
      dietaEnEdicion = util ? util.crearDietaVacia(dietaClienteActualId) : { suplementacion: [], comidas: [] };
    }
    var titulo = ($('dietTitleInput') && $('dietTitleInput').value || '').trim() || 'Plan Nutricional CGM';
    var metaAgua = parseFloat($('dietWaterGoalInput') && $('dietWaterGoalInput').value);
    if (isNaN(metaAgua) || metaAgua < 0.5) metaAgua = 3;
    var pdfUrl = ($('dietPdfUrlInput') && $('dietPdfUrlInput').value || '').trim();
    var restTxt = ($('dietRestrictionsInput') && $('dietRestrictionsInput').value || '').trim();
    var resumenCambios = ($('dietChangesSummaryInput') && $('dietChangesSummaryInput').value || '').trim();
    var notasRaw = ($('dietNotesEditor') && $('dietNotesEditor').value || '').split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean);

    var supLimpia = (dietaEnEdicion.suplementacion || []).filter(function(b) {
      return b && String(b.momento || '').trim() && Array.isArray(b.items) && b.items.length > 0;
    });
    var comLimpia = (dietaEnEdicion.comidas || []).map(function(cm, i) {
      var ops = (cm.opciones || []).map(function(op, j) {
        return {
          titulo: String(op.titulo || ('Opción ' + (j + 1))).trim(),
          items: Array.isArray(op.items) ? op.items.map(function(x) { return String(x || '').trim(); }).filter(Boolean) : []
        };
      });
      return { orden: i + 1, nombre: String(cm.nombre || ('Comida ' + (i + 1))).trim(), opciones: ops };
    }).filter(function(cm) { return cm.nombre; });

    var rawPayload = {
      clientId: dietaClienteActualId,
      titulo: titulo,
      pdfUrl: pdfUrl,
      pdfNombre: dietaEnEdicion.pdfNombre || '',
      metaAguaLitros: metaAgua,
      restricciones: restTxt ? restTxt.split(/[,;\n]+/).map(function(x) { return x.trim(); }).filter(Boolean) : [],
      suplementacion: supLimpia,
      comidas: comLimpia,
      notas: notasRaw,
      resumenCambios: resumenCambios
    };
    return util ? util.normalizarDieta(rawPayload, dietaClienteActualId) : rawPayload;
  }

  async function cargarHistorialDietaCliente(cid) {
    var card = $('dietHistoryCard');
    var list = $('dietHistoryList');
    if (!card || !list || !cid || !AdminCloud() || !AdminCloud().listarHistorialDietasCliente) {
      if (card) card.style.display = 'none';
      return;
    }
    try {
      var hist = await AdminCloud().listarHistorialDietasCliente(cid);
      dietaHistorialCache = hist || [];
      if (dietaHistorialCache.length === 0) {
        card.style.display = 'none';
        return;
      }
      card.style.display = 'block';
      list.innerHTML = dietaHistorialCache.map(function(h, idx) {
        var comArr = Array.isArray(h.comidas) ? h.comidas : ((h.snapshot && Array.isArray(h.snapshot.comidas)) ? h.snapshot.comidas : []);
        var tit = h.titulo || (h.snapshot && h.snapshot.titulo) || 'Plan Nutricional';
        return '<div class="diet-history-row">' +
          '<div class="diet-history-info">' +
            '<strong>v' + (h.version || '?') + ' · ' + escaparHTML(tit) + '</strong>' +
            '<small>' + escaparHTML(formatearFechaCorta(h.archivedAt || h.updatedAt)) + ' · ' + comArr.length + ' comidas' + (h.resumenCambios ? (' · ' + escaparHTML(h.resumenCambios)) : '') + '</small>' +
          '</div>' +
          '<button type="button" class="btn-secondary-sm btn-diet-restore-ver" data-hidx="' + idx + '">Restaurar</button>' +
        '</div>';
      }).join('');
    } catch (e) {
      card.style.display = 'none';
    }
  }

  function actualizarBannerPlantillaDieta() {
    var banner = $('dietEditingTemplateBanner');
    var nomEl = $('dietEditingTemplateName');
    if (!banner) return;
    if (!dietaPlantillaEditandoId) {
      banner.style.display = 'none';
      return;
    }
    var tpl = (dietasPlantillasCache || []).filter(function(x) { return x.id === dietaPlantillaEditandoId; })[0];
    if (!tpl) {
      dietaPlantillaEditandoId = null;
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'flex';
    if (nomEl) nomEl.textContent = (tpl.titulo || 'Plantilla') + (tpl.etiqueta ? (' (' + tpl.etiqueta + ')') : '');
  }

  function renderizarAlmacenDietas() {
    var tplCont = $('dietTemplatesList');
    var cliCont = $('dietAssignedWarehouseList');
    var badge = $('dietWarehouseCountBadge');
    var q = (($('dietWarehouseSearch') && $('dietWarehouseSearch').value) || '').toLowerCase().trim();

    var tpls = Array.isArray(dietasPlantillasCache) ? dietasPlantillasCache : [];
    var cliIds = Object.keys(dietasCache || {}).filter(function(cid) { return !!dietasCache[cid]; });
    if (badge) badge.textContent = String(tpls.length + cliIds.length);

    if (tplCont) {
      var tplsFiltradas = tpls.filter(function(tp) {
        if (!q) return true;
        return ((tp.titulo || '') + ' ' + (tp.etiqueta || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (tplsFiltradas.length === 0) {
        tplCont.innerHTML = '<p class="helper-text" style="margin:0;">' + (q ? 'Ninguna plantilla coincide con tu búsqueda.' : 'Aún no hay plantillas guardadas. Prepara una dieta arriba y pulsa "Guardar en Almacén".') + '</p>';
      } else {
        tplCont.innerHTML = tplsFiltradas.map(function(tp) {
          var nCom = Array.isArray(tp.comidas) ? tp.comidas.length : 0;
          var nSup = Array.isArray(tp.suplementacion) ? tp.suplementacion.length : 0;
          return '<div class="diet-warehouse-row">' +
            '<div class="diet-warehouse-info">' +
              '<strong>' + escaparHTML(tp.titulo || 'Plantilla Nutricional') + (tp.etiqueta ? ' <span class="badge-gold" style="font-size:10px; margin-left:4px;">' + escaparHTML(tp.etiqueta) + '</span>' : '') + '</strong>' +
              '<small>' + nCom + ' comidas · ' + nSup + ' momentos sup. · ' + (tp.metaAguaLitros || 3) + ' L agua · ' + escaparHTML(formatearFechaCorta(tp.updatedAt)) + '</small>' +
            '</div>' +
            '<div class="diet-warehouse-actions">' +
              '<button type="button" class="btn-secondary-sm btn-tpl-use" data-tid="' + escaparHTML(tp.id) + '" title="Cargar en el editor para el cliente seleccionado">Usar</button>' +
              '<button type="button" class="btn-secondary-sm btn-tpl-edit" data-tid="' + escaparHTML(tp.id) + '" title="Modificar esta plantilla">Editar</button>' +
              '<button type="button" class="btn-danger-ghost btn-tpl-delete" data-tid="' + escaparHTML(tp.id) + '" title="Eliminar plantilla del almacén">Eliminar</button>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

    if (cliCont) {
      var cliFiltrados = cliIds.map(function(cid) {
        var cl = buscarClientePorId(cid);
        return { cid: cid, nombre: capitalizarNombre((cl && (cl.displayName || cl.username)) || cid), dieta: dietasCache[cid] };
      }).sort(function(a, b) {
        return a.nombre.localeCompare(b.nombre, 'es');
      }).filter(function(item) {
        if (!q) return true;
        return (item.nombre + ' ' + item.cid + ' ' + (item.dieta.titulo || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (cliFiltrados.length === 0) {
        cliCont.innerHTML = '<p class="helper-text" style="margin:0;">' + (q ? 'Ninguna dieta de cliente coincide con tu búsqueda.' : 'Todavía no hay clientes con dieta asignada.') + '</p>';
      } else {
        cliCont.innerHTML = cliFiltrados.map(function(item) {
          var d = item.dieta;
          var nCom = Array.isArray(d.comidas) ? d.comidas.length : 0;
          var leido = d.leidoPorUsuario === true;
          var puedeClonar = dietaClienteActualId && item.cid !== dietaClienteActualId;
          return '<div class="diet-warehouse-row">' +
            '<div class="diet-warehouse-info">' +
              '<strong>' + escaparHTML(item.nombre) + ' · ' + escaparHTML(d.titulo || 'Plan Nutricional') + '</strong>' +
              '<small>v' + (d.version || 1) + ' · ' + nCom + ' comidas · ' + (leido ? 'Vista' : 'Sin leer') + ' · ' + escaparHTML(formatearFechaCorta(d.updatedAt)) + '</small>' +
            '</div>' +
            '<div class="diet-warehouse-actions">' +
              '<button type="button" class="btn-secondary-sm btn-wh-edit" data-cid="' + escaparHTML(item.cid) + '">Editar</button>' +
              (puedeClonar ? '<button type="button" class="btn-secondary-sm btn-wh-clone" data-cid="' + escaparHTML(item.cid) + '" title="Copiar al cliente seleccionado">Clonar</button>' : '') +
              '<button type="button" class="btn-danger-ghost btn-wh-delete" data-cid="' + escaparHTML(item.cid) + '">Eliminar</button>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }
  }

  function renderizarPestanaDietasAdmin() {
    poblarSelectoresDieta();
    actualizarBannerPlantillaDieta();
    var dietaActual = dietaClienteActualId ? dietasCache[dietaClienteActualId] : null;
    if (!dietaPlantillaEditandoId) {
      poblarFormularioDieta(dietaActual ? JSON.parse(JSON.stringify(dietaActual)) : null);
    }
    if ($('dietPdfStatusBox')) $('dietPdfStatusBox').style.display = 'none';
    if ($('dietRawTextWrap')) $('dietRawTextWrap').style.display = 'none';
    if (dietaClienteActualId) cargarHistorialDietaCliente(dietaClienteActualId);
    renderizarAlmacenDietas();
  }

  async function procesarArchivoPdfDieta(archivo) {
    if (!archivo) return;
    if (!/\.pdf$/i.test(archivo.name || '') && archivo.type !== 'application/pdf') {
      return mostrarToast('Selecciona un archivo PDF válido.');
    }
    var statusBox = $('dietPdfStatusBox');
    var statusText = $('dietPdfStatusText');
    var rawWrap = $('dietRawTextWrap');
    var rawPre = $('dietRawTextPre');
    if (statusBox) statusBox.style.display = 'block';
    if (statusText) statusText.textContent = 'Analizando PDF "' + archivo.name + '" con PDF.js...';
    try {
      if (!DietaParser()) throw new Error('El lector PDF de dietas no está cargado.');
      var res = await DietaParser().parsear(archivo);
      var parsed = res && res.dieta;
      if (!parsed) throw new Error('No se encontraron datos legibles en el PDF.');

      // Conservar restricciones previas y pdfUrl si ya existían para este cliente
      var prevRest = ($('dietRestrictionsInput') && $('dietRestrictionsInput').value || '').trim();
      var prevUrl = ($('dietPdfUrlInput') && $('dietPdfUrlInput').value || '').trim();
      if (prevRest && (!parsed.restricciones || parsed.restricciones.length === 0)) {
        parsed.restricciones = prevRest.split(/[,;\n]+/).map(function(x) { return x.trim(); }).filter(Boolean);
      }
      if (prevUrl && !parsed.pdfUrl) parsed.pdfUrl = prevUrl;
      parsed.resumenCambios = '';

      poblarFormularioDieta(parsed);
      if (rawPre && res.textoCrudo) {
        rawPre.textContent = res.textoCrudo;
        if (rawWrap) rawWrap.style.display = 'block';
      }
      var msgOk = 'PDF leído (' + (res.numPaginas || 1) + ' pág.): ' +
        ((parsed.comidas || []).length) + ' comidas · ' +
        ((parsed.suplementacion || []).length) + ' bloques sup. · ' +
        ((parsed.notas || []).length) + ' notas. Revisa abajo y pulsa "Guardar y publicar".';
      if (statusText) statusText.textContent = msgOk;
      mostrarToast('PDF analizado · Revisa la vista previa antes de publicar');
    } catch (err) {
      if (statusText) statusText.textContent = 'Error leyendo PDF: ' + (err.message || err);
      mostrarToast('No se pudo leer el PDF');
    }
  }

  function actualizarEnlaceWhatsAppDieta() {
    var tel = $('waDietPhoneInput') ? $('waDietPhoneInput').value : '';
    var txt = ($('waDietPreviewTextarea') && $('waDietPreviewTextarea').value) || '';
    var btn = $('btnSendDietWhatsApp');
    if (btn) btn.href = construirUrlWhatsApp(txt, tel);
  }

  function abrirModalWhatsAppDieta() {
    var cl = buscarClientePorId(dietaClienteActualId);
    var dieta = dietaClienteActualId ? dietasCache[dietaClienteActualId] : null;
    if (!cl || !dieta) return mostrarToast('Guarda primero la dieta del cliente antes de avisar por WhatsApp.');
    var nom = capitalizarNombre(cl.displayName || cl.username || cl.id);
    if ($('waDietModalTitle')) $('waDietModalTitle').textContent = 'Avisar dieta a ' + nom;
    if ($('waDietPhoneInput')) $('waDietPhoneInput').value = String(cl.clientPhone || '').replace(/[^0-9]/g, '');
    if ($('waDietPreviewTextarea')) {
      var msg = DietasUtil()
        ? DietasUtil().construirResumenWhatsAppDieta(nom, dieta, obtenerUrlAppCliente())
        : ('¡Hola ' + nom + '! Ya tienes tu nueva dieta en CGM Performance: ' + obtenerUrlAppCliente());
      $('waDietPreviewTextarea').value = msg;
    }
    actualizarEnlaceWhatsAppDieta();
    if ($('shareDietWhatsAppModal')) $('shareDietWhatsAppModal').classList.add('open');
  }

  async function guardarYPublicarDietaActual(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!dietaClienteActualId) return mostrarToast('Selecciona un cliente primero.');
    var payload = leerDietaDesdeFormulario();
    if ((!payload.comidas || payload.comidas.length === 0) && (!payload.suplementacion || payload.suplementacion.length === 0) && !payload.pdfUrl) {
      return global.alert('Añade al menos una comida, suplemento o enlace al PDF original antes de publicar.');
    }
    var btn1 = $('btnDietSavePublish');
    var btn2 = $('btnDietSavePublishTop');
    if (btn1) { btn1.disabled = true; btn1.textContent = 'Guardando...'; }
    if (btn2) { btn2.disabled = true; btn2.textContent = 'Guardando...'; }
    try {
      var guardada = await AdminCloud().guardarDietaCliente(dietaClienteActualId, payload);
      dietaPlantillaEditandoId = null;
      actualizarBannerPlantillaDieta();
      dietasCache[dietaClienteActualId] = guardada;
      poblarSelectoresDieta();
      poblarFormularioDieta(guardada);
      await cargarHistorialDietaCliente(dietaClienteActualId);
      renderizarAlmacenDietas();
      renderizarDashboardClientes();
      mostrarToast('Dieta v' + guardada.version + ' publicada. El cliente verá el aviso al entrar.');
    } catch (err) {
      global.alert('Error guardando dieta: ' + traducirErrorFirebase(err));
    } finally {
      if (btn1) { btn1.disabled = false; btn1.textContent = 'Guardar y publicar dieta'; }
      if (btn2) { btn2.disabled = false; btn2.textContent = 'Guardar y publicar'; }
    }
  }

  function clonarDietaEnEditor(origenObj, origenEtiqueta) {
    if (!origenObj) return;
    if (!dietaClienteActualId) return mostrarToast('Selecciona primero el cliente destino.');
    var restDestino = ($('dietRestrictionsInput') && $('dietRestrictionsInput').value || '').trim();
    if (restDestino) {
      if (!global.confirm('Atención: el cliente destino tiene restricciones ("' + restDestino + '"). ¿Quieres cargar "' + origenEtiqueta + '" para adaptarla antes de guardar?')) return;
    }
    dietaPlantillaEditandoId = null;
    actualizarBannerPlantillaDieta();
    cambiarSubVistaDietas('editor');
    var clon = JSON.parse(JSON.stringify(origenObj));
    clon.clientId = dietaClienteActualId;
    clon.version = 1;
    clon.leidoPorUsuario = false;
    clon.resumenCambios = '';
    if (restDestino) clon.restricciones = restDestino.split(/[,;\n]+/).map(function(x) { return x.trim(); }).filter(Boolean);
    poblarFormularioDieta(clon);
    global.scrollTo({ top: 180, behavior: 'smooth' });
    mostrarToast('Dieta cargada en el editor · Revisa y pulsa Guardar y publicar');
  }

  function registrarEventosDietasAdmin() {
    escuchar($('btnDietSubTabEditor'), 'click', function() { cambiarSubVistaDietas('editor'); });
    escuchar($('btnDietSubTabWarehouse'), 'click', function() { cambiarSubVistaDietas('warehouse'); });

    escuchar($('dietClientSelect'), 'change', function() {
      dietaPlantillaEditandoId = null;
      dietaClienteActualId = $('dietClientSelect').value || null;
      renderizarPestanaDietasAdmin();
    });

    escuchar($('btnDietNewEmpty'), 'click', function() {
      if (!dietaClienteActualId) return mostrarToast('Selecciona un cliente primero.');
      dietaPlantillaEditandoId = null;
      actualizarBannerPlantillaDieta();
      var prevRest = ($('dietRestrictionsInput') && $('dietRestrictionsInput').value || '').trim();
      var vacia = DietasUtil() ? DietasUtil().crearDietaVacia(dietaClienteActualId) : { comidas: [], suplementacion: [], notas: [] };
      if (prevRest) vacia.restricciones = prevRest.split(/[,;\n]+/).map(function(x) { return x.trim(); }).filter(Boolean);
      poblarFormularioDieta(vacia);
      mostrarToast('Plantilla vacía lista para editar');
    });

    escuchar($('btnDietCloneFromClient'), 'click', function() {
      var val = $('dietCloneSelect') ? $('dietCloneSelect').value : '';
      if (!val) return mostrarToast('Elige una plantilla o cliente origen.');
      if (val.indexOf('tpl:') === 0) {
        var tid = val.slice(4);
        var tp = (dietasPlantillasCache || []).filter(function(x) { return x.id === tid; })[0];
        if (!tp) return mostrarToast('Plantilla no encontrada.');
        clonarDietaEnEditor(tp, tp.titulo || 'Plantilla');
      } else {
        var cid = val.indexOf('cli:') === 0 ? val.slice(4) : val;
        if (!dietasCache[cid]) return mostrarToast('Dieta de cliente no encontrada.');
        clonarDietaEnEditor(dietasCache[cid], dietasCache[cid].titulo || cid);
      }
    });

    // Guardar en Almacén (nueva plantilla reutilizable)
    escuchar($('btnDietSaveToLibrary'), 'click', async function() {
      var payload = leerDietaDesdeFormulario();
      if ((!payload.comidas || payload.comidas.length === 0) && (!payload.suplementacion || payload.suplementacion.length === 0)) {
        return global.alert('Añade al menos una comida o suplemento antes de guardar en el Almacén.');
      }
      var etiqueta = global.prompt('Etiqueta opcional para identificarla (ej. Definición, Volumen, Mantenimiento):', '');
      if (etiqueta === null) return;
      payload.etiqueta = String(etiqueta || '').trim();
      var btn = $('btnDietSaveToLibrary');
      if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
      try {
        var creada = await AdminCloud().guardarPlantillaDieta(payload, null);
        dietasPlantillasCache.unshift(creada);
        poblarSelectoresDieta();
        renderizarAlmacenDietas();
        mostrarToast('Guardada en el Almacén de Dietas');
      } catch (err) {
        global.alert('Error guardando plantilla: ' + traducirErrorFirebase(err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar en Almacén'; }
      }
    });

    // Actualizar plantilla en edición
    escuchar($('btnDietUpdateTemplate'), 'click', async function() {
      if (!dietaPlantillaEditandoId) return;
      var actualTpl = (dietasPlantillasCache || []).filter(function(x) { return x.id === dietaPlantillaEditandoId; })[0];
      var payload = leerDietaDesdeFormulario();
      var nuevaEt = global.prompt('Etiqueta de la plantilla (opcional):', (actualTpl && actualTpl.etiqueta) || '');
      if (nuevaEt === null) return;
      payload.etiqueta = String(nuevaEt || '').trim();
      try {
        var act = await AdminCloud().guardarPlantillaDieta(payload, dietaPlantillaEditandoId);
        dietasPlantillasCache = dietasPlantillasCache.map(function(x) { return x.id === act.id ? act : x; });
        poblarSelectoresDieta();
        actualizarBannerPlantillaDieta();
        renderizarAlmacenDietas();
        mostrarToast('Plantilla actualizada en el Almacén');
      } catch (err) {
        global.alert('Error actualizando plantilla: ' + traducirErrorFirebase(err));
      }
    });

    escuchar($('btnDietCancelTemplateEdit'), 'click', function() {
      dietaPlantillaEditandoId = null;
      renderizarPestanaDietasAdmin();
    });

    // Buscador y acciones del Almacén de Dietas
    escuchar($('dietWarehouseSearch'), 'input', renderizarAlmacenDietas);

    var tplListEl = $('dietTemplatesList');
    if (tplListEl) {
      tplListEl.addEventListener('click', async function(e) {
        var btnUse = e.target.closest('.btn-tpl-use');
        if (btnUse) {
          var tid = btnUse.dataset.tid;
          var tp = (dietasPlantillasCache || []).filter(function(x) { return x.id === tid; })[0];
          if (tp) clonarDietaEnEditor(tp, tp.titulo || 'Plantilla');
          return;
        }
        var btnEdit = e.target.closest('.btn-tpl-edit');
        if (btnEdit) {
          var tid2 = btnEdit.dataset.tid;
          var tp2 = (dietasPlantillasCache || []).filter(function(x) { return x.id === tid2; })[0];
          if (tp2) {
            dietaPlantillaEditandoId = tp2.id;
            cambiarSubVistaDietas('editor');
            poblarFormularioDieta(JSON.parse(JSON.stringify(tp2)));
            actualizarBannerPlantillaDieta();
            global.scrollTo({ top: 0, behavior: 'smooth' });
            mostrarToast('Editando plantilla "' + (tp2.titulo || 'Plantilla') + '"');
          }
          return;
        }
        var btnDel = e.target.closest('.btn-tpl-delete');
        if (btnDel) {
          var tid3 = btnDel.dataset.tid;
          var tp3 = (dietasPlantillasCache || []).filter(function(x) { return x.id === tid3; })[0];
          if (!tp3) return;
          if (!global.confirm('¿Eliminar la plantilla "' + (tp3.titulo || 'Plantilla') + '" del Almacén?')) return;
          try {
            await AdminCloud().eliminarPlantillaDieta(tid3);
            dietasPlantillasCache = dietasPlantillasCache.filter(function(x) { return x.id !== tid3; });
            if (dietaPlantillaEditandoId === tid3) {
              dietaPlantillaEditandoId = null;
              actualizarBannerPlantillaDieta();
            }
            poblarSelectoresDieta();
            renderizarAlmacenDietas();
            mostrarToast('Plantilla eliminada del Almacén');
          } catch (err) {
            global.alert('Error eliminando plantilla: ' + traducirErrorFirebase(err));
          }
        }
      });
    }

    var whCliEl = $('dietAssignedWarehouseList');
    if (whCliEl) {
      whCliEl.addEventListener('click', async function(e) {
        var bEdit = e.target.closest('.btn-wh-edit');
        if (bEdit) {
          dietaPlantillaEditandoId = null;
          dietaClienteActualId = bEdit.dataset.cid;
          cambiarSubVistaDietas('editor');
          renderizarPestanaDietasAdmin();
          global.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        var bClone = e.target.closest('.btn-wh-clone');
        if (bClone) {
          var cidSrc = bClone.dataset.cid;
          if (dietasCache[cidSrc]) clonarDietaEnEditor(dietasCache[cidSrc], dietasCache[cidSrc].titulo || cidSrc);
          return;
        }
        var bDel = e.target.closest('.btn-wh-delete');
        if (bDel) {
          var cidDel = bDel.dataset.cid;
          var clDel = buscarClientePorId(cidDel);
          var nomDel = capitalizarNombre((clDel && (clDel.displayName || clDel.username)) || cidDel);
          if (!global.confirm('¿Eliminar la dieta asignada a "' + nomDel + '"?')) return;
          try {
            await AdminCloud().eliminarDietaCliente(cidDel);
            delete dietasCache[cidDel];
            poblarSelectoresDieta();
            renderizarAlmacenDietas();
            if (dietaClienteActualId === cidDel) renderizarPestanaDietasAdmin();
            renderizarDashboardClientes();
            mostrarToast('Dieta de ' + nomDel + ' eliminada');
          } catch (err) {
            global.alert('Error eliminando dieta: ' + traducirErrorFirebase(err));
          }
        }
      });
    }

    // Dropzone PDF
    var drop = $('dietPdfDropZone');
    var inputPdf = $('dietPdfFileInput');
    if (drop && inputPdf) {
      drop.addEventListener('click', function() { inputPdf.value = ''; inputPdf.click(); });
      inputPdf.addEventListener('change', function() {
        if (inputPdf.files && inputPdf.files[0]) procesarArchivoPdfDieta(inputPdf.files[0]);
      });
      drop.addEventListener('dragover', function(e) { e.preventDefault(); drop.classList.add('dragover'); });
      drop.addEventListener('dragleave', function() { drop.classList.remove('dragover'); });
      drop.addEventListener('drop', function(e) {
        e.preventDefault();
        drop.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          procesarArchivoPdfDieta(e.dataTransfer.files[0]);
        }
      });
    }

    // Restricciones en vivo -> actualizar alerta visual
    escuchar($('dietRestrictionsInput'), 'input', function() {
      var val = ($('dietRestrictionsInput').value || '').trim();
      if (!dietaEnEdicion) dietaEnEdicion = DietasUtil() ? DietasUtil().crearDietaVacia(dietaClienteActualId) : {};
      dietaEnEdicion.restricciones = val ? val.split(/[,;\n]+/).map(function(x) { return x.trim(); }).filter(Boolean) : [];
      renderizarEstadoDietaCliente();
    });

    // Suplementos dinámicos (eventos delegados)
    escuchar($('btnDietAddSupplement'), 'click', function() {
      if (!dietaEnEdicion) dietaEnEdicion = DietasUtil() ? DietasUtil().crearDietaVacia(dietaClienteActualId) : { suplementacion: [], comidas: [] };
      if (!Array.isArray(dietaEnEdicion.suplementacion)) dietaEnEdicion.suplementacion = [];
      dietaEnEdicion.suplementacion.push({ momento: 'En ayunas', items: [] });
      renderizarEditoresSuplementos();
    });
    var supCont = $('dietSupplementsEditor');
    if (supCont) {
      supCont.addEventListener('input', function(e) {
        var idx = parseInt(e.target.dataset.supIdx, 10);
        if (isNaN(idx) || !dietaEnEdicion || !dietaEnEdicion.suplementacion[idx]) return;
        if (e.target.classList.contains('diet-sup-moment-input')) {
          dietaEnEdicion.suplementacion[idx].momento = e.target.value;
        } else if (e.target.classList.contains('diet-sup-items-input')) {
          dietaEnEdicion.suplementacion[idx].items = e.target.value.split(/\r?\n/).map(function(x) { return x.trim(); }).filter(Boolean);
        }
      });
      supCont.addEventListener('click', function(e) {
        var btn = e.target.closest('.btn-diet-remove-sup');
        if (!btn) return;
        var idx = parseInt(btn.dataset.supIdx, 10);
        if (!isNaN(idx) && dietaEnEdicion && dietaEnEdicion.suplementacion) {
          dietaEnEdicion.suplementacion.splice(idx, 1);
          renderizarEditoresSuplementos();
        }
      });
    }

    // Comidas y opciones dinámicas (eventos delegados)
    escuchar($('btnDietAddMeal'), 'click', function() {
      if (!dietaEnEdicion) dietaEnEdicion = DietasUtil() ? DietasUtil().crearDietaVacia(dietaClienteActualId) : { suplementacion: [], comidas: [] };
      if (!Array.isArray(dietaEnEdicion.comidas)) dietaEnEdicion.comidas = [];
      var n = dietaEnEdicion.comidas.length + 1;
      dietaEnEdicion.comidas.push({ orden: n, nombre: 'Comida ' + n, opciones: [{ titulo: 'Opción 1', items: [] }] });
      renderizarEditoresComidas();
    });
    var mealsCont = $('dietMealsEditor');
    if (mealsCont) {
      mealsCont.addEventListener('input', function(e) {
        var mIdx = parseInt(e.target.dataset.mealIdx, 10);
        if (isNaN(mIdx) || !dietaEnEdicion || !dietaEnEdicion.comidas[mIdx]) return;
        if (e.target.classList.contains('diet-meal-name-input')) {
          dietaEnEdicion.comidas[mIdx].nombre = e.target.value;
        } else {
          var oIdx = parseInt(e.target.dataset.optIdx, 10);
          if (isNaN(oIdx) || !dietaEnEdicion.comidas[mIdx].opciones[oIdx]) return;
          if (e.target.classList.contains('diet-opt-title-input')) {
            dietaEnEdicion.comidas[mIdx].opciones[oIdx].titulo = e.target.value;
          } else if (e.target.classList.contains('diet-opt-items-input')) {
            dietaEnEdicion.comidas[mIdx].opciones[oIdx].items = e.target.value.split(/\r?\n/).map(function(x) { return x.trim(); }).filter(Boolean);
          }
        }
      });
      mealsCont.addEventListener('click', function(e) {
        var bAddOpt = e.target.closest('.btn-diet-add-opt');
        if (bAddOpt) {
          var mi = parseInt(bAddOpt.dataset.mealIdx, 10);
          if (!isNaN(mi) && dietaEnEdicion.comidas[mi]) {
            var ops = dietaEnEdicion.comidas[mi].opciones;
            ops.push({ titulo: 'Opción ' + (ops.length + 1), items: [] });
            renderizarEditoresComidas();
          }
          return;
        }
        var bRemMeal = e.target.closest('.btn-diet-remove-meal');
        if (bRemMeal) {
          var mi2 = parseInt(bRemMeal.dataset.mealIdx, 10);
          if (!isNaN(mi2) && dietaEnEdicion.comidas) {
            dietaEnEdicion.comidas.splice(mi2, 1);
            renderizarEditoresComidas();
          }
          return;
        }
        var bRemOpt = e.target.closest('.btn-diet-remove-opt');
        if (bRemOpt) {
          var mi3 = parseInt(bRemOpt.dataset.mealIdx, 10);
          var oi3 = parseInt(bRemOpt.dataset.optIdx, 10);
          if (!isNaN(mi3) && !isNaN(oi3) && dietaEnEdicion.comidas[mi3] && dietaEnEdicion.comidas[mi3].opciones.length > 1) {
            dietaEnEdicion.comidas[mi3].opciones.splice(oi3, 1);
            renderizarEditoresComidas();
          }
        }
      });
    }

    // Guardar y publicar
    escuchar($('dietEditorForm'), 'submit', guardarYPublicarDietaActual);
    escuchar($('btnDietSavePublishTop'), 'click', guardarYPublicarDietaActual);

    // Eliminar dieta
    escuchar($('btnDietDelete'), 'click', async function() {
      if (!dietaClienteActualId || !dietasCache[dietaClienteActualId]) return;
      var cl = buscarClientePorId(dietaClienteActualId);
      if (!global.confirm('¿Eliminar la dieta actual de "' + capitalizarNombre((cl && (cl.displayName || cl.username)) || dietaClienteActualId) + '"?')) return;
      try {
        await AdminCloud().eliminarDietaCliente(dietaClienteActualId);
        delete dietasCache[dietaClienteActualId];
        renderizarPestanaDietasAdmin();
        renderizarDashboardClientes();
        mostrarToast('Dieta eliminada');
      } catch (err) {
        global.alert('Error eliminando dieta: ' + traducirErrorFirebase(err));
      }
    });

    // Restaurar versión desde historial
    var histCont = $('dietHistoryList');
    if (histCont) {
      histCont.addEventListener('click', async function(e) {
        var btn = e.target.closest('.btn-diet-restore-ver');
        if (!btn) return;
        var hIdx = parseInt(btn.dataset.hidx, 10);
        var versionHist = dietaHistorialCache[hIdx];
        if (!versionHist || !dietaClienteActualId) return;
        if (!global.confirm('¿Restaurar la versión v' + (versionHist.version || '?') + '? La dieta actual pasará al historial.')) return;
        try {
          var restaurada = await AdminCloud().restaurarVersionDieta(dietaClienteActualId, versionHist);
          dietasCache[dietaClienteActualId] = restaurada;
          renderizarPestanaDietasAdmin();
          mostrarToast('Versión restaurada y publicada como v' + restaurada.version);
        } catch (err) {
          global.alert('Error restaurando versión: ' + traducirErrorFirebase(err));
        }
      });
    }

    // WhatsApp dieta
    escuchar($('btnDietSendWa'), 'click', abrirModalWhatsAppDieta);
    escuchar($('closeWaDietModalBtn'), 'click', function() { $('shareDietWhatsAppModal').classList.remove('open'); });
    escuchar($('btnDoneWaDietModal'), 'click', function() { $('shareDietWhatsAppModal').classList.remove('open'); });
    escuchar($('waDietPhoneInput'), 'input', actualizarEnlaceWhatsAppDieta);
    escuchar($('waDietPreviewTextarea'), 'input', actualizarEnlaceWhatsAppDieta);
    escuchar($('btnCopyWaDietText'), 'click', function() {
      var txt = ($('waDietPreviewTextarea') && $('waDietPreviewTextarea').value) || '';
      navigator.clipboard.writeText(txt).then(function() {
        mostrarToast('Mensaje copiado');
      }).catch(function() {
        global.prompt('Copia este mensaje:', txt);
      });
    });
  }

  async function iniciarAdminApp() {
    registrarEventosAdmin();
    var c = await esperarAdminCloud();
    if (!c) {
      if ($('adminLoginErrorBox')) {
        $('adminLoginErrorBox').style.display = 'block';
        $('adminLoginErrorBox').textContent = 'No se pudo cargar el módulo Firebase Admin. Comprueba tu conexión.';
      }
      return;
    }
    c.alCambiarEstado(actualizarVistaPorEstadoAdmin);
    actualizarVistaPorEstadoAdmin(c.obtenerEstado());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarAdminApp);
  } else {
    iniciarAdminApp();
  }
})(window);
