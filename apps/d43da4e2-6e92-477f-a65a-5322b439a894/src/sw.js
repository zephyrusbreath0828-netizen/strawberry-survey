/* Strawberry Survey v1.0 — offline app shell (network-first, cache fallback) */
const CACHE = 'strawberry-survey-v1.0.3';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './sections/util.js', './sections/fields.js', './sections/store.js',
  './sections/screen-home.js', './sections/screen-scan.js', './sections/screen-entry.js',
  './sections/screen-dashboard.js', './sections/screen-aggregate.js', './sections/screen-export.js',
  './sections/main.js', './section-runner.js'
];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((u) => c.add(u).catch(() => null)))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // CDN fonts/libraries: network only
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return Response.error();
    }
  })());
});
