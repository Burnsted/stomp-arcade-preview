#!/usr/bin/env node
/** Re-shot Achievements + Badge Board after mock-match fixes. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-mock-match');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-mock-match';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8821;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const report = { ver: null, achieve: {}, badges: {}, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-mm-' + name + '.png'));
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

async function runViewport(browser, label, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await boot(page);

  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForTimeout(1600);
  await shot(page, `${label}-achievements`);

  const achInfo = await page.evaluate(() => {
    const worlds = (HavensGarden.getAchieveWorlds && HavensGarden.getAchieveWorlds()) || [];
    const rows = (HavensGarden.getAchieveRows && HavensGarden.getAchieveRows()) || [];
    const sc = HavensGarden.getBoardScroll && HavensGarden.getBoardScroll();
    return {
      worlds: worlds.map((w) => ({ id: w.id, on: w.on, h: w.h })),
      rows: rows.map((r) => ({ key: r.key, y: r.y, h: r.h })),
      scroll: sc
    };
  });
  report.achieve[label] = achInfo;

  // Scrolled shot if 5th row may be off first screen
  const sc = achInfo.scroll || { max: 0 };
  if ((sc.max | 0) > 4) {
    await page.evaluate((max) => {
      if (HavensGarden.setBoardScrollY) HavensGarden.setBoardScrollY(max);
    }, sc.max);
    await page.waitForTimeout(400);
    await shot(page, `${label}-achievements-scrolled`);
  } else if (label === 'tablet') {
    // Still capture a "bottom" frame for proof all 5 rows are on screen
    await shot(page, `${label}-achievements-all-rows`);
  }

  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForTimeout(900);
  await shot(page, `${label}-badge-board`);

  const badgeInfo = await page.evaluate(() => {
    const rows = HavensGarden.getBadgeBoard() || [];
    const hits = (HavensGarden.getNavHits && HavensGarden.dump) ? null : null;
    return {
      count: rows.length,
      titles: rows.map((r) => r.title),
      scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll()
    };
  });
  report.badges[label] = badgeInfo;

  // If badge board scrolls, also capture scrolled view
  if (badgeInfo.scroll && (badgeInfo.scroll.max | 0) > 4) {
    await page.evaluate((max) => {
      if (HavensGarden.setBoardScrollY) HavensGarden.setBoardScrollY(max);
    }, badgeInfo.scroll.max);
    await page.waitForTimeout(400);
    await shot(page, `${label}-badge-board-scrolled`);
  }

  await page.close();
}

const browser = await chromium.launch({ headless: true });
try {
  await runViewport(browser, 'tablet', { width: 1024, height: 768 });
  await runViewport(browser, 'phone', { width: 390, height: 844 });
} catch (err) {
  console.error(err);
  report.error = String(err && err.stack || err);
}
await browser.close();
server.kill('SIGTERM');

const reportPath = path.join(OUT, 'report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
fs.copyFileSync(reportPath, path.join(ART, 'ted-mm-report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.error ? 1 : 0);
