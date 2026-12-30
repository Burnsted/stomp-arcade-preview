#!/usr/bin/env node
/**
 * Report shots (390×844): greenhouse+butterflies · market · CBN picker
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/gh-v12');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8793;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=ghv12`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready && window.HGCbn && HGCbn.ready(),
  null,
  { timeout: 120000 }
);

async function shot(name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  console.log('shot', name);
}

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
});

// 1) Greenhouse with butterflies (grown beds → clip cascade)
await page.evaluate(() => {
  const n = HGNursery.slotCount(0);
  const beds = Array.from({ length: n }, () => null);
  beds[0] = { mix: ['daisy', 'tulip'], grown: 3, watered: 1 };
  beds[1] = { mix: ['sunflower'], grown: 3, watered: 1 };
  beds[2] = { mix: ['bluebell', 'daisy'], grown: 3, watered: 1 };
  if (n > 3) beds[3] = { mix: ['daisy'], grown: 3, watered: 1 };
  HavensGarden.SAVE.ghSize = 0;
  HavensGarden.SAVE.beds = beds;
  HavensGarden.SAVE.step = 'ready';
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.honey = 3;
  HavensGarden.persist();
  HavensGarden.enterGreenhouse('look');
});
await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
await page.waitForTimeout(220);
await page.evaluate(() => HavensGarden.clipBed(0, false));
await page.waitForTimeout(1100);
await shot('report-gh-v12-greenhouse-butterflies');

// 2) Market
await page.evaluate(() => {
  HGLoop.ensureExtras(HavensGarden.getExtras());
  HavensGarden.getExtras().marketBouquets = [
    { kinds: ['daisy', 'tulip'], id: 'shot1' },
    { kinds: ['sunflower'], id: 'shot2' }
  ];
  HavensGarden.getExtras().bugs.butterfly = 4;
  HavensGarden.getExtras().bugs.ladybug = 2;
  HavensGarden.setBouquet(['daisy', 'tulip', 'bluebell', 'sunflower']);
  HavensGarden.enterMarket();
});
await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
await page.waitForTimeout(280);
await shot('report-gh-v12-market');

// 3) CBN picker (frog + mushroom + More coming)
await page.evaluate(() => HavensGarden.enterCbnMap());
await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' && HGCbn.getState().mode === 'gallery');
await page.waitForTimeout(320);
await shot('report-gh-v12-cbn-picker');

const report = await page.evaluate(() => ({
  ver: HavensGarden.VER,
  libCount: HGCbn.getState().libCount,
  state: HavensGarden.getState()
}));
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'report-gh-v12-summary.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill();
process.exit(0);
