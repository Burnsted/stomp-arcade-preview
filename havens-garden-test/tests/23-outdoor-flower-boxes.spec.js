/**
 * Outside, Haven arranges the flowers she grew: Pick! → a tray of picked flowers → two raised beds,
 * six flowers to a bouquet → To cart!
 */
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const KINDS = ['rose', 'pansy', 'tulip', 'lavender', 'daisy', 'poppy', 'sunflower', 'pinkbell'];
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

async function openGarden(page) {
  await bootGame(page);
  await page.evaluate((kinds) => {
    const S = HavensGarden.SAVE, ex = HavensGarden.getExtras();
    ex.ghStarterSeeded = 1; ex.honey = 5; ex.marketBouquets = []; ex.cut = [];
    S.outdoorUnlocked = 1; S.outdoorBeds = Array.from({ length: 12 }, () => null);
    S.beds = Array.from({ length: 16 }, (_, i) => (i < 8 ? { mix: [kinds[i]], watered: 0, grown: 3, squash: 1 } : null));
    HavensGarden.setBouquet([]);
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
  }, KINDS);
}
const calm = (page) => page.evaluate(() => { for (let i = 0; i < 8; i++) HavensGarden.clearTrophyCelebration(); });

for (const [name, viewport] of [['tablet', { width: 1180, height: 820 }], ['phone', { width: 390, height: 844 }]]) {
  test.describe('on a ' + name, () => {
    test.use({ viewport, hasTouch: true });

    test('her grown flowers become a bouquet of six, by touch alone', async ({ page }) => {
      await openGarden(page);
      const tapSign = async (action) => {
        await expect.poll(async () => { await calm(page); return page.evaluate((a) => HavensGarden.getGhRowSigns().some((s) => s.action === a), action); }).toBe(true);
        const s = await page.evaluate((a) => HavensGarden.getGhRowSigns().find((q) => q.action === a), action);
        const c = center(s); await page.touchscreen.tap(c.x, c.y);
      };
      await tapSign('pick');
      await expect.poll(() => page.evaluate(() => HavensGarden.getExtras().cut.length)).toBe(4);
      await calm(page);
      // picking takes her outside at once: let that screen draw before reading where its door is
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      await expect.poll(() => page.evaluate(() => !!HavensGarden.getHit('gardenDoor'))).toBe(true);
      const door = center(await page.evaluate(() => HavensGarden.getHit('gardenDoor')));
      await page.touchscreen.tap(door.x, door.y);
      await tapSign('pick');
      await expect.poll(() => page.evaluate(() => HavensGarden.getExtras().cut.length)).toBe(8);
      await calm(page);

      const bed = (await page.evaluate(() => HavensGarden.getBouquetBeds()))[0];
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(120);
        const tray = await page.evaluate(() => HavensGarden.getHit('seedlings').filter((s) => !s.next));
        const pick = tray[tray.length - 1], c = center(pick);
        await page.touchscreen.tap(c.x, c.y);
        await page.touchscreen.tap(bed.x, bed.y);
        await expect.poll(() => page.evaluate(() => HavensGarden.SAVE.outdoorBeds.filter(Boolean).length)).toBe(i + 1);
        // The flower she chose is the one that went in, already grown
        expect(await page.evaluate((k) => HavensGarden.SAVE.outdoorBeds[k], i)).toMatchObject({ mix: [pick.id], grown: 3 });
      }
      await tapSign('market');
      await expect.poll(() => page.evaluate(() => HavensGarden.getExtras().marketBouquets.map((b) => b.kinds.length))).toEqual([6]);
      expect(await page.evaluate(() => HavensGarden.getExtras().cut.length)).toBe(2);
      const gained = await page.evaluate(() => HGLoop.sellBouquet(HavensGarden.getExtras(), () => {}).gained);
      expect(gained).toBeGreaterThan(20);
    });

    test('Haven stands on the ground, and every pot and bed is on the screen', async ({ page }) => {
      await openGarden(page);
      const inside = await page.evaluate(() => ({ g: HavensGarden.greenhouseGirlScreen(), sz: HGNursery.sizeForGh(0).plate }));
      expect(inside.sz).toContain(name === 'tablet' ? 'wide-' : 'tiers-');
      expect(inside.g.y).toBeGreaterThan(viewport.height * 0.45);
      expect(inside.g.y - inside.g.h).toBeGreaterThan(60);
      await page.evaluate(() => HavensGarden.resetGardenCam(1));
      for (const b of await page.evaluate(() => HavensGarden.getBouquetBeds())) {
        expect(b.x).toBeGreaterThan(0); expect(b.x).toBeLessThan(viewport.width);
        expect(b.y).toBeGreaterThan(200); expect(b.y).toBeLessThan(viewport.height - 60);
      }
    });
  });
}

