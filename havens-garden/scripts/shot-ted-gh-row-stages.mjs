#!/usr/bin/env node
/**
 * Proof: greenhouse-tiers 4×4, one stage per row, readable aisle signs.
 * Forces Master Grower expand stage 3 (tiers-3 plate, 16 pots) to match Ted's still.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-gh-row-stages');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8846;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, rows: null, syncTest: null, plate: null, labels: null, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-gh-row-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  console.log('shot', name);
}

/** Ted-approved: front seeds Water, next Water again, two back Pick! */
function tedBeds() {
  const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const grown = [0, 2, 3, 3]; // 0 = seed-in-soil
  const beds = [];
  for (let q = 0; q < 4; q++) {
    for (let k = 0; k < 4; k++) {
      beds.push({ mix: [kinds[q]], watered: 0, grown: grown[q], squash: 1, pendingGrow: 0 });
    }
  }
  return beds;
}

async function openTier3(page, bedsSetup) {
  await page.evaluate((beds) => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghStarterSeeded = 1;
    EX.ghExpandStage = 3;
    EX.badges = EX.badges || {};
    EX.badges.earned = EX.badges.earned || {};
    EX.badges.earned.greenhouse = { bronze: 1, silver: 1, gold: 1 };
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.beds = beds.slice();
    while (HavensGarden.SAVE.beds.length < 16) HavensGarden.SAVE.beds.push(null);
    HavensGarden.SAVE.step = 'ready';
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
  }, bedsSetup);
  await page.waitForFunction(() => {
    const im = HGNursery.growthImg(3, 'sunflower');
    return !!(im && im.width > 100);
  }, null, { timeout: 15000 }).catch(() => {});
  // Force a paint so hit.ghRowSigns is populated
  await page.evaluate(() => {
    HavensGarden.forceGreenhouseInside();
  });
  await page.waitForTimeout(500);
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

  await openTier3(page, tedBeds());
  report.plate = await page.evaluate(() => {
    const sz = HGNursery.sizeForGh(0);
    return {
      plate: sz && sz.plate,
      slots: sz && sz.slots && sz.slots.length,
      active: sz && sz.activeCount,
      tier: HavensGarden.getGhExpandStage && HavensGarden.getGhExpandStage()
    };
  });

  // Wait for a painted frame that filled hit.ghRowSigns
  await page.waitForFunction(() => {
    const s = (HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || [];
    return s.length >= 4 && s.some((x) => x.label === 'Pick!');
  }, null, { timeout: 10000 });

  const signSnap = await page.evaluate(() => {
    const signs = (HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || [];
    const beds = HavensGarden.SAVE.beds || [];
    const byRow = [[], [], [], []];
    for (let i = 0; i < 16; i++) {
      const b = beds[i];
      byRow[(i / 4) | 0].push(b ? (b.grown | 0) : null);
    }
    // Front→back: highest Y first (already sorted that way in draw)
    return {
      labels: signs.map((s) => s.label),
      signs: signs.map((s) => ({ label: s.label, action: s.action, y: Math.round(s.y), x: Math.round(s.x) })),
      byRow,
      ladybug8: '#1F1F1F'
    };
  });
  report.labels = signSnap.labels;
  report.rows = signSnap;

  await shot(page, 'ted-mock-layout');
  await shot(page, 'one-stage-per-row');

  await page.evaluate(() => {
    HavensGarden.SAVE.beds[4] = { mix: ['tulip'], watered: 0, grown: 1, squash: 1, pendingGrow: 0 };
    HavensGarden.SAVE.beds[5] = { mix: ['tulip'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 };
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
  });
  await page.waitForTimeout(400);
  report.syncTest = await page.evaluate(() => {
    const b = HavensGarden.SAVE.beds;
    const signs = (HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || [];
    return {
      g4: b[4].grown | 0,
      g5: b[5].grown | 0,
      g6: b[6].grown | 0,
      g7: b[7].grown | 0,
      synced: (b[4].grown | 0) === (b[5].grown | 0),
      labels: signs.map((s) => s.label)
    };
  });
  await shot(page, 'after-sync-migration');

  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.labels || report.labels.filter((l) => l === 'Pick!').length < 2) {
    console.error('FAIL: need two Pick! labels in drawn signs');
    process.exitCode = 1;
  }
  if (!report.labels.includes('Water') || !report.labels.includes('Water again')) {
    console.error('FAIL: need Water and Water again');
    process.exitCode = 1;
  }
  // Haven centered near doors; signs centered below her feet (no body overlap)
  const overlap = await page.evaluate(() => {
    const signs = HavensGarden.getGhRowSigns() || [];
    const W = 390, H = 844;
    const gx = W * 0.5, gy = H * 0.47;
    const gh = H * 0.22 * 1.12; // nursery girl height
    const gw = 72;
    const top = gy - gh, bot = gy, left = gx - gw / 2, right = gx + gw / 2;
    return signs.some((s) => {
      const sl = s.x, sr = s.x + s.w, st = s.y, sb = s.y + s.h;
      return !(sr < left || sl > right || sb < top || st > bot);
    });
  });
  report.havenSignOverlap = overlap;
  if (overlap) {
    console.error('FAIL: aisle signs still overlap Haven body');
    process.exitCode = 1;
  }
  const centered = await page.evaluate(() => {
    const signs = HavensGarden.getGhRowSigns() || [];
    if (!signs.length) return false;
    const mid = 390 * 0.5;
    return signs.every((s) => Math.abs((s.x + s.w / 2) - mid) < 12);
  });
  report.signsCentered = centered;
  if (!centered) {
    console.error('FAIL: aisle signs not centered');
    process.exitCode = 1;
  }
} catch (e) {
  report.error = String(e && e.stack || e);
  console.error(report.error);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
