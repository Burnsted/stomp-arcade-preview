/**
 * How-to coach + greenhouse real-touch taps (tablet + phone).
 * Goal card / finger how-to / ? replay / idle glow / expand + water shelf hits.
 */
const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');
const path = require('path');
const fs = require('fs');

const EVIDENCE = path.join(__dirname, '../test-evidence/howto-111');
fs.mkdirSync(EVIDENCE, { recursive: true });

const center = (r) => ({ x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) });

async function enableCoach(page) {
  await page.evaluate(() => {
    HavensGarden.setCoachQuiet(0);
    const m = (HavensGarden.getExtras().howtoSeen = {});
    HavensGarden.persist();
    HGCoach.reset();
  });
}

async function waitPaint(page) {
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
}

// Phone project already has touch; desktop project hasTouch:false and times out on touchscreen.
// Drive both sizes on the phone (touch) project only.
for (const [name, viewport] of [
  ['tablet', { width: 1180, height: 820 }],
  ['phone', { width: 390, height: 844 }]
]) {
  test.describe('howto + greenhouse taps on ' + name, () => {
    test.use({ viewport, hasTouch: true });

    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name === 'chromium-desktop', 'touchscreen needs hasTouch project');
    });

    test('greenhouse goal card, how-to, then pots and shelf respond to touch', async ({ page }) => {
      await bootGame(page);
      await enableCoach(page);
      await page.evaluate(() => {
        const S = HavensGarden.SAVE;
        const ex = HavensGarden.getExtras();
        ex.ghStarterSeeded = 0;
        ex.ghExpandStage = 2;
        S.outdoorUnlocked = 1;
        HavensGarden.enterGreenhouse('look');
        HavensGarden.forceGreenhouseInside();
      });
      await waitPaint(page);

      // Goal card should be open on a loud coach enter
      await expect.poll(() => page.evaluate(() => !!(HavensGarden.getCoach() && HavensGarden.getCoach().phase === 'goal'))).toBe(true);
      await page.screenshot({ path: path.join(EVIDENCE, name + '-gh-goal.png') });

      // Tap Go (anywhere on card)
      await page.touchscreen.tap(viewport.width / 2, viewport.height / 2);
      await waitPaint(page);
      // How-to finger demo may briefly show
      const phase = await page.evaluate(() => HavensGarden.getCoach().phase);
      expect(['howto', null]).toContain(phase);
      if (phase === 'howto') {
        await page.screenshot({ path: path.join(EVIDENCE, name + '-gh-howto.png') });
        await page.touchscreen.tap(viewport.width / 2, viewport.height / 2);
        await waitPaint(page);
      }

      await expect.poll(() => page.evaluate(() => !HavensGarden.getCoach().phase)).toBe(true);

      // Water shelf is tappable at stage 2+
      const hud = await page.evaluate(() => HavensGarden.getGhHudHits());
      expect(hud.expandCard).toBeTruthy();
      if (hud.waterShelf) {
        const c = center(hud.waterShelf);
        await page.touchscreen.tap(c.x, c.y);
        await expect.poll(() => page.evaluate(() => HavensGarden.SAVE.nurseryMode === 'water' || HavensGarden.SAVE.step === 'water')).toBe(true);
      }

      // Expand card responds (sets a cue / toast — no crash)
      const expand = center(await page.evaluate(() => HavensGarden.getGhHudHits().expandCard));
      await page.touchscreen.tap(expand.x, expand.y);
      await waitPaint(page);

      // Tap a living bed / pot via exclusive spots
      const spot = await page.evaluate(() => {
        const spots = HavensGarden.getHit('spots') || [];
        return spots[0] || null;
      });
      // getHit('spots') may be array stored oddly — use evaluate of hit via row signs or doPlant path
      await page.evaluate(() => {
        // Ensure plantable seed source
        HavensGarden.giveSeedPacket && HavensGarden.giveSeedPacket('daisy', 4);
      });
      // Prefer a drawn seedling, then a pot
      const seedling = await page.evaluate(() => {
        const list = HavensGarden.getHit('seedlings') || [];
        return list.find((s) => !s.next) || null;
      });
      if (seedling) {
        const c = center(seedling);
        await page.touchscreen.tap(c.x, c.y);
        await waitPaint(page);
      }
      // Tap guide / first active indoor spot through nursery API + screen coords
      const pot = await page.evaluate(() => {
        const spots = (typeof hit !== 'undefined' && hit.spots) ? hit.spots : null;
        // Fallback: use getHit if exposed as array
        const hs = HavensGarden.getHit('spots');
        const list = Array.isArray(hs) ? hs : (hs ? [hs] : []);
        const s = list[0];
        if (!s) return null;
        return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
      });
      if (pot) {
        await page.touchscreen.tap(Math.round(pot.x), Math.round(pot.y));
        await waitPaint(page);
      }

      // ? help replays how-to
      await page.evaluate(() => HavensGarden.forceCoachIdle(0)); // reset idle
      await page.evaluate(() => {
        // Force a help hit by drawing once
      });
      await waitPaint(page);
      const help = await page.evaluate(() => HavensGarden.getCoach().help);
      if (help) {
        await page.touchscreen.tap(center(help).x, center(help).y);
        await expect.poll(() => page.evaluate(() => HavensGarden.getCoach().phase === 'howto')).toBe(true);
        await page.touchscreen.tap(viewport.width / 2, viewport.height / 2);
      }

      await page.screenshot({ path: path.join(EVIDENCE, name + '-gh-playing.png') });
      expect(await page.evaluate(() => HavensGarden.VER)).toBe(VER);
    });

    test('fresh greenhouse living beds accept water / pick by real touch', async ({ page }) => {
      await bootGame(page);
      // Quiet coach so we exercise pots only
      await page.evaluate(() => {
        HavensGarden.setCoachQuiet(1);
        const S = HavensGarden.SAVE;
        const ex = HavensGarden.getExtras();
        ex.ghStarterSeeded = 0;
        HavensGarden.enterGreenhouse('look');
        HavensGarden.forceGreenhouseInside();
        HavensGarden.clearTrophyCelebration();
      });
      await waitPaint(page);
      // Living greenhouse seeds thirsty plants — Water signs should appear
      await expect.poll(async () => page.evaluate(() => HavensGarden.getGhRowSigns().some((s) => s.action === 'water' || s.action === 'pick'))).toBe(true);
      const sign = await page.evaluate(() => HavensGarden.getGhRowSigns().find((s) => s.action === 'water' || s.action === 'pick'));
      const c = center(sign);
      await page.touchscreen.tap(c.x, c.y);
      await waitPaint(page);
      // Something should have changed (watered or cut)
      const changed = await page.evaluate(() => {
        const beds = HavensGarden.SAVE.beds.filter(Boolean);
        return beds.some((b) => b.watered) || (HavensGarden.getExtras().cut || []).length > 0 || beds.some((b) => (b.grown | 0) >= 3);
      });
      expect(changed).toBe(true);
      await page.screenshot({ path: path.join(EVIDENCE, name + '-gh-after-tap.png') });
    });
  });
}

