const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { bootGame, VER } = require('./helpers');

const STORE_PROOF_DIR = '/cursor/stores/self/phase1-proof';
const EVIDENCE = path.join(__dirname, '../test-evidence/phase1-m11');

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    return true;
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EPERM' || err.code === 'ENOENT')) return false;
    throw err;
  }
}

async function composeStrip(page, panels, outPath) {
  const b64s = panels.map((p) => fs.readFileSync(p).toString('base64'));
  const dataUrl = await page.evaluate(async (list) => {
    function load(b64) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = 'data:image/png;base64,' + b64;
      });
    }
    const imgs = await Promise.all(list.map(load));
    const h = Math.min(...imgs.map((im) => im.height));
    const scales = imgs.map((im) => h / im.height);
    const widths = imgs.map((im, i) => Math.round(im.width * scales[i]));
    const gap = 8;
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (imgs.length - 1);
    const c = document.createElement('canvas');
    c.width = totalW;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(0, 0, totalW, h);
    let x = 0;
    imgs.forEach((im, i) => {
      ctx.drawImage(im, x, 0, widths[i], h);
      x += widths[i] + gap;
    });
    return c.toDataURL('image/png').split(',')[1];
  }, b64s);
  const buf = Buffer.from(dataUrl, 'base64');
  fs.writeFileSync(outPath, buf);
  return buf;
}

