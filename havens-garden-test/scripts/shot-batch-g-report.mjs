/**
 * Report: picker with 19 pics, birdhouse mid, strawberry-patch mid.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(GAME, 'test-evidence/batch-g');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8811;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: GAME,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/index.html?v=batch-g-${Date.now()}`, {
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
if (boot.libCount !== 19) {
  console.error('expected 19 pics, got', boot.libCount);
  await browser.close(); server.kill(); process.exit(1);
}

const coverage = await page.evaluate(() => HGCbn.debugLabelCoverage());
const missing = coverage.reduce((n, p) => n + (p.missing | 0), 0);
const ids = coverage.map((p) => p.id);
if (
  missing !== 0 || coverage.length !== 19
  || !ids.includes('19-birdhouse') || !ids.includes('21-strawberry-patch')
  || ids.includes('27-collection-jars')
) {
  console.error('label coverage failed', { missing, n: coverage.length, ids });
  await browser.close(); server.kill(); process.exit(1);
}

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HavensGarden.enterCbnMap();
});
await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount === 19);
await page.waitForTimeout(300);
await page.evaluate(() => { if (HGCbn.debugScroll) HGCbn.debugScroll(0); });
await shot('report-batch-g-picker-19');

await page.setViewportSize({ width: 390, height: 2100 });
await page.waitForTimeout(200);
await shot('report-batch-g-picker-19-tall');
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(150);

async function mid(id, name) {
  await page.evaluate((picId) => HGCbn.debugOpen(picId), id);
  await page.waitForFunction(
    (picId) => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === picId,
    id
  );
  const mid = await page.evaluate(() => {
    const total = HGCbn.getState().total;
    const target = Math.max(5, Math.floor(total * 0.28));
    let n = 0;
    while (n < target && HGCbn.debugFillOne()) n++;
    HGCbn.debugSetZoom(1.5);
    return { filled: HGCbn.getState().filled, total, picId: HGCbn.getState().picId };
  });
  console.log(name, mid);
  await page.waitForTimeout(400);
  await shot(name);
  return mid;
}

const birdhouse = await mid('19-birdhouse', 'report-batch-g-birdhouse-mid');
const strawberry = await mid('21-strawberry-patch', 'report-batch-g-strawberry-mid');

const summary = {
  ...boot,
  coverage: coverage.map((p) => ({ id: p.id, labeled: p.labeled, dotted: p.dotted, missing: p.missing })),
  birdhouse,
  strawberry
};
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(ART, 'report-batch-g-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.kill();
process.exit(0);
