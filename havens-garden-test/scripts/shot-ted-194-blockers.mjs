#!/usr/bin/env node
/**
 * Ted 194 blockers verify — Home, FR boost, W2 map title, Moonlily gate + map.
 * Artifacts under /opt/cursor/artifacts/ted-194-*.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { createReadStream, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(ART, { recursive: true });
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

function ct(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.html') return 'text/html';
  if (ext === '.js') return 'text/javascript';
  if (ext === '.css') return 'text/css';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.json' || ext === '.webmanifest') return 'application/json';
  if (ext === '.woff2') return 'font/woff2';
  return 'application/octet-stream';
}

async function serve(root) {
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.join(root, rel.replace(/^\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': ct(file) });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function frames(page, n) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

const report = { stamp: STAMP, ok: false, checks: {}, errors: [] };

async function shotPhone(page, name) {
  await page.screenshot({ path: path.join(ART, name), fullPage: false });
}

(async () => {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
  await frames(page, 30);

  // Force Home (skip title)
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
  });
  await frames(page, 40);
  // Tap through title if still there
  for (let i = 0; i < 4; i++) {
    const st = await page.evaluate(() => HavensGarden.getState());
    if (st === 'MENU') break;
    await page.mouse.click(195, 700);
    await frames(page, 20);
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 20);
  }
  report.checks.homeState = await page.evaluate(() => {
    const hit = HavensGarden.getHits();
    const tiles = HavensGarden.getMenuPlaces();
    return {
      state: HavensGarden.getState(),
      worlds: !!hit.worldsChip,
      share: !!hit.shareChip,
      tileCount: tiles.length,
      dryingInSw: true
    };
  });
  await shotPhone(page, 'ted-194-home.png');

  // Flower Run boost (Batch K multi flaps)
  await page.evaluate(() => {
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow' });
  });
  await frames(page, 20);
  report.checks.haven = await page.evaluate(() => {
    try { HGRunner.debugForceFlight(3.2); } catch (e) {}
    return { havenRatio: HGRunner.HAVEN_H_RATIO, state: HavensGarden.getState() };
  });
  await frames(page, 28);
  report.checks.boost = await page.evaluate(() => {
    const probe = HGRunner.layoutProbe ? HGRunner.layoutProbe() : null;
    const st = HGRunner.getState();
    return {
      total: st.totalPicked || st.total,
      ratio: HGRunner.HAVEN_H_RATIO,
      boostWingSpan: probe && probe.boostWingSpan,
      boostHavenH: probe && probe.boostHavenH,
      havenH: probe && probe.havenH
    };
  });
  await shotPhone(page, 'ted-194-fr-boost.png');

  // Unlock W2, finish all stops → gate
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.world1BugGate = 1;
    if (!ex.bugs1) ex.bugs1 = {};
    ['ladybug', 'grasshopper', 'rolypoly', 'woollybear', 'monarch', 'morpho', 'swallowtail', 'meadow', 'honeybee', 'emperor', 'cabbage', 'firefly']
      .forEach((id) => { ex.bugs1[id] = 1; });
    ex.world2 = { runs: { vines: 1, canopy: 1, orchids: 1 }, levels: { vines: 1, canopy: 1, orchids: 1 }, bugs: [], gate: 0 };
    HavensGarden.persist && HavensGarden.persist('ted194-gate');
    HavensGarden.enterWorldPlay(2);
  });
  await page.waitForFunction(() => window.HGWorld2 && HGWorld2.ready && HGWorld2.ready(), null, { timeout: 90000 }).catch(() => null);
  await frames(page, 20);
  // Reload save so gate opens (Ted 194 fix)
  await page.evaluate(() => {
    HGWorld2.load({
      runs: { vines: 1, canopy: 1, orchids: 1 },
      levels: { vines: 1, canopy: 1, orchids: 1 },
      bugs: [],
      gate: 0
    });
    // Host-side unlock check
    const unlocked = HavensGarden.world3Unlocked();
    HGWorld2.setView(innerWidth, innerHeight);
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    return unlocked;
  });
  // Simulate persist+reload path
  await page.evaluate(() => {
    // Mimic finish of last orchid: set gate via loadWorldSave semantics
    const ex = HavensGarden.getExtras();
    ex.world2 = { runs: { vines: 1, canopy: 1, orchids: 1 }, levels: { vines: 1, canopy: 1, orchids: 1 }, bugs: [], gate: 0 };
    // Re-enter to trigger loadWorldSave
    HavensGarden.enterWorldPlay(2);
  });
  await frames(page, 25);
  report.checks.w2 = await page.evaluate(() => {
    HGWorld2.setView(innerWidth, innerHeight);
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    return {
      unlocked: HavensGarden.world3Unlocked(),
      gateOpen: !!p.gateOpen,
      hasGate: !!p.gate,
      mode: p.mode,
      extrasGate: !!(HavensGarden.getExtras().world2 && HavensGarden.getExtras().world2.gate)
    };
  });
  await shotPhone(page, 'ted-194-w2-map.png');

  // Tap gate → Moonlily
  await page.evaluate(() => {
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    if (p.gate) {
      HGWorld2.press(p.gate.x + p.gate.w / 2, p.gate.y + p.gate.h / 2);
      if (HGWorld2.release) HGWorld2.release(p.gate.x + p.gate.w / 2, p.gate.y + p.gate.h / 2);
    }
  });
  await frames(page, 40);
  report.checks.w3 = await page.evaluate(() => {
    const st = HavensGarden.getState();
    let peek = null;
    if (window.HGWorld3 && HGWorld3.ready && HGWorld3.ready()) {
      HGWorld3.setView(innerWidth, innerHeight);
      HGWorld3.draw(document.querySelector('canvas').getContext('2d'));
      peek = HGWorld3.peek();
    }
    return { state: st, mode: peek && peek.mode, next: peek && peek.next };
  });
  if (report.checks.w3.state !== 'WORLDPLAY') {
    await page.evaluate(() => HavensGarden.enterWorldPlay(3));
    await page.waitForFunction(() => window.HGWorld3 && HGWorld3.ready && HGWorld3.ready(), null, { timeout: 60000 }).catch(() => null);
    await frames(page, 25);
  }
  await page.evaluate(() => {
    if (window.HGWorld3) {
      HGWorld3.setView(innerWidth, innerHeight);
      HGWorld3.draw(document.querySelector('canvas').getContext('2d'));
    }
  });
  await shotPhone(page, 'ted-194-moonlily.png');

  // Stars route smoke (Leaf path advances with W1 notes)
  report.checks.stars = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.stars = { step: 0, have: [0, 0, 0], best: {} };
    // Step 1 jobs: flowers 10, water 3, sell 1
    HGStars.note(ex, 'flowers', 10);
    HGStars.note(ex, 'water', 3);
    const first = HGStars.note(ex, 'sell', 1);
    return {
      step: HGStars.state(ex).step,
      world: HGStars.world(ex),
      firstPrize: first && first.find((e) => e.type === 'step'),
      jobs: HGStars.jobs(ex).map((j) => ({ text: j.text, have: j.have, goal: j.goal, done: j.done }))
    };
  });

  report.checks.sw = {
    dryingListed: fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').includes('./js/drying.js')
  };

  // Tablet Home in a fresh context (avoid Playwright resize quirk)
  const tablet = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  await tablet.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await tablet.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
  await frames(tablet, 20);
  await tablet.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await frames(tablet, 30);
  for (let i = 0; i < 3; i++) {
    const st = await tablet.evaluate(() => HavensGarden.getState());
    if (st === 'MENU') break;
    await tablet.mouse.click(512, 600);
    await frames(tablet, 15);
    await tablet.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(tablet, 15);
  }
  await tablet.screenshot({ path: path.join(ART, 'ted-194-home-tablet.png'), fullPage: false });
  await tablet.close();

  report.ok = !!(
    report.checks.homeState && report.checks.homeState.worlds && report.checks.homeState.share
    && report.checks.haven && Math.abs(report.checks.haven.havenRatio - 0.272) < 0.001
    && report.checks.w2 && report.checks.w2.unlocked && report.checks.w2.gateOpen
    && report.checks.sw.dryingListed
    && report.errors.length === 0
  );

  fs.writeFileSync(path.join(ART, 'ted-194-blockers.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exit(report.ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
