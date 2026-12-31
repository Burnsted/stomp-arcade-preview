const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'test-evidence', 'm2-m4');

async function shot(page, name) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.locator('canvas').screenshot({ path: path.join(OUT, name + '.png') });
}

test.describe('market + bug book + places', () => {
  test('Places includes Market, Bug Book; market sells bouquet', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HGLoop.ensureExtras(HavensGarden.getExtras());
      HavensGarden.getExtras().marketBouquets.push({ kinds: ['daisy', 'tulip'], id: 't1' });
      HavensGarden.getExtras().bugs.butterfly = 3;
      HavensGarden.getExtras().bugs.ladybug = 2;
      HavensGarden.persist();
      HavensGarden.openPlacesMenu();
    });
    await page.waitForTimeout(80);
    const nav = await page.evaluate(() => HavensGarden.getNavHits());
    const ids = (nav.placesTiles || []).map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(['market', 'bugbook', 'color', 'meadow', 'badges']));
    expect(ids).not.toContain('shop');
    expect(ids.length).toBeGreaterThanOrEqual(8);
    await shot(page, 'places-m4');

    await page.evaluate(() => HavensGarden.enterMarket());
    await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
    await shot(page, 'market');

    const before = await page.evaluate(() => HavensGarden.flowerPoints());
    await page.evaluate(() => {
      const r = HGLoop.sellBouquet(HavensGarden.getExtras(), (n) => {
        HavensGarden.SAVE.extras.flowerPoints = (HavensGarden.SAVE.extras.flowerPoints | 0) + n;
      });
      HavensGarden.persist();
      return r;
    });
    const after = await page.evaluate(() => HavensGarden.flowerPoints());
    expect(after).toBeGreaterThanOrEqual(before + 5);

    await page.evaluate(() => HavensGarden.enterBugBook());
    await page.waitForFunction(() => HavensGarden.getState() === 'BUGBOOK');
    await shot(page, 'bugbook');
  });

  test('a bump costs only a couple of flowers', async ({ page }) => {
    await bootGame(page);
    const cfg = await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 3 });
      const s = HGRunner.getState();
      return {
        bumpDrop: s.bumpDrop
      };
    });
    expect(cfg.bumpDrop).toBe(2);
  });
});
