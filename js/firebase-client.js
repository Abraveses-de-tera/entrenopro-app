// =============================================================================
// CGM PERFORMANCE · CAPA FIREBASE EXCLUSIVA DEL CLIENTE (RBAC)
// Solo contiene autenticación de cliente (usuario + contraseña), lectura de su
// perfil y rutina asignada, cambio de su propia contraseña y registro de sesiones.
// =============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import {
  firebaseConfig,
  normalizarNombreUsuario,
  construirEmailInterno,
  esUidAdminAutorizado
} from './firebase-config.js';

// Instancia AISLADA para la sesión del Cliente (app con nombre propio para no
// interferir jamás con la sesión del Administrador aunque ambos compartan origen)
const app = initializeApp(firebaseConfig, 'cgm-client-portal');
const auth = getAuth(app);
const db = getFirestore(app);

let loginManualEnProgreso = false;

function esModoPreviewCliente() {
  try {
    return String(window.location.search || '').indexOf('vista=cliente') !== -1;
  } catch (e) {
    return false;
  }
}

async function esCuentaEntrenador(user) {
  if (!user) return false;
  if (esUidAdminAutorizado(user.uid)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data().activo !== false;
  } catch (e) {
    return false;
  }
}

function obtenerAuthPanelEntrenador() {
  const panelApp = initializeApp(firebaseConfig, 'cgm-admin-panel');
  return getAuth(panelApp);
}

let estadoCliente = {
  cargando: true,
  autenticado: false,
  bloqueadoPorBaja: false,
  clientId: null,
  perfil: null,
  rutinaAsignada: null,
  dietaActual: null,
  errorMensaje: null
};

let unsubRutina = null;
let unsubDieta = null;
let callbackCambioRutina = null;
let callbackCambioDieta = null;
let callbackCambioEstado = null;

function emitirEstado() {
  if (typeof callbackCambioEstado === 'function') {
    callbackCambioEstado(Object.assign({}, estadoCliente));
  }
  window.dispatchEvent(new CustomEvent('cgm-client-auth', { detail: Object.assign({}, estadoCliente) }));
}

function detenerEscucha() {
  if (unsubRutina) {
    unsubRutina();
    unsubRutina = null;
  }
  if (unsubDieta) {
    unsubDieta();
    unsubDieta = null;
  }
}

function sanitizarLogParaFirestore(clientId, sesion) {
  const s = sesion || {};
  const ejerciciosLimpios = Array.isArray(s.ejercicios) ? s.ejercicios.slice(0, 40).map((ex) => ({
    id: String(ex.id || '').slice(0, 80),
    dbId: ex.dbId ? String(ex.dbId).slice(0, 80) : null,
    nombre: String(ex.nombre || 'Ejercicio').slice(0, 120),
    series: Array.isArray(ex.series) ? ex.series.slice(0, 20).map((sr) => ({
      tipo: String(sr.tipo || 'normal').slice(0, 32),
      peso: String(sr.peso || '').slice(0, 16),
      repeticiones: String(sr.repeticiones || '').slice(0, 16),
      completada: Boolean(sr.completada)
    })) : []
  })) : [];

  const prsLimpios = Array.isArray(s.prs)
    ? s.prs.slice(0, 50).map((p) => String(p).slice(0, 120))
    : [];

  return {
    id: String(s.id || ('log_' + Date.now())).slice(0, 80),
    clientId: String(clientId).slice(0, 40),
    routineId: s.rutinaId ? String(s.rutinaId).slice(0, 80) : null,
    routineTitle: s.rutinaTitulo ? String(s.rutinaTitulo).slice(0, 120) : null,
    dayTitle: String(s.diaTitulo || 'Entrenamiento').slice(0, 120),
    date: String(s.fecha || new Date().toISOString()).slice(0, 64),
    durationMinutes: Math.max(0, Math.min(1440, Number(s.duracionMinutos) || 0)),
    volumeKg: Math.max(0, Math.min(1000000, Number(s.volumenKg) || 0)),
    completedSets: Math.max(0, Math.min(1000, Math.round(Number(s.seriesCompletadas) || 0))),
    effort: s.esfuerzo ? String(s.esfuerzo).slice(0, 64) : null,
    prs: prsLimpios,
    exercises: ejerciciosLimpios,
    createdAt: String(s.fecha || new Date().toISOString()).slice(0, 64),
    updatedAt: new Date().toISOString()
  };
}

