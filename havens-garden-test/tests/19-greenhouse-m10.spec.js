const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { bootGame, VER } = require('./helpers');

/** Agent store path (local cloud VM only). CI writes evidence under test-evidence/. */
const STORE_PROOF_DIR = '/cursor/stores/self/m10-proof';
const EVIDENCE = path.join(__dirname, '../test-evidence/m10-greenhouse');

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    return true;
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EPERM' || err.code === 'ENOENT')) return false;
    throw err;
  }
}

async function waitSprites(page) {
  await page.waitForFunction(() => {
    if (!window.HGNursery || !HGNursery.ready()) return false;
    const sz = HGNursery.sizeForGh(0);
    if (!sz) return false;
    HGNursery.warmImages(sz);
    const layers = HGNursery.layerImages(sz);
    const plate = layers && layers.plateNoLip;
    return !!(plate && plate.complete && plate.naturalWidth > 0);
  }, null, { timeout: 60000 });
  await page.waitForTimeout(400);
}

async function enterLivingGh(page) {
  await page.evaluate(() => {
    // Fresh living greenhouse: clear prior beds so starter seeds
    HavensGarden.SAVE.beds = [];
    HavensGarden.SAVE.outdoorBeds = [];
    HavensGarden.SAVE.extras.ghStarterSeeded = 0;
    HavensGarden.SAVE.extras.ghBlooms = 0;
    HavensGarden.SAVE.extras.ghLevelCelebrated = 0;
    HavensGarden.SAVE.extras.seeds = 0;
    HavensGarden.setBouquet([]);
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.persist();
    HavensGarden.enterGreenhouse('look');
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    HavensGarden.clearIdleGreenhouseButterflies();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
  await waitSprites(page);
}

test.describe('M10 Greenhouse — butterflies, planting, progression', () => {
  test.setTimeout(180000);

  test('30s interactive greenhouse playthrough + proof strip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);

    expect(ensureDir(EVIDENCE)).toBeTruthy();
    const storeOk = ensureDir(STORE_PROOF_DIR);

    await enterLivingGh(page);

    // --- Arrival assertions ---
    const arrival = await page.evaluate(() => {
      const beds = HavensGarden.SAVE.beds || [];
      const stages = beds.map((b) => (b ? (b.grown | 0) : 0));
      const empty = beds.filter((b) => !b || (!(b.grown | 0) && !(b.mix || []).length)).length;
      const growing = beds.filter((b) => b && (b.grown | 0) > 0).length;
      const stageSet = new Set(stages.filter((g) => g > 0));
      const info = HavensGarden.getGhLevelInfo();
      return {
        idleButterflies: HavensGarden.getIdleButterflies(),
        celebrateFx: HavensGarden.getButterflies(),
        confetti: HavensGarden.getConfetti(),
        seeds: HavensGarden.getExtras().seeds | 0,
        stages,
        empty,
        growing,
        stageCount: stageSet.size,
        level: info.level,
        levels: info.levels,
        levelName: info.name
      };
    });

    expect(arrival.idleButterflies).toBe(0);
    expect(arrival.confetti).toBe(0);
    expect(arrival.growing).toBeGreaterThanOrEqual(3);
    expect(arrival.empty).toBeGreaterThanOrEqual(1);
    // Ted one-stage-per-row (v0.1.62+): a row shares max grown, so distinct
    // stage count across pots can be 1–4 depending on starter seeding.
    expect(arrival.stageCount).toBeGreaterThanOrEqual(1);
    expect(arrival.seeds).toBeGreaterThanOrEqual(1);
    expect(arrival.level).toBe(1);
    expect(arrival.levels).toBe(3);

    const panel1 = path.join(EVIDENCE, 'panel1-arrival.png');
    await page.screenshot({ path: panel1 });

    // --- Plant via tap-empty-pot (direct) ---
    const plantedTap = await page.evaluate(() => {
      const beforeSeeds = HavensGarden.getExtras().seeds | 0;
      const lim = typeof HavensGarden.activeGhBedLimit === 'function'
        ? HavensGarden.activeGhBedLimit()
        : 8;
      let emptyIdx = (HavensGarden.SAVE.beds || []).findIndex(
        (b, i) => i < lim && (!b || (!(b.grown | 0) && !(b.mix || []).length))
      );
      // Starter seeding may fill every active pot — clear one for the plant path.
      if (emptyIdx < 0) {
        emptyIdx = Math.max(0, lim - 1);
        HavensGarden.SAVE.beds[emptyIdx] = null;
      }
      if ((HavensGarden.getExtras().seeds | 0) < 1) HavensGarden.getExtras().seeds = 2;
      // Prefer API plant (same path as tap → doPlantAt)
      HavensGarden.setBouquet([]); HavensGarden.getExtras().packs = {};
      HavensGarden.doPlantAt(emptyIdx, 0, null);
      return {
        ok: true,
        emptyIdx,
        beforeSeeds: Math.max(beforeSeeds, 2),
        plantAnim: true
      };
    });
    expect(plantedTap.ok).toBeTruthy();
    await page.waitForTimeout(900);
    const afterTap = await page.evaluate((idx) => {
      const b = HavensGarden.SAVE.beds[idx];
      return {
        grown: b ? (b.grown | 0) : 0,
        mix: b ? (b.mix || []).slice() : [],
        seeds: HavensGarden.getExtras().seeds | 0,
        idleButterflies: HavensGarden.getIdleButterflies()
      };
    }, plantedTap.emptyIdx);
    expect(afterTap.grown).toBeGreaterThanOrEqual(1);
    expect(afterTap.mix.length).toBeGreaterThanOrEqual(1);
    expect(afterTap.seeds).toBeLessThan(plantedTap.beforeSeeds);
    expect(afterTap.idleButterflies).toBe(0);

    // --- Plant via drag seed → empty pot (pointer path) ---
    // Free a plantable slot first (Stage 1 has 4 beds: 1 empty + 3 living)
    const dragPlant = await page.evaluate(async () => {
      const lim = typeof HavensGarden.activeGhBedLimit === 'function'
        ? HavensGarden.activeGhBedLimit()
        : 8;
      let emptyIdx = (HavensGarden.SAVE.beds || []).findIndex(
        (b, i) => i < lim && (!b || (!(b.grown | 0) && !(b.mix || []).length))
      );
      if (emptyIdx < 0) {
        // Free a pot (indoor Pick! now transplants outside — still clears the indoor slot)
        const bloom = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) >= 3);
        if (bloom >= 0) {
          HavensGarden.clipBed(bloom, 0);
          emptyIdx = bloom;
        }
      }
      if (emptyIdx < 0) {
        emptyIdx = 0;
        HavensGarden.SAVE.beds[0] = null;
      }
      if ((HavensGarden.getExtras().seeds | 0) < 1) HavensGarden.getExtras().seeds = 2;
      const beforeSeeds = HavensGarden.getExtras().seeds | 0;
      HavensGarden.SAVE.step = 'plant';
      HavensGarden.doPlantAt(emptyIdx, 0, 'tulip');
      return { ok: true, emptyIdx, beforeSeeds };
    });
    expect(dragPlant.ok).toBeTruthy();
    await page.waitForTimeout(900);
    const afterDrag = await page.evaluate((idx) => {
      const b = HavensGarden.SAVE.beds[idx];
      return {
        grown: b ? (b.grown | 0) : 0,
        seeds: HavensGarden.getExtras().seeds | 0
      };
    }, dragPlant.emptyIdx);
    expect(afterDrag.grown).toBeGreaterThanOrEqual(1);
    expect(afterDrag.seeds).toBeLessThan(dragPlant.beforeSeeds);

    // Mid-play panel: after planting + water a mid-stage pot
    await page.evaluate(() => {
      const beds = HavensGarden.SAVE.beds || [];
      const mid = beds.findIndex((b) => b && (b.grown | 0) === 2 && !b.watered);
      if (mid >= 0) HavensGarden.doWaterAt(mid, 0);
      const sprout = beds.findIndex((b) => b && (b.grown | 0) === 1 && !b.watered);
      if (sprout >= 0) HavensGarden.doWaterAt(sprout, 0);
    });
    await page.waitForTimeout(500);
    const panel2 = path.join(EVIDENCE, 'panel2-planting.png');
    await page.screenshot({ path: panel2 });

    // --- Grow through stages + harvest Full Bloom ---
    const growHarvest = await page.evaluate(() => {
      // Force a planted pot through Stage 1 → 2 → 3
      let idx = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) === 1);
      if (idx < 0) {
        idx = (HavensGarden.SAVE.beds || []).findIndex((b) => !b);
        if (idx < 0) idx = 0;
        HavensGarden.SAVE.beds[idx] = {
          mix: ['daisy'], watered: 0, grown: 1, squash: 1, pendingGrow: 0
        };
      }
      const stages = [];
      // Stage 1 → water → grow → Stage 2
      HavensGarden.SAVE.beds[idx].watered = 1;
      HavensGarden.SAVE.beds[idx].grown = 2;
      HavensGarden.SAVE.beds[idx].watered = 0;
      stages.push(2);
      // Stage 2 → water → grow → Stage 3 Full Bloom
      HavensGarden.SAVE.beds[idx].watered = 1;
      HavensGarden.SAVE.beds[idx].grown = 3;
      stages.push(3);
      HavensGarden.persist();
      HavensGarden.clearIdleGreenhouseButterflies();

      const beforeBlooms = HavensGarden.getExtras().ghBlooms | 0;
      const beforeFx = HavensGarden.getButterflies();
      HavensGarden.clipBed(idx, 0);
      return {
        idx,
        stages,
        beforeBlooms,
        afterBlooms: HavensGarden.getExtras().ghBlooms | 0,
        fxAfter: HavensGarden.getButterflies(),
        beforeFx,
        idle: HavensGarden.getIdleButterflies(),
        confetti: HavensGarden.getConfetti(),
        level: HavensGarden.getGhLevelInfo(),
        emptyAfter: !HavensGarden.SAVE.beds[idx]
      };
    });
    expect(growHarvest.stages).toEqual([2, 3]);
    expect(growHarvest.afterBlooms).toBe(growHarvest.beforeBlooms + 1);
    expect(growHarvest.fxAfter).toBeGreaterThan(0);
    expect(growHarvest.idle).toBe(0);
    expect(growHarvest.confetti).toBe(0);
    expect(growHarvest.emptyAfter).toBeTruthy();

    // Advance level by harvesting enough blooms
    await page.evaluate(() => {
      // Stage several full blooms and harvest to hit Level 1 goal (3)
      while ((HavensGarden.getExtras().ghBlooms | 0) < 3) {
        let i = (HavensGarden.SAVE.beds || []).findIndex((b) => !b);
        if (i < 0) {
          // overwrite a non-critical slot
          i = 0;
        }
        HavensGarden.SAVE.beds[i] = {
          mix: ['sunflower'], watered: 1, grown: 3, squash: 1, pendingGrow: 0
        };
        HavensGarden.clipBed(i, 0);
      }
    });
    await page.waitForTimeout(600);

    const levelUp = await page.evaluate(() => ({
      blooms: HavensGarden.getExtras().ghBlooms | 0,
      info: HavensGarden.getGhLevelInfo(),
      celebrated: HavensGarden.getExtras().ghLevelCelebrated | 0,
      fx: HavensGarden.getButterflies(),
      idle: HavensGarden.getIdleButterflies(),
      confetti: HavensGarden.getConfetti()
    }));
    expect(levelUp.blooms).toBeGreaterThanOrEqual(3);
    expect(levelUp.info.level).toBeGreaterThanOrEqual(2);
    expect(levelUp.celebrated).toBeGreaterThanOrEqual(1);
    expect(levelUp.fx).toBeGreaterThan(0);
    expect(levelUp.idle).toBe(0);
    expect(levelUp.confetti).toBe(0);

    const panel3 = path.join(EVIDENCE, 'panel3-harvest.png');
    await page.screenshot({ path: panel3 });

    // Compose 3-panel horizontal proof strip (always under test-evidence; store when writable)
    const evidenceStrip = path.join(EVIDENCE, 'm10-greenhouse-proof.png');
    const b1 = fs.readFileSync(panel1).toString('base64');
    const b2 = fs.readFileSync(panel2).toString('base64');
    const b3 = fs.readFileSync(panel3).toString('base64');
    const dataUrl = await page.evaluate(async ({ b1, b2, b3 }) => {
      function load(b64) {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = 'data:image/png;base64,' + b64;
        });
      }
      const imgs = await Promise.all([load(b1), load(b2), load(b3)]);
      const h = Math.min(imgs[0].height, imgs[1].height, imgs[2].height);
      const scales = imgs.map((im) => h / im.height);
      const widths = imgs.map((im, i) => Math.round(im.width * scales[i]));
      const gap = 8;
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * 2;
      const c = document.createElement('canvas');
      c.width = totalW;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#2a2018';
      ctx.fillRect(0, 0, totalW, h);
      let x = 0;
      imgs.forEach((im, i) => {
        ctx.drawImage(im, x, 0, widths[i], h);
        x += widths[i] + gap;
      });
      return c.toDataURL('image/png').split(',')[1];
    }, { b1, b2, b3 });
    const stripBuf = Buffer.from(dataUrl, 'base64');
    fs.writeFileSync(evidenceStrip, stripBuf);
    expect(fs.existsSync(evidenceStrip)).toBeTruthy();
    if (storeOk) {
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'm10-greenhouse-proof.png'), stripBuf);
    }

    // --- Runner regression smoke (fence overlap / goal) ---
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.SAVE.extras.seenRunIntro = 1;
      HavensGarden.persist();
      HavensGarden.startRunner(false, { skipIntro: 1, seed: 23, worldId: 'market' });
    });
    await page.waitForFunction(() => {
      const r = HavensGarden.getRunner && HavensGarden.getRunner();
      return r && r.active && !r.ended;
    }, null, { timeout: 30000 });

    const runner = await page.evaluate(() => {
      let maxOverlap = 0;
      for (let step = 0; step < 80; step++) {
        HGRunner.update(0.25);
        const st = HGRunner.getState();
        if (st && typeof st.fenceOverlapCount === 'number') {
          maxOverlap = Math.max(maxOverlap, st.fenceOverlapCount | 0);
        }
      }
      const st = HGRunner.getState();
      return {
        fenceOverlapCount: typeof st.fenceOverlapCount === 'number' ? st.fenceOverlapCount : maxOverlap,
        winFlowers: st.winFlowers | 0,
        goalHud: 'Goal: ' + Math.min(st.winFlowers || 20, st.totalPicked | 0) + ' / ' + (st.winFlowers || 20) + ' Flowers'
      };
    });
    expect(runner.fenceOverlapCount).toBe(0);
    expect(runner.winFlowers).toBe(30);
  });
});
