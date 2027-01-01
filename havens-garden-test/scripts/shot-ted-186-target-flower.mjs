#!/usr/bin/env node
/**
 * Ted 186 — touch play-test Flower Run L1/L2/L3 + Level 1 mid-run shot.
 * Checks: Daisies spelling, target flower common on path, hand/basket = target.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8966;
fs.mkdirSync(OUT, { recursive: true });

const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

const LEVELS = [
  { level: 1, kind: 'daisy', goal: 20, plural: 'Daisies', done: 0 },
  { level: 2, kind: 'tulip', goal: 30, plural: 'Tulips', done: 1 },
  { level: 3, kind: 'sunflower', goal: 40, plural: 'Sunflowers', done: 2 }
];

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
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await new Promise((r) => setTimeout(r, 40));
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  if (type === 'swipe') {
    const tx = x2 != null ? x2 : x + 120;
    const ty = y2 != null ? y2 : y;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{
          x: x + (tx - x) * (i / steps),
          y: y + (ty - y) * (i / steps),
          id, radiusX: 8, radiusY: 8, force: 0.6
        }]
      });
      await new Promise((r) => setTimeout(r, 16));
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

function flowerStats(st, kind) {
  const flowers = (st.entities || []).filter((e) => e.kind === 'flower' && !e.taken);
  const byType = {};
  flowers.forEach((e) => { byType[e.type] = (byType[e.type] | 0) + 1; });
  const targetN = byType[kind] | 0;
  const high = flowers.filter((e) => e.high);
  return {
    byType,
    total: flowers.length,
    targetShare: flowers.length ? targetN / flowers.length : 0,
    highCount: high.length,
    highAllTarget: high.every((e) => e.type === kind),
    handFlower: st.handFlower || null,
    goalKindLabel: st.goalKindLabel,
    totalPicked: st.totalPicked | 0,
    combo: st.combo | 0
  };
}

async function boot(page, progress) {
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: progress });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGRunner,
    STAMP, { timeout: 180000 }
  );
}

async function touchPlayLevel(page, client, spec) {
  const progress = JSON.parse(JSON.stringify(PROGRESS));
  progress.extras.levelsE = {
    v: 1,
    done: { run: spec.done },
    runs: {},
    seen: { run: 1 },
    at: null
  };
  // Re-boot with level unlock state so L2/L3 are playable via HGLevelsE
  await boot(page, progress);

  await page.evaluate(({ kind, goal, seed }) => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1,
      worldId: 'meadow', goal: goal, targetFlower: kind, seed: seed
    });
  }, { kind: spec.kind, goal: spec.goal, seed: 4200 + spec.level });

  const vp = page.viewportSize();
  const cx = (vp.width / 2) | 0;
  const cy = (vp.height * 0.62) | 0;

  // Real touch play: swipe lanes, hop, duck — ~8s of toddler play
  for (let i = 0; i < 18; i++) {
    const roll = i % 6;
    if (roll === 0 || roll === 3) await cdpTouch(client, cx, cy, 'swipe', cx - 110, cy);
    else if (roll === 1 || roll === 4) await cdpTouch(client, cx, cy, 'swipe', cx + 110, cy);
    else if (roll === 2) await cdpTouch(client, cx, cy, 'swipe', cx, cy - 120); // jump
    else await cdpTouch(client, cx, cy, 'swipe', cx, cy + 100); // duck
    await page.waitForTimeout(280);
  }

  // Advance a bit more so mid-run has pickups + maybe a hand flower
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
  });
  for (let i = 0; i < 8; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));

  // If she hasn't picked yet, nudge a target pickup into her lane for hand check
  await page.evaluate((kind) => {
    const st = HGRunner.getState();
    if ((st.totalPicked | 0) > 0) return;
    const near = (st.entities || []).find((e) =>
      e.kind === 'flower' && !e.taken && e.type === kind && e.z > 0.05 && e.z < 1.4);
    if (near) {
      for (let i = 0; i < 50; i++) {
        const cur = HGRunner.getState();
        if (cur.lane < near.lane) HGRunner.changeLane(1);
        else if (cur.lane > near.lane) HGRunner.changeLane(-1);
        HGRunner.debugAdvance(0.04);
        if ((HGRunner.getState().totalPicked | 0) > 0) break;
      }
    }
  }, spec.kind);
  for (let i = 0; i < 6; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));

  const info = await page.evaluate((kind) => {
    const st = HGRunner.getState();
    const flowers = (st.entities || []).filter((e) => e.kind === 'flower' && !e.taken);
    const byType = {};
    flowers.forEach((e) => { byType[e.type] = (byType[e.type] | 0) + 1; });
    const targetN = byType[kind] | 0;
    const high = flowers.filter((e) => e.high);
    return {
      ver: HavensGarden.VER,
      targetFlower: st.targetFlower,
      goalKindLabel: st.goalKindLabel,
      handFlower: st.handFlower,
      totalPicked: st.totalPicked | 0,
      combo: st.combo | 0,
      byType,
      total: flowers.length,
      targetShare: flowers.length ? targetN / flowers.length : 0,
      highCount: high.length,
      highAllTarget: high.every((e) => e.type === kind)
    };
  }, spec.kind);

  return info;
}

const server = await serve(ROOT, PORT);
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, levels: [], shot: null };

{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await ctx.newPage();
  const client = await ctx.newCDPSession(page);

  for (const spec of LEVELS) {
    const info = await touchPlayLevel(page, client, spec);
    const checks = {
      stamp: info.ver === STAMP,
      plural: info.goalKindLabel === spec.plural,
      target: info.targetFlower === spec.kind,
      targetCommon: info.targetShare >= 0.75,
      highTarget: info.highAllTarget !== false,
      handIsTarget: !info.handFlower || info.handFlower === spec.kind
    };
    const ok = Object.values(checks).every(Boolean);
    report.levels.push({ level: spec.level, kind: spec.kind, ok, checks, info });

    if (spec.level === 1) {
      const shot = path.join(OUT, 'ted-186-l1-mid-run-phone.png');
      await page.screenshot({ path: shot });
      report.shot = { path: shot, info };
    }
  }

  await ctx.close();
}

report.ok = report.levels.every((l) => l.ok);
fs.writeFileSync(path.join(OUT, 'ted-186-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok,
  stamp: STAMP,
  shot: report.shot && report.shot.path,
  levels: report.levels.map((l) => ({
    level: l.level, kind: l.kind, ok: l.ok, checks: l.checks,
    targetShare: l.info.targetShare, goalKindLabel: l.info.goalKindLabel,
    handFlower: l.info.handFlower, byType: l.info.byType
  }))
}, null, 2));

await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
