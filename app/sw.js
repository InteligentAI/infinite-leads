// Infinite Leads · trabajador de la app (permite instalarla y abrirla sin conexión)
// La app se pide siempre primero a internet: si hay conexión, ves la última versión;
// si no la hay, se abre la última copia guardada con tus clientes del móvil.
const CACHE = 'il-app-v39';
const BASE = ['./', './index.html', './cuenta.js', './equipo.js', './asistente.js', './config.js', './zonas.json', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('il-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const conTiempo = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('lento')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;                       // pagos, guardar datos… siempre directos
  const u = new URL(r.url);
  const propia = u.origin === self.location.origin && u.pathname.startsWith(new URL('./', self.location).pathname);
  if (propia) {
    // Primero internet (última versión); si falla o tarda, la copia guardada
    e.respondWith(conTiempo(fetch(r, {cache: 'no-cache'}), 6000).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
      return res;
    }).catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  if (CDN.test(r.url)) {
    // Librerías y tipos de letra: la copia guardada al momento y se actualiza por detrás
    e.respondWith(caches.open(CACHE).then(c => c.match(r).then(m => {
      const red = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => m);
      return m || red;
    })));
  }
  // Mapas, búsquedas, Supabase, Stripe…: sin tocar
});
