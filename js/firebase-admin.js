// =============================================================================
// CGM PERFORMANCE · CAPA FIREBASE EXCLUSIVA DE ADMINISTRACIÓN (RBAC)
// Gestiona la sesión del entrenador, creación de cuentas de cliente mediante
// instancia secundaria (SIN cerrar la sesión del admin), restablecimiento de
// contraseñas, alta/baja, biblioteca de rutinas normalizada y asignaciones.
// =============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  setPersistence,
  inMemoryPersistence,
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
  writeBatch,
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

// Instancia principal AISLADA para la sesión del Entrenador (app con nombre propio
// para no colisionar nunca en IndexedDB/Auth con la sesión de Cliente en el mismo origen)
const app = initializeApp(firebaseConfig, 'cgm-admin-panel');
const auth = getAuth(app);
const db = getFirestore(app);

// Instancia secundaria aislada en memoria para crear/restablecer cuentas de clientes
// sin alterar nunca la sesión activa del administrador.
const secondaryApp = initializeApp(firebaseConfig, 'admin-client-provisioner');
const secondaryAuth = getAuth(secondaryApp);
setPersistence(secondaryAuth, inMemoryPersistence).catch(() => {});

let estadoAdmin = {
  cargando: true,
  autenticado: false,
  esAdminVerificado: false,
  uid: null,
  email: null,
  errorMensaje: null
};

let callbackEstado = null;
let unsubLogsTiempoReal = null;

function detenerSuscripcionLogsAdmin() {
  if (typeof unsubLogsTiempoReal === 'function') {
    try { unsubLogsTiempoReal(); } catch (e) {}
    unsubLogsTiempoReal = null;
  }
}

function emitirEstado() {
  if (typeof callbackEstado === 'function') {
    callbackEstado(Object.assign({}, estadoAdmin));
  }
  window.dispatchEvent(new CustomEvent('cgm-admin-auth', { detail: Object.assign({}, estadoAdmin) }));
}

async function verificarEsAdmin(user) {
  if (!user) return false;
  if (esUidAdminAutorizado(user.uid)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data().activo !== false;
  } catch (e) {
    return false;
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    detenerSuscripcionLogsAdmin();
    estadoAdmin = {
      cargando: false,
      autenticado: false,
      esAdminVerificado: false,
      uid: null,
      email: null,
      errorMensaje: null
    };
    emitirEstado();
    return;
  }

  const ok = await verificarEsAdmin(user);
  if (!ok) {
    await signOut(auth);
    estadoAdmin = {
      cargando: false,
      autenticado: false,
      esAdminVerificado: false,
      uid: null,
      email: null,
      errorMensaje: 'Esta cuenta no tiene permisos de entrenador/administrador.'
    };
    emitirEstado();
    return;
  }

  estadoAdmin = {
    cargando: false,
    autenticado: true,
    esAdminVerificado: true,
    uid: user.uid,
    email: user.email || '',
    errorMensaje: null
  };
  emitirEstado();
});

async function loginEntrenador(identificador, password) {
  const idTrim = String(identificador || '').trim();
  if (!idTrim || !password) {
    throw new Error('Introduce tu correo o usuario de entrenador y tu contraseña.');
  }
  const emailLogin = idTrim.indexOf('@') !== -1 ? idTrim.toLowerCase() : construirEmailInterno(idTrim);
  try {
    const cred = await signInWithEmailAndPassword(auth, emailLogin, password);
    const ok = await verificarEsAdmin(cred.user);
    if (!ok) {
      await signOut(auth);
      throw new Error('Acceso denegado: esta cuenta no es de administrador.');
    }
    estadoAdmin = {
      cargando: false,
      autenticado: true,
      esAdminVerificado: true,
      uid: cred.user.uid,
      email: cred.user.email || emailLogin,
      errorMensaje: null
    };
    emitirEstado();
    return Object.assign({}, estadoAdmin);
  } catch (err) {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
      throw new Error('Credenciales incorrectas.');
    }
    throw err;
  }
}

async function cerrarSesion() {
  detenerSuscripcionLogsAdmin();
  await signOut(auth);
}

