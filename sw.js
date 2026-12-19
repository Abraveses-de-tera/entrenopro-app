// Service Worker exclusivo App Cliente CGM Performance (v44)
const NOMBRE_CACHE = 'cgm-performance-v77';
const ARCHIVOS_CACHE = [
  './',
  './styles.css',
  './manifest.webmanifest',
  './favicon-32.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './og-preview.jpg',
  './og-preview-wa.jpg',
  './js/firebase-config.js',
  './js/firebase-client.js',
  './js/client-storage.js',
  './js/video-utils.js',
  './js/client-exercises.js',
  './js/charts.js',
  './js/dietas.js',
  './js/client-app.js'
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
  if (evento.request.url.indexOf('admin') !== -1) return;
  try {
    const reqUrl = new URL(evento.request.url);
    if (reqUrl.origin !== self.location.origin) return;
    if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') return;
  } catch (e) {
    return;
  }
  evento.respondWith(
    fetch(evento.request)
      .then((resp) => {
        if (resp && resp.status === 200 && !resp.redirected) {
          const copia = resp.clone();
          caches.open(NOMBRE_CACHE).then((c) => c.put(evento.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(evento.request))
  );
});
