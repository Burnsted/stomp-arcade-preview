const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

// These play with a finger, on the wide screen too
test.use({ hasTouch: true });

async function startRun(page, seed = 7) {
  await page.evaluate((s) => {
    HavensGarden.ensureWorldProgress();
    HavensGarden.startRunner(true, { seed: s, worldId: 'market' });
  }, seed);
  await page.waitForFunction(() => { const r = HavensGarden.getRunner(); return r && r.active && !r.ended; });
}

test.describe('Flower Run: spider chase, speed, cart sign', () => {
  test('standing still gets her caught; a flower a second keeps the spider away', async ({ page }) => {
    await bootGame(page);
    await startRun(page);
    const r = await page.evaluate(() => {
      const play = (flowers) => {
        HGRunner.reset({ seed: 7 });
        for (let i = 0; i < 60 * 45; i++) {
          const lane = HGRunner.getState().lane;
          if (i % 30 === 0) HGRunner.debugSetEntities(flowers && i % 60 === 0 ? [{ kind: 'flower', type: 'daisy', lane, z: 0.5, high: 0, taken: 0 }] : []);
          if (HGRunner.update(1 / 60)) break;
        }
        const s = HGRunner.getState();
        return { ended: s.ended, caught: !!(s.results && s.results.gameOver), sec: s.duskT, total: s.total };
      };
      return { still: play(false), picking: play(true) };
    });
    expect(r.still.caught).toBeTruthy();
    expect(r.still.sec).toBeGreaterThan(25); // level 1 gives her lots of time
    expect(r.picking.caught).toBeFalsy();
    expect(r.picking.total).toBeGreaterThan(15);
  });

  test('ten flowers win coins and a speed boost, a full basket wins more', async ({ page }) => {
    await bootGame(page);
    const before = await page.evaluate(() => HavensGarden.getExtras().flowerPoints | 0);
    await startRun(page);
    const r = await page.evaluate(() => {
      const pickOne = () => {
        HGRunner.debugSetEntities([{ kind: 'flower', type: 'daisy', lane: HGRunner.getState().lane, z: 0.3, high: 0, taken: 0 }]);
        HGRunner.update(1 / 60);
      };
      HGRunner.debugSetCollected({ daisy: 9, tulip: 0, sunflower: 0, bluebell: 0 });
      const slow = HGRunner.getState().scroll;
      pickOne();
      HGRunner.update(1 / 60);
      const boosted = HGRunner.getState();
      HGRunner.debugSetCollected({ daisy: 29, tulip: 0, sunflower: 0, bluebell: 0 });
      return { slow, fast: boosted.scroll, boosts: boosted.boostsWon, coins: HavensGarden.getExtras().flowerPoints };
    });
    expect(r.boosts).toBe(1);
    expect(r.fast).toBeGreaterThan(r.slow * 1.1);
    expect(r.coins).toBe(before + 3);
    await page.evaluate(() => {
      HGRunner.debugSetEntities([{ kind: 'flower', type: 'daisy', lane: HGRunner.getState().lane, z: 0.3, high: 0, taken: 0 }]);
    });
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('RUN_RESULTS');
    expect(await page.evaluate(() => HavensGarden.getExtras().flowerPoints)).toBe(before + 13);
  });

  test('every row can be passed from every lane, and she is kept busy', async ({ page }) => {
    await bootGame(page);
    await startRun(page);
    const r = await page.evaluate(() => {
      let stuck = 0, rows = 0, busy = 0, fences = 0, logs = 0;
      for (let seed = 1; seed <= 30; seed++) {
        for (const wins of [0, 5]) {
          HGRunner.reset({ seed: seed * 31, wins });
          const byZ = {};
          HGRunner.getState().entities.forEach((e) => {
            const row = byZ[e.z.toFixed(3)] = byZ[e.z.toFixed(3)] || { block: {}, any: 0 };
            if (e.kind !== 'ob') return;
            row.any = 1;
            if (e.type === 'fence') fences++;
            if (e.type === 'log') logs++;
            if (e.mode === 'block') row.block[e.lane] = 1;
          });
          Object.values(byZ).forEach((row) => {
            rows++;
            busy += row.any;
            for (let L = 0; L < 3; L++) if ([L - 1, L, L + 1].every((n) => n < 0 || n > 2 || row.block[n])) stuck++;
          });
        }
      }
      return { stuck, rows, busy, fences, logs };
    });
    expect(r.stuck).toBe(0);
    // Fewer than before (Ted: too many fences), but still a mix
    expect(r.fences).toBeGreaterThan(8);
    expect(r.logs).toBeGreaterThan(8);
  });

  test('wings are only for the glowing butterfly, even with the trophy', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => { HavensGarden.claimBadges({ fullBasket: 1 }); HavensGarden.clearTrophyCelebration(); });
    await startRun(page);
    const drawn = () => page.evaluate(() => {
      const cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight;
      const cx = cv.getContext('2d'); const seen = []; const real = cx.drawImage.bind(cx);
      cx.drawImage = (img, ...a) => { seen.push(img); real(img, ...a); };
      HGRunner.draw(cx, Assets, {});
      return seen.some((i) => i === Assets.get('kitBflyOrangeLeft'));
    });
    await page.evaluate(() => { HGRunner.debugNoChase(); return Assets.loadKeys(['kitBflyOrangeLeft', 'kitBflyOrangeRight']); });
    expect(await drawn()).toBe(false);
    await page.evaluate(() => {
      HGRunner.debugSetEntities([{ kind: 'power', type: 'flight', lane: HGRunner.getState().lane, z: 0.3, high: 0, taken: 0 }]);
      HGRunner.update(1 / 60);
    });
    await expect.poll(drawn).toBe(true);
  });

  test('run speeds up and later goals are longer', async ({ page }) => {
    await bootGame(page);
    await startRun(page);
    const r = await page.evaluate(() => {
      const first = HGRunner.getState().scroll;
      HGRunner.debugNoChase();
      for (let i = 0; i < 200; i++) { HGRunner.debugSetEntities([]); HGRunner.update(0.05); }
      const later = HGRunner.getState().scroll;
      HGRunner.reset({ seed: 7, worldId: 'night' });
      const n = HGRunner.getState();
      return { first, later, night: n.scroll, chaser: n.chase.id, picks: n.entities.filter((e) => e.kind === 'flower').every((e) => e.type === 'firefly'), goals: HGRunner.GOAL_STEPS };
    });
    expect(r.later).toBeGreaterThan(r.first);
    expect(r.goals).toEqual([30, 50, 70, 90, 110, 130]);
    expect(r.night).toBeGreaterThan(r.first); // night is faster, with its own chaser and fireflies
    expect(r.chaser).toBe('tickle-mosquito');
    expect(r.picks).toBeTruthy();
  });

  test('outdoor To cart! sign sends the whole load, then offers honey when there is none', async ({ page }) => {
    await bootGame(page);
    const fill = () => page.evaluate(() => {
      const S = HavensGarden.SAVE;
      S.outdoorUnlocked = 1;
      S.outdoorBeds = Array.from({ length: 12 }, (_, i) => (i < 4
        ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 } : null));
      HavensGarden.persist(); // as real play does, so a late sync can't put the old garden back
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseOutdoor();
    });
    const sign = async (label) => {
      await page.waitForFunction((l) => HavensGarden.getGhRowSigns().some((s) => s.label === l), label);
      return page.evaluate((l) => HavensGarden.getGhRowSigns().find((s) => s.label === l), label);
    };
    await page.evaluate(() => {
      const ex = HavensGarden.SAVE.extras;
      ex.honey = 0; ex.marketBouquets = [];
      ex.stats = Object.assign(ex.stats || {}, { cascades: 0 });
    });
    await fill();
    let s = await sign('To cart!');
    await page.touchscreen.tap(s.x + s.w / 2, s.y + s.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.SAVE.extras.marketBouquets.map((b) => b.kinds.length))).toEqual([4]);

    await page.evaluate(() => HavensGarden.clearTrophyCelebration());
    await fill();
    s = await sign('Get honey!');
    await page.waitForTimeout(2500); // the view stays on it, even with pots inside waiting for water
    s = await sign('Get honey!');
    await page.touchscreen.tap(s.x + s.w / 2, s.y + s.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('HIVE');
  });
});