async function cambiarMiPasswordAdmin(passwordActual, nuevaPassword) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Debes iniciar sesión como entrenador para cambiar tu contraseña.');
  }
  if (!passwordActual) {
    throw new Error('Introduce tu contraseña actual.');
  }
  if (!nuevaPassword || String(nuevaPassword).length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  try {
    const cred = EmailAuthProvider.credential(user.email, passwordActual);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, nuevaPassword);
  } catch (err) {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
      throw new Error('La contraseña actual no es correcta.');
    }
    if (err.code === 'auth/weak-password') {
      throw new Error('La nueva contraseña es demasiado débil (mínimo 6 caracteres).');
    }
    if (err.code === 'auth/requires-recent-login') {
      throw new Error('Por seguridad, cierra sesión y vuelve a entrar antes de cambiar tu contraseña.');
    }
    throw err;
  }
}

// =============================================================================
// SANITIZADORES (cumplen estrictamente los validadores de firestore.rules)
// =============================================================================
function sanitizarRutina(rutina) {
  const r = rutina || {};
  const id = String(r.id || ('rut_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5))).slice(0, 80);
  const ahora = new Date().toISOString();
  return {
    id: id,
    titulo: String(r.titulo || 'Plan Personalizado').trim().slice(0, 120) || 'Plan Personalizado',
    descripcion: String(r.descripcion || '').trim().slice(0, 1000),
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
        series: Array.isArray(ex.series) && ex.series.length > 0 ? ex.series.slice(0, 20).map((s) => ({
          tipo: String(s.tipo || 'normal').slice(0, 32),
          insignia: String(s.insignia || 'SERIE').slice(0, 32),
          repeticionesObjetivo: s.repeticionesObjetivo !== undefined && s.repeticionesObjetivo !== null ? s.repeticionesObjetivo : 10
        })) : [{ tipo: 'normal', insignia: 'SERIE', repeticionesObjetivo: 10 }]
      })) : []
    })) : [],
    createdAt: r.createdAt || ahora,
    updatedAt: ahora
  };
}

// =============================================================================
// GESTIÓN DE CLIENTES (PROFILES + USER_LOOKUP + AUTH_LINKS)
// =============================================================================
async function listarClientes() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'profiles'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  lista.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return lista;
}

async function crearCliente({ username, displayName, password, notes, routineObj, trainerWhatsapp, clientPhone }) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const userNorm = normalizarNombreUsuario(username);
  if (!userNorm || userNorm.length < 3 || userNorm.length > 32) {
    throw new Error('El nombre de usuario debe tener entre 3 y 32 caracteres (letras, números, . _ -).');
  }
  if (!password || password.length < 6) {
    throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
  }

  const existente = await getDoc(doc(db, 'profiles', userNorm));
  if (existente.exists()) {
    throw new Error('Ya existe un cliente con el usuario "' + userNorm + '". Elige otro.');
  }

  const authEmail = construirEmailInterno(userNorm);
  let nuevoUid = null;
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, password);
    nuevoUid = cred.user.uid;
  } catch (errAuth) {
    if (errAuth.code === 'auth/email-already-in-use') {
      // Si el usuario existió anteriormente en Auth, generar un correo interno único manteniendo su username limpio
      const emailUnico = construirEmailInterno(userNorm, Date.now().toString(36));
      const cred2 = await createUserWithEmailAndPassword(secondaryAuth, emailUnico, password);
      nuevoUid = cred2.user.uid;
      return await finalizarAltaClienteFirestore({
        userNorm,
        authEmail: emailUnico,
        nuevoUid,
        displayName,
        notes,
        routineObj,
        trainerWhatsapp,
        clientPhone
      });
    }
    throw errAuth;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }

  return await finalizarAltaClienteFirestore({
    userNorm,
    authEmail,
    nuevoUid,
    displayName,
    notes,
    routineObj,
    trainerWhatsapp,
    clientPhone
  });
}

