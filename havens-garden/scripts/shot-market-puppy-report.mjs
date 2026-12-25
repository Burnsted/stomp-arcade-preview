/**
 * Report shots: market full, shopkeeper close-up, puppy mid-coloring with labels.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(GAME, 'test-evidence/market-puppy');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8803;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: GAME,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/index.html?v=market-puppy-${Date.now()}`, {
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
if (boot.libCount !== 9) {
  console.error('expected 9 pics, got', boot.libCount);
  await browser.close(); server.kill(); process.exit(1);
}

// Coverage must include puppy with zero missing
const coverage = await page.evaluate(() => HGCbn.debugLabelCoverage());
const puppy = coverage.find((p) => p.id === '14-puppy');
console.log('puppy coverage', puppy && { labeled: puppy.labeled, dotted: puppy.dotted, missing: puppy.missing, overlaps: puppy.overlaps });
if (!puppy || puppy.missing !== 0 || (puppy.overlaps | 0) !== 0) {
  console.error('puppy label coverage failed', puppy);
  await browser.close(); server.kill(); process.exit(1);
}

// 1–2) Market + shopkeeper
await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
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
await shot('report-market-puppy-market-full');

const box = await page.locator('canvas').first().boundingBox();
await page.screenshot({
  path: path.join(OUT, 'report-market-puppy-shopkeeper.png'),
  type: 'png',
  clip: {
    x: Math.round(box.x + box.width * 0.28),
    y: Math.round(box.y + box.height * 0.06),
    width: Math.round(box.width * 0.55),
    height: Math.round(box.height * 0.42)
  }
});
fs.copyFileSync(
  path.join(OUT, 'report-market-puppy-shopkeeper.png'),
  path.join(ART, 'report-market-puppy-shopkeeper.png')
);
console.log('shot report-market-puppy-shopkeeper');

// 3) Puppy mid-coloring with labels visible
await page.evaluate(() => {
  HavensGarden.enterCbnMap();
  HGCbn.debugOpen('14-puppy');
});
await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === '14-puppy');
const mid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(5, Math.floor(total * 0.28));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  HGCbn.debugSetZoom(1.45);
  return { filled: HGCbn.getState().filled, total };
});
console.log('puppy mid', mid);
await page.waitForTimeout(350);
await shot('report-market-puppy-mid');

const summary = { ...boot, puppy, mid };
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(ART, 'report-market-puppy-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.kill();
process.exit(0);
