#!/usr/bin/env node
/**
 * Fix 3 proof: cartoon meadow greenhouse exterior (enter + How-to page 3),
 * and interior row layout + standing pose unchanged.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-gh-outside');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8855;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, enter: null, howto: null, interior: null, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-gh-outside-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  console.log('shot', name);
}

function tedBeds() {
  const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const grown = [0, 2, 3, 3];
  const beds = [];
  for (let q = 0; q < 4; q++) {
    for (let k = 0; k < 4; k++) {
      beds.push({ mix: [kinds[q]], watered: 0, grown: grown[q], squash: 1, pendingGrow: 0 });
    }
  }
  return beds;
}

async function prepTier(page) {
  await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.badges = { earned: { greenhouse: { bronze: 1, silver: 1, gold: 1 } } };
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 0;
    HavensGarden.SAVE.ghSize = 0;
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
  });
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready && window.HGNursery && HGNursery.ready(),
    null,
    { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);

  await prepTier(page);

  // --- Entering open exterior (player-facing drawHouseFull path) ---
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
  });
  await page.waitForFunction(() => {
    const o = Assets.greenhouse(0, true, 'day');
    const c = Assets.greenhouse(0, false, 'day');
    return !!(o && o.complete && o.width > 100 && c && c.complete && c.width > 100);
  }, null, { timeout: 90000 });
  await page.evaluate(() => HavensGarden.forceGreenhouseEnter(true));
  await page.waitForTimeout(450);
  report.enter = await page.evaluate(() => {
    const img = Assets.greenhouse(0, true, 'day');
    return {
      view: HavensGarden.getNurseryView(),
      state: HavensGarden.getState(),
      src: (img && (img.currentSrc || img.src)) || '',
      w: img && img.width,
      h: img && img.height
    };
  });
  await shot(page, 'enter-open-day');

  // Closed exterior (exit-style plate)
  await page.evaluate(() => HavensGarden.forceGreenhouseEnter(false));
  await page.waitForTimeout(250);
  await shot(page, 'enter-closed-day');

  // --- How to Play page 3 (1-based) = howtoPage 2 uses greenhouse(0,true,'day') ---
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('howto');
    else if (window.GameFlowAgentAPI && GameFlowAgentAPI.performAction) {
      GameFlowAgentAPI.performAction('enter', { mode: 'howto' });
    }
    HavensGarden.setHowtoPage(2);
  });
  await page.waitForTimeout(400);
  report.howto = await page.evaluate(() => ({
    state: HavensGarden.getState(),
    page: HavensGarden.getHowtoPage(),
    plate: (Assets.greenhouse(0, true, 'day') && (Assets.greenhouse(0, true, 'day').currentSrc || Assets.greenhouse(0, true, 'day').src)) || ''
  }));
  await shot(page, 'howto-page-3');

  // --- Interior unchanged: rows + standing ---
  await page.evaluate((beds) => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.badges = { earned: { greenhouse: { bronze: 1, silver: 1, gold: 1 } } };
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 0;
    HavensGarden.SAVE.beds = beds.slice();
    while (HavensGarden.SAVE.beds.length < 16) HavensGarden.SAVE.beds.push(null);
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    HavensGarden.SAVE.step = 'ready';
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
  }, tedBeds());
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => {
      HavensGarden.forceGreenhouseInside();
      if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
    });
    await page.waitForTimeout(120);
    const n = await page.evaluate(() =>
      ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).length
    );
    if (n >= 4) break;
  }
  report.interior = await page.evaluate(() => ({
    pose: HavensGarden.getGirl().pose,
    labels: ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).map((s) => s.label),
    girl: HavensGarden.getGirl(),
    view: HavensGarden.getNurseryView()
  }));
  await shot(page, 'interior-rows-unchanged');

  // Assertions
  if (!/gh-small-open-day\.webp/.test(report.enter.src || '')) {
    console.error('FAIL: enter plate src unexpected', report.enter);
    process.exitCode = 1;
  }
  if (report.enter.view !== 'enter') {
    console.error('FAIL: nurseryView not enter', report.enter);
    process.exitCode = 1;
  }
  if ((report.howto.page | 0) !== 2) {
    console.error('FAIL: howto page not 2 (page 3)', report.howto);
    process.exitCode = 1;
  }
  if (!report.interior || report.interior.pose === 'plant' || report.interior.pose === 'pick') {
    console.error('FAIL: interior standing pose regresssed', report.interior);
    process.exitCode = 1;
  }
  const labels = (report.interior && report.interior.labels) || [];
  if (labels.filter((l) => l === 'Pick!').length < 2) {
    console.error('FAIL: row signs regresssed', labels);
    process.exitCode = 1;
  }

  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
} catch (e) {
  report.error = String(e && e.stack || e);
  console.error(report.error);
  process.exitCode = 1;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
} finally {
  await browser.close().catch(() => {});
  server.kill('SIGTERM');
}
