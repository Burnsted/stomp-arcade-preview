/* Haven's Garden consolidated — cache bust + skipWaiting/clients.claim */
const CACHE = 'havens-garden-consolidated-v0.1.48-access-14b';
/** Minimal shell precache — mode packs warm on demand. */
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './robots.txt',
  './sw.js',
  './js/assets.js',
  './js/audio.js',
  './js/systems.js',
  './js/nursery.js',
  './js/haven-anim.js',
  './js/save-store.js',
  './js/problems.js',
  './js/runner.js',
  './js/cbn.js',
  './js/loop.js',
  './js/badges.js',
  './js/game.js',
  './assets/cbn-vec/library.json',
  './assets/cbn-vec/index.json',
  './assets/greenhouse-v2/maps/small.json',
  './assets/greenhouse-v2/maps/medium.json',
  './assets/greenhouse-v2/maps/large.json',
  './assets/greenhouse-v2/maps/outdoor.json',
  './assets/greenhouse-v2/maps/growth.json',
  './assets/icon/app-icon.png',
  './assets/icon/app-icon-192.png',
  './assets/icon/app-icon-512.png',
  './assets/share/havens-garden-qr.png',
  './assets/fonts/fredoka-latin-500-normal.woff2',
  './assets/fonts/fredoka-latin-700-normal.woff2',
  './assets/plates/meadow-day.webp',
  './assets/character/haven-skip.png',
  './assets/character/haven-three-quarter.png',
  './assets/brand/sunshine-toybox/sunshine-toybox-wordmark.svg',
  './assets/brand/sunshine-toybox/layers/layer-1-box-base.webp',
  './assets/brand/sunshine-toybox/layers/layer-2-sunburst-rays.webp',
  './assets/brand/sunshine-toybox/layers/layer-3-lid-open.webp'
];

const OWN = (k) => k.indexOf('havens-garden-') === 0;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) =>
      Promise.all(ks.filter((k) => OWN(k) && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;

  const isHTML =
    e.request.mode === 'navigate' ||
    (e.request.headers.get('accept') || '').includes('text/html') ||
    u.pathname.endsWith('.html') ||
    u.pathname.endsWith('/');
  const isSW = u.pathname.endsWith('/sw.js') || u.pathname.endsWith('sw.js');
  const isJS = u.pathname.endsWith('.js');

  if (isHTML || isSW) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  if (isJS) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      });
    })
  );
});
