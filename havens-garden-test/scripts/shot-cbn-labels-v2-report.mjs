#!/usr/bin/env node
/**
 * Overnight label/GH polish report:
 * 1) kitty mid-coloring zoomed so labels/dots are visible
 * 2) rainbow-garden mid-coloring
 * 3) greenhouse with butterflies (clean glow, on-screen)
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/cbn-labels-v2');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8799;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=labelsv2-${Date.now()}`, { waitUntil: 'domcontentloaded' });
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

// Coverage sanity
const coverage = await page.evaluate(() => HGCbn.debugLabelCoverage());
const missing = coverage.reduce((n, p) => n + (p.missing | 0), 0);
console.log('coverage', coverage.map((p) => `${p.id}:${p.labeled}n/${p.dotted}d/${p.missing}m`).join(' '));
if (missing !== 0 || coverage.length !== 8) {
  console.error('label coverage failed', { missing, n: coverage.length });
  await browser.close();
  server.kill();
  process.exit(1);
}

// 1) Kitty mid + zoom so small labels/dots read clearly
await page.evaluate(() => {
  HavensGarden.enterCbnMap();
  HGCbn.debugOpen('kitty');
});
await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === 'kitty');
const kittyMid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(5, Math.floor(total * 0.28));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  HGCbn.debugSetZoom(1.55);
  return { filled: HGCbn.getState().filled, total };
});
console.log('kitty mid', kittyMid);
await page.waitForTimeout(350);
await shot('report-cbn-labels-v2-kitty-zoomed');

// 2) Rainbow garden mid-coloring
await page.evaluate(() => {
  HGCbn.debugSetZoom(1);
  HGCbn.debugOpen('rainbow-garden');
});
await page.waitForFunction(() => HGCbn.getState().picId === 'rainbow-garden');
const rainMid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(6, Math.floor(total * 0.35));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  return { filled: HGCbn.getState().filled, total };
});
console.log('rainbow mid', rainMid);
await page.waitForTimeout(400);
await shot('report-cbn-labels-v2-rainbow-mid');

// 3) Greenhouse interior + butterflies (force inside; clean gold cascade glow)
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
  HavensGarden.SAVE.outdoorUnlocked = 0;
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.honey = 3;
  HavensGarden.SAVE.extras.flowerPoints = 12;
  HavensGarden.SAVE.extras.bugs = HavensGarden.SAVE.extras.bugs || {};
  HavensGarden.SAVE.extras.bugs.butterfly = 3;
  HavensGarden.SAVE.extras.butterfliesReleased = 3;
  HavensGarden.persist();
  HavensGarden.enterGreenhouse('ready');
});
await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
await page.evaluate(() => {
  if (typeof HavensGarden.forceNurseryInside === 'function') HavensGarden.forceNurseryInside();
});
await page.waitForTimeout(200);
await page.evaluate(() => HavensGarden.clipBed(0, false));
// Mid-cascade: clean single gold glow (not pink/purple scribble) + on-screen butterflies
await page.waitForTimeout(850);
await shot('report-cbn-labels-v2-greenhouse');

const report = {
  ver: await page.evaluate(() => HavensGarden.VER),
  coverage: coverage.map((p) => ({ id: p.id, labeled: p.labeled, dotted: p.dotted, missing: p.missing })),
  kittyMid,
  rainMid,
  butterflies: await page.evaluate(() => (HavensGarden.getButterflies ? HavensGarden.getButterflies() : 0))
};
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'report-cbn-labels-v2-summary.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill();
process.exit(0);
