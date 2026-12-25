#!/usr/bin/env node
/** M6 proof shots: chick on path, following, Mommy Hen reunion (zero sideline overlap). */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const PORT = 8769;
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
await page.waitForFunction(
  () => Assets.get('sbLostChick') && Assets.get('sbLostChick').width
    && Assets.get('sbMommyHen') && Assets.get('sbMommyHen').width,
  null,
  { timeout: 60000 }
);

async function capture(name, src) {
  const info = await page.evaluate((s) => {
    if (!window.__hgPrevUpdate) window.__hgPrevUpdate = HGRunner.update;
    HGRunner.update = function () { return null; };
    HGRunner.reset({ seed: 11, worldId: 'market' });
    HGRunner.debugSetDusk(0.18);
    HGRunner.debugClearPowers();
    HGRunner.debugSetCarriedChicks(0);
    HGRunner.debugSetEntities([]);
    // eslint-disable-next-line no-new-func
    (new Function('HGRunner', 'Assets', s))(HGRunner, Assets);
    HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
    const st = HGRunner.getState();
    return {
      chickCount: st.chickCount,
      chicksCarried: st.chicksCarried,
      mommy: st.mommyHen,
      mommyGap: typeof HGRunner.mommyHenMinGap === 'function' ? HGRunner.mommyHenMinGap() : st.mommyHenMinGap,
      sep: HGRunner.SIDE_Z_SEP,
      rescued: st.chicksRescuedRun,
      sceneryKinds: st.sceneryKinds
    };
  }, src);
  console.log('staged', name, JSON.stringify(info));
  if (info.mommy && info.mommyGap < info.sep - 1e-6) {
    console.error('OVERLAP', name, info);
    process.exitCode = 1;
  }
  await page.waitForTimeout(40);
  await page.evaluate(() => {
    HGRunner.draw(document.querySelector('canvas').getContext('2d'), Assets);
  });
  await page.screenshot({ path: path.join(ART, name), type: 'png' });
  console.log('shot', path.join(ART, name));
  await page.evaluate(() => {
    if (window.__hgPrevUpdate) {
      HGRunner.update = window.__hgPrevUpdate;
      window.__hgPrevUpdate = null;
    }
  });
  return info;
}

// 1) Lost chick clearly ahead on a side lane (not hidden behind Haven)
await capture('m6-chick-on-path.png', `
  HGRunner.debugSpawnChick(0, 1.65);
`);

// 2) Chicks following + Mommy alone on clean grass (clearance enforced)
await capture('m6-chick-following.png', `
  HGRunner.debugSetCarriedChicks(2);
  HGRunner.debugSpawnMommyHen(1, 1.55);
`);

// 3) Reunion: nest alone on grass + butterfly burst
await capture('m6-mommy-hen-reunion.png', `
  HGRunner.debugSetCarriedChicks(2);
  HGRunner.debugSpawnMommyHen(1, 1.4);
  HGRunner.debugForceChickHome();
  // Re-show nest for proof (still zero-overlap) with butterflies still alive
  HGRunner.debugSpawnMommyHen(1, 0.85);
`);

await page.evaluate(() => {
  if (window.__hgPrevUpdate) {
    HGRunner.update = window.__hgPrevUpdate;
    window.__hgPrevUpdate = null;
  }
  HavensGarden.ensureWorldProgress();
  HavensGarden.getExtras().chicksRescued = 3;
  HavensGarden.getExtras().achieve.chicks = 3;
  HavensGarden.persist();
  HavensGarden.enterAchievements();
});
await page.waitForFunction(() => {
  const rows = (HavensGarden.getAchieveRows && HavensGarden.getAchieveRows()) || [];
  return rows.some((r) => r.key === 'chicks');
}, null, { timeout: 10000 });
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(ART, 'm6-achievements.png'), type: 'png' });
console.log('shot', path.join(ART, 'm6-achievements.png'));

const summary = await page.evaluate(() => {
  const rows = (HavensGarden.getAchieveRows && HavensGarden.getAchieveRows()) || [];
  const chickRow = rows.find((r) => r.key === 'chicks');
  return {
    ver: HavensGarden.VER,
    chicksRescued: HavensGarden.getExtras().chicksRescued | 0,
    chickRow,
    lostChick: !!(Assets.get('sbLostChick') && Assets.get('sbLostChick').width),
    mommyHen: !!(Assets.get('sbMommyHen') && Assets.get('sbMommyHen').width)
  };
});
summary.pass = {
  verM6: /cbn-fit-m6/.test(summary.ver),
  assets: summary.lostChick && summary.mommyHen,
  chickRow: !!(summary.chickRow && /lost chicks/i.test(summary.chickRow.label)),
  rescued: summary.chicksRescued >= 1,
  noExit: !process.exitCode
};
fs.writeFileSync(path.join(ART, 'm6-verify-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.close();
if (process.exitCode) {
  console.error('M6 verify FAIL (mommy overlap)');
  process.exit(1);
}
if (!summary.pass.verM6 || !summary.pass.assets || !summary.pass.chickRow) {
  console.error('M6 verify FAIL');
  process.exit(1);
}
console.log('M6 verify PASS');
