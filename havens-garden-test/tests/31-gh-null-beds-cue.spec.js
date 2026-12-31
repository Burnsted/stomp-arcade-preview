/**
 * Regression: watering mode + "Water!" cue must not throw on null beds.
 * Prior bug: cueStepDone did SAVE.beds.every(b => !b.mix || ...) → TypeError,
 * which killed drawGreenhouse every frame so chrome/nav never drew (dead screen).
 */
const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');

test.describe('greenhouse null-bed cue crash', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('Level 3 watering save with null beds still draws chrome and accepts taps', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.setCoachQuiet(1);
      const S = HavensGarden.SAVE;
      const ex = HavensGarden.getExtras();
      // Level 3 Master Florist progress: 2/6 blooms, watering, sparse beds with nulls
      ex.ghBlooms = 2;
      ex.ghStarterSeeded = 1;
      ex.ghExpandStage = 2;
      S.outdoorUnlocked = 1;
      S.nurseryMode = 'water';
      S.step = 'water';
      S.scene = 'greenhouse';
      // 16 slots, only a few planted — rest null (the crash shape)
      S.beds = Array.from({ length: 16 }, (_, i) => {
        if (i === 0) return { mix: ['daisy'], watered: 0, grown: 1, squash: 1 };
        if (i === 1) return { mix: ['tulip'], watered: 1, grown: 2, squash: 1 };
        if (i === 4) return { mix: ['daisy'], watered: 0, grown: 0, squash: 1 };
        return null;
      });
      S.outdoorBeds = Array.from({ length: 12 }, () => null);
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('water');
      HavensGarden.forceGreenhouseInside();
      HavensGarden.clearTrophyCelebration();
      // Force the cue that used to crash
      if (typeof setCue === 'function') setCue('Water!');
      else { HavensGarden.SAVE.step = 'water'; }
    });

    // Several frames must complete without pageerror
    await page.waitForTimeout(400);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await page.waitForTimeout(200);

    expect(errors.filter((e) => /mix|null|TypeError/i.test(e))).toEqual([]);

    // Chrome / nav must be drawn (hit targets exist)
    const nav = await page.evaluate(() => HavensGarden.getNavHits());
    expect(nav.home || nav.places || nav.back).toBeTruthy();

    // Direct cueStepDone("Water!") must not throw on null beds
    const step = await page.evaluate(() => {
      HavensGarden.setCueForTest('Water!');
      return HavensGarden.debugCueStepDone('Water!');
    });
    expect(step.ok).toBe(true);
    expect(step.error).toBeFalsy();

    // Water sign or pot still tappable
    const sign = await page.evaluate(() => HavensGarden.getGhRowSigns().find((s) => s.action === 'water'));
    if (sign) {
      await page.touchscreen.tap(Math.round(sign.x + sign.w / 2), Math.round(sign.y + sign.h / 2));
      await page.waitForTimeout(200);
    }
    expect(await page.evaluate(() => HavensGarden.VER)).toBe(VER);
    expect(errors).toEqual([]);
  });

  test('cueStepDone Water! with all-null beds returns safely', async ({ page }) => {
    await bootGame(page);
    const result = await page.evaluate(() => {
      HavensGarden.setCoachQuiet(1);
      HavensGarden.enterGreenhouse('water');
      HavensGarden.forceGreenhouseInside();
      // Re-null after enter (living greenhouse may have seeded beds)
      HavensGarden.SAVE.beds = [null, null, null, null, null, null, null, null];
      HavensGarden.SAVE.nurseryMode = 'water';
      HavensGarden.setCueForTest('Water!');
      return HavensGarden.debugCueStepDone('Water!');
    });
    expect(result.ok).toBe(true);
    expect(result.error).toBeFalsy();
    // All null → every bed is "done watering" for the cue
    expect(result.done).toBe(true);
  });
});