function logFirestoreASesionLocal(log) {
  return {
    id: log.id,
    fecha: log.date,
    duracionMinutos: log.durationMinutes || 0,
    rutinaId: log.routineId || null,
    rutinaTitulo: log.routineTitle || '',
    diaTitulo: log.dayTitle || 'Entrenamiento',
    volumenKg: log.volumeKg || 0,
    seriesCompletadas: log.completedSets || 0,
    esfuerzo: log.effort || null,
    prs: Array.isArray(log.prs) ? log.prs : [],
    ejercicios: Array.isArray(log.exercises) ? log.exercises : []
  };
}

function sanitizarMetricasParaFirestore(clientId, pesosCorporales, notasEjercicios) {
  const pesosLimpios = [];
  if (Array.isArray(pesosCorporales)) {
    const recorte = pesosCorporales.slice(-365);
    for (const item of recorte) {
      if (!item) continue;
      const pv = parseFloat(item.peso !== undefined ? item.peso : item.pesoKg);
      if (isNaN(pv) || !isFinite(pv) || pv <= 0) continue;
      const pNum = Math.round(pv * 10) / 10;
      const fStr = String(item.fecha || new Date().toISOString().split('T')[0]).slice(0, 32);
      pesosLimpios.push({ fecha: fStr, peso: pNum, pesoKg: pNum });
    }
  }

  const notasLimpias = {};
  if (notasEjercicios && typeof notasEjercicios === 'object') {
    const keys = Object.keys(notasEjercicios).slice(0, 200);
    for (const k of keys) {
      const claveLimpia = String(k || '').trim().slice(0, 80);
      const valLimpio = String(notasEjercicios[k] || '').trim().slice(0, 200);
      if (claveLimpia && valLimpio) notasLimpias[claveLimpia] = valLimpio;
    }
  }

  return {
    clientId: String(clientId).slice(0, 40),
    pesosCorporales: pesosLimpios,
    notasEjercicios: notasLimpias,
    updatedAt: new Date().toISOString()
  };
}

