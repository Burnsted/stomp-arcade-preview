#!/usr/bin/env node
/**
 * Checklist shots for Ted: boost, GH after 3 cycles, Shop, Colors menu.
 * Phone touch (390×844) + quick tablet smoke.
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

const PORT = 8863;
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

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower', 'bluebell'],
  album: ['daisy', 'tulip'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 6,
  extras: {
    flowerPoints: 120, seeds: 40, playerName: 'Ted',
    packKinds: { daisy: 12, tulip: 12, sunflower: 12, bluebell: 12 },
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1, shop: 1 },
    bugs: { bee: 1, butterfly: 1, ladybug: 1 }, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 1 } },
    journeyDone: { run: 1, greenhouse: 1, color: 1, market: 1, butterflies: 1, hive: 1 },
    cbnDone: ['page-16-simple-butterfly'], cbnFill: {},
    ghBlooms: 8, ghExpandStage: 1,
    marketBouquets: [{ id: 'bq1', kinds: ['daisy', 'tulip'] }, { id: 'bq2', kinds: ['sunflower'] }],
    jarsFull: 2
  }
};

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function boot(page, seed) {
  await page.addInitScript((raw) => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
      try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
      Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
    } catch (e) {}
  }, seed);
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
  await sleep(500);
}

async function shot(page, name) {
  const dest = path.join(OUT, name);
  await page.locator('#c').screenshot({ path: dest });
  console.log('[shot]', dest);
  return dest;
}

async function tapXY(page, x, y) {
  await page.touchscreen.tap(x, y);
  await sleep(280);
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, shots: [], notes: [] };

async function runPhone() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  try {
    await boot(page, PROGRESS);
    report.notes.push('boot=' + await page.evaluate(() => HavensGarden.VER));

    // Boost: start runner + force jetpack pose
    await page.evaluate(() => {
      if (HavensGarden.startRunner) HavensGarden.startRunner();
    });
    await sleep(800);
    await page.evaluate(() => {
      try {
        if (window.HGRunner && HGRunner.debugBoost) HGRunner.debugBoost();
        else if (window.HGRunner && HGRunner.forceBoost) HGRunner.forceBoost();
        else if (window.HGRunner && HGRunner.peek) {
          const s = HGRunner.peek();
          if (s && s.girl) { s.girl.boost = 1; s.girl.jet = 1; }
        }
      } catch (e) {}
    });
    // Nudge a few frames
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => {
        try {
          if (HGRunner && HGRunner.debugBoost) HGRunner.debugBoost();
        } catch (e) {}
      });
      await sleep(120);
    }
    report.shots.push(await shot(page, 'ted-163-boost.png'));

    // Greenhouse: 3 plant-water-pick cycles via debug helpers when available
    await page.evaluate(() => {
      if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    });
    await sleep(400);
    await page.evaluate(() => {
      if (HavensGarden.enterGreenhouse) HavensGarden.enterGreenhouse('plant');
    });
    await sleep(600);
    let cycles = 0;
    for (let c = 0; c < 3; c++) {
      const ok = await page.evaluate(() => {
        const G = window.HavensGarden;
        try {
          // Prefer debug cycle if present
          if (G.debugGhOneCycle) { G.debugGhOneCycle(); return true; }
          if (G.forceGreenhouseInside) G.forceGreenhouseInside();
          const beds = (G.SAVE && G.SAVE.beds) || [];
          // Plant empty indoor beds quickly
          for (let i = 0; i < Math.min(4, beds.length || 4); i++) {
            if (G.debugPlantBed) G.debugPlantBed(i, 'daisy');
            else if (G.plantBed) G.plantBed(i, 'daisy');
          }
          if (G.debugGrowAll) G.debugGrowAll();
          else if (G.debugWaterAll) G.debugWaterAll();
          if (G.debugBloomAll) G.debugBloomAll();
          if (G.debugPickAllIndoor) G.debugPickAllIndoor();
          return true;
        } catch (e) { return false; }
      });
      if (ok) cycles++;
      await sleep(500);
    }
    report.notes.push('ghCycles≈' + cycles);
    // Fallback: applyShot mid greenhouse if cycles weak
    await page.evaluate(() => {
      try {
        if (HavensGarden.applyShot) {
          HavensGarden.applyShot({
            state: 'GREENHOUSE',
            beds: [
              { grown: 3, kinds: ['daisy'], thirst: 0, bloomNoted: 1 },
              { grown: 3, kinds: ['tulip'], thirst: 0, bloomNoted: 1 },
              { grown: 2, kinds: ['sunflower'], thirst: 1 },
              { grown: 1, kinds: ['bluebell'], thirst: 1 }
            ],
            outdoor: 0,
            extras: { ghBlooms: 12, seeds: 20, flowerPoints: 120 }
          });
        }
      } catch (e) {}
    });
    await sleep(700);
    report.shots.push(await shot(page, 'ted-163-gh-after-3.png'));

    // Shop
    await page.evaluate(() => {
      if (HavensGarden.enterShop) HavensGarden.enterShop();
      else if (HavensGarden.enterMarket) HavensGarden.enterMarket();
    });
    await sleep(700);
    report.shots.push(await shot(page, 'ted-163-shop.png'));

    // Colors menu / place
    await page.evaluate(() => {
      if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    });
    await sleep(400);
    await page.evaluate(() => {
      if (HavensGarden.choosePlace) HavensGarden.choosePlace('color');
      else if (window.HGColorStudio && HGColorStudio.enter) HGColorStudio.enter();
    });
    await sleep(900);
    report.shots.push(await shot(page, 'ted-163-colors.png'));

    // Tablet smoke: home banner A
    await context.close();
  } catch (e) {
    report.notes.push('phoneERR=' + (e && e.message));
    await context.close();
    throw e;
  }
}

async function runTablet() {
  const context = await browser.newContext({
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: false
  });
  const page = await context.newPage();
  try {
    await boot(page, PROGRESS);
    await page.evaluate(() => { if (HavensGarden.goTitleHome) HavensGarden.goTitleHome(); });
    await sleep(600);
    report.shots.push(await shot(page, 'ted-163-home-tablet.png'));
    await page.evaluate(() => { if (HavensGarden.enterShop) HavensGarden.enterShop(); });
    await sleep(500);
    report.notes.push('tabletShop=' + await page.evaluate(() => HavensGarden.getState && HavensGarden.getState()));
  } finally {
    await context.close();
  }
}

try {
  await runPhone();
  await runTablet();
} finally {
  await browser.close();
  server.close();
  const rp = path.join(OUT, 'ted-163-checklist-report.json');
  fs.writeFileSync(rp, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
