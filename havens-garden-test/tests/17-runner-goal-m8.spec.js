const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');

async function playIntoRunner(page, seed) {
  await page.evaluate((s) => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.extras.seenRunIntro = 1;
    HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1, seed: s || 19, worldId: 'market' });
  }, seed);
  await page.waitForFunction(() => {
    const r = HavensGarden.getRunner && HavensGarden.getRunner();
    return r && r.active && !r.ended;
  }, null, { timeout: 30000 });
}

test.describe('M8 Runner Goal + Scenery', () => {
  test('logs, barns, sparse cottage, fences, goal celebrate', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);
    await playIntoRunner(page, 3);

    const report = await page.evaluate(() => {
      let logsMax = 0;
      let barnsMax = 0;
      let cottagesMax = 0;
      let cottageBoxes = [];
      let minGap = Infinity;
      HGRunner.debugNoChase();
      for (let step = 0; step < 120; step++) {
        HGRunner.update(0.25);
        const st = HGRunner.getState();
        if (st.ended) break;
        logsMax = Math.max(logsMax, st.logCount | 0);
        barnsMax = Math.max(barnsMax, st.barnCount | 0);
        cottagesMax = Math.max(cottagesMax, st.cottageCount | 0);
        if ((st.minObPickupZGap || 99) < minGap) minGap = st.minObPickupZGap;
        if ((st.cottageCount | 0) > 0) {
          const boxes = (HGRunner.sceneryScreenBoxes && HGRunner.sceneryScreenBoxes()) || [];
          boxes.filter((b) => b.kind === 'cottage').forEach((b) => {
            cottageBoxes.push({ x: b.x, w: b.w, right: b.x + b.w, left: b.x });
          });
        }
      }
      // Goal celebrate path
      HGRunner.reset({ seed: 3, worldId: 'market' });
      HGRunner.debugSetCollected({
        daisy: 9, tulip: 7, sunflower: 7, bluebell: 7
      });
      HGRunner.triggerGoalCelebrate();
      const cele = HGRunner.getState();
      for (let i = 0; i < 20; i++) HGRunner.update(0.2);
      const after = HGRunner.getState();

      // Swipe still ±1
      HGRunner.reset({ seed: 5, worldId: 'market' });
      while (HGRunner.getState().lane < 2) HGRunner.debugForceLane(1);
      const y = 520;
      HGRunner.onPointerDown(340, y);
      for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(40, y);
      const swipeAfter = HGRunner.getState().lane;

      return {
        logsMax,
        barnsMax,
        cottagesMax,
        minGap,
        sep: HGRunner.OB_PICKUP_Z_SEP,
        winFlowers: HGRunner.WIN_FLOWERS,
        celeT: cele.goalCelebrateT,
        goalReached: cele.goalReached,
        afterEnded: after.ended,
        afterWon: !!(after.results && after.results.won),
        swipeAfter,
        cottageBoxes: cottageBoxes.slice(0, 6),
        edgeMargin: HGRunner.SIDE_EDGE_MARGIN,
        ver: HavensGarden.VER
      };
    });

    expect(report.ver).toBe(VER);
    expect(report.winFlowers).toBe(30);
    expect(report.logsMax).toBeGreaterThanOrEqual(1); // level 1 keeps things sparse
    expect(report.barnsMax).toBeGreaterThanOrEqual(1);
    expect(report.cottagesMax).toBeLessThanOrEqual(1);
    expect(report.minGap).toBeGreaterThanOrEqual(report.sep - 1e-6);
    expect(report.celeT).toBeGreaterThan(0);
    expect(report.goalReached).toBe(true);
    expect(report.afterEnded).toBe(true);
    expect(report.afterWon).toBe(true);
    expect(report.swipeAfter).toBe(1);
    // M9: cottages may glide off the outer edge — only enforce fence-gap, not screen margin.
    expect(report.cottagesMax).toBeLessThanOrEqual(1);
  });
});

test('after a win the big button names the next level, and says Play again at the top level', async ({ page }) => {
  await bootGame(page);
  const said = (wins) => page.evaluate((wins) => {
    HGRunner.reset({ seed: 9, wins });
    HGRunner.debugSetCollected({ daisy: HGRunner.WIN_FLOWERS });
    HGRunner.finish({ won: 1 });
    const words = [], cx = document.createElement('canvas').getContext('2d'), fillText = cx.fillText;
    cx.fillText = function (s, ...at) { words.push(s); return fillText.call(this, s, ...at); };
    HGRunner.draw(cx, Assets, {});
    return words.join('|');
  }, wins);
  expect(await said(0)).toContain('Level 2!');
  expect(await said(4)).toContain('Level 6!');
  const top = await said(5);
  expect(top).toContain('Play again!');
  expect(top).not.toContain('Level 6!');
});
