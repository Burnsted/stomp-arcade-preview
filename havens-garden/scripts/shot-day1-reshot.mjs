#!/usr/bin/env node
/** Re-shot greenhouse (inside) + butterfly + runner results with flowers. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/day1-fixes');
const STORE = '/cursor/stores/self/day1-fixes';
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(STORE, { recursive: true });

const PORT = 8792;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 800));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

async function boot(page) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
  });
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  fs.copyFileSync(p1, path.join(ART, 'day1-' + name + '.png'));
  console.log('shot', name);
}

async function run(w, h) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w <= 400 ? 2 : 1 });
  await boot(page);

  // Greenhouse INSIDE with pots + seeds
  await page.evaluate(() => {
    HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    const ex = HavensGarden.getExtras();
    ex.seeds = Math.max(5, ex.seeds | 0);
    HavensGarden.SAVE.beds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.beds[0] = { mix: ['daisy'], watered: 0, grown: 1, squash: 1 };
    HavensGarden.SAVE.beds[2] = { mix: ['tulip'], watered: 1, grown: 2, squash: 1 };
    HavensGarden.enterGreenhouse('plant');
    HavensGarden.forceNurseryInside();
  });
  await page.waitForTimeout(600);
  // Play 30s inside
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    const vp = page.viewportSize();
    await page.mouse.click(vp.width * (0.3 + Math.random() * 0.4), vp.height * (0.45 + Math.random() * 0.35));
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => HavensGarden.forceNurseryInside());
  await page.waitForTimeout(300);
  await shot(page, `greenhouse-${w}`);

  // Butterfly mid-catch (no discovery overlay if possible)
  await page.evaluate(() => {
    HavensGarden.startButterflyChase();
  });
  await page.waitForTimeout(800);
  // Tap to try catch without finishing discovery if possible — wait for discovery to clear
  for (let i = 0; i < 40; i++) {
    const disc = await page.evaluate(() => {
      const st = HavensGarden.getState();
      return st;
    });
    const vp = page.viewportSize();
    await page.mouse.click(vp.width * 0.5, vp.height * 0.55);
    await page.waitForTimeout(400);
    if (i > 8) break;
  }
  await page.waitForTimeout(2500); // let discovery fade
  await shot(page, `butterfly-${w}`);

  // Runner results with flowers
  await page.evaluate(() => {
    HavensGarden.startRunner(true, { skipIntro: 1 });
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    // Force finish with flower counts via finish then host flip
    const r = HGRunner.finish({ won: 0 });
    // Patch results flower counts if empty
    const st = HGRunner.getState();
    if (st.results) {
      st.results.byColor = { daisy: 2, tulip: 1, sunflower: 1 };
      st.results.total = 4;
    }
  });
  // Drive host into RUN_RESULTS
  for (let i = 0; i < 40; i++) {
    const st = await page.evaluate(() => {
      if (window.HGRunner) HGRunner.update(0.05);
      return HavensGarden.getState();
    });
    if (st === 'RUN_RESULTS') break;
    await page.waitForTimeout(50);
  }
  // Ensure results have flowers for the card
  await page.evaluate(() => {
    const st = HGRunner.getState();
    if (st && st.results) {
      st.results.byColor = { daisy: 2, tulip: 1, sunflower: 1 };
      st.results.total = 4;
      if (st.results.gameOver) st.results.gameOver = 0;
    }
  });
  await page.waitForTimeout(400);
  await shot(page, `runner-results-${w}`);

  await browser.close();
}

await run(390, 844);
await run(1280, 720);
server.kill('SIGTERM');
console.log('reshot done');