async function finalizarAltaClienteFirestore({ userNorm, authEmail, nuevoUid, displayName, notes, routineObj, trainerWhatsapp, clientPhone }) {
  const ahora = new Date().toISOString();
  const perfil = {
    id: userNorm,
    username: userNorm,
    displayName: String(displayName || userNorm).trim().slice(0, 80) || userNorm,
    role: 'client',
    active: true,
    authUid: nuevoUid,
    authEmail: authEmail,
    notes: String(notes || '').trim().slice(0, 400),
    privateNote: '',
    trainerWhatsapp: String(trainerWhatsapp || '').replace(/[^0-9]/g, '').slice(0, 20),
    clientPhone: String(clientPhone || '').replace(/[^0-9]/g, '').slice(0, 24),
    awardedTrophies: [],
    createdAt: ahora,
    updatedAt: ahora
  };

  await setDoc(doc(db, 'profiles', userNorm), perfil);
  await setDoc(doc(db, 'user_lookup', userNorm), {
    authEmail: authEmail,
    clientId: userNorm,
    active: true,
    updatedAt: ahora
  });
  await setDoc(doc(db, 'auth_links', nuevoUid), {
    clientId: userNorm,
    active: true,
    updatedAt: ahora
  });

  if (routineObj) {
    await asignarRutinaACliente(userNorm, routineObj, {
      notes: perfil.notes,
      trainerWhatsapp: perfil.trainerWhatsapp
    });
  }
  return perfil;
}

async function actualizarDatosCliente(clientId, cambios) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const ref = doc(db, 'profiles', clientId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Cliente no encontrado.');
  const actual = snap.data();
  const ahora = new Date().toISOString();

  const payload = {
    displayName: cambios.displayName !== undefined ? String(cambios.displayName).trim().slice(0, 80) || actual.displayName : actual.displayName,
    notes: cambios.notes !== undefined ? String(cambios.notes).trim().slice(0, 400) : (actual.notes || ''),
    privateNote: cambios.privateNote !== undefined ? String(cambios.privateNote).trim().slice(0, 600) : (actual.privateNote || ''),
    trainerWhatsapp: cambios.trainerWhatsapp !== undefined ? String(cambios.trainerWhatsapp).replace(/[^0-9]/g, '').slice(0, 20) : (actual.trainerWhatsapp || ''),
    clientPhone: cambios.clientPhone !== undefined ? String(cambios.clientPhone).replace(/[^0-9]/g, '').slice(0, 24) : (actual.clientPhone || ''),
    updatedAt: ahora
  };
  await updateDoc(ref, payload);
  return Object.assign({}, actual, payload);
}

async function otorgarTrofeoCliente(clientId, premio) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const ref = doc(db, 'profiles', clientId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Cliente no encontrado.');
  const actual = snap.data();
  const listaPrev = Array.isArray(actual.awardedTrophies) ? actual.awardedTrophies.slice(0, 19) : [];
  const tiersValidos = ['bronce', 'plata', 'oro', 'diamante', 'leyenda'];
  const tier = tiersValidos.indexOf(premio && premio.tier) !== -1 ? premio.tier : 'oro';
  const iconosValidos = ['spartano', 'conquistador', 'marinero', 'coloso', 'acero', 'guerra', 'gladiador', 'forja_bronce'];
  const icon = iconosValidos.indexOf(premio && premio.icon) !== -1 ? premio.icon : '';
  const nuevoTrofeo = {
    id: 'trf_' + Date.now().toString(36),
    title: String((premio && premio.title) || 'Reconocimiento CGM').trim().slice(0, 60),
    tier: tier,
    reason: String((premio && premio.reason) || 'Constancia y compromiso').trim().slice(0, 120),
    awardedAt: new Date().toISOString().slice(0, 10)
  };
  if (icon) nuevoTrofeo.icon = icon;
  const listaFinal = [nuevoTrofeo].concat(listaPrev).slice(0, 20);
  await updateDoc(ref, { awardedTrophies: listaFinal, updatedAt: new Date().toISOString() });
  return listaFinal;
}

