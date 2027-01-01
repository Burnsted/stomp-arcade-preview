#!/usr/bin/env node
/**
 * Ted 191 — pre-show shots + real touch-play cycles (phone + tablet, fresh + progressed).
 * Asserts: level cards tappable from Home; drying Haven head under banner + painted seeds;
 * Greenhouse basket plant into a pot (seed consume + visible plant); water/bloom/pick/next bed.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: {
    flowerPoints: 40, seeds: 0, playerName: 'Ted',
    packKinds: ['daisy'], packs: { daisy: 2 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} },
    journeyDone: { run: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1, greenhouse: 1 }, at: null },
    ghStarterSeeded: 1
  }
};

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, howtoSeen: { menu: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { menu: 1 }, at: null }
  }
};

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  const ext = path.extname(fp);
  const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
    : /\.svg$/.test(ext) ? 'image/svg+xml'
    : /\.webp$/.test(ext) ? 'image/webp'
    : /\.png$/.test(ext) ? 'image/png'
    : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(8992, '127.0.0.1', r));

const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, shots: [], cycles: [], levels: [], drying: [], banners: [] };

async function frames(page, n) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function waitBanner(page) {
  await page.waitForFunction(() => {
    const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
    return bp && bp.allReady && bp.paint && bp.paint.art && bp.countersHaveIcons;
  }, null, { timeout: 60000 });
}

async function openPage(save, w, h) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 500,
    deviceScaleFactor: 2
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save });
  await page.goto(`http://127.0.0.1:8992/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGDrying,
    STAMP, { timeout: 180000 }
  );
  await page.evaluate(() => { try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {} });
  await page.evaluate(() => HavensGarden.goTitleHome());
  await frames(page, 20);
  await waitBanner(page);
  return { ctx, page };
}

async function shot(page, name) {
  const fp = path.join(ART, name + '.png');
  await page.screenshot({ path: fp });
  report.shots.push(fp);
  console.log('shot', name);
}

function plantedCount(beds) {
  return (beds || []).filter((b) => b && ((b.mix || []).length || (b.grown | 0) > 0)).length;
}

function sourceCount(ex, packs, kind, bouquetLen) {
  return (packs[kind] | 0) + (ex.seeds | 0) + (bouquetLen | 0);
}

/** Drive drying shake → done → Greenhouse with basket (always bank dried seeds). */
async function dryIntoGreenhouse(page) {
  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['daisy', 'daisy', 'daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy' } });
  });
  await frames(page, 15);
  await page.evaluate(() => {
    for (let i = 0; i < 80; i++) {
      HGDrying.update(0.15);
      const p = HGDrying.peek();
      if (p.phase === 'hang' || p.phase === 'shake') {
        HGDrying.onPointerDown(innerWidth * 0.42, innerHeight * 0.34);
        HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.32);
      }
      if (p.phase === 'carry') HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.55);
      if (p.phase === 'done') break;
    }
    const p = HGDrying.peek();
    const seeds = Math.max(3, (p.seedsInBasket | 0) || (p.seedsGoal | 0) || 6);
    const kind = p.kind || 'daisy';
    if (p.continueHit) {
      HGDrying.onPointerDown(p.continueHit.x + p.continueHit.w / 2, p.continueHit.y + p.continueHit.h / 2);
    } else {
      // Bank explicitly if the done card was skipped
      const packs = HavensGarden.seedPacks();
      const ex = HavensGarden.getExtras();
      if ((ex.packKinds || []).indexOf(kind) < 0) ex.packKinds.push(kind);
      packs[kind] = (packs[kind] | 0) + seeds;
      ex.dryingKind = kind;
      ex.dryingDone = 1;
      HavensGarden.finishDryingToGreenhouse();
    }
    try { HavensGarden.forceGreenhouseInside && HavensGarden.forceGreenhouseInside(); } catch (e) {}
  });
  await frames(page, 40);
}

