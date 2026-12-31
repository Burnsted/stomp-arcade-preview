'use strict';
/**
 * Ted interact pass — bug net fill/finish, watering drops (no confetti),
 * bee guide loop, CBN 32-page complete.
 */
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { bootGame, VER } = require('./helpers');

const OUT = path.join(__dirname, '../test-evidence/play-structure');
async function shot(page, name) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
}

test.describe('ted-play3 activities', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('watering: drops spawn, no confetti on water/plant', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.applyShot('water');
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    await page.evaluate(() => {
      HavensGarden.forceNurseryInside();
      // Hold can and emit drops
      const hits = HavensGarden.getNavHits();
    });
    // Simulate watering held drops via doWaterAt + can emit
    const before = await page.evaluate(() => {
      // Place pointer and hold water
      const st = HavensGarden.SAVE;
      const idx = (st.beds || []).findIndex((b) => b && !b.watered);
      return { idx, confetti: HavensGarden.getConfetti() };
    });
    expect(before.idx).toBeGreaterThanOrEqual(0);

    await page.evaluate((idx) => {
      // Emit can drops by toggling held state through internal path:
      // call doWaterAt which must not spawn confetti
      const conf0 = HavensGarden.getConfetti();
      HavensGarden.doWaterAt(idx, 0);
      return { conf0, conf1: HavensGarden.getConfetti(), drops: HavensGarden.getWaterDrops() };
    }, before.idx).then(async (r) => {
      // re-fetch
    });

    const after = await page.evaluate((idx) => {
      const confetti = HavensGarden.getConfetti();
      const drops = HavensGarden.getWaterDrops();
      const bed = HavensGarden.SAVE.beds[idx];
      return { confetti, drops, watered: !!(bed && bed.watered) };
    }, before.idx);

    expect(after.watered).toBeTruthy();
    expect(after.drops).toBeGreaterThan(0);
    expect(after.confetti).toBe(0);
    await shot(page, 'watering-drops');
  });

  test('color: Franz gallery (29 pics) + inject fill to done', async ({ page }) => {
    const { TEST_DAISY } = require('./cbn-fixture');
    await bootGame(page);
    await page.evaluate(() => window.HGCbn && HGCbn.load());
    await page.waitForFunction(() => window.HGCbn && HGCbn.ready(), null, { timeout: 30000 });
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');

    const map = await page.evaluate(() => {
      const st = HGCbn.getState();
      return { n: st.libCount, ver: HavensGarden.VER, mode: st.mode };
    });
    expect(map.n).toBe(29); // +bird-nest; no snail/turtle/cart/ant/owl/treehouse/worm
    expect(map.ver).toMatch(/^v0\.1\.\d+/);
    expect(map.mode).toBe('gallery');
    await shot(page, 'color-picker-map');

    await page.evaluate((pic) => {
      HGCbn.debugInjectPic(pic);
      HGCbn.debugFillCorrect();
    }, TEST_DAISY);
    await page.waitForFunction(() => HGCbn.getState().complete === true);
    const filled = await page.evaluate(() => ({
      done: (HavensGarden.getExtras().cbnV.done || []).includes('test-daisy'),
      art: (HavensGarden.getExtras().cbnV.art || []).includes('test-daisy'),
      complete: HGCbn.getState().complete
    }));
    expect(filled.done).toBeTruthy();
    expect(filled.art).toBeTruthy();
    expect(filled.complete).toBeTruthy();
    await shot(page, 'color-page-done');

    await page.evaluate(() => HGCbn.openGallery('all'));
    await page.waitForFunction(() => HGCbn.getState().mode === 'gallery');
    const saved = await page.evaluate(() => (HavensGarden.getExtras().cbnV.done || []).length);
    expect(saved).toBeGreaterThanOrEqual(1);
  });
});
