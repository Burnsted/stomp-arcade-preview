#!/usr/bin/env node
/**
 * Ted 199 — Market Levels 1–3 must complete with Shop prompt (sold before leave).
 * Phone + tablet, fresh + progressed; sell-all + single sales; Shop + Later paths.
 * Shots from real play (not only forceMarketSpendPrompt).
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
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 20, seeds: 2, playerName: 'Ted', jarsFull: 3,
    packKinds: ['daisy'], packs: { daisy: 3 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, market: 1, shop: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 2 }, wins: { meadow: 1 }, best: {} },
    journeyDone: { run: 1, market: 1, greenhouse: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 1, greenhouse: 1 }, runs: {}, seen: { run: 1, greenhouse: 1, market: 1 }, at: null },
    ghStarterSeeded: 1, marketBouquets: [], stats: { sales: 0, flowersSold: 0 }
  }
};

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, playerName: 'Ada', jarsFull: 0,
    howtoSeen: { menu: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { menu: 1 }, at: null },
    stats: { sales: 0, flowersSold: 0 }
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
const report = { stamp: STAMP, ok: false, checks: {}, cycles: [], errors: [], shots: [] };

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
    if ((await page.evaluate(() => HavensGarden.getState())) === 'MENU') break;
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await frames(page, 12);
  }
  return { ctx, page };
}

async function tapHit(page, rect) {
  if (!rect || !(rect.w > 0)) return false;
  await page.touchscreen.tap(rect.x + rect.w / 2, rect.y + rect.h / 2);
  await frames(page, 14);
  return true;
}

async function dismissOverlays(page) {
  for (let i = 0; i < 12; i++) {
    const hit = await page.evaluate(() => {
      if (HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()) {
        return HavensGarden.getTrophyYayHit ? HavensGarden.getTrophyYayHit() : null;
      }
      const peek = window.HGLevelsE && HGLevelsE.peek && HGLevelsE.peek();
      if (peek && peek.phase === 'finish' && peek.hits && peek.hits.length) {
        // Prefer place/shop or play/levels
        const prefer = peek.hits.find((h) => h.id === 'place' || h.id === 'play' || h.id === 'levels') || peek.hits[0];
        return prefer;
      }
      return null;
    });
    if (!hit) break;
    await tapHit(page, hit);
  }
  await page.evaluate(() => {
    try { while (HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()) HavensGarden.dismissTrophyCelebration(); } catch (e) {}
  });
}

async function stockForLevel(page, level) {
  // L1: 3 flowers; L2: 2 flowers + 1 jar; L3: 4 flowers + 2 jars — give a little extra
  const flowers = level === 1 ? 5 : level === 2 ? 4 : 6;
  const jars = level === 1 ? 0 : level === 2 ? 2 : 3;
  await page.evaluate(({ flowers, jars }) => {
    if (HavensGarden.stockMarketGoods) HavensGarden.stockMarketGoods(flowers, jars);
    else {
      const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell', 'daisy', 'tulip'];
      HavensGarden.setBouquet(kinds.slice(0, flowers));
      HavensGarden.getExtras().jarsFull = jars;
    }
  }, { flowers, jars });
  await frames(page, 10);
}

async function startMarketLevel(page, level) {
  await page.evaluate((level) => {
    try { HavensGarden.clearMarketSpendPrompt && HavensGarden.clearMarketSpendPrompt(); } catch (e) {}
    HavensGarden.enterMarket();
    if (window.HGLevelsE) {
      try { HGLevelsE.start('market', level); } catch (e) {}
    }
  }, level);
  await frames(page, 40);
  await page.evaluate(async () => {
    try { await Assets.ensureScene('market'); } catch (e) {}
    try { await Assets.ensureScene('shop'); } catch (e) {}
  });
  await frames(page, 20);
  // Dismiss levels picker if still open
  for (let i = 0; i < 6; i++) {
    const peek = await page.evaluate(() => window.HGLevelsE && HGLevelsE.peek && HGLevelsE.peek());
    if (!peek || peek.phase !== 'levels') break;
    const hit = (peek.hits || []).find((h) => h.level === level) || (peek.hits || []).find((h) => h.level);
    if (hit) await tapHit(page, hit);
    else {
      await page.evaluate((level) => { try { HGLevelsE.start('market', level); } catch (e) {} }, level);
      await frames(page, 20);
      break;
    }
  }
  await frames(page, 20);
}

async function peekLevel(page) {
  return page.evaluate(() => {
    const p = window.HGLevelsE && HGLevelsE.peek && HGLevelsE.peek();
    const done = window.HGLevelsE && HGLevelsE.done ? HGLevelsE.done('market') : 0;
    return {
      playing: !!(window.HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('market')),
      level: p && p.level,
      phase: p && p.phase,
      wait: p && p.wait,
      have: p && p.have,
      done: done | 0,
      prompt: HavensGarden.peekMarketSpendPrompt && HavensGarden.peekMarketSpendPrompt(),
      state: HavensGarden.getState()
    };
  });
}

async function waitClearSaleFxAndPrompt(page, steps) {
  // Sale FX ~3.2s; then Shop invite may paint — Later keeps the Market level
  for (let i = 0; i < 160; i++) {
    const st = await page.evaluate(() => {
      const p = HGLevelsE.peek && HGLevelsE.peek();
      const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
      return {
        phase: p && p.phase,
        wait: p && p.wait,
        later: h && h.spendLater,
        cart: h && h.spendCart,
        trophy: !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()),
        promptPeek: HavensGarden.peekMarketSpendPrompt && HavensGarden.peekMarketSpendPrompt()
      };
    });
    if (st.phase === 'finish') return 'finish-pending';
    // Level just won: wait for sale FX + finish card (do not treat fractional wait as done)
    if (st.wait > 0) {
      await frames(page, 4);
      continue;
    }
    if (st.trophy) {
      const yay = await page.evaluate(() => HavensGarden.getTrophyYayHit && HavensGarden.getTrophyYayHit());
      if (yay) await tapHit(page, yay);
      else await page.evaluate(() => { try { HavensGarden.dismissTrophyCelebration(); } catch (e) {} });
    } else if (st.later) {
      await tapHit(page, st.later);
      if (steps) steps.push('later-after-slot');
      return 'later';
    } else if (!st.promptPeek) {
      // FX/prompt cleared with no invite — ready for next sell
      if (i > 8) return 'clear';
    }
    await frames(page, 4);
  }
  return 'timeout';
}

async function sellViaSlots(page, n) {
  const steps = [];
  for (let i = 0; i < n; i++) {
    await dismissOverlays(page);
    // If shop prompt is up mid-level, Later to keep selling
    const ready = await page.evaluate(() => {
      const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
      return h && h.spendLater ? h.spendLater : null;
    });
    if (ready) {
      await tapHit(page, ready);
      steps.push('later-mid');
    }
    const slot = await page.evaluate(() => {
      const p = HGLevelsE.peek && HGLevelsE.peek();
      const slots = (p && p.slots) || [];
      const sell = slots.find((s) => s.want === 'sell' && s.n > 0) || slots.find((s) => s.n > 0);
      return sell || null;
    });
    if (slot) {
      await tapHit(page, slot);
      steps.push('slot-' + (slot.kind || '?'));
      const after = await waitClearSaleFxAndPrompt(page, steps);
      if (after === 'finish-pending') break;
    } else {
      steps.push('no-slot');
      break;
    }
  }
  return steps;
}

async function sellAllOnce(page) {
  await dismissOverlays(page);
  const later = await page.evaluate(() => {
    const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
    return h && h.spendLater ? h.spendLater : null;
  });
  if (later) await tapHit(page, later);
  const sell = await page.evaluate(() => {
    const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
    return (h && (h.sellAll || h.sellBar)) || null;
  });
  if (sell && sell.w) {
    await tapHit(page, sell);
    await frames(page, 30);
    return true;
  }
  return false;
}

async function waitForPromptOrFinish(page) {
  // Sale FX ~3.2s + finish wait ~1.1s — give the sequence room
  for (let i = 0; i < 280; i++) {
    const st = await page.evaluate(() => {
      const p = HGLevelsE.peek && HGLevelsE.peek();
      const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
      return {
        phase: p && p.phase,
        wait: p && p.wait,
        done: HGLevelsE.done ? HGLevelsE.done('market') : 0,
        prompt: !!(h && (h.spendCart || h.spendLater || h.spendRun)),
        spendLater: h && h.spendLater,
        spendCart: h && h.spendCart,
        trophy: !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration())
      };
    });
    if (st.phase === 'finish') return { kind: 'finish', ...st };
    // Prompt hits only count when finish wait is over (fractional wait still blocks the card)
    if (st.prompt && !st.trophy && !(st.wait > 0) && st.phase !== 'finish') return { kind: 'prompt', ...st };
    if (st.trophy) {
      const yay = await page.evaluate(() => HavensGarden.getTrophyYayHit && HavensGarden.getTrophyYayHit());
      if (yay) await tapHit(page, yay);
      else await page.evaluate(() => { try { HavensGarden.dismissTrophyCelebration(); } catch (e) {} });
    }
    await frames(page, 4);
  }
  return { kind: 'timeout' };
}

async function completeMarketLevel(page, tag, level, mode) {
  const cycle = { tag, level, path: mode, steps: [], ok: false };
  await startMarketLevel(page, level);
  await stockForLevel(page, level);
  const before = await peekLevel(page);
  cycle.before = before;

  if (mode === 'single') {
    // Sell one-by-one until level completes
    cycle.steps.push(...(await sellViaSlots(page, level === 3 ? 8 : 6)));
    // Jars: tap jar slot if needed
    for (let i = 0; i < 4; i++) {
      const pk = await peekLevel(page);
      if (pk.done >= level || pk.phase === 'finish') break;
      const jar = await page.evaluate(() => {
        const p = HGLevelsE.peek && HGLevelsE.peek();
        return ((p && p.slots) || []).find((s) => s.kind === 'jar' && s.n > 0) || null;
      });
      if (!jar) break;
      // dismiss prompt if any
      const later = await page.evaluate(() => {
        const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
        return h && h.spendLater ? h.spendLater : null;
      });
      if (later) await tapHit(page, later);
      await tapHit(page, jar);
      cycle.steps.push('jar');
      await frames(page, 24);
    }
  } else {
    // sell-all path (may need restock if jars remain)
    await sellAllOnce(page);
    cycle.steps.push('sellAll');
    await waitClearSaleFxAndPrompt(page, cycle.steps);
    // If jars still needed, stock + sell jar slots / sell all again
    for (let i = 0; i < 5; i++) {
      const pk = await peekLevel(page);
      if (pk.done >= level || pk.phase === 'finish' || (pk.wait | 0) > 0) break;
      await waitClearSaleFxAndPrompt(page, cycle.steps);
      await stockForLevel(page, level);
      const jar = await page.evaluate(() => {
        const p = HGLevelsE.peek && HGLevelsE.peek();
        return ((p && p.slots) || []).find((s) => s.kind === 'jar' && (s.n > 0 || s.want === 'sell')) || null;
      });
      if (jar && jar.n > 0) {
        await tapHit(page, jar);
        cycle.steps.push('jar-after-all');
        await waitClearSaleFxAndPrompt(page, cycle.steps);
      } else {
        await sellAllOnce(page);
        cycle.steps.push('sellAll-again');
        await waitClearSaleFxAndPrompt(page, cycle.steps);
      }
    }
  }

  // Wait for finish card and/or Shop invite (after sale FX)
  let saw = await waitForPromptOrFinish(page);
  cycle.saw = saw;

  // Finish card first — then Shop invite (Ted 199 sequencing)
  if (saw.kind === 'finish' || (await peekLevel(page)).phase === 'finish') {
    if (tag.includes('phone') && tag.includes('progress') && level === 1 && !report.shots.includes('finish')) {
      await page.screenshot({ path: path.join(ART, 'ted-199-phone-finish.png'), fullPage: false });
      report.shots.push('finish');
      cycle.steps.push('shot-finish');
    }
    const wantShop = mode === 'shop' || (level === 1 && tag.includes('phone') && tag.includes('progress'));
    for (let i = 0; i < 10; i++) {
      const hit = await page.evaluate((wantShop) => {
        const peek = HGLevelsE.peek && HGLevelsE.peek();
        if (!peek || peek.phase !== 'finish') return null;
        if (wantShop) return (peek.hits || []).find((h) => h.id === 'place') || (peek.hits || []).find((h) => h.id === 'levels') || (peek.hits || [])[0];
        // Keep Market: next level or levels (not place→shop)
        return (peek.hits || []).find((h) => h.level) || (peek.hits || []).find((h) => h.id === 'levels') || (peek.hits || [])[0];
      }, wantShop);
      if (!hit) break;
      await tapHit(page, hit);
      cycle.steps.push('finish-' + (hit.id || hit.level || 'hit'));
      await frames(page, 20);
      if ((await page.evaluate(() => HavensGarden.getState())) === 'SHOP') break;
      if ((await peekLevel(page)).phase !== 'finish') break;
    }
  }

  // After finish → Shop via place button
  if ((await page.evaluate(() => HavensGarden.getState())) === 'SHOP') {
    cycle.shopState = 'SHOP';
    cycle.steps.push('finish-to-shop');
    if (tag.includes('phone') && tag.includes('progress') && !report.shots.includes('shop')) {
      await page.screenshot({ path: path.join(ART, 'ted-199-phone-shop.png'), fullPage: false });
      report.shots.push('shop');
      cycle.steps.push('shot-shop');
    }
    await page.evaluate(() => { try { HavensGarden.enterMarket(); } catch (e) {} });
    await frames(page, 30);
    cycle.afterShop = await peekLevel(page);
  }

  // Mid-level or post-finish Shop invite card
  saw = await waitForPromptOrFinish(page);
  if (saw.kind === 'prompt' || saw.spendCart || saw.spendLater) {
    if (tag.includes('phone') && tag.includes('progress') && !report.shots.includes('prompt')) {
      await page.screenshot({ path: path.join(ART, 'ted-199-phone-prompt.png'), fullPage: false });
      report.shots.push('prompt');
      cycle.steps.push('shot-prompt');
    }
    if (mode === 'shop' && cycle.shopState !== 'SHOP') {
      const cart = saw.spendCart || await page.evaluate(() => {
        const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
        return h && h.spendCart;
      });
      if (cart) {
        await tapHit(page, cart);
        cycle.steps.push('tap-shop');
        await frames(page, 40);
        cycle.shopState = await page.evaluate(() => HavensGarden.getState());
        if (cycle.shopState === 'SHOP' && tag.includes('phone') && tag.includes('progress') && !report.shots.includes('shop')) {
          await page.screenshot({ path: path.join(ART, 'ted-199-phone-shop.png'), fullPage: false });
          report.shots.push('shop');
          cycle.steps.push('shot-shop');
        }
        await page.evaluate(() => { try { HavensGarden.enterMarket(); } catch (e) {} });
        await frames(page, 30);
        cycle.afterShop = await peekLevel(page);
      }
    } else {
      const later = saw.spendLater || await page.evaluate(() => {
        const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
        return h && h.spendLater;
      });
      if (later) {
        await tapHit(page, later);
        cycle.steps.push('tap-later');
        cycle.afterLater = await peekLevel(page);
      }
    }
  }

  // Dedicated mid-level prompt shot: start L1, sell one flower, wait for invite
  if (tag.includes('phone') && tag.includes('progress') && level === 1 && !report.shots.includes('prompt')) {
    await startMarketLevel(page, 1);
    await stockForLevel(page, 1);
    await sellViaSlots(page, 1);
    // Don't auto-Later inside sellViaSlots for this shot — wait for card
    await page.evaluate(() => { try { HavensGarden.clearMarketSpendPrompt && HavensGarden.clearMarketSpendPrompt(); } catch (e) {} });
    await stockForLevel(page, 1);
    const slot = await page.evaluate(() => {
      const p = HGLevelsE.peek && HGLevelsE.peek();
      return ((p && p.slots) || []).find((s) => s.kind === 'flower' && s.n > 0) || null;
    });
    if (slot) {
      await tapHit(page, slot);
      for (let i = 0; i < 200; i++) {
        const h = await page.evaluate(() => {
          const hits = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
          return hits && (hits.spendCart || hits.spendLater) ? hits : null;
        });
        if (h) {
          await page.screenshot({ path: path.join(ART, 'ted-199-phone-prompt.png'), fullPage: false });
          report.shots.push('prompt');
          cycle.steps.push('shot-prompt-mid');
          if (h.spendLater) await tapHit(page, h.spendLater);
          break;
        }
        await frames(page, 4);
      }
    }
  }

  const after = await peekLevel(page);
  cycle.after = after;
  // Progress: either done advanced to this level, or have counts increased during play
  const progressed = (after.done | 0) >= level
    || (before.have && after.have && JSON.stringify(before.have) !== JSON.stringify(after.have))
    || cycle.steps.some((s) => s.startsWith('slot') || s === 'sellAll' || s === 'jar');
  cycle.completed = (after.done | 0) >= level;
  cycle.ok = progressed && (cycle.completed || cycle.steps.includes('later-after-slot') || cycle.steps.includes('later'));
  // Stricter: level must be completable
  if (!cycle.completed) {
    // One more aggressive finish attempt
    await stockForLevel(page, level);
    await startMarketLevel(page, level);
    await stockForLevel(page, level);
    for (let i = 0; i < 10; i++) {
      const pk = await peekLevel(page);
      if ((pk.done | 0) >= level || pk.phase === 'finish') break;
      const later = await page.evaluate(() => {
        const h = HavensGarden.getMarketHits && HavensGarden.getMarketHits();
        return h && h.spendLater ? h.spendLater : null;
      });
      if (later) await tapHit(page, later);
      await sellAllOnce(page);
      await frames(page, 16);
      const jar = await page.evaluate(() => {
        const p = HGLevelsE.peek && HGLevelsE.peek();
        return ((p && p.slots) || []).find((s) => s.kind === 'jar' && s.n > 0) || null;
      });
      if (jar) await tapHit(page, jar);
    }
    await dismissOverlays(page);
    for (let i = 0; i < 20; i++) {
      const pk = await peekLevel(page);
      if ((pk.done | 0) >= level) break;
      if (pk.phase === 'finish') {
        const hit = await page.evaluate(() => {
          const peek = HGLevelsE.peek && HGLevelsE.peek();
          return (peek && peek.hits && (peek.hits.find((h) => h.id === 'levels') || peek.hits[0])) || null;
        });
        if (hit) await tapHit(page, hit);
      }
      await frames(page, 6);
    }
    cycle.afterRetry = await peekLevel(page);
    cycle.completed = (cycle.afterRetry.done | 0) >= level;
    cycle.ok = cycle.completed;
  }

  report.cycles.push(cycle);
  return cycle;
}

try {
  // Source regression guards
  const gameSrc = fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8');
  const beginFn = gameSrc.slice(gameSrc.indexOf('function beginMarketSpendPrompt'), gameSrc.indexOf('function marketSpendPromptReady'));
  report.checks.noLeaveInPrompt = !/\.leave\(/.test(beginFn) && !/\.clear\(/.test(beginFn);
  const sellAllBlock = gameSrc.slice(gameSrc.indexOf('if (m.sellAll && inRect'), gameSrc.indexOf('if (state === ST.BUGBOOK)'));
  report.checks.soldBeforePromptSellAll = /HGLevelsE\.sold\(/.test(sellAllBlock)
    && sellAllBlock.indexOf('HGLevelsE.sold') < sellAllBlock.indexOf('beginMarketSpendPrompt');
  const sellOneFn = gameSrc.slice(gameSrc.indexOf('function sellOne(kind'), gameSrc.indexOf('HGLevelsE.bind'));
  report.checks.soldBeforePromptSellOne = sellOneFn.indexOf('HGLevelsE.sold') >= 0
    && sellOneFn.indexOf('HGLevelsE.sold') < sellOneFn.indexOf('beginMarketSpendPrompt');
  report.checks.shopKeepsMarketScene = /ST\.SHOP && window\.HGLevelsE && HGLevelsE\.playing && HGLevelsE\.playing\('market'\)/.test(gameSrc);

  // —— Phone progressed: L1 shop path, L2 later, L3 sell-all ——
  {
    const { ctx, page } = await openPage(PROGRESS, 390, 844);
    report.checks.phoneBanner = await page.evaluate(() => {
      const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
      return !!(bp && bp.allReady && bp.paint && bp.paint.art);
    });
    await completeMarketLevel(page, 'phone-progress-L1-shop', 1, 'shop');
    await completeMarketLevel(page, 'phone-progress-L2-single', 2, 'single');
    await completeMarketLevel(page, 'phone-progress-L3-all', 3, 'all');
    await ctx.close();
  }

  // —— Phone fresh: L1 later path ——
  {
    const { ctx, page } = await openPage(FRESH, 390, 844);
    await completeMarketLevel(page, 'phone-fresh-L1-later', 1, 'single');
    await ctx.close();
  }

  // —— Tablet progressed: L1 all, L2 shop ——
  {
    const { ctx, page } = await openPage(PROGRESS, 1180, 820);
    report.checks.tabletBanner = await page.evaluate(() => {
      const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
      return !!(bp && bp.allReady && bp.paint && bp.paint.art);
    });
    await completeMarketLevel(page, 'tablet-progress-L1-all', 1, 'all');
    await completeMarketLevel(page, 'tablet-progress-L2-shop', 2, 'shop');
    await completeMarketLevel(page, 'tablet-progress-L3-single', 3, 'single');
    await ctx.close();
  }

  // —— Tablet fresh ——
  {
    const { ctx, page } = await openPage(FRESH, 1180, 820);
    await completeMarketLevel(page, 'tablet-fresh-L1', 1, 'all');
    await ctx.close();
  }

  report.checks.stamp = STAMP;
  report.checks.verMatch = STAMP === 'v0.1.199-howto';
  report.checks.cyclesOk = report.cycles.filter((c) => c.ok).length;
  report.checks.cyclesTotal = report.cycles.length;
  report.checks.levelsCompleted = [...new Set(report.cycles.filter((c) => c.completed).map((c) => c.level))].sort();
  report.checks.hasL1 = report.cycles.some((c) => c.level === 1 && c.completed);
  report.checks.hasL2 = report.cycles.some((c) => c.level === 2 && c.completed);
  report.checks.hasL3 = report.cycles.some((c) => c.level === 3 && c.completed);
  report.checks.hasPromptShot = report.shots.includes('prompt');
  report.checks.hasShopShot = report.shots.includes('shop');
  report.checks.errors = report.errors.length;
  report.checks.shopReturnKept = report.cycles.some((c) => c.afterShop && ((c.afterShop.done | 0) >= 1 || c.afterShop.playing));

  report.ok = report.checks.verMatch
    && report.checks.noLeaveInPrompt
    && report.checks.soldBeforePromptSellAll
    && report.checks.soldBeforePromptSellOne
    && report.checks.shopKeepsMarketScene
    && report.checks.hasL1
    && report.checks.hasL2
    && report.checks.hasL3
    && report.checks.cyclesOk >= 5
    && report.checks.hasPromptShot
    && report.checks.hasShopShot
    && report.errors.length === 0;

  fs.writeFileSync(path.join(ART, 'ted-199-market-sold-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 2);
} catch (e) {
  console.error(e);
  report.errors.push(String(e && e.stack || e));
  fs.writeFileSync(path.join(ART, 'ted-199-market-sold-report.json'), JSON.stringify(report, null, 2));
  process.exit(1);
} finally {
  await browser.close();
  server.close();
}