async function cargarDatosDeClienteAutenticado(user) {
  detenerEscucha();
  if (!user) {
    estadoCliente = {
      cargando: false,
      autenticado: false,
      bloqueadoPorBaja: false,
      clientId: null,
      perfil: null,
      rutinaAsignada: null,
      errorMensaje: null
    };
    emitirEstado();
    return;
  }

  try {
    if (await esCuentaEntrenador(user)) {
      if (!esModoPreviewCliente()) {
        window.location.replace('./admin');
        return;
      }
      estadoCliente = {
        cargando: false,
        autenticado: false,
        bloqueadoPorBaja: false,
        clientId: null,
        perfil: null,
        rutinaAsignada: null,
        errorMensaje: 'Estás conectado con tu cuenta de entrenador. Pulsa Salir en el panel o entra con un usuario de cliente.'
      };
      emitirEstado();
      return;
    }

    const linkSnap = await getDoc(doc(db, 'auth_links', user.uid));
    if (!linkSnap.exists()) {
      await signOut(auth);
      estadoCliente = {
        cargando: false,
        autenticado: false,
        bloqueadoPorBaja: false,
        clientId: null,
        perfil: null,
        rutinaAsignada: null,
        errorMensaje: 'Esta cuenta no corresponde a un perfil de cliente activo.'
      };
      emitirEstado();
      return;
    }

    const linkData = linkSnap.data();
    if (linkData.active === false) {
      await signOut(auth);
      estadoCliente = {
        cargando: false,
        autenticado: false,
        bloqueadoPorBaja: true,
        clientId: null,
        perfil: null,
        rutinaAsignada: null,
        errorMensaje: 'Tu cuenta ha sido desactivada. Contacta con tu entrenador.'
      };
      emitirEstado();
      return;
    }

    const clientId = linkData.clientId;
    try { localStorage.setItem('cgm_last_client_id', clientId); } catch (e) {}
    if (window.CGM_CLIENT_STORAGE) {
      window.CGM_CLIENT_STORAGE.establecerClienteActivo(clientId);
    }

    const qRut = query(collection(db, 'client_routines'), where('clientId', '==', clientId));
    const qLogs = query(collection(db, 'workout_logs'), where('clientId', '==', clientId));

    const [profSnap, snapRut, snapEx, snapLogs, metSnap, dietaSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', clientId)),
      getDocs(qRut),
      getDocs(collection(db, 'exercises')).catch(() => null),
      getDocs(qLogs).catch(() => null),
      getDoc(doc(db, 'client_metrics', clientId)).catch(() => null),
      getDoc(doc(db, 'dietas', clientId)).catch(() => null)
    ]);

    const perfil = profSnap.exists() ? profSnap.data() : { id: clientId, username: clientId, displayName: clientId, active: true };
    if (perfil.active === false) {
      await signOut(auth);
      estadoCliente = {
        cargando: false,
        autenticado: false,
        bloqueadoPorBaja: true,
        clientId: null,
        perfil: null,
        rutinaAsignada: null,
        errorMensaje: 'Tu cuenta ha sido desactivada. Contacta con tu entrenador.'
      };
      emitirEstado();
      return;
    }

    let asignacionActiva = null;
    snapRut.forEach((d) => {
      const data = d.data();
      if (data.status === 'active') asignacionActiva = data;
    });

    if (snapEx) {
      try {
        const listaEx = [];
        snapEx.forEach((d) => listaEx.push(d.data()));
        window.CGM_CUSTOM_EXERCISES = listaEx;
        if (window.CGM_CLIENT_STORAGE) window.CGM_CLIENT_STORAGE.guardarEjerciciosNube(listaEx);
      } catch (e) {}
    }

    if (snapLogs) {
      try {
        const logs = [];
        snapLogs.forEach((d) => logs.push(logFirestoreASesionLocal(d.data())));
        logs.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

        if (window.CGM_CLIENT_STORAGE) {
          const cache = window.CGM_CLIENT_STORAGE.obtenerDatos();
          if (logs.length > 0) {
            cache.historial = logs;
            const recs = cache.records || {};
            for (const ses of logs) {
              for (const ex of (ses.ejercicios || [])) {
                const k = ex.dbId || ex.nombre || ex.id;
                for (const sr of (ex.series || [])) {
                  const w = parseFloat(sr.peso);
                  if (sr.completada && !isNaN(w) && w > (recs[k] || 0)) recs[k] = w;
                }
              }
            }
            cache.records = recs;
          }
          cache.perfil = perfil;
          cache.rutinaActiva = asignacionActiva;
          window.CGM_CLIENT_STORAGE.guardarDatos(cache);
        }
      } catch (e) {}
    }

    if (metSnap && metSnap.exists() && window.CGM_CLIENT_STORAGE) {
      try {
        const met = metSnap.data();
        const pendiente = window.CGM_CLIENT_STORAGE.obtenerMetricasPendientes();
        if (!pendiente || pendiente.clientId !== clientId) {
          const cacheMet = window.CGM_CLIENT_STORAGE.obtenerDatos();
          if (Array.isArray(met.pesosCorporales)) cacheMet.pesosCorporales = met.pesosCorporales;
          if (met.notasEjercicios && typeof met.notasEjercicios === 'object') {
            cacheMet.notasEjercicios = met.notasEjercicios;
          }
          window.CGM_CLIENT_STORAGE.guardarDatos(cacheMet);
        }
      } catch (e) {}
    }

    const dietaActual = (dietaSnap && dietaSnap.exists()) ? dietaSnap.data() : null;
    if (window.CGM_DIETAS) {
      const cachePrev = window.CGM_DIETAS.leerCacheDieta(clientId);
      if (dietaActual && (!cachePrev || (dietaActual.version || 0) >= (cachePrev.version || 0) || dietaActual.updatedAt !== cachePrev.updatedAt || dietaActual.leidoPorUsuario !== cachePrev.leidoPorUsuario)) {
        window.CGM_DIETAS.guardarCacheDieta(clientId, dietaActual);
      } else if (!dietaActual && dietaSnap) {
        window.CGM_DIETAS.guardarCacheDieta(clientId, null);
      }
    }

    estadoCliente = {
      cargando: false,
      autenticado: true,
      bloqueadoPorBaja: false,
      clientId: clientId,
      perfil: perfil,
      rutinaAsignada: asignacionActiva,
      dietaActual: dietaActual || (window.CGM_DIETAS ? window.CGM_DIETAS.leerCacheDieta(clientId) : null),
      errorMensaje: null
    };

    // Escuchar actualizaciones remotas en vivo de la rutina asignada (omitir instantánea inicial)
    let primeraInstantaneaRutina = true;
    unsubRutina = onSnapshot(qRut, (snap) => {
      if (primeraInstantaneaRutina) {
        primeraInstantaneaRutina = false;
        return;
      }
      let nuevaActiva = null;
      snap.forEach((d) => {
        const data = d.data();
        if (data.status === 'active') nuevaActiva = data;
      });
      estadoCliente.rutinaAsignada = nuevaActiva;
      if (window.CGM_CLIENT_STORAGE) {
        window.CGM_CLIENT_STORAGE.guardarPerfilYSincronizarRutina(estadoCliente.perfil, nuevaActiva);
      }
      if (typeof callbackCambioRutina === 'function') {
        callbackCambioRutina(nuevaActiva);
      }
    }, () => {});

    // Escuchar actualizaciones remotas en vivo de la dieta asignada
    let primeraInstantaneaDieta = true;
    unsubDieta = onSnapshot(doc(db, 'dietas', clientId), (snap) => {
      if (primeraInstantaneaDieta) {
        primeraInstantaneaDieta = false;
        return;
      }
      const nuevaDieta = snap.exists() ? snap.data() : null;
      estadoCliente.dietaActual = nuevaDieta;
      if (window.CGM_DIETAS) {
        window.CGM_DIETAS.guardarCacheDieta(clientId, nuevaDieta);
      }
      if (typeof callbackCambioDieta === 'function') {
        callbackCambioDieta(nuevaDieta);
      }
    }, () => {});

    reintentarPendientes();
    emitirEstado();
  } catch (err) {
    // Si está sin conexión en el gimnasio, intentar usar la caché local del último usuario
    if (window.CGM_CLIENT_STORAGE && user && !navigator.onLine) {
      const idGuardado = localStorage.getItem('cgm_last_client_id');
      if (idGuardado) {
        window.CGM_CLIENT_STORAGE.establecerClienteActivo(idGuardado);
        const cache = window.CGM_CLIENT_STORAGE.obtenerDatos();
        if (cache && cache.perfil) {
          window.CGM_CUSTOM_EXERCISES = cache.ejerciciosNube || [];
          estadoCliente = {
            cargando: false,
            autenticado: true,
            bloqueadoPorBaja: false,
            clientId: idGuardado,
            perfil: cache.perfil,
            rutinaAsignada: cache.rutinaActiva,
            dietaActual: window.CGM_DIETAS ? window.CGM_DIETAS.leerCacheDieta(idGuardado) : null,
            errorMensaje: null
          };
          emitirEstado();
          return;
        }
      }
    }
    estadoCliente.cargando = false;
    estadoCliente.autenticado = false;
    estadoCliente.errorMensaje = err.message || 'No se pudo cargar tu cuenta.';
    emitirEstado();
  }
}