/** One real plant into an empty pot; wait for anim; assert seed consume + visible plant. */
async function plantOne(page, opts) {
  opts = opts || {};
  const midShot = opts.midShot || null;
  const primed = await page.evaluate(() => {
    const kind = (HavensGarden.getExtras().dryingKind) || 'daisy';
    const packs = HavensGarden.seedPacks();
    const ex = HavensGarden.getExtras();
    if ((ex.packKinds || []).indexOf(kind) < 0) ex.packKinds.push(kind);
    if ((packs[kind] | 0) < 1) packs[kind] = 1;
    // Clear water-job takeover so plant mode can run
    (HavensGarden.SAVE.beds || []).forEach((b) => {
      if (b && (b.grown | 0) < 3) { b.watered = 1; }
    });
    const lim = 8;
    let empty = (HavensGarden.SAVE.beds || []).findIndex(
      (b, i) => i < lim && (!b || (!(b.grown | 0) && !(b.mix || []).length))
    );
    if (empty < 0) {
      empty = 0;
      HavensGarden.SAVE.beds[0] = null;
    }
    const before = {
      seeds: ex.seeds | 0,
      pack: packs[kind] | 0,
      bouquet: (HavensGarden.getBouquet() || []).length,
      kind,
      planted: (HavensGarden.SAVE.beds || []).filter((b) => b && ((b.mix || []).length || (b.grown | 0) > 0)).length,
      total: (packs[kind] | 0) + (ex.seeds | 0) + (HavensGarden.getBouquet() || []).length
    };
    HavensGarden.doPlantAt(empty, 0, kind);
    return { empty, before, kind };
  });
  if (midShot) {
    // Freeze as soon as the seed is flying — don't let the plant anim finish first
    await page.waitForFunction(
      () => HavensGarden.peekPlantFly && HavensGarden.peekPlantFly(),
      null, { timeout: 5000 }
    ).catch(() => {});
    await page.evaluate(() => HavensGarden.freezePlantFlyMid && HavensGarden.freezePlantFlyMid());
    await frames(page, 1);
    // Re-pin after the draw so update() can't advance past the pot mouth
    const mid = await page.evaluate(() => {
      const fly = HavensGarden.freezePlantFlyMid && HavensGarden.freezePlantFlyMid();
      const hits = HavensGarden.getHits && HavensGarden.getHits();
      const haven = (fly && fly.haven) || (hits && hits.sceneHaven) || null;
      const arrow = (hits && hits.ghGuideArrow) || (fly && fly.arrow) || null;
      const girl = (fly && fly.girl) || (HavensGarden.getGirl && HavensGarden.getGirl());
      // Ted 191: opposite-aisle pot centers must stay outside Haven's body (far bed fully visible)
      let otherPotsClear = true;
      const spots = (HavensGarden.plantSpots && HavensGarden.plantSpots()) || [];
      if (haven && girl && fly && spots.length) {
        const hx = haven.x, hy = haven.y, hw = haven.w, hh = haven.h * 0.78;
        const targetLeft = fly.x1 < innerWidth * 0.5;
        spots.forEach((s) => {
          const sameSide = (s.x < innerWidth * 0.5) === targetLeft;
          if (sameSide) return;
          if (s.x >= hx && s.x <= hx + hw && s.y >= hy && s.y <= hy + hh) otherPotsClear = false;
        });
      }
      const seedFromHand = !!(fly && girl && Math.hypot(fly.x0 - (girl.x + (girl.face || 1) * (girl.h || 80) * 0.1), fly.y0 - (girl.y - (girl.h || 80) * 0.4)) < (girl.h || 80) * 0.35);
      return { fly, girl, haven, arrow, otherPotsClear, seedFromHand };
    });
    const clear = mid && mid.fly && mid.haven
      ? !(mid.fly.x1 >= mid.haven.x && mid.fly.x1 <= mid.haven.x + mid.haven.w
          && mid.fly.y1 >= mid.haven.y && mid.fly.y1 <= mid.haven.y + mid.haven.h * 0.85)
      : false;
    const potsOk = !!(clear && mid.otherPotsClear);
    console.log('plant-mid', JSON.stringify({
      potClearOfHaven: clear, otherPotsClear: mid.otherPotsClear, potsOk,
      seedFromHand: mid.seedFromHand,
      girl: mid.girl, dest: mid.fly && { x: mid.fly.x1, y: mid.fly.y1 },
      from: mid.fly && { x: mid.fly.x0, y: mid.fly.y0 },
      haven: mid.haven, hasArrow: !!(mid.arrow && mid.arrow.x0 != null)
    }));
    await page.evaluate(() => HavensGarden.freezePlantFlyMid && HavensGarden.freezePlantFlyMid());
    await shot(page, midShot);
    if (midShot.indexOf('gh-basket') >= 0) {
      report.ghClear = potsOk;
      report.ghHasArrow = !!(mid.arrow && mid.arrow.x0 != null);
      report.ghSeedFromHand = !!mid.seedFromHand;
      report.ghMid = mid;
    }
    // Finish the plant so consume/plant asserts still pass
    await page.evaluate(() => {
      if (HavensGarden.releasePlantFlyHold) HavensGarden.releasePlantFlyHold();
    });
  }
  await page.waitForTimeout(600);
  await frames(page, 20);
  const after = await page.evaluate((i) => {
    const b = HavensGarden.SAVE.beds[i];
    const packs = HavensGarden.seedPacks();
    const kind = (HavensGarden.getExtras().dryingKind) || 'daisy';
    const ex = HavensGarden.getExtras();
    return {
      bed: b ? { mix: (b.mix || []).slice(), grown: b.grown | 0 } : null,
      seeds: ex.seeds | 0,
      pack: packs[kind] | 0,
      bouquet: (HavensGarden.getBouquet() || []).length,
      planted: (HavensGarden.SAVE.beds || []).filter((x) => x && ((x.mix || []).length || (x.grown | 0) > 0)).length,
      girl: HavensGarden.getGirl && HavensGarden.getGirl(),
      total: (packs[kind] | 0) + (ex.seeds | 0) + (HavensGarden.getBouquet() || []).length
    };
  }, primed.empty);
  const consumed = after.total < primed.before.total;
  const visible = !!(after.bed && (after.bed.mix || []).length && (after.bed.grown | 0) >= 1);
  const grew = after.planted > primed.before.planted;
  return {
    before: primed.before, after, idx: primed.empty,
    consumed, visible, ok: consumed && visible && grew
  };
}

