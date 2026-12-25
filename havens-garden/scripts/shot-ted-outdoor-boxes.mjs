/**
 * Fix / Ted outdoor flower-box loop proof (v0.1.72):
 * outdoor boxes with flowers and no visiting ladybug;
 * market ladybug beside the cart only;
 * greenhouse interior rows unchanged.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-outdoor-boxes');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8870;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, steps: {}, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-obox-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  console.log('shot', name);
}

function tedBedsFrontBloom(kindsRow0) {
  const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const grown = [3, 2, 3, 3];
  const beds = [];
  for (let q = 0; q < 4; q++) {
    const kind = q === 0 && kindsRow0 ? kindsRow0 : kinds[q];
    for (let k = 0; k < 4; k++) {
      beds.push({
        mix: [kind], watered: 0, grown: grown[q], squash: 1, pendingGrow: 0
      });
    }
  }
  return beds;
}

function prepMaster(page) {
  return page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghStarterSeeded = 1;
    EX.ghExpandStage = 3;
    EX.badges = EX.badges || {};
    EX.badges.earned = EX.badges.earned || {};
    EX.badges.earned.greenhouse = { bronze: 1, silver: 1, gold: 1 };
    EX.marketBouquets = [];
    EX.honey = 20;
    EX.stats = EX.stats || {};
    EX.stats.cascades = 0;
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.ghSize = 0;
    HavensGarden.SAVE.step = 'ready';
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    HavensGarden.syncGhExpandStage();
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

  await prepMaster(page);

  // --- indoor full row, then transplant into outdoor boxes ---
  await page.evaluate((beds) => {
    HavensGarden.SAVE.beds = beds.slice();
    while (HavensGarden.SAVE.beds.length < 16) HavensGarden.SAVE.beds.push(null);
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
  }, tedBedsFrontBloom('daisy'));
  await page.waitForTimeout(400);

  report.steps.transplant1 = await page.evaluate(() => {
    const beforeIndoor = (HavensGarden.SAVE.beds || []).filter(Boolean).length;
    const idx = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) >= 3);
    const ok = HavensGarden.clipBed(idx >= 0 ? idx : 0, 0);
    const indoorLeft = (HavensGarden.SAVE.beds || []).filter(Boolean).length;
    return {
      ok,
      beforeIndoor,
      indoorLeft,
      indoorCleared: beforeIndoor - indoorLeft,
      outdoor: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length,
      market: (HavensGarden.getExtras().marketBouquets || []).length
    };
  });

  // Second row so outdoor boxes look fuller
  await page.evaluate(() => {
    const idx = (HavensGarden.SAVE.beds || []).findIndex((b) => b && (b.grown | 0) >= 3);
    if (idx >= 0) HavensGarden.clipBed(idx, 0);
  });
  report.steps.transplant2 = await page.evaluate(() => ({
    outdoor: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length,
    outdoorKinds: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).map((b) => (b.mix || [])[0])
  }));

  await page.evaluate(() => HavensGarden.forceGreenhouseOutdoor());
  await page.waitForTimeout(500);
  report.steps.outdoorNoLadybug = await page.evaluate(() => ({
    outdoor: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length,
    signs: ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).map((s) => s.label),
    visitFlag: HavensGarden.getExtras().ladybugOutdoorVisit
  }));
  await shot(page, 'outdoor-boxes-no-ladybug');

  // Send to market via To cart!
  report.steps.sendMarket = await page.evaluate(() => {
    const before = (HavensGarden.getExtras().marketBouquets || []).length;
    const r = HavensGarden.sendOutdoorBloomsToMarket(null);
    return {
      r,
      before,
      after: (HavensGarden.getExtras().marketBouquets || []).length,
      outdoorLeft: (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length
    };
  });

  // --- market: ladybug beside cart ---
  await page.evaluate(() => HavensGarden.enterMarket());
  await page.waitForTimeout(600);
  report.steps.market = await page.evaluate(() => ({
    state: HavensGarden.getState(),
    bouquets: (HavensGarden.getExtras().marketBouquets || []).length,
    sold: (() => {
      const r = HGLoop.sellBouquet(HavensGarden.getExtras(), (n) => {
        HavensGarden.getExtras().flowerPoints = (HavensGarden.getExtras().flowerPoints | 0) + n;
      });
      return r;
    })()
  }));
  await page.waitForTimeout(400);
  await shot(page, 'market-ladybug-beside-cart');

  // --- interior rows unchanged ---
  await page.evaluate((beds) => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    HavensGarden.SAVE.beds = beds.slice();
    while (HavensGarden.SAVE.beds.length < 16) HavensGarden.SAVE.beds.push(null);
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.step = 'ready';
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
  }, tedBedsFrontBloom('daisy'));
  await page.waitForTimeout(500);
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => {
      HavensGarden.forceGreenhouseInside();
      if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
      if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    });
    await page.waitForTimeout(80);
    const n = await page.evaluate(() =>
      ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).length
    );
    if (n >= 3) break;
  }
  report.steps.interior = await page.evaluate(() => ({
    pose: HavensGarden.getGirl && HavensGarden.getGirl().pose,
    labels: ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).map((s) => s.label),
    bedCount: (HavensGarden.SAVE.beds || []).filter(Boolean).length
  }));
  await shot(page, 'interior-rows-unchanged');

  const fails = [];
  if (!String(report.ver || '').includes('0.1.72')) fails.push('ver');
  if (!(report.steps.transplant1 && report.steps.transplant1.ok)) fails.push('transplant1');
  if (!(report.steps.transplant1 && report.steps.transplant1.outdoor >= 4)) fails.push('outdoor after first');
  if (!(report.steps.transplant2 && report.steps.transplant2.outdoor > report.steps.transplant1.outdoor)) {
    fails.push('accumulate');
  }
  if (report.steps.outdoorNoLadybug && report.steps.outdoorNoLadybug.visitFlag) {
    fails.push('no outdoor visit flag');
  }
  if (!(report.steps.outdoorNoLadybug && (report.steps.outdoorNoLadybug.signs || []).includes('To cart!'))) {
    fails.push('to cart sign');
  }
  if (!(report.steps.sendMarket && report.steps.sendMarket.after > 0)) fails.push('send to market');
  if (!(report.steps.market && report.steps.market.sold && report.steps.market.sold.ok)) fails.push('sell bouquet');
  if (report.steps.interior && (report.steps.interior.pose === 'plant' || report.steps.interior.pose === 'pick')) {
    fails.push('standing pose');
  }
  report.fails = fails;
  if (fails.length) {
    report.error = 'ASSERT: ' + fails.join(', ');
    console.error(report.error);
    process.exitCode = 1;
  }

  await page.close();
} catch (err) {
  report.error = String(err && err.stack || err);
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-outdoor-boxes-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
