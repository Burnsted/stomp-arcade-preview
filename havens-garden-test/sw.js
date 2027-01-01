/* Haven's Garden consolidated — cache bust + skipWaiting/clients.claim */
const CACHE = 'havens-garden-consolidated-v0.1.202-howto';
/**
 * Shell + Home-tile CORE art — always precached so first paint / Home work offline.
 * Full play art (greenhouse-tiers, haven-kit, runner, CBN, …) comes from
 * assets/offline-manifest.json during install so one online visit fills the cache.
 */
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './robots.txt',
  './sw.js',
  './js/assets.js',
  './js/dresses-h.js',
  './assets/batch-g/how/hint-win-coins.svg',
  './assets/batch-g/how/hint-find-bugs.svg',
  './assets/batch-g/how/hint-finish-path.svg',
  './js/audio.js',
  './js/systems.js',
  './js/nursery.js',
  './js/haven-anim.js',
  './js/save-store.js',
  './js/problems.js',
  './js/runner.js',
  './js/cbn.js',
  './js/coloring-catalog.js',
  './js/color-studio.js',
  './js/loop.js',
  './js/badges.js',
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
  './js/dresses.js',
  './js/stars.js',
  './js/worlds.js',
  './js/levels-greenhouse-market-e.js',
  './js/levels-butterflies-bees-e.js',
  './js/levels-run-fireflies-f.js',
  './js/achievements-e.js',
  './js/feedback-f.js',
  './js/game.js',
  './assets/offline-manifest.json',
  './assets/asset-layout.json',
  './assets/cbn-vec/library.json',
  './assets/cbn-vec/index.json',
  './assets/greenhouse-tiers/beds.json',
  './assets/greenhouse-tiers/home-tile.webp',
  './assets/greenhouse-tiers/tiers-1.webp',
  './assets/greenhouse-tiers/tiers-2.webp',
  './assets/greenhouse-tiers/tiers-3.webp',
  './assets/greenhouse-v2/maps/small.json',
  './assets/greenhouse-v2/maps/medium.json',
  './assets/greenhouse-v2/maps/large.json',
  './assets/greenhouse-v2/maps/outdoor.json',
  './assets/greenhouse-v2/maps/growth.json',
  './assets/haven-kit/greenhouse/beds.json',
  './assets/haven-kit/greenhouse/greenhouse-bg.png',
  './assets/haven-kit/greenhouse/greenhouse-bg@2x.png',
  './assets/haven-kit/pots/pot-empty.png',
  './assets/haven-kit/pots/pot-seed.png',
  './assets/haven-kit/pots/pot-sprout.png',
  './assets/haven-kit/pots/pot-leafy.png',
  './assets/haven-kit/pots/pot-bloom.png',
  './assets/icon/app-icon.png',
  './assets/icon/app-icon-192.png',
  './assets/icon/app-icon-512.png',
  './assets/share/havens-garden-qr.png',
  './assets/fonts/fredoka-latin-500-normal.woff2',
  './assets/fonts/fredoka-latin-700-normal.woff2',
  // Home tile plates / vignettes
  './assets/plates/meadow-day.webp',
  './assets/plates/hive-blossom-tree-nook.webp',
  './assets/plates/greenhouse-color-rows.webp',
  './assets/plates/shop-stand.webp',
  // Home tile character / props / bugs / flowers
  './assets/character/haven-skip.png',
  './assets/character/haven-three-quarter.png',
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
  './assets/cbn-franz/04-butterfly/colored.png', // Colors tile on Home; the rest of cbn-franz is import source
  './assets/storybook/market-cart-clean.png',
  './assets/storybook/market-ladybug-keeper.png',
  './assets/brand/sunshine-toybox/sunshine-toybox-wordmark.svg',
  './assets/brand/sunshine-toybox/layers/layer-1-box-base.webp',
  './assets/brand/sunshine-toybox/layers/layer-2-sunburst-rays.webp',
  './assets/brand/sunshine-toybox/layers/layer-3-lid-open.webp',
  // Ted 194 Batch K — boost flaps, Home Badge/Bug tiles, Sound, Worlds/Share pills
  './assets/batch-k/boost/haven-boost-multi-1.webp',
  './assets/batch-k/boost/haven-boost-multi-2.webp',
  './assets/batch-k/boost/haven-boost-multi-3.webp',
  './assets/batch-k/boost/haven-boost-multi-4.webp',
  './assets/batch-k/home/tile-badges.png',
  './assets/batch-k/home/tile-bugbook.png',
  './assets/batch-k/home/tile-worlds.png',
  './assets/batch-k/home/tile-share.png',
  './assets/batch-k/sound/sound-on.png',
  './assets/batch-k/sound/sound-off.png',
  // Ted 200 Batch L — banner Worlds/Share + blank wood name signs
  './assets/batch-l/buttons/button-worlds.png',
  './assets/batch-l/buttons/button-worlds@2x.png',
  './assets/batch-l/buttons/button-worlds-pressed.png',
  './assets/batch-l/buttons/button-worlds-pressed@2x.png',
  './assets/batch-l/buttons/button-share.png',
  './assets/batch-l/buttons/button-share@2x.png',
  './assets/batch-l/buttons/button-share-pressed.png',
  './assets/batch-l/buttons/button-share-pressed@2x.png',
  './assets/batch-l/signs/blank-game.png',
  './assets/batch-l/signs/blank-game@2x.png'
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

/** Precache every runtime asset listed in offline-manifest.json (bare paths; ?v= matched at fetch). */
async function precacheManifest(cache) {
  try {
    const res = await fetch('./assets/offline-manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('manifest HTTP ' + res.status);
    const data = await res.json();
    const files = (data && data.files) || [];
    // Chunk to avoid hammering the network / storage in one giant Promise.all
    const CHUNK = 40;
    for (let i = 0; i < files.length; i += CHUNK) {
      const slice = files.slice(i, i + CHUNK);
      await Promise.all(slice.map((url) => putUrl(cache, url)));
    }
    console.log('[sw] offline-manifest precached', files.length);
  } catch (err) {
    console.warn('[sw] offline-manifest failed', err && err.message);
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        await precacheShell(c);
        await precacheManifest(c);
      })
      .then(() => self.skipWaiting())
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