test.describe('Phase 1 M11 — badges, expandable GH, CBN, home tiles', () => {
  test.setTimeout(240000);

  test('390×844 playthrough + proof strips', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);
    expect(ensureDir(EVIDENCE)).toBeTruthy();
    const storeOk = ensureDir(STORE_PROOF_DIR);

    // --- 1. Home picture tiles + Badge Board ---
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'MENU');
    await page.waitForTimeout(200);

    const home = await page.evaluate(() => {
      const tiles = (HavensGarden.getNavHits().menuPlaces
        || (typeof HavensGarden._hit === 'object' ? [] : []));
      // Force a draw frame via open places then home for hit rects
      return {
        state: HavensGarden.getState(),
        ver: HavensGarden.VER,
        hasBadges: !!window.HGBadges,
        modes: (window.HGBadges && HGBadges.MODES.map((m) => m.id)) || [],
        board: (HavensGarden.getBadgeBoard && HavensGarden.getBadgeBoard()) || []
      };
    });
    expect(home.hasBadges).toBeTruthy();
    expect(home.modes).toEqual([
      'runner', 'greenhouse', 'butterfly', 'cbn', 'market', 'hive', 'bugbook'
    ]);
    expect(home.board.length).toBe(7);

    // Collect home tile ids by tapping through menu hit list after a draw
    await page.evaluate(() => {
      // Nudge one frame of MENU draw
      if (HavensGarden.drawFrame) HavensGarden.drawFrame();
    });
    await page.waitForTimeout(80);
    const menuIds = await page.evaluate(() => {
      const hits = HavensGarden.getNavHits();
      const places = hits.menuPlaces || hits.placesTiles || [];
      return places.map((p) => p.id);
    });
    // getNavHits may only expose places when Places is open — open Badge Board directly
    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForFunction(() => HavensGarden.getState() === 'BADGES');
    await page.waitForTimeout(200);

    const boardShot = path.join(EVIDENCE, '01-home-badges.png');
    // Capture home first
    await page.evaluate(() => HavensGarden.goTitleHome());
    await page.waitForFunction(() => HavensGarden.getState() === 'MENU');
    await page.waitForTimeout(150);
    const homeShot = path.join(EVIDENCE, '01a-home-tiles.png');
    await page.screenshot({ path: homeShot });

    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForFunction(() => HavensGarden.getState() === 'BADGES');
    await page.waitForTimeout(150);
    await page.screenshot({ path: boardShot });

    const boardRows = await page.evaluate(() => HavensGarden.getBadgeBoard());
    expect(boardRows.length).toBe(7);
    boardRows.forEach((row) => {
      expect(row.tiers.length).toBe(3);
      expect(row.next).toBeTruthy();
    });

    // Earn a bronze badge → butterfly celebration, persist across reload
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      HGBadges.ensureOnExtras(ex);
      ex.badges.counters.flowersGrown = 5;
      HavensGarden.claimBadges({ flowerGrown: 0 });
      HavensGarden.persist('badges');
    });
    const earned = await page.evaluate(() => {
      const b = HavensGarden.getExtras().badges;
      return {
        bronze: !!(b && b.earned && b.earned.greenhouse && b.earned.greenhouse.bronze),
        fx: HavensGarden.getButterflies(),
        confetti: HavensGarden.getConfetti(),
        stage: HavensGarden.getGhExpandStage()
      };
    });
    expect(earned.bronze).toBeTruthy();
    expect(earned.fx).toBeGreaterThan(0);
    expect(earned.confetti).toBe(0);
    expect(earned.stage).toBeGreaterThanOrEqual(2);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver, VER, {
      timeout: 120000
    });
    await page.waitForTimeout(400);
    const persisted = await page.evaluate(() => {
      const b = HavensGarden.getExtras().badges;
      return !!(b && b.earned && b.earned.greenhouse && b.earned.greenhouse.bronze);
    });
    expect(persisted).toBeTruthy();

    // --- 2. Greenhouse: arrival, plant, water, harvest, Stage 2 expansion ---
    await page.evaluate(() => {
      HavensGarden.SAVE.beds = [];
      HavensGarden.SAVE.outdoorBeds = [];
      HavensGarden.SAVE.extras.ghStarterSeeded = 0;
      HavensGarden.SAVE.extras.ghBlooms = 0;
      HavensGarden.SAVE.extras.ghLevelCelebrated = 0;
      HavensGarden.SAVE.extras.seeds = 0;
      // Keep Master Grower bronze so Stage 2 stays unlocked
      HGBadges.ensureOnExtras(HavensGarden.getExtras());
      HavensGarden.getExtras().badges.earned.greenhouse.bronze = 1;
      HavensGarden.getExtras().ghExpandStage = 1;
      HavensGarden.setBouquet([]);
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('look');
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
      HavensGarden.clearIdleGreenhouseButterflies();
      HavensGarden.syncGhExpandStage && HavensGarden.syncGhExpandStage();
    });
    // Force sync
    const ghStage = await page.evaluate(() => {
      if (typeof HavensGarden.syncGhExpandStage === 'function') {
        return HavensGarden.syncGhExpandStage();
      }
      const st = HGBadges.greenhouseExpandStage(HavensGarden.getExtras());
      HavensGarden.getExtras().ghExpandStage = st;
      return st;
    });
    expect(ghStage).toBeGreaterThanOrEqual(2);

    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    await page.waitForFunction(() => {
      if (!window.HGNursery || !HGNursery.ready()) return false;
      const sz = HGNursery.sizeForGh(0);
      if (!sz) return false;
      HGNursery.warmImages(sz);
      const layers = HGNursery.layerImages(sz);
      const plate = layers && layers.plateNoLip;
      return !!(plate && plate.complete && plate.naturalWidth > 0);
    }, null, { timeout: 60000 });
    await page.waitForTimeout(400);

    const arrival = await page.evaluate(() => ({
      idle: HavensGarden.getIdleButterflies(),
      confetti: HavensGarden.getConfetti(),
      stage: HavensGarden.getGhExpandStage(),
      seeds: HavensGarden.getExtras().seeds | 0,
      growing: (HavensGarden.SAVE.beds || []).filter((b) => b && (b.grown | 0) > 0).length,
      empty: (HavensGarden.SAVE.beds || []).filter((b) => !b || (!(b.grown | 0) && !(b.mix || []).length)).length,
      plantable: typeof HavensGarden.activeGhBedLimit === 'function'
        ? HavensGarden.activeGhBedLimit()
        : 6
    }));
    expect(arrival.idle).toBe(0);
    expect(arrival.confetti).toBe(0);
    expect(arrival.stage).toBeGreaterThanOrEqual(2);
    expect(arrival.growing).toBeGreaterThanOrEqual(3);
    expect(arrival.seeds).toBeGreaterThanOrEqual(1);

    const ghArrive = path.join(EVIDENCE, '02-gh-stage2.png');
    await page.screenshot({ path: ghArrive });

    // Plant + water + harvest
    const plantWater = await page.evaluate(() => {
      let emptyIdx = (HavensGarden.SAVE.beds || []).findIndex(
        (b, i) => i < 6 && (!b || (!(b.grown | 0) && !(b.mix || []).length))
      );
      if (emptyIdx < 0) emptyIdx = 4;
      HavensGarden.doPlantAt(emptyIdx, 0, null);
      const mid = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) === 2 && !b.watered);
      if (mid >= 0) HavensGarden.doWaterAt(mid, 0);
      const bloom = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) >= 3);
      if (bloom >= 0) HavensGarden.clipBed(bloom, 0);
      return {
        emptyIdx,
        idle: HavensGarden.getIdleButterflies(),
        confetti: HavensGarden.getConfetti(),
        fx: HavensGarden.getButterflies(),
        stage: HavensGarden.getGhExpandStage()
      };
    });
    expect(plantWater.idle).toBe(0);
    expect(plantWater.confetti).toBe(0);
    expect(plantWater.stage).toBeGreaterThanOrEqual(2);
    await page.waitForTimeout(500);
    const ghPlay = path.join(EVIDENCE, '02b-gh-plant.png');
    await page.screenshot({ path: ghPlay });

    // --- 3. Color by Numbers: thumbs, howto, hint ---
    await page.evaluate(() => {
      HavensGarden.getExtras().cbnHowtoSeen = 0;
      HavensGarden.persist();
      HavensGarden.enterCbnMap();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
    await page.waitForTimeout(250);
    const cbnMap = path.join(EVIDENCE, '03-cbn-gallery.png');
    await page.screenshot({ path: cbnMap });

    const cbnInfo = await page.evaluate(() => {
      const pages = HGSystems.CBN_PAGES || [];
      const diffs = {};
      pages.forEach((p) => {
        const d = p.difficulty || 'other';
        diffs[d] = (diffs[d] | 0) + 1;
      });
      // Flip gallery
      if (typeof HavensGarden.cbnFlipIdx !== 'undefined') {
        // internal — use hit path
      }
      return {
        state: HavensGarden.getState(),
        pageCount: pages.length,
        diffs,
        droppedV4: pages.every((p) => (p.stem || '').indexOf('v4-clipart') < 0
          && (p.id || '').indexOf('v4-clipart') < 0)
      };
    });
    expect(cbnInfo.droppedV4).toBeTruthy();
    expect(cbnInfo.diffs.easy || 0).toBeGreaterThanOrEqual(12);
    expect(cbnInfo.diffs['extra-easy'] || 0).toBeGreaterThanOrEqual(8);
    expect(cbnInfo.diffs.medium || 0).toBeGreaterThanOrEqual(14);

    // Open first picture + hint
    await page.evaluate(() => {
      HavensGarden.getExtras().cbnHowtoSeen = 1;
      HavensGarden.openCbnPage(0);
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'CBN');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      // Trigger hint via canvas tap if hit available, else HGCbn.hint
      if (window.HGCbn && HGCbn.hint) HGCbn.hint();
    });
    await page.waitForTimeout(200);
    const cbnColor = path.join(EVIDENCE, '03b-cbn-hint.png');
    await page.screenshot({ path: cbnColor });

    // --- 4. Runner fence regression (30+ frames) ---
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 23, worldId: 'market' });
    });
    await page.waitForFunction(() => {
      const r = HavensGarden.getRunner && HavensGarden.getRunner();
      return r && r.active && !r.ended;
    }, null, { timeout: 30000 });

    const runner = await page.evaluate(() => {
      let fenceOverlapCount = 0;
      let logsMax = 0;
      let barnsMax = 0;
      let framesChecked = 0;
      for (let step = 0; step < 140; step++) {
        HGRunner.update(0.25);
        const st = HGRunner.getState();
        if (st.ended) break;
        framesChecked++;
        const overlaps = (HGRunner.countFenceOverlaps && HGRunner.countFenceOverlaps())
          || (st.fenceOverlapCount | 0);
        fenceOverlapCount += overlaps;
        logsMax = Math.max(logsMax, st.logCount | 0);
        barnsMax = Math.max(barnsMax, st.barnCount | 0);
      }
      const st = HGRunner.getState();
      return {
        framesChecked,
        fenceOverlapCount,
        logsMax,
        barnsMax,
        goal: st.goal || st.flowerGoal || 20,
        lanes: st.laneCount || st.lanes || 1
      };
    });
    expect(runner.framesChecked).toBeGreaterThanOrEqual(30);
    expect(runner.fenceOverlapCount).toBe(0);
    expect(runner.logsMax).toBeGreaterThan(0);
    expect(runner.barnsMax).toBeGreaterThan(0);

    const runnerShot = path.join(EVIDENCE, '04-runner.png');
    await page.screenshot({ path: runnerShot });

    // Compose horizontal proof strips
    const stripHome = path.join(EVIDENCE, 'phase1-home-badges.png');
    const stripGh = path.join(EVIDENCE, 'phase1-greenhouse.png');
    const stripCbn = path.join(EVIDENCE, 'phase1-cbn.png');
    const stripAll = path.join(EVIDENCE, 'phase1-proof.png');

    const bufHome = await composeStrip(page, [homeShot, boardShot], stripHome);
    const bufGh = await composeStrip(page, [ghArrive, ghPlay], stripGh);
    const bufCbn = await composeStrip(page, [cbnMap, cbnColor], stripCbn);
    const bufAll = await composeStrip(page, [homeShot, boardShot, ghArrive, cbnMap, runnerShot], stripAll);

    expect(fs.existsSync(stripAll)).toBeTruthy();
    if (storeOk) {
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase1-home-badges.png'), bufHome);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase1-greenhouse.png'), bufGh);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase1-cbn.png'), bufCbn);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase1-proof.png'), bufAll);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase1-runner.png'), fs.readFileSync(runnerShot));
    }

    // Sanity: menuIds unused warning silence
    void menuIds;
  });
});
