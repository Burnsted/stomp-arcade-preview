/* Haven's Garden consolidated — cache bust + skipWaiting/clients.claim */
const CACHE = 'havens-garden-consolidated-v0.1.243-batchu';
/**
 * Ted 205 FAST LOAD:
 * Install precaches only the shell + Home / banner / Flower Run start art.
 * Full offline-manifest fills in the background after Home is interactive
 * (postMessage BACKGROUND_PRECACHE) so SW install never blocks first paint.
 */
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './robots.txt',
  './sw.js',
  './js/assets.js',
  './js/dresses-h.js',
  './js/audio.js',
  './js/systems.js',
  './js/nursery.js',
  './js/haven-anim.js',
  './js/save-store.js',
  './js/problems.js',
  './js/paint-cards-223.js',
  './js/install-t.js',
  './js/gift-reveal.js',
  './js/runner.js',
  './js/cbn.js',
  './js/coloring-catalog.js',
  './js/color-studio.js',
  './js/free-draw.js',
  './js/loop.js',
  './js/badges.js',
  './js/shop-catalog-o6.js',
  './js/badge-board-plank.js',
  './js/shop-boutique.js',
  './js/butterfly-field.js',
  './js/home-butterflies.js',
  './js/hive.js',
  './js/fireflies.js',
  './js/drying.js',
  './js/howto-coach.js',
  './js/unlocks.js',
  './js/cbn-easy.js',
  './js/my-pictures.js',
  './js/name.js',
  './js/bugbook-w1.js',
  './js/collection-new.js',
  './js/dresses.js',
  './js/stars.js',
  './js/worlds.js',
  './js/levels-greenhouse-market-e.js',
  './js/levels-butterflies-bees-e.js',
  './js/levels-run-fireflies-f.js',
  './js/achievements-e.js',
  './js/feedback-f.js',
  './js/keepsakes-r.js',
  './js/wear-h.js',
  './js/game.js',
  './assets/offline-manifest.json',
  './assets/asset-layout.json',
  './assets/icon/app-icon.png',
  './assets/icon/app-icon-192.png',
  './assets/share/havens-garden-qr.png',
  './assets/fonts/fredoka-latin-500-normal.woff2',
  './assets/fonts/fredoka-latin-700-normal.woff2',
  // Home meadow + rings (page 1)
  './assets/plates/meadow-day.webp',
  './assets/plates/hive-blossom-tree-nook.webp',
  './assets/plates/shop-stand.webp',
  './assets/greenhouse-tiers/home-tile.webp',
  './assets/bouquet/bouquet-2.png',
  './assets/bouquet/bouquet-3.png',
  './assets/flowers/flower-daisy.png',
  './assets/flowers/flower-tulip.png',
  './assets/flowers/flower-sunflower.png',
  './assets/flowers/flower-bluebell.png',
  './assets/props/basket.png',
  './assets/props/bee-01.png',
  './assets/bugs/butterfly.png',
  './assets/bugs/ladybug.png',
  './assets/bugs/bee.png',
  './assets/hive/jar-full.png',
  './assets/cbn-franz/04-butterfly/colored.png',
  './assets/storybook/market-cart-clean.png',
  './assets/storybook/market-ladybug-keeper.png',
  './assets/brand/sunshine-toybox/sunshine-toybox-wordmark.svg',
  './assets/brand/sunshine-toybox/layers/layer-1-box-base.webp',
  './assets/brand/sunshine-toybox/layers/layer-2-sunburst-rays.webp',
  './assets/brand/sunshine-toybox/layers/layer-3-lid-open.webp',
  // Banner A Worlds / Share (@2x only — runtime prefers these)
  './assets/batch-l/buttons/button-worlds@2x.png',
  './assets/batch-l/buttons/button-worlds-pressed@2x.png',
  './assets/batch-l/buttons/button-share@2x.png',
  './assets/batch-l/buttons/button-share-pressed@2x.png',
  './assets/batch-l/signs/blank-game@2x.png',
  // Flower Run start art (day ground + Haven run poses + boost flaps)
  './assets/runner/sky-day.png',
  './assets/runner/tex-dirt.png',
  './assets/runner/tex-grass.png',
  './assets/runner/tex-hedgerow.png',
  './assets/runner/flower-daisy.png',
  './assets/runner/flower-tulip.png',
  './assets/runner/obs-hay.png',
  './assets/runner/obs-puddle.png',
  './assets/haven-v2/runner/haven-run-01.webp',
  './assets/haven-v2/runner/haven-run-02.webp',
  './assets/haven-v2/runner/haven-run-03.webp',
  './assets/haven-v2/runner/haven-run-04.webp',
  './assets/haven-v2/runner/haven-run-05.webp',
  './assets/haven-v2/runner/haven-run-06.webp',
  './assets/haven-v2/runner/haven-jump.webp',
  './assets/batch-k/boost/haven-boost-multi-1.webp',
  './assets/batch-k/boost/haven-boost-multi-2.webp',
  './assets/batch-k/boost/haven-boost-multi-3.webp',
  './assets/batch-k/boost/haven-boost-multi-4.webp'
];

