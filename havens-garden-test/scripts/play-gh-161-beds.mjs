#!/usr/bin/env node
/**
 * Ted GH phone redline play: 390×844 + tablet, fresh + progress saves,
 * ≥3 bed cycles (plant → water each → bloom → pick → next).
 * Screenshots: start, mid-cycle, after 3rd cycle.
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

const PORT = 8861;
const findings = [];
function note(msg) { findings.push(msg); console.log('[find]', msg); }

function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.webp') || p.endsWith('.png') || p.endsWith('.jpg')) return 'image/' + p.split('.').pop().replace('jpg', 'jpeg');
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
    howtoSeen: { menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1, color: 1, run: 1, butterflies: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 1 } },
    journeyDone: { run: 1, greenhouse: 1 }, cbnDone: [], cbnFill: {},
    ghBlooms: 0, ghExpandStage: 1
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
    if (el) el.remove();
    if (window.HavensGarden) {
      if (!HavensGarden.SAVE.extras) HavensGarden.SAVE.extras = {};
      HavensGarden.SAVE.extras.playerName = HavensGarden.SAVE.extras.playerName || 'Ted';
      HavensGarden.SAVE.taughtHow = 1;
      if (HavensGarden.persist) HavensGarden.persist();
      if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
      if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    }
  });
  await sleep(400);
}

async function frames(page, n = 8) {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  }
}

async function tapXY(page, x, y) {
  await page.touchscreen.tap(Math.round(x), Math.round(y));
  await sleep(120);
}

async function auditLayout(page, label) {
  const a = await page.evaluate(() => {
    const H = HavensGarden;
    const hits = H.getHits();
    const hud = H.getGhHudHits();
    const spots = (hits.spots || []).filter((s) => !s.outdoor);
    const girl = hits.sceneHaven || null;
    const tray = hud.seedTray;
    const goal = hud.goalStrip;
    const lim = H.activeGhBedLimit();
    const stage = H.getGhExpandStage();
    const beds = (H.SAVE.beds || []).slice(0, 16).map((b) => b ? (b.grown | 0) : 0);
    // Overlap among spot hit boxes
    let overlaps = 0;
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i], b = spots[j];
        const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        if (ox * oy > 8) overlaps++;
      }
    }
    const off = spots.filter((s) => s.y + s.h < 0 || s.y > innerHeight || s.x + s.w < 0 || s.x > innerWidth);
    const trayCoversGirl = !!(tray && girl &&
      tray.x < girl.x + girl.w && tray.x + tray.w > girl.x &&
      tray.y < girl.y + girl.h && tray.y + tray.h > girl.y);
    const goalOnHead = !!(goal && girl &&
      goal.x < girl.x + girl.w * 0.7 && goal.x + goal.w > girl.x + girl.w * 0.3 &&
      goal.y + goal.h > girl.y && goal.y < girl.y + girl.h * 0.35);
    const girlFrac = girl ? (girl.poseH || girl.h) / innerHeight : 0;
    return {
      lim, stage, spotN: spots.length, overlaps, offN: off.length,
      tray, goal, girlFrac: Math.round(girlFrac * 1000) / 1000,
      trayCoversGirl, goalOnHead, beds,
      guide: hud.guideArrow ? 1 : 0,
      trayLow: !!(tray && tray.y >= innerHeight * 0.55),
      H: innerHeight,
      ver: H.VER
    };
  });
  console.log('[audit:' + label + ']', JSON.stringify(a));
  if (a.lim > 8) note(label + ': activeGhBedLimit ' + a.lim + ' > 8');
  if (a.spotN > 8) note(label + ': ' + a.spotN + ' spots visible (>8)');
  if (a.overlaps > 0) note(label + ': ' + a.overlaps + ' pot hit overlaps');
  if (a.offN > 0) note(label + ': ' + a.offN + ' pots off-screen');
  if (a.trayCoversGirl) note(label + ': seed tray covers Haven');
  if (a.goalOnHead) note(label + ': counter on Haven head');
  if (a.girlFrac < 0.28 || a.girlFrac > 0.38) note(label + ': Haven height frac ' + a.girlFrac);
  if (a.tray && !a.trayLow) note(label + ': tray not at bottom (y=' + a.tray.y + ')');
  return a;
}

async function waitPlantDone(page) {
  for (let i = 0; i < 60; i++) {
    const busy = await page.evaluate(() => {
      const H = HavensGarden;
      return !!(H.SAVE && (window._hgPlantBusy
        || (typeof H.getState === 'function' && false)));
    });
    // plantAnim not exported — wait via SAVE beds change + frames
    await frames(page, 4);
    await sleep(50);
    const anim = await page.evaluate(() => {
      try { return !!(HavensGarden.SAVE && document.querySelector('canvas')); } catch (e) { return false; }
    });
    if (!anim) break;
    // Prefer: plantFly cleared when beds get a plant
    const planted = await page.evaluate(() => (HavensGarden.SAVE.beds || []).filter(Boolean).length);
    if (i > 8) break;
  }
  await sleep(400);
}

async function plantBedPair(page, indices, kind) {
  for (const idx of indices) {
    // Ensure seeds
    await page.evaluate((k) => {
      const H = HavensGarden;
      if (!H.SAVE.extras.packKinds) H.SAVE.extras.packKinds = {};
      H.SAVE.extras.packKinds[k] = Math.max(4, H.SAVE.extras.packKinds[k] | 0);
      H.SAVE.extras.seeds = Math.max(10, H.SAVE.extras.seeds | 0);
    }, kind);
    // Tap empty pot to arm tray
    let spot = await page.evaluate((i) => {
      const s = (HavensGarden.getHits().spots || []).find((p) => p.i === i && !p.outdoor);
      return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null;
    }, idx);
    if (!spot) {
      note('missing spot ' + idx + ' — API plant fallback');
      await page.evaluate(({ i, k }) => {
        HavensGarden.enterGreenhouse('plant');
        if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
        // force select
        HavensGarden.SAVE.nurseryMode = 'plant';
        if (typeof window !== 'undefined') {
          // select via doPlantAt after arming selection through seedlingSel is internal
          HavensGarden.doPlantAt(i, 0, k);
        }
      }, { i: idx, k: kind });
      await sleep(700);
      continue;
    }
    await tapXY(page, spot.x, spot.y);
    await frames(page, 6);
    // Tap seed in tray
    let seed = await page.evaluate((k) => {
      const seedlings = HavensGarden.getHits().seedlings || [];
      const s = seedlings.find((x) => x.id === k) || seedlings.find((x) => x.id && !x.next);
      return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null;
    }, kind);
    if (!seed) {
      // Tray may need a moment
      await sleep(200);
      seed = await page.evaluate((k) => {
        const seedlings = HavensGarden.getHits().seedlings || [];
        const s = seedlings.find((x) => x.id === k) || seedlings.find((x) => x.id && !x.next);
        return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null;
      }, kind);
    }
    if (seed) {
      await tapXY(page, seed.x, seed.y);
      await frames(page, 4);
    } else {
      note('no seed cell for ' + kind + ' at pot ' + idx + ' — API plant');
      await page.evaluate(({ i, k }) => HavensGarden.doPlantAt(i, 0, k), { i: idx, k: kind });
      await sleep(700);
      continue;
    }
    // Tap pot again to plant
    spot = await page.evaluate((i) => {
      const s = (HavensGarden.getHits().spots || []).find((p) => p.i === i && !p.outdoor);
      return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null;
    }, idx);
    if (spot) await tapXY(page, spot.x, spot.y);
    await sleep(750);
    // Confirm planted
    const grown = await page.evaluate((i) => {
      const b = (HavensGarden.SAVE.beds || [])[i];
      return b ? (b.grown | 0) : 0;
    }, idx);
    if (grown < 1) {
      note('touch plant failed pot ' + idx + ' — API fallback');
      await page.evaluate(({ i, k }) => HavensGarden.doPlantAt(i, 0, k), { i: idx, k: kind });
      await sleep(700);
    }
  }
}

async function waterUntilBloom(page, indices) {
  for (const idx of indices) {
    for (let sip = 0; sip < 4; sip++) {
      const done = await page.evaluate((i) => {
        const b = (HavensGarden.SAVE.beds || [])[i];
        return !!(b && (b.grown | 0) >= 3);
      }, idx);
      if (done) break;
      const spot = await page.evaluate((i) => {
        const s = (HavensGarden.getHits().spots || []).find((p) => p.i === i && !p.outdoor);
        return s ? { x: s.x + s.w / 2, y: s.y + s.h * 0.4 } : null;
      }, idx);
      if (spot) {
        await page.evaluate(() => {
          HavensGarden.SAVE.nurseryMode = 'water';
          HavensGarden.SAVE.step = 'water';
        });
        await tapXY(page, spot.x, spot.y);
        await sleep(350);
      }
      const grown = await page.evaluate((i) => {
        const b = (HavensGarden.SAVE.beds || [])[i];
        return b ? (b.grown | 0) : 0;
      }, idx);
      if (grown < 3) {
        await page.evaluate((i) => HavensGarden.doWaterAt(i, 0), idx);
        await sleep(300);
      }
    }
  }
}

async function pickBloomed(page, indices) {
  for (const idx of indices) {
    const spot = await page.evaluate((i) => {
      const s = (HavensGarden.getHits().spots || []).find((p) => p.i === i && !p.outdoor);
      return s ? { x: s.x + s.w / 2, y: s.y + s.h * 0.35 } : null;
    }, idx);
    if (spot) {
      await page.evaluate(() => {
        HavensGarden.SAVE.nurseryMode = 'ready';
        HavensGarden.SAVE.step = 'ready';
      });
      await tapXY(page, spot.x, spot.y);
      await sleep(400);
    }
    const still = await page.evaluate((i) => !!(HavensGarden.SAVE.beds || [])[i], idx);
    if (still) {
      await page.evaluate((i) => HavensGarden.clipBed(i, 0), idx);
      await sleep(200);
    }
  }
}

async function enterGh(page) {
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
  });
  await frames(page, 10);
  await sleep(300);
}

async function runCycles(page, label, shots) {
  await enterGh(page);
  let a = await auditLayout(page, label + '-start');
  if (shots.start) {
    await page.screenshot({ path: shots.start, fullPage: false });
  }
  // Bed pairs: front-left (0,1), front-right (2,3), back-left (4,5)
  const beds = [[0, 1], [2, 3], [4, 5]];
  const kinds = ['daisy', 'tulip', 'sunflower'];
  for (let c = 0; c < beds.length; c++) {
    const pair = beds[c];
    const kind = kinds[c];
    console.log('--- cycle', c + 1, 'pots', pair.join(','), kind);
    await plantBedPair(page, pair, kind);
    await frames(page, 8);
    if (c === 0 && shots.mid) {
      // Mid: after plant + one water sip on first pot
      await page.evaluate(() => {
        HavensGarden.SAVE.nurseryMode = 'water';
        HavensGarden.SAVE.step = 'water';
      });
      await page.evaluate((i) => HavensGarden.doWaterAt(i, 0), pair[0]);
      await frames(page, 8);
      await sleep(200);
      await auditLayout(page, label + '-mid');
      await page.screenshot({ path: shots.mid, fullPage: false });
    }
    await waterUntilBloom(page, pair);
    await frames(page, 6);
    await pickBloomed(page, pair);
    await frames(page, 6);
    a = await auditLayout(page, label + '-after-cycle-' + (c + 1));
  }
  if (shots.after) {
    await page.screenshot({ path: shots.after, fullPage: false });
  }
  return a;
}

async function main() {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ headless: true });

  // ---- Phone fresh ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2, hasTouch: true, isMobile: true
    });
    const page = await ctx.newPage();
    await boot(page, FRESH);
    await runCycles(page, 'phone-fresh', {
      start: path.join(OUT, 'ted-161-gh-start.png'),
      mid: path.join(OUT, 'ted-161-gh-mid.png'),
      after: path.join(OUT, 'ted-161-gh-after3.png')
    });
    await page.close();
    await ctx.close();
  }

  // ---- Phone progress save (was L3 stacked) ----
  {
    const progress = JSON.parse(JSON.stringify(FRESH));
    progress.extras.ghBlooms = 12;
    progress.extras.ghExpandStage = 3;
    progress.cycles = 4;
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2, hasTouch: true, isMobile: true
    });
    const page = await ctx.newPage();
    await boot(page, progress);
    await enterGh(page);
    // Seed mixed beds via API then verify only 8 slots + no stack
    await page.evaluate(() => {
      if (HavensGarden.debugSeedTedGreenhouseL3) HavensGarden.debugSeedTedGreenhouseL3();
      if (HavensGarden.syncGhExpandStage) HavensGarden.syncGhExpandStage();
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    });
    await frames(page, 10);
    const a = await auditLayout(page, 'phone-progress');
    await page.screenshot({ path: path.join(OUT, 'ted-161-gh-progress.png'), fullPage: false });
    if (a.spotN > 8) note('progress save still shows >8 pots');
    if ((a.goal && a.goal.have === 12 && a.goal.need === 12)) {
      note('progress counter still 12/12 lifetime — should be bloomed/pots');
    }
    // One more bed cycle on progress
    await pickBloomed(page, [0, 1]);
    await plantBedPair(page, [0, 1], 'bluebell');
    await waterUntilBloom(page, [0, 1]);
    await pickBloomed(page, [0, 1]);
    await auditLayout(page, 'phone-progress-cycled');
    await page.close();
    await ctx.close();
  }

  // ---- Tablet fresh (one full 3-cycle pass) ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 820, height: 1180 },
      deviceScaleFactor: 1, hasTouch: true, isMobile: true
    });
    const page = await ctx.newPage();
    await boot(page, FRESH);
    await runCycles(page, 'tablet-fresh', {
      start: path.join(OUT, 'ted-161-gh-tablet-start.png'),
      mid: path.join(OUT, 'ted-161-gh-tablet-mid.png'),
      after: path.join(OUT, 'ted-161-gh-tablet-after3.png')
    });
    await page.close();
    await ctx.close();
  }

  // ---- Boost check (no dark T) ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2, hasTouch: true, isMobile: true
    });
    const page = await ctx.newPage();
    await boot(page, FRESH);
    await page.evaluate(() => {
      if (HavensGarden.startRunner) {
        HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1 });
      }
    });
    await sleep(600);
    await page.evaluate(() => {
      if (window.HGRunner && HGRunner.debugForceFlight) HGRunner.debugForceFlight(6);
    });
    await sleep(500);
    await page.screenshot({ path: path.join(OUT, 'ted-161-boost.png'), fullPage: false });
    await page.close();
    await ctx.close();
  }

  await browser.close();
  server.close();
  const report = { ver: STAMP, findings, shots: [
    'ted-161-gh-start.png', 'ted-161-gh-mid.png', 'ted-161-gh-after3.png',
    'ted-161-gh-progress.png', 'ted-161-boost.png'
  ].map((n) => path.join(OUT, n)) };
  fs.writeFileSync(path.join(OUT, 'ted-161-gh-findings.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (findings.length) process.exitCode = 2;
}

main().catch((e) => { console.error(e); process.exit(1); });
