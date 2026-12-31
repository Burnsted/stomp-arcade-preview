const { test, expect } = require('@playwright/test');
const { bootGame, reloadAndCheck, VER } = require('./helpers');

test.describe('M6 Lost-Chick Rescue', () => {
  test('chick spawn → pickup → Mommy Hen reunion → chicksRescued persists', async ({ page }) => {
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);

    const loop = await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.SAVE.extras.chicksRescued = 0;
      HavensGarden.ensureWorldProgress();
      HavensGarden.SAVE.extras.achieve.chicks = 0;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 42, worldId: 'market' });

      HGRunner.debugSetEntities([]);
      HGRunner.debugClearPowers();
      HGRunner.debugClearScrape();
      HGRunner.debugNoChase();

      HGRunner.debugSpawnChick(HGRunner.getState().lane, 0.5);
      const chickSpawned = HGRunner.getState().chickCount;

      for (let i = 0; i < 50; i++) {
        if (HGRunner.getState().chicksCarried >= 1) break;
        HGRunner.update(1 / 60);
      }
      const afterPick = HGRunner.getState();

      // Edge: carrying a chick must not block jump / log collision helpers
      HGRunner.debugForceJump();
      const jumpOk = HGRunner.getState().jumpT > 0;
      HGRunner.debugClearScrape();
      HGRunner.update(0.05);

      if (afterPick.chicksCarried < 1) HGRunner.debugSetCarriedChicks(2);
      const carried = HGRunner.getState().chicksCarried;
      const beforeRescue = (HavensGarden.getExtras().chicksRescued | 0);
      HGRunner.debugSpawnMommyHen(1, 0.4);
      HGRunner.update(1 / 60);
      const afterHome = HGRunner.getState();
      const extras = HavensGarden.getExtras();

      // Flower-spawn smoke across a world switch (meadow)
      HGRunner.reset({ seed: 7, worldId: 'meadow' });
      HGRunner.debugNoChase();
      let flowers = 0;
      let chicksSeen = 0;
      for (let i = 0; i < 60; i++) {
        HGRunner.update(0.2);
        const st = HGRunner.getState();
        flowers = Math.max(flowers, st.flowerCount | 0);
        chicksSeen += st.chickCount | 0;
        if (st.ended) break;
      }

      return {
        chickSpawned,
        afterPick: {
          chicksCarried: afterPick.chicksCarried,
          chickCount: afterPick.chickCount
        },
        jumpOk,
        carried,
        afterHome: {
          chicksCarried: afterHome.chicksCarried,
          chicksRescuedRun: afterHome.chicksRescuedRun,
          mommyReunited: !!(afterHome.mommyHen && afterHome.mommyHen.reunited)
        },
        extras: {
          chicksRescued: extras.chicksRescued | 0,
          achieveChicks: (extras.achieve && extras.achieve.chicks) | 0,
          beforeRescue
        },
        spawnSmoke: { flowers, chicksSeen },
        ver: HavensGarden.VER
      };
    });

    expect(loop.ver).toBe(VER);
    expect(loop.chickSpawned).toBeGreaterThanOrEqual(1);
    expect(loop.afterPick.chicksCarried).toBeGreaterThanOrEqual(1);
    expect(loop.jumpOk).toBe(true);
    expect(loop.afterHome.chicksCarried).toBe(0);
    expect(loop.afterHome.chicksRescuedRun).toBeGreaterThanOrEqual(1);
    expect(loop.extras.chicksRescued).toBeGreaterThan(loop.extras.beforeRescue);
    expect(loop.extras.achieveChicks).toBeGreaterThanOrEqual(1);
    expect(loop.spawnSmoke.flowers).toBeGreaterThan(0);

    await reloadAndCheck(page, async (p) => {
      const saved = await p.evaluate(() => {
        HavensGarden.ensureWorldProgress();
        const ex = HavensGarden.getExtras();
        return {
          chicksRescued: ex.chicksRescued | 0,
          achieveChicks: (ex.achieve && ex.achieve.chicks) | 0
        };
      });
      expect(saved.chicksRescued).toBeGreaterThanOrEqual(1);
      expect(saved.achieveChicks).toBeGreaterThanOrEqual(1);
    });
  });

  test('Mommy Hen nest has ZERO same-side overlap (minGap >= SIDE_Z_SEP)', async ({ page }) => {
    await bootGame(page);
    const report = await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.persist();
      const out = [];
      // Check across worlds + preferred sides
      ['market', 'meadow', 'bee', 'greenhouse'].forEach((wid) => {
        HGRunner.reset({ seed: 21, worldId: wid });
        HGRunner.debugSetCarriedChicks(2);
        // Prefer right, then left — both must clear scenery
        [-1, 1].forEach((side) => {
          HGRunner.debugSpawnMommyHen(side, 1.6);
          const st = HGRunner.getState();
          const gap = typeof HGRunner.mommyHenMinGap === 'function'
            ? HGRunner.mommyHenMinGap()
            : st.mommyHenMinGap;
          out.push({
            world: wid,
            side: st.mommyHen && st.mommyHen.side,
            z: st.mommyHen && st.mommyHen.z,
            gap,
            sep: HGRunner.SIDE_Z_SEP,
            ok: gap >= HGRunner.SIDE_Z_SEP - 1e-6
          });
        });
      });
      // Natural spawnMommyHen path
      HGRunner.reset({ seed: 33, worldId: 'market' });
      HGRunner.debugSetCarriedChicks(1);
      HGRunner.spawnMommyHen();
      const st = HGRunner.getState();
      out.push({
        world: 'market-natural',
        side: st.mommyHen && st.mommyHen.side,
        z: st.mommyHen && st.mommyHen.z,
        gap: HGRunner.mommyHenMinGap(),
        sep: HGRunner.SIDE_Z_SEP,
        ok: HGRunner.mommyHenMinGap() >= HGRunner.SIDE_Z_SEP - 1e-6
      });
      return out;
    });
    expect(report.length).toBeGreaterThan(0);
    report.forEach((r) => {
      expect(r.ok, JSON.stringify(r)).toBe(true);
      expect(r.gap).toBeGreaterThanOrEqual(r.sep - 1e-6);
    });
  });

  test('Achievements: rescued chicks stay counted, and there is one way to the trophies', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.ensureWorldProgress();
      HavensGarden.getExtras().chicksRescued = 3;
      HavensGarden.persist();
      HavensGarden.enterAchievements();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE');
    await page.waitForTimeout(300);
    // The second progress list was taken out (v0.1.84): the trophies live on the Badge Board
    const rows = await page.evaluate(() => (HavensGarden.getAchieveRows && HavensGarden.getAchieveRows()) || []);
    expect(rows).toHaveLength(0);
    expect(await page.evaluate(() => HavensGarden.getExtras().chicksRescued)).toBe(3);
  });
});