onAuthStateChanged(auth, async (user) => {
  if (loginManualEnProgreso) return;
  if (!user && !esModoPreviewCliente()) {
    try {
      const panelAuth = obtenerAuthPanelEntrenador();
      await panelAuth.authStateReady();
      if (panelAuth.currentUser && (await esCuentaEntrenador(panelAuth.currentUser))) {
        window.location.replace('./admin');
        return;
      }
    } catch (e) {}
  }
  await cargarDatosDeClienteAutenticado(user);
});

async function loginConUsuario(usuario, password) {
  const idTrim = String(usuario || '').trim();
  const esEmailDirecto = idTrim.indexOf('@') !== -1;
  const userNorm = esEmailDirecto ? idTrim.toLowerCase() : normalizarNombreUsuario(idTrim);
  if (!userNorm || userNorm.length < 3) {
    throw new Error('Escribe tu nombre de usuario (mínimo 3 letras/números).');
  }
  if (!password) {
    throw new Error('Escribe tu contraseña.');
  }

  let emailInterno = esEmailDirecto ? userNorm : construirEmailInterno(userNorm);
  if (!esEmailDirecto) {
    try {
      const lookupSnap = await getDoc(doc(db, 'user_lookup', userNorm));
      if (lookupSnap.exists()) {
        const lk = lookupSnap.data();
        if (lk.active === false) {
          throw new Error('Tu cuenta está desactivada. Habla con tu entrenador.');
        }
        if (lk.authEmail) emailInterno = lk.authEmail;
      }
    } catch (errLookup) {
      if (errLookup.message && errLookup.message.indexOf('desactivada') !== -1) throw errLookup;
    }
  }

  loginManualEnProgreso = true;
  try {
    const cred = await signInWithEmailAndPassword(auth, emailInterno, password);
    if ((await esCuentaEntrenador(cred.user)) && !esModoPreviewCliente()) {
      const panelAuth = obtenerAuthPanelEntrenador();
      await signInWithEmailAndPassword(panelAuth, emailInterno, password);
      await signOut(auth).catch(() => {});
      window.location.replace('./admin');
      return { cargando: true, autenticado: true, redirigiendoAdmin: true };
    }
    if (!esEmailDirecto) {
      localStorage.setItem('cgm_last_client_id', userNorm);
    }
    await cargarDatosDeClienteAutenticado(cred.user);
    if (!estadoCliente.autenticado) {
      throw new Error(estadoCliente.errorMensaje || 'No tienes acceso activo.');
    }
    return Object.assign({}, estadoCliente);
  } catch (err) {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
      throw new Error('Usuario o contraseña incorrectos.');
    }
    if (err.code === 'auth/too-many-requests') {
      throw new Error('Demasiados intentos. Espera un par de minutos e inténtalo de nuevo.');
    }
    throw err;
  } finally {
    loginManualEnProgreso = false;
  }
}