test('new kinds of flowers: three to start with, more for playing, one packet fills a row', async ({ page }) => {
  await openGarden(page);
  const r = await page.evaluate(() => {
    const start = HavensGarden.plantKinds().map((k) => k.id);
    const met = new Set();
    for (let i = 0; i < 6; i++) met.add(HavensGarden.giveSeedPacket());
    const all = HavensGarden.plantKinds().map((k) => k.id);
    const drawn = all.every((id) => [0, 1, 2, 3].every((g) => HGNursery.growthStage(g, id).species === id));
    return { start, met: met.size, all: all.length, drawn };
  });
  expect(r.start).toEqual(expect.arrayContaining(['rose', 'pansy', 'purpletulip']));
  expect(r.met).toBe(6);
  expect(r.all).toBeGreaterThanOrEqual(9);
  expect(r.drawn).toBe(true);
  await page.evaluate(() => { HavensGarden.SAVE.beds = HavensGarden.SAVE.beds.map(() => null); HavensGarden.enterGreenhouse('look'); HavensGarden.forceGreenhouseInside(); HavensGarden.doPlantAt(0, 0, 'rose'); });
  await expect.poll(() => page.evaluate(() => HavensGarden.SAVE.beds.slice(0, 4).map((b) => b && b.mix[0]))).toEqual(['rose', 'rose', 'rose', 'rose']);
  expect(await page.evaluate(() => HavensGarden.seedPacks().rose | 0)).toBe(0);
});

test('slow internet: she stays outside while the picture of the flower beds is still coming', async ({ page }) => {
  await bootGame(page);
  const r = await page.evaluate(async () => {
    const real = HGNursery.layerImages;
    let slow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1; // a bouquet is waiting outside, so that is where she belongs
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, (_, i) => (i < 4 ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1 } : null));
    HGNursery.layerImages = (d) => (slow && d === HGNursery.outdoorDef() ? {} : real(d));
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseOutdoor();
    const outside = () => HavensGarden.gardenCam.outdoor;
    await new Promise((ok) => setTimeout(ok, 500));
    const waiting = outside();
    slow = 0;
    await new Promise((ok) => setTimeout(ok, 300));
    return { waiting, after: outside() };
  });
  expect(r).toEqual({ waiting: 1, after: 1 });
});

test('the greenhouse says "Tap Water!" only when a pot is thirsty, never over flowers ready to pick', async ({ page }) => {
  await openGarden(page);
  await calm(page);
  const tip = (first, rest) => page.evaluate(([a, z]) => {
    const S = HavensGarden.SAVE;
    HavensGarden.getExtras().seeds = 0; HavensGarden.getExtras().cut = [];
    // every pot full and no outdoor beds yet, so there is nothing left to plant first
    S.outdoorUnlocked = 0;
    S.beds = S.beds.map((b, i) => ({ mix: ['daisy'], watered: 0, grown: i < 4 ? a : z, squash: 1 }));
    return HavensGarden.waterTipShows();
  }, [first, rest]);
  expect(await tip(3, 3), 'all ready to pick').toBe(false);
  expect(await tip(1, 1), 'all thirsty').toBe(true);
  expect(await tip(3, 1), 'some ready, some thirsty').toBe(true);
});

test('the greenhouse sends her running for flowers only when there is nothing to do there', async ({ page }) => {
  await openGarden(page);
  const cue = (grown, watered) => page.evaluate(([g, w]) => {
    const S = HavensGarden.SAVE, ex = HavensGarden.getExtras();
    for (let i = 0; i < 8; i++) HavensGarden.clearTrophyCelebration();
    ex.cut = []; S.outdoorUnlocked = 0; S.outdoorBeds = []; S.step = 'look';
    S.beds = S.beds.map(() => ({ mix: ['daisy'], watered: w, grown: g, squash: 1 }));
    HavensGarden.setBouquet([]);
    HavensGarden.goTitleHome(); HavensGarden.choosePlace('greenhouse');
    const first = HavensGarden.shownCue();
    S.beds.forEach((b) => { b.grown = 1; b.watered = 1; });   // every pot watered: nothing left to do
    return [HavensGarden.getState(), first, HavensGarden.shownCue()];
  }, [grown, watered]);
  expect(await cue(3, 0), 'ready to pick').toEqual(['GREENHOUSE', '', 'Run for flowers first!']);
  expect(await cue(1, 0), 'thirsty').toEqual(['GREENHOUSE', '', 'Run for flowers first!']);
});