async function revocarTrofeoCliente(clientId, trophyId) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const ref = doc(db, 'profiles', clientId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Cliente no encontrado.');
  const actual = snap.data();
  const listaFinal = (Array.isArray(actual.awardedTrophies) ? actual.awardedTrophies : []).filter((t) => t && t.id !== trophyId);
  await updateDoc(ref, { awardedTrophies: listaFinal, updatedAt: new Date().toISOString() });
  return listaFinal;
}

async function cambiarEstadoActivoCliente(clientId, active) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const ref = doc(db, 'profiles', clientId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Cliente no encontrado.');
  const actual = snap.data();
  const ahora = new Date().toISOString();

  await updateDoc(ref, { active: Boolean(active), updatedAt: ahora });
  await updateDoc(doc(db, 'user_lookup', clientId), { active: Boolean(active), updatedAt: ahora });
  if (actual.authUid) {
    await setDoc(doc(db, 'auth_links', actual.authUid), {
      clientId: clientId,
      active: Boolean(active),
      updatedAt: ahora
    });
  }
  return true;
}

async function restablecerContrasenaCliente(clientId, nuevaPassword) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  if (!nuevaPassword || nuevaPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  const ref = doc(db, 'profiles', clientId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Cliente no encontrado.');
  const actual = snap.data();

  const nuevoEmailInterno = construirEmailInterno(clientId, Date.now().toString(36));
  let nuevoUid = null;
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, nuevoEmailInterno, nuevaPassword);
    nuevoUid = cred.user.uid;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }

  const ahora = new Date().toISOString();
  if (actual.authUid) {
    await setDoc(doc(db, 'auth_links', actual.authUid), {
      clientId: clientId,
      active: false,
      updatedAt: ahora
    });
  }
  await setDoc(doc(db, 'auth_links', nuevoUid), {
    clientId: clientId,
    active: actual.active !== false,
    updatedAt: ahora
  });
  await updateDoc(doc(db, 'user_lookup', clientId), {
    authEmail: nuevoEmailInterno,
    active: actual.active !== false,
    updatedAt: ahora
  });
  await updateDoc(ref, {
    authUid: nuevoUid,
    authEmail: nuevoEmailInterno,
    updatedAt: ahora
  });
  return true;
}

async function eliminarClienteCompleto(clientId) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const profSnap = await getDoc(doc(db, 'profiles', clientId));
  const actual = profSnap.exists() ? profSnap.data() : null;

  // Archivar/eliminar asignaciones y desactivar auth_link + lookup
  const qAsig = query(collection(db, 'client_routines'), where('clientId', '==', clientId));
  const snapAsig = await getDocs(qAsig);
  for (const d of snapAsig.docs) {
    await deleteDoc(doc(db, 'client_routines', d.id));
  }
  if (actual && actual.authUid) {
    await deleteDoc(doc(db, 'auth_links', actual.authUid)).catch(() => {});
  }
  await deleteDoc(doc(db, 'user_lookup', clientId)).catch(() => {});
  await deleteDoc(doc(db, 'profiles', clientId));
  return true;
}

// =============================================================================
// GESTIÓN DE RUTINAS MAESTRAS Y ASIGNACIONES (routines + client_routines)
// =============================================================================
async function listarRutinasMaestras() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'routines'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  lista.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return lista;
}

async function guardarRutinaMaestra(rutina) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const limpia = sanitizarRutina(rutina);
  await setDoc(doc(db, 'routines', limpia.id), limpia);
  return limpia;
}

async function eliminarRutinaMaestra(routineId) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  await deleteDoc(doc(db, 'routines', routineId));
  return true;
}

async function eliminarLogEntreno(logId) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  if (!logId) throw new Error('ID de sesión inválido.');
  await deleteDoc(doc(db, 'workout_logs', logId));
  return true;
}

async function listarAsignacionesClientes() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'client_routines'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  return lista;
}

