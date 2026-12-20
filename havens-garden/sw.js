/* Haven's Garden 4f4f4d27 (v0.1.41-consolidated-cbn-fit-m7) — cache bust */
const CACHE = 'havens-garden-4f4f4d27';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './sw.js',
  './js/assets.js',
  './js/audio.js',
  './js/systems.js',
  './js/nursery.js',
  './js/haven-anim.js',
  './js/save-store.js',
  './js/runner.js',
  './js/cbn.js',
  './js/loop.js',
  './js/game.js',
  './assets/cbn-vec/library.json',
  './assets/cbn-vec/index.json',
  './assets/greenhouse-v2/maps/small.json',
  './assets/greenhouse-v2/maps/medium.json',
  './assets/greenhouse-v2/maps/large.json',
  './assets/greenhouse-v2/maps/outdoor.json',
  './assets/greenhouse-v2/maps/growth.json',
  './assets/greenhouse-v2/plates/small-empty.webp',
  './assets/greenhouse-v2/plates/medium-empty.webp',
  './assets/greenhouse-v2/plates/large-empty.webp',
  './assets/greenhouse-v2/plates/outdoor-empty.webp',
  './assets/greenhouse-v2/growth/daisy-0-seedling.webp',
  './assets/greenhouse-v2/growth/daisy-3-bloom.webp',
  './assets/icon/app-icon.png',
  './assets/icon/app-icon-192.png',
  './assets/icon/app-icon-512.png',
  './assets/runner/haven-run-01.png',
  './assets/runner/haven-jump.png',
  './assets/runner/sky-day.png',
  './assets/runner/tex-dirt.png',
  './assets/runner/tex-grass.png',
  './assets/runner/tex-hedgerow.png',
  './assets/runner/flower-daisy.png',
  './assets/runner/obs-hay.png',
  './assets/character/haven-run.png',
  './assets/character/haven-front.png',
  './assets/character/haven-walk-01.png',
  './assets/character/haven-walk-02.png',
  './assets/character/haven-pick.png',
  './assets/props/basket.png',
  './assets/props/watering-can.png',
  './assets/bugs/bee.png',
  './assets/cbn/page-13-one-daisy.webp'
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
