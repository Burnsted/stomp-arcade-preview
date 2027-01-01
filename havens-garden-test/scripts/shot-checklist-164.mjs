#!/usr/bin/env node
/** Checklist shots: boost, GH after cycles, Shop, Colors menu (phone). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8864;

function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.svg')) return 'image/svg+xml';
  if (/\.(webp|png|jpg)$/.test(p)) return 'image/' + p.split('.').pop().replace('jpg', 'jpeg');
  return 'application/octet-stream';
}
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end('missing'); return;
  }
  res.writeHead(200, { 'Content-Type': ct(fp), 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});

const SEED = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [
    { grown: 3, kinds: ['daisy'], thirst: 0, bloomNoted: 1 },
    { grown: 3, kinds: ['tulip'], thirst: 0, bloomNoted: 1 },
    { grown: 2, kinds: ['sunflower'], thirst: 1 },
    { grown: 1, kinds: ['bluebell'], thirst: 1 }
  ],
  outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower'], album: ['daisy'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 6,
  extras: {
    flowerPoints: 140, seeds: 40, playerName: 'Ted',
    packKinds: { daisy: 12, tulip: 12, sunflower: 12, bluebell: 12 },
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1, shop: 1 },
    bugs: { bee: 1, butterfly: 1, ladybug: 1 }, owned: {},
    worlds: { runs: { meadow: 2 }, wins: { meadow: 2 }, best: {} },
    journeyDone: { run: 1, greenhouse: 1, color: 1, market: 1, butterflies: 1, hive: 1 },
    cbnDone: ['page-16-simple-butterfly'], cbnFill: {},
    ghBlooms: 12, ghExpandStage: 1,
    marketBouquets: [{ id: 'bq1', kinds: ['daisy', 'tulip'] }], jarsFull: 2
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page) {
  await page.addInitScript((raw) => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
      try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
      Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
    } catch (e) {}
  }, SEED);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 90000 });
  await page.evaluate(() => { const el = document.getElementById('nameAsk'); if (el) el.classList.add('hidden'); });
  await sleep(500);
}

async function shot(page, name) {
  const dest = path.join(OUT, name);
  await page.locator('#c').screenshot({ path: dest });
  console.log('[shot]', dest);
  return dest;
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, shots: [], notes: [] };
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true
});
const page = await context.newPage();
try {
  await boot(page);
  report.notes.push('ver=' + await page.evaluate(() => HavensGarden.VER));

  // Boost
  await page.evaluate(() => { if (HavensGarden.startRunner) HavensGarden.startRunner({ skipIntro: 1, skipCard: 1, worldId: 'meadow' }); });
  await sleep(900);
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => {
      try {
        if (HGRunner.debugBoost) HGRunner.debugBoost();
        else if (HGRunner.forceBoost) HGRunner.forceBoost();
      } catch (e) {}
    });
    await sleep(100);
  }
  report.shots.push(await shot(page, 'ted-164-boost.png'));

  // GH after cycles (progress beds already planted)
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(400);
  await page.evaluate(() => {
    if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
    else if (HavensGarden.enterGreenhouse) HavensGarden.enterGreenhouse('look');
  });
  await sleep(800);
  // Simulate 3 pick cycles via blooms counter bump if helpers exist
  await page.evaluate(() => {
    try {
      const ex = HavensGarden.getExtras();
      ex.ghBlooms = Math.max(ex.ghBlooms | 0, 12);
      if (HavensGarden.persist) HavensGarden.persist('gh');
    } catch (e) {}
  });
  await sleep(400);
  report.shots.push(await shot(page, 'ted-164-gh-after-3.png'));

  // Shop
  await page.evaluate(() => { if (HavensGarden.enterShop) HavensGarden.enterShop(); });
  await sleep(700);
  report.shots.push(await shot(page, 'ted-164-shop.png'));

  // Colors menu
  await page.evaluate(() => { if (HavensGarden.goTitleHome) HavensGarden.goTitleHome(); });
  await sleep(400);
  await page.evaluate(() => {
    if (HavensGarden.choosePlace) HavensGarden.choosePlace('color');
  });
  await sleep(1000);
  report.shots.push(await shot(page, 'ted-164-colors.png'));
} catch (e) {
  report.notes.push('ERR=' + (e && e.message));
  throw e;
} finally {
  await context.close();
  await browser.close();
  server.close();
  fs.writeFileSync(path.join(OUT, 'ted-164-checklist-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