async function asignarRutinaACliente(clientId, rutinaBase, opciones = {}) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const limpia = sanitizarRutina(rutinaBase);
  const ahora = new Date().toISOString();

  // Marcar asignaciones previas de ese cliente como archivadas
  const qPrev = query(collection(db, 'client_routines'), where('clientId', '==', clientId));
  const snapPrev = await getDocs(qPrev);
  for (const d of snapPrev.docs) {
    if (d.data().status === 'active') {
      await updateDoc(doc(db, 'client_routines', d.id), { status: 'archived', updatedAt: ahora });
    }
  }

  // Usar ID estable para actualización limpia o nuevo documento por asignación activa
  const assignId = 'asig_' + clientId + '_' + Date.now().toString(36);
  const asig = {
    id: assignId,
    clientId: clientId,
    routineId: limpia.id,
    titulo: limpia.titulo,
    descripcion: limpia.descripcion || '',
    dias: limpia.dias,
    status: 'active',
    notes: String(opciones.notes || '').trim().slice(0, 500),
    trainerWhatsapp: String(opciones.trainerWhatsapp || '').replace(/[^0-9]/g, '').slice(0, 20),
    assignedAt: ahora,
    updatedAt: ahora
  };
  await setDoc(doc(db, 'client_routines', assignId), asig);
  return asig;
}

async function actualizarRutinaAsignadaDirecta(assignmentId, rutinaEditada) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const limpia = sanitizarRutina(rutinaEditada);
  await updateDoc(doc(db, 'client_routines', assignmentId), {
    titulo: limpia.titulo,
    descripcion: limpia.descripcion || '',
    dias: limpia.dias,
    updatedAt: new Date().toISOString()
  });
  return true;
}

// =============================================================================
// HISTORIAL DE SESIONES (workout_logs) Y CATÁLOGO DE EJERCICIOS (exercises)
// =============================================================================
async function listarLogsCliente(clientId) {
  if (!estadoAdmin.esAdminVerificado) return [];
  const qLogs = query(collection(db, 'workout_logs'), where('clientId', '==', clientId));
  const snap = await getDocs(qLogs);
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  lista.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return lista.slice(0, 30);
}

async function listarTodosLosLogsRecientes() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'workout_logs'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  lista.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return lista.slice(0, 100);
}

async function obtenerMetricasCliente(clientId) {
  if (!estadoAdmin.esAdminVerificado || !clientId) return { pesosCorporales: [], notasEjercicios: {} };
  try {
    const snap = await getDoc(doc(db, 'client_metrics', clientId));
    return snap.exists() ? snap.data() : { pesosCorporales: [], notasEjercicios: {} };
  } catch (e) {
    return { pesosCorporales: [], notasEjercicios: {} };
  }
}

async function listarTodasLasMetricasClientes() {
  if (!estadoAdmin.esAdminVerificado) return {};
  try {
    const snap = await getDocs(collection(db, 'client_metrics'));
    const mapa = {};
    snap.forEach((d) => { mapa[d.id] = d.data(); });
    return mapa;
  } catch (e) {
    return {};
  }
}

// =============================================================================
// GESTIÓN DE DIETAS Y PLANES NUTRICIONALES (dietas/{clientId} + /historial)
// =============================================================================
function prepararDietaLimpia(clientId, dietaRaw) {
  if (window.CGM_DIETAS && window.CGM_DIETAS.normalizarDieta) {
    return window.CGM_DIETAS.normalizarDieta(dietaRaw, clientId);
  }
  const now = new Date().toISOString();
  return Object.assign({}, dietaRaw || {}, {
    clientId: String(clientId),
    titulo: String((dietaRaw && dietaRaw.titulo) || 'Plan Nutricional CGM').slice(0, 120),
    createdAt: (dietaRaw && dietaRaw.createdAt) || now,
    updatedAt: now,
    version: parseInt((dietaRaw && dietaRaw.version) || 1, 10) || 1,
    leidoPorUsuario: false,
    comidas: Array.isArray(dietaRaw && dietaRaw.comidas) ? dietaRaw.comidas : []
  });
}

async function listarTodasLasDietas() {
  if (!estadoAdmin.esAdminVerificado) return {};
  try {
    const snap = await getDocs(collection(db, 'dietas'));
    const mapa = {};
    snap.forEach((d) => { mapa[d.id] = d.data(); });
    return mapa;
  } catch (e) {
    return {};
  }
}

