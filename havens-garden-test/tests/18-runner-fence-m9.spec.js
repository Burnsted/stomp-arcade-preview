const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');

async function playIntoRunner(page, seed) {
  await page.evaluate((s) => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.extras.seenRunIntro = 1;
    HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1, seed: s || 23, worldId: 'market' });
  }, seed);
  await page.waitForFunction(() => {
    const r = HavensGarden.getRunner && HavensGarden.getRunner();
    return r && r.active && !r.ended;
  }, null, { timeout: 30000 });
}

test.describe('M9 Fence Gap + Scenery Perspective', () => {
  test('35s scroll: fenceOverlapCount===0, logs/barns/cottage/swipe/goal', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);
    await playIntoRunner(page, 23);

    const report = await page.evaluate(() => {
      let fenceOverlapCount = 0;
      let logsMax = 0;
      let barnsMax = 0;
      let cottagesMax = 0;
      let framesChecked = 0;
      let sampleOverlaps = [];

      HGRunner.debugNoChase();
      for (let step = 0; step < 140; step++) {
        // Active play: swipe + jump
        const tt = step * 0.25;
        if (tt > 1 && Math.abs(tt % 3.5) < 0.26) {
          const lane = HGRunner.getState().lane;
          const dir = lane >= 2 ? -1 : (lane <= 0 ? 1 : (Math.random() < 0.5 ? -1 : 1));
          const y = 520;
          const x0 = dir < 0 ? 340 : 40;
          const x1 = dir < 0 ? 40 : 340;
          HGRunner.onPointerDown(x0, y);
          const stepX = dir < 0 ? -10 : 10;
          for (let x = x0; dir < 0 ? x >= x1 : x <= x1; x += stepX) HGRunner.onPointerMove(x, y);
          HGRunner.onPointerUp(x1, y);
        }
        if (tt > 2 && Math.abs(tt % 4.2) < 0.26) HGRunner.tryJump();

        HGRunner.update(0.25);
        const st = HGRunner.getState();
        if (st.ended) break;
        framesChecked++;
        const overlaps = (HGRunner.countFenceOverlaps && HGRunner.countFenceOverlaps()) || (st.fenceOverlapCount | 0);
        fenceOverlapCount += overlaps;
        if (overlaps > 0 && sampleOverlaps.length < 4) {
          const boxes = HGRunner.sceneryScreenBoxes() || [];
          sampleOverlaps.push({
            t: tt,
            overlaps,
            boxes: boxes.map((b) => ({
              kind: b.kind,
              side: b.side,
              z: +b.z.toFixed(2),
              left: +b.x.toFixed(1),
              right: +(b.x + b.w).toFixed(1),
              fenceX: +(b.fenceX != null ? b.fenceX : (b.side < 0 ? HGRunner.fenceOuterLeftX(b.z) : HGRunner.fenceOuterRightX(b.z))).toFixed(1)
            }))
          });
        }
        logsMax = Math.max(logsMax, st.logCount | 0);
        barnsMax = Math.max(barnsMax, st.barnCount | 0);
        cottagesMax = Math.max(cottagesMax, st.cottageCount | 0);
      }

      // Forced near/mid/far cottage scroll check (perspective glide)
      HGRunner.reset({ seed: 23, worldId: 'market' });
      HGRunner.debugSetScenery([
        { kind: 'barn', type: 'daisy', side: -1, z: 2.8, jitter: 0, scale: 1.08 },
        { kind: 'cow', type: 'daisy', side: -1, z: 1.6, jitter: 0, scale: 1.0 },
        { kind: 'cottage', type: 'daisy', side: 1, z: 2.6, jitter: 0, scale: 1.05 },
        { kind: 'horse', type: 'daisy', side: 1, z: 1.5, jitter: 0, scale: 1.0 }
      ]);
      const scrollCheck = [];
      for (let i = 0; i < 48; i++) {
        HGRunner.update(0.12);
        const n = HGRunner.countFenceOverlaps();
        fenceOverlapCount += n;
        if (i % 8 === 0) {
          const boxes = HGRunner.sceneryScreenBoxes() || [];
          scrollCheck.push({
            i,
            overlaps: n,
            boxes: boxes.map((b) => ({
              kind: b.kind,
              side: b.side,
              z: +b.z.toFixed(2),
              left: +b.x.toFixed(1),
              right: +(b.x + b.w).toFixed(1),
              fenceX: +b.fenceX.toFixed(1),
              gap: b.side < 0
                ? +(b.fenceX - (b.x + b.w)).toFixed(1)
                : +(b.x - b.fenceX).toFixed(1)
            }))
          });
        }
      }

      // Swipe 2 → 1
      HGRunner.reset({ seed: 5, worldId: 'market' });
      while (HGRunner.getState().lane < 2) HGRunner.debugForceLane(1);
      const y = 520;
      HGRunner.onPointerDown(340, y);
      for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(40, y);
      const swipeAfter = HGRunner.getState().lane;

      // Goal celebrate
      HGRunner.reset({ seed: 3, worldId: 'market' });
      HGRunner.debugSetCollected({ daisy: 9, tulip: 7, sunflower: 7, bluebell: 7 });
      HGRunner.triggerGoalCelebrate();
      const cele = HGRunner.getState();
      for (let i = 0; i < 20; i++) HGRunner.update(0.2);
      const after = HGRunner.getState();

      return {
        fenceOverlapCount,
        framesChecked,
        logsMax,
        barnsMax,
        cottagesMax,
        swipeAfter,
        winFlowers: HGRunner.WIN_FLOWERS,
        fencePropGap: HGRunner.FENCE_PROP_GAP,
        sunTimerHud: !!HGRunner.getState().sunTimerHud,
        celeT: cele.goalCelebrateT,
        goalReached: cele.goalReached,
        afterWon: !!(after.results && after.results.won),
        sampleOverlaps,
        scrollCheck,
        ver: HavensGarden.VER
      };
    });

    expect(report.ver).toBe(VER);
    expect(report.fencePropGap).toBe(12);
    expect(report.fenceOverlapCount).toBe(0);
    expect(report.framesChecked).toBeGreaterThan(60);
    expect(report.logsMax).toBeGreaterThanOrEqual(1); // level 1 keeps things sparse
    expect(report.barnsMax).toBeGreaterThanOrEqual(1);
    expect(report.cottagesMax).toBeLessThanOrEqual(1);
    expect(report.swipeAfter).toBe(1);
    expect(report.winFlowers).toBe(30);
    expect(report.sunTimerHud).toBe(false);
    expect(report.celeT).toBeGreaterThan(0);
    expect(report.goalReached).toBe(true);
    expect(report.afterWon).toBe(true);
    report.scrollCheck.forEach((s) => {
      expect(s.overlaps).toBe(0);
      s.boxes.forEach((b) => {
        expect(b.gap).toBeGreaterThanOrEqual(report.fencePropGap - 0.75);
      });
    });
  });
});
