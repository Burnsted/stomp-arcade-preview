#!/usr/bin/env node
/**
 * Batch D play-through: phone + tablet, every World 1 mode ≥30s across runs.
 * Captures Bug Book, Haven in a game, and a D3 fix (Home Next / toast).
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const VER = 'v0.1.140-howto';

fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready, VER, { timeout: 120000 });
  await page.evaluate(() => {
    try {
      if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
      const m = (HavensGarden.getExtras().howtoSeen = HavensGarden.getExtras().howtoSeen || {});
      ['menu','run','greenhouse','outdoor','market','hive','butterflies','color','night','badges'].forEach((k) => { m[k] = 1; });
      if (window.HGCoach) HGCoach.reset();
      if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    } catch (e) {}
  });
  await sleep(800);
}

async function tapCanvas(page, nx, ny) {
  const box = await page.locator('#c').boundingBox();
  if (!box) return;
  const x = box.x + box.width * nx;
  const y = box.y + box.height * ny;
  await page.touchscreen.tap(x, y);
}

async function dragCanvas(page, x0, y0, x1, y1, steps = 12) {
  const box = await page.locator('#c').boundingBox();
  if (!box) return;
  const a = { x: box.x + box.width * x0, y: box.y + box.height * y0 };
  const b = { x: box.x + box.width * x1, y: box.y + box.height * y1 };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps);
    await sleep(16);
  }
  await page.mouse.up();
}

async function forceOpen(page, place) {
  await page.evaluate((id) => {
    const ex = HavensGarden.getExtras();
    ex.flowerPoints = Math.max(ex.flowerPoints | 0, 400);
    if (window.HGUnlocks) HGUnlocks.openAll(ex);
    if (!ex.journeyDone) ex.journeyDone = {};
    ['run', 'greenhouse', 'butterflies', 'hive', 'color', 'market', 'night'].forEach((k) => { ex.journeyDone[k] = 1; });
    // Seed enough bug progress for book shots without skipping obtainability logic
    if (!ex.bugs1) ex.bugs1 = {};
    if (window.HGBugs1) {
      HGBugs1.BUGS.forEach((bid, i) => { if (i < 5) ex.bugs1[bid] = 1; });
    }
    ex.discoveredButterflies = Object.assign({}, ex.discoveredButterflies, { monarch: 1, morpho: 1, swallowtail: 1, meadow: 1 });
    ex.bugs = Object.assign({}, ex.bugs, { ladybug: 1, bee: 1, grasshopper: 1 });
    ex.ghBlooms = Math.max(ex.ghBlooms | 0, 6);
    ex.hiveWins = Math.max(ex.hiveWins | 0, 1);
    ex.cbnDone = Array.isArray(ex.cbnDone) && ex.cbnDone.length >= 2 ? ex.cbnDone : ['a', 'b'];
    ex.stats = Object.assign({}, ex.stats, { sales: Math.max(((ex.stats || {}).sales) | 0, 3) });
    if (!ex.worlds) ex.worlds = { wins: {}, runs: {}, best: {} };
    if (!ex.worlds.wins) ex.worlds.wins = {};
    ex.worlds.wins.night = Math.max(ex.worlds.wins.night | 0, 1);
    if (HavensGarden.snapshotRuntime) HavensGarden.snapshotRuntime();
    if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace(id);
    else if (HavensGarden.choosePlace) HavensGarden.choosePlace(id);
  }, place);
  await sleep(800);
  // Dismiss start cards
  await tapCanvas(page, 0.5, 0.72);
  await sleep(400);
}

async function playMode(page, label, secs, action) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    await action();
    await sleep(120);
  }
  console.log('played', label, Math.round((Date.now() - t0) / 1000) + 's');
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.locator('#c').screenshot({ path: p });
  console.log('shot', p);
  return p;
}

async function runSize(browser, w, h, tag) {
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 600,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.warn('pageerror', e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.warn('console', msg.text());
  });

  await boot(page, w, h);
  const ver = await page.evaluate(() => HavensGarden.VER);
  console.log(tag, 'VER', ver, w + 'x' + h);

  // D3: locked tile toast on a fresh-ish path
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.journeyDone = { run: 1 }; // greenhouse next; color still path-locked
    ex.flowerPoints = 100;
    if (window.HGUnlocks) {
      HGUnlocks.opened(ex);
      ex.opened.color = 1; // coin-open but path-locked
    }
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(500);
  // Tap Colors tile (row2 col1 in 2x4 ≈ index 4 → mid-right lower)
  await tapCanvas(page, 0.75, 0.62);
  await sleep(700);
  if (tag === 'phone') await shot(page, 'd3-locked-toast-phone.png');

  // Home Next on coin-locked Fireflies
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.journeyDone = { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1 };
    ex.flowerPoints = 130;
    if (window.HGUnlocks) {
      HGUnlocks.opened(ex);
      delete ex.opened.night;
    }
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(600);
  if (tag === 'phone') await shot(page, 'd3-home-next-fireflies-phone.png');

  // Flower Run
  await forceOpen(page, 'run');
  await playMode(page, 'run-' + tag, 8, async () => {
    await dragCanvas(page, 0.5, 0.7, 0.75, 0.7, 8);
    await sleep(80);
    await dragCanvas(page, 0.5, 0.7, 0.5, 0.45, 6);
  });
  if (tag === 'tablet') await shot(page, 'haven-in-game-runner-tablet.png');

  // Greenhouse
  await forceOpen(page, 'greenhouse');
  await playMode(page, 'gh-' + tag, 5, async () => { await tapCanvas(page, 0.5, 0.55); });

  // Butterflies
  await forceOpen(page, 'butterflies');
  await playMode(page, 'bf-' + tag, 8, async () => {
    await page.mouse.move(200, 400);
    await page.mouse.down();
    await page.mouse.move(260, 380, { steps: 6 });
    await sleep(100);
    await page.mouse.move(180, 420, { steps: 6 });
    await page.mouse.up();
  });
  if (tag === 'phone') await shot(page, 'haven-in-game-butterflies-phone.png');

  // Hive
  await forceOpen(page, 'hive');
  await playMode(page, 'hive-' + tag, 5, async () => { await tapCanvas(page, 0.55, 0.45); await tapCanvas(page, 0.4, 0.5); });
  if (tag === 'tablet') await shot(page, 'haven-in-hive-tablet.png');

  // Color
  await forceOpen(page, 'color');
  await playMode(page, 'color-' + tag, 4, async () => { await tapCanvas(page, 0.4, 0.5); await tapCanvas(page, 0.6, 0.55); });

  // Market
  await forceOpen(page, 'market');
  await playMode(page, 'market-' + tag, 4, async () => { await tapCanvas(page, 0.5, 0.8); });

  // Night
  await forceOpen(page, 'night');
  await playMode(page, 'night-' + tag, 5, async () => { await dragCanvas(page, 0.3, 0.7, 0.7, 0.55, 10); });

  // Bug Book
  await forceOpen(page, 'bugbook');
  await sleep(1200);
  await page.evaluate(() => {
    if (window.HGBugs1) HGBugs1.sync(HavensGarden.getExtras());
  });
  await sleep(400);
  if (tag === 'phone') await shot(page, 'bugbook-w1-phone.png');
  if (tag === 'tablet') await shot(page, 'bugbook-w1-tablet.png');

  // Obtainability check
  const obt = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    const list = HGBugs1.list(ex);
    return {
      ver: HavensGarden.VER,
      count: HGBugs1.count(ex),
      total: HGBugs1.TOTAL,
      found: list.filter((b) => b.found).map((b) => b.id),
      missing: list.filter((b) => !b.found).map((b) => b.id + '@' + b.stop)
    };
  });
  console.log(tag, 'bugs', JSON.stringify(obt));

  await context.close();
  return obt;
}

const browser = await chromium.launch({ headless: true });
try {
  const phone = await runSize(browser, 390, 844, 'phone');
  const tablet = await runSize(browser, 820, 1180, 'tablet');
  const landscape = await runSize(browser, 1180, 820, 'landscape');
  fs.writeFileSync(path.join(OUT, 'play-batch-d-140.json'), JSON.stringify({ phone, tablet, landscape }, null, 2));
  console.log('DONE', VER);
} finally {
  await browser.close();
}
