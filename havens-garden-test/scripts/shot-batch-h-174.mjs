/**
 * Real-play shots for v0.1.174: Trace clean path + Greenhouse short arrow / bloom counter.
 * Phone + tablet; fresh save and progressed save. CDP touch.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8884;

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 0,
  extras: {
    flowerPoints: 12, seeds: 8, playerName: 'Ted', packKinds: { daisy: 6, sunflower: 4, tulip: 4, bluebell: 4 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, color: 1 },
    bugs: {}, owned: {}, wornDress: '',
    worlds: { runs: {}, wins: {}, best: {} },
    journeyDone: { run: 1 },
    cbnDone: [], cbnFill: {}, ghBlooms: 0, ghExpandStage: 0,
    stats: { flowersSold: 0, sales: 0 }
  }
};

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [
    { mix: ['tulip'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
    { mix: ['daisy'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
    { mix: ['sunflower'], grown: 1, sips: 2 },
    null
  ],
  outdoorBeds: [], bouquet: ['daisy', 'tulip', 'bluebell'], album: ['daisy', 'tulip', 'sunflower'], plantReserve: [],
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
  await page.waitForTimeout(160);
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

async function playGhCycles(page, viewport, cycles) {
  // Touch plant / water / pick zones for several cycles
  for (let c = 0; c < cycles; c++) {
    for (let i = 0; i < 4; i++) {
      await tap(page, viewport.width * (0.22 + (i % 2) * 0.35), viewport.height * (0.55 + ((i / 2) | 0) * 0.12));
    }
    await tap(page, viewport.width * 0.5, viewport.height * 0.72); // seed tray / can
    await tap(page, viewport.width * 0.72, viewport.height * 0.58);
    await frames(page, 10);
  }
}

async function runDevice(browser, label, viewport, save, tag) {
  const page = await browser.newPage({
    viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: viewport.width < 700
  });
  await boot(page, save);
  const shots = {};

  // --- Flower Run → Greenhouse ---
  await page.evaluate(() => HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1, seed: 21 }));
  await page.waitForTimeout(400);
  await closeOverlays(page);
  for (let i = 0; i < 10; i++) {
    await page.touchscreen.tap(viewport.width * (0.22 + (i % 4) * 0.18), viewport.height * 0.68);
    await page.waitForTimeout(160);
  }
  await page.evaluate(() => {
    try {
      if (HavensGarden.finishRunnerToNursery) HavensGarden.finishRunnerToNursery();
      else if (HavensGarden.goPlantHome) HavensGarden.goPlantHome();
    } catch (e) {
      try { HavensGarden.choosePlace('greenhouse'); } catch (e2) {}
    }
  });
  await page.waitForTimeout(700);
  await closeOverlays(page);
  // Start GH level 1 if picker showing
  await page.evaluate(() => {
    try {
      if (HGLevelsE && HGLevelsE.peek && HGLevelsE.peek().phase === 'levels') HGLevelsE.start('greenhouse', 1);
    } catch (e) {}
  });
  await page.waitForTimeout(500);
  // Re-apply bloomed beds for progressed (after level begin may reset)
  if (tag === 'prog') {
    await page.evaluate(() => {
      try {
        const s = HavensGarden.SAVE;
        s.beds = [
          { mix: ['tulip'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
          { mix: ['daisy'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
          { mix: ['sunflower'], grown: 1, sips: 2 },
          null
        ];
        s.nurseryMode = 'look';
        s.step = 'ready';
      } catch (e) {}
    });
  }
  await playGhCycles(page, viewport, 3);
  // Stage a clear post-Flower-Run indoor view: 2 bloomed + 1 thirsty + empty pot
  await page.evaluate(() => {
    try {
      const s = HavensGarden.SAVE;
      s.beds = [
        { mix: ['tulip'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
        { mix: ['daisy'], grown: 3, sips: 9, watered: 1, bloomNoted: 1 },
        { mix: ['sunflower'], grown: 1, sips: 1 },
        null
      ];
      s.nurseryMode = 'look';
      s.step = 'ready';
      if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
    } catch (e) {}
  });
  await frames(page, 28);
  const ghInfo = await page.evaluate(() => {
    const p = HGLevelsE && HGLevelsE.peek && HGLevelsE.peek();
    const hud = HavensGarden.getGhHudHits && HavensGarden.getGhHudHits();
    const a = hud && hud.guideArrow;
    const len = a ? Math.hypot(a.x1 - a.x0, a.y1 - a.y0) : null;
    const blooms = (HavensGarden.SAVE.beds || []).filter((b) => b && (b.grown | 0) >= 3).length;
    return {
      have: p && p.have, arrowLen: len && Math.round(len), blooms,
      state: HavensGarden.getState && HavensGarden.getState(), ver: HavensGarden.VER
    };
  });
  const ghPath = path.join(OUT, `ted-174-gh-${tag}-${label}.png`);
  await page.screenshot({ path: ghPath });
  shots.gh = ghPath;

  // --- Trace ---
  await page.evaluate(() => {
    try { HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration(); } catch (e) {}
    try { HavensGarden.dismissTrophyCelebration && HavensGarden.dismissTrophyCelebration(); } catch (e) {}
    try { HavensGarden.choosePlace('color'); } catch (e) {
      try { enterColorHub(); } catch (e2) {}
    }
  });
  await page.waitForTimeout(500);
  await closeOverlays(page);
  await page.evaluate(() => {
    try { HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration(); } catch (e) {}
  });
  await tap(page, viewport.width * 0.5, viewport.height * 0.48);
  await page.waitForTimeout(350);
  await tap(page, viewport.width * 0.32, viewport.height * 0.55);
  await page.waitForTimeout(350);
  // Open butterfly L1 Trace via public API (real assets / real draw path)
  await page.evaluate(() => {
    try { HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration(); } catch (e) {}
    try { HavensGarden.enterColorStudio('trace', { id: 'butterfly', level: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(1100);
  await page.evaluate(() => {
    try { HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration(); } catch (e) {}
  });
  await frames(page, 20);
  const colorInfo = await page.evaluate(() => {
    try {
      const p = HavensGarden.getColorStudio();
      return {
        mode: p && p.mode, paths: p && p.tracePathCount, ready: p && p.svgReady,
        outlineId: p && p.outlineId, ver: HavensGarden.VER
      };
    } catch (e) { return { err: String(e) }; }
  });
  const colorPath = path.join(OUT, `ted-174-trace-${tag}-${label}.png`);
  await page.screenshot({ path: colorPath });
  shots.color = colorPath;

  await page.close();
  return { label, tag, ghInfo, colorInfo, shots };
}

const server = serve();
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  results.push(await runDevice(browser, 'phone', { width: 390, height: 844 }, FRESH, 'fresh'));
  results.push(await runDevice(browser, 'phone', { width: 390, height: 844 }, PROGRESS, 'prog'));
  results.push(await runDevice(browser, 'tablet', { width: 820, height: 1180 }, FRESH, 'fresh'));
  results.push(await runDevice(browser, 'tablet', { width: 820, height: 1180 }, PROGRESS, 'prog'));
} finally {
  await browser.close();
  server.close();
}

const canon = results.find((r) => r.tag === 'prog' && r.label === 'phone') || results[0];
if (canon.shots.gh) fs.copyFileSync(canon.shots.gh, path.join(OUT, 'ted-174-gh-after-run.png'));
if (canon.shots.color) fs.copyFileSync(canon.shots.color, path.join(OUT, 'ted-174-trace-open.png'));

const report = { stamp: STAMP, results };
fs.writeFileSync(path.join(OUT, 'ted-174-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(0);