async function obtenerDietaCliente(clientId) {
  if (!estadoAdmin.esAdminVerificado || !clientId) return null;
  try {
    const snap = await getDoc(doc(db, 'dietas', clientId));
    return snap.exists() ? snap.data() : null;
  } catch (e) {
    return null;
  }
}

async function listarHistorialDietasCliente(clientId) {
  if (!estadoAdmin.esAdminVerificado || !clientId) return [];
  try {
    const snap = await getDocs(collection(db, 'dietas', clientId, 'historial'));
    const lista = [];
    snap.forEach((d) => lista.push(d.data()));
    lista.sort((a, b) => (b.version || 0) - (a.version || 0) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return lista;
  } catch (e) {
    return [];
  }
}

async function guardarDietaCliente(clientId, dietaRaw) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  if (!clientId) throw new Error('Selecciona un cliente.');
  const ref = doc(db, 'dietas', clientId);
  const snapPrev = await getDoc(ref);
  const now = new Date().toISOString();
  let nextVer = 1;
  let createdAt = now;

  if (snapPrev.exists()) {
    const prev = snapPrev.data();
    createdAt = prev.createdAt || now;
    const prevVer = Math.max(1, parseInt(prev.version, 10) || 1);
    nextVer = prevVer + 1;
    // Archivar versión anterior en subcolección inmutable /historial
    const histId = ('v' + prevVer + '_' + Date.now().toString(36)).slice(0, 80);
    const histPayload = {
      id: histId,
      clientId: clientId,
      version: prevVer,
      titulo: String(prev.titulo || 'Plan Nutricional CGM').slice(0, 120),
      updatedAt: prev.updatedAt || now,
      resumenCambios: prev.resumenCambios ? String(prev.resumenCambios).slice(0, 500) : '',
      pdfUrl: prev.pdfUrl || '',
      pdfNombre: prev.pdfNombre || '',
      metaAguaLitros: typeof prev.metaAguaLitros === 'number' ? prev.metaAguaLitros : 3,
      restricciones: Array.isArray(prev.restricciones) ? prev.restricciones : [],
      suplementacion: Array.isArray(prev.suplementacion) ? prev.suplementacion : [],
      comidas: Array.isArray(prev.comidas) ? prev.comidas : [],
      notas: Array.isArray(prev.notas) ? prev.notas : []
    };
    await setDoc(doc(db, 'dietas', clientId, 'historial', histId), histPayload);
  }

  const limpia = prepararDietaLimpia(clientId, Object.assign({}, dietaRaw, {
    clientId: clientId,
    createdAt: createdAt,
    updatedAt: now,
    version: nextVer,
    leidoPorUsuario: false
  }));
  await setDoc(ref, limpia);
  return limpia;
}

async function restaurarVersionDieta(clientId, versionHist) {
  if (!estadoAdmin.esAdminVerificado || !clientId || !versionHist) {
    throw new Error('Datos de versión inválidos.');
  }
  return await guardarDietaCliente(clientId, {
    titulo: versionHist.titulo || 'Plan Nutricional CGM',
    pdfUrl: versionHist.pdfUrl || '',
    pdfNombre: versionHist.pdfNombre || '',
    metaAguaLitros: typeof versionHist.metaAguaLitros === 'number' ? versionHist.metaAguaLitros : 3,
    restricciones: Array.isArray(versionHist.restricciones) ? versionHist.restricciones : [],
    suplementacion: Array.isArray(versionHist.suplementacion) ? versionHist.suplementacion : [],
    comidas: Array.isArray(versionHist.comidas) ? versionHist.comidas : [],
    notas: Array.isArray(versionHist.notas) ? versionHist.notas : [],
    resumenCambios: 'Restaurada versión v' + (versionHist.version || '?')
  });
}

async function eliminarDietaCliente(clientId) {
  if (!estadoAdmin.esAdminVerificado || !clientId) throw new Error('Sesión de entrenador requerida.');
  await deleteDoc(doc(db, 'dietas', clientId));
  return true;
}

