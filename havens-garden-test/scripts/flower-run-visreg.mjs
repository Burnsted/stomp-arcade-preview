#!/usr/bin/env node
/**
 * Ted 184 — Flower Run visual regression (pre-publish).
 * Locks upright phone + tablet geometry to v0.1.177 baselines:
 *   Haven height = H * 0.32, playTop = padT+56, fence X at Haven's feet.
 * Usage: node scripts/flower-run-visreg.mjs [rootDir]
 * Exit 1 on mismatch.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const PORT = 8947;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PAD_T = 12;
/** v0.1.177 upright playfield top (padT + 56). */
const PLAY_TOP_177 = PAD_T + 56;
const HAVEN_RATIO = 0.32;
const TOL = { havenH: 2, fence: 3, playTop: 1 };
/** Absolute v0.1.177 fence X at Haven's feet (includes rail outward offset). */
const BASELINE = {
  'phone-upright': { w: 390, h: 844, fenceL: 50.17, fenceR: 339.83 },
  'tablet': { w: 820, h: 1180, fenceL: 120.11, fenceR: 699.89 }
};

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: {
    flowerPoints: 40, seeds: 4, playerName: 'Ted',
    packKinds: { daisy: 1 }, packs: { daisy: 4 },
    howtoSeen: { menu: 1, run: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} },
    journeyDone: { run: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1 }, at: null }
  }
};

function expectClose(name, got, want, tol) {
  const d = Math.abs(got - want);
  if (d > tol) return { ok: false, name, got, want, tol, d };
  return { ok: true, name, got, want, d };
}

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  const ext = path.extname(fp);
  const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
    : /\.svg$/.test(ext) ? 'image/svg+xml' : /\.webp$/.test(ext) ? 'image/webp'
      : /\.png$/.test(ext) ? 'image/png' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, checks: [] };

async function probe(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: PROGRESS });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGRunner,
    STAMP, { timeout: 180000 }
  );
  const info = await page.evaluate(() => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy'
    });
    // Advance a fixed amount so scenery/fences settle at the same "moment"
    for (let i = 0; i < 45; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
    const p = HGRunner.layoutProbe();
    const landscape = innerWidth > innerHeight * 1.05;
    return Object.assign({ landscape, ver: HavensGarden.VER }, p);
  });
  await ctx.close();
  return info;
}

for (const vp of [
  { w: 390, h: 844, name: 'phone-upright' },
  { w: 820, h: 1180, name: 'tablet' }
]) {
  const info = await probe(vp);
  const wantHaven = vp.h * HAVEN_RATIO;
  const midY = info.havenFootY;
  // Recompute 177 fence span from the same track math at haven feet for this W/H
  // (layoutProbe already uses live fenceOuterXAtY — assert playTop + havenH + stable fences)
  const base = BASELINE[vp.name];
  const checks = [
    expectClose(vp.name + '.playTop', info.playTop, PLAY_TOP_177, TOL.playTop),
    expectClose(vp.name + '.havenH', info.havenH, wantHaven, TOL.havenH),
    expectClose(vp.name + '.fenceL', info.fenceL, base.fenceL, TOL.fence),
    expectClose(vp.name + '.fenceR', info.fenceR, base.fenceR, TOL.fence),
    { ok: !info.landscape, name: vp.name + '.notLandscape', got: info.landscape }
  ];
  report.checks.push({ vp: vp.name, info, results: checks });
}

report.ok = report.checks.every((c) => c.results.every((r) => r.ok));
const outPath = path.join('/opt/cursor/artifacts', 'flower-run-visreg.json');
try { fs.mkdirSync('/opt/cursor/artifacts', { recursive: true }); } catch (e) {}
try { fs.writeFileSync(outPath, JSON.stringify(report, null, 2)); } catch (e) {
  fs.writeFileSync('/tmp/flower-run-visreg.json', JSON.stringify(report, null, 2));
}
console.log(JSON.stringify({ ok: report.ok, stamp: STAMP, checks: report.checks.map((c) => ({
  vp: c.vp, playTop: c.info.playTop, havenH: c.info.havenH, fenceL: c.info.fenceL, fenceR: c.info.fenceR,
  results: c.results
})) }, null, 2));

await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
