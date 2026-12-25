/**
 * Report: bee-hive mid-coloring.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(GAME, 'test-evidence/bee-hive');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8817;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: GAME,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/index.html?v=hive-${Date.now()}`, {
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
if (boot.libCount !== 26) {
  console.error('expected 26 pics, got', boot.libCount);
  await browser.close(); server.kill(); process.exit(1);
}

const cov = await page.evaluate(() => HGCbn.debugLabelCoverage('05-bee-hive'));
console.log('hive coverage', { total: cov.total, labeled: cov.labeled, dotted: cov.dotted, missing: cov.missing });
if (cov.missing !== 0) {
  console.error('hive label coverage failed', cov);
  await browser.close(); server.kill(); process.exit(1);
}

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HavensGarden.enterCbnMap();
});
await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount === 26);

await page.evaluate(() => HGCbn.debugOpen('05-bee-hive'));
await page.waitForFunction(
  () => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === '05-bee-hive'
);
const mid = await page.evaluate(() => {
  const total = HGCbn.getState().total;
  const target = Math.max(5, Math.floor(total * 0.28));
  let n = 0;
  while (n < target && HGCbn.debugFillOne()) n++;
  HGCbn.debugSetZoom(1.4);
  return { filled: HGCbn.getState().filled, total, picId: HGCbn.getState().picId };
});
console.log('hive mid', mid);
await page.waitForTimeout(400);
await shot('report-bee-hive-mid');

const summary = { ...boot, cov: { total: cov.total, labeled: cov.labeled, dotted: cov.dotted, missing: cov.missing }, mid };
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(ART, 'report-bee-hive-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.kill();
process.exit(0);
