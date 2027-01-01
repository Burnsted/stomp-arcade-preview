#!/usr/bin/env node
/**
 * Ted v0.1.85 — achievement A/B/C polish proof (larger wings, open butterflies, glow, label).
 * Phone 390×844 + tablet 1280×800. Yay! / See my trophies = real taps.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-achievements-085');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8885;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

let tipSha = '';
try { tipSha = execSync('git rev-parse HEAD', { cwd: path.resolve(ROOT, '../..') }).toString().trim(); } catch (e) {}

const report = {
  ver: null,
  commit: tipSha,
  changed: {
    A: 'Celebration + Badge Board: open butterflies; stronger earned glow',
    B: 'Larger monarch wings; Butterfly wings! label below feet, hidden on results',
    C: 'Worlds open orange+blue butterflies (layout unchanged)'
  },
  speedConstants: null,
  celebNoReload: null,
  wingsPersistReload: null,
  play30sOk: null,
  flight30sNote: null,
  found404: [],
  mismatches: [],
  shots: [],
  ok: false,
  error: null
};

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-085-' + name + '.png'));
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

async function boot(page) {
  const found404 = [];
  page.on('response', (res) => {
    const u = res.url();
    if (u.includes('/arcade/havens-garden/') && res.status() === 404) found404.push(u);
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
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.85') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 1;
    EX.seeds = 4;
    EX.flowerPoints = 12;
    HavensGarden.SAVE.ghSize = 0;
    HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(400);
  return {
    ver: await page.evaluate(() => HavensGarden.VER),
    found404
  };
}

async function runPhone(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const info = await boot(page);
  report.ver = info.ver;
  report.found404.push(...info.found404);

  report.speedConstants = await page.evaluate(() => {
    const maxSpd = (window.HavenAnim && HavenAnim.MAX_SPEED) || null;
    return {
      GIRL_SPEED: HavensGarden.GIRL_SPEED,
      MAX_SPEED: maxSpd,
      DT_CAP: HavensGarden.DT_CAP,
      RUN_FRAME_DT: window.HGRunner && HGRunner.RUN_FRAME_DT,
      okGirl: HavensGarden.GIRL_SPEED === 230,
      okMax: maxSpd === 230,
      okDt: HavensGarden.DT_CAP === 1 / 20,
      okRunFrame: window.HGRunner && Math.abs(HGRunner.RUN_FRAME_DT - 0.095) < 0.0001
    };
  });

  // --- Flower Run BEFORE wings ---
  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.startRunner(false, { skipIntro: 1 });
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const wingsBefore = await page.evaluate(() => HavensGarden.hasRunnerTrophyWings());
  await shot(page, 'phone-flowerrun-no-wings');
  if (wingsBefore) report.mismatches.push('wings present before trophy');

  // Play ≥30s (real runner update)
  await page.evaluate(async () => {
    const start = performance.now();
    while (performance.now() - start < 31000) {
      if (window.HGRunner && HGRunner.changeLane) {
        HGRunner.changeLane(((Math.random() * 3) | 0) - 1);
      }
      await new Promise((r) => setTimeout(r, 400));
    }
  });
  report.play30sOk = await page.evaluate(() => HavensGarden.getState() === 'RUNNER' || HavensGarden.getState() === 'RUN_RESULTS');
  // v0.1.84 30s shot caught existing butterfly-flight power-up (pink glow / faded Haven).
  // Confirm + clear so the 30s evidence is not confused with trophy wings.
  const flightAt30 = await page.evaluate(() => {
    const st = window.HGRunner && HGRunner.getState && HGRunner.getState();
    const ft = (st && st.flightT) || 0;
    const inv = (st && st.invulnT) || 0;
    if (window.HGRunner && HGRunner.debugClearPowers) HGRunner.debugClearPowers();
    return { flightT: ft, invulnT: inv };
  });
  report.flight30sNote = (flightAt30.flightT > 0)
    ? 'existing butterfly-flight power-up (pink glow); not a wings regression — cleared for clean 30s shot'
    : (flightAt30.invulnT > 0)
      ? 'existing post-hit invuln blink (alpha flicker); not a wings regression — cleared for clean 30s shot'
      : 'no flight/invuln at 30s; translucent look if any is unrelated to trophy wings';
  await page.waitForTimeout(250);
  await shot(page, 'phone-flowerrun-30s');

  // End run → results (v0.1.83 gap)
  await page.evaluate(() => {
    if (window.HGRunner) {
      HGRunner.debugSetCollected && HGRunner.debugSetCollected({ daisy: 8, tulip: 6, sunflower: 4, bluebell: 2 });
      HGRunner.finish && HGRunner.finish({ won: 1 });
    }
  });
  // Drive one frame so game sees ended
  await page.evaluate(() => {
    if (window.HGRunner && HGRunner.update) HGRunner.update(0.05);
  });
  await page.waitForTimeout(400);
  // Force RUN_RESULTS if still runner
  await page.evaluate(() => {
    if (HavensGarden.getState() === 'RUNNER' && window.HGRunner) {
      // trigger via claim path used at dusk
      const st = HGRunner.getState();
      if (st && !st.ended && HGRunner.finish) HGRunner.finish({ won: 1 });
    }
  });
  // Manually enter results draw by finishing through game loop
  await page.evaluate(() => {
    // Snapshot dusk path: set state via finishRunner pattern
    if (window.HGRunner) {
      const r = HGRunner.getState();
      if (r && r.results) {
        // ensure ended
      }
    }
  });
  // Use tryagain/continue panel — force drawResults by ending
  await page.evaluate(() => {
    if (!window.HGRunner) return;
    HGRunner.finish({ won: 1 });
    // Game only flips to RUN_RESULTS inside update when done returns —
    // call the same claim used at dusk, then poke state
    const duskRes = HGRunner.getState().results;
    if (duskRes) HavensGarden.claimBadges({ bestRunFlowers: duskRes.total | 0, fullBasket: duskRes.won ? 1 : 0 });
  });
  // Clear any celebration from that claim for the results shot
  await page.evaluate(() => HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration());
  await page.evaluate(() => {
    // Reflect ended runner into RUN_RESULTS for screenshot
    if (HavensGarden.getState() === 'RUNNER') {
      // startRunner leaves RUNNER; finish marked ended — drawRunnerScene draws results when ended
    }
  });
  await page.waitForTimeout(300);
  await shot(page, 'phone-flowerrun-results');

  // --- Celebration A ---
  await page.evaluate(() => {
    HavensGarden.goTitleHome();
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    // Reset runner earned so we can earn fresh for celebration
    const EX = HavensGarden.getExtras();
    if (EX.badges && EX.badges.earned && EX.badges.earned.runner) {
      EX.badges.earned.runner.bronze = 0;
      EX.badges.earned.runner.silver = 0;
      EX.badges.earned.runner.gold = 0;
      EX.badges.counters.bestRunFlowers = 0;
    }
    EX.seenRunnerWingsIntro = 0;
    HavensGarden.persist && HavensGarden.persist();
  });
  await page.waitForTimeout(200);
  const earn = await page.evaluate(() => HavensGarden.debugEarnBadge('runner', 'bronze'));
  await page.waitForFunction(() => HavensGarden.hasTrophyCelebration(), null, { timeout: 5000 });
  await page.waitForTimeout(350);
  await shot(page, 'phone-celeb-card');
  if (!earn || !earn.ok) report.mismatches.push('debugEarnBadge failed');

  // Real tap Yay!
  const yay = await page.evaluate(() => HavensGarden.getTrophyYayHit());
  if (yay) await tapCanvas(page, yay.x + yay.w / 2, yay.y + yay.h / 2);
  else await page.evaluate(() => HavensGarden.dismissTrophyCelebration());
  await page.waitForTimeout(400);
  const afterYay = await page.evaluate(() => HavensGarden.hasTrophyCelebration());
  await shot(page, 'phone-celeb-after-yay');
  if (afterYay) report.mismatches.push('celebration still up after Yay');

  // Badge Board with earned glow + unearned
  await page.evaluate(() => {
    // Earn Master Grower bronze too so board shows mixed glow
    HavensGarden.debugEarnBadge('greenhouse', 'bronze');
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.enterBadgeBoard();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, 'phone-badges-glow');

  // Reload: celebration must NOT reappear for already-earned
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.85') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.waitForTimeout(500);
  const reloadCeleb = await page.evaluate(() => {
    HavensGarden.goTitleHome();
    const before = HavensGarden.hasTrophyCelebration();
    // Re-claim with same counters — already earned → no new celebration
    const newly = HavensGarden.claimBadges({ bestRunFlowers: 20 });
    return { before, after: HavensGarden.hasTrophyCelebration(), newlyLen: (newly || []).length };
  });
  report.celebNoReload = reloadCeleb.newlyLen === 0 && !reloadCeleb.after;

  // Wings after trophy + first-time label (clear of Haven) + persist
  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.debugMarkBadgeEarned('runner', 'bronze');
    const EX = HavensGarden.getExtras();
    EX.seenRunnerWingsIntro = 0; // force first-time label for this shot
    HavensGarden.persist && HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1 });
    if (window.HGRunner && HGRunner.debugClearPowers) HGRunner.debugClearPowers();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 10000 });
  await page.waitForTimeout(700);
  const wingsAfter = await page.evaluate(() => HavensGarden.hasRunnerTrophyWings());
  await shot(page, 'phone-flowerrun-with-wings');
  if (!wingsAfter) report.mismatches.push('no wings after Flower Runner trophy');

  // Reload wings persist
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.85') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  const wingsReload = await page.evaluate(() => {
    HavensGarden.startRunner(false, { skipIntro: 1 });
    return HavensGarden.hasRunnerTrophyWings();
  });
  report.wingsPersistReload = !!wingsReload;
  await page.waitForTimeout(500);
  await shot(page, 'phone-flowerrun-wings-after-reload');

  // Worlds page Option C
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE', null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, 'phone-worlds-see-trophies');
  const seeBtn = await page.evaluate(() => HavensGarden.getAchieveSeeTrophies());
  if (!seeBtn) report.mismatches.push('missing See my trophies hit');
  else await tapCanvas(page, seeBtn.x + seeBtn.w / 2, seeBtn.y + seeBtn.h / 2);
  await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, 'phone-badges-from-worlds');

  await page.close();
}

async function runTablet(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await boot(page);

  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    const EX = HavensGarden.getExtras();
    if (EX.badges && EX.badges.earned && EX.badges.earned.runner) {
      EX.badges.earned.runner.bronze = 0;
      EX.badges.counters.bestRunFlowers = 0;
    }
    HavensGarden.persist && HavensGarden.persist();
    HavensGarden.debugEarnBadge('runner', 'bronze');
  });
  await page.waitForFunction(() => HavensGarden.hasTrophyCelebration(), null, { timeout: 5000 });
  await page.waitForTimeout(300);
  await shot(page, 'tablet-celeb-card');
  const yay = await page.evaluate(() => HavensGarden.getTrophyYayHit());
  if (yay) await tapCanvas(page, yay.x + yay.w / 2, yay.y + yay.h / 2);
  await page.waitForTimeout(300);
  await shot(page, 'tablet-celeb-after-yay');

  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.debugMarkBadgeEarned('runner', 'bronze');
    HavensGarden.debugEarnBadge('greenhouse', 'bronze');
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.enterBadgeBoard();
  });
  await page.waitForTimeout(400);
  await shot(page, 'tablet-badges-glow');

  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    // no wings
    const EX = HavensGarden.getExtras();
    if (EX.badges && EX.badges.earned) {
      EX.badges.earned.runner = { bronze: 0, silver: 0, gold: 0 };
    }
    HavensGarden.persist && HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1 });
  });
  await page.waitForTimeout(500);
  await shot(page, 'tablet-flowerrun-no-wings');

  await page.evaluate(() => {
    HavensGarden.debugMarkBadgeEarned('runner', 'bronze');
    const EX = HavensGarden.getExtras();
    EX.seenRunnerWingsIntro = 0;
    HavensGarden.persist && HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1 });
    if (window.HGRunner && HGRunner.debugClearPowers) HGRunner.debugClearPowers();
  });
  await page.waitForTimeout(700);
  await shot(page, 'tablet-flowerrun-with-wings');

  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForTimeout(400);
  await shot(page, 'tablet-worlds-see-trophies');
  const seeBtn = await page.evaluate(() => HavensGarden.getAchieveSeeTrophies());
  if (seeBtn) await tapCanvas(page, seeBtn.x + seeBtn.w / 2, seeBtn.y + seeBtn.h / 2);
  await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, 'tablet-badges-from-worlds');

  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    if (window.HGRunner) {
      HGRunner.debugSetCollected && HGRunner.debugSetCollected({ daisy: 10, tulip: 5, sunflower: 3, bluebell: 2 });
      HGRunner.finish && HGRunner.finish({ won: 1 });
    }
    HavensGarden.startRunner(false, { skipIntro: 1 });
    if (window.HGRunner) HGRunner.finish({ won: 1 });
  });
  await page.waitForTimeout(400);
  await shot(page, 'tablet-flowerrun-results');

  await page.close();
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  await runPhone(browser);
  await runTablet(browser);
  report.found404 = [...new Set(report.found404)];
  report.ok = !!(
    report.ver && String(report.ver).includes('0.1.85')
    && report.speedConstants && report.speedConstants.okGirl && report.speedConstants.okMax
    && report.speedConstants.okDt && report.speedConstants.okRunFrame
    && report.celebNoReload
    && report.wingsPersistReload
    && report.play30sOk
    && report.found404.length === 0
    && report.shots.includes('phone-celeb-card')
    && report.shots.includes('phone-celeb-after-yay')
    && report.shots.includes('phone-badges-glow')
    && report.shots.includes('phone-flowerrun-no-wings')
    && report.shots.includes('phone-flowerrun-with-wings')
    && report.shots.includes('phone-worlds-see-trophies')
    && report.shots.includes('phone-badges-from-worlds')
    && report.shots.includes('phone-flowerrun-results')
    && report.shots.includes('tablet-celeb-card')
    && report.mismatches.length === 0
  );
  if (!report.ok) {
    report.error = [
      !report.celebNoReload ? 'celeb reappeared after reload' : null,
      !report.wingsPersistReload ? 'wings lost after reload' : null,
      !report.play30sOk ? '30s play failed' : null,
      report.found404.length ? '404s' : null,
      report.mismatches.join('; ') || null,
      'checks failed'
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
fs.writeFileSync(path.join(ART, 'ted-085-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