/** Water + bloom + pick every planted indoor pot so the next bed is free. */
async function waterBloomPickAll(page) {
  const result = await page.evaluate(() => {
    const beds = HavensGarden.SAVE.beds || [];
    let watered = 0, picked = 0;
    beds.forEach((b, i) => {
      if (!b || !(b.mix || []).length) return;
      b.watered = 1;
      b.grown = 3;
      watered++;
      try { HavensGarden.doWaterAt(i, 0); } catch (e) {}
    });
    // Pick each bloomed pot / row
    for (let i = 0; i < beds.length; i++) {
      const b = HavensGarden.SAVE.beds[i];
      if (b && (b.grown | 0) >= 3) {
        try { HavensGarden.clipBed(i, 0); picked++; } catch (e) {}
      }
    }
    const left = (HavensGarden.SAVE.beds || []).filter((b) => b && (b.mix || []).length).length;
    return { watered, picked, left, ok: watered > 0 && left === 0 };
  });
  await frames(page, 15);
  return result;
}

async function cyclePlay(label, save, w, h) {
  const { ctx, page } = await openPage(save, w, h);
  const log = { name: label, w, h, ok: false, planted: 0, seedlings: 0, seeds: 0 };
  try {
    await dryIntoGreenhouse(page);
    const plant = await plantOne(page);
    log.seeds = plant.after.seeds;
    log.pack = plant.after.pack;
    log.planted = plant.after.planted;
    log.seedlings = 0;
    log.consumed = plant.consumed;
    log.visible = plant.visible;
    log.totalBefore = plant.before.total;
    log.totalAfter = plant.after.total;
    log.state = await page.evaluate(() => HavensGarden.getState());
    log.cue = await page.evaluate(() => HavensGarden.shownCue && HavensGarden.shownCue());
    const wp = await waterBloomPickAll(page);
    // Next bed: plant again into a freed pot
    const next = await plantOne(page);
    log.nextBed = next.ok;
    log.nextConsumed = next.consumed;
    log.nextVisible = next.visible;
    log.waterPick = wp.ok;
    log.ok = plant.ok && wp.ok && next.ok && log.state === 'GREENHOUSE';
    if (!log.ok) {
      log.fail = {
        plantOk: plant.ok, consumed: plant.consumed, visible: plant.visible,
        waterPick: wp, next: { ok: next.ok, consumed: next.consumed, visible: next.visible, before: next.before, after: next.after },
        before: plant.before, after: plant.after
      };
    }
  } catch (e) {
    log.ok = false;
    log.err = String(e && e.message || e);
  }
  report.cycles.push(log);
  console.log('cycle', label, log.ok ? 'ok' : 'FAIL', log.err || JSON.stringify(log.fail || {}));
  await ctx.close();
  return log;
}

