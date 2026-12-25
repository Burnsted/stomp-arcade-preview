#!/usr/bin/env node
/**
 * Milestone 1 headless 390×844 verification shots → /opt/cursor/artifacts/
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
  const path = join(OUT, `m1-${name}.png`);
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
  const bootInfo = await page.evaluate(() => ({ ver: HavensGarden.VER, state: HavensGarden.getState() }));
  console.log('boot', bootInfo);

  // Home — all places exposed
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(250);
  await shot(page, '01-home');

  // Greenhouse interior — pots on beds (no 1.5× stretch)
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
  await shot(page, '02-greenhouse');

  // Bug Book
  await page.evaluate(() => HavensGarden.enterBugBook());
  await page.waitForFunction(() => HavensGarden.getState() === 'BUGBOOK');
  await page.waitForTimeout(250);
  await shot(page, '03-bugbook');

  // Shop — opaque panel
  await page.evaluate(() => HavensGarden.enterShop());
  await page.waitForFunction(() => HavensGarden.getState() === 'SHOP');
  await page.waitForTimeout(250);
  await shot(page, '04-shop');

  // Hive — honey jars on shelf
  await page.evaluate(() => {
    HavensGarden.enterHive();
    HavensGarden.debugHiveSetNectar(40);
    HavensGarden.debugHiveFillShelf();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'HIVE');
  await page.waitForTimeout(350);
  await shot(page, '05-hive');

  // Achievements
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE');
  await page.waitForTimeout(250);
  await shot(page, '06-achievements');

  // Four runner worlds
  const worlds = ['market', 'meadow', 'bee', 'greenhouse'];
  for (const wid of worlds) {
    await page.evaluate((id) => {
      HavensGarden.ensureWorldProgress();
      HavensGarden.getExtras().worlds.unlocked[id] = 1;
      HavensGarden.selectRunWorld(id);
      HavensGarden.startRunner(false, { worldId: id, skipIntro: 1, seed: 42 });
      if (window.HGRunner) {
        HGRunner.debugSetEntities([
          { kind: 'flower', type: 'sunflower', lane: 1, z: 0.7, high: 0, taken: 0 },
          { kind: 'flower', type: 'daisy', lane: 0, z: 1.0, high: 0, taken: 0 },
          { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 0.35, hit: 0 },
          { kind: 'power', type: 'magnet', lane: 1, z: 1.2, high: 0, taken: 0 }
        ]);
        const cv = document.querySelector('canvas');
        HGRunner.draw(cv.getContext('2d'), Assets);
      }
    }, wid);
    await page.waitForTimeout(200);
    await shot(page, `07-runner-${wid}`);
  }

  // CBN picker — 29 pictures still present
  await page.evaluate(() => HavensGarden.enterCbnMap());
  await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
  await page.waitForTimeout(400);
  const cbn = await page.evaluate(() => {
    const s = HavensGarden.getCbn && HavensGarden.getCbn();
    return s || { libCount: (window.HGCbn && HGCbn.getState && HGCbn.getState()) };
  });
  console.log('cbn', cbn);
  await shot(page, '08-cbn-picker');

  // Edge: sell at 0 stays disabled; world switch persists
  const edge = await page.evaluate(() => {
    HavensGarden.enterMarket();
    const ex = HavensGarden.getExtras();
    // empty stock
    ex.marketBouquets = [];
    HavensGarden.setBouquet([]);
    // hive shelf empty via re-enter path
    const beforeCoins = (ex.flowerPoints | 0);
    // tap sell APIs
    const rJar = HGLoop.sellJar(ex, 0, () => {}, () => {});
    const rFl = HGLoop.sellFlower(ex, [], () => {});
    // world switch + persist
    HavensGarden.ensureWorldProgress();
    HavensGarden.getExtras().worlds.unlocked.bee = 1;
    HavensGarden.selectRunWorld('bee');
    HavensGarden.snapshotRuntime('edge');
    return {
      sellJarOk: !!(rJar && rJar.ok),
      sellFlowerOk: !!(rFl && rFl.ok),
      coinsBefore: beforeCoins,
      coinsAfter: HavensGarden.getExtras().flowerPoints | 0,
      world: HavensGarden.currentRunWorldId()
    };
  });
  await page.waitForTimeout(200);
  await shot(page, '09-market-sell-at-0');

  // Reload persistence check
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER, null, { timeout: 120000 });
  await page.waitForTimeout(400);
  const afterReload = await page.evaluate(() => {
    HavensGarden.ensureWorldProgress();
    return {
      world: HavensGarden.currentRunWorldId(),
      unlockedBee: !!(HavensGarden.getExtras().worlds.unlocked.bee)
    };
  });
  console.log('edge', edge);
  console.log('afterReload', afterReload);

  await browser.close();
  server.close();
  console.log(JSON.stringify({ boot: bootInfo, edge, afterReload }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
