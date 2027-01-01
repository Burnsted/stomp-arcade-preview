#!/usr/bin/env node
/**
 * Ted 191 Flower Run — boost wing size, denser path, jump clearance vs scroll.
 * Phone upright + sideways + tablet. Real-play style advances with jump clears.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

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
await new Promise((r) => server.listen(8994, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, viewports: [] };

async function frames(page, n) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function runVp(name, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: PROGRESS });
  await page.goto(`http://127.0.0.1:8994/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGRunner,
    STAMP, { timeout: 180000 }
  );

  const mid = await page.evaluate(async () => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    for (let i = 0; i < 60; i++) {
      const bp = HavensGarden.bannerProbe();
      if (bp.allReady && bp.paint && bp.paint.art) break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 19101
    });
    for (let i = 0; i < 50; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
    for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
    const st0 = HGRunner.getState();
    const ents = st0.entities || [];
    const flowers = ents.filter((e) => e.kind === 'flower' && !e.taken);
    const obs = ents.filter((e) => e.kind === 'ob' && !e.hit);
    const pace = HGRunner.getPace ? HGRunner.getPace() : null;
    return {
      flowerCount: flowers.length,
      obCount: obs.length,
      scroll: st0.scroll,
      scroll0: st0.scroll0,
      jumpDur: (HGRunner.layoutProbe && HGRunner.layoutProbe().jumpDur) || null,
      rowZ: (HGRunner.layoutProbe && HGRunner.layoutProbe().rowZ) || null,
      havenH: (HGRunner.layoutProbe && HGRunner.layoutProbe().havenH) || null,
      ease: HGRunner.EASE_FLOWER && HGRunner.EASE_FLOWER[0],
      pace
    };
  });

  // Jump clearance: place a rock ahead at JUMP_REACT_Z, jump, advance through airtime
  const jumpClear = await page.evaluate(async () => {
    const probe0 = HGRunner.layoutProbe();
    const reactZ = probe0.jumpReactZ || 0.95;
    const jumpDur = probe0.jumpDur || 0.82;
    HGRunner.debugSetLane(1);
    HGRunner.debugSetEntities([
      { kind: 'ob', type: 'rock', mode: 'jump', lane: 1, z: reactZ, hit: 0 },
      { kind: 'ob', type: 'fence', mode: 'jump', lane: 1, z: reactZ + 2.2, hit: 0 },
      { kind: 'ob', type: 'log', mode: 'jump', lane: 1, z: reactZ + 4.4, hit: 0 }
    ]);
    const clears = [];
    for (const type of ['rock', 'fence', 'log']) {
      const before = HGRunner.getState().entities.find((e) => e.type === type && !e.hit);
      if (!before) { clears.push({ type, ok: false, reason: 'missing' }); continue; }
      // Wait until near react distance, then jump
      let guard = 0;
      while (guard++ < 240) {
        const e = HGRunner.getState().entities.find((x) => x.type === type && !x.hit);
        if (!e) break;
        if (e.z <= reactZ + 0.05) break;
        HGRunner.debugAdvance(1 / 60);
      }
      const atJump = HGRunner.getState().entities.find((x) => x.type === type && !x.hit);
      HGRunner.tryJump();
      let minZ = atJump ? atJump.z : null;
      let zAtLand = null;
      let hit = false;
      let airborne = 0;
      for (let i = 0; i < Math.ceil(jumpDur * 60) + 8; i++) {
        HGRunner.debugAdvance(1 / 60);
        const st = HGRunner.getState();
        if (st.jumpT > 0) airborne++;
        const e = st.entities.find((x) => x.type === type);
        if (e) {
          minZ = Math.min(minZ == null ? e.z : minZ, e.z);
          if (st.jumpT <= 0 && zAtLand == null) zAtLand = e.z;
          if (e.hit) hit = true;
        }
      }
      const stEnd = HGRunner.getState();
      const eEnd = stEnd.entities.find((x) => x.type === type);
      clears.push({
        type,
        zAtJump: atJump ? +atJump.z.toFixed(3) : null,
        zAtLand: zAtLand != null ? +zAtLand.toFixed(3) : (eEnd ? +eEnd.z.toFixed(3) : null),
        minZ: minZ != null ? +minZ.toFixed(3) : null,
        hit,
        knees: stEnd.kneesLeft,
        airborneFrames: airborne,
        // Clear = never hit, and landed with obstacle at/behind feet (z ≤ small margin)
        ok: !hit && zAtLand != null && zAtLand <= 0.12
      });
    }
    return { jumpDur, reactZ, clears, scroll0: HGRunner.SCROLL0 };
  });

  // Mid-run denser items shot
  const denseShot = path.join(ART, `ted-191-fr-dense-${name}.png`);
  await page.evaluate(() => {
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 19155
    });
    for (let i = 0; i < 70; i++) HGRunner.debugAdvance(0.05);
  });
  await frames(page, 20);
  await page.screenshot({ path: denseShot, type: 'png' });

  // Boost wing shot
  const boostShot = path.join(ART, `ted-191-fr-boost-${name}.png`);
  const boost = await page.evaluate(async () => {
    HGRunner.debugForceFlight(5);
    for (let i = 0; i < 18; i++) await new Promise((r) => requestAnimationFrame(r));
    const p = HGRunner.layoutProbe();
    return {
      wingSpan: p.boostWingSpan,
      havenH: p.havenH,
      ratio: p.boostWingSpan && p.havenH ? p.boostWingSpan / p.havenH : null
    };
  });
  await page.screenshot({ path: boostShot, type: 'png' });

  const wingOk = boost.ratio != null && boost.ratio >= 0.32 && boost.ratio <= 0.55;
  const jumpOk = jumpClear.clears.every((c) => c.ok);
  const densityOk = mid.ease && mid.ease.rowSec <= 1.85 && mid.rowZ <= 1.05;
  const havenOk = Math.abs(mid.havenH - h * 0.32) <= 2;

  const entry = {
    name, w, h,
    mid, jumpClear, boost,
    shots: { dense: denseShot, boost: boostShot },
    ok: wingOk && jumpOk && densityOk && havenOk,
    checks: { wingOk, jumpOk, densityOk, havenOk }
  };
  report.viewports.push(entry);
  await ctx.close();
  return entry;
}

for (const vp of [
  { name: 'phone-upright', w: 390, h: 844 },
  { name: 'phone-side', w: 844, h: 390 },
  { name: 'tablet', w: 820, h: 1180 }
]) {
  console.log('FR probe', vp.name);
  await runVp(vp.name, vp.w, vp.h);
}

report.ok = report.viewports.every((v) => v.ok);
fs.writeFileSync(path.join(ART, 'ted-191-fr-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok,
  stamp: STAMP,
  viewports: report.viewports.map((v) => ({
    name: v.name,
    checks: v.checks,
    boost: v.boost,
    jumpClears: v.jumpClear.clears,
    ease0: v.mid.ease,
    flowerCount: v.mid.flowerCount,
    obCount: v.mid.obCount
  }))
}, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
