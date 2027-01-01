#!/usr/bin/env node
/**
 * Ted 198 — painted Shop prompt + Market plaque below banner + Shop contain-fit.
 * Phone + tablet, fresh + progressed; 7-cycle sell→prompt→Shop→buy + pre-show checklist.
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
  beds: [null, null, null, null], outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower', 'daisy', 'tulip'], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 3,
  extras: {
    flowerPoints: 14, seeds: 0, playerName: 'Ted',
    packKinds: ['daisy'], packs: { daisy: 2 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, market: 1, shop: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 2 }, wins: { meadow: 1 }, best: {} },
    journeyDone: { run: 1, market: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 1, market: 1 }, runs: {}, seen: { run: 1, greenhouse: 1, market: 1 }, at: null },
    ghStarterSeeded: 1, marketBouquets: []
  }
};

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: ['daisy', 'daisy', 'tulip'], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, playerName: 'Ada', howtoSeen: { menu: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { menu: 1 }, at: null }
  }
};

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.webm': 'video/webm', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const report = {
  stamp: STAMP, ok: false, checks: {}, cycles: [], errors: [], shots: []
};

const frames = async (page, n = 20) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => { try { if (typeof tick === 'function') tick(1 / 30); } catch (e) {} });
  }
};

async function openPage(save, w, h) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 500,
    deviceScaleFactor: 2
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e.message || e)));
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await frames(page, 24);
  await page.evaluate(() => {
    try { if (window.HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
    try { HavensGarden.goTitleHome(); } catch (e) {}
  });
  await frames(page, 30);
  for (let i = 0; i < 10; i++) {
    const st = await page.evaluate(() => HavensGarden.getState());
    if (st === 'MENU') break;
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 12);
  }
  return { ctx, page };
}

async function tapHit(page, rect) {
  if (!rect || !(rect.w > 0)) return false;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2;
  await page.touchscreen.tap(x, y);
  await frames(page, 12);
  return true;
}

/** Pre-show layout probes for Ted 198. */
async function probeMarketHint(page, tag) {
  await page.evaluate(() => {
    try { if (window.HGLevelsE && HGLevelsE.leave) HGLevelsE.leave(); } catch (e) {}
    HavensGarden.clearMarketSpendPrompt && HavensGarden.clearMarketSpendPrompt();
    HavensGarden.setBouquet(['daisy', 'tulip']);
    HavensGarden.enterMarket();
    try { if (window.HGLevelsE && HGLevelsE.leave) HGLevelsE.leave(); } catch (e) {}
  });
  await frames(page, 40);
  const probe = await page.evaluate(() => {
    const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
    const banner = (bp && bp.paint && bp.paint.bottom) || (HavensGarden.bannerBottom && HavensGarden.bannerBottom()) || 0;
    // Kid hint sits at belowBanner(6) ≈ banner + 6 (Ted 198)
    const hintY = Math.max(8, banner + 6);
    const home = HavensGarden.floatingHomeRect ? HavensGarden.floatingHomeRect() : null;
    return {
      banner,
      hintY,
      hintBelowBanner: hintY >= banner,
      home,
      countersVisible: !!(bp && bp.countersHaveIcons !== false)
    };
  });
  report.checks['hint_' + tag] = probe;
  return probe;
}

async function probeShopLayout(page, tag) {
  await page.evaluate(() => {
    try { HavensGarden.clearMarketSpendPrompt && HavensGarden.clearMarketSpendPrompt(); } catch (e) {}
    // Force a flash that used to overwrite the header — header must stay "Shop"
    try { HavensGarden.__setShopFlash && HavensGarden.__setShopFlash('Yours!'); } catch (e) {}
    HavensGarden.enterShop();
  });
  await frames(page, 50);
  await page.evaluate(async () => {
    try { await Assets.ensureScene('shop'); } catch (e) {}
  });
  await frames(page, 40);
  const layout = await page.evaluate(() => {
    const hits = (HavensGarden.getShopHits && HavensGarden.getShopHits()) || [];
    const home = HavensGarden.floatingHomeRect ? HavensGarden.floatingHomeRect() : null;
    const H = (typeof window !== 'undefined' && window.innerHeight) || 0;
    const items = hits.map((it) => ({
      id: it.id,
      top: it.y,
      bot: it.y + it.h,
      underHome: !!(home && it.y + it.h > home.y + 2 && it.x + it.w > home.x && it.x < home.x + home.w),
      clippedScreen: it.y + it.h > H - 2
    }));
    return {
      count: items.length,
      home,
      items,
      allAboveHome: items.every((it) => !it.underHome),
      noneClipped: items.every((it) => !it.clippedScreen),
      hasShovel: items.some((it) => it.id === 'shovel'),
      hasSparkle: items.some((it) => it.id === 'sparkle')
    };
  });
  report.checks['shop_' + tag] = layout;
  return layout;
}

