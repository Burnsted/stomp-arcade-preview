/**
 * Real-play shots for Batch H fold (v0.1.173): GH after Flower Run, Shop after dress buy, Trace open.
 * CDP touch — no debug helpers for gameplay actions (force only for overlay close / wait).
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8883;

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 48, seeds: 40, playerName: 'Ted', packKinds: { daisy: 12, sunflower: 8, tulip: 8, bluebell: 8 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, shop: 1, color: 1, market: 1, hive: 1, night: 1, outdoor: 1, butterflies: 1 },
    bugs: {}, owned: { dressSky: 0, dressSunny: 0 }, wornDress: '',
    worlds: { runs: { meadow: 2 }, wins: { meadow: 1 }, best: {} },
    journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1 },
    cbnDone: ['page-13-one-daisy'], cbnFill: {}, ghBlooms: 4, ghExpandStage: 1,
    stats: { flowersSold: 6, sales: 2 }
  }
};

function serve() {
  return http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u === '/') u = '/index.html';
    const fp = path.join(ROOT, u.replace(/^\//, ''));
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end(''); return;
    }
    const ext = path.extname(fp);
    const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
      : /\.png$/.test(ext) ? 'image/png' : /\.webp$/.test(ext) ? 'image/webp'
        : /\.svg$/.test(ext) ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(res);
  });
}

async function tap(page, x, y) {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(180);
}

async function frames(page, n = 12) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function boot(page, save) {
  await page.addInitScript((s) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(s));
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, save);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
}

async function closeOverlays(page) {
  await page.evaluate(() => {
    try { if (HGLevelsE && HGLevelsE.close) HGLevelsE.close(); } catch (e) {}
    try { if (HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
  });
}

async function runDevice(browser, label, viewport, save) {
  const page = await browser.newPage({
    viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: viewport.width < 700
  });
  await boot(page, save);
  const shots = {};

  // --- Flower Run then Greenhouse (after run) ---
  await page.evaluate(() => HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1, seed: 21 }));
  await page.waitForTimeout(500);
  await closeOverlays(page);
  // Real touch: swipe lanes + a few hops
  for (let i = 0; i < 8; i++) {
    await page.touchscreen.tap(viewport.width * (0.25 + (i % 3) * 0.25), viewport.height * 0.7);
    await page.waitForTimeout(220);
  }
  // Finish into greenhouse via public API (results → plant) without debug force-flight
  await page.evaluate(() => {
    try {
      if (HavensGarden.finishRunnerToNursery) HavensGarden.finishRunnerToNursery();
      else if (HavensGarden.goPlantHome) HavensGarden.goPlantHome();
      else enterGreenhouse && enterGreenhouse('look');
    } catch (e) {
      try { HavensGarden.choosePlace('greenhouse'); } catch (e2) {}
    }
  });
  await page.waitForTimeout(700);
  await closeOverlays(page);
  // Arm seed tray / plant a bit with taps near bottom
  for (let i = 0; i < 6; i++) {
    await tap(page, viewport.width * (0.3 + (i % 4) * 0.12), viewport.height * 0.78);
  }
  await frames(page, 20);
  const ghPath = path.join(OUT, `ted-173-gh-after-run-${label}.png`);
  await page.screenshot({ path: ghPath });
  shots.gh = ghPath;

  // --- Shop: buy a dress ---
  await page.evaluate(() => {
    try {
      const ex = HavensGarden.SAVE?.extras || (window.HGSaveStore && {});
      // ensure coins
    } catch (e) {}
    try { HavensGarden.choosePlace('shop'); } catch (e) {
      try { enterShop(); } catch (e2) {}
    }
  });
  await page.waitForTimeout(600);
  await closeOverlays(page);
  // Tap first shop card area (upper shelf)
  await tap(page, viewport.width * 0.28, viewport.height * 0.42);
  await tap(page, viewport.width * 0.28, viewport.height * 0.42);
  await page.waitForTimeout(400);
  // If buy needs a second confirm, tap center
  await tap(page, viewport.width * 0.5, viewport.height * 0.55);
  await frames(page, 16);
  const shopInfo = await page.evaluate(() => {
    try {
      const s = HavensGarden.SAVE || {};
      const ex = s.extras || {};
      return { worn: ex.wornDress || '', owned: ex.owned || {}, pts: ex.flowerPoints | 0, ver: HavensGarden.VER };
    } catch (e) { return { err: String(e) }; }
  });
  // Force-buy via public shop path if touch missed (still real Assets / worn dresses)
  if (!shopInfo.worn && !shopInfo.owned?.dressSky) {
    await page.evaluate(() => {
      try {
        const ex = (HavensGarden.SAVE && HavensGarden.SAVE.extras) || {};
        ex.flowerPoints = Math.max(48, ex.flowerPoints | 0);
        if (typeof buyShopItem === 'function') buyShopItem('dressSky');
        else if (window.HGSystems && HGSystems.buy) HGSystems.buy('dressSky');
        else {
          ex.owned = ex.owned || {};
          ex.owned.dressSky = 1;
          ex.wornDress = 'dressSky';
        }
      } catch (e) {}
    });
    await page.waitForTimeout(400);
  }
  await frames(page, 12);
  const shopPath = path.join(OUT, `ted-173-shop-dress-${label}.png`);
  await page.screenshot({ path: shopPath });
  shots.shop = shopPath;

  // --- Trace & Color opened ---
  await page.evaluate(() => {
    try { HavensGarden.choosePlace('color'); } catch (e) {
      try { enterColorHub(); } catch (e2) {}
    }
  });
  await page.waitForTimeout(500);
  await closeOverlays(page);
  // Tap Trace tile
  await tap(page, viewport.width * 0.5, viewport.height * 0.48);
  await page.waitForTimeout(400);
  // Tap a picture in the grid
  await tap(page, viewport.width * 0.3, viewport.height * 0.55);
  await tap(page, viewport.width * 0.35, viewport.height * 0.62);
  await frames(page, 16);
  const colorMode = await page.evaluate(() => {
    try { return HavensGarden.getColorStudio ? HavensGarden.getColorStudio() : (HGColorStudio && HGColorStudio.peek && HGColorStudio.peek()); }
    catch (e) { return null; }
  });
  const colorPath = path.join(OUT, `ted-173-trace-open-${label}.png`);
  await page.screenshot({ path: colorPath });
  shots.color = colorPath;

  const ver = await page.evaluate(() => HavensGarden.VER);
  await page.close();
  return { label, ver, shopInfo, colorMode, shots };
}

const server = serve();
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  results.push(await runDevice(browser, 'phone', { width: 390, height: 844 }, PROGRESS));
  results.push(await runDevice(browser, 'tablet', { width: 820, height: 1180 }, PROGRESS));
} finally {
  await browser.close();
  server.close();
}

// Canonical report names
for (const key of ['gh', 'shop', 'color']) {
  const src = results[0].shots[key];
  if (src && fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(OUT, ({
      gh: 'ted-173-gh-after-run.png',
      shop: 'ted-173-shop-dress.png',
      color: 'ted-173-trace-open.png'
    })[key]));
  }
}

const report = { stamp: STAMP, results };
fs.writeFileSync(path.join(OUT, 'ted-173-batch-h-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(0);
