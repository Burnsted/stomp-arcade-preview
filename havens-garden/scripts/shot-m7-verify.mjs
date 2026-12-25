#!/usr/bin/env node
/** M7 proof shots: clear log/flower spacing + mid-lane after single left swipe. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const PORT = 8771;
fs.mkdirSync(ART, { recursive: true });

function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json')) return 'application/json';
  if (p.endsWith('.png')) return 'image/png';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.jpg') || p.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}
const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.join(ROOT, url.replace(/^\//, ''));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end('x'); return;
  }
  res.writeHead(200, { 'Content-Type': ct(file), 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.HavensGarden && Assets && Assets.ready, null, { timeout: 120000 });
const ver = await page.evaluate(() => HavensGarden.VER);
console.log('boot', ver);

await page.evaluate(async () => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.SAVE.extras.seenRunIntro = 1;
  HavensGarden.persist();
  HavensGarden.startRunner(false, { skipIntro: 1, seed: 11, worldId: 'market' });
  await Assets.ensureScene('runner');
});
await page.waitForFunction(() => {
  return Assets.runner && Assets.runner('obs-log') && Assets.runner('flower-daisy');
}, null, { timeout: 60000 });

async function unfreeze() {
  await page.evaluate(() => {
    if (window.__hgPrevUpdate) {
      HGRunner.update = window.__hgPrevUpdate;
      window.__hgPrevUpdate = null;
    }
  });
}

// 1) Clear log vs flower spacing on the path
const spacingInfo = await page.evaluate(() => {
  if (!window.__hgPrevUpdate) window.__hgPrevUpdate = HGRunner.update;
  HGRunner.update = function () { return null; };
  HGRunner.reset({ seed: 11, worldId: 'market' });
  HGRunner.debugSetDusk(0.18);
  HGRunner.debugClearPowers();
  HGRunner.debugSetCarriedChicks(0);
  // Middle lane
  while (HGRunner.getState().lane > 1) HGRunner.debugForceLane(-1);
  while (HGRunner.getState().lane < 1) HGRunner.debugForceLane(1);
  HGRunner.debugSetEntities([
    { kind: 'ob', type: 'log', mode: 'jump', lane: 0, z: 0.95, hit: 0 },
    { kind: 'flower', type: 'daisy', lane: 1, z: 2.15, high: 0, taken: 0 },
    { kind: 'flower', type: 'tulip', lane: 1, z: 2.55, high: 0, taken: 0 },
    { kind: 'flower', type: 'sunflower', lane: 2, z: 2.35, high: 0, taken: 0 },
    { kind: 'ob', type: 'log', mode: 'jump', lane: 2, z: 3.55, hit: 0 },
    { kind: 'flower', type: 'bluebell', lane: 0, z: 4.65, high: 0, taken: 0 }
  ]);
  const gap = HGRunner.minObPickupZGap();
  HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
  return { lane: HGRunner.getState().lane, gap, sep: HGRunner.OB_PICKUP_Z_SEP };
});
console.log('spacing', spacingInfo);
await page.screenshot({ path: path.join(ART, 'm7-runner-clear-spacing.png'), type: 'png' });
console.log('shot m7-runner-clear-spacing.png');
await unfreeze();

// 2) Mid-lane after single long left swipe from right
const midLane = await page.evaluate(() => {
  if (!window.__hgPrevUpdate) window.__hgPrevUpdate = HGRunner.update;
  HGRunner.update = function () { return null; };
  HGRunner.reset({ seed: 11, worldId: 'market' });
  HGRunner.debugSetDusk(0.16);
  HGRunner.debugClearPowers();
  HGRunner.debugSetEntities([
    { kind: 'flower', type: 'daisy', lane: 1, z: 1.6, high: 0, taken: 0 },
    { kind: 'ob', type: 'log', mode: 'jump', lane: 0, z: 2.8, hit: 0 }
  ]);
  while (HGRunner.getState().lane < 2) HGRunner.debugForceLane(1);
  const before = HGRunner.getState().lane;
  const y = 520;
  HGRunner.onPointerDown(340, y);
  for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
  HGRunner.onPointerUp(40, y);
  const after = HGRunner.getState().lane;
  // Snap X onto current lane center for a clean still (dir 0 keeps lane)
  HGRunner.debugForceLane(0);
  HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
  return { before, after, shown: HGRunner.getState().lane };
});
console.log('midLane', midLane);
await page.screenshot({ path: path.join(ART, 'm7-runner-mid-lane.png'), type: 'png' });
console.log('shot m7-runner-mid-lane.png');
await unfreeze();

const summary = {
  ver,
  spacingInfo,
  midLane,
  spacing: path.join(ART, 'm7-runner-clear-spacing.png'),
  mid: path.join(ART, 'm7-runner-mid-lane.png'),
  ok: midLane.before === 2 && midLane.after === 1 && spacingInfo.gap >= spacingInfo.sep - 1e-6 && /cbn-fit-m7/.test(ver)
};
fs.writeFileSync(path.join(ART, 'm7-verify-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.close();
process.exit(summary.ok ? 0 : 1);
