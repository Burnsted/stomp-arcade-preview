#!/usr/bin/env node
/**
 * Ted v0.1.78 — inside greenhouse reload must stay inside when outdoor boxes
 * already hold blooms. Also outdoor reload + mid-watering.
 * Judges yard from gardenCam.outdoor + screenshot (not GREENHOUSE alone).
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-resume-078');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8879;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = { ver: null, cases: {}, ok: false, error: null, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-resume078-' + name + '.png'));
  report.shots.push(name);
  return p1;
}

function yardSnap(page) {
  return page.evaluate(() => {
    const cam = HavensGarden.gardenCam || {};
    const hits = (typeof hit !== 'undefined' && hit) || {};
    const signs = (hits.ghRowSigns || []).map((s) => s.label || s.action || '');
    const toCart = !!(hits.ghToMarket || signs.some((l) => /cart/i.test(String(l))));
    // Row signs: Pick! indoors vs To cart! outdoors
    const labels = signs.slice();
    return {
      state: HavensGarden.getState(),
      scene: HavensGarden.SAVE.scene,
      step: HavensGarden.SAVE.step,
      nurseryMode: HavensGarden.SAVE.nurseryMode || HavensGarden.getNurseryMode && HavensGarden.getNurseryMode(),
      gardenOutdoorSave: HavensGarden.SAVE.gardenOutdoor | 0,
      gardenCamOutdoor: cam.outdoor | 0,
      yard: (cam.outdoor | 0) ? 'outdoor' : 'inside',
      indoorBlooms: (HavensGarden.SAVE.beds || []).filter((b) => b && (b.grown | 0) >= 3).length,
      outdoorBlooms: (HavensGarden.SAVE.outdoorBeds || []).filter((b) => b && (b.grown | 0) >= 3).length,
      bouquet: (HavensGarden.SAVE.bouquet || []).length,
      signLabels: labels,
      toCartHit: toCart
    };
  });
}

async function boot(page) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k);
    });
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);
}

/** Ted repro seed: outdoorUnlocked, ghSize 2, 4 indoor tulips, 3 outdoor blooms, bouquet. */
async function seedTedCase(page) {
  await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.honey = 12;
    EX.flowerPoints = 17;
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.ghSize = 2;
    HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
      i < 4 ? { mix: ['tulip'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 } : null
    ));
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, (_, i) => (
      i < 3 ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0, fromIndoor: 1 } : null
    ));
    HavensGarden.setBouquet(['sunflower', 'daisy', 'tulip']);
    if (HavensGarden.syncGhExpandStage) HavensGarden.syncGhExpandStage();
  });
}

async function reloadKeep(page) {
  await page.evaluate(() => {
    if (HavensGarden.snapshotRuntime) HavensGarden.snapshotRuntime('pre-reload');
  });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  // Let a few draw frames run so drawInterior settles
  await page.waitForTimeout(1200);
}

try {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await boot(page);

  // ——— 1) Inside greenhouse with outdoor blooms present ———
  await seedTedCase(page);
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    // Match Ted: plant mode + bouquet, gardenOutdoor 0
    HavensGarden.SAVE.step = 'plant';
    HavensGarden.SAVE.nurseryMode = 'plant';
    HavensGarden.SAVE.gardenOutdoor = 0;
    if (HavensGarden.gardenCam) HavensGarden.gardenCam.outdoor = 0;
    HavensGarden.resetGardenCam(0);
    HavensGarden.snapshotRuntime('proof-inside');
  });
  await page.waitForTimeout(800);
  const insideBefore = await yardSnap(page);
  await shot(page, 'inside-before');
  await reloadKeep(page);
  const insideAfter = await yardSnap(page);
  await shot(page, 'inside-after');
  report.cases.inside = {
    before: insideBefore,
    after: insideAfter,
    pass: insideAfter.state === 'GREENHOUSE'
      && insideAfter.yard === 'inside'
      && insideAfter.gardenCamOutdoor === 0
      && insideAfter.outdoorBlooms >= 3
  };

  // ——— 2) Outdoor boxes ———
  await seedTedCase(page);
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseOutdoor();
    HavensGarden.snapshotRuntime('proof-outdoor');
  });
  await page.waitForTimeout(800);
  const outdoorBefore = await yardSnap(page);
  await shot(page, 'outdoor-before');
  await reloadKeep(page);
  const outdoorAfter = await yardSnap(page);
  await shot(page, 'outdoor-after');
  report.cases.outdoor = {
    before: outdoorBefore,
    after: outdoorAfter,
    pass: outdoorAfter.state === 'GREENHOUSE'
      && outdoorAfter.yard === 'outdoor'
      && outdoorAfter.gardenCamOutdoor === 1
  };

  // ——— 3) Mid-watering ———
  await seedTedCase(page);
  await page.evaluate(() => {
    HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
      i < 4 ? { mix: ['daisy'], watered: 0, grown: 0, squash: 1, pendingGrow: 0 } : null
    ));
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.step = 'water';
    HavensGarden.SAVE.nurseryMode = 'water';
    HavensGarden.SAVE.scene = 'greenhouse';
    HavensGarden.SAVE.gardenOutdoor = 0;
    HavensGarden.enterGreenhouse('water');
    HavensGarden.SAVE.step = 'water';
    HavensGarden.SAVE.nurseryMode = 'water';
    HavensGarden.resetGardenCam(0);
    HavensGarden.snapshotRuntime('proof-water');
  });
  await page.waitForTimeout(800);
  const waterBefore = await yardSnap(page);
  await shot(page, 'mid-water-before');
  await reloadKeep(page);
  const waterAfter = await yardSnap(page);
  await shot(page, 'mid-water-after');
  report.cases.midWater = {
    before: waterBefore,
    after: waterAfter,
    pass: waterAfter.state === 'GREENHOUSE'
      && waterAfter.yard === 'inside'
      && (waterAfter.step === 'water' || waterAfter.nurseryMode === 'water')
  };

  report.ok = !!(report.cases.inside.pass && report.cases.outdoor.pass && report.cases.midWater.pass);
  await browser.close();
} catch (e) {
  report.error = String(e && e.stack || e);
} finally {
  try { server.kill('SIGTERM'); } catch (e2) {}
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.copyFileSync(path.join(OUT, 'report.json'), path.join(ART, 'ted-resume078-report.json'));
console.log(JSON.stringify({
  ver: report.ver,
  ok: report.ok,
  error: report.error,
  cases: Object.fromEntries(Object.entries(report.cases).map(([k, v]) => [k, {
    beforeYard: v.before && v.before.yard,
    afterYard: v.after && v.after.yard,
    afterCam: v.after && v.after.gardenCamOutdoor,
    afterStep: v.after && v.after.step,
    pass: v.pass
  }]))
}, null, 2));
process.exit(report.ok ? 0 : 1);
