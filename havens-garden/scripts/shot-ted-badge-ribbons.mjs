#!/usr/bin/env node
/** Badge Board prize-ribbon medals — phone, tablet, phone scrolled + phone Market regress. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-badge-ribbons');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-badge-ribbons';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8831;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const report = { ver: null, checks: {}, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-br-' + name + '.png'));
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
  // Tablet Badge Board
  {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForTimeout(900);
    await shot(page, 'tablet-badge-board');
    report.checks.tablet = await page.evaluate(() => ({
      rows: (HavensGarden.getBadgeBoard && HavensGarden.getBadgeBoard() || []).length,
      scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll()
    }));
    await page.close();
  }

  // Phone Badge Board (top) + scrolled to last cards
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForTimeout(900);
    await shot(page, 'phone-badge-board');
    await page.evaluate(() => {
      const sc = HavensGarden.getBoardScroll && HavensGarden.getBoardScroll();
      const max = (sc && (sc.max | 0)) || 0;
      if (HavensGarden.setBoardScrollY) HavensGarden.setBoardScrollY(max);
    });
    await page.waitForTimeout(500);
    await shot(page, 'phone-badge-board-scrolled');
    report.checks.phone = await page.evaluate(() => ({
      rows: (HavensGarden.getBadgeBoard && HavensGarden.getBadgeBoard() || []).length,
      scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll()
    }));
    await page.close();
  }

  // Phone Market — sell buttons unchanged
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await boot(page);
    await page.evaluate(() => {
      const S = HavensGarden.SAVE;
      S.flowers = Math.max(S.flowers | 0, 8);
      S.bouquets = Math.max(S.bouquets | 0, 2);
      S.jars = Math.max(S.jars | 0, 2);
      if (HavensGarden.persist) HavensGarden.persist();
      if (HavensGarden.enterMarket) HavensGarden.enterMarket();
      else if (HavensGarden.goMarket) HavensGarden.goMarket();
    });
    await page.waitForTimeout(900);
    await shot(page, 'phone-market-sell');
    report.checks.market = await page.evaluate(() => {
      const hits = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
      return hits || null;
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
fs.copyFileSync(reportPath, path.join(ART, 'ted-br-report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.error ? 1 : 0);