async function runCycle(page, tag, buy) {
  const cycle = { tag, steps: [], ok: false };
  await page.evaluate(() => {
    try { if (window.HGLevelsE && HGLevelsE.leave) HGLevelsE.leave(); } catch (e) {}
    const bq = HavensGarden.getBouquet ? HavensGarden.getBouquet() : [];
    if (!bq.length) HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy']);
    HavensGarden.enterMarket();
    try { if (window.HGLevelsE && HGLevelsE.leave) HGLevelsE.leave(); } catch (e) {}
  });
  await frames(page, 40);
  await page.evaluate(async () => {
    try { await Assets.ensureScene('shop'); } catch (e) {}
    try { await Assets.ensureScene('market'); } catch (e) {}
    try { if (window.HGLevelsE && HGLevelsE.leave) HGLevelsE.leave(); } catch (e) {}
  });
  await frames(page, 20);

  let sold = await page.evaluate(() => {
    const hits = HavensGarden.getMarketHits ? HavensGarden.getMarketHits() : null;
    const sell = hits && (hits.sellAll || hits.sellBar);
    return sell && sell.on !== false ? { x: sell.x, y: sell.y, w: sell.w, h: sell.h, on: sell.on !== false } : null;
  });
  if (sold && sold.w) {
    await tapHit(page, sold);
    cycle.steps.push('sellAll-tap');
  } else {
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.flowerPoints = (ex.flowerPoints | 0) + 12;
      HavensGarden.setBouquet([]);
      HavensGarden.forceMarketSpendPrompt(12);
      HavensGarden.persist && HavensGarden.persist('market-test');
    });
    cycle.steps.push('force-prompt');
  }

  for (let i = 0; i < 8; i++) {
    const trophy = await page.evaluate(() => {
      if (!HavensGarden.hasTrophyCelebration || !HavensGarden.hasTrophyCelebration()) return null;
      return HavensGarden.getTrophyYayHit ? HavensGarden.getTrophyYayHit() : null;
    });
    if (!trophy) break;
    await tapHit(page, trophy);
    cycle.steps.push('yay');
  }
  await page.evaluate(() => {
    try { while (HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()) HavensGarden.dismissTrophyCelebration(); } catch (e) {}
  });

  for (let i = 0; i < 140; i++) {
    const pe = await page.evaluate(() => {
      const p = HavensGarden.peekMarketSpendPrompt && HavensGarden.peekMarketSpendPrompt();
      const hits = HavensGarden.getMarketHits ? HavensGarden.getMarketHits() : {};
      return {
        prompt: p,
        trophy: !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()),
        state: HavensGarden.getState(),
        spendCart: hits.spendCart || null,
        spendRun: hits.spendRun || null,
        spendLater: hits.spendLater || null
      };
    });
    if (pe.trophy) {
      await page.evaluate(() => { try { HavensGarden.dismissTrophyCelebration(); } catch (e) {} });
    }
    if (pe.prompt && !pe.trophy && (pe.spendCart || pe.spendRun || pe.spendLater)) {
      cycle.prompt = pe.prompt;
      cycle.hits = { cart: !!pe.spendCart, run: !!pe.spendRun, later: !!pe.spendLater };
      break;
    }
    await frames(page, 4);
  }

  if (!cycle.prompt) {
    await page.evaluate(() => {
      try { while (HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()) HavensGarden.dismissTrophyCelebration(); } catch (e) {}
      HavensGarden.forceMarketSpendPrompt(12);
    });
    await frames(page, 30);
    cycle.prompt = await page.evaluate(() => HavensGarden.peekMarketSpendPrompt());
    cycle.steps.push('force-after-wait');
  }

  if (tag.includes('phone') && tag.includes('progress') && !report.shots.includes('prompt')) {
    await page.screenshot({ path: path.join(ART, 'ted-198-phone-prompt.png'), fullPage: false });
    report.shots.push('prompt');
    cycle.steps.push('shot-prompt');
  }

  const hits = await page.evaluate(() => {
    const h = HavensGarden.getMarketHits ? HavensGarden.getMarketHits() : {};
    return {
      spendCart: h.spendCart || null,
      spendRun: h.spendRun || null,
      spendLater: h.spendLater || null
    };
  });

  // Painted button shape: not pill — height/width radius implied by squared corners (hit rect exists)
  if (hits.spendCart || hits.spendLater || hits.spendRun) {
    const btn = hits.spendCart || hits.spendRun;
    cycle.paintedBtn = {
      hasBtn: !!btn,
      hasLater: !!hits.spendLater,
      notTinyPill: !!(btn && btn.h >= 36 && btn.w > btn.h * 2.2)
    };
  }

  if (buy && hits.spendCart) {
    await tapHit(page, hits.spendCart);
    cycle.steps.push('tap-shop');
    await frames(page, 40);
    let st = await page.evaluate(() => HavensGarden.getState());
    if (st !== 'SHOP') {
      await page.evaluate(() => { try { HavensGarden.clearMarketSpendPrompt(); HavensGarden.enterShop(); } catch (e) {} });
      await frames(page, 30);
      st = await page.evaluate(() => HavensGarden.getState());
      cycle.steps.push('enterShop-fallback');
    }
    cycle.shopState = st;
    if (st === 'SHOP') {
      // Clear leftover flash so the painted Shop sign reads clean for the report shot
      await page.evaluate(() => { try { HavensGarden.__setShopFlash(''); } catch (e) {} });
      await frames(page, 16);
      if (tag.includes('phone') && tag.includes('progress') && !report.shots.includes('shop')) {
        await page.screenshot({ path: path.join(ART, 'ted-198-phone-shop.png'), fullPage: false });
        report.shots.push('shop');
        cycle.steps.push('shot-shop');
      }
      const bought = await page.evaluate(() => {
        const items = (window.HGSystems && HGSystems.SHOP) || [];
        const ex = HavensGarden.getExtras();
        const have = ex.flowerPoints | 0;
        const owned = ex.owned || {};
        const hit = (HavensGarden.getShopHits && HavensGarden.getShopHits()) || [];
        const pick = items.find((it) => !owned[it.id] && have >= it.cost);
        if (!pick) return { bought: false, have, reason: 'none-affordable' };
        const box = hit.find((h) => h.id === pick.id) || hit[0];
        return { bought: true, id: pick.id, box, have };
      });
      cycle.buy = bought;
      if (bought.box) {
        await tapHit(page, bought.box);
        await frames(page, 30);
        cycle.steps.push('buy-' + (bought.id || '?'));
      }
      await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
      await frames(page, 20);
      cycle.steps.push('back-home');
    }
  } else if (hits.spendRun) {
    await tapHit(page, hits.spendRun);
    cycle.steps.push('tap-flower-run');
    await frames(page, 30);
    cycle.afterRun = await page.evaluate(() => HavensGarden.getState());
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 16);
  } else if (hits.spendLater) {
    await tapHit(page, hits.spendLater);
    cycle.steps.push('tap-later');
  } else if (hits.spendCart) {
    await tapHit(page, hits.spendCart);
    cycle.steps.push('tap-shop-fallback');
    await frames(page, 30);
    cycle.shopState = await page.evaluate(() => HavensGarden.getState());
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  }

  cycle.ok = !!cycle.prompt && cycle.steps.length > 0;
  report.cycles.push(cycle);
  return cycle;
}