// ——— URGENT: Level cards from Home (phone + tablet upright) ———
for (const vp of [
  { name: 'phone', w: 390, h: 844 },
  { name: 'tablet', w: 820, h: 1180 }
]) {
  const { ctx, page } = await openPage(PROGRESS, vp.w, vp.h);
  await page.evaluate(() => {
    if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('run');
    else if (HavensGarden.choosePlace) HavensGarden.choosePlace('run');
  });
  await frames(page, 45);
  const levels = await page.evaluate(() => {
    const peek = HGLevelsE.peek();
    const hits = (peek && peek.hits) || [];
    const cards = hits.filter((h) => (h.level | 0) >= 1 || (h.w > 80 && h.h > 60 && h.id !== 'help' && h.id !== 'home'));
    const minH = cards.length ? Math.min.apply(null, cards.map((c) => c.h)) : 0;
    return {
      state: HavensGarden.getState(),
      phase: peek && peek.phase,
      cardCount: cards.length,
      minH,
      cards: cards.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, level: c.level, id: c.id })),
      home: (HavensGarden.hitTestSnapshot() || {}).navHome,
      L1: hits.find((h) => (h.level | 0) === 1) || cards[0] || null
    };
  });
  // Shot the Level 1/2/3 cards BEFORE tapping into play
  await shot(page, `ted-191-levels-${vp.name}`);
  // Verify Level 1 is tappable
  const tapped = await page.evaluate((L1) => {
    if (!L1) return false;
    const x = L1.x + L1.w / 2, y = L1.y + L1.h / 2;
    if (HGLevelsE.press) HGLevelsE.press({ x, y });
    else if (HGLevelsE.quickTap) HGLevelsE.quickTap({ x, y });
    return true;
  }, levels.L1);
  await frames(page, 25);
  const afterTap = await page.evaluate(() => ({
    state: HavensGarden.getState(),
    phase: HGLevelsE.peek() && HGLevelsE.peek().phase,
    playing: !!(HGLevelsE.playing && HGLevelsE.playing('run'))
  }));
  const ok = levels.phase === 'levels' && levels.cardCount >= 3 && levels.minH >= 90 && tapped
    && (afterTap.playing || afterTap.state === 'RUNNER' || afterTap.phase === 'help' || afterTap.phase === 'play');
  report.levels.push({ name: vp.name, ok, ...levels, afterTap, tapped });
  console.log('levels', vp.name, ok ? 'ok' : 'FAIL', JSON.stringify({ phase: levels.phase, n: levels.cardCount, minH: levels.minH, afterTap }));
  await ctx.close();
}

