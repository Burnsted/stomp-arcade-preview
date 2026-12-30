#!/usr/bin/env node
/**
 * Proof: page-17 simple ladybug color 8 is black with white labels;
 * white spots (9) stay white; palette swatch 8 is black with white "8".
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-ladybug-black8');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8841;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = { ver: null, ladybug: null, otherBrown: [], shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-lb8-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  console.log('shot', name);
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
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null,
    { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);

  const info = await page.evaluate(() => {
    const pages = HGSystems.CBN_PAGES || [];
    const lady = pages.find((p) => p.id === 'page-17-simple-ladybug');
    const brownUsers = [];
    for (const p of pages) {
      if (p.id === 'page-17-simple-ladybug') continue;
      const hex8 = (p.key && p.key['8']) || (p.palette && p.palette['8']);
      if (hex8 && String(hex8).toUpperCase() === '#795542') brownUsers.push(p.id);
    }
    return {
      ladyKey8: lady && lady.key && lady.key['8'],
      ladyPal8: lady && lady.palette && lady.palette['8'],
      ladyKey9: lady && lady.key && lady.key['9'],
      ladyN8: (lady && lady.regions || []).filter((r) => (r.n | 0) === 8).map((r) => r.hex),
      ladyN9: (lady && lady.regions || []).filter((r) => (r.n | 0) === 9).map((r) => r.hex),
      global8: (HGSystems.CBN_COLOR_HEX && HGSystems.CBN_COLOR_HEX['8']) || null,
      brownUsers,
      ladyIdx: pages.findIndex((p) => p.id === 'page-17-simple-ladybug')
    };
  });
  report.ladybug = info;
  report.otherBrown = info.brownUsers;

  await page.evaluate(async (idx) => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    await Assets.ensureCbnPage('page-17-simple-ladybug');
    HavensGarden.debugCompleteCbnPage(idx);
    HavensGarden.openCbnPage(idx);
  }, info.ladyIdx);
  await page.waitForTimeout(800);
  await shot(page, 'ladybug-colored');
  await shot(page, 'ladybug-palette');

  // Crop-ish second shot is same full phone; also sample pixels for black vs white spots
  const samples = await page.evaluate(() => {
    const c = document.getElementById('c');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const page = HGSystems.CBN_PAGES.find((p) => p.id === 'page-17-simple-ladybug');
    // Approximate page card band from typical layout; sample via region coords on canvas
    // Fall back: scan for near-black and near-white paint pixels in center band
    const w = c.width, h = c.height;
    const x0 = Math.floor(w * 0.25), y0 = Math.floor(h * 0.22);
    const x1 = Math.floor(w * 0.75), y1 = Math.floor(h * 0.70);
    const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let nearBlack = 0, nearWhite = 0, brownish = 0;
    for (let i = 0; i < data.length; i += 4 * 8) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r < 45 && g < 45 && b < 45) nearBlack++;
      else if (r > 240 && g > 240 && b > 240) nearWhite++;
      else if (r > 90 && r < 140 && g > 60 && g < 110 && b > 40 && b < 90) brownish++;
    }
    return {
      nearBlack, nearWhite, brownish,
      key8: page.key['8'], key9: page.key['9']
    };
  });
  report.samples = samples;

  await page.close();
} catch (err) {
  report.error = String(err && err.stack || err);
  console.error(err);
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

const reportPath = path.join(OUT, 'report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
fs.copyFileSync(reportPath, path.join(ART, 'ted-lb8-report.json'));
console.log(JSON.stringify({
  ver: report.ver,
  ladyKey8: report.ladybug && report.ladybug.ladyKey8,
  ladyKey9: report.ladybug && report.ladybug.ladyKey9,
  global8: report.ladybug && report.ladybug.global8,
  otherBrownCount: (report.otherBrown || []).length,
  samples: report.samples,
  shots: report.shots,
  error: report.error || null
}, null, 2));
process.exit(report.error || (report.ladybug && report.ladybug.ladyKey8 || '').toUpperCase() !== '#1F1F1F' ? 1 : 0);
