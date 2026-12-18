// =============================================================================
// CGM PERFORMANCE · CONFIGURACIÓN COMPARTIDA DE FIREBASE (cgmapp-1900b)
// Utilizado tanto por el entorno Cliente (index.html) como por Admin (admin.html)
// =============================================================================

export const firebaseConfig = {
  apiKey: 'AIzaSyB1UPJXmIEU38sQHp-QEhNziO2mWWOHixY',
  authDomain: 'cgmapp-1900b.firebaseapp.com',
  projectId: 'cgmapp-1900b',
  storageBucket: 'cgmapp-1900b.firebasestorage.app',
  messagingSenderId: '1056331748579',
  appId: '1:1056331748579:web:f8e05d95663965821d61d6',
  measurementId: 'G-VD6BMYRKDB'
};

export const DOMINIO_INTERNO_USUARIOS = 'entrenopro.local';

/**
 * Normaliza un nombre de usuario corto (sin tildes, minúsculas, a-z 0-9 . _ -)
 */
export function normalizarNombreUsuario(usuario) {
  return String(usuario || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

/**
 * Traduce el nombre de usuario corto al formato de correo interno exigido por Firebase Auth
 */
export function construirEmailInterno(usuario, versionSufijo) {
  const limpio = normalizarNombreUsuario(usuario);
  if (!limpio) return '';
  const sufijo = versionSufijo ? ('.r' + versionSufijo) : '';
  return limpio + sufijo + '@' + DOMINIO_INTERNO_USUARIOS;
}

export const UIDS_ENTRENADORES_AUTORIZADOS = [
  'W3XiZZZsR1gA0cXxwaXOfuFrFox2',
  'OeEcI47kbigzthAQ74pt5kDM7nq2'
];

export function esUidAdminAutorizado(uid) {
  return UIDS_ENTRENADORES_AUTORIZADOS.indexOf(uid) !== -1;
}
