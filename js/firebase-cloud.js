// =============================================================================
// CGM PERFORMANCE · CAPA CLOUD FIREBASE (Auth + Cloud Firestore)
// Proyecto: cgmapp-1900b
// Conecta entrenador (Email/Password) y clientes (Auth Anónima + enlace #id=...&k=...)
// Totalmente tolerante a modo sin conexión (no bloquea el arranque offline)
// =============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut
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
  orderBy,
  limit
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyB1UPJXmIEU38sQHp-QEhNziO2mWWOHixY',
  authDomain: 'cgmapp-1900b.firebaseapp.com',
  projectId: 'cgmapp-1900b',
  storageBucket: 'cgmapp-1900b.firebasestorage.app',
  messagingSenderId: '1056331748579',
  appId: '1:1056331748579:web:f8e05d95663965821d61d6',
  measurementId: 'G-VD6BMYRKDB'
};

const CLAVE_VINCULO_CLIENTE = 'cgm_perf_cloud_client_v1';
const CLAVE_PENDIENTES_SYNC = 'cgm_perf_cloud_pending_v1';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let estadoNube = {
  inicializado: true,
  usuarioAuth: null,
  esAdminVerificado: false,
  uidAdminPendiente: null,
  errorReglasOConfig: null,
  clientes: []
};

let unsubClienteActivo = null;
let authResueltoPromise = null;
let resolveAuthInicial = null;
authResueltoPromise = new Promise((resolve) => {
  resolveAuthInicial = resolve;
});

function emitirCambioEstado() {
  window.dispatchEvent(new CustomEvent('cgm-cloud-state', { detail: Object.assign({}, estadoNube) }));
}

function generarTokenAleatorio(longitud) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const arr = new Uint8Array(longitud);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < arr.length; i++) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

function leerVinculoCliente() {
  try {
    const raw = localStorage.getItem(CLAVE_VINCULO_CLIENTE);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function guardarVinculoCliente(vinculo) {
  try {
    if (vinculo) localStorage.setItem(CLAVE_VINCULO_CLIENTE, JSON.stringify(vinculo));
    else localStorage.removeItem(CLAVE_VINCULO_CLIENTE);
  } catch (e) {}
}

function leerPendientesSync() {
  try {
    const raw = localStorage.getItem(CLAVE_PENDIENTES_SYNC);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function guardarPendientesSync(lista) {
  try {
    localStorage.setItem(CLAVE_PENDIENTES_SYNC, JSON.stringify(lista || []));
  } catch (e) {}
}

// Sanitizar estructura de rutina para cumplir el validador estricto de firestore.rules
function sanitizarRutinaParaFirestore(rutina) {
  const r = rutina || {};
  const out = {
    titulo: String(r.titulo || 'Plan Personalizado').slice(0, 120),
    dias: Array.isArray(r.dias) ? r.dias.slice(0, 14).map((d, idx) => ({
      id: String(d.id || ('D' + (idx + 1))).slice(0, 40),
      numero: Number(d.numero || (idx + 1)),
      titulo: String(d.titulo || ('DÍA ' + (idx + 1))).slice(0, 80),
      nombre: String(d.nombre || ('Día ' + (idx + 1))).slice(0, 100),
      ejercicios: Array.isArray(d.ejercicios) ? d.ejercicios.slice(0, 40).map((ex, eIdx) => ({
        id: String(ex.id || ex.dbId || ('ex_' + idx + '_' + eIdx)).slice(0, 80),
        dbId: ex.dbId ? String(ex.dbId).slice(0, 80) : null,
        nombre: String(ex.nombre || 'Ejercicio').slice(0, 120),
        indicaciones: String(ex.indicaciones || '').slice(0, 400),
        descansoSegs: Math.max(15, Math.min(600, parseInt(ex.descansoSegs, 10) || 90)),
        series: Array.isArray(ex.series) ? ex.series.slice(0, 20).map((s) => ({
          tipo: String(s.tipo || 'normal').slice(0, 32),
          insignia: String(s.insignia || 'SERIE').slice(0, 32),
          repeticionesObjetivo: s.repeticionesObjetivo !== undefined && s.repeticionesObjetivo !== null ? s.repeticionesObjetivo : 10
        })) : [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }]
      })) : []
    })) : []
  };
  if (r.id) out.id = String(r.id).slice(0, 80);
  if (r.descripcion) out.descripcion = String(r.descripcion).slice(0, 1000);
  if (r.wa) out.wa = String(r.wa).replace(/[^0-9]/g, '').slice(0, 20);
  return out;
}

function sanitizarSesionParaFirestore(sesion) {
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
    id: String(s.id || ('ses_' + Date.now())).slice(0, 80),
    fecha: String(s.fecha || new Date().toISOString()).slice(0, 64),
    diaTitulo: String(s.diaTitulo || 'Entrenamiento').slice(0, 120),
    rutinaId: s.rutinaId ? String(s.rutinaId).slice(0, 80) : null,
    rutinaTitulo: s.rutinaTitulo ? String(s.rutinaTitulo).slice(0, 120) : null,
    volumenKg: Math.max(0, Math.min(1000000, Number(s.volumenKg) || 0)),
    seriesCompletadas: Math.max(0, Math.min(1000, Math.round(Number(s.seriesCompletadas) || 0))),
    duracionMinutos: Math.max(0, Math.min(1440, Number(s.duracionMinutos) || 0)),
    esfuerzo: s.esfuerzo ? String(s.esfuerzo).slice(0, 64) : null,
    prs: prsLimpios,
    ejercicios: ejerciciosLimpios,
    fechaCreacion: String(s.fecha || new Date().toISOString()).slice(0, 64),
    fechaActualizacion: new Date().toISOString()
  };
}

const UID_ENTRENADOR_PRINCIPAL = 'W3XiZZZsR1gA0cXxwaXOfuFrFox2';

async function verificarRolAdmin(user) {
  if (!user || user.isAnonymous) {
    estadoNube.esAdminVerificado = false;
    estadoNube.uidAdminPendiente = null;
    return false;
  }
  if (user.uid === UID_ENTRENADOR_PRINCIPAL) {
    estadoNube.esAdminVerificado = true;
    estadoNube.uidAdminPendiente = null;
    estadoNube.errorReglasOConfig = null;
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists() && snap.data().activo !== false) {
      estadoNube.esAdminVerificado = true;
      estadoNube.uidAdminPendiente = null;
      estadoNube.errorReglasOConfig = null;
      return true;
    }
    estadoNube.esAdminVerificado = false;
    estadoNube.uidAdminPendiente = user.uid;
    return false;
  } catch (err) {
    estadoNube.esAdminVerificado = false;
    estadoNube.uidAdminPendiente = user.uid;
    estadoNube.errorReglasOConfig = err.code || err.message;
    return false;
  }
}

onAuthStateChanged(auth, async (user) => {
  estadoNube.usuarioAuth = user ? { uid: user.uid, email: user.email || null, isAnonymous: user.isAnonymous } : null;
  await verificarRolAdmin(user);
  if (resolveAuthInicial) {
    resolveAuthInicial();
    resolveAuthInicial = null;
  }
  emitirCambioEstado();
});

async function asegurarSesionAnonimaCliente() {
  await authResueltoPromise;
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err) {
    if (err && (err.code === 'auth/operation-not-allowed' || err.code === 'auth/admin-restricted-operation')) {
      throw new Error('Falta activar el acceso Anónimo en Firebase Console (Authentication -> Sign-in method -> Anónimo).');
    }
    throw err;
  }
}

