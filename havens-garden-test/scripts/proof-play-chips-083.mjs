#!/usr/bin/env node
/**
 * Ted v0.1.83 — remove remaining play-screen Bronze next-badge chips.
 * Phone 390×844 + tablet 1280×800. Navigate by tapping Home tiles (real play).
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-play-chips-083');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8884;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = {
  ver: null,
  commit: null,
  removedChips: [
    'Butterfly Catch HUD — drawNextBadgeChip("butterfly") under Catch X/5',
    'Market — drawNextBadgeChip("market") near top',
    'Hive — drawNextBadgeChip("hive") under honey meter',
    'Flower Run Goal HUD — "Bronze Runner x / y" text under Goal bar',
    'Flower Run results — "Next: Bronze Flower Runner" + x/y counter'
  ],
  alsoChecked: [
    'Color / Color Book map — no drawNextBadgeChip / nextBadge HUD',
    'Bug Book — no drawNextBadgeChip / nextBadge HUD'
  ],
  leftInPlace: [
    'Badge Board — Bronze/Silver/Gold flower trophies + counters (intentional)',
    'Catch X/5 butterflies progress HUD (gameplay, not achievement chip)',
    'Hive Honey · Jars meter + fill bar (gameplay)',
    'Greenhouse Level / Grow blooms lines (kept from v0.1.82)',
    'Home tile names only (v0.1.82)',
    'Butterfly catch radius (v0.1.82)'
  ],
  layoutNotes: 'Chip call sites removed; Catch bar / honey meter / Market sell chrome unchanged — no reserved empty chip chrome left.',
  not404: [],
  found404: [],
  shots: [],
  ok: false,
  error: null
};

try {
  report.commit = fs.readFileSync(path.join(ROOT, '../../.git/HEAD'), 'utf8').trim();
} catch (e) {}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-083-' + name + '.png'));
  report.shots.push(name);
}

async function tapCanvas(page, x, y) {
  await page.evaluate(({ x, y }) => {
    const cv = document.getElementById('c') || document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const sx = r.width / (cv.clientWidth || r.width);
    const sy = r.height / (cv.clientHeight || r.height);
    const clientX = r.left + x * sx;
    const clientY = r.top + y * sy;
    const opts = { clientX, clientY, bubbles: true, pointerId: 1, pointerType: 'touch', cancelable: true };
    cv.dispatchEvent(new PointerEvent('pointerdown', { ...opts, buttons: 1 }));
    cv.dispatchEvent(new PointerEvent('pointerup', { ...opts, buttons: 0 }));
  }, { x, y });
}

async function tapHomePlace(page, id) {
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(450);
  // Scroll so lower tiles (Hive, Bug Book) are fully visible if needed
  for (let i = 0; i < 6; i++) {
    const hit = await page.evaluate((want) => {
      const places = HavensGarden.getMenuPlaces() || [];
      const p = places.find((x) => x.id === want);
      return p || null;
    }, id);
    if (hit) {
      await tapCanvas(page, hit.x + hit.w / 2, hit.y + hit.h / 2);
      await page.waitForTimeout(700);
      return true;
    }
    await page.evaluate(() => {
      const cur = (HavensGarden.getMenuScroll && HavensGarden.getMenuScroll().y) || 0;
      if (HavensGarden.setMenuScrollY) HavensGarden.setMenuScrollY(cur + 80);
    });
    await page.waitForTimeout(200);
  }
  return false;
}

async function boot(page) {
  const not404 = [];
  const found404 = [];
  page.on('response', (res) => {
    const u = res.url();
    if (!u.includes('/arcade/havens-garden/')) return;
    if (res.status() === 404) found404.push(u);
    else if (res.status() >= 200 && res.status() < 400) not404.push(u.split('?')[0]);
  });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k);
    });
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.83') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 1;
    EX.ghStarterSeeded = 1;
    EX.seeds = 4;
    EX.flowerPoints = 12;
    HavensGarden.SAVE.ghSize = 0;
    HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(500);
  return { ver: await page.evaluate(() => HavensGarden.VER), found404, not404 };
}

async function goGreenhouseInside(page) {
  const tapped = await tapHomePlace(page, 'greenhouse');
  if (!tapped) {
    await page.evaluate(() => {
      HavensGarden.enterGreenhouse('plant');
      HavensGarden.forceGreenhouseInside();
    });
  } else {
    await page.evaluate(() => {
      if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
    });
  }
  await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE', null, { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.waitForFunction(() => {
    const h = HavensGarden.getGhHudHits && HavensGarden.getGhHudHits();
    return !!(h && h.expandCard);
  }, null, { timeout: 10000 }).catch(() => {});
}

async function runVp(browser, vp) {
  const page = await browser.newPage({ viewport: vp.viewport, deviceScaleFactor: 2 });
  const bootInfo = await boot(page);
  report.ver = bootInfo.ver;
  report.found404.push(...bootInfo.found404);

  // Home — names only, no Bronze strips (v0.1.82 hold)
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(500);
  await shot(page, `${vp.name}-home-after`);

  // Butterfly Catch via Home tile tap
  await tapHomePlace(page, 'butterflies');
  await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY', null, { timeout: 15000 });
  await page.waitForTimeout(600);
  await shot(page, `${vp.name}-butterfly-after`);

  // Market
  await tapHomePlace(page, 'market');
  await page.waitForFunction(() => HavensGarden.getState() === 'MARKET', null, { timeout: 15000 });
  await page.waitForTimeout(600);
  await shot(page, `${vp.name}-market-after`);

  // Hive
  await tapHomePlace(page, 'hive');
  await page.waitForFunction(() => HavensGarden.getState() === 'HIVE', null, { timeout: 15000 });
  await page.waitForTimeout(600);
  await shot(page, `${vp.name}-hive-after`);

  // Flower Run (chip removed from Goal HUD)
  await tapHomePlace(page, 'run');
  await page.waitForFunction(() => {
    const st = HavensGarden.getState();
    return st === 'RUNNER' || st === 'PLAY' || st === 'MEADOW';
  }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  await shot(page, `${vp.name}-flowerrun-after`);

  // Color map + Bug Book — confirm no Bronze chip
  await tapHomePlace(page, 'color');
  await page.waitForTimeout(700);
  await shot(page, `${vp.name}-color-after`);

  await tapHomePlace(page, 'bugbook');
  await page.waitForFunction(() => HavensGarden.getState() === 'BUGBOOK', null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await shot(page, `${vp.name}-bugbook-after`);

  if (vp.name === 'phone') {
    await goGreenhouseInside(page);
    await shot(page, 'phone-greenhouse-after');

    await page.evaluate(() => HavensGarden.enterBadgeBoard());
    await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 15000 });
    await page.waitForTimeout(500);
    await shot(page, 'phone-badges-after');
  }

  // Source sanity: no live drawNextBadgeChip call sites
  const chipCalls = await page.evaluate(async () => {
    const res = await fetch('js/game.js?t=' + Date.now());
    const txt = await res.text();
    const calls = [];
    const re = /drawNextBadgeChip\s*\(\s*['"](\w+)['"]/g;
    let m;
    while ((m = re.exec(txt))) calls.push(m[1]);
    return calls;
  });
  report.chipCallSites = chipCalls;

  const runnerChip = await page.evaluate(async () => {
    const res = await fetch('js/runner.js?t=' + Date.now());
    const txt = await res.text();
    // Strip line comments so our own "no Bronze Runner" notes don't false-positive
    const code = txt.replace(/\/\/.*$/gm, '');
    return {
      hasBronzeRunnerHud: /nb\.tierLabel \+ ' Runner '/.test(code) || /'Bronze Runner'/.test(code),
      hasNextBadgeCall: /HGBadges\.nextBadge\('runner'/.test(code)
    };
  });
  report.runnerChipLeft = runnerChip;

  // Listener mutated bootInfo.found404 throughout this page session
  report.found404.push(...bootInfo.found404);
  await page.close();
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  for (const vp of [
    { name: 'phone', viewport: { width: 390, height: 844 } },
    { name: 'tablet', viewport: { width: 1280, height: 800 } }
  ]) {
    await runVp(browser, vp);
  }

  // Unique 404s
  report.found404 = [...new Set(report.found404)];
  report.ok = !!(
    report.ver && String(report.ver).includes('0.1.83')
    && report.shots.includes('phone-butterfly-after')
    && report.shots.includes('phone-market-after')
    && report.shots.includes('phone-hive-after')
    && report.shots.includes('phone-flowerrun-after')
    && report.shots.includes('phone-home-after')
    && report.shots.includes('phone-greenhouse-after')
    && report.shots.includes('phone-badges-after')
    && report.shots.includes('tablet-butterfly-after')
    && report.shots.includes('tablet-market-after')
    && report.shots.includes('tablet-hive-after')
    && (!report.chipCallSites || report.chipCallSites.length === 0)
    && (!report.runnerChipLeft || (!report.runnerChipLeft.hasBronzeRunnerHud && !report.runnerChipLeft.hasNextBadgeCall))
    && report.found404.length === 0
  );
  if (!report.ok) {
    report.error = [
      !report.ver ? 'missing ver' : null,
      report.chipCallSites && report.chipCallSites.length ? 'drawNextBadgeChip still called: ' + report.chipCallSites.join(',') : null,
      report.runnerChipLeft && (report.runnerChipLeft.hasBronzeRunnerHud || report.runnerChipLeft.hasNextBadgeCall)
        ? 'runner nextBadge HUD still present' : null,
      report.found404.length ? '404s: ' + report.found404.slice(0, 5).join(' | ') : null,
      'missing shots or checks'
    ].filter(Boolean).join('; ');
  }
} catch (e) {
  report.error = String(e && e.stack || e);
  report.ok = false;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-083-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
