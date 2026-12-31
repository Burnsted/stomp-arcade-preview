#!/usr/bin/env node
/**
 * Mid-play 390×844 checkpoint shots for M2–M4 report.
 * runner / greenhouse cascade / market / bugbook / CBN coloring
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/m2-m4');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8788;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=m4chk`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready, null, { timeout: 120000 });

async function shot(name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  console.log('shot', name);
}

// --- Runner mid-play ---
await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.seenRunIntro = 1;
  HavensGarden.persist();
  HavensGarden.startRunner(false, { skipIntro: 1, seed: 7 });
});
await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && HGRunner.getState().active, null, { timeout: 20000 });
await page.waitForTimeout(1800);
// a couple swipes so mid-play reads as motion
const box = await page.locator('canvas').first().boundingBox();
async function swipe(fx, fy, tx, ty) {
  const x0 = box.x + box.width * fx, y0 = box.y + box.height * fy;
  const x1 = box.x + box.width * tx, y1 = box.y + box.height * ty;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    await page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    await page.waitForTimeout(10);
  }
  await page.mouse.up();
}
await swipe(0.5, 0.65, 0.22, 0.65);
await page.waitForTimeout(200);
await swipe(0.5, 0.7, 0.5, 0.35);
await page.waitForTimeout(400);
await shot('checkpoint-runner');

// --- Greenhouse + cascade (grown flower → clip → market cart) ---
await page.evaluate(() => {
  HavensGarden.setBouquet([]);
  const beds = new Array(8).fill(null);
  beds[0] = { id: 'daisy', grown: 3, water: 1 };
  beds[1] = { id: 'tulip', grown: 3, water: 1 };
  HavensGarden.SAVE.beds = beds;
  HavensGarden.SAVE.step = 'ready';
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.honey = 2;
  HavensGarden.SAVE.extras.marketCart = [];
  HavensGarden.persist();
  HavensGarden.enterGreenhouse('look');
  HavensGarden.forceNurseryInside();
});
await page.waitForTimeout(500);
await page.evaluate(() => {
  // Clip first grown pot — fires cascadeToMarket
  if (typeof HavensGarden.clipBed === 'function') HavensGarden.clipBed(0, false);
});
await page.waitForTimeout(400);
await shot('checkpoint-greenhouse-cascade');

// --- Market selling ---
await page.evaluate(() => {
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.marketCart = ['daisy', 'tulip', 'sunflower'];
  HavensGarden.SAVE.extras.honey = 1;
  HavensGarden.persist();
  HavensGarden.enterMarket();
});
await page.waitForTimeout(500);
await shot('checkpoint-market');

// --- Bug book ---
await page.evaluate(() => {
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.stickers = HavensGarden.SAVE.extras.stickers || {};
  ['ladybug', 'bee', 'butterfly', 'snail'].forEach((id) => {
    HavensGarden.SAVE.extras.stickers[id] = 1;
  });
  HavensGarden.persist();
  HavensGarden.enterBugBook();
});
await page.waitForTimeout(500);
await shot('checkpoint-bugbook');

// --- CBN coloring with numbers + toolbar ---
await page.evaluate(() => {
  HavensGarden.enterCbnMap();
});
await page.waitForFunction(() => HGCbn && HGCbn.ready(), null, { timeout: 30000 });
await page.waitForTimeout(400);
await page.evaluate(() => {
  HGCbn.debugOpen('ph-daisy');
  // Fill a handful so numbers + filled regions both show; leave most unfilled
  let n = 0;
  while (n < 5) {
    const before = HGCbn.getState().filled;
    HGCbn.debugFillCorrect();
    const after = HGCbn.getState().filled;
    if (after <= before) break;
    n = after;
    if (n >= 5) break;
  }
  // Undo a couple so mid-color (not complete) with numbers still visible
  HGCbn.undo(); HGCbn.undo(); HGCbn.undo();
});
await page.waitForTimeout(350);
const cbnSt = await page.evaluate(() => HGCbn.getState());
console.log('cbn', JSON.stringify(cbnSt));
await shot('checkpoint-cbn-color');

await browser.close();
server.kill('SIGTERM');
console.log('done', OUT);
process.exit(0);
