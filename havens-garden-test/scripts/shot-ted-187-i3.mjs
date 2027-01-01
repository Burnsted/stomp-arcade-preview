#!/usr/bin/env node
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';

const ROOT = '/agent/repos/stomp-preview/arcade/havens-garden';
const OUT = '/opt/cursor/artifacts';
const PORT = 8971;
fs.mkdirSync(OUT, { recursive: true });
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 0,
  extras: {
    flowerPoints: 10, seeds: 2, playerName: 'Ted',
    packKinds: { daisy: 1 }, packs: { daisy: 2 },
    howtoSeen: { menu: 1, run: 1, hive: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 0 }, wins: { meadow: 0 }, best: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { run: 1, hive: 1 }, at: null }
  }
};
const PROG = JSON.parse(JSON.stringify(FRESH));
PROG.cycles = 2;
PROG.extras.flowerPoints = 80;
PROG.extras.journeyDone = { run: 1, greenhouse: 1, hive: 1, market: 1 };
PROG.extras.worlds = { runs: { meadow: 2 }, wins: { meadow: 1 }, best: {} };
PROG.extras.levelsE = { v: 1, done: { run: 1, hive: 1 }, runs: {}, seen: { run: 1, hive: 1, market: 1 }, at: null };
PROG.extras.jarsFull = 2;

function serve(root, port) {
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u === '/') u = '/index.html';
    const fp = path.join(root, u.replace(/^\//, ''));
    if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end(''); return;
    }
    const ext = path.extname(fp);
    const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
      : /\.svg$/.test(ext) ? 'image/svg+xml' : /\.webp$/.test(ext) ? 'image/webp'
        : /\.png$/.test(ext) ? 'image/png' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}

async function cdpTouch(client, x, y, type = 'tap', x2 = null, y2 = null) {
  const id = 1;
  if (type === 'tap') {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }] });
    await new Promise((r) => setTimeout(r, 40));
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  const tx = x2 != null ? x2 : x + 120, ty = y2 != null ? y2 : y;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }] });
  for (let i = 1; i <= 8; i++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (tx - x) * i / 8, y: y + (ty - y) * i / 8, id, radiusX: 8, radiusY: 8, force: 0.6 }]
    });
    await new Promise((r) => setTimeout(r, 16));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function boot(page, progress) {
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: progress });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
}

const server = await serve(ROOT, PORT);
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, checks: {}, shots: [] };

async function playRun(page, client, label) {
  await page.evaluate(() => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 4242 });
  });
  const vp = page.viewportSize();
  const cx = (vp.width / 2) | 0, cy = (vp.height * 0.62) | 0;
  for (let i = 0; i < 12; i++) {
    const r = i % 4;
    if (r === 0) await cdpTouch(client, cx, cy, 'swipe', cx - 100, cy);
    else if (r === 1) await cdpTouch(client, cx, cy, 'swipe', cx + 100, cy);
    else if (r === 2) await cdpTouch(client, cx, cy, 'swipe', cx, cy - 110);
    else await cdpTouch(client, cx, cy, 'swipe', cx, cy + 90);
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => { for (let i = 0; i < 40; i++) HGRunner.debugAdvance(0.05); HGRunner.debugClearPowers(); });
  for (let i = 0; i < 6; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const info = await page.evaluate(() => {
    const st = HGRunner.getState();
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : {};
    return {
      ver: HavensGarden.VER, target: st.targetFlower, label: st.goalKindLabel, hand: st.handFlower,
      share: (() => {
        const f = (st.entities || []).filter((e) => e.kind === 'flower' && !e.taken);
        const n = f.filter((e) => e.type === st.targetFlower).length;
        return f.length ? n / f.length : 0;
      })(),
      toShop: hits.market && hits.market.toShop, goalTop: (HGRunner.layoutProbe && HGRunner.layoutProbe().goalHudTop) || 0,
      hudClear: (HGRunner.layoutProbe && HGRunner.layoutProbe().hudClearY) || 0
    };
  });
  const shot = path.join(OUT, `ted-187-run-${label}.png`);
  await page.screenshot({ path: shot });
  report.shots.push(shot);
  report.checks['run-' + label] = info;
  return info;
}

async function playBees(page, client, label) {
  await page.evaluate(async () => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    try { await Assets.ensureScene('hive'); } catch (e) {}
    HavensGarden.enterHive({ card: 0, skipLevels: 1 });
  });
  await page.waitForTimeout(600);
  for (let i = 0; i < 8; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const vp = page.viewportSize();
  for (let i = 0; i < 8; i++) {
    await cdpTouch(client, vp.width * 0.35, vp.height * 0.55);
    await page.waitForTimeout(120);
  }
  const info = await page.evaluate(() => {
    const H = window.innerHeight, W = window.innerWidth;
    const hh = HavensGarden.sceneHavenH
      ? HavensGarden.sceneHavenH({ frac: H < 520 ? 0.40 : 0.34 })
      : null;
    const playH = Math.max(160, H - 60);
    const st = HavensGarden.getState && HavensGarden.getState();
    return {
      ver: HavensGarden.VER, W, H, hh, playH,
      frac: hh ? hh / playH : null, sideways: W > H * 1.05, state: st
    };
  });
  const shot = path.join(OUT, `ted-187-bees-${label}.png`);
  await page.screenshot({ path: shot });
  report.shots.push(shot);
  report.checks['bees-' + label] = info;
  return info;
}

const views = [
  { name: 'phone-upright', w: 390, h: 844, progress: FRESH },
  { name: 'phone-sideways', w: 844, h: 390, progress: FRESH },
  { name: 'tablet', w: 820, h: 1180, progress: PROG }
];

for (const v of views) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const client = await ctx.newCDPSession(page);
  await boot(page, v.progress);
  const run = await playRun(page, client, v.name);
  const bees = await playBees(page, client, v.name);
  report.checks['ok-' + v.name] = !!(
    run.ver === STAMP && run.label === 'Daisies' && run.share >= 0.65 && !run.toShop
    && run.goalTop >= run.hudClear
    && (!bees.sideways || (bees.frac != null && bees.frac >= 0.48))
  );
  await ctx.close();
}

report.ok = Object.keys(report.checks).filter((k) => k.startsWith('ok-')).every((k) => report.checks[k]);
fs.writeFileSync(path.join(OUT, 'ted-187-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, stamp: STAMP, checks: report.checks, shots: report.shots }, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
