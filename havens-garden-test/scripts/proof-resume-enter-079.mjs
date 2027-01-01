#!/usr/bin/env node
/**
 * Ted v0.1.79 — keep inside reload; restore enter-from-Home outdoor boxes.
 * Cases: inside reload, outdoor reload, Home→enterGreenhouse with outdoor blooms,
 * Pick! transplant still shows outdoor.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-resume-079');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8880;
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
  fs.copyFileSync(p1, path.join(ART, 'ted-resume079-' + name + '.png'));
  report.shots.push(name);
}

function yardSnap(page) {
  return page.evaluate(() => {
    const cam = HavensGarden.gardenCam || {};
    return {
      state: HavensGarden.getState(),
      scene: HavensGarden.SAVE.scene,
      step: HavensGarden.SAVE.step,
      nurseryMode: HavensGarden.SAVE.nurseryMode,
      gardenOutdoorSave: HavensGarden.SAVE.gardenOutdoor | 0,
      gardenCamOutdoor: cam.outdoor | 0,
      yard: (cam.outdoor | 0) ? 'outdoor' : 'inside',
      indoorBlooms: (HavensGarden.SAVE.beds || []).filter((b) => b && (b.grown | 0) >= 3).length,
      outdoorBlooms: (HavensGarden.SAVE.outdoorBeds || []).filter((b) => b && (b.grown | 0) >= 3).length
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

/** Ted: outdoorUnlocked, 3 outdoor grown daisies, 2 indoor tulips. */
async function seedOutdoorBlooms(page, indoorN = 2, outdoorN = 3) {
  await page.evaluate(({ indoorN, outdoorN }) => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.honey = 12;
    EX.flowerPoints = 17;
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.ghSize = 2;
    HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
      i < indoorN ? { mix: ['tulip'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 } : null
    ));
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, (_, i) => (
      i < outdoorN ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0, fromIndoor: 1 } : null
    ));
    HavensGarden.setBouquet(['sunflower', 'daisy']);
    if (HavensGarden.syncGhExpandStage) HavensGarden.syncGhExpandStage();
  }, { indoorN, outdoorN });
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
  await page.waitForTimeout(1100);
}

try {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await boot(page);

  // ——— 1) Inside reload stays inside ———
  await seedOutdoorBlooms(page, 4, 3);
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    HavensGarden.SAVE.gardenOutdoor = 0;
    HavensGarden.resetGardenCam(0);
    HavensGarden.snapshotRuntime('proof-inside');
  });
  await page.waitForTimeout(700);
  const insideBefore = await yardSnap(page);
  await shot(page, 'inside-reload-before');
  await reloadKeep(page);
  const insideAfter = await yardSnap(page);
  await shot(page, 'inside-reload-after');
  report.cases.insideReload = {
    before: insideBefore, after: insideAfter,
    pass: insideAfter.yard === 'inside' && insideAfter.gardenCamOutdoor === 0
  };

  // ——— 2) Outdoor reload stays outdoor ———
  await seedOutdoorBlooms(page, 2, 3);
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseOutdoor();
    HavensGarden.snapshotRuntime('proof-outdoor');
  });
  await page.waitForTimeout(700);
  const outdoorBefore = await yardSnap(page);
  await shot(page, 'outdoor-reload-before');
  await reloadKeep(page);
  const outdoorAfter = await yardSnap(page);
  await shot(page, 'outdoor-reload-after');
  report.cases.outdoorReload = {
    before: outdoorBefore, after: outdoorAfter,
    pass: outdoorAfter.yard === 'outdoor' && outdoorAfter.gardenCamOutdoor === 1
  };

  // ——— 3) Home → enterGreenhouse('look') with outdoor blooms → outdoor boxes ———
  // Match Ted save: outdoor blooms + indoor tulips, no plantable bouquet (look stays look).
  await seedOutdoorBlooms(page, 2, 3);
  await page.evaluate(() => {
    HavensGarden.setBouquet([]);
    HavensGarden.SAVE.bouquet = [];
    HavensGarden.SAVE.step = 'ready';
    HavensGarden.SAVE.nurseryMode = 'look';
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(500);
  await shot(page, 'home-before-enter');
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('look');
  });
  await page.waitForTimeout(900);
  const homeEnter = await yardSnap(page);
  await shot(page, 'home-enter-greenhouse');
  report.cases.homeEnterOutdoor = {
    after: homeEnter,
    mode: homeEnter.nurseryMode,
    pass: homeEnter.state === 'GREENHOUSE'
      && homeEnter.yard === 'outdoor'
      && homeEnter.gardenCamOutdoor === 1
      && homeEnter.outdoorBlooms >= 3
  };

  // ——— 4) Pick! transplant still shows outdoor ———
  await seedOutdoorBlooms(page, 4, 0);
  await page.evaluate(() => {
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    HavensGarden.resetGardenCam(0);
  });
  await page.waitForTimeout(600);
  const pickBefore = await yardSnap(page);
  await shot(page, 'pick-before');
  await page.evaluate(() => {
    // Indoor Pick! on a full-bloom row → transplant outside
    const ok = HavensGarden.clipBed(0, 0);
    return ok;
  });
  await page.waitForTimeout(900);
  const pickAfter = await yardSnap(page);
  await shot(page, 'pick-after');
  report.cases.pickOutdoor = {
    before: pickBefore, after: pickAfter,
    pass: pickBefore.yard === 'inside'
      && pickAfter.yard === 'outdoor'
      && pickAfter.gardenCamOutdoor === 1
      && pickAfter.outdoorBlooms >= 1
  };

  report.ok = Object.values(report.cases).every((c) => c.pass);
  await browser.close();
} catch (e) {
  report.error = String(e && e.stack || e);
} finally {
  try { server.kill('SIGTERM'); } catch (e2) {}
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.copyFileSync(path.join(OUT, 'report.json'), path.join(ART, 'ted-resume079-report.json'));
console.log(JSON.stringify({
  ver: report.ver,
  ok: report.ok,
  error: report.error,
  cases: Object.fromEntries(Object.entries(report.cases).map(([k, v]) => [k, {
    yard: (v.after && v.after.yard) || null,
    cam: (v.after && v.after.gardenCamOutdoor),
    pass: v.pass
  }]))
}, null, 2));
process.exit(report.ok ? 0 : 1);