async function loginEntrenador(email, password, crearCuentaNueva = false) {
  const mail = String(email || '').trim();
  const pass = String(password || '');
  if (!mail || !pass) throw new Error('Escribe tu correo y contraseña de entrenador.');
  let cred;
  if (crearCuentaNueva) {
    cred = await createUserWithEmailAndPassword(auth, mail, pass);
  } else {
    cred = await signInWithEmailAndPassword(auth, mail, pass);
  }
  const autorizado = await verificarRolAdmin(cred.user);
  emitirCambioEstado();
  return { user: cred.user, autorizado };
}

async function logoutEntrenador() {
  await signOut(auth);
  estadoNube.esAdminVerificado = false;
  estadoNube.uidAdminPendiente = null;
  estadoNube.clientes = [];
  emitirCambioEstado();
}

async function revalidarAdmin() {
  if (!auth.currentUser) return false;
  const ok = await verificarRolAdmin(auth.currentUser);
  emitirCambioEstado();
  return ok;
}

// =============================================================================
// FUNCIONES DE ENTRENADOR (CRUD CLIENTES + SEGUIMIENTO EN VIVO)
// =============================================================================
async function listarClientesNube() {
  if (!estadoNube.esAdminVerificado) return [];
  const q = query(collection(db, 'clientes'), orderBy('fechaActualizacion', 'desc'));
  const snap = await getDocs(q);
  const lista = [];
  snap.forEach((d) => lista.push(Object.assign({ id: d.id }, d.data())));
  estadoNube.clientes = lista;
  return lista;
}

