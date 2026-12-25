#!/usr/bin/env node
/**
 * CBN Franz screenshots (390×844):
 * 1) picker — frog + mushroom + "More pictures coming"
 * 2) mushroom mid-coloring
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/cbn-franz');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8791;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=cbnfranz`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.HGCbn && HGCbn.ready(),
  null,
  { timeout: 120000 }
);

async function shot(name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, name + '.png');
  await page.locator('canvas').first().screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  console.log('shot', name);
}

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HavensGarden.enterCbnMap();
});
await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' && HGCbn.getState().mode === 'gallery');
await page.waitForTimeout(320);
await shot('cbn-picker-frog-mushroom');

const lib = await page.evaluate(() => HGCbn.getState());
if (lib.libCount !== 2) {
  console.error('expected libCount 2, got', lib.libCount);
  await browser.close();
  server.kill();
  process.exit(1);
}

await page.evaluate(() => HGCbn.debugOpen('mushroom'));
await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === 'mushroom');
await page.waitForTimeout(180);

// Mid-color: fill ~40% of regions with correct colors
const mid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(8, Math.floor(total * 0.4));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  const st = HGCbn.getState();
  return { filled: st.filled, total: st.total, selected: st.selected };
});
console.log('mid-color', mid);
await page.waitForTimeout(200);
await shot('cbn-mushroom-mid-color');

const report = {
  ver: await page.evaluate(() => HavensGarden.VER),
  libCount: lib.libCount,
  mid
};
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'cbn-franz-summary.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill();
process.exit(0);
