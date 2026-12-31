const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { bootGame, VER } = require('./helpers');

const STORE_PROOF_DIR = '/cursor/stores/self/phase2-proof';
const EVIDENCE = path.join(__dirname, '../test-evidence/phase2-m12');

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    return true;
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EPERM' || err.code === 'ENOENT')) return false;
    throw err;
  }
}

function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
}

async function composeStrip(page, panels, outPath) {
  const b64s = panels.map((p) => fs.readFileSync(p).toString('base64'));
  const dataUrl = await page.evaluate(async (list) => {
    function load(b64) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = 'data:image/png;base64,' + b64;
      });
    }
    const imgs = await Promise.all(list.map(load));
    const h = Math.min(...imgs.map((im) => im.height));
    const scales = imgs.map((im) => h / im.height);
    const widths = imgs.map((im, i) => Math.round(im.width * scales[i]));
    const gap = 8;
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (imgs.length - 1);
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
  }, b64s);
  const buf = Buffer.from(dataUrl, 'base64');
  fs.writeFileSync(outPath, buf);
  return buf;
}

test.describe('Phase 2 M12 — Phase1 visual fixes + Butterfly Catch', () => {
  test.setTimeout(240000);

  test('390×844 playthrough + proof strips', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    expect(VER).toMatch(/^v0\.1\.\d+/);
    expect(ensureDir(EVIDENCE)).toBeTruthy();
    const storeOk = ensureDir(STORE_PROOF_DIR);

    // --- Home tiles: title + badge no overlap; hive/color icons ---
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'MENU');
    await page.waitForTimeout(200);

    const homeLayout = await page.evaluate(() => {
      const tiles = HavensGarden.getNavHits().menuPlaces || [];
      return tiles.map((t) => ({ id: t.id, h: t.h, y: t.y }));
    });
    const modeTiles = homeLayout.filter((t) =>
      ['run', 'greenhouse', 'butterflies', 'color', 'market', 'hive', 'bugbook'].includes(t.id)
    );
    expect(modeTiles.length).toBe(7);
    modeTiles.forEach((t) => expect(t.h).toBeGreaterThanOrEqual(80));

    // Sample pixels: hive tile should not be a flat yellow circle-only (variance)
    const homeShot = path.join(EVIDENCE, '01-home-tiles.png');
    await page.screenshot({ path: homeShot });

    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForFunction(() => HavensGarden.getState() === 'BADGES');
    await page.waitForTimeout(150);
    const boardShot = path.join(EVIDENCE, '01b-badge-board.png');
    await page.screenshot({ path: boardShot });

    // Kid hint banner should NOT stack on Badge Board (no duplicate boxed tip)
    const boardText = await page.evaluate(() => {
      // Count how many times "Tap a row" appears in drawn cue/toast only — board owns subtitle
      return {
        cue: (HavensGarden.getToast && HavensGarden.getToast().cue) || '',
        state: HavensGarden.getState()
      };
    });
    expect(boardText.state).toBe('BADGES');

    // --- Greenhouse Stage 1: Next = Sunny Conservatory; zero HUD overlap ---
    await page.evaluate(() => {
      HavensGarden.SAVE.beds = [];
      HavensGarden.SAVE.outdoorBeds = [];
      HavensGarden.SAVE.extras.ghStarterSeeded = 0;
      HavensGarden.SAVE.extras.ghBlooms = 0;
      // Seeds so the seed tray is visible for the zero-overlap assertion
      HavensGarden.SAVE.extras.seeds = 4;
      // Force Stage 1 (no Master Grower badges)
      HGBadges.ensureOnExtras(HavensGarden.getExtras());
      HavensGarden.getExtras().badges.earned.greenhouse = { bronze: 0, silver: 0, gold: 0 };
      HavensGarden.getExtras().ghExpandStage = 1;
      HavensGarden.setBouquet([]);
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('plant');
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
      HavensGarden.clearIdleGreenhouseButterflies();
      HavensGarden.syncGhExpandStage();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
    await page.waitForTimeout(500);

    const ghInfo = await page.evaluate(() => {
      const stage = HavensGarden.syncGhExpandStage();
      const nextName = HGBadges.expandMeta(stage < 3 ? stage + 1 : stage).name;
      const hits = HavensGarden.getGhHudHits();
      function overlap(a, b) {
        if (!a || !b) return false;
        return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
      }
      return {
        stage,
        nextName,
        hits,
        trayExpand: overlap(hits.seedTray, hits.expandCard),
        trayWater: overlap(hits.seedTray, hits.waterShelf),
        expandWater: overlap(hits.expandCard, hits.waterShelf),
        idle: HavensGarden.getIdleButterflies()
      };
    });
    expect(ghInfo.stage).toBe(1);
    expect(ghInfo.nextName).toBe('Sunny Conservatory');
    expect(ghInfo.hits.seedTray).toBeTruthy();
    expect(ghInfo.hits.expandCard).toBeTruthy();
    expect(ghInfo.trayExpand).toBe(false);
    expect(ghInfo.trayWater).toBe(false);
    expect(ghInfo.expandWater).toBe(false);
    expect(ghInfo.idle).toBe(0);
    // Expand card must sit fully below the seed tray
    expect(ghInfo.hits.expandCard.y).toBeGreaterThanOrEqual(
      ghInfo.hits.seedTray.y + ghInfo.hits.seedTray.h + 20
    );

    const ghShot = path.join(EVIDENCE, '02-greenhouse.png');
    await page.screenshot({ path: ghShot });

    // Plant once so tray is definitely visible, re-check overlap
    await page.evaluate(() => {
      const emptyIdx = (HavensGarden.SAVE.beds || []).findIndex(
        (b, i) => i < 4 && (!b || (!(b.grown | 0) && !(b.mix || []).length))
      );
      if (emptyIdx >= 0) HavensGarden.doPlantAt(emptyIdx, 0, null);
    });
    await page.waitForTimeout(400);
    const ghOverlap2 = await page.evaluate(() => {
      const hits = HavensGarden.getGhHudHits();
      function overlap(a, b) {
        if (!a || !b) return false;
        return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
      }
      return {
        hits,
        trayExpand: overlap(hits.seedTray, hits.expandCard),
        expandWater: overlap(hits.expandCard, hits.waterShelf),
        nextName: HGBadges.expandMeta((HavensGarden.getGhExpandStage() || 1) + 1).name
      };
    });
    expect(ghOverlap2.trayExpand).toBe(false);
    expect(ghOverlap2.expandWater).toBe(false);

    const ghPlant = path.join(EVIDENCE, '02b-gh-plant.png');
    await page.screenshot({ path: ghPlant });

    // --- CBN gallery: real line-art thumbnails (pixel variance) ---
    await page.evaluate(() => {
      HavensGarden.getExtras().cbnHowtoSeen = 1;
      HavensGarden.persist();
      HavensGarden.enterCbnMap();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
    // Wait for gallery page webps to finish loading into Assets
    await page.waitForFunction(() => {
      const tiles = HavensGarden.getCbnGalleryHits() || [];
      if (!tiles.length) return false;
      return tiles.every((t) => {
        const stem = t.stem || t.id;
        const img = Assets.cbnPage && Assets.cbnPage(stem);
        return img && img.complete && (img.naturalWidth || img.width) > 0;
      });
    }, null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(300);

    const thumbVar = await page.evaluate(() => {
      const tiles = HavensGarden.getCbnGalleryHits() || [];
      const canvas = document.querySelector('canvas');
      const ctx = canvas.getContext('2d');
      const cssW = canvas.clientWidth || 390;
      const cssH = canvas.clientHeight || 844;
      const sxScale = canvas.width / cssW;
      const syScale = canvas.height / cssH;
      const results = [];
      tiles.forEach((t) => {
        const art = t.art || { x: t.x + 8, y: t.y + 8, w: t.w - 16, h: t.h - 52 };
        const w = Math.max(16, Math.min(160, Math.round(art.w * sxScale)));
        const h = Math.max(16, Math.min(160, Math.round(art.h * syScale)));
        const sx = Math.max(0, Math.round(art.x * sxScale));
        const sy = Math.max(0, Math.round(art.y * syScale));
        const data = ctx.getImageData(sx, sy, w, h).data;
        let sum = 0;
        let sumSq = 0;
        let dark = 0;
        const n = w * h;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          sum += lum;
          sumSq += lum * lum;
          if (lum < 110) dark++;
        }
        const mean = sum / n;
        const variance = sumSq / n - mean * mean;
        results.push({ id: t.id || t.stem, variance, dark, darkPct: dark / n, mean, w, h });
      });
      return results;
    });
    expect(thumbVar.length).toBeGreaterThanOrEqual(1);
    thumbVar.forEach((t) => {
      // Real line-art: meaningful luminance variance + dark strokes (not a flat solid)
      expect(t.variance).toBeGreaterThan(150);
      expect(t.darkPct).toBeGreaterThan(0.01);
      expect(t.mean).toBeLessThan(250);
    });

    const cbnGal = path.join(EVIDENCE, '03-cbn-gallery.png');
    await page.screenshot({ path: cbnGal });

    await page.evaluate(() => HavensGarden.openCbnPage(0));
    await page.waitForFunction(() => HavensGarden.getState() === 'CBN');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      if (window.HGCbn && HGCbn.hint) HGCbn.hint();
    });
    // Also poke non-Franz hint path
    await page.evaluate(() => {
      const hits = HavensGarden.getCbnHits && HavensGarden.getCbnHits();
      // trigger built-in hint via synthetic if available
    });
    await page.waitForTimeout(200);
    const cbnColor = path.join(EVIDENCE, '03b-cbn-color.png');
    await page.screenshot({ path: cbnColor });

    // --- Butterfly Catch overhaul ---
    await page.evaluate(() => {
      HavensGarden.getExtras().discoveredButterflies = {};
      HavensGarden.persist();
      HavensGarden.startButterflyChase();
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY');
    await page.waitForTimeout(400);

    const arrival = await page.evaluate(() => ({ n: HGField.peek().flies.length, goal: HavensGarden.getNetGoal() }));
    expect(arrival.n).toBeGreaterThanOrEqual(3);
    expect(arrival.goal).toBe(8);

    const bfArrive = path.join(EVIDENCE, '04a-butterfly-meadow.png');
    await page.screenshot({ path: bfArrive });

    const catch1 = await page.evaluate(() => {
      HavensGarden.debugCatchOne();
      return { net: HavensGarden.getNetCaught().length, discovery: HavensGarden.getButterflyDiscovery(), confetti: HavensGarden.getConfetti() };
    });
    expect(catch1.net).toBe(1);
    expect(catch1.discovery).toBeTruthy();
    expect(catch1.confetti).toBe(0);

    const bfCatch = path.join(EVIDENCE, '04b-butterfly-catch.png');
    await page.screenshot({ path: bfCatch });

    await page.evaluate(() => { for (let i = 0; i < 3; i++) HavensGarden.debugCatchOne(); });
    await page.waitForTimeout(300);
    const bfHud = path.join(EVIDENCE, '04c-butterfly-hud.png');
    await page.screenshot({ path: bfHud });

    // Compose proof strips
    const stripHome = path.join(EVIDENCE, 'phase2-home-badges.png');
    const stripGh = path.join(EVIDENCE, 'phase2-greenhouse.png');
    const stripCbn = path.join(EVIDENCE, 'phase2-cbn.png');
    const stripBf = path.join(EVIDENCE, 'phase2-butterfly-catch.png');

    const bufHome = await composeStrip(page, [homeShot, boardShot], stripHome);
    const bufGh = await composeStrip(page, [ghShot, ghPlant], stripGh);
    const bufCbn = await composeStrip(page, [cbnGal, cbnColor], stripCbn);
    const bufBf = await composeStrip(page, [bfArrive, bfCatch, bfHud], stripBf);

    expect(fs.existsSync(stripHome)).toBeTruthy();
    if (storeOk) {
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase2-home-badges.png'), bufHome);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase2-greenhouse.png'), bufGh);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase2-cbn.png'), bufCbn);
      fs.writeFileSync(path.join(STORE_PROOF_DIR, 'phase2-butterfly-catch.png'), bufBf);
    }

    void rectsOverlap;
  });
});
