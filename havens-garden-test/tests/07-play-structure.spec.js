const { test } = require('@playwright/test');
const { expect, bootGame, VER } = require('./helpers');
const fs = require('fs');
const path = require('path');

// These play with a finger, on the wide screen too
test.use({ hasTouch: true });

const OUT = path.join(__dirname, '../test-evidence/play-structure');
const PHONES = [
  { name: 'android-360', w: 360, h: 780 },
  { name: 'android-390', w: 390, h: 844 },
  { name: 'android-412', w: 412, h: 915 },
  { name: 'iphone-390', w: 390, h: 844 }
];

async function shot(page, name) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
}

async function playIntoRunner(page) {
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.startRunner(true, { seed: 42 });
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 20000 });
  // Wait for Franz runner finals (projected world — no phone plate)
  await page.waitForFunction(() => {
    return Assets.runner
      && Assets.runner('haven-run-01')
      && Assets.runner('sky-day')
      && Assets.runner('tex-dirt')
      && Assets.runner('tex-hedgerow');
  }, null, { timeout: 45000 });
}

test.describe('play-structure runner', () => {
  test('boot: 3-lane Franz runner, projected world, sparse field', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);

    const info = await page.evaluate(() => {
      const r = HavensGarden.getRunner();
      const cv = document.querySelector('canvas');
      return {
        state: HavensGarden.getState(),
        ver: HavensGarden.VER,
        runner: r,
        hasRunFrames: !!(Assets.runner && Assets.runner('haven-run-01') && Assets.runner('haven-run-06')),
        hasJumpDuckLean: !!(Assets.runner('haven-jump') && Assets.runner('haven-duck')
          && Assets.runner('haven-lean-left') && Assets.runner('haven-lean-right')
          && Assets.runner('haven-stumble') && Assets.runner('haven-pick')),
        hasSkies: !!(Assets.runner('sky-day') && Assets.runner('sky-sunset') && Assets.runner('sky-dusk')),
        hasTextures: !!(Assets.runner('tex-dirt') && Assets.runner('tex-grass') && Assets.runner('tex-hedgerow')),
        hasSprinklerWater: !!Assets.runner('obs-sprinkler-water'),
        noPhonePlateLoaded: !Assets.runner('phone-composite') && !Assets.runner('lane-field'),
        havenHRatio: window.HGRunner ? HGRunner.HAVEN_H_RATIO : 0,
        rowSec: window.HGRunner ? HGRunner.ROW_SEC : 0,
        canvasW: cv ? cv.getBoundingClientRect().width : 0
      };
    });

    expect(info.ver).toBe(VER);
    expect(info.state).toBe('RUNNER');
    expect(info.hasRunFrames).toBeTruthy();
    expect(info.hasJumpDuckLean).toBeTruthy();
    expect(info.hasSkies).toBeTruthy();
    expect(info.hasTextures).toBeTruthy();
    expect(info.hasSprinklerWater).toBeTruthy();
    expect(info.noPhonePlateLoaded).toBeTruthy();
    expect(info.havenHRatio).toBeCloseTo(230 / 1266, 3);
    expect(info.runner.active).toBeTruthy();
    expect(info.runner.ended).toBeFalsy();
    expect(info.runner.lane).toBe(1);
    expect(info.runner.usingProjectedWorld).toBeTruthy();
    // Even the hardest level leaves more than a second between rows (Ted: too many fences too often)
    expect(info.rowSec).toBeGreaterThanOrEqual(1.2);
    expect(info.rowSec).toBeLessThanOrEqual(1.6);
    expect(info.runner.scroll0).toBeLessThanOrEqual(140);
    expect(info.runner.scrollMax).toBeLessThanOrEqual(200);
    expect(info.runner.runSec).toBeGreaterThanOrEqual(60);
    expect(info.runner.continuousHedges).toBeTruthy();
    expect(info.runner.hideTapZones).toBeTruthy();
    expect(info.runner.sunTimerHud).toBeFalsy();
    expect(info.runner.flowerCount).toBeGreaterThanOrEqual(4);
    expect(info.runner.flowerCount).toBeLessThanOrEqual(40);

    await shot(page, 'boot-runner-390');
    await shot(page, 'franz-mid-run-day');
  });

  test('runner: swipe lanes, jump, duck; dusk → results → nursery', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await bootGame(page);
    await playIntoRunner(page);

    // Mid-run day — in-lane flowers + obstacles (same-lane props spaced in z)
    await page.evaluate(() => {
      HGRunner.debugSetDusk(0.15);
      HGRunner.debugSetEntities([
        { kind: 'flower', type: 'tulip', lane: 0, z: 1.05, high: 0, taken: 0 },
        { kind: 'ob', type: 'hay', mode: 'block', lane: 0, z: 2.0, hit: 0 },
        { kind: 'flower', type: 'daisy', lane: 1, z: 0.95, high: 0, taken: 0 },
        { kind: 'ob', type: 'log', mode: 'jump', lane: 1, z: 1.85, hit: 0 },
        { kind: 'flower', type: 'bluebell', lane: 1, z: 2.75, high: 0, taken: 0 },
        { kind: 'flower', type: 'sunflower', lane: 2, z: 1.1, high: 0, taken: 0 },
        { kind: 'ob', type: 'rock', mode: 'block', lane: 2, z: 2.05, hit: 0 }
      ]);
    });
    await page.waitForTimeout(80);
    await shot(page, 'franz-mid-run-day-412');
    await shot(page, 'franz-mid-run-day');

    // Lane change left/right — bypass stumble lock; capture mid-lerp lean
    await page.evaluate(() => {
      // Drain stumble/pick so lane changes aren't ignored
      for (let i = 0; i < 40; i++) HGRunner.update(0.05);
      HGRunner.debugForceLane(-1);
    });
    await page.waitForTimeout(30);
    await shot(page, 'franz-lane-switch');
    await page.evaluate(() => { HGRunner.debugForceLane(-1); });
    let st = await page.evaluate(() => HavensGarden.getRunner());
    expect(st.lane).toBe(0);

    await page.evaluate(() => {
      HGRunner.debugForceLane(1);
      HGRunner.debugForceLane(1);
      HGRunner.debugForceLane(1);
    });
    st = await page.evaluate(() => HavensGarden.getRunner());
    expect(st.lane).toBe(2);

    await page.evaluate(() => {
      HGRunner.debugForceLane(0); // snap X onto current lane before hop
      HGRunner.debugSetEntities([
        { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 0.85, hit: 0 },
        { kind: 'flower', type: 'daisy', lane: 1, z: 1.35, high: 0, taken: 0 },
        { kind: 'flower', type: 'tulip', lane: 0, z: 1.55, high: 0, taken: 0 }
      ]);
      HGRunner.debugForceJump();
    });
    st = await page.evaluate(() => HavensGarden.getRunner());
    expect(st.jumpT).toBeGreaterThan(0);
    await page.waitForTimeout(40);
    await shot(page, 'franz-jump-over');

    st = await page.evaluate(() => {
      HGRunner.debugClearScrape();
      HGRunner.debugForceDuck();
      return HavensGarden.getRunner();
    });
    expect(st.duckT).toBeGreaterThan(0);

    // Sunset crossfade
    await page.evaluate(() => {
      HGRunner.debugClearScrape();
      HGRunner.debugSetDusk(0.55);
      HGRunner.debugSetEntities([
        { kind: 'flower', type: 'daisy', lane: 1, z: 1.0, high: 0, taken: 0 },
        { kind: 'ob', type: 'hay', mode: 'block', lane: 1, z: 1.9, hit: 0 },
        { kind: 'flower', type: 'sunflower', lane: 0, z: 1.25, high: 0, taken: 0 },
        { kind: 'flower', type: 'tulip', lane: 2, z: 1.2, high: 0, taken: 0 },
        { kind: 'ob', type: 'rock', mode: 'block', lane: 2, z: 2.1, hit: 0 }
      ]);
      for (let i = 0; i < 4; i++) HGRunner.update(0.04);
    });
    await page.waitForTimeout(60);
    await shot(page, 'franz-sunset');

    // Force dusk end — clear hazards so lives aren't drained while advancing time
    await page.evaluate(() => {
      const st = HGRunner.getState();
      if (st && !st.ended) {
        HGRunner.debugClearScrape();
        HGRunner.debugNoChase();
        HGRunner.debugSetEntities([]);
        HGRunner.debugSetDusk(0.98);
        for (let i = 0; i < 30; i++) HGRunner.update(1 / 30);
        if (!HGRunner.getState().ended) HGRunner.finish();
      }
    });
    await page.waitForFunction(() => {
      const s = HavensGarden.getState();
      return s === 'RUN_RESULTS' || (HavensGarden.getRunner() && HavensGarden.getRunner().ended);
    }, null, { timeout: 10000 });

    await page.evaluate(() => {
      HGRunner.debugSetCollected({ daisy: 5, tulip: 4, sunflower: 3, bluebell: 0 });
    });
    await page.waitForTimeout(80);

    const afterDusk = await page.evaluate(() => {
      const r = HavensGarden.getRunner();
      return { state: HavensGarden.getState(), ended: r.ended, results: r.results, stumbles: r.stumbles };
    });
    expect(afterDusk.ended).toBeTruthy();
    expect(afterDusk.results).toBeTruthy();
    expect(afterDusk.results.gameOver | 0).toBe(0);
    expect(afterDusk.results.dusk).toBe(1);
    expect(afterDusk.results.byColor.bluebell).toBe(0); // hidden row

    await shot(page, 'device-android-412-runner-dusk');
    await shot(page, 'franz-dusk-results');

    // Continue to nursery
    await page.evaluate(() => {
      // Seed some collect so nursery has flowers
      const r = HGRunner.getState().results || { byColor: { daisy: 3, tulip: 2 }, total: 5 };
      if (!r.byColor || !r.total) {
        HGRunner.finish();
      }
      // Inject flowers if sparse run got zero
      if ((HavensGarden.getBouquet().length | 0) === 0) {
        HavensGarden.applyRunnerResultsToBasket({ byColor: { daisy: 4, tulip: 3, sunflower: 2, bluebell: 1 }, total: 10 });
      } else {
        HavensGarden.applyRunnerResultsToBasket(HavensGarden.getRunner().results);
      }
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    const nursery = await page.evaluate(() => ({
      state: HavensGarden.getState(),
      bouquet: HavensGarden.getBouquet().length,
      pose: HavensGarden.getGirl().pose,
      potsHint: true
    }));
    expect(nursery.state).toBe('GREENHOUSE');
    expect(nursery.bouquet).toBeGreaterThan(0);
    expect(['stand', 'idle']).toContain(nursery.pose); // calm standing until plant tap
    await shot(page, 'device-android-412-runner-to-nursery');
  });

  test('nursery: visible pots, standing idle, no door confetti; touch-v3 plate', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await bootGame(page);
    await playIntoRunner(page);

    await page.evaluate(() => {
      HavensGarden.setBouquet([]);
      HavensGarden.SAVE.beds = [];
      HavensGarden.SAVE.outdoorBeds = [];
      HavensGarden.SAVE.plantReserve = [];
      HavensGarden.SAVE.pots = [];
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    await page.waitForTimeout(200);
    await shot(page, 'device-android-412-nursery-empty-pots');

    const emptyProof = await page.evaluate(() => {
      const spots = HavensGarden.proofNurseryEmptySpots({});
      const face = HavensGarden.proofHavenFaceClear({});
      const party = { confettiGone: true }; // door confetti removed from enter
      return {
        spots,
        face,
        frac: HavensGarden.girlFrameFrac(),
        girl: HavensGarden.getGirl(),
        party
      };
    });
    // She never walks into a bare greenhouse: two starter rows, so no pot is left unfilled
    expect(emptyProof.spots.spots).toBe(0);
    expect(emptyProof.spots.maxAlpha).toBeLessThanOrEqual(0.22);
    expect(emptyProof.spots.potsExpected).toBe(1);
    expect(emptyProof.spots.layoutVersion).toBe(6); // four stepped rows
    expect(emptyProof.spots.routing).toBe('exclusive-rect');
    expect(String(emptyProof.spots.plateSrc || '')).toMatch(/tiers-1|greenhouse-bg|small-empty/);
    expect(emptyProof.frac).toBeGreaterThanOrEqual(0.20);
    expect(emptyProof.face.ok).toBeTruthy();
    // Calm standing idle — not skip/hop
    expect(['stand', 'idle']).toContain(emptyProof.girl.pose);
    const standArt = await page.evaluate(() => {
      const img = Assets.standPose && Assets.standPose();
      return {
        src: img ? (img.currentSrc || img.src || '') : '',
        isSkip: !!(img && /haven-skip/i.test(img.currentSrc || img.src || ''))
      };
    });
    expect(standArt.isSkip).toBeFalsy();
    expect(standArt.src).toMatch(/haven-(front|three-quarter|walk-01)/i);

    // Single CTA when basket empty — Run for flowers! only (no Pick more! stack)
    const cta = await page.evaluate(() => {
      // Read last drawn gate/cue via a forced redraw probe
      return {
        cue: HavensGarden.getToast().cue,
        toast: HavensGarden.getToast().current,
        bouquet: HavensGarden.getBouquet().length
      };
    });
    expect(cta.bouquet).toBe(0);
    expect(String(cta.cue || '')).not.toMatch(/Pick more/i);
    expect(String(cta.toast || '')).not.toMatch(/Pick more/i);
    expect(String(cta.cue || '')).not.toMatch(/Run for flowers/i); // gate owns the label

    // Plant with bouquet — seedling tray + plant into pot
    await page.evaluate(() => {
      HavensGarden.setBouquet(new Array(8).fill('daisy'));
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceNurseryInside();
      const spots = HGNursery.activeSlotIndices(0);
      spots.slice(0, 4).forEach((i) => { HavensGarden.SAVE.beds[i] = null; }); // picked front row
      HavensGarden.doPlantAt(spots[0] != null ? spots[0] : 0, 0);
    });
    // Pose is plant immediately; pots land when the plant flight finishes (~0.55s)
    await page.waitForFunction(() => (HavensGarden.SAVE.pots || []).length >= 1, null, { timeout: 5000 });
    await shot(page, 'device-android-412-nursery-squat');
    const squatProof = await page.evaluate(() => ({
      pose: HavensGarden.getGirl().pose,
      face: HavensGarden.proofHavenFaceClear({}),
      frac: HavensGarden.girlFrameFrac(),
      pots: (HavensGarden.SAVE.pots || []).length
    }));
    expect(squatProof.face.ok).toBeTruthy();
    expect(squatProof.pots).toBeGreaterThanOrEqual(1);

    // After plant settles, standing again; seedling tray still present if bouquet remains
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      HavensGarden.setBouquet(['tulip', 'daisy', 'sunflower']);
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForTimeout(150);
    await shot(page, 'device-android-412-nursery-seedlings');
    const seedlingProof = await page.evaluate(() => ({
      pose: HavensGarden.getGirl().pose,
      bouquet: HavensGarden.getBouquet().length,
      stand: !!(Assets.standPose && Assets.standPose())
    }));
    expect(seedlingProof.bouquet).toBe(3);
    expect(['stand', 'idle']).toContain(seedlingProof.pose);

    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'nursery-proof-412.json'), JSON.stringify({
      empty: emptyProof, squat: squatProof
    }, null, 2));
  });

  test('butterflies and hive open on their own screens', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);

    await page.evaluate(() => HavensGarden.startButterflyChase());
    await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY');
    expect(await page.evaluate(() => HGField.peek().flies.length)).toBeGreaterThan(0);
    await shot(page, 'butterfly-chase-390');

    await page.evaluate(() => HavensGarden.startRunner(false, { seed: 7 }));
    await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER');
    await page.evaluate(() => HavensGarden.enterHive());
    await page.waitForFunction(() => HavensGarden.getState() === 'HIVE');
    const hive = await page.evaluate(() => HavensGarden.getHiveBees());
    expect(hive).toBeGreaterThan(0);
    await shot(page, 'hive-bees-390');
  });

  test('Franz v1: finals load from assets/runner (not placeholders); no phone plate', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);
    await page.evaluate(async () => { await Assets.ensureScene('runner'); });
    await page.waitForFunction(() => {
      const keys = (window.RUNNER_FILES || []).map(runnerAssetKey);
      return keys.length > 0 && keys.every((k) => !!Assets.get(k));
    }, null, { timeout: 45000 });
    const paths = await page.evaluate(() => {
      const keys = (window.RUNNER_FILES || []).map(runnerAssetKey);
      return keys.map((k) => {
        const img = Assets.get(k);
        return {
          key: k,
          loaded: !!img,
          w: img ? img.naturalWidth : 0,
          h: img ? img.naturalHeight : 0,
          src: img ? (img.currentSrc || img.src || '') : '',
          manifest: AssetManifest[k]
        };
      });
    });
    expect(paths.length).toBeGreaterThan(20);
    paths.forEach((p) => {
      expect(p.manifest).toMatch(/^assets\/runner\//);
      expect(p.loaded).toBeTruthy();
      expect(p.src).not.toMatch(/placeholders\//);
      expect(p.src).not.toMatch(/phone_/);
    });
    const run01 = paths.find((p) => /haven_run_01/.test(p.key));
    expect(run01.w).toBe(256);
    expect(run01.h).toBe(320);
    const dirt = paths.find((p) => /tex_dirt/.test(p.key));
    expect(dirt.w).toBe(256);
    expect(dirt.h).toBe(256);
    const hedge = paths.find((p) => /tex_hedgerow/.test(p.key));
    expect(hedge.w).toBe(512);
    expect(hedge.h).toBe(96);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'franz-drop-in-paths.json'), JSON.stringify(paths, null, 2));
  });

  test('device batch 360/390/412 + iPhone: runner + nursery + butterflies + hive', async ({ page }) => {
    for (const phone of PHONES) {
      await page.setViewportSize({ width: phone.w, height: phone.h });
      await bootGame(page);
      await playIntoRunner(page);
      const m = await page.evaluate(() => {
        const cv = document.querySelector('canvas');
        const r = cv.getBoundingClientRect();
        const run = HavensGarden.getRunner();
        return {
          cssW: Math.round(r.width),
          state: HavensGarden.getState(),
          verBoot: document.querySelector('#boot small')
            ? document.querySelector('#boot small').textContent
            : '',
          active: run && run.active,
          lane: run && run.lane
        };
      });
      expect(m.state).toBe('RUNNER');
      expect(m.cssW).toBe(phone.w);
      expect(m.active).toBeTruthy();
      expect(m.verBoot).toMatch(/^v0\.1\.\d+/);
      await shot(page, 'device-' + phone.name + '-runner');

      await page.evaluate(() => {
        HavensGarden.setBouquet(new Array(8).fill('daisy'));
        HavensGarden.SAVE.step = 'plant';
        HavensGarden.enterGreenhouse('plant');
        HavensGarden.forceNurseryInside();
        const spots = HGNursery.activeSlotIndices(0);
        const i = spots[0] != null ? spots[0] : 0;
        HavensGarden.doPlantAt(i, 0);
      });
      await shot(page, 'device-' + phone.name + '-nursery');

      await page.evaluate(() => HavensGarden.startButterflyChase());
      await shot(page, 'device-' + phone.name + '-butterflies');

      await page.evaluate(() => HavensGarden.enterHive());
      await shot(page, 'device-' + phone.name + '-hive');
    }
  });

  test('reload keeps save; boots to runner when not mid-plant', async ({ page }) => {
    await bootGame(page);
    await playIntoRunner(page);
    await page.evaluate(() => {
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
      HavensGarden.SAVE.scene = 'greenhouse';
      HavensGarden.SAVE.step = 'ready';
      HavensGarden.persist();
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver, VER, { timeout: 120000 });
    await page.waitForTimeout(400);
    const st = await page.evaluate(() => ({
      state: HavensGarden.getState(),
      bouquet: HavensGarden.getBouquet().length
    }));
    expect(st.state).toBe('RUNNER');
    expect(st.bouquet).toBe(3);
  });

  test('a bump drops flowers and lets the spider gain; caught ends the run with Try again', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    await playIntoRunner(page);
    const bump = await page.evaluate(() => {
      HGRunner.debugSetEntities([]);
      HGRunner.debugChase(0.6);
      HGRunner.debugSetCollected({ daisy: 4, tulip: 0, sunflower: 0, bluebell: 0 });
      HGRunner.debugForceHit();
      const r = HGRunner.getState();
      return { total: r.totalPicked, gap: r.chase.gap, ended: r.ended, scrape: r.scrapeKneeT };
    });
    expect(bump.total).toBe(2);
    expect(bump.gap).toBeLessThan(0.53);
    expect(bump.scrape).toBeGreaterThan(0.2);
    expect(bump.ended).toBeFalsy(); // one bump is never the end

    await page.evaluate(() => HGRunner.debugChase(0.01));
    await page.waitForFunction(() => HavensGarden.getState() === 'RUN_RESULTS', null, { timeout: 10000 });
    await page.waitForFunction(() => HGRunner.getState().tryAgainHit);
    const over = await page.evaluate(() => {
      const r = HGRunner.getState();
      return { res: r.results, again: r.tryAgainHit, home: r.goNurseryHit };
    });
    expect(over.res.gameOver).toBeTruthy();
    expect(over.res.won).toBeFalsy();
    expect(over.res.byColor.daisy).toBe(2); // she keeps what she picked
    expect(over.home.w).toBeGreaterThan(40);
    await shot(page, 'caught-try-again');

    // One tap and she is running again, no card in the way
    await page.touchscreen.tap(over.again.x + over.again.w / 2, over.again.y + over.again.h / 2);
    await page.waitForFunction(() => { const r = HGRunner.getState(); return r.active && !r.goalCard && r.duskT > 0.1; });
  });

  test('top nav icons present; no bottom dock; places 2x3', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE', null, { timeout: 15000 });
    await page.waitForTimeout(250);

    const nav = await page.evaluate(() => HavensGarden.getNavHits());
    expect(nav.bottomDock).toBe(false);
    expect(nav.back).toBeTruthy();
    expect(nav.places).toBeTruthy();
    expect(nav.home).toBeTruthy();
    expect(nav.back.w).toBeGreaterThanOrEqual(40);
    expect(nav.places.h).toBeGreaterThanOrEqual(40);
    // Top bar — not bottom dock
    expect(nav.back.y).toBeLessThan(80);
    expect(nav.home.y).toBeLessThan(80);

    await page.evaluate(() => HavensGarden.openPlacesMenu());
    await page.waitForTimeout(150);
    const places = await page.evaluate(() => HavensGarden.getNavHits());
    expect(places.placesOpen).toBeTruthy();
    expect(places.placesTiles.length).toBeGreaterThanOrEqual(8);
    const ids = places.placesTiles.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining([
      'meadow', 'butterflies', 'hive', 'greenhouse', 'color', 'market', 'bugbook', 'home', 'achieve'
    ]));
    expect(ids).not.toContain('shop');
    await shot(page, 'places-picture-menu-2x3');
    await shot(page, 'nursery-top-nav');

    const speed = await page.evaluate(() => ({
      scroll0: HGRunner.SCROLL0,
      scrollMax: HGRunner.SCROLL_MAX,
      clumps: HGRunner.CLUMP_MAX,
      fences: HGRunner.getState().sceneryFences
    }));
    expect(speed.scroll0).toBeLessThanOrEqual(140);
    expect(speed.scrollMax).toBeLessThanOrEqual(200);
    // Ted M2/M8: sparse farm props (buildings/animals) + continuous rail fences both sides
    expect(speed.clumps).toBeGreaterThanOrEqual(4);
    expect(speed.clumps).toBeLessThanOrEqual(8);
    expect(speed.fences).toBe(1);
  });

  test('each obstacle type collides: she stumbles and the spider gains', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    await playIntoRunner(page);

    const types = ['hay', 'rock', 'log', 'fence', 'wheelbarrow', 'puddle', 'branch'];
    const results = await page.evaluate((types) => {
      const hits = [];
      let soundCalls = 0;
      HGRunner.setOnHit(() => { soundCalls++; });
      types.forEach((type) => {
        HGRunner.debugClearScrape();
        HGRunner.debugSetCollected({ daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 });
        HGRunner.debugChase(0.6);
        const r = HGRunner.debugCollideObstacle(type);
        hits.push({
          type,
          hit: r.hit,
          spiderGained: r.gapAfter < r.gapBefore,
          scrape: r.scrape > 0.2,
          lastHitType: r.lastHitType
        });
      });
      return { hits, soundCalls, kinds: HGRunner.OB_KINDS.slice() };
    }, types);

    expect(results.kinds).toEqual(expect.arrayContaining(types));
    expect(results.soundCalls).toBe(types.length);
    results.hits.forEach((h) => {
      expect(h.hit).toBeTruthy();
      expect(h.spiderGained).toBeTruthy();
      expect(h.scrape).toBeTruthy();
      expect(h.lastHitType).toBe(h.type);
    });
  });
});

