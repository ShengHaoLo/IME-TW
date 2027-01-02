const CACHE = 'ime-tw-v24';
const ASSETS = ['./', 'index.html', 'style.css', 'src/app.js', 'src/engine.js', 'src/engine-service.js', 'src/composition-state.js', 'src/host-text-input.js', 'src/ime-ui.js', 'src/phonology.js', 'src/layout.js', 'src/dictdata.js', 'src/gesture.js', 'src/settings.js', 'src/privacy.js', 'src/tps.js', 'src/hakka.js', 'src/selectkeys.js', 'src/glide.js', 'privacy.html', 'licenses.html', 'manifest.webmanifest', 'icons/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first so updates show up; cache is the offline fallback.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
