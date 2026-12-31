#!/usr/bin/env node
/**
 * Fix 2 proof: planting/picking no longer shows kneel + dug-dirt aisle sprite.
 * Also re-shots v0.1.66 row layout (unchanged staging).
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-gh-no-dig');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8847;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, plantPose: null, pickPose: null, labels: null, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-gh-no-dig-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  // Also write CSS 390×844
  // (deviceScaleFactor 2 → resize later in node if needed)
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

/** Empty front row so plantAnim has a pot target; other rows bloomed for Pick!. */
function plantTargetBeds() {
  const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const grown = [null, 2, 3, 3];
  const beds = [];
  for (let q = 0; q < 4; q++) {
    for (let k = 0; k < 4; k++) {
      if (grown[q] == null) beds.push(null);
      else beds.push({ mix: [kinds[q]], watered: 0, grown: grown[q], squash: 1, pendingGrow: 0 });
    }
  }
  return beds;
}

async function openTier3(page, bedsSetup, mode, opts) {
  opts = opts || {};
  await page.evaluate(({ beds, mode, withBouquet }) => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghStarterSeeded = 1;
    EX.ghExpandStage = 3;
    EX.badges = EX.badges || {};
    EX.badges.earned = EX.badges.earned || {};
    EX.badges.earned.greenhouse = { bronze: 1, silver: 1, gold: 1 };
    EX.seeds = withBouquet ? Math.max(4, EX.seeds | 0) : 0;
    // Stay on indoor tiers plate — outdoor yard hides aisle row signs
    HavensGarden.SAVE.outdoorUnlocked = 0;
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.beds = beds.slice();
    while (HavensGarden.SAVE.beds.length < 16) HavensGarden.SAVE.beds.push(null);
    if (HavensGarden.setBouquet) {
      HavensGarden.setBouquet(withBouquet ? ['tulip', 'daisy', 'sunflower', 'bluebell'] : []);
    }
    HavensGarden.SAVE.step = mode === 'plant' ? 'plant' : 'ready';
    HavensGarden.enterGreenhouse(mode || 'look');
    HavensGarden.forceGreenhouseInside();
    if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
  }, { beds: bedsSetup, mode: mode || 'look', withBouquet: !!opts.withBouquet });
  await page.waitForFunction(() => {
    const im = HGNursery.growthImg(3, 'sunflower');
    return !!(im && im.width > 100);
  }, null, { timeout: 15000 }).catch(() => {});
  for (let i = 0; i < 12; i++) {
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

  // --- 1) Unchanged Ted row layout ---
  await openTier3(page, tedBeds(), 'look', { withBouquet: false });
  await page.waitForFunction(() => {
    const s = (HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || [];
    return s.length >= 4;
  }, null, { timeout: 10000 });
  report.labels = await page.evaluate(() =>
    ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).map((s) => s.label)
  );
  await shot(page, 'row-layout-unchanged');

  // --- 2) Mid-plantAnim: must stay standing (no dug-dirt sprite) ---
  await openTier3(page, plantTargetBeds(), 'plant', { withBouquet: true });
  const plantSnap = await page.evaluate(() => {
    HavensGarden.doPlantAt(0, 0, 'tulip');
    return {
      pose: HavensGarden.getGirl().pose,
      toast: (HavensGarden.activeToastText && HavensGarden.activeToastText()) || null
    };
  });
  await page.waitForTimeout(180);
  const midPlant = await page.evaluate(() => ({
    pose: HavensGarden.getGirl().pose,
    toast: (HavensGarden.activeToastText && HavensGarden.activeToastText()) || null,
    view: HavensGarden.getNurseryView && HavensGarden.getNurseryView()
  }));
  report.plantPose = midPlant.pose;
  report.plantToast = midPlant.toast || plantSnap.toast;
  await shot(page, 'during-plant-standing');

  await page.waitForTimeout(800);
  const afterPlant = await page.evaluate(() => ({
    pose: HavensGarden.getGirl().pose,
    bed0: HavensGarden.SAVE.beds[0]
  }));
  report.afterPlant = afterPlant;
  await shot(page, 'after-plant-standing');

  // --- 3) After Pick! / clip: stay standing ---
  await openTier3(page, tedBeds(), 'look', { withBouquet: false });
  await page.evaluate(() => {
    HavensGarden.clipBed(8, 0);
  });
  await page.waitForTimeout(120);
  report.pickPose = await page.evaluate(() => HavensGarden.getGirl().pose);
  await shot(page, 'after-pick-standing');

  // Fail if still using kneel/dig poses
  if (report.plantPose === 'plant' || report.plantPose === 'pick') {
    console.error('FAIL: plantAnim still uses kneel pose', report.plantPose);
    process.exitCode = 1;
  }
  if (report.pickPose === 'plant' || report.pickPose === 'pick') {
    console.error('FAIL: clipBed still uses kneel pose', report.pickPose);
    process.exitCode = 1;
  }
  if (!report.labels || report.labels.filter((l) => l === 'Pick!').length < 2) {
    console.error('FAIL: row layout signs regresssed', report.labels);
    process.exitCode = 1;
  }
  if (!afterPlant.bed0 || !(afterPlant.bed0.grown >= 1)) {
    console.error('FAIL: planting did not place a flower', afterPlant);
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