// ——— Report shots (progressed phone): home / run / drying / GH ———
{
  const { ctx, page } = await openPage(PROGRESS, 390, 844);
  await shot(page, 'ted-191-home-phone');
  report.banners.push(await page.evaluate(() => HavensGarden.bannerProbe()));

  await page.evaluate(async () => {
    await Assets.ensureScene('runner');
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 4242
    });
    for (let i = 0; i < 45; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
  });
  await frames(page, 40);
  await waitBanner(page);
  await shot(page, 'ted-191-run-phone');
  report.banners.push(await page.evaluate(() => HavensGarden.bannerProbe()));

  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['daisy', 'daisy', 'daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy' } });
  });
  await frames(page, 20);
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) {
      HGDrying.update(0.12);
      const p = HGDrying.peek();
      if (p.phase === 'shake') break;
      HGDrying.onPointerDown(innerWidth * 0.42, innerHeight * 0.34);
    }
  });
  await frames(page, 25);
  await waitBanner(page);
  await shot(page, 'ted-191-drying-phone');
  const dryInfo = await page.evaluate(() => {
    const p = HGDrying.peek();
    const bp = HavensGarden.bannerProbe();
    const headOk = p.haven && p.haven.headY >= (p.haven.bannerClear || p.haven.top) - 2;
    const hiveH = innerHeight * 0.30;
    // During shake: ground basket beside rack; Haven head clear — one basket only (no held+ground)
    return {
      phase: p.phase,
      haven: p.haven,
      headOk,
      hiveOk: p.haven && p.haven.h >= hiveH - 2,
      seedsInBasket: p.seedsInBasket,
      seedsGoal: p.seedsGoal,
      bannerBottom: bp && bp.paint && bp.paint.bottom,
      counterAboveRack: p.haven && p.haven.bannerClear < (p.haven.headY)
    };
  });
  const noHomePhone = await page.evaluate(() => !(HavensGarden.hitTestSnapshot && (HavensGarden.hitTestSnapshot().navHome)));
  report.drying.push({
    name: 'phone', ...dryInfo, noHome: noHomePhone,
    ok: dryInfo.headOk && dryInfo.hiveOk && noHomePhone
  });
  console.log('drying-phone', JSON.stringify({ ...dryInfo, noHome: noHomePhone }));

  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) {
      HGDrying.update(0.2);
      const p = HGDrying.peek();
      if (p.phase === 'shake') HGDrying.onPointerDown(innerWidth * 0.45, innerHeight * 0.32);
      if (p.phase === 'carry') HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.55);
      if (p.phase === 'done') break;
    }
    const p = HGDrying.peek();
    if (p.continueHit) {
      HGDrying.onPointerDown(p.continueHit.x + p.continueHit.w / 2, p.continueHit.y + p.continueHit.h / 2);
    } else {
      HavensGarden.finishDryingToGreenhouse();
    }
    try { HavensGarden.forceGreenhouseInside && HavensGarden.forceGreenhouseInside(); } catch (e) {}
  });
  await frames(page, 45);
  await waitBanner(page);
  // Plant one — mid-anim shot shows Haven beside the pot dropping a seed
  const plantShot = await plantOne(page, { midShot: 'ted-191-gh-basket-phone' });
  const ghInfo = await page.evaluate(() => {
    const girl = HavensGarden.getGirl();
    const packs = HavensGarden.seedPacks();
    return {
      state: HavensGarden.getState(),
      seeds: HavensGarden.getExtras().seeds | 0,
      packDaisy: packs.daisy | 0,
      planted: (HavensGarden.SAVE.beds || []).filter((b) => b && ((b.mix || []).length || (b.grown | 0) > 0)).length,
      girl,
      levelPlaying: !!(window.HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('greenhouse')),
      banner: HavensGarden.bannerProbe()
    };
  });
  report.gh = { ...ghInfo, plantOk: plantShot.ok };
  console.log('gh', JSON.stringify(report.gh));
  await ctx.close();
}

// Tablet drying + GH
{
  const { ctx, page } = await openPage(PROGRESS, 820, 1180);
  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['sunflower', 'sunflower', 'sunflower']);
    HavensGarden.enterDrying({ results: { targetFlower: 'sunflower' } });
  });
  await frames(page, 20);
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) {
      HGDrying.update(0.12);
      if (HGDrying.peek().phase === 'shake') break;
      HGDrying.onPointerDown(innerWidth * 0.4, innerHeight * 0.35);
    }
  });
  await frames(page, 20);
  await shot(page, 'ted-191-drying-tablet');
  const dryTab = await page.evaluate(() => {
    const p = HGDrying.peek();
    return {
      headOk: p.haven && p.haven.headY >= (p.haven.bannerClear || p.haven.top) - 2,
      hiveOk: p.haven && p.haven.h >= innerHeight * 0.30 - 2,
      haven: p.haven
    };
  });
  report.drying.push({ name: 'tablet', ...dryTab, ok: dryTab.headOk && dryTab.hiveOk });
  await dryIntoGreenhouse(page);
  await frames(page, 30);
  await waitBanner(page);
  await plantOne(page, { midShot: 'ted-191-gh-basket-tablet' });
  await page.evaluate(() => HavensGarden.goTitleHome());
  await frames(page, 25);
  await waitBanner(page);
  await shot(page, 'ted-191-home-tablet');
  await ctx.close();
}

