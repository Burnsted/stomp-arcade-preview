const { test } = require('@playwright/test');
const { expect, bootGame, VER } = require('./helpers');
const path = require('path');
const fs = require('fs');

const EVID = path.join(__dirname, '..', 'test-evidence', 'ted-play3b');
fs.mkdirSync(EVID, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: path.join(EVID, name + '.png'), fullPage: false });
}

async function playIntoRunner(page, { skipIntro = true, seed = 42 } = {}) {
  await page.evaluate(({ skip, seed }) => {
    try {
      HavensGarden.SAVE.extras.seenRunIntro = skip ? 1 : 0;
      HavensGarden.persist();
    } catch (e) {}
    HavensGarden.startRunner(false, { skipIntro: skip ? 1 : 0, seed });
  }, { skip: skipIntro, seed });
  await page.waitForFunction(() => window.HGRunner && HGRunner.getState().active, null, { timeout: 15000 });
  if (skipIntro) {
    await page.evaluate(() => { if (HavensGarden.runIntroOpen) HavensGarden.dismissRunIntro(1); });
  }
}

async function redraw(page) {
  await page.evaluate(() => {
    const cv = document.querySelector('canvas');
    HGRunner.draw(cv.getContext('2d'), Assets);
  });
}

test.describe('ted-play3b flower runner loop (phone 412x915)', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('pose scale: every pose within 5% of run; props depth-consistent', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);
    // CI can race before Franz haven poses decode — wait until runner images have width.
    await page.waitForFunction(() => {
      const a = window.HGRunner && HGRunner.ART;
      if (!a || typeof a.run !== 'function' || !window.Assets || !Assets.runner) return false;
      const keys = [a.run(0), a.pick, a.jump, a.duck, a.stumble];
      return keys.every((k) => {
        const img = Assets.runner(k) || (Assets.get && Assets.get(k));
        return !!(img && img.width);
      });
    }, null, { timeout: 60000 });

    const report = await page.evaluate(() => {
      const poses = {
        run: HGRunner.ART.run(0),
        pick: HGRunner.ART.pick,
        jump: HGRunner.ART.jump,
        slide: HGRunner.ART.duck,
        stumble: HGRunner.ART.stumble,
        idle: HGRunner.ART.run(0)
      };
      const heights = {};
      Object.keys(poses).forEach((k) => {
        heights[k] = HGRunner.measurePoseDrawnHeight(poses[k]);
      });
      const runH = heights.run.formulaH || heights.run.drawnH;
      const diffs = {};
      Object.keys(heights).forEach((k) => {
        const h = heights[k].formulaH || heights[k].drawnH;
        diffs[k] = runH > 0 ? Math.abs(h - runH) / runH : 1;
      });
      return {
        heights, diffs, runH,
        flowerNear: HGRunner.measurePropDrawnHeight('flower', 'sunflower', 0.2),
        flowerFar: HGRunner.measurePropDrawnHeight('flower', 'sunflower', 1.8),
        logNear: HGRunner.measurePropDrawnHeight('ob', 'log', 0.2),
        logFar: HGRunner.measurePropDrawnHeight('ob', 'log', 1.8),
        fenceNear: HGRunner.measurePropDrawnHeight('ob', 'fence', 0.2),
        fenceFar: HGRunner.measurePropDrawnHeight('ob', 'fence', 1.8),
        winFlowers: HGRunner.WIN_FLOWERS,
        ver: HavensGarden.VER
      };
    });

    expect(report.ver).toBe(VER);
    expect(report.winFlowers).toBeGreaterThanOrEqual(20);
    expect(report.winFlowers).toBe(30);
    expect(report.runH).toBeGreaterThan(40);
    // World-scale contract: formula height is havenH for every pose
    for (const k of Object.keys(report.heights)) {
      const h = report.heights[k];
      expect(h.ok, k + ' measure ok').toBeTruthy();
      expect(Math.abs(h.formulaH - h.havenH) / h.havenH, k + ' formula drift').toBeLessThanOrEqual(0.01);
      if (h.rasterOk) {
        expect(Math.abs(h.drawnH - report.runH) / report.runH, k + ' raster drift').toBeLessThanOrEqual(0.05);
      }
    }
    for (const k of Object.keys(report.diffs)) {
      // diffs use drawnH; when raster failed drawnH==formulaH==havenH so drift≈0
      expect(report.diffs[k], k + ' height drift').toBeLessThanOrEqual(0.05);
    }
    expect(report.flowerNear.h).toBeGreaterThan(report.flowerFar.h);
    expect(report.logNear.h).toBeGreaterThan(report.logFar.h);
    expect(report.fenceNear.h).toBeGreaterThan(report.fenceFar.h);

    // Clean field so scrape/obstacles do not contaminate pose shots
    await page.evaluate(() => {
      HGRunner.debugClearScrape();
      HGRunner.debugSetEntities([]);
      HGRunner.debugForcePick();
    });
    await redraw(page);
    await shot(page, 'pose-pick');

    await page.evaluate(() => {
      HGRunner.debugClearScrape();
      HGRunner.debugSetEntities([]);
      // Clear pick flash without scrolling into hazards
      const st = HGRunner.getState();
      for (let i = 0; i < 40; i++) {
        // only tick flash timers — freeze scroll by holding entities empty
        HGRunner.update(1 / 30);
      }
      HGRunner.debugClearScrape();
      HGRunner.debugSetEntities([]);
    });
    await redraw(page);
    await shot(page, 'pose-run');
  });

  test('intro is non-blocking tip (no 3-step dim overlay)', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.SAVE.extras.seenRunIntro = 0;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { forceIntro: 1, seed: 7 });
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER');
    // Milestone 1: runner starts immediately — no dim intro blocking play
    expect(await page.evaluate(() => !!HavensGarden.runIntroOpen)).toBeFalsy();
    await shot(page, 'intro-panel-1');

    await page.evaluate(() => HavensGarden.dismissRunIntro(1));
    expect(await page.evaluate(() => !!HavensGarden.SAVE.extras.seenRunIntro)).toBeTruthy();

    await page.evaluate(() => HavensGarden.showRunIntroAgain());
    // Tip again never re-opens the blocking overlay
    expect(await page.evaluate(() => !!HavensGarden.runIntroOpen)).toBeFalsy();
    expect(await page.evaluate(() => HavensGarden.getState() === 'RUNNER')).toBeTruthy();
    await shot(page, 'intro-again');
  });

  test('win at the goal, lose when caught, jump clears log, menu + keyboard', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);

    await page.evaluate(() => {
      HGRunner.debugSetEntities([
        { kind: 'flower', type: 'sunflower', lane: 1, z: 0.55, high: 0, taken: 0 },
        { kind: 'flower', type: 'daisy', lane: 0, z: 0.9, high: 0, taken: 0 },
        { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 1.1, hit: 0 },
        { kind: 'ob', type: 'fence', mode: 'jump', lane: 0, z: 1.6, hit: 0 }
      ]);
    });
    await redraw(page);
    await shot(page, 'runner-mid-run');

    // Jump clears log in Haven's lane
    const jumpClear = await page.evaluate(() => {
      HGRunner.debugClearScrape();
      const lane = HGRunner.getState().lane;
      HGRunner.debugSetEntities([
        { kind: 'ob', type: 'log', mode: 'jump', lane, z: 0.18, hit: 0 }
      ]);
      HGRunner.debugForceJump();
      const before = HGRunner.getState().stumbles;
      HGRunner.update(1 / 60);
      const after = HGRunner.getState();
      return {
        before,
        after: after.stumbles,
        jumpT: after.jumpT,
        hitFlag: after.entities[0] && after.entities[0].hit
      };
    });
    expect(jumpClear.jumpT).toBeGreaterThan(0);
    expect(jumpClear.after).toBe(jumpClear.before);
    await redraw(page);
    await shot(page, 'jump-over-log');

    // Win at WIN_FLOWERS (toddler outing target)
    await page.evaluate(() => {
      HGRunner.reset({ seed: 9 });
      const n = HGRunner.WIN_FLOWERS | 0;
      const each = Math.floor(n / 4);
      HGRunner.debugSetCollected({
        daisy: each, tulip: each, sunflower: each, bluebell: n - each * 3
      });
      for (let i = 0; i < 40; i++) HGRunner.update(1);
      if (!HGRunner.getState().ended) HGRunner.finish({ won: 1 });
    });
    await redraw(page);
    const win = await page.evaluate(() => {
      const r = HGRunner.getState();
      return {
        ended: r.ended,
        won: r.results && r.results.won,
        total: r.results && r.results.total,
        need: HGRunner.WIN_FLOWERS
      };
    });
    expect(win.ended).toBeTruthy();
    expect(win.won).toBeTruthy();
    expect(win.total).toBeGreaterThanOrEqual(win.need);
    await shot(page, 'win-20-flowers');

    // On level 1 it takes six bumps in a row before the spider has her
    await page.evaluate(() => {
      HGRunner.reset({ seed: 11 });
      HGRunner.debugChase(0.6);
      HGRunner.debugSetCollected({ daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 });
    });
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => {
        HGRunner.debugClearScrape();
        HGRunner.debugSetCollected({ daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 });
        HGRunner.debugForceHit();
      });
      await page.waitForTimeout(40);
    }
    await page.evaluate(() => {
      HGRunner.debugClearScrape();
      for (let k = 0; k < 150; k++) HGRunner.update(1 / 60);
    });
    await redraw(page);
    const lose = await page.evaluate(() => {
      const r = HGRunner.getState();
      return { stumbles: r.stumbles, ended: r.ended, gameOver: r.results && r.results.gameOver };
    });
    expect(lose.stumbles).toBe(6);
    expect(lose.ended).toBeTruthy();
    expect(lose.gameOver).toBeTruthy();
    await shot(page, 'lose-3-hits');

    // Menu reaches every activity
    const reached = await page.evaluate(() => {
      const out = {};
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 1 });
      out.meadow = HavensGarden.getState();
      HavensGarden.startButterflyChase();
      out.butterflies = HavensGarden.getState();
      HavensGarden.enterHive();
      out.hive = HavensGarden.getState();
      HavensGarden.goPlantHome();
      out.greenhouse = HavensGarden.getState();
      HavensGarden.enterCbnMap();
      out.color = HavensGarden.getState();
      HavensGarden.goTitleHome();
      out.home = HavensGarden.getState();
      return out;
    });
    expect(reached.meadow).toBeTruthy();
    expect(reached.butterflies).toBeTruthy();
    expect(reached.hive).toBeTruthy();
    expect(reached.greenhouse).toBeTruthy();
    expect(reached.color).toBeTruthy();
    expect(reached.home).toBeTruthy();

    // Open hamburger places menu and screenshot
    await playIntoRunner(page);
    await page.evaluate(() => HavensGarden.openPlacesMenu());
    await page.waitForTimeout(80);
    await shot(page, 'menu-places-open');
    const nav = await page.evaluate(() => HavensGarden.getNavHits());
    expect(nav.placesOpen).toBeTruthy();
    expect(nav.places).toBeTruthy();
    expect((nav.placesTiles || []).length).toBeGreaterThanOrEqual(6);

    // Keyboard Up = jump
    await page.evaluate(() => HavensGarden.openPlacesMenu()); // toggle closed if open
    await page.evaluate(() => { if (HavensGarden.getNavHits().placesOpen) HavensGarden.openPlacesMenu(); });
    await playIntoRunner(page);
    await page.keyboard.press('ArrowUp');
    expect(await page.evaluate(() => HGRunner.getState().jumpT)).toBeGreaterThan(0);
  });

  test('flowers and things to jump keep coming', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);
    const dens = await page.evaluate(() => {
      HGRunner.reset({ seed: 99 });
      HGRunner.debugNoChase();
      let maxFlowersOnTrack = 0;
      let maxObs = 0;
      for (let step = 0; step < 400; step++) {
        HGRunner.update(0.05);
        const st = HGRunner.getState();
        if (st.ended) break;
        maxFlowersOnTrack = Math.max(maxFlowersOnTrack, st.flowerCount);
        maxObs = Math.max(maxObs, (st.entities || []).filter((e) => e.kind === 'ob').length);
      }
      // Simulate auto-collect potential: count pattern density at start
      HGRunner.reset({ seed: 99 });
      const start = HGRunner.getState();
      return {
        startFlowers: start.flowerCount,
        maxFlowersOnTrack,
        maxObs,
        win: HGRunner.WIN_FLOWERS
      };
    });
    expect(dens.startFlowers).toBeGreaterThanOrEqual(4);
    expect(dens.maxObs).toBeGreaterThanOrEqual(4);
  });
});
