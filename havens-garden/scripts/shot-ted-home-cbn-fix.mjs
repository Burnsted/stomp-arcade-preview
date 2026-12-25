#!/usr/bin/env node
/** Phone + tablet Home (more cue) and Color Book gallery (colored thumbs). */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-completion');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-completion';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8798;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 800));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-completion-' + name + '.png'));
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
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
  await page.waitForTimeout(500);
  return page.evaluate(() => HavensGarden.VER);
}

const browser = await chromium.launch({ headless: true });
const report = { ver: null, home: {}, cbn: {} };

// Phone Home
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  report.ver = await boot(page);
  await page.waitForTimeout(400);
  await shot(page, 'home-phone-more-cue');
  report.home.phone = await page.evaluate(() => {
    const sc = HavensGarden.getMenuScroll && HavensGarden.getMenuScroll();
    return { state: HavensGarden.getState(), scroll: sc, ver: HavensGarden.VER };
  });
  await page.close();
}

// Tablet Home
{
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
  await boot(page);
  await page.waitForTimeout(400);
  await shot(page, 'home-tablet-more-cue');
  report.home.tablet = await page.evaluate(() => {
    const sc = HavensGarden.getMenuScroll && HavensGarden.getMenuScroll();
    const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
    return { state: HavensGarden.getState(), scroll: sc, placeCount: places.length };
  });
  await page.close();
}

// Color Book gallery — dismiss howto, wait for colored thumbs
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await boot(page);
  await page.evaluate(() => GameFlowAgentAPI.enterMode('color'));
  await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
  // Mark howto seen + dismiss
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.cbnHowtoSeen = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(400);
  // Warm first pages and wait until masks paint
  await page.evaluate(async () => {
    const pages = (typeof HGSystems !== 'undefined' && HGSystems.CBN_PAGES) || [];
    const first = pages.filter((p) => p.difficulty === 'extra-easy').slice(0, 4);
    for (const p of first) {
      if (Assets.ensureCbnPage) await Assets.ensureCbnPage(p.stem || p.id);
    }
  });
  // Wait for first thumb mask or page art
  try {
    await page.waitForFunction(() => {
      const stem = 'page-13-one-daisy';
      const mask = Assets.cbnMask && Assets.cbnMask(stem);
      const page = Assets.cbnPage && Assets.cbnPage(stem);
      return !!(mask && mask.width) || !!(page && page.width);
    }, null, { timeout: 30000 });
  } catch (e) {}
  await page.waitForTimeout(1200);
  await shot(page, 'cbn-gallery-colored');

  report.cbn = await page.evaluate(() => {
    const stems = ['page-13-one-daisy', 'page-14-one-honey-jar', 'page-15-simple-bee'];
    const got = {};
    stems.forEach((s) => {
      got[s] = {
        page: !!(Assets.cbnPage && Assets.cbnPage(s) && Assets.cbnPage(s).width),
        ink: !!(Assets.cbnInk && Assets.cbnInk(s) && Assets.cbnInk(s).width),
        mask: !!(Assets.cbnMask && Assets.cbnMask(s) && Assets.cbnMask(s).width),
        hasInkSource: !!(Assets.cbnHasInkSource && Assets.cbnHasInkSource(s))
      };
    });
    return { state: HavensGarden.getState(), assets: got };
  });
  // Sample center of first gallery card for colorfulness
  const colorCheck = await page.evaluate(() => {
    const cv = document.querySelector('canvas');
    if (!cv) return null;
    const cx = cv.getContext('2d');
    // Approx art area of left gallery card after howto dismissed
    const x0 = 40, y0 = 220, w = 140, h = 180;
    const d = cx.getImageData(x0 * (cv.width / cv.clientWidth), y0 * (cv.height / cv.clientHeight),
      w * (cv.width / cv.clientWidth), h * (cv.height / cv.clientHeight)).data;
    let colorish = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) {
      const a = d[i + 3]; if (a < 40) continue;
      n++;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) > 35) colorish++;
    }
    return { n, colorish, pctColor: n ? +(colorish / n * 100).toFixed(1) : 0 };
  });
  report.cbn.colorSample = colorCheck;
  console.log('cbn color sample', colorCheck);
  await page.close();
}

fs.writeFileSync(path.join(OUT, 'home-cbn-fix-report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-completion-home-cbn-fix-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill('SIGTERM');
process.exit(0);
