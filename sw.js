// Bump CACHE whenever shell or data files change; old caches are dropped
// on activate. MOE data files (data/moe/*.js, ~9.5 MB total) are NOT
// precached: each language/dialect/shard is cached cache-first only after
// the user actually loads it, so offline install stays small and a used
// language keeps working offline.
const CACHE = 'ime-tw-v4';
const ASSETS = ['./', 'index.html', 'style.css', 'src/app.js', 'src/engine.js', 'src/gesture.js', 'src/hakka.js', 'src/indigenous.js', 'src/moe-data.js', 'src/importer.js', 'src/dict-validate.js', 'data/dict.js', 'data/indigenous.js', 'manifest.webmanifest', 'icons/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/data/moe/')) {
    // Cache-first: data only changes with a CACHE bump (new SW), and
    // re-downloading up to ~1 MB per session would waste mobile data.
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return r;
    })));
    return;
  }
  // Network first so shell updates show up; cache is the offline fallback.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return r;
  }).catch(() => caches.match(e.request)));
});
