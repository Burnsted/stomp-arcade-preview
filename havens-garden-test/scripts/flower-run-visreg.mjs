#!/usr/bin/env node
/**
 * Ted 184/185 — Flower Run visual regression (pre-publish).
 * Locks upright phone + tablet geometry to v0.1.177 baselines, plus:
 *   - Goal HUD fully below the painted banner (unoverlapped)
 *   - No floating Market/Shop cart button (toShop / bhShopHome)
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
/** Ted 194: Haven ~15% smaller than v0.1.177/186 (0.32 → 0.272). Fences unchanged. */
const HAVEN_RATIO = 0.272;
const TOL = { havenH: 2, fence: 3, playTop: 1, goalGap: 0 };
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
  // Mid-run probe after real chrome has painted (slim runner banner)
  const info = await page.evaluate(async () => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    // Wait until bannerG cache is ready (same Image objects the game draws)
    for (let i = 0; i < 180; i++) {
      const bp = HavensGarden.bannerProbe();
      if (bp.allReady && bp.paint && bp.paint.art && bp.countersHaveIcons) break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    const homeBanner = HavensGarden.bannerProbe();
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 4242
    });
    for (let i = 0; i < 45; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
    // Let the game loop paint chrome + runner so bannerBottom settles
    for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r));
    const p = HGRunner.layoutProbe();
    // Ted 191: force boost once so wing-span is the only allowed visual delta vs 177/186
    try { HGRunner.debugForceFlight(5); } catch (e) {}
    for (let i = 0; i < 8; i++) HGRunner.debugAdvance(1 / 60);
    for (let i = 0; i < 24; i++) await new Promise((r) => requestAnimationFrame(r));
    const boostProbe = HGRunner.layoutProbe();
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : null;
    const market = hits && hits.market ? hits.market : null;
    const landscape = innerWidth > innerHeight * 1.05;
    const st = HGRunner.getState();
    const flowers = (st.entities || []).filter((e) => e.kind === 'flower' && !e.taken);
    const byType = {};
    flowers.forEach((e) => { byType[e.type] = (byType[e.type] | 0) + 1; });
    const targetN = byType[st.targetFlower] | 0;
    const high = flowers.filter((e) => e.high);
    const highOk = high.every((e) => e.type === st.targetFlower);
    const runBanner = HavensGarden.bannerProbe();
    return Object.assign({
      landscape,
      ver: HavensGarden.VER,
      toShop: market && market.toShop ? market.toShop : null,
      navHome: hits && hits.navHome ? hits.navHome : null,
      // Ted 186: target dominance + spelling
      targetFlower: st.targetFlower,
      goalKindLabel: st.goalKindLabel,
      flowerByType: byType,
      flowerTotal: flowers.length,
      targetShare: flowers.length ? targetN / flowers.length : 0,
      highCount: high.length,
      highAllTarget: highOk,
      // Ted 189: banner A + icon counters must never silently drop
      homeBanner,
      runBanner,
      boostWingSpan: boostProbe.boostWingSpan,
      boostHavenH: boostProbe.boostHavenH || p.havenH
    }, p);
  });
  await ctx.close();
  return info;
}