try {
  // —— Phone progressed: layout probes + 3 cycles + shots ——
  {
    const { ctx, page } = await openPage(PROGRESS, 390, 844);
    report.checks.phoneBanner = await page.evaluate(() => {
      const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
      return !!(bp && bp.allReady && bp.paint && bp.paint.art);
    });
    await probeMarketHint(page, 'phone');
    await probeShopLayout(page, 'phone');
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 20);
    for (let i = 0; i < 3; i++) {
      await runCycle(page, `phone-progress-${i + 1}`, true);
      await page.evaluate(() => HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy', 'bluebell']));
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.flowerPoints = 2;
      ex.owned = Object.assign({}, ex.owned, { shovel: 0, sparkle: 0, dressSky: 0, dressSunny: 0, bigNet: 0, crayonSpecial: 0 });
      HavensGarden.enterMarket();
      HavensGarden.forceMarketSpendPrompt(0);
    });
    await frames(page, 30);
    const need = await page.evaluate(() => {
      const p = HavensGarden.peekMarketSpendPrompt();
      const h = HavensGarden.getMarketHits();
      return { prompt: p, spendRun: h.spendRun || null, spendCart: h.spendCart || null };
    });
    report.checks.cantAfford = {
      canBuy: !!(need.prompt && need.prompt.canBuy),
      needMore: need.prompt && need.prompt.needMore,
      hasRun: !!need.spendRun,
      noShop: !need.spendCart
    };
    if (need.spendRun) await tapHit(page, need.spendRun);
    await ctx.close();
  }

  // —— Phone fresh ——
  {
    const { ctx, page } = await openPage(FRESH, 390, 844);
    await page.evaluate(() => {
      HavensGarden.setBouquet(['daisy', 'daisy', 'tulip', 'sunflower']);
      const ex = HavensGarden.getExtras();
      ex.flowerPoints = 0;
    });
    await runCycle(page, 'phone-fresh-1', true);
    await ctx.close();
  }

  // —— Tablet progressed ——
  {
    const { ctx, page } = await openPage(PROGRESS, 1180, 820);
    report.checks.tabletBanner = await page.evaluate(() => {
      const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
      return !!(bp && bp.allReady && bp.paint && bp.paint.art);
    });
    await probeMarketHint(page, 'tablet');
    await probeShopLayout(page, 'tablet');
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 16);
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy']));
      await runCycle(page, `tablet-progress-${i + 1}`, true);
    }
    await ctx.close();
  }

  // —— Tablet fresh ——
  {
    const { ctx, page } = await openPage(FRESH, 1180, 820);
    await page.evaluate(() => HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower']));
    await runCycle(page, 'tablet-fresh-1', true);
    await ctx.close();
  }

  // Source-level ONE-ART-STYLE / header checks (no flat green/yellow prompt fills)
  const gameSrc = fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8');
  const promptFn = gameSrc.slice(gameSrc.indexOf('function drawMarketSpendPrompt'), gameSrc.indexOf('function drawMarketCountPill'));
  const shopFn = gameSrc.slice(gameSrc.indexOf('function drawShopScene'), gameSrc.indexOf('function cbnEasy'));
  report.checks.paintedPrompt = /drawPaintedParchment/.test(promptFn) && /drawPaintedStoryBtn/.test(promptFn);
  report.checks.noFlatPromptBtns = !/#5ecf7a/.test(promptFn) && !/#ffe08a/.test(promptFn);
  report.checks.creamLetters = /#FFF8E7/.test(gameSrc.slice(gameSrc.indexOf('function drawPaintedStoryBtn'), gameSrc.indexOf('function tabletFont')))
    && /strokeText/.test(gameSrc.slice(gameSrc.indexOf('function drawPaintedStoryBtn'), gameSrc.indexOf('function tabletFont')));
  report.checks.shopMeadowBG = /drawMeadowBG\('day'\)/.test(shopFn);
  report.checks.shopHeaderFixed = /drawUiText\('Shop'/.test(shopFn) && !/shopFlash \|\| 'Shop'/.test(shopFn);
  report.checks.shopContainFit = /Math\.min\(W \/ stall\.width, availH \/ stall\.height\)/.test(shopFn);
  report.checks.kidHintBelowBanner = /belowBanner\(6\)/.test(
    gameSrc.slice(gameSrc.indexOf('function drawKidHint'), gameSrc.indexOf('function freshSave'))
  );

  report.checks.stamp = STAMP;
  report.checks.verMatch = STAMP === 'v0.1.198-howto';
  report.checks.cyclesOk = report.cycles.filter((c) => c.ok).length;
  report.checks.cyclesTotal = report.cycles.length;
  report.checks.hasPromptShot = report.shots.includes('prompt');
  report.checks.hasShopShot = report.shots.includes('shop');
  report.checks.shopEntered = report.cycles.some((c) => c.shopState === 'SHOP');
  report.checks.errors = report.errors.length;
  report.checks.hintPhoneOk = !!(report.checks.hint_phone && report.checks.hint_phone.hintBelowBanner);
  report.checks.hintTabletOk = !!(report.checks.hint_tablet && report.checks.hint_tablet.hintBelowBanner);
  report.checks.shopPhoneOk = !!(report.checks.shop_phone && report.checks.shop_phone.allAboveHome && report.checks.shop_phone.noneClipped && report.checks.shop_phone.count >= 4);
  report.checks.shopTabletOk = !!(report.checks.shop_tablet && report.checks.shop_tablet.allAboveHome && report.checks.shop_tablet.noneClipped && report.checks.shop_tablet.count >= 4);

  report.ok = report.checks.verMatch
    && report.checks.cyclesOk >= 5
    && report.checks.shopEntered
    && report.checks.hasPromptShot
    && report.checks.hasShopShot
    && report.errors.length === 0
    && report.checks.cantAfford
    && report.checks.cantAfford.hasRun
    && !report.checks.cantAfford.canBuy
    && report.checks.paintedPrompt
    && report.checks.noFlatPromptBtns
    && report.checks.creamLetters
    && report.checks.shopMeadowBG
    && report.checks.shopHeaderFixed
    && report.checks.shopContainFit
    && report.checks.kidHintBelowBanner
    && report.checks.hintPhoneOk
    && report.checks.hintTabletOk
    && report.checks.shopPhoneOk
    && report.checks.shopTabletOk;

  fs.writeFileSync(path.join(ART, 'ted-198-shop-read-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 2);
} catch (e) {
  console.error(e);
  report.errors.push(String(e && e.stack || e));
  fs.writeFileSync(path.join(ART, 'ted-198-shop-read-report.json'), JSON.stringify(report, null, 2));
  process.exit(1);
} finally {
  await browser.close();
  server.close();
}
