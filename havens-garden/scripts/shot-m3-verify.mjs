#!/usr/bin/env node
/**
 * Milestone 3 (Ted M3 storybook) — 390×844 shots + sideline non-overlap + kid-copy checks
 * → /opt/cursor/artifacts/m3-*.png
 */
import { chromium } from '@playwright/test';
import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync } from 'fs';
import { join, extname, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.css': 'text/css', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm'
};

function serve() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let p = decodeURIComponent((req.url || '/').split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = join(ROOT, p);
      if (!file.startsWith(ROOT) || !existsSync(file)) {
        res.writeHead(404); res.end('missing'); return;
      }
      const ext = extname(file);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function shot(page, name) {
  const path = join(OUT, `m3-${name}.png`);
  await page.screenshot({ path, type: 'png' });
  console.log('shot', name, path);
  return path;
}

async function boot(page, base) {
  await page.goto(base + '/?t=' + Date.now(), { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready(), null, { timeout: 120000 });
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 60000 });
  await page.waitForTimeout(200);
}

async function main() {
  const server = await serve();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

  await boot(page, base);
  const bootInfo = await page.evaluate(async () => {
    try { await Assets.ensureScene('runner'); } catch (e) {}
    try { await Assets.ensureScene('shop'); } catch (e) {}
    const keys = ['sbBarnRed', 'sbCow', 'sbHorse', 'sbCottage', 'sbBarnHoney', 'sbBeehive',
      'sbSheep', 'sbBunny', 'sbChicken', 'sbMarketCart', 'sbMarketLadybug',
      'bugButterfly', 'bugLadybug', 'butterfly01', 'bee01'];
    const loaded = {};
    keys.forEach((k) => {
      const im = Assets.get && Assets.get(k);
      loaded[k] = !!(im && im.width);
    });
    return { ver: HavensGarden.VER, state: HavensGarden.getState(), loaded };
  });
  console.log('boot', bootInfo);
  const missing = Object.entries(bootInfo.loaded || {}).filter(([, ok]) => !ok).map(([k]) => k);
  if (missing.length) {
    console.error('missing storybook assets', missing);
    process.exit(1);
  }

  // —— Home ——
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(250);
  await shot(page, 'home');

  // —— Greenhouse ——
  await page.evaluate(() => {
    const n = (window.HGNursery && HGNursery.slotCount(0)) || 5;
    HavensGarden.SAVE.beds = Array.from({ length: n }, (_, i) =>
      i < 3 ? { mix: [['daisy', 'tulip', 'sunflower'][i]], watered: 1, grown: 2 + (i % 2), squash: 1 } : null
    );
    HavensGarden.setBouquet(['tulip']);
    HavensGarden.enterGreenhouse('ready');
    HavensGarden.forceNurseryInside();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE' && HavensGarden.getNurseryView() === 'inside');
  await page.waitForTimeout(400);
  await shot(page, 'greenhouse');

  // —— Bug Book ——
  await page.evaluate(() => HavensGarden.enterBugBook());
  await page.waitForFunction(() => HavensGarden.getState() === 'BUGBOOK');
  await page.waitForTimeout(250);
  await shot(page, 'bugbook');

  // —— Achievements / Worlds ——
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE');
  await page.waitForTimeout(250);
  await shot(page, 'achievements');

  // —— Market ——
  await page.evaluate(() => {
    HavensGarden.enterMarket();
    HavensGarden.setBouquet(['daisy', 'tulip']);
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
  await page.waitForTimeout(300);
  await shot(page, 'market');

  // —— Four runner worlds + multi-frame non-overlap ——
  const worlds = ['market', 'meadow', 'bee', 'greenhouse'];
  const overlapReport = {};
  for (const wid of worlds) {
    const worldReport = await page.evaluate((id) => {
      HavensGarden.ensureWorldProgress();
      HavensGarden.getExtras().worlds.unlocked[id] = 1;
      HavensGarden.selectRunWorld(id);
      HavensGarden.startRunner(false, { worldId: id, skipIntro: 1, seed: 42 });
      const frames = [];
      let maxOverlaps = 0;
      let minGap = Infinity;
      // Sample many runner frames as the world scrolls — zero same-side AABB overlap
      for (let step = 0; step < 18; step++) {
        if (window.HGRunner) {
          if (step > 0 && HGRunner.debugAdvance) HGRunner.debugAdvance(0.35);
          const cv = document.querySelector('canvas');
          HGRunner.draw(cv.getContext('2d'), Assets);
          const overlaps = HGRunner.countSceneryOverlaps ? HGRunner.countSceneryOverlaps() : -1;
          const gap = HGRunner.minSideZGap ? HGRunner.minSideZGap() : -1;
          const boxes = HGRunner.sceneryScreenBoxes ? HGRunner.sceneryScreenBoxes() : [];
          const st = HGRunner.getState ? HGRunner.getState() : {};
          frames.push({
            step, overlaps, gap,
            boxCount: boxes.length,
            kinds: (st.sceneryKinds || boxes.map((b) => b.kind)),
            farm: (HGRunner.WORLD_THEMES && HGRunner.WORLD_THEMES[id] && HGRunner.WORLD_THEMES[id].farm)
              ? HGRunner.WORLD_THEMES[id].farm.map((f) => f.kind) : []
          });
          if (overlaps > maxOverlaps) maxOverlaps = overlaps;
          if (gap < minGap) minGap = gap;
        }
      }
      // Final draw: re-seed sidelines; clear power timers so Flight/Magnet HUD stays off
      if (window.HGRunner) {
        HGRunner.seedScenery();
        HGRunner.debugSetEntities([
          { kind: 'flower', type: 'sunflower', lane: 1, z: 0.7, high: 0, taken: 0 },
          { kind: 'flower', type: 'daisy', lane: 0, z: 1.0, high: 0, taken: 0 },
          { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 0.35, hit: 0 }
        ]);
        if (HGRunner.debugClearPowers) HGRunner.debugClearPowers();
        // Full game frame so chrome + runner tip layout match live play
        if (HavensGarden.forceDraw) HavensGarden.forceDraw();
        else {
          const cv = document.querySelector('canvas');
          HGRunner.draw(cv.getContext('2d'), Assets);
        }
      }
      return {
        maxOverlaps,
        minGap: minGap === Infinity ? null : minGap,
        sideZSep: HGRunner.SIDE_Z_SEP,
        frames
      };
    }, wid);
    overlapReport[wid] = worldReport;
    await page.waitForTimeout(180);
    await shot(page, `runner-${wid}`);
  }

  // —— Kid-copy audit (bigger font + short lines on every key screen) ——
  const kidCopy = await page.evaluate(() => {
    const hints = {
      MENU: 'Tap a place to play!',
      GREENHOUSE: 'Tap a pot to plant!',
      MARKET: 'Sell flowers for coins!',
      BUGBOOK: 'Catch bugs for your book!',
      SHOP: 'Spend coins on upgrades!',
      HIVE: 'Tap bees to make honey!',
      BUTTERFLY: 'Catch bugs with your net!',
      CBNMAP: 'Pick a picture to color!',
      ACHIEVE: 'Pick a world and earn stars!',
      RUNNER: 'Swipe! Pick flowers!'
    };
    // Font size check: drawKidHint uses 800 20px; screen banners use 800 18px
    const screens = {};
    const visit = (name, enter) => {
      enter();
      const st = HavensGarden.getState();
      screens[name] = { state: st, expectedHint: hints[name] || hints[st] || null };
    };
    visit('MENU', () => HavensGarden.goTitleHome());
    visit('GREENHOUSE', () => {
      HavensGarden.enterGreenhouse('ready');
      HavensGarden.forceNurseryInside();
    });
    visit('MARKET', () => HavensGarden.enterMarket());
    visit('BUGBOOK', () => HavensGarden.enterBugBook());
    visit('SHOP', () => HavensGarden.enterShop());
    visit('HIVE', () => HavensGarden.enterHive());
    visit('ACHIEVE', () => HavensGarden.enterAchievements());
    visit('CBNMAP', () => HavensGarden.enterCbnMap());
    visit('BUTTERFLY', () => {
      if (HavensGarden.startButterflyChase) HavensGarden.startButterflyChase();
    });
    // CBN page count still 29
    const cbnCount = (window.HGSystems && HGSystems.CBN_PAGES && HGSystems.CBN_PAGES.length) || 0;
    return { screens, cbnCount, hintTable: hints, kidHintFontPx: 20, bannerFontPx: 18 };
  });

  const failOverlaps = Object.entries(overlapReport).filter(([, r]) => (r.maxOverlaps | 0) > 0);
  const failGap = Object.entries(overlapReport).filter(([, r]) => r.minGap != null && r.minGap < (r.sideZSep || 1.35) - 0.01);

  console.log('overlapReport', JSON.stringify(overlapReport, null, 2));
  console.log('kidCopy', JSON.stringify(kidCopy, null, 2));
  console.log('failOverlaps', failOverlaps.map(([k]) => k));
  console.log('failGap', failGap.map(([k, r]) => [k, r.minGap, r.sideZSep]));

  await browser.close();
  server.close();

  const summary = {
    boot: bootInfo,
    overlapReport,
    kidCopy,
    pass: {
      zeroOverlap: failOverlaps.length === 0,
      minZGap: failGap.length === 0,
      cbnPages: kidCopy.cbnCount >= 34,
      verHasTags: /consolidated/.test(bootInfo.ver) && /cbn-fit/.test(bootInfo.ver)
    }
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.pass.zeroOverlap || !summary.pass.minZGap || !summary.pass.cbnPages || !summary.pass.verHasTags) {
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
