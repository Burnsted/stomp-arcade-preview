const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');

async function playIntoRunner(page) {
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.extras.seenRunIntro = 1;
    HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1, seed: 19, worldId: 'market' });
  });
  await page.waitForFunction(() => {
    const r = HavensGarden.getRunner && HavensGarden.getRunner();
    return r && r.active && !r.ended;
  }, null, { timeout: 30000 });
}

test.describe('M7 Runner Feel Polish', () => {
  test('single long swipe moves exactly ±1 lane (2 → 1 → 0)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);
    await playIntoRunner(page);

    await page.evaluate(() => {
      HGRunner.debugNoChase();
      HGRunner.debugSetEntities([]);
      for (let i = 0; i < 40; i++) HGRunner.update(0.05);
      HGRunner.debugForceLane(1);
      HGRunner.debugForceLane(1);
      HGRunner.debugClearScrape();
    });
    let lane = await page.evaluate(() => { HGRunner.debugSetEntities([]); return HGRunner.getState().lane; });
    expect(lane).toBe(2);

    // One continuous long drag left across the whole screen — must stop at middle
    await page.evaluate(() => {
      const y = 520;
      HGRunner.onPointerDown(340, y);
      for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(40, y);
    });
    lane = await page.evaluate(() => HGRunner.getState().lane);
    expect(lane).toBe(1);

    await page.waitForTimeout(160);

    await page.evaluate(() => {
      const y = 520;
      HGRunner.onPointerDown(340, y);
      for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(40, y);
    });
    lane = await page.evaluate(() => HGRunner.getState().lane);
    expect(lane).toBe(0);

    // Reverse: left → middle in one swipe
    await page.waitForTimeout(160);
    await page.evaluate(() => {
      const y = 520;
      HGRunner.onPointerDown(40, y);
      for (let x = 40; x <= 340; x += 8) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(340, y);
    });
    lane = await page.evaluate(() => HGRunner.getState().lane);
    expect(lane).toBe(1);

    // Keyboard also ±1 per press
    await page.keyboard.press('ArrowRight');
    lane = await page.evaluate(() => HGRunner.getState().lane);
    expect(lane).toBe(2);
    await page.keyboard.press('ArrowLeft');
    lane = await page.evaluate(() => HGRunner.getState().lane);
    expect(lane).toBe(1);
  });

  test('ground flowers never overlap a log, fence or rock', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    await playIntoRunner(page);

    const report = await page.evaluate(() => {
      const sep = HGRunner.OB_PICKUP_Z_SEP;
      const samples = [];
      [3, 11, 29, 41, 77].forEach((seed) => {
        HGRunner.reset({ seed: seed, worldId: 'market' });
        HGRunner.debugNoChase();
        let minGap = Infinity;
        let pairs = 0;
        let violations = [];
        for (let step = 0; step < 90; step++) {
          HGRunner.update(0.2);
          const st = HGRunner.getState();
          if (st.ended) break;
          const ents = st.entities || [];
          const obs = ents.filter((e) => e.kind === 'ob' && !e.hit);
          const picks = ents.filter((e) =>
            !e.taken && !e.high && (e.kind === 'flower' || e.kind === 'bug' || e.kind === 'seed'
              || e.kind === 'power' || e.kind === 'chick'));
          obs.forEach((o) => {
            picks.forEach((p) => {
              const d = Math.abs(o.z - p.z);
              pairs++;
              if (d < minGap) minGap = d;
              if (d < sep - 1e-6) {
                violations.push({
                  seed, step,
                  ob: { type: o.type, lane: o.lane, z: o.z },
                  pick: { kind: p.kind, type: p.type, lane: p.lane, z: p.z },
                  d
                });
              }
            });
          });
        }
        samples.push({
          seed,
          minGap: minGap === Infinity ? sep : minGap,
          pairs,
          violations: violations.length,
          firstViolation: violations[0] || null
        });
      });
      return {
        sep,
        scroll0: HGRunner.SCROLL0,
        scrollMax: HGRunner.SCROLL_MAX,
        runFrameDt: HGRunner.RUN_FRAME_DT,
        samples,
        ver: HavensGarden.VER
      };
    });

    expect(report.ver).toBe(VER);
    expect(report.sep).toBeGreaterThanOrEqual(0.4);
    expect(report.scroll0).toBeLessThanOrEqual(140);
    expect(report.scrollMax).toBeLessThanOrEqual(200);
    expect(report.runFrameDt).toBeGreaterThanOrEqual(0.09);
    report.samples.forEach((s) => {
      expect(s.violations, JSON.stringify(s.firstViolation)).toBe(0);
      expect(s.minGap).toBeGreaterThanOrEqual(report.sep - 1e-6);
    });
  });

  test('no regressions: chick rescue, Mommy Hen gap, Hive plate, 34 CBN pages', async ({ page }) => {
    await bootGame(page);

    const smoke = await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.SAVE.extras.chicksRescued = 0;
      HavensGarden.ensureWorldProgress();
      HavensGarden.persist();

      HavensGarden.startRunner(false, { skipIntro: 1, seed: 42, worldId: 'market' });
      HGRunner.debugSetEntities([]);
      HGRunner.debugSpawnChick(HGRunner.getState().lane, 0.5);
      for (let i = 0; i < 50; i++) {
        if (HGRunner.getState().chicksCarried >= 1) break;
        HGRunner.update(1 / 60);
      }
      if (HGRunner.getState().chicksCarried < 1) HGRunner.debugSetCarriedChicks(1);
      HGRunner.debugSpawnMommyHen(1, 0.4);
      HGRunner.update(1 / 60);
      const afterHome = HGRunner.getState();
      return {
        chicksRescuedRun: afterHome.chicksRescuedRun | 0,
        mommyGap: HGRunner.mommyHenMinGap(),
        sideZSep: HGRunner.SIDE_Z_SEP,
        ver: HavensGarden.VER
      };
    });

    expect(smoke.ver).toBe(VER);
    expect(smoke.chicksRescuedRun).toBeGreaterThanOrEqual(1);
    expect(smoke.mommyGap).toBeGreaterThanOrEqual(smoke.sideZSep - 1e-6);

    const hive = await page.evaluate(async () => {
      await Assets.ensureScene('hive');
      const plate = Assets.get && Assets.get('plateHive');
      return { ok: !!(plate && plate.width), w: plate && plate.width };
    });
    expect(hive.ok).toBeTruthy();

    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount >= 29);
    const cbn = await page.evaluate(() => ({
      libCount: HGCbn.getState().libCount | 0,
      stems: (window.CBN_PAGE_STEMS && CBN_PAGE_STEMS.length) || 0,
      hasPage34: !!(window.CBN_PAGE_STEMS && CBN_PAGE_STEMS.indexOf('page-34-baby-chick-medium') >= 0)
    }));
    expect(cbn.libCount).toBeGreaterThanOrEqual(29);
    expect(cbn.stems).toBeGreaterThanOrEqual(34);
    expect(cbn.hasPage34).toBe(true);
  });
});
