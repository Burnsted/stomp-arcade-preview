const { test } = require('@playwright/test');
const { expect, bootGame, VER } = require('./helpers');
const path = require('path');
const fs = require('fs');

const EVID = path.join(__dirname, '..', 'test-evidence', 'ted-play3b');
fs.mkdirSync(EVID, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: path.join(EVID, name + '.png'), fullPage: false });
}

test.describe('ted-play3b every activity (412x915)', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('runner: every lane hits if stay put; prop scale continuous', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 3 });
      if (HavensGarden.runIntroOpen) HavensGarden.dismissRunIntro(1);
    });
    await page.waitForFunction(() => HGRunner.getState().active);

    // Scale continuity across depth
    const scales = await page.evaluate(() => {
      const zs = [2.5, 1.5, 0.8, 0.35, 0.12, 0.05];
      return zs.map((z) => ({
        z,
        flower: HGRunner.measurePropDrawnHeight('flower', 'sunflower', z).h,
        log: HGRunner.measurePropDrawnHeight('ob', 'log', z).h,
        fence: HGRunner.measurePropDrawnHeight('ob', 'fence', z).h
      }));
    });
    for (let i = 1; i < scales.length; i++) {
      expect(scales[i].flower).toBeGreaterThanOrEqual(scales[i - 1].flower - 0.01);
      expect(scales[i].log).toBeGreaterThanOrEqual(scales[i - 1].log - 0.01);
      // Monotonic with decreasing z (approaching)
      expect(scales[i].flower / scales[i - 1].flower).toBeGreaterThan(0.95);
    }
    // Near pickup not smaller than mid
    expect(scales[scales.length - 1].flower).toBeGreaterThan(scales[0].flower);

    // Each lane can soft-fail when an obstacle is forced into it
    for (const lane of [0, 1, 2]) {
      const hit = await page.evaluate((L) => {
        HGRunner.reset({ seed: 20 + L });
        while (HGRunner.getState().lane < L) HGRunner.debugForceLane(1);
        while (HGRunner.getState().lane > L) HGRunner.debugForceLane(-1);
        HGRunner.debugSetCollected({ daisy: 3, tulip: 0, sunflower: 0, bluebell: 0 });
        HGRunner.debugClearScrape();
        const beforeTotal = HGRunner.getState().totalPicked;
        HGRunner.debugSetEntities([
          { kind: 'ob', type: 'log', mode: 'jump', lane: L, z: 0.2, hit: 0 }
        ]);
        HGRunner.update(1 / 60);
        const st = HGRunner.getState();
        return {
          hit: st.scrapeKneeT > 0 || st.totalPicked < beforeTotal,
          total: st.totalPicked,
          beforeTotal,
          scrape: st.scrapeKneeT
        };
      }, lane);
      expect(hit.hit, 'lane ' + lane + ' should get hit').toBeTruthy();
      expect(
        hit.scrape > 0 || hit.total < hit.beforeTotal
      ).toBeTruthy();
    }

    await page.evaluate(() => {
      HGRunner.reset({ seed: 5 });
      HGRunner.debugSetEntities([
        { kind: 'flower', type: 'sunflower', lane: 1, z: 0.4, high: 0, taken: 0 },
        { kind: 'ob', type: 'log', mode: 'jump', lane: 0, z: 0.9, hit: 0 },
        { kind: 'ob', type: 'fence', mode: 'jump', lane: 2, z: 1.2, hit: 0 }
      ]);
      const cv = document.querySelector('canvas');
      HGRunner.draw(cv.getContext('2d'), Assets);
    });
    await shot(page, 'runner-mid');

    await page.evaluate(() => {
      HavensGarden.startRunner(false, { forceIntro: 1, seed: 1 });
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && !HavensGarden.runIntroOpen);
    await shot(page, 'intro-panel');
  });

  test('a flower planted in the meadow is still there after a reload', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.startButterflyChase();
      HavensGarden.setBouquet(['daisy', 'tulip']);
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY');

    // Plant in meadow + reload
    await page.evaluate(() => {
      HavensGarden.startButterflyChase();
      HavensGarden.setBouquet(['sunflower', 'daisy']);
      HavensGarden.plantInMeadow('sunflower', null, null);
    });
    const planted = await page.evaluate(() => HavensGarden.getMeadowPlants());
    expect(planted.length).toBeGreaterThanOrEqual(1);
    await shot(page, 'meadow-planted');

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver, VER, { timeout: 120000 });
    const after = await page.evaluate(() => {
      HavensGarden.startButterflyChase();
      return HavensGarden.getMeadowPlants();
    });
    expect(after.length).toBeGreaterThanOrEqual(1);
    await shot(page, 'meadow-after-reload');
  });

  test('greenhouse: empty plant water grow clip', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      // Start empty
      HavensGarden.SAVE.beds = HavensGarden.SAVE.beds.map(() => null);
      HavensGarden.SAVE.outdoorBeds = [];
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceNurseryInside && HavensGarden.forceNurseryInside();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    await shot(page, 'gh-empty');

    const planted = await page.evaluate(() => {
      const spots = HGNursery.activeSlotIndices(HavensGarden.SAVE.ghSize | 0);
      const i = spots[0] != null ? spots[0] : 0;
      HavensGarden.doPlantAt(i, 0, 'daisy');
      // finish plant anim
      for (let k = 0; k < 90; k++) { /* wait frames via evaluate loop */ }
      return { i, beds: HavensGarden.SAVE.beds.filter(Boolean).length };
    });
    // Advance plant finish by waiting
    await page.waitForTimeout(900);
    await shot(page, 'gh-planting');

    await page.evaluate(() => {
      // Force water + grow
      const spots = HGNursery.activeSlotIndices(HavensGarden.SAVE.ghSize | 0);
      const i = spots.find((x) => HavensGarden.SAVE.beds[x]) ;
      const idx = i != null ? i : 0;
      if (HavensGarden.SAVE.beds[idx]) {
        HavensGarden.SAVE.beds[idx].watered = 1;
        HavensGarden.SAVE.beds[idx].grown = 3;
        HavensGarden.SAVE.beds[idx].squash = 1;
      }
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('look');
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    });
    await shot(page, 'gh-grown');

    const clipped = await page.evaluate(() => {
      const idx = HavensGarden.SAVE.beds.findIndex((b) => b && (b.grown | 0) >= 3);
      // Picked flowers wait outside to be arranged
      const outside = () => (HavensGarden.getExtras().cut || []).length;
      const before = outside();
      if (idx >= 0) HavensGarden.clipBed(idx, 0);
      return {
        idx,
        before,
        after: outside(),
        empty: !HavensGarden.SAVE.beds[idx]
      };
    });
    expect(clipped.after).toBeGreaterThan(clipped.before);
    expect(clipped.empty).toBeTruthy();
    await shot(page, 'gh-clip');
  });

  test('CBN: Franz gallery (29 pics) + inject color one', async ({ page }) => {
    const { TEST_DAISY } = require('./cbn-fixture');
    await bootGame(page);
    await page.evaluate(() => window.HGCbn && HGCbn.load());
    await page.waitForFunction(() => window.HGCbn && HGCbn.ready(), null, { timeout: 30000 });
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
    const start = await page.evaluate(() => HGCbn.getState().mode);
    expect(start).toBe('gallery');
    expect(await page.evaluate(() => HGCbn.getState().libCount)).toBe(29);
    await shot(page, 'cbn-page');

    await page.evaluate(() => {
      HGCbn.openGallery('flowers');
      HGCbn.openGallery('bugs');
      HGCbn.openGallery('all');
    });
    expect(await page.evaluate(() => HGCbn.getState().catFilter)).toBe('all');

    await page.evaluate((pic) => {
      HGCbn.debugInjectPic(pic);
      HGCbn.debugFillCorrect();
      HavensGarden.persist();
    }, TEST_DAISY);
    expect(await page.evaluate(() => HGCbn.getState().complete)).toBe(true);
    await shot(page, 'cbn-colored');
  });
});
