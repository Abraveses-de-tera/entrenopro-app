// Service Worker para CGM Performance (v15)
const NOMBRE_CACHE = 'cgm-performance-v15';
const ARCHIVOS_CACHE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icon.png',
  './icon.jpg',
  './icon.svg',
  './js/ejercicios-db.js',
  './js/storage.js',
  './js/pdf-parser.js',
  './js/charts.js',
  './js/firebase-cloud.js',
  './js/app.js',
  './lib/pdf.min.js',
  './lib/pdf.worker.min.js'
];

self.addEventListener('install', (evento) => {
  self.skipWaiting();
  evento.waitUntil(
    caches.open(NOMBRE_CACHE).then((cache) => cache.addAll(ARCHIVOS_CACHE)).catch(() => {})
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) => {
      return Promise.all(
        nombres.map((nombre) => {
          if (nombre !== NOMBRE_CACHE) return caches.delete(nombre);
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    fetch(evento.request)
      .then((resp) => {
        if (resp && resp.status === 200) {
          const copia = resp.clone();
          caches.open(NOMBRE_CACHE).then((c) => c.put(evento.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(evento.request))
  );
});
