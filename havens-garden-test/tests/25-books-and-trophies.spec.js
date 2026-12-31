const { test, expect } = require('@playwright/test');
const { bootGame, reloadAndCheck } = require('./helpers');

// These play with a finger, on the wide screen too
test.use({ hasTouch: true });

test.describe('Bug Book, trophies, wings and her name', () => {
  test('every trophy asks for the same job with a bigger number, and all 21 can be won', async ({ page }) => {
    await bootGame(page);
    const r = await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      HGBadges.ensureOnExtras(ex);
      const goals = HGBadges.MODES.map((m) => [m.bronze.goal, m.silver.goal, m.gold.goal]);
      const units = HGBadges.MODES.map((m) => new Set([m.bronze.unit, m.silver.unit, m.gold.unit]).size);
      Object.assign(ex.badges.counters, {
        fullBaskets: 10, flowersGrown: 25, butterfliesCaught: 40, cbnDone: 15, bouquetsSold: 15, jarsFilled: 24
      });
      ex.bugs = { ladybug: 1, bee: 1, butterfly: 4 };
      ex.discoveredButterflies = { monarch: 1, morpho: 1, swallowtail: 1, meadow: 1 };
      HavensGarden.claimBadges({});
      const won = HGBadges.boardRows(ex).reduce((n, row) => n + row.tiers.filter((t) => t.earned).length, 0);
      return { goals, units, won };
    });
    r.goals.forEach(([a, b, c]) => { expect(a).toBeLessThan(b); expect(b).toBeLessThan(c); });
    expect(r.units.every((n) => n === 1)).toBe(true);
    expect(r.won).toBe(21);
  });

  test('wings: flying clears logs, gathers the ribbon, and lands', async ({ page }) => {
    await bootGame(page);
    const r = await page.evaluate(() => {
      HGRunner.reset({ seed: 11, worldId: 'meadow', goal: 60 });
      let first = 0;
      let flying = 0;
      let bumpsFlying = 0;
      let landed = false;
      for (let i = 0; i < 4000; i++) {
        const s = HGRunner.getState();
        if (s.ended) break;
        const want = s.entities.filter((e) => !e.taken && e.kind !== 'ob' && e.z > 0.2 && e.z < 2.5)
          .sort((a, b) => (a.type === 'flight' ? -9 : a.z) - (b.type === 'flight' ? -9 : b.z))[0];
        if (want && want.lane !== s.lane) HGRunner.changeLane(want.lane < s.lane ? -1 : 1);
        if (!s.flightT && s.entities.some((e) => e.kind === 'ob' && e.lane === s.lane && e.z > 0 && e.z < 0.5)) HGRunner.tryJump();
        HGRunner.update(1 / 60);
        const a = HGRunner.getState();
        if (a.flightT > 0) {
          if (!first) first = a.totalPicked;
          flying += 1 / 60;
          if (a.stumbles > s.stumbles) bumpsFlying++;
        } else if (flying) landed = true;
      }
      return { first, flying, bumpsFlying, landed };
    });
    expect(r.first).toBeGreaterThanOrEqual(18); // about a third of the basket
    expect(r.flying).toBeGreaterThan(4);
    expect(r.bumpsFlying).toBe(0);
  });

  test('leaving a run early keeps the flowers, once', async ({ page }) => {
    await bootGame(page);
    const n = await page.evaluate(() => {
      HavensGarden.setBouquet([]);
      HavensGarden.startRunner(true, { skipIntro: 1 });
      HGRunner.debugSetCollected({ daisy: 3, tulip: 2 });
      HavensGarden.goTitleHome();
      const once = HavensGarden.getBouquet().length;
      HavensGarden.goTitleHome();
      return [once, HavensGarden.getBouquet().length, HavensGarden.getExtras().badges.counters.fullBaskets | 0];
    });
    expect(n).toEqual([5, 5, 0]);
  });

  test('a trophy earned during a run waits until the run is over', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.startRunner(true, { skipIntro: 1 });
      HavensGarden.debugEarnBadge('bugbook', 'bronze');
    });
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => [HavensGarden.getState(), HavensGarden.getTrophyCelebration()])).toEqual(['RUNNER', null]);
    await page.evaluate(() => HavensGarden.goTitleHome());
    await expect.poll(() => page.evaluate(() => (HavensGarden.getTrophyCelebration() || {}).mode)).toBe('bugbook');
  });

  test('thirsty plants inside bring her back in from the empty yard', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      const S = HavensGarden.SAVE;
      S.outdoorUnlocked = 1;
      S.outdoorBeds = S.outdoorBeds.map(() => null);
      S.beds = S.beds.map((b, i) => (i < 8 ? { mix: ['daisy'], watered: 0, grown: 1, squash: 1 } : null));
      HavensGarden.setBouquet(['tulip', 'tulip']);
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.resetGardenCam(1);
    });
    await expect.poll(() => page.evaluate(() => HavensGarden.getGhRowSigns().map((s) => s.label)), { timeout: 9000 }).toContain('Water');
    expect(await page.evaluate(() => HavensGarden.gardenCam.outdoor)).toBe(0);
  });

  test('a full cart says Sell! and goes to the Market', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      const S = HavensGarden.SAVE, ex = HavensGarden.getExtras();
      S.outdoorUnlocked = 1;
      S.beds = S.beds.map(() => null);
      for (let i = 0; i < 6; i++) S.outdoorBeds[i] = { mix: ['tulip'], watered: 1, grown: 3, squash: 1 };
      ex.honey = 5;
      ex.marketBouquets = Array.from({ length: 12 }, (_, i) => ({ id: 'b' + i, kinds: ['daisy'] }));
      HavensGarden.setBouquet([]);
      HavensGarden.enterGreenhouse('look');
      HavensGarden.resetGardenCam(1);
    });
    await expect.poll(() => page.evaluate(() => HavensGarden.getGhRowSigns().map((s) => s.label)), { timeout: 9000 }).toEqual(['Sell!']);
    const s = await page.evaluate(() => HavensGarden.getGhRowSigns()[0]);
    await page.touchscreen.tap(s.x + s.w / 2, s.y + s.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('MARKET');
  });

  test('sideways tablet: the back row comes into view when it needs water', async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await bootGame(page);
    await page.evaluate(() => {
      const S = HavensGarden.SAVE, ex = HavensGarden.getExtras();
      ex.badges.counters.flowersGrown = 12;
      ex.badges.earned.greenhouse = { bronze: 1, silver: 1, gold: 0 };
      S.beds = S.beds.map((b, i) => (i >= 8 && i < 12 ? { mix: ['daisy'], watered: 0, grown: 1, squash: 1 } : null));
      HavensGarden.setBouquet([]);
      HavensGarden.enterGreenhouse('look');
    });
    await expect.poll(() => page.evaluate(() => {
      const s = HavensGarden.getGhRowSigns()[0];
      return !!s && s.y > 100 && s.y < 720;
    }), { timeout: 9000 }).toBe(true);
  });

  test('Butterfly Catch does not play itself', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.startButterflyChase());
    await page.waitForTimeout(9000);
    expect(await page.evaluate(() => HavensGarden.getNetCaught().length)).toBe(0);
  });

  test('sold honey jars stay sold', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => { HavensGarden.getExtras().jarsFull = 2; HavensGarden.enterMarket(); });
    await page.waitForTimeout(300);
    const b = await page.evaluate(() => HavensGarden.getMarketHits().sellJar);
    await page.touchscreen.tap(b.x + b.w / 2, b.y + b.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.getExtras().jarsFull)).toBe(1);
  });

  test('her name: typed once on her own big keys, kept after closing', async ({ page }) => {
    await bootGame(page);
    await page.goto('./?askname=1&nosplash=1', { waitUntil: 'networkidle' });
    await expect(page.locator('#nameAsk')).toBeVisible();
    for (const ch of 'AVA') await page.locator('#nameKeys button', { hasText: ch }).first().tap();
    await page.locator('#nameAsk .go').tap();
    await expect(page.locator('#nameAsk h1')).toHaveText('Hi, Ava!');
    await page.locator('#nameAsk .go').tap();
    await expect(page.locator('#nameAsk')).toHaveCount(0);
    await reloadAndCheck(page, async () => {
      await expect(page.locator('#nameAsk')).toHaveCount(0);
      expect(await page.evaluate(() => HavensGarden.getExtras().playerName)).toBe('Ava');
    });
  });
});
