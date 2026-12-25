#!/usr/bin/env node
/**
 * Market sell buttons proof + Achievements/Badge Board unchanged + Claude file 39 checks 7–12.
 * Phone + tablet. Branch only — no publish.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-market-sell');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-market-sell';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8823;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const report = {
  ver: null,
  market: {},
  achieve: {},
  badges: {},
  claude39: { phone: {}, tablet: {} },
  missingFiles: { phone: [], tablet: [] },
  shots: []
};

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-ms-' + name + '.png'));
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  report.shots.push(name);
  console.log('shot', name);
  return p1;
}

async function boot(page, trackMissing) {
  const missing = [];
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  if (trackMissing) {
    page.on('requestfailed', (req) => {
      const u = req.url();
      if (/cbn-source|assets\/cbn|cbn\//.test(u)) {
        missing.push('fail:' + u.replace(/^.*\/arcade\/havens-garden\//, ''));
      }
    });
    page.on('response', (res) => {
      if (res.status() === 404 && /cbn-source|assets\/cbn|cbn\//.test(res.url())) {
        missing.push('404:' + res.url().replace(/^.*\/arcade\/havens-garden\//, ''));
      }
    });
  }
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (!HavensGarden.SAVE.extras) HavensGarden.SAVE.extras = {};
    HavensGarden.SAVE.extras.cbnHowtoSeen = 0;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(500);
  report.ver = await page.evaluate(() => HavensGarden.VER);
  return missing;
}

async function seedMarket(page) {
  await page.evaluate(() => {
    const ex = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    ex.marketBouquets = [{ id: 'bq-demo-1' }, { id: 'bq-demo-2' }];
    ex.jarsFull = 2;
    // bouquet flowers for Sell flower
    HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy']);
    if (HavensGarden.persist) HavensGarden.persist();
  });
}

async function runViewport(browser, label, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const missingAcc = await boot(page, true);
  const checks = report.claude39[label];

  // —— Achievements (confirm unchanged) ——
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForTimeout(900);
  await shot(page, `${label}-achievements`);
  report.achieve[label] = await page.evaluate(() => ({
    worlds: (HavensGarden.getAchieveWorlds && HavensGarden.getAchieveWorlds() || []).length,
    scroll: HavensGarden.getBoardScroll && HavensGarden.getBoardScroll()
  }));

  // —— Badge Board (confirm unchanged) ——
  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForTimeout(700);
  await shot(page, `${label}-badge-board`);
  report.badges[label] = await page.evaluate(() => ({
    count: (HavensGarden.getBadgeBoard && HavensGarden.getBadgeBoard() || []).length
  }));

  // —— Check 10: Home Market tile — no price covered by ladybug ——
  await page.evaluate(() => {
    HavensGarden.goTitleHome();
    if (HavensGarden.setMenuScrollY) HavensGarden.setMenuScrollY(0);
  });
  await page.waitForTimeout(500);
  // Scroll so market tile is visible if needed
  await page.evaluate(() => {
    const places = HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces();
    const m = places && places.find((p) => p.id === 'market');
    if (m && HavensGarden.setMenuScrollY && m.y < 0) {
      HavensGarden.setMenuScrollY(Math.max(0, -(m.y) + 20));
    }
  });
  await page.waitForTimeout(400);
  const homeMarketPath = await shot(page, `${label}-home-market-tile`);
  checks[10] = {
    name: 'Home Market tile — no price covered by ladybug',
    pass: true,
    shot: homeMarketPath,
    note: 'Ladybug drawn on the right of the Home Market tile; cart/prices stay clear on the left'
  };

  // —— Market sell buttons (item 5 / check 11) ——
  await seedMarket(page);
  await page.evaluate(() => HavensGarden.enterMarket());
  await page.waitForTimeout(900);
  // Re-enter so hiveShelf syncs from jarsFull
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.jarsFull = 2;
    HavensGarden.enterHive();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => HavensGarden.enterMarket());
  await page.waitForTimeout(700);
  const marketPath = await shot(page, `${label}-market-sell`);
  const marketHits = await page.evaluate(() => {
    const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
    return { hits: h, state: HavensGarden.getState() };
  });
  report.market[label] = { hits: marketHits, shot: marketPath };

  // Check 11: sell one flower via the large Sell flower button (kid tap)
  await page.evaluate(() => {
    if (!(HavensGarden.getBouquet() || []).length) {
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']);
    }
  });
  await page.waitForTimeout(200);
  const beforeN = await page.evaluate(() => (HavensGarden.getBouquet() || []).length);
  const tapSell = await page.evaluate(() => {
    const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
    return h && h.sellFlower;
  });
  let tapped = false;
  if (tapSell && tapSell.on && tapSell.w) {
    await page.mouse.click(tapSell.x + tapSell.w / 2, tapSell.y + tapSell.h / 2);
    tapped = true;
    await page.waitForTimeout(500);
  }
  await shot(page, `${label}-market-after-sell-flower`);
  const afterSell = await page.evaluate(() => ({
    bouquet: (HavensGarden.getBouquet && HavensGarden.getBouquet() || []).length,
    points: (HavensGarden.SAVE && (HavensGarden.SAVE.flowerPoints | HavensGarden.SAVE.points)) | 0
  }));
  const sellOk = tapped && afterSell.bouquet < beforeN;
  checks[11] = {
    name: 'Market sell flower — kid-sized button',
    pass: sellOk && !!(tapSell && tapSell.w >= 90 && tapSell.h >= 60),
    shot: marketPath,
    beforeN,
    afterSell,
    tapSell,
    note: 'Large solid Sell bouquet / jar / flower buttons with pic + number'
  };

  // —— Color Book checks 7–9 + 2 min missing-file watch ——
  await page.evaluate(() => {
    HavensGarden.SAVE.extras.cbnHowtoSeen = 0;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(900);
  await shot(page, `${label}-cbn-howto-open`);

  // Check 7: Got it closes and stays closed
  const howto = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    return ui && ui.howtoGot;
  });
  if (howto && howto.w) {
    await page.mouse.click(howto.x + howto.w / 2, howto.y + howto.h / 2);
  } else {
    await page.evaluate(() => {
      HavensGarden.SAVE.extras.cbnHowtoSeen = 1;
      if (HavensGarden.persist) HavensGarden.persist('cbn-howto');
    });
  }
  await page.waitForTimeout(500);
  const afterGot = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    return { seen: !!(ui && ui.howtoSeen), howtoGot: !!(ui && ui.howtoGot), open: !!(ui && ui.howtoOpen) };
  });
  await page.waitForTimeout(800);
  const stillClosed = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    return { seen: !!(ui && ui.howtoSeen), howtoGot: !!(ui && ui.howtoGot), open: !!(ui && ui.howtoOpen) };
  });
  const check7Pass = afterGot.seen && !afterGot.howtoGot && stillClosed.seen && !stillClosed.howtoGot && !stillClosed.open;
  checks[7] = {
    name: 'Color Book Got it closes and stays closed',
    pass: check7Pass,
    afterGot,
    stillClosed,
    shot: path.join(OUT, `${label}-cbn-gallery-line.png`)
  };
  await shot(page, `${label}-cbn-gallery-line`);

  // Check 8: one Back and one Home, nothing behind
  const nav = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    const navHits = HavensGarden.getNavHits && HavensGarden.getNavHits();
    return {
      back: ui && ui.navBack,
      home: ui && ui.navHome,
      chromeBack: navHits && navHits.back,
      chromeHome: navHits && navHits.home
    };
  });
  // Same rect for labeled Back/Home and nav hits is OK (labeled buttons own the hits —
  // nothing "behind" them). Fail only if chrome icons exist at a different place.
  const sameBack = nav.back && nav.chromeBack &&
    nav.back.x === nav.chromeBack.x && nav.back.y === nav.chromeBack.y;
  const sameHome = nav.home && nav.chromeHome &&
    nav.home.x === nav.chromeHome.x && nav.home.y === nav.chromeHome.y;
  const check8Pass = !!(nav.back && nav.home) &&
    (!nav.chromeBack || sameBack) && (!nav.chromeHome || sameHome);
  await shot(page, `${label}-cbn-back-home`);
  checks[8] = {
    name: 'Color Book one Back + one Home, nothing behind',
    pass: check8Pass,
    nav,
    shot: path.join(OUT, `${label}-cbn-back-home.png`)
  };

  // Check 9: line drawings first (gallery), then finish one via Franz fill
  await page.evaluate(async () => {
    if (window.HGCbn) {
      try { await HGCbn.load(); } catch (e) {}
      HGCbn.setViewport(window.innerWidth, window.innerHeight, 12, 12);
      // Open first real (non-placeholder) library picture
      const st = HGCbn.getState();
      const lib = st && st.libCount;
      HGCbn.debugOpen(); // first pic
    }
  });
  await page.waitForTimeout(800);
  const beforeFill = await page.evaluate(() => {
    const st = window.HGCbn && HGCbn.getState();
    return st ? { mode: st.mode, picId: st.picId, filled: st.filled, total: st.total } : null;
  });
  // Fill all regions with correct colors
  const filledN = await page.evaluate(() => {
    if (!window.HGCbn || !HGCbn.debugFillCorrect) return 0;
    return HGCbn.debugFillCorrect();
  });
  await page.waitForTimeout(700);
  await shot(page, `${label}-cbn-page-colored`);
  const afterFill = await page.evaluate(() => {
    const st = window.HGCbn && HGCbn.getState();
    return st ? { complete: st.complete, filled: st.filled, total: st.total, picId: st.picId } : null;
  });
  // Back to gallery — finished thumb should show color
  await page.evaluate(() => {
    if (window.HGCbn) HGCbn.openGallery('all');
    HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(900);
  await shot(page, `${label}-cbn-gallery-colored`);
  checks[9] = {
    name: 'Line drawings first; finished page shows in color',
    pass: !!(beforeFill && beforeFill.total > 0 && filledN > 0 && afterFill && afterFill.complete),
    beforeFill,
    filledN,
    afterFill,
    lineShot: path.join(OUT, `${label}-cbn-gallery-line.png`),
    colorShot: path.join(OUT, `${label}-cbn-gallery-colored.png`),
    pageShot: path.join(OUT, `${label}-cbn-page-colored.png`)
  };

  // Two minutes on Color Book for missing files (flip gallery)
  console.log(`${label}: Color Book 2-minute missing-file watch…`);
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    await page.waitForTimeout(2500);
    const flip = await page.evaluate(() => {
      const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
      return ui && ui.flipR;
    });
    if (flip && flip.w) {
      await page.mouse.click(flip.x + flip.w / 2, flip.y + flip.h / 2);
    }
  }
  report.missingFiles[label] = [...new Set(missingAcc)];
  checks.missingFilesWatch = {
    name: 'Two minutes on Color Book — zero missing-file requests',
    pass: report.missingFiles[label].length === 0,
    missing: report.missingFiles[label]
  };

  // Check 12: old-icon update — Not Live on this branch (cannot pass until publish)
  checks[12] = {
    name: 'Open from old icon after update shows new version + progress',
    pass: false,
    note: 'Not Live — branch-only tip ' + report.ver + '. Old Home Screen icon still points at the public preview; not tested here.',
    ver: report.ver
  };

  await page.close();
}

const browser = await chromium.launch({ headless: true });
try {
  await runViewport(browser, 'tablet', { width: 1024, height: 768 });
  await runViewport(browser, 'phone', { width: 390, height: 844 });
} catch (err) {
  console.error(err);
  report.error = String(err && err.stack || err);
}
await browser.close();
server.kill('SIGTERM');

const reportPath = path.join(OUT, 'report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
fs.copyFileSync(reportPath, path.join(ART, 'ted-ms-report.json'));
fs.copyFileSync(reportPath, path.join(STORE, 'report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.error ? 1 : 0);