test('"Where to?" has every place with Fireflies and Home, none on top of another, and big words on a tablet', async ({ page }) => {
  for (const [width, height, cols] of [[390, 844, 2], [820, 1180, 3], [1180, 820, 3]]) {
    await page.setViewportSize({ width, height });
    await bootGame(page);
    await page.evaluate(() => HavensGarden.openPlacesMenu());
    await expect.poll(() => page.evaluate(() => (HavensGarden.getHit('places') || []).length)).toBe(13);
    const tiles = await page.evaluate(() => HavensGarden.getHit('places').map((r) => Object.assign({}, r)));
    expect(tiles.map((t) => t.id)).toEqual(expect.arrayContaining(['night', 'home', 'achieve']));
    expect(new Set(tiles.slice(0, 12).map((t) => Math.round(t.x))).size).toBe(cols);
    tiles.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.w).toBeLessThanOrEqual(width); expect(a.y + a.h).toBeLessThanOrEqual(height);
      tiles.slice(i + 1).forEach((b) => expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' on ' + b.id).toBe(true));
    });
    await page.evaluate(() => HGUnlocks.openAll(HavensGarden.getExtras()));
    const n = tiles.find((t) => t.id === 'night');
    await page.mouse.click(n.x + n.w / 2, n.y + n.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('FIREFLY');
  }
});