async function cerrarSesion() {
  detenerEscucha();
  const prevClientId = estadoCliente.clientId;
  window.CGM_CUSTOM_EXERCISES = [];
  if (window.CGM_CLIENT_STORAGE && typeof window.CGM_CLIENT_STORAGE.limpiarCacheCliente === 'function') {
    window.CGM_CLIENT_STORAGE.limpiarCacheCliente(prevClientId);
  } else {
    try { localStorage.removeItem('cgm_last_client_id'); } catch (e) {}
  }
  await signOut(auth);
}

async function cambiarMiContrasena(passwordActual, passwordNueva) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Debes iniciar sesión primero.');
  }
  if (!passwordActual) {
    throw new Error('Introduce tu contraseña actual.');
  }
  if (!passwordNueva || passwordNueva.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  try {
    const cred = EmailAuthProvider.credential(user.email, passwordActual);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, passwordNueva);
    return true;
  } catch (err) {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
      throw new Error('La contraseña actual no es correcta.');
    }
    if (err.code === 'auth/requires-recent-login') {
      throw new Error('Por seguridad, cierra sesión y vuelve a entrar antes de cambiar la contraseña.');
    }
    throw err;
  }
}

async function guardarWorkoutLog(sesion) {
  const clientId = estadoCliente.clientId;
  if (!clientId || !auth.currentUser) return false;
  const limpio = sanitizarLogParaFirestore(clientId, sesion);

  try {
    await setDoc(doc(db, 'workout_logs', limpio.id), limpio);
    return true;
  } catch (err) {
    if (window.CGM_CLIENT_STORAGE) {
      const cola = window.CGM_CLIENT_STORAGE.obtenerColaPendiente().filter((x) => x.id !== limpio.id);
      cola.push(limpio);
      window.CGM_CLIENT_STORAGE.guardarColaPendiente(cola);
    }
    return false;
  }
}

