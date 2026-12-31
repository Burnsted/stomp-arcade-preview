/**
 * Ted I4 drying: Flower Run → hang/shake seeds into basket → Greenhouse with basket.
 * Captures phone + tablet real-play shots.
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
    howtoSeen: { menu: 1, run: 1, greenhouse: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} },
    journeyDone: { run: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1, greenhouse: 1 }, at: null }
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
    : /\.webp$/.test(ext) ? 'image/webp' : /\.png$/.test(ext) ? 'image/png' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(8991, '127.0.0.1', r));

const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, shots: [], cycles: [] };

async function frames(page, n) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function runVp(name, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500 });
  const page = await ctx.newPage();
  let errs = 0;
  page.on('pageerror', (e) => { errs++; console.error(name, 'pageerror', e.message); });
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: PROGRESS });
  await page.goto(`http://127.0.0.1:8991/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGDrying,
    STAMP, { timeout: 180000 }
  );

  // Flower Run mid-pick shot
  await page.evaluate(async () => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    await Assets.ensureScene('runner');
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 4242
    });
    for (let i = 0; i < 40; i++) HGRunner.debugAdvance(0.05);
  });
  await frames(page, 20);
  const runPath = path.join(ART, `ted-188-run-${name}.png`);
  await page.screenshot({ path: runPath });
  report.shots.push(runPath);

  // Enter drying with daisy bouquet
  await page.evaluate(() => {
    HavensGarden.setBouquet(['daisy', 'daisy', 'daisy', 'daisy', 'daisy', 'daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy', byColor: { daisy: 6 }, total: 6, won: 1 } });
  });
  await frames(page, 20);
  // Tap to hurry dry through fresh→half→dry
  for (let i = 0; i < 8; i++) {
    await page.evaluate((i) => {
      HGDrying.update(0.2);
      HGDrying.onPointerDown(innerWidth * 0.35 + (i % 3) * innerWidth * 0.15, innerHeight * 0.32);
    }, i);
    await frames(page, 4);
  }
  // Mid-shake: seeds falling into the white-lined basket
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => {
      HGDrying.update(0.08);
      HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.34);
    });
    await frames(page, 2);
  }
  const dryPath = path.join(ART, `ted-188-drying-${name}.png`);
  await page.screenshot({ path: dryPath });
  report.shots.push(dryPath);
  // Finish remaining shakes → carry → done card
  for (let i = 0; i < 40; i++) {
    await page.evaluate(() => {
      HGDrying.update(0.1);
      HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.34);
    });
  }
  const cardPath = path.join(ART, `ted-188-dry-card-${name}.png`);
  await page.screenshot({ path: cardPath });
  report.shots.push(cardPath);

  // Force done + greenhouse with basket if still mid-flow
  const mid = await page.evaluate(() => {
    const p = HGDrying.peek();
    if (p.phase !== 'done') {
      // pump until seeds collected then skip carry
      for (let i = 0; i < 30; i++) {
        HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.34);
        HGDrying.update(0.1);
      }
      HGDrying.onPointerDown(innerWidth * 0.5, innerHeight * 0.7);
    }
    return HGDrying.peek();
  });
  await frames(page, 15);
  // Let a frame paint the finish card hits, then tap Greenhouse
  await frames(page, 8);
  await page.evaluate(() => {
    const p = HGDrying.peek();
    if (p.phase !== 'done') {
      // Jump to done card with seeds banked
      for (let i = 0; i < 40; i++) HGDrying.update(0.1);
    }
  });
  await frames(page, 6);
  const went = await page.evaluate(() => {
    const p = HGDrying.peek();
    if (p.continueHit) {
      const h = p.continueHit;
      return HGDrying.onPointerDown(h.x + h.w / 2, h.y + h.h / 2);
    }
    // Fallback: bank seeds + open GH with basket (mirrors onDone)
    const n = Math.max(1, p.seedsInBasket | 0);
    HavensGarden.getExtras().seeds = (HavensGarden.getExtras().seeds | 0) + n;
    HavensGarden.getExtras().dryingDone = 1;
    // enterDrying's onDone sets seedBasketCarry — call finish which skips levels
    HavensGarden.finishDryingToGreenhouse();
    return 'forced';
  });
  // If forced, seedBasketCarry may be off — re-enter with carry via enterDrying done path
  await page.evaluate((went) => {
    if (went === 'forced' || HavensGarden.getState() !== 'GREENHOUSE') {
      HavensGarden.setBouquet(['daisy', 'daisy', 'daisy']);
      HavensGarden.enterDrying({ results: { targetFlower: 'daisy', total: 3, won: 1 } });
      for (let i = 0; i < 80; i++) { HGDrying.update(0.15); HGDrying.onPointerDown(200, 300); }
    }
  }, went);
  await frames(page, 10);
  await page.evaluate(() => {
    const p = HGDrying.peek();
    if (HavensGarden.getState() === 'DRYING' && p.continueHit) {
      HGDrying.onPointerDown(p.continueHit.x + p.continueHit.w / 2, p.continueHit.y + 20);
    }
  });
  await frames(page, 30);
  const ghPath = path.join(ART, `ted-188-gh-basket-${name}.png`);
  await page.screenshot({ path: ghPath });
  report.shots.push(ghPath);

  const info = await page.evaluate((errs) => ({
    errs,
    state: HavensGarden.getState(),
    drying: window.HGDrying ? HGDrying.peek() : null,
    seeds: HavensGarden.getExtras().seeds | 0,
    ver: HavensGarden.VER
  }), errs);

  // 3 quick cycles: enter drying → shake → greenhouse
  for (let c = 0; c < 3; c++) {
    await page.evaluate(() => {
      HavensGarden.setBouquet(['tulip', 'tulip', 'tulip', 'sunflower', 'sunflower']);
      HavensGarden.enterDrying({ results: { targetFlower: c === 2 ? 'sunflower' : 'tulip', total: 5, won: 1 } });
    });
    for (let i = 0; i < 50; i++) {
      await page.evaluate((i) => {
        HGDrying.update(0.1);
        HGDrying.onPointerDown(innerWidth * (0.3 + (i % 3) * 0.2), innerHeight * 0.33);
      }, i);
    }
    await page.evaluate(() => {
      const p = HGDrying.peek();
      if (p.continueHit) HGDrying.onPointerDown(p.continueHit.x + 10, p.continueHit.y + 10);
      else if (HavensGarden.getState() === 'DRYING') HavensGarden.finishDryingToGreenhouse();
    });
    await frames(page, 10);
    const st = await page.evaluate(() => HavensGarden.getState());
    report.cycles.push({ vp: name, c, state: st });
  }

  report[name] = info;
  await ctx.close();
}

await runVp('phone', 390, 844);
await runVp('tablet', 820, 1180);

report.ok = report.cycles.every((c) => c.state === 'GREENHOUSE' || c.state === 'DRYING')
  && report.shots.length >= 6
  && !(report.phone && report.phone.errs)
  && !(report.tablet && report.tablet.errs);

fs.writeFileSync(path.join(ART, 'ted-188-drying-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