async function guardarClienteYRutinaEnNube({ clienteIdExistente, nombre, nota, rutina }) {
  if (!estadoNube.esAdminVerificado) {
    throw new Error('Inicia sesión como entrenador autorizado en Firebase.');
  }
  const ahora = new Date().toISOString();
  const nomLimpio = String(nombre || 'Cliente CGM').trim().slice(0, 80) || 'Cliente CGM';
  const notaLimpia = String(nota || '').trim().slice(0, 300);
  const rutinaLimpia = sanitizarRutinaParaFirestore(rutina);

  if (clienteIdExistente) {
    const ref = doc(db, 'clientes', clienteIdExistente);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('El cliente ya no existe en Firestore.');
    const actual = snap.data();
    await updateDoc(ref, {
      nombre: nomLimpio,
      nota: notaLimpia,
      rutina: rutinaLimpia,
      fechaActualizacion: ahora
    });
    return {
      clienteId: clienteIdExistente,
      accessKey: actual.accessKey,
      url: construirUrlEnlaceCliente(clienteIdExistente, actual.accessKey)
    };
  }

  const nuevoId = 'cgm_' + generarTokenAleatorio(20);
  const accessKey = generarTokenAleatorio(24);
  const payload = {
    nombre: nomLimpio,
    nota: notaLimpia,
    accessKey: accessKey,
    ownerUid: null,
    rutina: rutinaLimpia,
    totalEntrenos: 0,
    ultimaActividad: null,
    ultimoEsfuerzo: null,
    resumenUltimaSesion: null,
    fechaCreacion: ahora,
    fechaActualizacion: ahora
  };
  await setDoc(doc(db, 'clientes', nuevoId), payload);
  return {
    clienteId: nuevoId,
    accessKey: accessKey,
    url: construirUrlEnlaceCliente(nuevoId, accessKey)
  };
}

async function actualizarRutinaClienteExistente(clienteId, rutina) {
  if (!estadoNube.esAdminVerificado || !clienteId) return false;
  await updateDoc(doc(db, 'clientes', clienteId), {
    rutina: sanitizarRutinaParaFirestore(rutina),
    fechaActualizacion: new Date().toISOString()
  });
  return true;
}

async function desvincularDispositivoCliente(clienteId) {
  if (!estadoNube.esAdminVerificado) return null;
  const nuevaClave = generarTokenAleatorio(24);
  await updateDoc(doc(db, 'clientes', clienteId), {
    ownerUid: null,
    accessKey: nuevaClave,
    fechaActualizacion: new Date().toISOString()
  });
  return construirUrlEnlaceCliente(clienteId, nuevaClave);
}

async function eliminarClienteNube(clienteId) {
  if (!estadoNube.esAdminVerificado) return false;
  await deleteDoc(doc(db, 'clientes', clienteId));
  return true;
}

async function obtenerSesionesClienteNube(clienteId) {
  if (!estadoNube.esAdminVerificado) return [];
  const q = query(collection(db, 'clientes', clienteId, 'sesiones'), orderBy('fecha', 'desc'), limit(25));
  const snap = await getDocs(q);
  const res = [];
  snap.forEach((d) => res.push(d.data()));
  return res;
}

function construirUrlEnlaceCliente(clienteId, accessKey) {
  const base = window.location.href.split('#')[0].split('?')[0];
  return base + '#id=' + encodeURIComponent(clienteId) + '&k=' + encodeURIComponent(accessKey);
}

// =============================================================================
// FUNCIONES DE CLIENTE (RECLAMACIÓN ENLACE #id=...&k=..., ACTUALIZACIÓN Y SYNC)
// =============================================================================
async function procesarEnlaceNubeEnHash() {
  const hash = window.location.hash || '';
  if (hash.indexOf('#id=') !== 0) return null;

  const params = new URLSearchParams(hash.slice(1));
  const clienteId = (params.get('id') || '').trim();
  const accessKey = (params.get('k') || '').trim();
  if (!clienteId || !accessKey) return null;

  // Si el usuario estaba logueado como admin en este navegador y abre enlace de cliente, salir de admin
  if (auth.currentUser && !auth.currentUser.isAnonymous) {
    await signOut(auth);
  }
  const user = await asegurarSesionAnonimaCliente();
  const ref = doc(db, 'clientes', clienteId);

  let snap = null;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    // Esperado cuando ownerUid == null (reglas prohíben leer antes de reclamar)
    if (err.code === 'permission-denied') {
      await updateDoc(ref, {
        ownerUid: user.uid,
        accessKey: accessKey,
        fechaActualizacion: new Date().toISOString()
      });
      snap = await getDoc(ref);
    } else {
      throw err;
    }
  }

  if (!snap || !snap.exists()) {
    throw new Error('Este enlace no existe o ha sido eliminado por tu entrenador.');
  }

  const data = snap.data();
  guardarVinculoCliente({ clienteId, accessKey });

  try {
    history.replaceState(null, '', window.location.href.split('#')[0]);
  } catch (e) {
    window.location.hash = '';
  }

  return {
    clienteId,
    nombre: data.nombre,
    nota: data.nota || '',
    rutina: data.rutina
  };
}

