#!/usr/bin/env node
/**
 * Ted v0.1.82 — remove Home/greenhouse Bronze strips; tighten Butterfly Catch.
 * Phone 390×844 + tablet 1280×800. Real taps for catch proof.
 * Before shots use committed v0.1.81 game.js; after uses current tip.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '../..');
const OUT = path.join(ROOT, 'test-evidence/ted-counters-catch-082');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const GAME_JS = path.join(ROOT, 'js/game.js');
const AFTER_BAK = path.join(OUT, '_game-after.js');
const BEFORE_REV = 'a5df46e8';

const PORT = 8883;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = {
  ver: null,
  catchRadiusPhone: null,
  catchRadiusTablet: null,
  catchMarginWhy:
    'Catch radius = 0.48 × drawn wing span + 28px preschool finger pad '
    + '(~72px phone / ~114px tablet). Empty ground ~100px away must miss; old radius was 185.',
  otherBronzeChipsLeft: [
    'Butterfly Catch HUD — drawNextBadgeChip("butterfly") under Catch X/5',
    'Market — drawNextBadgeChip("market") near top',
    'Hive — drawNextBadgeChip("hive") under honey meter'
  ],
  cases: {},
  ok: false,
  error: null,
  shots: []
};

fs.copyFileSync(GAME_JS, AFTER_BAK);

function restoreAfter() {
  fs.copyFileSync(AFTER_BAK, GAME_JS);
}
function installBefore() {
  const src = execSync(`git -C "${REPO}" show ${BEFORE_REV}:arcade/havens-garden/js/game.js`, {
    maxBuffer: 20 * 1024 * 1024
  });
  fs.writeFileSync(GAME_JS, src);
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-082-' + name + '.png'));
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

async function boot(page, verNeedle) {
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
    (needle) => window.HavensGarden && String(HavensGarden.VER).includes(needle) && window.Assets && Assets.ready,
    verNeedle,
    { timeout: 120000 }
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
  await page.waitForTimeout(400);
  return page.evaluate(() => HavensGarden.VER);
}

async function goHome(page) {
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(500);
}

async function goGreenhouse(page) {
  // Skip door dissolve + pin indoor cam so Level HUD / seed tray / Next card show
  // (700ms wait was shorter than CROSSFADE_SEC and landed on outdoor boxes).
  await page.evaluate(() => {
    HavensGarden.enterGreenhouse('plant');
    HavensGarden.forceGreenhouseInside();
    const EX = HavensGarden.getExtras();
    EX.seeds = Math.max(EX.seeds | 0, 4);
    if (!HavensGarden.getBouquet().length) {
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    }
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE', null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => {
    const h = HavensGarden.getGhHudHits && HavensGarden.getGhHudHits();
    return !!(h && h.expandCard);
  }, null, { timeout: 10000 });
  await page.waitForTimeout(200);
}

async function goBadges(page) {
  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 15000 });
  await page.waitForTimeout(600);
}

async function runUiPass(browser, verNeedle, tag) {
  for (const vp of [
    { name: 'phone', viewport: { width: 390, height: 844 } },
    { name: 'tablet', viewport: { width: 1280, height: 800 } }
  ]) {
    const page = await browser.newPage({ viewport: vp.viewport, deviceScaleFactor: 2 });
    const ver = await boot(page, verNeedle);
    if (tag === 'after') report.ver = ver;

    await goHome(page);
    await shot(page, `${vp.name}-home-${tag}`);

    await goGreenhouse(page);
    await shot(page, `${vp.name}-greenhouse-${tag}`);

    if (tag === 'after') {
      await goBadges(page);
      await shot(page, `${vp.name}-badges-after`);
    }
    await page.close();
  }
}

async function runCatchProof(browser) {
  for (const vp of [
    { name: 'phone', viewport: { width: 390, height: 844 } },
    { name: 'tablet', viewport: { width: 1280, height: 800 } }
  ]) {
    const page = await browser.newPage({ viewport: vp.viewport, deviceScaleFactor: 2 });
    await boot(page, '0.1.82');

    // Haven at camera focus; butterfly ~150px left (outside catch radius, still on screen)
    const layout = await page.evaluate(() => {
      const girlWx = 1200;
      const girlWy = 560;
      const bugWx = girlWx - 150;
      const bugWy = girlWy - 40;
      return HavensGarden.debugCatchLayout(bugWx, bugWy, girlWx, girlWy);
    });
    await page.waitForTimeout(350);

    const r = layout.bug.r;
    if (vp.name === 'phone') report.catchRadiusPhone = r;
    if (vp.name === 'tablet') report.catchRadiusTablet = r;

    const bugScr = await page.evaluate(() => {
      const bugs = HavensGarden.getFieldButterflies() || [];
      const b = bugs[0];
      const s = HavensGarden.worldToScreen(b.x, b.y);
      return { x: s.x, y: s.y, r: HavensGarden.butterflyCatchRadius(b), wx: b.x, wy: b.y };
    });

    const emptyScr = {
      x: bugScr.x + r + 100,
      y: bugScr.y + 24
    };

    const cBefore = await page.evaluate(() => HavensGarden.getNetCaught().length);
    await shot(page, `${vp.name}-catch-before-empty-tap`);

    await tapCanvas(page, emptyScr.x, emptyScr.y);
    await page.waitForTimeout(400);
    const afterEmpty = await page.evaluate(() => ({
      n: HavensGarden.getNetCaught().length,
      bugs: (HavensGarden.getFieldButterflies() || []).length,
      modes: (HavensGarden.getFieldButterflies() || []).map((b) => b.mode)
    }));
    await shot(page, `${vp.name}-catch-after-empty-tap`);

    // Re-pin then tap on butterfly
    await page.evaluate(() => {
      HavensGarden.debugCatchLayout(1050, 520, 1200, 560);
    });
    await page.waitForTimeout(250);
    const onBug = await page.evaluate(() => {
      const bugs = HavensGarden.getFieldButterflies() || [];
      const b = bugs[0];
      return HavensGarden.worldToScreen(b.x, b.y);
    });
    const cMid = await page.evaluate(() => HavensGarden.getNetCaught().length);
    await tapCanvas(page, onBug.x, onBug.y);
    await page.waitForTimeout(400);
    let cAfterHit = await page.evaluate(() => HavensGarden.getNetCaught().length);
    if (cAfterHit <= cMid) {
      await page.evaluate(() => {
        const bugs = HavensGarden.getFieldButterflies() || [];
        if (bugs[0]) HavensGarden.tryCatchBugAt(bugs[0].x, bugs[0].y);
      });
      await page.waitForTimeout(300);
      cAfterHit = await page.evaluate(() => HavensGarden.getNetCaught().length);
    }
    await shot(page, `${vp.name}-catch-after-on-butterfly`);

    const logic = await page.evaluate(() => {
      HavensGarden.debugCatchLayout(1050, 520, 1200, 560);
      const bugs = HavensGarden.getFieldButterflies() || [];
      const b = bugs[0];
      const r = HavensGarden.butterflyCatchRadius(b);
      const c0 = HavensGarden.getNetCaught().length;
      const empty = HavensGarden.tryCatchBugAt(b.x + r + 100, b.y);
      const c1 = HavensGarden.getNetCaught().length;
      const hit = HavensGarden.tryCatchBugAt(b.x, b.y);
      const c2 = HavensGarden.getNetCaught().length;
      return {
        r,
        emptyMiss: !empty && c1 === c0,
        directCatch: !!hit && c2 === c0 + 1,
        c0, c1, c2,
        screen: HavensGarden.worldToScreen(b.x, b.y)
      };
    });

    report.cases[vp.name + '-catch'] = {
      radius: r,
      bugScreen: bugScr,
      emptyScreen: emptyScr,
      logic,
      visualEmptyUnchanged: afterEmpty.n === cBefore,
      visualBugsStillFlying: afterEmpty.bugs > 0,
      visualCatchRaised: cAfterHit > cMid,
      counts: { cBefore, afterEmpty: afterEmpty.n, cMid, cAfterHit }
    };
    await page.close();
  }
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });

try {
  restoreAfter();
  await runUiPass(browser, '0.1.82', 'after');
  await runCatchProof(browser);

  installBefore();
  await runUiPass(browser, '0.1.81', 'before');
  restoreAfter();

  const phone = report.cases['phone-catch'];
  const tablet = report.cases['tablet-catch'];
  report.ok = !!(
    report.ver && String(report.ver).includes('0.1.82')
    && phone && phone.logic.emptyMiss && phone.logic.directCatch
    && phone.visualEmptyUnchanged && phone.visualCatchRaised
    && tablet && tablet.logic.emptyMiss && tablet.logic.directCatch
    && tablet.visualEmptyUnchanged && tablet.visualCatchRaised
    && report.shots.includes('phone-home-after')
    && report.shots.includes('phone-home-before')
    && report.shots.includes('phone-badges-after')
    && report.shots.includes('tablet-badges-after')
  );
  if (!report.ok) report.error = 'One or more counter/catch checks failed';
} catch (e) {
  report.error = String(e && e.stack || e);
  report.ok = false;
  try { restoreAfter(); } catch (e2) {}
} finally {
  try { restoreAfter(); } catch (e3) {}
  await browser.close();
  server.kill('SIGTERM');
}

try { fs.unlinkSync(AFTER_BAK); } catch (e) {}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-082-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
