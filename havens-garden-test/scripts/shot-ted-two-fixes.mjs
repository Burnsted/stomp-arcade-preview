#!/usr/bin/env node
/** Phone Badge Board + tablet Achievements first screen + phone Achievements regression. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-two-fixes');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-two-fixes';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8822;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const report = { ver: null, checks: {}, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-tf-' + name + '.png'));
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  report.shots.push(name);
  console.log('shot', name);
}

async function boot(page) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(400);
  report.ver = await page.evaluate(() => HavensGarden.VER);
}

const browser = await chromium.launch({ headless: true });
try {
  // Phone Badge Board
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForTimeout(900);
    await shot(page, 'phone-badge-board');
    report.checks.phoneBadge = await page.evaluate(() => ({
      scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll(),
      rows: (HavensGarden.getBadgeBoard && HavensGarden.getBadgeBoard() || []).length
    }));
    await page.close();
  }

  // Tablet Achievements first screen
  {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => HavensGarden.enterAchievements());
    await page.waitForTimeout(1600);
    await shot(page, 'tablet-achievements');
    report.checks.tabletAchieve = await page.evaluate(() => {
      const worlds = HavensGarden.getAchieveWorlds && HavensGarden.getAchieveWorlds() || [];
      const rows = HavensGarden.getAchieveRows && HavensGarden.getAchieveRows() || [];
      const sc = HavensGarden.getBoardScroll && HavensGarden.getBoardScroll();
      return {
        scroll: sc,
        worldCount: worlds.length,
        rowKeys: rows.map((r) => r.key),
        rowBottoms: rows.map((r) => (r.y | 0) + (r.h | 0)),
        worldH: worlds[0] && worlds[0].h
      };
    });
    await page.close();
  }

  // Phone Achievements regression
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => HavensGarden.enterAchievements());
    await page.waitForTimeout(1600);
    await shot(page, 'phone-achievements');
    report.checks.phoneAchieve = await page.evaluate(() => {
      const worlds = HavensGarden.getAchieveWorlds && HavensGarden.getAchieveWorlds() || [];
      const rows = HavensGarden.getAchieveRows && HavensGarden.getAchieveRows() || [];
      return {
        scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll(),
        names: ['Flower Market', 'Butterfly Meadow', 'Bee Garden', 'Greenhouse'],
        rowKeys: rows.map((r) => r.key),
        worldOn: worlds.every((w) => w.on)
      };
    });
    await page.close();
  }
} catch (err) {
  console.error(err);
  report.error = String(err && err.stack || err);
}
await browser.close();
server.kill('SIGTERM');

const reportPath = path.join(OUT, 'report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
fs.copyFileSync(reportPath, path.join(ART, 'ted-tf-report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.error ? 1 : 0);
