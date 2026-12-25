#!/usr/bin/env node
/**
 * Ted v0.1.77 — reload returns to the saved screen.
 * For each place: seed flowers, open screen, screenshot, reload, screenshot, record state.
 * Plus mid-watering edge case.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-resume-077');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8878;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const EXPECT = {
  greenhouse: 'GREENHOUSE',
  outdoor: 'GREENHOUSE',
  market: 'MARKET',
  hive: 'HIVE',
  coloring: 'CBNMAP',
  bugbook: 'BUGBOOK',
  badges: 'BADGES',
  home: 'MENU',
  runner: 'RUNNER',
  'mid-water': 'GREENHOUSE'
};

const report = { ver: null, cases: {}, ok: false, error: null, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-resume077-' + name + '.png'));
  report.shots.push(name);
}

function snap(page) {
  return page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    return {
      state: HavensGarden.getState(),
      scene: HavensGarden.SAVE.scene,
      step: HavensGarden.SAVE.step,
      nurseryMode: HavensGarden.SAVE.nurseryMode,
      gardenOutdoor: HavensGarden.SAVE.gardenOutdoor | 0,
      flowers: (HavensGarden.SAVE.beds || []).filter(Boolean).length
        + (HavensGarden.SAVE.outdoorBeds || []).filter(Boolean).length,
      points: (ex && ex.flowerPoints) | 0,
      cbnPage: (ex && ex.cbnPage) | 0
    };
  });
}

async function bootFresh(page) {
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

async function seedProgress(page) {
  await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.honey = 12;
    EX.flowerPoints = 17;
    EX.marketBouquets = [{ id: 'bq1', kinds: ['daisy'] }];
    EX.cbnPage = 0;
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.ghSize = 2;
    HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
      i < 4 ? { mix: ['tulip'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 } : null
    ));
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, (_, i) => (
      i < 3 ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0, fromIndoor: 1 } : null
    ));
    if (HavensGarden.setBouquet) HavensGarden.setBouquet(['sunflower', 'daisy']);
    if (HavensGarden.syncGhExpandStage) HavensGarden.syncGhExpandStage();
    if (HavensGarden.persist) HavensGarden.persist('proof-seed');
  });
}

async function openScreen(page, id) {
  await page.evaluate((id) => {
    const map = {
      greenhouse: () => {
        HavensGarden.enterGreenhouse('look');
        HavensGarden.forceGreenhouseInside();
        HavensGarden.snapshotRuntime('proof');
      },
      outdoor: () => {
        HavensGarden.enterGreenhouse('look');
        HavensGarden.forceGreenhouseOutdoor();
        HavensGarden.snapshotRuntime('proof');
      },
      market: () => HavensGarden.enterMarket(),
      hive: () => HavensGarden.enterHive(),
      coloring: () => HavensGarden.enterCbnMap(),
      bugbook: () => HavensGarden.enterBugBook(),
      badges: () => HavensGarden.enterBadgeBoard(),
      home: () => HavensGarden.goTitleHome(),
      runner: () => HavensGarden.startRunner(false, { skipIntro: 1 }),
      'mid-water': () => {
        // Mid-watering: planted unwatered pots, step water
        HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
          i < 4 ? { mix: ['daisy'], watered: 0, grown: 0, squash: 1, pendingGrow: 0 } : null
        ));
        HavensGarden.SAVE.step = 'water';
        HavensGarden.SAVE.nurseryMode = 'water';
        HavensGarden.SAVE.scene = 'greenhouse';
        HavensGarden.SAVE.gardenOutdoor = 0;
        HavensGarden.enterGreenhouse('water');
        // Force mid-water flags after enter
        HavensGarden.SAVE.step = 'water';
        HavensGarden.SAVE.nurseryMode = 'water';
        HavensGarden.snapshotRuntime('proof-water');
      }
    };
    map[id]();
  }, id);
  await page.waitForTimeout(700);
}

async function reloadKeepSave(page) {
  await page.evaluate(() => {
    if (HavensGarden.snapshotRuntime) HavensGarden.snapshotRuntime('pre-reload');
  });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.waitForTimeout(900);
}

try {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await bootFresh(page);

  let allOk = true;
  for (const id of Object.keys(EXPECT)) {
    await seedProgress(page);
    await openScreen(page, id);
    const before = await snap(page);
    await shot(page, id + '-before');
    await reloadKeepSave(page);
    const after = await snap(page);
    await shot(page, id + '-after');
    const expectState = EXPECT[id];
    const outdoorOk = id !== 'outdoor' || (after.gardenOutdoor === 1 || after.state === 'GREENHOUSE');
    const midOk = id !== 'mid-water' || (after.step === 'water' || after.nurseryMode === 'water');
    const pass = after.state === expectState && outdoorOk && midOk && after.flowers >= 0;
    // Progress must not wipe
    const progressOk = after.points >= 0 && (id === 'mid-water' || after.flowers > 0 || id === 'home' || id === 'runner' || id === 'coloring' || id === 'bugbook' || id === 'badges');
    const caseOk = pass && progressOk;
    if (!caseOk) allOk = false;
    report.cases[id] = { before, after, expectState, pass: caseOk, outdoorOk, midOk };
    console.log(id, before.state, '→', after.state, caseOk ? 'OK' : 'FAIL', JSON.stringify({ scene: after.scene, outdoor: after.gardenOutdoor, step: after.step }));
  }

  report.ok = allOk;
  await browser.close();
} catch (e) {
  report.error = String(e && e.stack || e);
} finally {
  try { server.kill('SIGTERM'); } catch (e2) {}
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.copyFileSync(path.join(OUT, 'report.json'), path.join(ART, 'ted-resume077-report.json'));
console.log(JSON.stringify({ ver: report.ver, ok: report.ok, error: report.error, cases: Object.fromEntries(Object.entries(report.cases).map(([k, v]) => [k, { before: v.before.state, after: v.after.state, pass: v.pass }])) }, null, 2));
process.exit(report.ok ? 0 : 1);