function iniciarEscuchaClienteNube(alActualizarRutina) {
  const vinculo = leerVinculoCliente();
  if (!vinculo || !vinculo.clienteId) return;

  if (unsubClienteActivo) {
    unsubClienteActivo();
    unsubClienteActivo = null;
  }

  asegurarSesionAnonimaCliente().then(() => {
    const ref = doc(db, 'clientes', vinculo.clienteId);
    unsubClienteActivo = onSnapshot(ref, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data && data.rutina && typeof alActualizarRutina === 'function') {
        alActualizarRutina({
          clienteId: vinculo.clienteId,
          nombre: data.nombre,
          nota: data.nota || '',
          rutina: data.rutina,
          fechaActualizacion: data.fechaActualizacion
        });
      }
    }, () => {});
  }).catch(() => {});
}

async function subirSesionClienteANube(sesion, totalEntrenos) {
  const vinculo = leerVinculoCliente();
  if (!vinculo || !vinculo.clienteId) return false;

  const sesionLimpia = sanitizarSesionParaFirestore(sesion);
  const resumen = {
    id: sesionLimpia.id,
    fecha: sesionLimpia.fecha,
    diaTitulo: sesionLimpia.diaTitulo,
    rutinaTitulo: sesionLimpia.rutinaTitulo,
    volumenKg: sesionLimpia.volumenKg,
    seriesCompletadas: sesionLimpia.seriesCompletadas,
    duracionMinutos: sesionLimpia.duracionMinutos,
    esfuerzo: sesionLimpia.esfuerzo,
    prs: sesionLimpia.prs.slice(0, 30),
    ejerciciosCompletados: sesionLimpia.ejercicios.filter((ex) => (ex.series || []).some((s) => s.completada)).length
  };

  try {
    await asegurarSesionAnonimaCliente();
    await setDoc(doc(db, 'clientes', vinculo.clienteId, 'sesiones', sesionLimpia.id), sesionLimpia);
    await updateDoc(doc(db, 'clientes', vinculo.clienteId), {
      totalEntrenos: Math.max(0, Math.min(100000, Math.round(Number(totalEntrenos) || 0))),
      ultimaActividad: sesionLimpia.fecha,
      ultimoEsfuerzo: sesionLimpia.esfuerzo,
      resumenUltimaSesion: resumen,
      fechaActualizacion: new Date().toISOString()
    });
    return true;
  } catch (err) {
    // Guardar en cola offline para reintentar al recuperar conexión
    const cola = leerPendientesSync().filter((x) => x.sesion && x.sesion.id !== sesionLimpia.id);
    cola.push({ sesion: sesionLimpia, totalEntrenos });
    guardarPendientesSync(cola);
    return false;
  }
}

async function actualizarEsfuerzoSesionNube(sesionId, esfuerzo) {
  const vinculo = leerVinculoCliente();
  if (!vinculo || !vinculo.clienteId || !sesionId) return false;
  const esfLimpio = esfuerzo ? String(esfuerzo).slice(0, 64) : null;
  try {
    await asegurarSesionAnonimaCliente();
    const ahora = new Date().toISOString();
    await updateDoc(doc(db, 'clientes', vinculo.clienteId, 'sesiones', sesionId), {
      esfuerzo: esfLimpio,
      fechaActualizacion: ahora
    });
    await updateDoc(doc(db, 'clientes', vinculo.clienteId), {
      ultimoEsfuerzo: esfLimpio,
      fechaActualizacion: ahora
    });
    return true;
  } catch (e) {
    return false;
  }
}

async function reintentarPendientesNube() {
  const cola = leerPendientesSync();
  if (!cola || cola.length === 0) return;
  const restantes = [];
  for (const item of cola) {
    const ok = await subirSesionClienteANube(item.sesion, item.totalEntrenos);
    if (!ok) restantes.push(item);
  }
  guardarPendientesSync(restantes);
}

window.ENTRENO_CLOUD = {
  obtenerEstado: () => Object.assign({}, estadoNube),
  obtenerVinculoCliente: leerVinculoCliente,
  loginEntrenador,
  logoutEntrenador,
  revalidarAdmin,
  listarClientesNube,
  guardarClienteYRutinaEnNube,
  actualizarRutinaClienteExistente,
  desvincularDispositivoCliente,
  eliminarClienteNube,
  obtenerSesionesClienteNube,
  construirUrlEnlaceCliente,
  procesarEnlaceNubeEnHash,
  iniciarEscuchaClienteNube,
  subirSesionClienteANube,
  actualizarEsfuerzoSesionNube,
  reintentarPendientesNube
};

window.dispatchEvent(new CustomEvent('cgm-cloud-ready'));