// =============================================================================
// ALMACÉN / BIBLIOTECA DE PLANTILLAS DE DIETAS (dietas_plantillas/{templateId})
// =============================================================================
async function listarPlantillasDietas() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'dietas_plantillas'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  return lista.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

async function guardarPlantillaDieta(plantillaRaw, existingId) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const now = new Date().toISOString();
  const base = prepararDietaLimpia('tpl', plantillaRaw || {});
  const id = existingId
    ? String(existingId).slice(0, 80)
    : ('d_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)).slice(0, 80);
  let createdAt = now;
  if (existingId) {
    try {
      const prevSnap = await getDoc(doc(db, 'dietas_plantillas', id));
      if (prevSnap.exists() && prevSnap.data().createdAt) createdAt = prevSnap.data().createdAt;
    } catch (e) {}
  }
  const payload = {
    id: id,
    titulo: String(base.titulo || 'Plantilla Nutricional CGM').trim().slice(0, 120),
    createdAt: createdAt,
    updatedAt: now,
    pdfUrl: base.pdfUrl || '',
    pdfNombre: base.pdfNombre || '',
    metaAguaLitros: typeof base.metaAguaLitros === 'number' ? base.metaAguaLitros : 3,
    restricciones: Array.isArray(base.restricciones) ? base.restricciones : [],
    suplementacion: Array.isArray(base.suplementacion) ? base.suplementacion : [],
    comidas: Array.isArray(base.comidas) ? base.comidas : [],
    notas: Array.isArray(base.notas) ? base.notas : [],
    etiqueta: String((plantillaRaw && plantillaRaw.etiqueta) || '').trim().slice(0, 60)
  };
  await setDoc(doc(db, 'dietas_plantillas', id), payload);
  return payload;
}

async function eliminarPlantillaDieta(templateId) {
  if (!estadoAdmin.esAdminVerificado || !templateId) throw new Error('Sesión de entrenador requerida.');
  await deleteDoc(doc(db, 'dietas_plantillas', templateId));
  return true;
}

async function listarEjerciciosNube() {
  if (!estadoAdmin.esAdminVerificado) return [];
  const snap = await getDocs(collection(db, 'exercises'));
  const lista = [];
  snap.forEach((d) => lista.push(d.data()));
  return lista;
}

function construirPayloadEjercicio(ej, ahora) {
  const id = String(ej.id || ('ex_custom_' + Date.now().toString(36))).slice(0, 80);
  const nombre = String(ej.nombre || '').trim().slice(0, 120);
  const nombreNorm = String(ej.nombreNorm || nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()).slice(0, 120);
  const videoUrl = String(ej.video_url || ej.driveUrl || '').trim().slice(0, 600);
  const videoType = String(ej.video_type || (videoUrl ? 'external' : 'none')).trim().slice(0, 24);

  return {
    id: id,
    nombre: nombre,
    nombreNorm: nombreNorm,
    grupo: String(ej.grupo || 'General').trim().slice(0, 80),
    video_url: videoUrl,
    video_type: videoType,
    driveUrl: String(ej.driveUrl || '').trim().slice(0, 400),
    driveId: String(ej.driveId || '').trim().slice(0, 120),
    vimeoId: String(ej.vimeoId || '').trim().slice(0, 64),
    notas: String(ej.notas || '').trim().slice(0, 400),
    activo: ej.activo !== false,
    createdAt: ej.createdAt || ahora,
    updatedAt: ahora
  };
}

async function guardarEjercicioNube(ej) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const payload = construirPayloadEjercicio(ej, new Date().toISOString());
  await setDoc(doc(db, 'exercises', payload.id), payload);
  return payload;
}

async function sincronizarCatalogoEjerciciosExcel(operaciones) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const ops = Array.isArray(operaciones) ? operaciones : [];
  if (ops.length === 0) return { procesados: 0, guardados: [] };

  const ahora = new Date().toISOString();
  const guardados = [];
  const TAM_LOTE = 350;

  for (let i = 0; i < ops.length; i += TAM_LOTE) {
    const trozo = ops.slice(i, i + TAM_LOTE);
    const batch = writeBatch(db);
    for (const op of trozo) {
      const payload = construirPayloadEjercicio(op, ahora);
      batch.set(doc(db, 'exercises', payload.id), payload, { merge: true });
      guardados.push(payload);
    }
    await batch.commit();
  }

  return { procesados: guardados.length, guardados };
}