async function probeNoCartAndCelebHome(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const raw = Object.assign({}, PROGRESS, {
    extras: Object.assign({}, PROGRESS.extras, {
      flowerPoints: 130,
      jarsFull: 2,
      levelsE: { v: 1, done: { market: 2 }, runs: {}, seen: { market: 1 }, at: null }
    })
  });
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await page.evaluate(() => {
    try {
      HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy', 'tulip', 'sunflower']);
      HavensGarden.getExtras().jarsFull = 2;
      HavensGarden.enterMarket();
      HGLevelsE.play('market', 3);
    } catch (e) {}
  });
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => { try { HGLevelsE.draw(); HGLevelsE.update(0.02); } catch (e) {} });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  }
  await page.evaluate(() => {
    try {
      HGLevelsE.event('market', ['flower', 'flower', 'flower', 'flower', 'jar', 'jar']);
      HavensGarden.getExtras().flowerPoints = (HavensGarden.getExtras().flowerPoints | 0) + 10;
    } catch (e) {}
  });
  for (let i = 0; i < 90; i++) {
    await page.evaluate(() => { try { HGLevelsE.update(0.05); } catch (e) {} });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    const phase = await page.evaluate(() => (HGLevelsE.peek() || {}).phase);
    if (phase === 'finish') break;
  }
  for (let i = 0; i < 8; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const info = await page.evaluate(() => {
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : {};
    const peek = window.HGLevelsE && HGLevelsE.peek ? HGLevelsE.peek() : {};
    const toShop = hits.market && hits.market.toShop;
    const home = hits.navHome;
    let homeClear = true;
    const levelHits = (peek.hits || []).filter((h) => h.level || h.id === 'levels' || h.id === 'next' || h.id === 'place' || h.id === 'again' || h.id === 'play');
    // On finish/help/again Home must be hidden; on levels picker it must miss every row/button
    if (peek.phase === 'finish' || peek.phase === 'help' || peek.phase === 'again') {
      homeClear = !home;
    } else if (home && levelHits.length) {
      const overlaps = (a, b) => !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
      homeClear = !levelHits.some((h) => overlaps(home, h));
    }
    return {
      toShop: toShop || null,
      navHome: home || null,
      phase: peek.phase || null,
      homeClearOfCardHits: homeClear,
      levelHitCount: levelHits.length
    };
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
  const base = BASELINE[vp.name];
  const goalClear = (info.goalHudTop | 0) >= (info.hudClearY | 0);
  const checks = [
    expectClose(vp.name + '.playTop', info.playTop, PLAY_TOP_177, TOL.playTop),
    expectClose(vp.name + '.havenH', info.havenH, wantHaven, TOL.havenH),
    expectClose(vp.name + '.fenceL', info.fenceL, base.fenceL, TOL.fence),
    expectClose(vp.name + '.fenceR', info.fenceR, base.fenceR, TOL.fence),
    { ok: !info.landscape, name: vp.name + '.notLandscape', got: info.landscape },
    // Ted 185: goal bar visible and unoverlapped (top at/after banner bottom)
    { ok: goalClear && (info.goalHudTop | 0) > (info.hudClearY | 0),
      name: vp.name + '.goalBarVisibleUnoverlapped',
      got: { goalHudTop: info.goalHudTop, hudClearY: info.hudClearY, goalHudBottom: info.goalHudBottom } },
    // Ted 185: no cart button anywhere during run
    { ok: !info.toShop, name: vp.name + '.noCartButton', got: info.toShop },
    // Ted 186: Daisies spelling (not Daisys); target is the common pickup
    { ok: info.goalKindLabel === 'Daisies', name: vp.name + '.daisiesSpelling', got: info.goalKindLabel },
    { ok: info.targetShare >= 0.75,
      name: vp.name + '.targetFlowerCommon',
      got: { targetShare: info.targetShare, flowerByType: info.flowerByType, flowerTotal: info.flowerTotal } },
    { ok: info.highAllTarget !== false, name: vp.name + '.highPickupsAreTarget',
      got: { highCount: info.highCount, highAllTarget: info.highAllTarget } },
    // Ted 189: banner A present (image asset drawn), counters have icons
    { ok: !!(info.homeBanner && info.homeBanner.bannerAPresent && info.homeBanner.paint && info.homeBanner.paint.art),
      name: vp.name + '.bannerAPresent',
      got: info.homeBanner },
    { ok: !!(info.homeBanner && info.homeBanner.countersHaveIcons),
      name: vp.name + '.countersHaveIcons',
      got: info.homeBanner },
    { ok: !!(info.runBanner && info.runBanner.bannerAPresent && info.runBanner.paint && info.runBanner.paint.art),
      name: vp.name + '.slimBannerPainted',
      got: info.runBanner },
    { ok: !!(info.runBanner && info.runBanner.countersHaveIcons),
      name: vp.name + '.slimCountersHaveIcons',
      got: info.runBanner },
    // Ted 193: boost wings ≈ body width (~0.62× havenH), not head-hat sized
    { ok: info.boostWingSpan == null || (info.boostWingSpan <= wantHaven * 0.78
      && info.boostWingSpan >= wantHaven * 0.48),
      name: vp.name + '.boostWingBodySpan',
      got: { boostWingSpan: info.boostWingSpan, havenH: wantHaven } },
    { ok: Math.abs((info.boostHavenH || info.havenH) - wantHaven) <= TOL.havenH,
      name: vp.name + '.boostKeepsHavenSize',
      got: { boostHavenH: info.boostHavenH, havenH: info.havenH, wantHaven } }
  ];
  report.checks.push({ vp: vp.name, info, results: checks });
}

// Extra: celebration / levels card — no cart + Home clear of rows
{
  const celeb = await probeNoCartAndCelebHome({ w: 390, h: 844, name: 'phone-celeb' });
  report.checks.push({
    vp: 'phone-celeb',
    info: celeb,
    results: [
      { ok: !celeb.toShop, name: 'phone-celeb.noCartButton', got: celeb.toShop },
      { ok: celeb.homeClearOfCardHits !== false, name: 'phone-celeb.homeClearOfCardHits',
        got: { homeClearOfCardHits: celeb.homeClearOfCardHits, navHome: celeb.navHome, phase: celeb.phase } }
    ]
  });
}

report.ok = report.checks.every((c) => c.results.every((r) => r.ok));
const outPath = path.join('/opt/cursor/artifacts', 'flower-run-visreg.json');
try { fs.mkdirSync('/opt/cursor/artifacts', { recursive: true }); } catch (e) {}
try { fs.writeFileSync(outPath, JSON.stringify(report, null, 2)); } catch (e) {
  fs.writeFileSync('/tmp/flower-run-visreg.json', JSON.stringify(report, null, 2));
}
console.log(JSON.stringify({ ok: report.ok, stamp: STAMP, checks: report.checks.map((c) => ({
  vp: c.vp,
  results: c.results
})) }, null, 2));

await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