// Ted, Dec 27: "Too many fences too often, you can't outrun the spider."
test('a slow player can win level 1, a steady one can win them all, and standing still does not win the last level', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await page.evaluate(() => {
    let seed = 1;
    const chance = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    // reacts at most every `gap` seconds and gets it right `skill` of the time
    const wins = (worldId, level, gap, skill) => {
      let won = 0;
      for (let i = 0; i < 40; i++) {
        HGRunner.reset({ seed: i * 77 + 5, wins: level - 1, worldId });
        let last = 0;
        for (let k = 0; k < 3900 && !HGRunner.update(1 / 30); k++) {
          if (k % 2 || !skill || k / 30 - last < gap) continue;
          const s = HGRunner.getState();
          if (s.ended) break;
          const obs = s.entities.filter((e) => e.kind === 'ob' && !e.hit && e.z > 0.2);
          const next = obs.filter((e) => e.lane === s.lane && e.z < 1).sort((a, b) => a.z - b.z)[0];
          if (!next && skill > 0.8) {
            // the steady one goes after the flowers too
            const f = s.entities.filter((e) => e.kind === 'flower' && !e.taken && e.z > 0.25 && e.z < 0.9).sort((a, b) => a.z - b.z)[0];
            const step = f ? Math.sign(f.lane - s.lane) : 0;
            if (step && !obs.some((e) => e.lane === s.lane + step && e.z < 0.6)) { HGRunner.changeLane(step); last = k / 30; }
            continue;
          }
          if (!next || (next.mode !== 'block' && next.z >= 0.55)) continue;
          last = k / 30;
          if (chance() > skill) continue;
          if (next.mode === 'duck') HGRunner.tryDuck();
          else if (next.mode === 'jump') HGRunner.tryJump();
          else {
            const to = [s.lane - 1, s.lane + 1].find((n) => n >= 0 && n < 3
              && !obs.some((e) => e.mode === 'block' && e.lane === n && Math.abs(e.z - next.z) < 0.3));
            if (to != null) HGRunner.changeLane(to - s.lane);
          }
        }
        const s = HGRunner.getState();
        if (s.results && s.results.won) won++;
      }
      return won / 40;
    };
    return ['market', 'night'].map((w) => ({
      slow: wins(w, 1, 0.75, 0.6), still: wins(w, 6, 1, 0), steady: [1, 2, 3, 4, 5, 6].map((lv) => wins(w, lv, 0.45, 0.9))
    }));
  });
  r.forEach((w) => {
    expect(w.slow).toBeGreaterThanOrEqual(0.75);
    expect(w.still).toBe(0);
    w.steady.forEach((share) => expect(share).toBeGreaterThanOrEqual(0.7));
  });
  expect(Math.abs(r[0].slow - r[1].slow)).toBeLessThan(0.2); // both runs equally hard
});

test('fences right across the path are the exception, and rows get closer level by level', async ({ page }) => {
  await bootGame(page);
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    return [0, 1, 2, 3, 4, 5].map((wins) => {
      let rows = 0, gates = 0;
      for (let seed = 1; seed <= 40; seed++) {
        HGRunner.reset({ seed: seed * 31, wins });
        HGRunner.debugNoChase();
        for (let k = 0; k < 10; k++) HGRunner.debugAdvance(1);
        const at = {};
        HGRunner.getState().entities.filter((e) => e.kind === 'ob').forEach((e) => { (at[e.z.toFixed(2)] = at[e.z.toFixed(2)] || []).push(e.type); });
        Object.values(at).forEach((row) => { rows++; if (row.length === 3 && row.every((t) => t === 'fence')) gates++; });
      }
      return { gates: gates / rows, sec: HGRunner.EASE[wins].rowSec };
    });
  });
  r.forEach((lv, i) => {
    expect(lv.gates).toBeLessThan(0.35);
    if (i) expect(lv.sec).toBeLessThan(r[i - 1].sec);
  });
  expect(r[0].gates).toBeLessThan(0.2);
});