async function obtenerConfigAdmin() {
  if (!estadoAdmin.esAdminVerificado) return { synonyms: {}, trainerWhatsapp: '' };
  try {
    const snap = await getDoc(doc(db, 'admin_config', 'settings'));
    if (!snap.exists()) return { synonyms: {}, trainerWhatsapp: '' };
    const d = snap.data() || {};
    return {
      synonyms: (d.synonyms && typeof d.synonyms === 'object') ? d.synonyms : {},
      trainerWhatsapp: String(d.trainerWhatsapp || '').replace(/[^0-9]/g, '')
    };
  } catch (e) {
    return { synonyms: {}, trainerWhatsapp: '' };
  }
}

async function guardarConfigAdmin(config = {}) {
  if (!estadoAdmin.esAdminVerificado) throw new Error('Sesión de entrenador requerida.');
  const rawSyn = (config.synonyms && typeof config.synonyms === 'object') ? config.synonyms : {};
  const synonyms = {};
  const keys = Object.keys(rawSyn).slice(0, 500);
  for (const k of keys) {
    const ck = String(k || '').trim().slice(0, 120);
    const cv = String(rawSyn[k] || '').trim().slice(0, 120);
    if (ck && cv) synonyms[ck] = cv;
  }
  const payload = {
    id: 'settings',
    synonyms,
    trainerWhatsapp: String(config.trainerWhatsapp || '').replace(/[^0-9]/g, '').slice(0, 24),
    updatedAt: new Date().toISOString()
  };
  await setDoc(doc(db, 'admin_config', 'settings'), payload);
  return payload;
}

function suscribirLogsAdmin(callback) {
  detenerSuscripcionLogsAdmin();
  if (!estadoAdmin.esAdminVerificado || typeof callback !== 'function') return () => {};
  let inicial = true;
  unsubLogsTiempoReal = onSnapshot(collection(db, 'workout_logs'), (snap) => {
    if (inicial) {
      inicial = false;
      return;
    }
    const lista = [];
    snap.forEach((d) => lista.push(d.data()));
    lista.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const cambio = snap.docChanges().find((c) => c.type === 'added' || c.type === 'modified');
    callback(lista.slice(0, 100), cambio ? cambio.doc.data() : null);
  }, () => {});
  return unsubLogsTiempoReal;
}

window.CGM_FIREBASE_ADMIN = {
  obtenerEstado: () => Object.assign({}, estadoAdmin),
  alCambiarEstado: (fn) => { callbackEstado = fn; },
  loginEntrenador,
  cerrarSesion,
  cambiarMiPasswordAdmin,
  listarClientes,
  crearCliente,
  actualizarDatosCliente,
  otorgarTrofeoCliente,
  revocarTrofeoCliente,
  cambiarEstadoActivoCliente,
  restablecerContrasenaCliente,
  eliminarClienteCompleto,
  listarRutinasMaestras,
  guardarRutinaMaestra,
  eliminarRutinaMaestra,
  listarAsignacionesClientes,
  asignarRutinaACliente,
  actualizarRutinaAsignadaDirecta,
  listarLogsCliente,
  eliminarLogEntreno,
  listarTodosLosLogsRecientes,
  obtenerMetricasCliente,
  listarTodasLasMetricasClientes,
  listarTodasLasDietas,
  obtenerDietaCliente,
  listarHistorialDietasCliente,
  guardarDietaCliente,
  restaurarVersionDieta,
  eliminarDietaCliente,
  listarPlantillasDietas,
  guardarPlantillaDieta,
  eliminarPlantillaDieta,
  listarEjerciciosNube,
  guardarEjercicioNube,
  sincronizarCatalogoEjerciciosExcel,
  obtenerConfigAdmin,
  guardarConfigAdmin,
  suscribirLogsAdmin
};

window.dispatchEvent(new CustomEvent('cgm-admin-ready'));
