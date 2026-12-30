#!/usr/bin/env node
/**
 * Report shots:
 * 1) CBN picker — all 8 pics + More coming (tall viewport so every tile shows)
 * 2) kitty mid-coloring (390×844)
 * 3) greenhouse with butterflies (390×844)
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/cbn-v8');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8796;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=cbnv8`, { waitUntil: 'domcontentloaded' });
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

// 1) Tall picker so all 8 tiles + More-coming fit
await page.setViewportSize({ width: 390, height: 1280 });
await page.evaluate(() => {
  window.dispatchEvent(new Event('resize'));
  HGCbn.setViewport(390, 1280, 48, 24);
});
await page.waitForTimeout(200);
await page.evaluate(() => HavensGarden.enterCbnMap());
await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' && HGCbn.getState().mode === 'gallery');
await page.evaluate(() => HGCbn.debugScroll(0));
await page.waitForTimeout(360);
const libInfo = await page.evaluate(() => ({
  libCount: HGCbn.getState().libCount,
  ids: (HGCbn.getState && window.__cbnLibIds) || null
}));
// pull ids from library via debug path
const ids = await page.evaluate(() => {
  const st = HGCbn.getState();
  return { libCount: st.libCount };
});
if (ids.libCount !== 8) {
  console.error('expected libCount 8, got', ids.libCount);
  await browser.close();
  server.kill();
  process.exit(1);
}
await shot('report-cbn-v8-picker-8');

// 2) Kitty mid-color
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => {
  window.dispatchEvent(new Event('resize'));
  HGCbn.setViewport(390, 844, 48, 24);
});
await page.waitForTimeout(200);
await page.evaluate(() => HGCbn.debugOpen('kitty'));
await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === 'kitty');
await page.waitForTimeout(180);
const mid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(6, Math.floor(total * 0.4));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  return { filled: HGCbn.getState().filled, total };
});
console.log('kitty mid', mid);
await page.waitForTimeout(450); // let fillFx expire
await shot('report-cbn-v8-kitty-mid-color');

// 3) Greenhouse interior + butterflies (clip cascade)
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
  HavensGarden.persist();
  HavensGarden.enterGreenhouse('ready');
});
await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
await page.waitForTimeout(280);
const ghInfo = await page.evaluate(() => {
  const ok = HavensGarden.clipBed(0, false);
  return {
    ok,
    state: HavensGarden.getState(),
    nursery: HavensGarden.SAVE && HavensGarden.SAVE.nurseryMode,
    step: HavensGarden.SAVE && HavensGarden.SAVE.step
  };
});
console.log('gh clip', ghInfo);
await page.waitForTimeout(950);
await shot('report-cbn-v8-greenhouse-butterflies');

const report = {
  ver: await page.evaluate(() => HavensGarden.VER),
  libCount: ids.libCount,
  mid,
  butterflies: await page.evaluate(() => (HavensGarden.getButterflies ? HavensGarden.getButterflies() : 0))
};
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'report-cbn-v8-summary.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill();
process.exit(0);
