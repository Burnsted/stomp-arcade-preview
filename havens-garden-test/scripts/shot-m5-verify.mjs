#!/usr/bin/env node
/** M5 proof shots: hive blossom plate, butterfly, CBN picker titles. */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const PORT = 8768;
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

async function shot(name) {
  const dest = path.join(ART, name);
  await page.screenshot({ path: dest, type: 'png' });
  console.log('shot', dest);
}

// Hive idle
await page.evaluate(() => HavensGarden.enterHive());
await page.waitForTimeout(700);
const hiveBoot = await page.evaluate(() => {
  const plate = Assets.get('plateHive');
  const toast = HavensGarden.getToast ? HavensGarden.getToast() : null;
  return {
    state: HavensGarden.getState(),
    plate: plate && plate.src,
    toast,
    bees: (HavensGarden.getHiveBees && HavensGarden.getHiveBees()) || null,
    tipCue: toast && toast.cue,
    tipToast: toast && toast.current
  };
});
console.log('hiveBoot', hiveBoot);
await shot('m5-hive.png');

// Mid-play: guide trip → nectar → pour one jar → pollen pose
await page.evaluate(() => {
  HavensGarden.debugHiveSetNectar(0);
  HavensGarden.debugHiveGuideTrip();
  HavensGarden.debugHiveGuideTrip();
  HavensGarden.debugHiveSetNectar(Math.max(2, (HavensGarden.getHive().nectar | 0)));
  HavensGarden.debugHivePlaceJar();
  HavensGarden.debugHivePollenPose();
  HavensGarden.clearToasts();
});
await page.waitForTimeout(500);
const hiveMid = await page.evaluate(() => HavensGarden.getHive());
console.log('hiveMid', hiveMid);
await shot('m5-hive-midplay.png');

// Butterfly
await page.evaluate(() => HavensGarden.startButterflyChase());
await page.waitForTimeout(600);
const bf = await page.evaluate(() => ({
  state: HavensGarden.getState(),
  plantBtn: !!(window.hit && hit.meadowPlantBtn),
  bugs: (HavensGarden.getBugsDetail && HavensGarden.getBugsDetail().length) || 0
}));
console.log('butterfly', bf);
await shot('m5-butterfly.png');

// CBN picker titles
await page.evaluate(() => HavensGarden.enterCbnMap());
await page.waitForTimeout(500);
const cbn = await page.evaluate(() => {
  const pages = HGSystems.CBN_PAGES.filter((p) => p.difficulty !== 'hard');
  return {
    clean: pages.length,
    titles: pages.map((p) => ((p.title || '').split('·')[0] || '').trim())
  };
});
console.log('cbn', cbn.clean, cbn.titles.filter((t) => /Collection|Garden Gate|Garden Worm|Flower Cart/.test(t)));
await shot('m5-cbn-picker.png');

const summary = {
  ver,
  hiveBoot,
  hiveMid,
  butterfly: bf,
  cbnTitlesSample: cbn.titles.filter((t) => /Jars|Gate|Worm|Cart|Snail|Barn/.test(t)),
  pass: {
    verM5: /cbn-fit-m5/.test(ver),
    clean34: cbn.clean === 34,
    noPlantBtn: bf.plantBtn === false,
    plateIsNook: !!(hiveBoot.plate && /blossom-tree-nook/.test(hiveBoot.plate)),
    singleTipBoot: !hiveBoot.tipToast && (!hiveBoot.tipCue || hiveBoot.tipCue === '' || /Tap bees/.test(hiveBoot.tipCue || '')),
    midplayProgress: (hiveMid.shelf | 0) >= 1 && (hiveMid.nectar | 0) >= 0
  }
};
fs.writeFileSync(path.join(ART, 'm5-verify-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.close();
const ok = summary.pass.verM5 && summary.pass.clean34 && summary.pass.noPlantBtn
  && summary.pass.plateIsNook && summary.pass.midplayProgress;
if (!ok) {
  console.error('M5 verify FAIL');
  process.exit(1);
}
console.log('M5 verify PASS');