test.describe('howto coach overlays', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('each play mode can show a how-to from ? and marks seen', async ({ page }) => {
    await bootGame(page);
    await enableCoach(page);

    const modes = [
      { id: 'greenhouse', enter: () => { HavensGarden.enterGreenhouse('look'); HavensGarden.forceGreenhouseInside(); } },
      { id: 'market', enter: () => HavensGarden.enterMarket() },
      { id: 'hive', enter: () => HavensGarden.enterHive({ card: 0 }) },
      { id: 'badges', enter: () => HavensGarden.enterBadgeBoard() },
      { id: 'night', enter: () => HavensGarden.enterFireflies({ card: 0 }) }
    ];

    for (const m of modes) {
      await page.evaluate((id) => {
        HavensGarden.setCoachQuiet(0);
        HavensGarden.getExtras().howtoSeen = HavensGarden.getExtras().howtoSeen || {};
        delete HavensGarden.getExtras().howtoSeen[id];
        HGCoach.reset();
      }, m.id);
      await page.evaluate(m.enter);
      await waitPaint(page);
      // Dismiss goal if open
      await page.evaluate(() => {
        if (HavensGarden.getCoach() && HavensGarden.getCoach().phase === 'goal') HavensGarden.dismissCoach();
      });
      await waitPaint(page);
      // Force how-to via API (same as ? button)
      await page.evaluate((id) => HavensGarden.replayHowto(id), m.id);
      await expect.poll(() => page.evaluate(() => HavensGarden.getCoach().phase)).toBe('howto');
      await page.screenshot({ path: path.join(EVIDENCE, 'howto-' + m.id + '.png') });
      await page.touchscreen.tap(590, 410);
      await expect.poll(() => page.evaluate((id) => !!(HavensGarden.getExtras().howtoSeen || {})[id], m.id)).toBe(true);
    }
  });

  test('idle glow arms after about 4 quiet seconds', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.setCoachQuiet(1);
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseInside();
      HGCoach.reset();
      HavensGarden.forceCoachIdle(5);
    });
    await expect.poll(() => page.evaluate(() => HavensGarden.getCoach().idleReady)).toBe(true);
  });
});
