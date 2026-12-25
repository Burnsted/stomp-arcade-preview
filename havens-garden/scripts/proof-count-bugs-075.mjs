#!/usr/bin/env node
/**
 * Ted v0.1.75 — harvest double-count + bouquet sale count proof.
 * Reports counters before/after both sequences; screenshots greenhouse
 * achievement progress + market.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-count-075');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8875;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = { ver: null, harvest: {}, sale: {}, shots: [], ok: false, error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-count075-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  return p1;
}

function counters(ex) {
  const c = (ex.badges && ex.badges.counters) || {};
  const s = ex.stats || {};
  return {
    flowersGrown: c.flowersGrown | 0,
    ghBlooms: ex.ghBlooms | 0,
    bouquetsSold: c.bouquetsSold | 0,
    sales: s.sales | 0,
    flowersSold: s.flowersSold | 0,
    jarsSold: s.jarsSold | 0
  };
}

try {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready && window.HGBadges && window.HGLoop,
    null, { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);

  // ——— 1) Harvest double-count sequence ———
  report.harvest = await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.ghBlooms = 0;
    EX.honey = 20;
    EX.marketBouquets = [];
    EX.stats = { sales: 0, jarsSold: 0, flowersSold: 0, coinsEarned: 0, cascades: 0 };
    EX.badges = HGBadges.freshBadgeState();
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.beds = [];
    for (let i = 0; i < 16; i++) {
      if (i < 4) {
        HavensGarden.SAVE.beds.push({
          mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0
        });
      } else {
        HavensGarden.SAVE.beds.push(null);
      }
    }
    HavensGarden.syncGhExpandStage();
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();

    const snap = () => {
      const ex = HavensGarden.getExtras();
      const c = (ex.badges && ex.badges.counters) || {};
      return {
        flowersGrown: c.flowersGrown | 0,
        ghBlooms: ex.ghBlooms | 0,
        outdoor: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length,
        indoor: (HavensGarden.SAVE.beds || []).filter(Boolean).length
      };
    };

    const before = snap();
    const ok = HavensGarden.clipBed(0, 0);
    const after = snap();
    return { before, after, ok: !!ok };
  });

  await page.waitForTimeout(600);
  await shot(page, 'after-indoor-pick-outdoor');

  // Badge board — Master Grower progress
  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForTimeout(700);
  await shot(page, 'badge-board-grow-progress');

  // Also Achievements if present
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForTimeout(700);
  await shot(page, 'achievements-after-harvest');

  // ——— 2) Sale count sequence ———
  report.sale = await page.evaluate(() => {
    const EX = HavensGarden.getExtras();
    EX.stats = { sales: 0, jarsSold: 0, flowersSold: 0, coinsEarned: 0, cascades: 0 };
    EX.badges = HGBadges.freshBadgeState();
    EX.marketBouquets = [{ id: 'bq1', kinds: ['daisy', 'tulip', 'daisy'] }];
    HavensGarden.setBouquet(['sunflower']);

    const snap = () => {
      const ex = HavensGarden.getExtras();
      const c = (ex.badges && ex.badges.counters) || {};
      const s = ex.stats || {};
      return {
        sales: s.sales | 0,
        flowersSold: s.flowersSold | 0,
        bouquetsSold: c.bouquetsSold | 0,
        marketBouquets: (ex.marketBouquets || []).length,
        loose: (HavensGarden.SAVE.bouquet || []).length
      };
    };

    const before = snap();

    // Sell loose flower (must NOT bump bouquetsSold)
    const flowerR = HGLoop.sellFlower(EX, HavensGarden.SAVE.bouquet, (n) => {
      EX.flowerPoints = (EX.flowerPoints | 0) + n;
    });
    // Mirror UI: flower sell does not claim bouquetSold
    HavensGarden.claimBadges({});
    const afterFlower = snap();

    // Sell one bouquet (must add exactly +1 bouquetsSold)
    const bqR = HGLoop.sellBouquet(EX, (n) => {
      EX.flowerPoints = (EX.flowerPoints | 0) + n;
    });
    HavensGarden.claimBadges({ bouquetSold: 1 });
    const afterBouquet = snap();

    return {
      before,
      flowerR,
      afterFlower,
      bqR,
      afterBouquet
    };
  });

  await page.evaluate(() => {
    // Restock one bouquet + one flower for the market screenshot
    const EX = HavensGarden.getExtras();
    EX.marketBouquets = [{ id: 'bq-shot', kinds: ['daisy'] }];
    HavensGarden.setBouquet(['tulip']);
    HavensGarden.enterMarket();
  });
  await page.waitForTimeout(800);
  await shot(page, 'market-after-sales');

  await browser.close();

  const h = report.harvest;
  const s = report.sale;
  const harvestOk = h.ok
    && h.before.flowersGrown === 0 && h.before.ghBlooms === 0
    && h.after.flowersGrown === 4 && h.after.ghBlooms === 4
    && h.after.outdoor === 4 && h.after.indoor === 0;
  const saleOk = s.flowerR && s.flowerR.ok && s.bqR && s.bqR.ok
    && s.afterFlower.sales === 1 && s.afterFlower.flowersSold === 1 && s.afterFlower.bouquetsSold === 0
    && s.afterBouquet.bouquetsSold === 1
    && s.afterBouquet.sales === 2;

  report.ok = !!(harvestOk && saleOk);
  report.checks = { harvestOk, saleOk };
} catch (e) {
  report.error = String(e && e.stack || e);
} finally {
  try { server.kill('SIGTERM'); } catch (e2) {}
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.copyFileSync(path.join(OUT, 'report.json'), path.join(ART, 'ted-count075-report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
