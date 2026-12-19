// =============================================================================
// CGM PERFORMANCE · ALMACENAMIENTO LOCAL EXCLUSIVO DEL CLIENTE (v2.0 RBAC)
// Caché offline privada del cliente autenticado: rutina asignada, historial,
// récords personales, peso corporal, notas de máquina y ajustes en el gimnasio.
// Sin código ni lógica de administración.
// =============================================================================

(function(global) {
  'use strict';

  var PREFIJO_CACHE_CLIENTE = 'cgm_client_cache_v2_';
  var CLAVE_SESION_BORRADOR = 'cgm_client_draft_workout_v2';
  var CLAVE_COLA_PENDIENTE = 'cgm_client_pending_logs_v2';
  var CLAVE_METRICAS_PENDIENTES = 'cgm_client_pending_metrics_v2';

  var clientIdActivo = 'invitado';

  var AJUSTES_DEFECTO = {
    tecladoTactilGym: true,
    sonidoActivado: true,
    vibracionActivada: true,
    pantallaSiempreEncendida: false,
    descansoDefectoSegs: 90,
    pesoBarraDefectoKg: 20
  };

  function leerJSON(clave, defecto) {
    try {
      var raw = localStorage.getItem(clave);
      return raw ? JSON.parse(raw) : defecto;
    } catch (e) {
      return defecto;
    }
  }

  function guardarJSON(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (e) {
      console.error('Error guardando caché local del cliente:', e);
      return false;
    }
  }

  function crearEstructuraVacia() {
    return {
      perfil: null,
      rutinaActiva: null,
      rotacionDiaIdx: 0,
      historial: [],
      records: {},
      notasEjercicios: {},
      pesosCorporales: [],
      ejerciciosNube: [],
      ajustes: Object.assign({}, AJUSTES_DEFECTO)
    };
  }

  function establecerClienteActivo(clientId) {
    clientIdActivo = String(clientId || 'invitado').trim() || 'invitado';
  }

  function obtenerClienteActivoId() {
    return clientIdActivo;
  }

  function obtenerDatos() {
    var clave = PREFIJO_CACHE_CLIENTE + clientIdActivo;
    var datos = leerJSON(clave, null);
    if (!datos) {
      datos = crearEstructuraVacia();
      guardarJSON(clave, datos);
    }
    if (!Array.isArray(datos.historial)) datos.historial = [];
    if (!datos.records) datos.records = {};
    if (!datos.notasEjercicios) datos.notasEjercicios = {};
    if (!Array.isArray(datos.pesosCorporales)) {
      datos.pesosCorporales = Array.isArray(datos.pesoCorporal) ? datos.pesoCorporal : [];
    }
    if (!Array.isArray(datos.ejerciciosNube)) datos.ejerciciosNube = [];
    datos.ajustes = Object.assign({}, AJUSTES_DEFECTO, datos.ajustes || {});
    return datos;
  }

  function guardarDatos(datos) {
    return guardarJSON(PREFIJO_CACHE_CLIENTE + clientIdActivo, datos);
  }

  function guardarPerfilYSincronizarRutina(perfil, rutinaAsignada) {
    var datos = obtenerDatos();
    if (perfil) datos.perfil = perfil;
    if (rutinaAsignada !== undefined) datos.rutinaActiva = rutinaAsignada;
    return guardarDatos(datos);
  }

  function guardarEjerciciosNube(lista) {
    var datos = obtenerDatos();
    datos.ejerciciosNube = Array.isArray(lista) ? lista : [];
    return guardarDatos(datos);
  }

  function obtenerRutinaActiva() {
    return obtenerDatos().rutinaActiva || null;
  }

  function guardarEntrenoEnCurso(entreno) {
    if (!entreno) return false;
    return guardarJSON(CLAVE_SESION_BORRADOR, {
      clientId: clientIdActivo,
      fechaGuardado: Date.now(),
      entreno: entreno
    });
  }

  function obtenerEntrenoEnCurso() {
    var borrador = leerJSON(CLAVE_SESION_BORRADOR, null);
    if (!borrador || borrador.clientId !== clientIdActivo || !borrador.entreno) return null;
    return borrador.entreno;
  }

  function limpiarEntrenoEnCurso() {
    try { localStorage.removeItem(CLAVE_SESION_BORRADOR); } catch (e) {}
  }

  function obtenerColaPendiente() {
    var cola = leerJSON(CLAVE_COLA_PENDIENTE, []);
    return Array.isArray(cola) ? cola : [];
  }

  function guardarColaPendiente(cola) {
    return guardarJSON(CLAVE_COLA_PENDIENTE, Array.isArray(cola) ? cola : []);
  }

  function obtenerMetricasPendientes() {
    return leerJSON(CLAVE_METRICAS_PENDIENTES, null);
  }

  function guardarMetricasPendientes(metricas) {
    if (!metricas) {
      try { localStorage.removeItem(CLAVE_METRICAS_PENDIENTES); } catch (e) {}
      return true;
    }
    return guardarJSON(CLAVE_METRICAS_PENDIENTES, metricas);
  }

  function limpiarCacheCliente(clientId) {
    var idLimpiar = String(clientId || clientIdActivo || '').trim();
    try {
      if (idLimpiar) localStorage.removeItem(PREFIJO_CACHE_CLIENTE + idLimpiar);
      localStorage.removeItem(CLAVE_SESION_BORRADOR);
      localStorage.removeItem(CLAVE_COLA_PENDIENTE);
      localStorage.removeItem(CLAVE_METRICAS_PENDIENTES);
      localStorage.removeItem('cgm_last_client_id');
    } catch (e) {}
    clientIdActivo = 'invitado';
  }

  function generarId(prefijo) {
    return (prefijo || 'log') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  global.CGM_CLIENT_STORAGE = {
    establecerClienteActivo: establecerClienteActivo,
    obtenerClienteActivoId: obtenerClienteActivoId,
    obtenerDatos: obtenerDatos,
    guardarDatos: guardarDatos,
    guardarPerfilYSincronizarRutina: guardarPerfilYSincronizarRutina,
    guardarEjerciciosNube: guardarEjerciciosNube,
    obtenerRutinaActiva: obtenerRutinaActiva,
    guardarEntrenoEnCurso: guardarEntrenoEnCurso,
    obtenerEntrenoEnCurso: obtenerEntrenoEnCurso,
    limpiarEntrenoEnCurso: limpiarEntrenoEnCurso,
    obtenerColaPendiente: obtenerColaPendiente,
    guardarColaPendiente: guardarColaPendiente,
    obtenerMetricasPendientes: obtenerMetricasPendientes,
    guardarMetricasPendientes: guardarMetricasPendientes,
    limpiarCacheCliente: limpiarCacheCliente,
    generarId: generarId
  };

})(typeof window !== 'undefined' ? window : this);
