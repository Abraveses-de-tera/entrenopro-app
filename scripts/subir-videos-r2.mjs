// =============================================================================
// CGM PERFORMANCE · SCRIPT DE SUBIDA Y OPTIMIZACIÓN DE NUEVOS VÍDEOS A R2
// Uso (desde la raíz del proyecto, con las credenciales en variables de entorno):
//   $env:R2_ACCESS_KEY_ID="TU_KEY"
//   $env:R2_SECRET_ACCESS_KEY="TU_SECRET"
//   node scripts/subir-videos-r2.mjs --dir="C:\ruta\a\tus\videos"
//
// Cada archivo .mp4/.mov/.webm dentro de la carpeta se optimiza a 720p H.264
// (+faststart), se sube al bucket `cgm-videos` de Cloudflare R2 y se crea o
// actualiza su documento en la colección `exercises` de Firebase Firestore.
// =============================================================================

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs, doc, setDoc } from 'firebase/firestore';

const execFileAsync = promisify(execFile);

const ACCOUNT_ID = '629480b58b5d4dade9ed4c8cbe134bb4';
const BUCKET = 'cgm-videos';
const PUBLIC_BASE = 'https://pub-401d97ec9bea4f0682df825827d4c661.r2.dev';
const S3_ENDPOINT = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`;

const args = process.argv.slice(2);
const dirArg = (args.find((a) => a.startsWith('--dir=')) || '').slice(6);
const adminUserArg = (args.find((a) => a.startsWith('--user=')) || '--user=carlos').slice(7);
const adminPassArg = (args.find((a) => a.startsWith('--pass=')) || '').slice(7) || process.env.CGM_ADMIN_PASS || '';
const grupoArg = (args.find((a) => a.startsWith('--grupo=')) || '--grupo=General').slice(8);

if (!dirArg || !fs.existsSync(dirArg)) {
  console.error('Indica una carpeta existente con --dir="C:\\ruta\\videos"');
  process.exit(1);
}
if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
  console.error('Faltan R2_ACCESS_KEY_ID y R2_SECRET_ACCESS_KEY en el entorno.');
  process.exit(1);
}
if (!adminPassArg) {
  console.error('Indica --pass="TU_CLAVE_ADMIN" o la variable de entorno CGM_ADMIN_PASS.');
  process.exit(1);
}

function normalizar(txt) {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugLimpio(txt) {
  return normalizar(txt).replace(/\s+/g, '_').slice(0, 60) || ('ex_' + Date.now().toString(36));
}

function tituloDesdeArchivo(nombreArchivo) {
  const base = path.basename(nombreArchivo, path.extname(nombreArchivo)).replace(/[_-]+/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Ejercicio';
}

(async () => {
  const cfgPath = path.resolve(process.cwd(), 'js', 'firebase-config.js');
  const fbCfgRaw = fs.readFileSync(cfgPath, 'utf8');
  const cfgMatch = fbCfgRaw.match(/export const firebaseConfig = (\{[\s\S]*?\});/);
  if (!cfgMatch) throw new Error('No se pudo leer js/firebase-config.js');
  const firebaseConfig = new Function('return ' + cfgMatch[1])();

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const emailAdmin = adminUserArg.includes('@') ? adminUserArg : `${adminUserArg}@entrenopro.local`;
  await signInWithEmailAndPassword(auth, emailAdmin, adminPassArg);

  const s3 = new S3Client({
    region: 'auto',
    endpoint: S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
  });

  const snap = await getDocs(collection(db, 'exercises'));
  const existentes = snap.docs.map((d) => ({ _id: d.id, ...d.data() }));

  const archivos = fs.readdirSync(dirArg).filter((f) => /\.(mp4|mov|webm|m4v)$/i.test(f));
  if (archivos.length === 0) {
    console.log('No hay vídeos (.mp4/.mov/.webm/.m4v) en la carpeta indicada.');
    process.exit(0);
  }

  let ffmpegBin = 'ffmpeg';
  try {
    const mod = await import('ffmpeg-static');
    if (mod && mod.default) ffmpegBin = mod.default;
  } catch {}

  const tmpOpt = path.join(dirArg, '_opt_r2_tmp');
  fs.mkdirSync(tmpOpt, { recursive: true });

  for (const archivo of archivos) {
    const rutaOrigen = path.join(dirArg, archivo);
    const nombreHumano = tituloDesdeArchivo(archivo);
    const norm = normalizar(nombreHumano);
    const encontrado = existentes.find((e) => normalizar(e.nombre) === norm || normalizar(e.id) === norm);
    const exId = encontrado ? encontrado._id : slugLimpio(nombreHumano);
    const rutaOut = path.join(tmpOpt, `${exId}.mp4`);

    const vf = "scale='if(gt(iw,ih),min(1280,iw),min(720,iw))':-2,scale=trunc(iw/2)*2:trunc(ih/2)*2";
    const baseArgs = ['-y', '-i', rutaOrigen, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '24', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
    try {
      await execFileAsync(ffmpegBin, [...baseArgs, '-c:a', 'aac', '-b:a', '64k', rutaOut], { maxBuffer: 20 * 1024 * 1024 });
    } catch {
      await execFileAsync(ffmpegBin, [...baseArgs, '-an', rutaOut], { maxBuffer: 20 * 1024 * 1024 });
    }

    const hash = crypto.createHash('sha256').update(`${exId}:${Date.now()}:cgm`).digest('hex').slice(0, 12);
    const key = `v/${slugLimpio(exId).slice(0, 32)}_${hash}.mp4`;
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: fs.readFileSync(rutaOut),
      ContentType: 'video/mp4',
      CacheControl: 'public, max-age=31536000, immutable'
    }));

    const publicUrl = `${PUBLIC_BASE}/${key}`;
    const ahora = new Date().toISOString();
    await setDoc(doc(db, 'exercises', exId), {
      id: exId,
      nombre: encontrado ? encontrado.nombre : nombreHumano,
      nombreNorm: norm,
      grupo: encontrado ? (encontrado.grupo || grupoArg) : grupoArg,
      video_url: publicUrl,
      video_type: 'mp4',
      driveUrl: '',
      driveId: '',
      vimeoId: '',
      notas: encontrado ? (encontrado.notas || '') : '',
      activo: true,
      createdAt: encontrado && encontrado.createdAt ? encontrado.createdAt : ahora,
      updatedAt: ahora
    });

    try { fs.unlinkSync(rutaOut); } catch {}
    console.log(`OK: ${nombreHumano} (${exId}) -> ${publicUrl}`);
  }

  try { fs.rmdirSync(tmpOpt); } catch {}
  console.log('Subida a R2 y sincronización en Firestore completadas.');
})();