async function actualizarEsfuerzoLog(logId, effort) {
  if (!estadoCliente.clientId || !auth.currentUser || !logId) return false;
  try {
    await updateDoc(doc(db, 'workout_logs', logId), {
      effort: effort ? String(effort).slice(0, 64) : null,
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (e) {
    return false;
  }
}

async function eliminarWorkoutLog(logId) {
  if (!estadoCliente.clientId || !auth.currentUser || !logId) return false;
  try {
    await deleteDoc(doc(db, 'workout_logs', logId));
    return true;
  } catch (e) {
    return false;
  }
}

async function reintentarPendientes() {
  if (!window.CGM_CLIENT_STORAGE || !auth.currentUser || !estadoCliente.clientId) return;
  const cola = window.CGM_CLIENT_STORAGE.obtenerColaPendiente();
  if (cola.length > 0) {
    const restantes = [];
    for (const item of cola) {
      try {
        await setDoc(doc(db, 'workout_logs', item.id), item);
      } catch (e) {
        restantes.push(item);
      }
    }
    window.CGM_CLIENT_STORAGE.guardarColaPendiente(restantes);
  }
  const metPend = window.CGM_CLIENT_STORAGE.obtenerMetricasPendientes();
  if (metPend && metPend.clientId === estadoCliente.clientId) {
    try {
      await setDoc(doc(db, 'client_metrics', estadoCliente.clientId), metPend);
      window.CGM_CLIENT_STORAGE.guardarMetricasPendientes(null);
    } catch (e) {}
  }
}

async function guardarMetricasCliente(pesosCorporales, notasEjercicios) {
  const clientId = estadoCliente.clientId;
  if (!clientId || !auth.currentUser) return false;
  const payload = sanitizarMetricasParaFirestore(clientId, pesosCorporales, notasEjercicios);
  try {
    await setDoc(doc(db, 'client_metrics', clientId), payload);
    if (window.CGM_CLIENT_STORAGE) window.CGM_CLIENT_STORAGE.guardarMetricasPendientes(null);
    return true;
  } catch (err) {
    if (window.CGM_CLIENT_STORAGE) window.CGM_CLIENT_STORAGE.guardarMetricasPendientes(payload);
    return false;
  }
}

async function marcarDietaLeida() {
  const clientId = estadoCliente.clientId;
  if (!clientId || !auth.currentUser || !estadoCliente.dietaActual) return false;
  if (estadoCliente.dietaActual.leidoPorUsuario === true) return true;
  estadoCliente.dietaActual = Object.assign({}, estadoCliente.dietaActual, { leidoPorUsuario: true });
  if (window.CGM_DIETAS) window.CGM_DIETAS.guardarCacheDieta(clientId, estadoCliente.dietaActual);
  try {
    await updateDoc(doc(db, 'dietas', clientId), { leidoPorUsuario: true });
    return true;
  } catch (e) {
    return false;
  }
}

window.CGM_FIREBASE_CLIENT = {
  obtenerEstado: () => Object.assign({}, estadoCliente),
  alCambiarEstado: (fn) => { callbackCambioEstado = fn; },
  alCambiarRutina: (fn) => { callbackCambioRutina = fn; },
  alCambiarDieta: (fn) => { callbackCambioDieta = fn; },
  loginConUsuario,
  cerrarSesion,
  cambiarMiContrasena,
  guardarWorkoutLog,
  actualizarEsfuerzoLog,
  eliminarWorkoutLog,
  guardarMetricasCliente,
  marcarDietaLeida,
  reintentarPendientes
};

window.dispatchEvent(new CustomEvent('cgm-client-ready'));
