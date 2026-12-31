const { test } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');
const path = require('path');
const fs = require('fs');
const EVID = path.join(__dirname, '..', 'test-evidence', 'ted-play3b');
fs.mkdirSync(EVID, { recursive: true });
async function shot(page, name) {
  await page.screenshot({ path: path.join(EVID, name + '.png'), fullPage: false });
}

test.describe('ted-play3b evidence shots', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('capture all activity screenshots', async ({ page }) => {
    await bootGame(page);

    // Runner mid + intro
    await page.evaluate(() => {
      HavensGarden.SAVE.extras.seenRunIntro = 1; HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 8 });
      if (HavensGarden.runIntroOpen) HavensGarden.dismissRunIntro(1);
      HGRunner.debugSetEntities([
        { kind: 'flower', type: 'sunflower', lane: 1, z: 0.45, high: 0, taken: 0 },
        { kind: 'flower', type: 'daisy', lane: 0, z: 0.7, high: 0, taken: 0 },
        { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 0.85, hit: 0 },
        { kind: 'ob', type: 'fence', mode: 'jump', lane: 0, z: 1.3, hit: 0 },
        { kind: 'ob', type: 'log', mode: 'jump', lane: 1, z: 1.7, hit: 0 }
      ]);
      HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
    });
    await shot(page, 'runner-mid');

    await page.evaluate(() => HavensGarden.startRunner(false, { forceIntro: 1 }));
    await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && !HavensGarden.runIntroOpen);
    await shot(page, 'intro-panel');

    // Bug catch mid + win
    await page.evaluate(() => {
      HavensGarden.startButterflyChase();
    });
    await page.waitForTimeout(200);
    await shot(page, 'bug-mid');
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) HavensGarden.debugCatchOne();
    });
    await page.waitForTimeout(2300);
    await shot(page, 'bug-win');

    // Greenhouse empty → plant → grown → clip
    await page.evaluate(() => {
      const n = HGNursery.slotCount(0);
      HavensGarden.SAVE.ghSize = 0;
      HavensGarden.SAVE.beds = Array.from({ length: n }, () => null);
      HavensGarden.SAVE.outdoorBeds = [];
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'bluebell']);
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForTimeout(200);
    await shot(page, 'gh-empty');

    await page.evaluate(() => {
      const spots = HGNursery.activeSlotIndices(0);
      HavensGarden.doPlantAt(spots[0], 0, 'daisy');
    });
    await page.waitForTimeout(800);
    await shot(page, 'gh-planting');

    await page.evaluate(() => {
      const spots = HGNursery.activeSlotIndices(0);
      const i = spots[0];
      HavensGarden.SAVE.beds[i] = { mix: ['daisy'], watered: 1, grown: 3, squash: 1 };
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceNurseryInside();
    });
    await page.waitForTimeout(150);
    await shot(page, 'gh-grown');

    await page.evaluate(() => {
      const idx = HavensGarden.SAVE.beds.findIndex((b) => b && (b.grown | 0) >= 3);
      HavensGarden.clipBed(idx, 0);
    });
    await shot(page, 'gh-clip');

    // Meadow with planted flower
    await page.evaluate(() => {
      HavensGarden.setBouquet(['sunflower']);
      HavensGarden.startButterflyChase();
      HavensGarden.plantInMeadow('sunflower', null, null);
    });
    await page.waitForTimeout(150);
    await shot(page, 'meadow-planted');

    // CBN single page
    await page.evaluate(() => HavensGarden.openCbnPage(0));
    await page.waitForTimeout(200);
    await shot(page, 'cbn-page');

    await page.evaluate(() => HavensGarden.enterHive());
    await page.waitForTimeout(400);
    await shot(page, 'hive-filling');
  });
});
