#!/usr/bin/env node
/** M9: 3-panel far→mid→near scroll proof that sideline props never cross the fence. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';
import { execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/cursor/stores/self/m9-proof';
const PORT = 8774;
fs.mkdirSync(OUT, { recursive: true });

function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.png')) return 'image/png';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.jpg') || p.endsWith('.jpeg')) return 'image/jpeg';
  if (p.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}
const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.join(ROOT, url.replace(/^\//, ''));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end('x'); return;
  }
  res.writeFile = undefined;
  res.writeHead(200, { 'Content-Type': ct(file), 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.HavensGarden && Assets && Assets.ready, null, { timeout: 120000 });
await page.evaluate(async () => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.SAVE.extras.seenRunIntro = 1;
  HavensGarden.persist();
  HavensGarden.startRunner(false, { skipIntro: 1, seed: 23, worldId: 'market' });
  await Assets.ensureScene('runner');
});
await page.waitForFunction(() => {
  return Assets.get('sbBarnRed') && Assets.get('sbBarnRed').width
    && Assets.get('sbCottage') && Assets.get('sbCottage').width
    && Assets.runner && Assets.runner('obs-log') && Assets.runner('obs-log').width;
}, null, { timeout: 90000 });

const ver = await page.evaluate(() => HavensGarden.VER);
console.log('boot', ver);

async function freezeScene(cottageZ, barnZ) {
  return page.evaluate(({ cottageZ, barnZ }) => {
    if (!window.__hgPrev) window.__hgPrev = HGRunner.update;
    HGRunner.update = function () { return null; };
    HGRunner.reset({ seed: 23, worldId: 'market' });
    HGRunner.debugSetDusk(0.16);
    HGRunner.debugClearPowers();
    while (HGRunner.getState().lane > 1) HGRunner.debugForceLane(-1);
    while (HGRunner.getState().lane < 1) HGRunner.debugForceLane(1);
    HGRunner.debugSetCollected({ daisy: 5, tulip: 2, sunflower: 1, bluebell: 0 });
    HGRunner.debugSetEntities([
      { kind: 'ob', type: 'log', mode: 'jump', lane: 0, z: 1.2, hit: 0 },
      { kind: 'flower', type: 'daisy', lane: 1, z: 2.0, high: 0, taken: 0 },
      { kind: 'flower', type: 'sunflower', lane: 2, z: 2.3, high: 0, taken: 0 }
    ]);
    HGRunner.debugSetScenery([
      { kind: 'barn', type: 'daisy', side: -1, z: barnZ, jitter: 0, scale: 1.08 },
      { kind: 'cow', type: 'daisy', side: -1, z: barnZ + 1.2, jitter: 0, scale: 1.0 },
      { kind: 'cottage', type: 'daisy', side: 1, z: cottageZ, jitter: 0, scale: 1.05 },
      { kind: 'horse', type: 'daisy', side: 1, z: cottageZ + 1.15, jitter: 0, scale: 1.0 }
    ]);
    HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
    const overlaps = HGRunner.countFenceOverlaps();
    const boxes = (HGRunner.sceneryScreenBoxes() || []).map((b) => ({
      kind: b.kind,
      side: b.side,
      z: +b.z.toFixed(2),
      left: +b.x.toFixed(1),
      right: +(b.x + b.w).toFixed(1),
      fenceX: +b.fenceX.toFixed(1),
      gap: b.side < 0
        ? +(b.fenceX - (b.x + b.w)).toFixed(1)
        : +(b.x - b.fenceX).toFixed(1)
    }));
    return {
      overlaps,
      boxes,
      sunTimerHud: !!HGRunner.getState().sunTimerHud,
      goal: 'Goal: ' + HGRunner.getState().totalPicked + ' / ' + HGRunner.WIN_FLOWERS + ' Flowers'
    };
  }, { cottageZ, barnZ });
}

const panels = [
  { name: 'm9-panel1-far.png', cottageZ: 3.2, barnZ: 3.0, label: 'far' },
  { name: 'm9-panel2-mid.png', cottageZ: 1.85, barnZ: 1.7, label: 'mid' },
  { name: 'm9-panel3-near.png', cottageZ: 0.85, barnZ: 0.75, label: 'near' }
];

const telemetry = { ver, panels: [], fenceOverlapTotal: 0 };
for (const p of panels) {
  const info = await freezeScene(p.cottageZ, p.barnZ);
  telemetry.panels.push({ label: p.label, ...info });
  telemetry.fenceOverlapTotal += info.overlaps;
  await page.screenshot({ path: path.join(OUT, p.name), type: 'png' });
  console.log(p.label, info);
}

// 35s playthrough fenceOverlap assertion
const run = await page.evaluate(() => {
  if (window.__hgPrev) HGRunner.update = window.__hgPrev;
  HGRunner.reset({ seed: 23, worldId: 'market' });
  let fenceOverlapCount = 0;
  let logsMax = 0;
  let barnsMax = 0;
  let cottagesMax = 0;
  for (let t = 0; t < 36; t += 0.25) {
    if (t > 1 && Math.abs(t % 3.5) < 0.26) {
      const lane = HGRunner.getState().lane;
      const dir = lane >= 2 ? -1 : (lane <= 0 ? 1 : 1);
      const y = 520;
      const x0 = dir < 0 ? 340 : 40;
      const x1 = dir < 0 ? 40 : 340;
      HGRunner.onPointerDown(x0, y);
      for (let x = x0; dir < 0 ? x >= x1 : x <= x1; x += (dir < 0 ? -10 : 10)) HGRunner.onPointerMove(x, y);
      HGRunner.onPointerUp(x1, y);
    }
    if (t > 2 && Math.abs(t % 4.2) < 0.26) HGRunner.tryJump();
    HGRunner.update(0.25);
    const st = HGRunner.getState();
    if (st.ended) break;
    fenceOverlapCount += HGRunner.countFenceOverlaps();
    logsMax = Math.max(logsMax, st.logCount | 0);
    barnsMax = Math.max(barnsMax, st.barnCount | 0);
    cottagesMax = Math.max(cottagesMax, st.cottageCount | 0);
  }
  // swipe + celebrate
  HGRunner.reset({ seed: 8, worldId: 'market' });
  while (HGRunner.getState().lane < 2) HGRunner.debugForceLane(1);
  const y = 520;
  HGRunner.onPointerDown(340, y);
  for (let x = 340; x >= 40; x -= 8) HGRunner.onPointerMove(x, y);
  HGRunner.onPointerUp(40, y);
  const swipeAfter = HGRunner.getState().lane;
  HGRunner.reset({ seed: 3, worldId: 'market' });
  HGRunner.debugSetCollected({ daisy: 5, tulip: 5, sunflower: 5, bluebell: 5 });
  HGRunner.triggerGoalCelebrate();
  const cele = HGRunner.getState();
  return {
    fenceOverlapCount,
    logsMax,
    barnsMax,
    cottagesMax,
    swipeAfter,
    celeT: cele.goalCelebrateT,
    sunTimerHud: !!cele.sunTimerHud
  };
});
telemetry.run = run;
console.log('run', run);

const p1 = path.join(OUT, 'm9-panel1-far.png');
const p2 = path.join(OUT, 'm9-panel2-mid.png');
const p3 = path.join(OUT, 'm9-panel3-near.png');
const strip = path.join(OUT, 'm9-scroll-proof.png');
try {
  execSync(`python3 - <<'PY'
from PIL import Image
paths = ${JSON.stringify([p1, p2, p3])}
imgs = [Image.open(p).convert('RGB') for p in paths]
h = min(im.height for im in imgs)
imgs = [im.resize((int(im.width * h / im.height), h)) for im in imgs]
gap = 12
w = sum(im.width for im in imgs) + gap * (len(imgs) - 1)
out = Image.new('RGB', (w, h), (244, 235, 224))
x = 0
for im in imgs:
    out.paste(im, (x, 0))
    x += im.width + gap
out.save(${JSON.stringify(strip)}, quality=92)
print('strip', out.size)
PY`);
} catch (e) {
  console.warn('PIL composite failed', e.message);
  fs.copyFileSync(p1, strip);
}
fs.writeFileSync(path.join(OUT, 'm9-telemetry.json'), JSON.stringify(telemetry, null, 2));

const ok = telemetry.fenceOverlapTotal === 0
  && run.fenceOverlapCount === 0
  && run.logsMax >= 2
  && run.barnsMax >= 1
  && run.cottagesMax <= 1
  && run.swipeAfter === 1
  && run.celeT > 0
  && run.sunTimerHud === false
  && /cbn-fit-m9/.test(ver);

console.log('PROOF', strip, 'ok=', ok);
await browser.close();
server.close();
process.exit(ok ? 0 : 1);
