#!/usr/bin/env node
/**
 * Ted Colors art fix shots: Colors hub, level picker (Trace pick / Flower Run), achievements.
 */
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

const PORT = 8862;
function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.webp') || p.endsWith('.png') || p.endsWith('.jpg')) return 'image/' + p.split('.').pop().replace('jpg', 'jpeg');
  if (p.endsWith('.svg')) return 'image/svg+xml';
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
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 8,
  extras: {
    flowerPoints: 80, seeds: 40, playerName: 'Ted',
    packKinds: { daisy: 12, tulip: 12, sunflower: 12, bluebell: 12 },
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1 },
    bugs: { bee: 1, butterfly: 1, ladybug: 1 }, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 1 } },
    journeyDone: { run: 1, greenhouse: 1, color: 1, market: 1 }, cbnDone: ['page-16-simple-butterfly'], cbnFill: {},
    ghBlooms: 8, ghExpandStage: 1,
    marketBouquets: [{ id: 'bq1' }, { id: 'bq2' }]
  }
};

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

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
  await page.evaluate(() => {
    const el = document.getElementById('nameAsk');
    if (el) el.classList.add('hidden');
  });
  await sleep(600);
}

async function shot(page, name) {
  const cv = page.locator('#c');
  const dest = path.join(OUT, name);
  await cv.screenshot({ path: dest });
  console.log('[shot]', dest);
  return dest;
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true
});
const page = await context.newPage();
try {
  await boot(page);

  // Colors hub
  await page.evaluate(() => { HavensGarden.enterColorHub(); });
  await sleep(900);
  await shot(page, 'ted-162-colors-menu.png');

  // Trace level / subject picker
  await page.evaluate(() => {
    if (window.HGColorStudio) {
      HGColorStudio.setView(390, 844, 40, 20);
      HGColorStudio.startTracePick();
      HavensGarden.getState && null;
    }
    // Force studio state if needed
    try { HavensGarden.enterColorStudio('trace-pick'); } catch (e) {}
  });
  await sleep(1000);
  await shot(page, 'ted-162-level-picker.png');

  // Achievements / Flower Run levels
  await page.evaluate(() => { HavensGarden.enterAchievements(); });
  await sleep(800);
  await shot(page, 'ted-162-achievements.png');

  // Bonus: Market + Shop for prior Ted ask
  await page.evaluate(() => { HavensGarden.enterMarket(); });
  await sleep(800);
  await shot(page, 'ted-162-market.png');
  await page.evaluate(() => { HavensGarden.enterShop(); });
  await sleep(700);
  await shot(page, 'ted-162-shop.png');

  console.log(JSON.stringify({ ok: 1, ver: STAMP }, null, 2));
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
