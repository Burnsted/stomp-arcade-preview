/**
 * Fix 4 proof: page-15 simple bee matching light-blue wings + two open eyes.
 * Also captures greenhouse interior (rows + standing) and outside cartoon unchanged.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-bee-wings');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8869;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, bee: null, interior: null, outside: null, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-bee-' + name + '.png');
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

  const beeInfo = await page.evaluate(() => {
    const pages = HGSystems.CBN_PAGES || [];
    const idx = pages.findIndex((p) => p.id === 'page-15-simple-bee');
    const p = pages[idx];
    return {
      idx,
      colors: p && p.colors,
      key: p && p.key,
      palette: p && p.palette,
      regionColor: p && p.regionColor,
      regions: (p && p.regions || []).map((r) => ({ id: r.id, n: r.n, hex: r.hex })),
      has9: !!(p && ((p.key && p.key['9']) || (p.palette && p.palette['9'])))
    };
  });
  report.bee = beeInfo;

  // --- Uncolored CBN page (ink labels + two eyes) ---
  await page.evaluate(async (idx) => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    await Assets.ensureCbnPage('page-15-simple-bee');
    // Clear any prior fill for this page
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.cbnFill = EX.cbnFill || {};
    EX.cbnFill['page-15-simple-bee'] = {};
    HavensGarden.openCbnPage(idx);
  }, beeInfo.idx);
  await page.waitForTimeout(900);
  await shot(page, 'page15-uncolored');

  // --- Fully colored answer (both wings light blue) ---
  await page.evaluate((idx) => {
    HavensGarden.debugCompleteCbnPage(idx);
    HavensGarden.openCbnPage(idx);
  }, beeInfo.idx);
  await page.waitForTimeout(900);
  await shot(page, 'page15-colored');

  // Sample wing fill colors from canvas
  report.bee.wingSamples = await page.evaluate(() => {
    const c = document.getElementById('c');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const page = HGSystems.CBN_PAGES.find((p) => p.id === 'page-15-simple-bee');
    const samples = [];
    for (const reg of (page.regions || []).slice(0, 2)) {
      // Approximate page card; sample near region centers via fill canvas if available
      samples.push({ id: reg.id, n: reg.n, hex: reg.hex });
    }
    // Scan for sky-blue pixels in art band
    const w = c.width, h = c.height;
    const x0 = Math.floor(w * 0.2), y0 = Math.floor(h * 0.2);
    const x1 = Math.floor(w * 0.8), y1 = Math.floor(h * 0.65);
    const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let sky = 0;
    for (let i = 0; i < data.length; i += 4 * 6) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > 120 && r < 180 && g > 190 && g < 240 && b > 220) sky++;
    }
    return { regions: samples, skyBlueHits: sky };
  });

  // --- Greenhouse interior: 4x4 rows + standing pose ---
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
  }, tedBeds());
  await page.waitForFunction(() => {
    const im = HGNursery.growthImg(3, 'sunflower');
    return !!(im && im.width > 100);
  }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(700);
  report.interior = await page.evaluate(() => {
    const beds = HavensGarden.SAVE.beds || [];
    const stages = [];
    for (let q = 0; q < 4; q++) {
      const row = beds.slice(q * 4, q * 4 + 4).map((b) => (b && b.grown) | 0);
      stages.push(row);
    }
    return {
      bedCount: beds.filter(Boolean).length,
      stages,
      pose: (HavensGarden.SAVE.step || null),
      mode: typeof HavensGarden.modeName === 'function' ? HavensGarden.modeName() : null
    };
  });
  await shot(page, 'greenhouse-interior-unchanged');

  // --- Outside greenhouse cartoon ---
  await page.evaluate(() => {
    HavensGarden.SAVE.outdoorUnlocked = 0;
    HavensGarden.SAVE.ghSize = 0;
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    HavensGarden.enterGreenhouse('look');
  });
  await page.waitForFunction(() => {
    const day = Assets.greenhouse && Assets.greenhouse(0, true, 'day');
    return !!(day && day.width > 100);
  }, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  report.outside = await page.evaluate(() => {
    const day = Assets.greenhouse(0, true, 'day');
    return {
      plateW: day && day.width,
      plateH: day && day.height,
      src: day && (day.currentSrc || day.src || '').split('/').pop()
    };
  });
  await shot(page, 'greenhouse-outside-cartoon');

  await page.close();
} catch (err) {
  report.error = String(err && err.stack || err);
  console.error(err);
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

// Copy static before/after crops into artifacts
for (const name of [
  'before-webp-crop', 'after-webp-crop',
  'before-ink-crop', 'after-ink-crop',
  'before-palette', 'after-palette'
]) {
  const src = path.join(OUT, name + '.png');
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(ART, 'ted-bee-' + name + '.png'));
  }
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-bee-wings-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.error) process.exit(1);
