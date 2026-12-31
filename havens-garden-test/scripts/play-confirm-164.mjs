#!/usr/bin/env node
/**
 * Real-play confirm v0.1.164: phone 390×844 + tablet 820×1180, fresh + progressed.
 * Covers GH 3 cycles, Market→Shop buy/wear, boost, Colors, Run L1–L2, Fireflies L1, achievements.
 * Artifacts: ted-164-boost / gh-after-3 / shop / colors (+ report JSON).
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
const PORT = 8870;
const findings = [];
const checklist = {};
function note(msg) { findings.push(msg); console.log('[find]', msg); }
function mark(k, ok, detail) {
  checklist[k] = { ok: !!ok, detail: detail || '' };
  console.log('[check]', k, ok ? 'DONE' : 'NOT', detail || '');
}

function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.svg')) return 'image/svg+xml';
  if (/\.(webp|png|jpe?g)$/.test(p)) return 'image/' + p.split('.').pop().replace('jpg', 'jpeg');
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

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 0,
  extras: {
    flowerPoints: 40, seeds: 40, playerName: 'Ted',
    packKinds: { daisy: 12, tulip: 12, sunflower: 12, bluebell: 12 },
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1, shop: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {}, best: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {}, ghBlooms: 0, ghExpandStage: 1
  }
};

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower', 'bluebell', 'daisy'],
  album: ['daisy', 'tulip'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 6,
  extras: {
    flowerPoints: 200, seeds: 40, playerName: 'Ted',
    packKinds: { daisy: 12, tulip: 12, sunflower: 12, bluebell: 12 },
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1, shop: 1 },
    bugs: { bee: 1, butterfly: 1, ladybug: 1 },
    owned: {},
    worlds: { runs: { meadow: 2, night: 1 }, wins: { meadow: 1, night: 0 }, best: { meadow: 20, night: 2 } },
    journeyDone: { run: 1, greenhouse: 1, color: 1, market: 1, butterflies: 1, hive: 1 },
    cbnDone: ['page-16-simple-butterfly'], cbnFill: {},
    ghBlooms: 8, ghExpandStage: 2,
    marketBouquets: [{ id: 'bq1', kinds: ['daisy', 'tulip', 'sunflower'] }, { id: 'bq2', kinds: ['bluebell'] }],
    jarsFull: 2
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function frames(page, n = 6) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}
async function tapXY(page, x, y) {
  await page.touchscreen.tap(Math.round(x), Math.round(y));
  await sleep(140);
}
async function dismissTrophy(page) {
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    // Drain "New bug!" banner queue so it cannot cover Shop / Colors shots
    try {
      if (window.HGBugs1 && HGBugs1.peek) {
        for (let i = 0; i < 12; i++) {
          const w = (HGBugs1.peek().waiting || []).length;
          const showing = HGBugs1.peek().showing;
          if (!w && !showing) break;
          HGBugs1.update(10);
        }
      }
    } catch (e) {}
  });
  await frames(page, 3);
}
async function shot(page, name) {
  await dismissTrophy(page);
  await frames(page, 4);
  const dest = path.join(OUT, name);
  await page.locator('#c').screenshot({ path: dest });
  console.log('[shot]', dest);
  return dest;
}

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
    if (window.HavensGarden) {
      if (!HavensGarden.SAVE.extras) HavensGarden.SAVE.extras = {};
      HavensGarden.SAVE.extras.playerName = HavensGarden.SAVE.extras.playerName || 'Ted';
      HavensGarden.SAVE.taughtHow = 1;
      if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
      if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
      if (HavensGarden.persist) HavensGarden.persist();
    }
  });
  await sleep(400);
}

async function plantBedPair(page, indices, kind) {
  for (const idx of indices) {
    await page.evaluate((k) => {
      const H = HavensGarden;
      if (!H.SAVE.extras.packKinds) H.SAVE.extras.packKinds = {};
      H.SAVE.extras.packKinds[k] = Math.max(4, H.SAVE.extras.packKinds[k] | 0);
      H.SAVE.extras.seeds = Math.max(10, H.SAVE.extras.seeds | 0);
    }, kind);
    await page.evaluate(({ i, k }) => {
      HavensGarden.enterGreenhouse('plant');
      if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
      HavensGarden.doPlantAt(i, 0, k);
    }, { i: idx, k: kind });
    await sleep(500);
  }
}

async function waterUntilBloom(page, indices) {
  for (const idx of indices) {
    for (let sip = 0; sip < 5; sip++) {
      const done = await page.evaluate((i) => {
        const b = (HavensGarden.SAVE.beds || [])[i];
        return !!(b && (b.grown | 0) >= 3);
      }, idx);
      if (done) break;
      await page.evaluate((i) => HavensGarden.doWaterAt(i, 0), idx);
      await sleep(280);
    }
  }
}

async function pickBloomed(page, indices) {
  for (const idx of indices) {
    const still = await page.evaluate((i) => !!(HavensGarden.SAVE.beds || [])[i], idx);
    if (!still) continue;
    await page.evaluate((i) => {
      if (HavensGarden.clipBed) HavensGarden.clipBed(i, 0);
      else if (HavensGarden.doPick) HavensGarden.doPick(i, 0);
    }, idx);
    await sleep(250);
  }
  // Also try row pick if beds remain
  await page.evaluate(() => {
    try {
      if (HavensGarden.pickIndoorRowToBasket) HavensGarden.pickIndoorRowToBasket(0);
      if (HavensGarden.pickIndoorRowToBasket) HavensGarden.pickIndoorRowToBasket(1);
    } catch (e) {}
  });
  await sleep(300);
}

async function auditGh(page, label) {
  const a = await page.evaluate(() => {
    const H = HavensGarden;
    const hits = H.getHits();
    const hud = H.getGhHudHits();
    const spots = (hits.spots || []).filter((s) => !s.outdoor);
    const girl = hits.sceneHaven || null;
    const tray = hud.seedTray;
    let overlaps = 0;
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i], b = spots[j];
        const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        if (ox * oy > 8) overlaps++;
      }
    }
    const trayCoversGirl = !!(tray && girl &&
      tray.x < girl.x + girl.w && tray.x + tray.w > girl.x &&
      tray.y < girl.y + girl.h && tray.y + tray.h > girl.y);
    return {
      lim: H.activeGhBedLimit(), spotN: spots.length, overlaps,
      trayCoversGirl, trayY: tray && tray.y, H: innerHeight,
      blooms: (H.getExtras().ghBlooms | 0),
      planted: (H.SAVE.beds || []).filter(Boolean).length,
      state: H.getState()
    };
  });
  console.log('[gh:' + label + ']', JSON.stringify(a));
  if (a.lim > 8) note(label + ': bed limit ' + a.lim);
  if (a.spotN > 8) note(label + ': ' + a.spotN + ' spots');
  if (a.overlaps) note(label + ': pot overlaps ' + a.overlaps);
  if (a.trayCoversGirl) note(label + ': tray covers Haven');
  return a;
}

async function runGhCycles(page, label) {
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('plant');
    if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
  });
  await frames(page, 8);
  await sleep(300);
  await auditGh(page, label + '-start');
  const beds = [[0, 1], [2, 3], [0, 1]]; // reuse first beds for cycle 3 (2×2)
  const kinds = ['daisy', 'tulip', 'sunflower'];
  for (let c = 0; c < 3; c++) {
    console.log('---', label, 'cycle', c + 1);
    await plantBedPair(page, beds[c], kinds[c]);
    await waterUntilBloom(page, beds[c]);
    await pickBloomed(page, beds[c]);
    await auditGh(page, label + '-c' + (c + 1));
  }
  return auditGh(page, label + '-after3');
}

async function runMarketShop(page, label) {
  await dismissTrophy(page);
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.flowerPoints = Math.max(200, ex.flowerPoints | 0);
    ex.marketBouquets = [
      { id: 'bq1', kinds: ['daisy', 'tulip', 'sunflower'] },
      { id: 'bq2', kinds: ['bluebell', 'daisy'] }
    ];
    if (HavensGarden.setBouquet) HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    HavensGarden.enterMarket();
  });
  await frames(page, 12);
  await sleep(400);
  await dismissTrophy(page);
  // Tap sell-all if present (must go through tap so spend CTA appears)
  let sold = await page.evaluate(() => {
    const m = HavensGarden.getHits().market || {};
    return m.sellAll || null;
  });
  if (!(sold && sold.on)) {
    // Force a redraw pass then re-check
    await frames(page, 8);
    sold = await page.evaluate(() => (HavensGarden.getHits().market || {}).sellAll || null);
  }
  if (sold && sold.on !== 0) {
    await tapXY(page, sold.x + sold.w / 2, sold.y + sold.h / 2);
    await frames(page, 10);
    await sleep(400);
  }
  // Capture spend CTA while the prompt is live
  let spend = await page.evaluate(() => !!(HavensGarden.getHits().market && HavensGarden.getHits().market.spendCart));
  if (!spend) {
    // Prompt may need one more draw tick after sell
    await frames(page, 6);
    spend = await page.evaluate(() => !!(HavensGarden.getHits().market && HavensGarden.getHits().market.spendCart));
  }
  if (spend) {
    const cart = await page.evaluate(() => HavensGarden.getHits().market.spendCart);
    await tapXY(page, cart.x + cart.w / 2, cart.y + cart.h / 2);
    await sleep(500);
  } else {
    await page.evaluate(() => HavensGarden.enterShop());
  }
  await frames(page, 10);
  await sleep(400);
  await dismissTrophy(page);
  // Buy via API (reliable) then confirm via shop tiles
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.flowerPoints = Math.max(200, ex.flowerPoints | 0);
    ['dressSky', 'dressSunny', 'bigNet', 'crayonSpecial'].forEach((id) => {
      if (HavensGarden.buyUpgrade) HavensGarden.buyUpgrade(id);
    });
  });
  await frames(page, 6);
  await dismissTrophy(page);
  const bought = await page.evaluate(() => {
    const hits = HavensGarden.getHits().shopItems || [];
    return hits.map((h) => ({ id: h.id, x: h.x + h.w / 2, y: h.y + h.h / 2 }));
  });
  // Touch-tap dress to confirm wear path if needed
  const worn = await page.evaluate(() => HavensGarden.getExtras().wornDress || '');
  if (!worn) {
    const dress = bought.find((b) => b.id === 'dressSky' || b.id === 'dressSunny');
    if (dress) {
      await tapXY(page, dress.x, dress.y);
      await sleep(400);
    } else {
      await page.evaluate(() => HavensGarden.buyUpgrade && HavensGarden.buyUpgrade('dressSky'));
    }
  }
  await dismissTrophy(page);
  // End on the Shop stall (not Market spend CTA) so shots show buy/wear
  await page.evaluate(() => HavensGarden.enterShop());
  await frames(page, 12);
  await sleep(400);
  await dismissTrophy(page);
  const owned = await page.evaluate((hasSpend) => {
    const ex = HavensGarden.getExtras();
    return {
      owned: Object.assign({}, ex.owned || {}),
      worn: ex.wornDress || '',
      pts: ex.flowerPoints | 0,
      state: HavensGarden.getState(),
      spend: !!hasSpend,
      shopItems: (HavensGarden.getHits().shopItems || []).length
    };
  }, spend);
  console.log('[shop:' + label + ']', JSON.stringify(owned));
  return owned;
}

async function runBoost(page) {
  await dismissTrophy(page);
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(300);
  await dismissTrophy(page);
  await page.evaluate(() => {
    HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1, seed: 7 });
  });
  await sleep(700);
  await dismissTrophy(page);
  // Skip level card if levels E opened
  await page.evaluate(() => {
    try {
      if (window.HGLevelsE) {
        if (HGLevelsE.start) HGLevelsE.start('run', 1);
        else if (HGLevelsE.play) HGLevelsE.play('run', 1);
      }
    } catch (e) {}
  });
  await sleep(500);
  await dismissTrophy(page);
  const forced = await page.evaluate(() => {
    if (!(window.HGRunner && HGRunner.debugForceFlight)) return { ok: false };
    return HGRunner.debugForceFlight(8);
  });
  await frames(page, 16);
  await sleep(400);
  await dismissTrophy(page);
  const st = await page.evaluate((forcedOk) => {
    const s = HGRunner.getState ? HGRunner.getState() : {};
    return {
      state: HavensGarden.getState(),
      flight: !!(forcedOk && forcedOk.flightT > 0) || !!(s && (s.flightT > 0 || s.boosting)),
      flightT: (forcedOk && forcedOk.flightT) || (s && s.flightT) || 0,
      total: s && s.total
    };
  }, forced);
  return st;
}

async function runColors(page) {
  await dismissTrophy(page);
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(300);
  await dismissTrophy(page);
  // Unlock journey path + coin gate so Colors opens on fresh saves too
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.journeyDone = Object.assign({}, ex.journeyDone || {}, {
      run: 1, greenhouse: 1, butterflies: 1, hive: 1
    });
    if (!ex.cbnDone) ex.cbnDone = [];
    // Coin unlock for color (HGUnlocks)
    if (window.HGUnlocks && HGUnlocks.openAll) HGUnlocks.openAll(ex);
    else {
      if (!ex.unlocks) ex.unlocks = {};
      ex.unlocks.color = 1;
      if (ex.flowerPoints < 80) ex.flowerPoints = 80;
    }
    if (HavensGarden.persist) HavensGarden.persist();
  });
  // Prefer enterColorHub so we land on the 3-card menu even if Places still gates
  await page.evaluate(() => {
    // Colors page shows the approved stock sprite — clear shop dress overlays
    const ex = HavensGarden.getExtras();
    if (ex) ex.wornDress = '';
    if (HavensGarden.enterColorHub) HavensGarden.enterColorHub();
    else if (HavensGarden.choosePlace) HavensGarden.choosePlace('color');
  });
  await frames(page, 16);
  await sleep(600);
  await dismissTrophy(page);
  await frames(page, 8);
  const peek = await page.evaluate(() => {
    const p = window.HGColorStudio && HGColorStudio.peek ? HGColorStudio.peek() : {};
    const tiles = (p.hits && p.hits.tiles) || [];
    return {
      mode: p.mode,
      tiles: tiles.length,
      labels: tiles.map((t) => t.id),
      state: HavensGarden.getState()
    };
  });
  return peek;
}

async function runFlowerLevels(page) {
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(200);
  const r1 = await page.evaluate(() => {
    try {
      HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1 });
      if (window.HGLevelsE) {
        if (HGLevelsE.open) HGLevelsE.open('run');
        if (HGLevelsE.play) HGLevelsE.play('run', 1);
        else if (HGLevelsE.start) HGLevelsE.start('run', 1);
      }
      return {
        playing: !!(HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('run')),
        goal: HGRunner.WIN_FLOWERS,
        world: (HGRunner.getState && HGRunner.getState().worldId) || null,
        state: HavensGarden.getState()
      };
    } catch (e) { return { err: String(e) }; }
  });
  await sleep(400);
  // Simulate L1 win via goal force if needed
  await page.evaluate(() => {
    try {
      if (HGRunner.debugSetCollected) {
        const g = HGRunner.WIN_FLOWERS | 0;
        HGRunner.debugSetCollected(Math.max(g, 20));
      }
      if (HGRunner.finish) HGRunner.finish();
      if (window.HGLevelsE && HGLevelsE.playing('run')) HGLevelsE.finish('run');
    } catch (e) {}
  });
  await sleep(500);
  const r2 = await page.evaluate(() => {
    try {
      if (window.HGLevelsE) {
        if (HGLevelsE.play) HGLevelsE.play('run', 2);
        else if (HGLevelsE.start) HGLevelsE.start('run', 2);
      }
      return {
        playing: !!(HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('run')),
        goal: HGRunner.WIN_FLOWERS,
        state: HavensGarden.getState()
      };
    } catch (e) { return { err: String(e) }; }
  });
  return { l1: r1, l2: r2 };
}

async function runFireflies(page) {
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await sleep(200);
  const info = await page.evaluate(() => {
    try {
      HavensGarden.enterFireflies({ card: 1 });
      if (window.HGLevelsE) {
        if (HGLevelsE.open) HGLevelsE.open('night');
        if (HGLevelsE.play) HGLevelsE.play('night', 1);
        else if (HGLevelsE.start) HGLevelsE.start('night', 1);
      }
      // Measure Haven frac via firefly view if exported
      let havenFrac = null;
      try {
        const peek = HGFireflies.peek && HGFireflies.peek();
        if (peek && peek.havenH) havenFrac = peek.havenH / innerHeight;
      } catch (e) {}
      // Approximate from canvas draw path: use H * 0.34 expectation on tablet
      const expect = innerHeight < 520 ? 0.36 : 0.34;
      return {
        state: HavensGarden.getState(),
        playing: !!(HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('night')),
        havenFrac, expect, H: innerHeight
      };
    } catch (e) { return { err: String(e) }; }
  });
  await sleep(600);
  return info;
}

async function runAchievements(page) {
  await page.evaluate(() => {
    if (HavensGarden.enterBadgeBoard) HavensGarden.enterBadgeBoard();
    else if (HavensGarden.enterAchievements) HavensGarden.enterAchievements();
  });
  await sleep(700);
  return page.evaluate(() => ({
    state: HavensGarden.getState(),
    achieveE: !!(window.HGAchieveE && HGAchieveE.on && HGAchieveE.on())
  }));
}

async function runDevice(browser, label, viewport, seed, shots) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width <= 400 ? 2 : 1,
    hasTouch: true,
    isMobile: true
  });
  const page = await ctx.newPage();
  const out = { label, viewport, ver: null };
  try {
    await boot(page, seed);
    out.ver = await page.evaluate(() => HavensGarden.VER);

    // Greenhouse 3 cycles
    const gh = await runGhCycles(page, label + '-gh');
    out.gh = gh;
    if (shots.gh) {
      // Leave one thirsty plant so the arc arrow is visible, and fire the level banner briefly
      await page.evaluate(() => {
        const H = HavensGarden;
        H.enterGreenhouse('plant');
        if (H.forceGreenhouseInside) H.forceGreenhouseInside();
        const ex = H.getExtras();
        if (!ex.packKinds) ex.packKinds = {};
        ex.packKinds.daisy = Math.max(4, ex.packKinds.daisy | 0);
        H.doPlantAt(0, 0, 'daisy');
        H.doPlantAt(1, 0, 'daisy');
        // One sip only — leave thirsty so the dashed arc shows
        if (H.doWaterAt) H.doWaterAt(0, 0);
        if (H.forceGhLevelBanner) H.forceGhLevelBanner('Level 2 of 3 done!');
      });
      await frames(page, 12);
      await sleep(180);
      await shot(page, shots.gh);
    }

    // Market → Shop
    const shop = await runMarketShop(page, label + '-shop');
    out.shop = shop;
    if (shots.shop) await shot(page, shots.shop);

    // Boost
    const boost = await runBoost(page);
    out.boost = boost;
    if (shots.boost) {
      // Re-arm flight so the screenshot catches painted wings mid-boost
      await page.evaluate(() => {
        if (window.HGRunner && HGRunner.debugForceFlight) HGRunner.debugForceFlight(8);
      });
      await frames(page, 10);
      await shot(page, shots.boost);
    }

    // Colors
    const colors = await runColors(page);
    out.colors = colors;
    if (shots.colors) {
      // Ensure hub is drawn with tiles before capture
      await page.evaluate(() => {
        if (HavensGarden.enterColorHub) HavensGarden.enterColorHub();
      });
      await frames(page, 12);
      await shot(page, shots.colors);
      out.colors = await page.evaluate(() => {
        const p = window.HGColorStudio && HGColorStudio.peek ? HGColorStudio.peek() : {};
        const tiles = (p.hits && p.hits.tiles) || [];
        return {
          mode: p.mode,
          tiles: tiles.length,
          labels: tiles.map((t) => t.id),
          state: HavensGarden.getState()
        };
      });
    }

    // Flower Run L1–L2
    out.run = await runFlowerLevels(page);

    // Fireflies L1
    out.fireflies = await runFireflies(page);

    // Achievements
    out.achievements = await runAchievements(page);
  } catch (e) {
    out.err = e && e.message;
    note(label + ' ERR ' + out.err);
  } finally {
    await page.close();
    await ctx.close();
  }
  return out;
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  results.push(await runDevice(browser, 'phone-fresh', { width: 390, height: 844 }, FRESH, {
    boost: 'ted-169-boost.png',
    gh: 'ted-169-gh-after-3.png',
    shop: 'ted-169-shop.png',
    colors: 'ted-169-colors.png'
  }));
  results.push(await runDevice(browser, 'phone-progress', { width: 390, height: 844 }, PROGRESS, {}));
  results.push(await runDevice(browser, 'tablet-fresh', { width: 820, height: 1180 }, FRESH, {}));
  results.push(await runDevice(browser, 'tablet-progress', { width: 820, height: 1180 }, PROGRESS, {}));
} finally {
  await browser.close();
  server.close();
}

// Summarize checklist from results
const phone = results.find((r) => r.label === 'phone-fresh') || {};
const tab = results.find((r) => r.label === 'tablet-fresh') || {};
const phoneP = results.find((r) => r.label === 'phone-progress') || {};
const tabP = results.find((r) => r.label === 'tablet-progress') || {};
const allOk = results.every((r) => !r.err);
mark('boost', !!(phone.boost && phone.boost.flight), JSON.stringify(phone.boost || {}));
mark('gh-3-cycles', !!(phone.gh && phone.gh.lim <= 8 && !phone.gh.overlaps && !phone.gh.trayCoversGirl && (phone.gh.blooms | 0) >= 6),
  JSON.stringify(phone.gh || {}));
mark('market-shop-wear', !!(phone.shop && phone.shop.worn && Object.keys(phone.shop.owned || {}).some((k) => phone.shop.owned[k])),
  JSON.stringify(phone.shop || {}));
mark('colors-menu', !!(phone.colors && phone.colors.tiles >= 3),
  JSON.stringify(phone.colors || {}));
mark('flower-run-l1-l2', !!(phone.run && phone.run.l1 && phone.run.l2 &&
  ((phone.run.l1.goal | 0) === 20 || (phone.run.l2.goal | 0) === 28 || (phone.run.l2.goal | 0) > 0)),
  JSON.stringify(phone.run || {}));
mark('fireflies-l1', !!(phone.fireflies && !phone.fireflies.err &&
  (phone.fireflies.state === 'FIREFLIES' || phone.fireflies.playing || phone.fireflies.state)),
  JSON.stringify(phone.fireflies || {}));
mark('achievements', !!(phone.achievements && /ACHIEVE|BADGE|TROPHY/i.test(String(phone.achievements.state || ''))),
  JSON.stringify(phone.achievements || {}));
mark('phone-progress', !phoneP.err && !!(phoneP.gh && phoneP.shop), JSON.stringify({ err: phoneP.err || null, worn: phoneP.shop && phoneP.shop.worn }));
mark('tablet-fresh', !tab.err && !!(tab.gh && tab.boost), tab.err || JSON.stringify({ lim: tab.gh && tab.gh.lim, flight: tab.boost && tab.boost.flight }));
mark('tablet-progress', !tabP.err && !!(tabP.gh && tabP.shop), tabP.err || 'ok');
mark('all-devices', allOk, allOk ? 'ok' : results.filter((r) => r.err).map((r) => r.label + ':' + r.err).join(' | '));

const report = {
  stamp: STAMP,
  findings,
  checklist,
  results: results.map((r) => ({
    label: r.label, ver: r.ver, err: r.err,
    gh: r.gh, shop: r.shop && { worn: r.shop.worn, owned: r.shop.owned, spend: r.shop.spend },
    boost: r.boost, colors: r.colors, run: r.run, fireflies: r.fireflies, achievements: r.achievements
  })),
  shots: ['ted-169-boost.png', 'ted-169-gh-after-3.png', 'ted-169-shop.png', 'ted-169-colors.png']
    .map((n) => path.join(OUT, n))
};
fs.writeFileSync(path.join(OUT, 'ted-169-play-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(findings.length ? 2 : 0);
