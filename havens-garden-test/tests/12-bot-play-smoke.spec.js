/**
 * Real-input toddler bot-play: a whole run with swipes and keys on phone + desktop.
 * Fails if the run is not actually playable (few flowers, or over in a blink).
 */
const { test } = require('@playwright/test');
const { expect, bootGame, VER } = require('./helpers');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '../test-evidence/bot-play');
fs.mkdirSync(OUT, { recursive: true });

async function swipe(page, from, to, steps = 8) {
  const cv = page.locator('canvas').first();
  const box = await cv.boundingBox();
  const x0 = box.x + box.width * from.x;
  const y0 = box.y + box.height * from.y;
  const x1 = box.x + box.width * to.x;
  const y1 = box.y + box.height * to.y;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    await page.waitForTimeout(12);
  }
  await page.mouse.up();
}

async function botPlay60(page, label, withKeys) {
  await bootGame(page);
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
    HavensGarden.SAVE.extras.seenRunIntro = 1;
    HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1, seed: 42 });
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && HGRunner.getState().active, null, {
    timeout: 20000
  });

  // Looks a little way up the path like a child does, then swipes or presses a key
  const keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
  const ends = { left: { x: 0.25, y: 0.6 }, right: { x: 0.75, y: 0.6 }, up: { x: 0.5, y: 0.4 }, down: { x: 0.5, y: 0.8 } };
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const move = await page.evaluate(() => {
      const s = HGRunner.getState();
      if (s.ended) return 'end';
      const speed = s.scroll * 0.01;
      const obs = s.entities.filter((e) => e.kind === 'ob' && !e.hit && e.z > 0.2);
      const mine = obs.filter((e) => e.lane === s.lane && e.z < 0.2 + speed * 0.7).sort((a, b) => a.z - b.z)[0];
      const side = (L) => (L < s.lane ? 'left' : 'right');
      if (mine && mine.mode === 'block') {
        const L = [s.lane - 1, s.lane + 1].find((n) => n >= 0 && n < 3
          && !obs.some((e) => e.mode === 'block' && e.lane === n && Math.abs(e.z - mine.z) < 0.3));
        return L == null ? '' : side(L);
      }
      if (mine) return mine.z < 0.2 + speed * 0.4 ? (mine.mode === 'duck' ? 'down' : 'up') : '';
      const f = s.entities.filter((e) => e.kind === 'flower' && !e.taken && e.z > 0.3 && e.z < 1.4).sort((a, b) => a.z - b.z)[0];
      return f && f.lane !== s.lane ? side(f.lane) : '';
    });
    if (move === 'end') break;
    if (!move) await page.waitForTimeout(25);
    else if (withKeys) await page.keyboard.press(keys[move]);
    else await swipe(page, { x: 0.5, y: 0.6 }, ends[move], 3);
  }

  const report = await page.evaluate(() => {
    const r = HGRunner.getState();
    return {
      ver: HavensGarden.VER,
      state: HavensGarden.getState(),
      total: r.totalPicked,
      stumbles: r.stumbles,
      ended: r.ended,
      won: !!(r.results && r.results.won),
      gameOver: !!(r.results && r.results.gameOver),
      bestCombo: r.bestCombo || 0,
      duskT: r.duskT
    };
  });

  await page.screenshot({ path: path.join(OUT, label + '.png'), type: 'png' });
  fs.writeFileSync(path.join(OUT, label + '.json'), JSON.stringify(report, null, 2));
  return report;
}

test.describe('bot-play real-input smoke', () => {
  test('phone 390×844 — play a run and collect flowers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let report = await botPlay60(page, 'phone-60s');
    // Even a good player is caught early now and then (about 1 run in 30), so she may try again, as the game offers
    for (let i = 0; i < 2 && report.gameOver && report.total < 12; i++) report = await botPlay60(page, 'phone-60s');
    expect(report.ver).toBe(VER);
    expect(report.total, 'items collected').toBeGreaterThanOrEqual(12);
    expect(report.duskT).toBeGreaterThan(8); // a fair try, not over in a blink
  });

  test('desktop 1280×800 — playable with keyboard/mouse', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const report = await botPlay60(page, 'desktop-60s', true);
    expect(report.ver).toBe(VER);
    expect(report.total, 'items collected').toBeGreaterThanOrEqual(12);
  });
});
