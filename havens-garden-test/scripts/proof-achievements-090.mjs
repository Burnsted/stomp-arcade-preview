#!/usr/bin/env node
/**
 * Ted v0.1.90 — Goldilocks upright kit wings matching approved left panel.
 * Between v0.1.88 (too big) and v0.1.89 (too small). Keeps kit art + A/C.
 * Phone 390×844 + tablet 1280×800. 30s wings persistence. Zero 404s.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-achievements-090');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8889;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

let tipSha = '';
try { tipSha = execSync('git rev-parse HEAD', { cwd: path.resolve(ROOT, '../..') }).toString().trim(); } catch (e) {}

const SPEED_BEFORE = {
  SCROLL0: 68,
  SCROLL_MAX: 94,
  SCROLL_RAMP: 0.26,
  GIRL_SPEED: 230,
  MAX_SPEED: 230,
  DT_CAP: 1 / 20,
  RUN_FRAME_DT: 0.095
};

const report = {
  ver: null,
  commit: tipSha,
  branch: 'cursor/havens-garden-market-fix-d9eb',
  changed: {
    B: 'Goldilocks kit upright wings: tops mid-hair / just below pigtails (below crown; above shoulders), span well past arms/basket, large lower wings to shoes with full monarch pattern',
    keep: 'Kit wing art, wings behind Haven, Butterfly wings! label, A celebration, Worlds C, Badge Board, speed, bee, ladybug, saves'
  },
  speedConstants: null,
  speedBefore: SPEED_BEFORE,
  speedUnchanged: null,
  kitWingsLoaded: null,
  celebNoReload: null,
  wingsPersistReload: null,
  play30sOk: null,
  wingsAt30s: null,
  flight30sNote: null,
  tabletResults: null,
  found404: [],
  mismatches: [],
  shots: [],
  ok: false,
  error: null
};

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-090-' + name + '.png'));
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
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.90') && window.Assets && Assets.ready,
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

async function finishFullBasket(page) {
  return page.evaluate(() => {
    if (!window.HGRunner) return { ok: false, reason: 'no HGRunner' };
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HGRunner.debugSetCollected({ daisy: 8, tulip: 6, sunflower: 4, bluebell: 2 });
    const before = HGRunner.getState();
    const res = HGRunner.finish({ won: 1 });
    if (HGRunner.update) HGRunner.update(0.05);
    return {
      ok: !!(res && res.won && (res.total | 0) >= 20),
      total: res && res.total,
      won: res && res.won,
      byColor: res && res.byColor,
      beforeTotal: before && before.totalPicked
    };
  });
}

async function waitKitWings(page) {
  await page.waitForFunction(() => {
    try { if (Assets.ensureScene) Assets.ensureScene('runner'); } catch (e) {}
    try {
      if (Assets.loadKeys) Assets.loadKeys(['kitBflyOrangeLeft', 'kitBflyOrangeRight']);
    } catch (e2) {}
    const L = Assets.get && Assets.get('kitBflyOrangeLeft');
    const R = Assets.get && Assets.get('kitBflyOrangeRight');
    return !!(L && L.width && R && R.width);
  }, null, { timeout: 25000 });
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
      SCROLL0: window.HGRunner && HGRunner.SCROLL0,
      SCROLL_MAX: window.HGRunner && HGRunner.SCROLL_MAX,
      SCROLL_RAMP: window.HGRunner && HGRunner.SCROLL_RAMP,
      okGirl: HavensGarden.GIRL_SPEED === 230,
      okMax: maxSpd === 230,
      okDt: HavensGarden.DT_CAP === 1 / 20,
      okRunFrame: window.HGRunner && Math.abs(HGRunner.RUN_FRAME_DT - 0.095) < 0.0001,
      okScroll0: window.HGRunner && HGRunner.SCROLL0 === 68,
      okScrollMax: window.HGRunner && HGRunner.SCROLL_MAX === 94,
      okScrollRamp: window.HGRunner && Math.abs(HGRunner.SCROLL_RAMP - 0.26) < 0.0001
    };
  });
  report.speedUnchanged = !!(
    report.speedConstants
    && report.speedConstants.okGirl
    && report.speedConstants.okMax
    && report.speedConstants.okDt
    && report.speedConstants.okRunFrame
    && report.speedConstants.okScroll0
    && report.speedConstants.okScrollMax
    && report.speedConstants.okScrollRamp
  );

  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.startRunner(false, { skipIntro: 1 });
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const wingsBefore = await page.evaluate(() => HavensGarden.hasRunnerTrophyWings());
  await shot(page, 'phone-flowerrun-no-wings');
  if (wingsBefore) report.mismatches.push('wings present before trophy');

  const phoneRes = await finishFullBasket(page);
  await page.waitForTimeout(350);
  await shot(page, 'phone-flowerrun-results');
  if (!phoneRes.ok) report.mismatches.push('phone results not full basket: ' + JSON.stringify(phoneRes));

  // Celebration A (must stay open butterflies from v0.1.87)
  await page.evaluate(() => {
    HavensGarden.goTitleHome();
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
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
  await page.waitForFunction(() => {
    try { if (Assets.ensureScene) Assets.ensureScene('butterflies'); } catch (e) {}
    const kit = Assets.kitButterfly && (Assets.kitButterfly(0) || Assets.kitButterfly(3));
    const home = Assets.get('bugButterfly') || Assets.get('butterfly01');
    return !!(kit || home);
  }, null, { timeout: 20000 });
  await page.waitForTimeout(500);
  await shot(page, 'phone-celeb-card');
  if (!earn || !earn.ok) report.mismatches.push('debugEarnBadge failed');

  const yay = await page.evaluate(() => HavensGarden.getTrophyYayHit());
  if (yay) await tapCanvas(page, yay.x + yay.w / 2, yay.y + yay.h / 2);
  else await page.evaluate(() => HavensGarden.dismissTrophyCelebration());
  await page.waitForTimeout(400);
  const afterYay = await page.evaluate(() => HavensGarden.hasTrophyCelebration());
  await shot(page, 'phone-celeb-after-yay');
  if (afterYay) report.mismatches.push('celebration still up after Yay');

  await page.evaluate(() => {
    HavensGarden.debugEarnBadge('greenhouse', 'bronze');
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.enterBadgeBoard();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'BADGES', null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, 'phone-badges-glow');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.90') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.waitForTimeout(500);
  const reloadCeleb = await page.evaluate(() => {
    HavensGarden.goTitleHome();
    const before = HavensGarden.hasTrophyCelebration();
    const newly = HavensGarden.claimBadges({ bestRunFlowers: 20 });
    return { before, after: HavensGarden.hasTrophyCelebration(), newlyLen: (newly || []).length };
  });
  report.celebNoReload = reloadCeleb.newlyLen === 0 && !reloadCeleb.after;

  // Wings after trophy — kit sprites must load
  await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    HavensGarden.debugMarkBadgeEarned('runner', 'bronze');
    const EX = HavensGarden.getExtras();
    EX.seenRunnerWingsIntro = 0;
    HavensGarden.persist && HavensGarden.persist();
    HavensGarden.startRunner(false, { skipIntro: 1 });
    if (window.HGRunner && HGRunner.debugClearPowers) HGRunner.debugClearPowers();
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 10000 });
  await waitKitWings(page);
  await page.waitForTimeout(700);
  report.kitWingsLoaded = await page.evaluate(() => {
    const L = Assets.get('kitBflyOrangeLeft');
    const R = Assets.get('kitBflyOrangeRight');
    return !!(L && L.width && R && R.width);
  });
  const wingsAfter = await page.evaluate(() => HavensGarden.hasRunnerTrophyWings());
  await shot(page, 'phone-flowerrun-with-wings');
  if (!wingsAfter) report.mismatches.push('no wings after Flower Runner trophy');
  if (!report.kitWingsLoaded) report.mismatches.push('kit orange left/right wings not loaded');

  // 30s run with wings attached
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
  report.wingsAt30s = await page.evaluate(() => HavensGarden.hasRunnerTrophyWings());
  if (!report.wingsAt30s) report.mismatches.push('wings missing at 30s after trophy');
  const flightAt30 = await page.evaluate(() => {
    const st = window.HGRunner && HGRunner.getState && HGRunner.getState();
    const ft = (st && st.flightT) || 0;
    const inv = (st && st.invulnT) || 0;
    if (window.HGRunner && HGRunner.debugClearPowers) HGRunner.debugClearPowers();
    return { flightT: ft, invulnT: inv };
  });
  report.flight30sNote = (flightAt30.flightT > 0)
    ? 'cleared butterfly-flight power-up for clean wings shot'
    : (flightAt30.invulnT > 0)
      ? 'cleared post-hit invuln for clean wings shot'
      : 'no flight/invuln at 30s';
  await page.waitForTimeout(250);
  await shot(page, 'phone-flowerrun-30s');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.90') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  const wingsReload = await page.evaluate(() => {
    HavensGarden.startRunner(false, { skipIntro: 1 });
    return HavensGarden.hasRunnerTrophyWings();
  });
  report.wingsPersistReload = !!wingsReload;
  await waitKitWings(page);
  await page.waitForTimeout(500);
  await shot(page, 'phone-flowerrun-wings-after-reload');

  // Worlds C unchanged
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
  await page.waitForFunction(() => {
    try { if (Assets.ensureScene) Assets.ensureScene('butterflies'); } catch (e) {}
    return !!(Assets.kitButterfly && Assets.kitButterfly(3)) || !!(Assets.get('bugButterfly'));
  }, null, { timeout: 20000 });
  await page.waitForTimeout(500);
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
  await waitKitWings(page);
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
    HavensGarden.startRunner(false, { skipIntro: 1 });
  });
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER', null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const tabRes = await finishFullBasket(page);
  report.tabletResults = tabRes;
  if (!tabRes.ok) report.mismatches.push('tablet results not full basket: ' + JSON.stringify(tabRes));
  await page.waitForTimeout(400);
  await shot(page, 'tablet-flowerrun-results');

  await page.close();
}

// Approved refs: full concept + Ted's 3-way LEFT panel (exact target silhouette)
const approvedSrc = '/home/ubuntu/.cursor/projects/agent-repos-stomp-preview/assets/_Woz__Haven_s_Garden_more_real_butterfly_wings_for_jetpack_mode.png';
const approvedTri = '/home/ubuntu/.cursor/projects/agent-repos-stomp-preview/assets/cmp-approved-088-089.png';
if (fs.existsSync(approvedSrc)) {
  fs.copyFileSync(approvedSrc, path.join(ART, 'ted-090-approved-wings-ref.png'));
  fs.copyFileSync(approvedSrc, path.join(OUT, 'approved-wings-ref.png'));
}

function buildCmp() {
  const phoneWings = path.join(OUT, 'phone-flowerrun-with-wings.png');
  const cmpOut = path.join(OUT, 'cmp-approved-vs-090-phone.png');
  const cmpArt = path.join(ART, 'ted-090-cmp-approved-vs-090-phone.png');
  if (!(fs.existsSync(phoneWings) && (fs.existsSync(approvedTri) || fs.existsSync(approvedSrc)))) {
    throw new Error('missing approved or phone wings shot');
  }
  const py = path.join(OUT, '_make_cmp.py');
  fs.writeFileSync(py, `
from PIL import Image, ImageDraw
import numpy as np, os
tri = ${JSON.stringify(approvedTri)}
full = ${JSON.stringify(approvedSrc)}
phone_path = ${JSON.stringify(phoneWings)}
cmp_out = ${JSON.stringify(cmpOut)}
cmp_art = ${JSON.stringify(cmpArt)}
phone = Image.open(phone_path).convert('RGBA')
if os.path.exists(tri):
    t = Image.open(tri).convert('RGBA'); tw, th = t.size
    L = t.crop((0, 0, tw // 3, th))
else:
    a = Image.open(full).convert('RGBA'); w, h = a.size
    L = a.crop((int(w*0.28), int(h*0.48), int(w*0.72), int(h*0.90)))
Pc = phone.crop((180, 980, 610, 1650))

def landmarks(im):
    a = np.array(im); r,g,b,al = a[:,:,0],a[:,:,1],a[:,:,2],a[:,:,3]
    H,W = a.shape[:2]
    ties = ((r>150)&(g<90)&(b<100)&(al>200)&((r-g)>80)&((r-b)>70))
    t = ties.copy(); t[:max(1,int(H*0.02)),:] = False; t[int(H*0.45):,:] = False
    t[:,:int(W*0.15)] = False; t[:,int(W*0.85):] = False
    shoes = ((r>140)&(r<230)&(g<85)&(b<85)&(al>200)&((r-g)>80))
    s = shoes.copy(); s[:int(H*0.4),:] = False; s[:,:int(W*0.15)] = False; s[:,int(W*0.85):] = False
    ty = np.where(t)[0]; sy = np.where(s)[0]
    if not len(ty) or not len(sy): return None
    return int(ty.min()), int(sy.max())

def normalize(im, target_char_h=320, pad_top=90, pad_bot=150):
    lm = landmarks(im)
    if not lm:
        # fallback center crop
        w,h = im.size
        return im.crop((int(w*0.15), int(h*0.05), int(w*0.85), int(h*0.95)))
    top,bot = lm; ch = max(1, bot-top); scale = target_char_h/ch
    y0 = max(0, top-pad_top); y1 = min(im.size[1], bot+pad_bot)
    a = np.array(im); r,g,b,al = a[:,:,0],a[:,:,1],a[:,:,2],a[:,:,3]
    orange = ((r>200)&(g>70)&(g<150)&(b<60)&(al>180)&((r-g)>70))
    ys,xs = np.where(orange)
    cx = (int(xs.min())+int(xs.max()))//2 if len(xs) else im.size[0]//2
    half = 230; x0 = max(0, cx-half); x1 = min(im.size[0], cx+half)
    crop = im.crop((x0,y0,x1,y1))
    nw = int(crop.size[0]*scale); nh = int(crop.size[1]*scale)
    return crop.resize((nw, nh), Image.Resampling.LANCZOS)

Ln = normalize(L); Pn = normalize(Pc)
th = min(Ln.size[1], Pn.size[1])
def fit(im,h):
    return im.resize((int(im.size[0]*h/im.size[1]), h), Image.Resampling.LANCZOS)
Ln = fit(Ln, th); Pn = fit(Pn, th)
ww = min(Ln.size[0], Pn.size[0])
def center_w(im,w):
    x = (im.size[0]-w)//2
    return im.crop((x, 0, x+w, im.size[1]))
Ln = center_w(Ln, ww); Pn = center_w(Pn, ww)
gap = 16; hdr = 36
canvas = Image.new('RGBA', (ww*2+gap, th+hdr), (250, 246, 236, 255))
canvas.paste(Ln, (0, hdr)); canvas.paste(Pn, (ww+gap, hdr))
d = ImageDraw.Draw(canvas)
d.text((8, 8), 'Approved (Ted)', fill=(40, 30, 20, 255))
d.text((ww+gap+8, 8), 'v0.1.90', fill=(40, 30, 20, 255))
canvas.save(cmp_out); canvas.save(cmp_art)
print('cmp', canvas.size)
`);
  execSync(`python3 ${JSON.stringify(py)}`, { stdio: 'inherit' });
  try { fs.unlinkSync(py); } catch (e) {}
  if (!report.shots.includes('cmp-approved-vs-090-phone')) {
    report.shots.push('cmp-approved-vs-090-phone');
  }
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  await runPhone(browser);
  await runTablet(browser);
  report.found404 = [...new Set(report.found404)];
  try { buildCmp(); } catch (e) {
    report.mismatches.push('cmp side-by-side failed: ' + String(e && e.message || e));
  }
  report.ok = !!(
    report.ver && String(report.ver).includes('0.1.90')
    && report.speedUnchanged
    && report.kitWingsLoaded
    && report.celebNoReload
    && report.wingsPersistReload
    && report.play30sOk
    && report.wingsAt30s
    && report.tabletResults && report.tabletResults.ok
    && report.found404.length === 0
    && report.shots.includes('phone-celeb-card')
    && report.shots.includes('phone-flowerrun-with-wings')
    && report.shots.includes('phone-flowerrun-30s')
    && report.shots.includes('phone-worlds-see-trophies')
    && report.shots.includes('tablet-celeb-card')
    && report.shots.includes('tablet-flowerrun-with-wings')
    && report.shots.includes('tablet-worlds-see-trophies')
    && report.shots.includes('cmp-approved-vs-090-phone')
    && report.mismatches.length === 0
  );
  if (!report.ok) {
    report.error = [
      !report.speedUnchanged ? 'speed constants changed' : null,
      !report.kitWingsLoaded ? 'kit wings missing' : null,
      !report.celebNoReload ? 'celeb reappeared after reload' : null,
      !report.wingsPersistReload ? 'wings lost after reload' : null,
      !report.play30sOk ? '30s play failed' : null,
      !report.wingsAt30s ? 'no wings at 30s' : null,
      !(report.tabletResults && report.tabletResults.ok) ? 'tablet results bad' : null,
      report.found404.length ? '404s' : null,
      !report.shots.includes('cmp-approved-vs-090-phone') ? 'missing cmp' : null,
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
fs.writeFileSync(path.join(ART, 'ted-090-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