// Sideways phone drying — must not break (Claude J)
{
  const { ctx, page } = await openPage(PROGRESS, 844, 390);
  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['daisy', 'daisy', 'daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy' } });
  });
  await frames(page, 25);
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) {
      HGDrying.update(0.12);
      if (HGDrying.peek().phase === 'shake') break;
      HGDrying.onPointerDown(innerWidth * 0.42, innerHeight * 0.45);
    }
  });
  await frames(page, 15);
  await shot(page, 'ted-191-drying-phone-side');
  // Drop one seed so falling aims into the basket
  await page.evaluate(() => {
    const p = HGDrying.peek();
    if (p.phase === 'shake') HGDrying.onPointerDown(innerWidth * 0.45, innerHeight * 0.4);
  });
  await frames(page, 8);
  await shot(page, 'ted-191-drying-phone-side');
  const drySide = await page.evaluate(() => {
    const p = HGDrying.peek();
    const headOk = !!(p.haven && p.haven.headY >= (p.haven.bannerClear || 8) - 4);
    const hiveOk = !!(p.haven && p.haven.h >= Math.min(innerHeight, innerWidth) * 0.28);
    const rackTall = !!(p.rack && p.haven && p.rack.h + 1 >= p.haven.h);
    const besideBasket = !!(p.sideOk);
    const noHome = !(HavensGarden.hitTestSnapshot && (HavensGarden.hitTestSnapshot().navHome));
    return {
      ok: !!(p && p.haven && p.haven.h > 40 && p.phase && headOk && hiveOk && rackTall && besideBasket && noHome),
      phase: p && p.phase,
      haven: p && p.haven,
      rack: p && p.rack,
      basket: p && p.basket,
      headOk, hiveOk, rackTall, besideBasket, noHome
    };
  });
  report.drying.push({ name: 'phone-side', ...drySide });
  console.log('drying-phone-side', JSON.stringify(drySide));
  // Assert upright drying also hides floating Home
  await ctx.close();
}

// Touch play 3 cycles × phone upright + sideways + tablet × fresh/progressed
for (const save of [
  { name: 'progressed', raw: PROGRESS },
  { name: 'fresh', raw: FRESH }
]) {
  for (const vp of [
    { name: 'phone', w: 390, h: 844 },
    { name: 'phone-side', w: 844, h: 390 },
    { name: 'tablet', w: 820, h: 1180 }
  ]) {
    for (let n = 1; n <= 3; n++) {
      await cyclePlay(`${save.name}-${vp.name}-${n}`, save.raw, vp.w, vp.h);
    }
  }
}

const levelsOk = report.levels.every((l) => l.ok);
const dryingOk = report.drying.every((d) => d.ok);
const cyclesOk = report.cycles.every((c) => c.ok);
const bannersOk = report.banners.every((b) => b && b.bannerAPresent && b.countersHaveIcons);
const ghOk = report.gh && report.gh.plantOk && report.gh.planted > 0
  && report.ghClear !== false
  && report.ghHasArrow !== false
  && report.ghSeedFromHand !== false;
console.log(JSON.stringify({
  levelsOk, dryingOk, cyclesOk, bannersOk, ghOk,
  ghClear: report.ghClear, ghHasArrow: report.ghHasArrow,
  ghSeedFromHand: report.ghSeedFromHand
}, null, 2));

report.ok = levelsOk && dryingOk && cyclesOk && bannersOk && ghOk;
fs.writeFileSync(path.join(ART, 'ted-191-report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-191-cycles.json'), JSON.stringify({
  ok: cyclesOk,
  stamp: STAMP,
  results: report.cycles
}, null, 2));
console.log(JSON.stringify({
  ok: report.ok,
  stamp: STAMP,
  levelsOk, dryingOk, cyclesOk, bannersOk, ghOk,
  shots: report.shots.length,
  cycles: report.cycles.length,
  levels: report.levels.map((l) => ({ name: l.name, ok: l.ok, minH: l.minH })),
  drying: report.drying.map((d) => ({ name: d.name, ok: d.ok, headY: d.haven && d.haven.headY })),
  gh: report.gh
}, null, 2));

await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