const OWN = (k) => k.indexOf('havens-garden-') === 0;

function putUrl(cache, url) {
  return cache.add(url).catch((err) => {
    console.warn('[sw] precache skip', url, err && err.message);
  });
}

async function precacheShell(cache) {
  await Promise.all(PRECACHE.map((url) => putUrl(cache, url)));
}

/** Background fill of offline-manifest — never awaited during install. */
async function precacheManifest(cache) {
  try {
    const res = await fetch('./assets/offline-manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('manifest HTTP ' + res.status);
    const data = await res.json();
    const files = (data && data.files) || [];
    const CHUNK = 24;
    for (let i = 0; i < files.length; i += CHUNK) {
      const slice = files.slice(i, i + CHUNK);
      await Promise.all(slice.map((url) => putUrl(cache, url)));
      // Yield so foreground fetches stay snappy on 4G
      await new Promise((r) => setTimeout(r, 0));
    }
    console.log('[sw] offline-manifest precached', files.length);
  } catch (err) {
    console.warn('[sw] offline-manifest failed', err && err.message);
  }
}

let bgPrecacheRunning = 0;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => precacheShell(c))
      .then(() => self.skipWaiting())
  );
});

/** The public and test links share one address. Clear only this link's old files, or the other one goes blank with no internet. */
async function dropMine(k) {
  const c = await caches.open(k);
  const mine = (q) => q.url.indexOf(self.registration.scope) === 0;
  const all = await c.keys();
  if (all.every(mine)) return caches.delete(k);
  await Promise.all(all.filter(mine).map((q) => c.delete(q)));
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) =>
      Promise.all(ks.filter((k) => OWN(k) && k !== CACHE).map(dropMine))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  const data = e && e.data;
  if (!data || data.type !== 'BACKGROUND_PRECACHE') return;
  if (bgPrecacheRunning) return;
  bgPrecacheRunning = 1;
  caches.open(CACHE)
    .then((c) => precacheManifest(c))
    .catch(() => {})
    .then(() => { bgPrecacheRunning = 0; });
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

  // Match with or without ?v= cache-bust — precache entries omit the query
  const bareUrl = u.origin + u.pathname;
  const matchAny = (req) =>
    caches.match(req).then((c) => c || caches.match(bareUrl));

  if (isJS) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => {
            c.put(e.request, copy);
            try { c.put(bareUrl, res.clone()); } catch (err) {}
          });
          return res;
        })
        .catch(() => matchAny(e.request))
    );
    return;
  }

  e.respondWith(
    matchAny(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => {
          c.put(e.request, copy);
          try { c.put(bareUrl, res.clone()); } catch (err) {}
        });
        return res;
      });
    })
  );
});
