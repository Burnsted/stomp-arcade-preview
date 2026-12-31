/**
 * Report: picker with 11 pics, hedgehog mid-coloring, full market.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(GAME, 'test-evidence/batch-d');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8804;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: GAME,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/index.html?v=batch-d-${Date.now()}`, {
  waitUntil: 'domcontentloaded'
});
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
    && window.Assets && Assets.ready && window.HGLoop && window.HGCbn && HGCbn.ready(),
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

const boot = await page.evaluate(() => ({
  ver: HavensGarden.VER,
  libCount: HGCbn.getState().libCount
}));
console.log('boot', boot);
if (boot.libCount !== 11) {
  console.error('expected 11 pics, got', boot.libCount);
  await browser.close(); server.kill(); process.exit(1);
}

const coverage = await page.evaluate(() => HGCbn.debugLabelCoverage());
const missing = coverage.reduce((n, p) => n + (p.missing | 0), 0);
console.log('coverage', coverage.map((p) => `${p.id}:${p.labeled}n/${p.dotted}d/${p.missing}m`).join(' '));
if (missing !== 0 || coverage.length !== 11) {
  console.error('label coverage failed', { missing, n: coverage.length });
  await browser.close(); server.kill(); process.exit(1);
}

// 1) Picker with all 11 (tall scroll so tiles show)
await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HavensGarden.enterCbnMap();
});
await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount === 11);
await page.waitForTimeout(300);
// Scroll gallery a bit so more tiles are visible, then also a tall shot via viewport later
await page.evaluate(() => { if (HGCbn.debugScroll) HGCbn.debugScroll(0); });
await shot('report-batch-d-picker-11');

// Extra tall viewport picker so more tiles fit
await page.setViewportSize({ width: 390, height: 1400 });
await page.waitForTimeout(200);
await shot('report-batch-d-picker-11-tall');
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(150);

// 2) Hedgehog mid-coloring
await page.evaluate(() => HGCbn.debugOpen('13-hedgehog'));
await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === '13-hedgehog');
const mid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(5, Math.floor(total * 0.28));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  HGCbn.debugSetZoom(1.4);
  return { filled: HGCbn.getState().filled, total };
});
console.log('hedgehog mid', mid);
await page.waitForTimeout(350);
await shot('report-batch-d-hedgehog-mid');

// 3) Full market (earlier fix)
await page.evaluate(() => {
  HGLoop.ensureExtras(HavensGarden.getExtras());
  HavensGarden.getExtras().honey = 2;
  HavensGarden.getExtras().flowerPoints = 8;
  HavensGarden.getExtras().marketBouquets = [
    { kinds: ['daisy', 'tulip'], id: 'shot1' },
    { kinds: ['sunflower'], id: 'shot2' },
    { kinds: ['daisy'], id: 'shot3' },
    { kinds: ['daisy'], id: 'shot4' }
  ];
  HavensGarden.setBouquet(['daisy', 'tulip', 'bluebell', 'sunflower']);
  HavensGarden.enterMarket();
});
await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
await page.waitForFunction(() => {
  const kit = Assets.kitMarket && Assets.kitMarket('shopkeeper');
  return !!(kit && kit.width);
}, null, { timeout: 60000 });
await page.waitForTimeout(400);
await shot('report-batch-d-market-full');

const summary = { ...boot, coverage: coverage.map((p) => ({ id: p.id, labeled: p.labeled, dotted: p.dotted, missing: p.missing })), mid };
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(ART, 'report-batch-d-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.kill();
process.exit(0);
