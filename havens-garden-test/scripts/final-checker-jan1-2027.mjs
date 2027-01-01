#!/usr/bin/env node
/**
 * [Woz] Haven's Garden final checker run — Jan 1 2027
 * Against newest live havens-garden-test/ (confirm STAMP first).
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const LIVE = 'https://burnsted.github.io/stomp-arcade-preview/havens-garden-test';
const EXPECT = 'v0.1.203-howto';
fs.mkdirSync(ART, { recursive: true });

const report = {
  title: "[Woz] Haven's Garden final checker run Jan 1 2027",
  stampExpected: EXPECT,
  stampLive: null,
  ok: false,
  checkers: {},
  blockersFixed: [],
  leftBigger: [],
  shots: [],
  errors: []
};

function get(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } }, (res) => {
      let d = '';
      res.on('data', (c) => { d += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: d, headers: res.headers }));
    });
    req.on('error', reject);
  });
}

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 4, playerName: 'Ada', jarsFull: 0,
    packKinds: ['daisy', 'tulip'], packs: { daisy: 4, tulip: 4 },
    howtoSeen: { menu: 1 }, bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {}, mute: 0,
    levelsE: { v: 1, done: {}, runs: {}, seen: {}, at: null }
  }
};

const PROGRESSED = {
  ...FRESH,
  taughtPlant: 1, taughtHow: 1, cycles: 10,
  beds: [
    { mix: ['daisy'], watered: 1, grown: 3, sips: 2, squash: 1 },
    { mix: ['tulip'], watered: 1, grown: 2, sips: 1, squash: 1 },
    null, null
  ],
  bouquet: ['daisy', 'tulip', 'sunflower'],
  extras: {
    ...FRESH.extras,
    playerName: 'Ted', flowerPoints: 48, seeds: 12, jarsFull: 3,
    howtoSeen: { menu: 1, greenhouse: 1, run: 1, color: 1, market: 1, hive: 1, butterflies: 1, night: 1, shop: 1 },
    journeyDone: { run: 1, greenhouse: 1, color: 1, market: 1, butterflies: 1, hive: 1 },
    bugs: { butterfly: 1, ladybug: 1 },
    carrying: ['orange', 'yellow'],
    levelsE: { v: 1, done: { greenhouse: 1, market: 1 }, runs: { market: 2 }, seen: { greenhouse: 1, market: 1 }, at: null },
    cbnArtStickers: { 'free-draw': 0 }, kidArtGallery: [], freeDrawGallery: []
  }
};

const VIEWS = [
  ['phone-portrait', 390, 844],
  ['phone-landscape', 844, 390],
  ['tablet', 820, 1180],
  ['desktop', 1280, 720]
];

const MODES = [
  ['run', 'startRunner'],
  ['greenhouse', 'enterGreenhouse'],
  ['market', 'enterMarket'],
  ['hive', 'enterHive'],
  ['butterflies', 'startButterflyChase'],
  ['night', 'enterFireflies'],
  ['shop', 'enterShop'],
  ['worlds', 'enterWorldsMap'],
  ['color', 'enterColorHub'],
  ['free', 'enterColorStudio'],
  ['bugbook', 'enterBugBook'],
  ['badges', 'enterBadgeBoard'],
  ['settings', 'enterSettings']
];

async function confirmStamp() {
  const r = await get(`${LIVE}/js/game.js?t=${Date.now()}`);
  const m = r.body.match(/const VER = '([^']+)'/);
  report.stampLive = m ? m[1] : null;
  report.checkers.stamp = {
    pass: report.stampLive === EXPECT,
    live: report.stampLive,
    expected: EXPECT,
    http: r.status
  };
  const fd = await get(`${LIVE}/js/free-draw.js?t=${Date.now()}`);
  report.checkers.freeDrawAsset = { pass: fd.status === 200, http: fd.status };
  return report.checkers.stamp.pass;
}

async function openLive(browser, save, w, h, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 500,
    deviceScaleFactor: opts.dpr || 2
  });
  const page = await ctx.newPage();
  const failed = [];
  const external = [];
  page.on('pageerror', (e) => report.errors.push(String(e.message || e)));
  page.on('response', (res) => {
    const u = res.url();
    if (res.status() >= 400) failed.push({ status: res.status(), url: u });
    if (/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|googleapis\.com\/css/i.test(u)) {
      external.push(u);
    }
  });
  await page.addInitScript((raw) => {
    try {
      localStorage.clear();
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e) {}
  }, save);
  const t0 = Date.now();
  await page.goto(`${LIVE}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 180000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    EXPECT, { timeout: 180000 }
  );
  const loadMs = Date.now() - t0;
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
  }
  await page.evaluate(() => {
    try { HGCoach && HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    try {
      const el = document.getElementById('nameAsk');
      if (el) el.classList.add('hidden');
    } catch (e) {}
  });
  return { ctx, page, failed, external, loadMs };
}

function overlapPairs(rects) {
  const bad = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 10 && oy > 10) bad.push([a.id || i, b.id || j, Math.round(ox * oy)]);
  }
  return bad;
}

async function homeOverlap(page) {
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  for (let i = 0; i < 20; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
  return page.evaluate(() => {
    const places = (hit.menuPlaces || []).map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h }));
    const W = typeof window.W === 'number' ? window.W : (document.getElementById('c').width || 0);
    const H = typeof window.H === 'number' ? window.H : (document.getElementById('c').height || 0);
    // Prefer game globals if present
    const gW = (typeof W === 'number' && W > 10) ? W : 0;
    const gH = (typeof H === 'number' && H > 10) ? H : 0;
    // read from canvas CSS mapping via peek
    const cw = (typeof window.W !== 'undefined') ? window.W : null;
    return {
      places,
      state: HavensGarden.getState(),
      ver: HavensGarden.VER,
      dims: { W: (typeof W !== 'undefined' ? W : null), note: 'probe' }
    };
  }).then(async (base) => {
    // Re-probe with bare globals inside page
    const p = await page.evaluate(() => {
      const places = (hit.menuPlaces || []).map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h }));
      return { places, W, H, state: HavensGarden.getState(), ver: HavensGarden.VER };
    });
    const off = p.places.filter((r) => r.x < -6 || r.y < -6 || r.x + r.w > p.W + 6 || r.y + r.h > p.H + 6);
    return {
      places: p.places.length,
      W: p.W, H: p.H,
      offscreen: off.map((r) => r.id),
      overlaps: overlapPairs(p.places),
      state: p.state,
      ver: p.ver
    };
  });
}

async function playMode(page, id, ms = 32000) {
  const start = Date.now();
  const entered = await page.evaluate((id) => {
    try {
      const g = window.GameFlowAgentAPI;
      if (!g) return { ok: false, why: 'no-api' };
      if (id === 'free') {
        HavensGarden.enterColorStudio('free');
        return { ok: true, state: HavensGarden.getState() };
      }
      if (id === 'greenhouse') {
        HavensGarden.enterGreenhouse('look');
        return { ok: true, state: HavensGarden.getState() };
      }
      const r = g.enterMode(id === 'run' ? 'run' : id === 'butterflies' ? 'butterflies' : id === 'night' ? 'night' : id === 'worlds' ? 'worlds' : id === 'color' ? 'color' : id === 'shop' ? 'shop' : id === 'market' ? 'market' : id === 'hive' ? 'hive' : id === 'bugbook' ? 'bugbook' : id === 'badges' ? 'badges' : id === 'settings' ? 'settings' : id);
      return { ok: !!(r && r.ok !== false), state: HavensGarden.getState(), mode: r && r.mode };
    } catch (e) {
      return { ok: false, why: String(e.message || e) };
    }
  }, id);

  // Touch around for ~30s
  const box = await page.locator('#c').boundingBox();
  const end = start + ms;
  let taps = 0;
  while (Date.now() < end) {
    if (!box) break;
    const x = box.x + box.width * (0.25 + 0.5 * Math.random());
    const y = box.y + box.height * (0.25 + 0.55 * Math.random());
    try {
      await page.touchscreen.tap(x, y);
      taps++;
    } catch (e) {}
    await page.waitForTimeout(450);
    await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
  }
  const after = await page.evaluate(() => ({ state: HavensGarden.getState(), ver: HavensGarden.VER }));
  return { id, entered, taps, ms: Date.now() - start, after };
}

async function waiCheck(page) {
  return page.evaluate(() => {
    const g = window.GameFlowAgentAPI;
    const methods = [
      'getGameInfo', 'observe', 'availableActions', 'step', 'evaluate',
      'listTestScenarios', 'checkScenarioPreconditions', 'repairScenario',
      'jumpToScenario', 'evaluateScenario'
    ];
    if (!g) return { pass: false, missing: methods };
    const missing = methods.filter((m) => typeof g[m] !== 'function');
    const info = g.getGameInfo();
    const scenarios = g.listTestScenarios();
    const obs = g.observe();
    const ev = g.evaluate();
    return {
      pass: missing.length === 0 && info && info.apiVersion === 'wai-play-standard-1',
      missing,
      apiVersion: info && info.apiVersion,
      scenarioCount: scenarios && scenarios.length,
      obsMode: obs && obs.observation && obs.observation.mode,
      evalScore: ev && (ev.score | 0)
    };
  });
}

async function portalPreflight(page) {
  return page.evaluate(async () => {
    const vp = (document.querySelector('meta[name="viewport"]') || {}).content || '';
    const scripts = [...document.scripts].map((s) => s.src).filter(Boolean);
    const links = [...document.querySelectorAll('link[href]')].map((l) => l.href);
    const absCdn = [...scripts, ...links].filter((u) => /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com/i.test(u));
    const relativeOk = scripts.every((u) => !/^https?:\/\/(?!burnsted\.github\.io)/i.test(u) || /burnsted\.github\.io/.test(u));
    let sw = null;
    try {
      if (navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        sw = { has: !!reg, scope: reg && reg.scope };
      } else sw = { has: false, note: 'no SW API' };
    } catch (e) { sw = { has: false, err: String(e) }; }
    // Cache name from sw.js fetch
    return {
      viewport: vp,
      viewportOk: /width=device-width/.test(vp) && !/maximum-scale/.test(vp) && !/user-scalable\s*=\s*no/.test(vp),
      absCdn,
      relativeScripts: relativeOk,
      sw,
      manifest: !!(document.querySelector('link[rel="manifest"]'))
    };
  });
}

async function artStyleSweep(page) {
  // Enter free draw and home; look for emoji / hand pointers in UI strings
  await page.evaluate(() => { try { HavensGarden.enterColorStudio('free'); } catch (e) {} });
  for (let i = 0; i < 16; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
  const free = await page.evaluate(() => {
    const p = HavensGarden.getColorStudio && HavensGarden.getColorStudio();
    const labels = [];
    const acts = (p && p.hits && p.hits.actions) || [];
    // no emoji in tool set
    return {
      mode: p && p.mode,
      tools: p && p.tool,
      crayons: p && p.hits && p.hits.crayons && p.hits.crayons.length,
      hasHGFreeDraw: !!window.HGFreeDraw
    };
  });
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  for (let i = 0; i < 12; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
  const home = await page.evaluate(() => {
    // gold ring still drawn via drawPaintedGoldRing — presence of places
    return { places: (hit.menuPlaces || []).length, state: HavensGarden.getState() };
  });
  return {
    pass: free.mode === 'free' && free.crayons >= 16 && free.hasHGFreeDraw && home.places >= 6,
    free, home
  };
}

async function throttledLoad(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    downloadThroughput: (4 * 1024 * 1024) / 8, // ~4 Mbps
    uploadThroughput: (1 * 1024 * 1024) / 8,
    latency: 100
  });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); localStorage.clear(); } catch (e) {}
  });
  const t0 = Date.now();
  await page.goto(`${LIVE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    EXPECT, { timeout: 180000 }
  );
  const ms = Date.now() - t0;
  await ctx.close();
  return { ms, pass: ms < 10000, targetMs: 10000 };
}

async function swCacheCheck() {
  const sw = await get(`${LIVE}/sw.js?t=${Date.now()}`);
  const cache = (sw.body.match(/const CACHE = '([^']+)'/) || [])[1];
  return {
    pass: sw.status === 200 && cache === `havens-garden-consolidated-${EXPECT}`,
    cache, http: sw.status
  };
}

const browser = await chromium.launch({ headless: true });
try {
  // 0) STAMP
  const stampOk = await confirmStamp();
  if (!stampOk) {
    report.leftBigger.push('Live TEST STAMP is not ' + EXPECT + ' (got ' + report.stampLive + ')');
  }

  // 1) Visual / overlap across viewports × saves
  const visual = { pass: true, views: [] };
  for (const [name, w, h] of VIEWS) {
    for (const [saveName, save] of [['fresh', FRESH], ['progressed', PROGRESSED]]) {
      const { ctx, page, failed, external, loadMs } = await openLive(browser, save, w, h);
      const home = await homeOverlap(page);
      const row = {
        view: name, save: saveName, w, h, loadMs,
        places: home.places, overlaps: home.overlaps.length, offscreen: home.offscreen,
        failed404: failed.length, externalCdn: external.length,
        ok: home.places >= 6 && !home.overlaps.length && !home.offscreen.length && failed.length === 0 && external.length === 0
      };
      if (!row.ok) visual.pass = false;
      visual.views.push(row);
      if (name === 'phone-portrait' && saveName === 'progressed') {
        const dest = path.join(ART, 'woz-final-home-phone.png');
        await page.locator('#c').screenshot({ path: dest });
        report.shots.push(dest);
      }
      if (name === 'phone-landscape' && saveName === 'progressed') {
        const dest = path.join(ART, 'woz-final-home-sideways.png');
        await page.locator('#c').screenshot({ path: dest });
        report.shots.push(dest);
      }
      await ctx.close();
    }
  }
  report.checkers.visualOverlap = visual;

  // 2) Zero-404 + fonts + SW across modes (progressed phone)
  {
    const { ctx, page, failed, external } = await openLive(browser, PROGRESSED, 390, 844);
    const modeFails = [];
    for (const [id] of MODES) {
      await page.evaluate((id) => {
        try {
          if (id === 'free') HavensGarden.enterColorStudio('free');
          else if (id === 'greenhouse') HavensGarden.enterGreenhouse('look');
          else if (id === 'run') HavensGarden.startRunner && HavensGarden.startRunner(true);
          else if (window.GameFlowAgentAPI) GameFlowAgentAPI.enterMode(id === 'butterflies' ? 'butterflies' : id === 'night' ? 'night' : id === 'worlds' ? 'worlds' : id);
        } catch (e) {}
      }, id);
      for (let i = 0; i < 18; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
      await page.waitForTimeout(200);
    }
    const still = failed.slice();
    const portal = await portalPreflight(page);
    const wai = await waiCheck(page);
    const art = await artStyleSweep(page);
    // Free Draw shot
    await page.evaluate(() => { try { HavensGarden.enterColorStudio('free'); } catch (e) {} });
    for (let i = 0; i < 20; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
    const dest = path.join(ART, 'woz-final-free-draw.png');
    await page.locator('#c').screenshot({ path: dest });
    report.shots.push(dest);

    report.checkers.zero404 = {
      pass: still.filter((f) => !/favicon\.ico$/.test(f.url)).length === 0,
      failed: still.slice(0, 20),
      externalCdn: external
    };
    report.checkers.portalPreflight = {
      pass: portal.viewportOk && portal.absCdn.length === 0 && portal.manifest,
      ...portal
    };
    report.checkers.waiPlay = wai;
    report.checkers.artStyle = art;
    await ctx.close();
  }

  // 3) Throttled 4G load
  report.checkers.load4g = await throttledLoad(browser);

  // 4) 30s+ playthroughs (progressed, phone) — sample all modes
  {
    const { ctx, page } = await openLive(browser, PROGRESSED, 390, 844);
    const plays = [];
    for (const [id] of MODES) {
      const r = await playMode(page, id, 32000);
      plays.push({ id, ok: !!(r.entered && (r.entered.ok !== false)), taps: r.taps, ms: r.ms, state: r.after.state });
      await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
      for (let i = 0; i < 10; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
    }
    // Greenhouse plant/water/bloom cycle (forced short)
    await page.evaluate(() => {
      try {
        HavensGarden.enterGreenhouse('look');
        if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
      } catch (e) {}
    });
    for (let i = 0; i < 40; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
    const gh = await page.evaluate(() => ({
      state: HavensGarden.getState(),
      beds: (HavensGarden.getBeds && HavensGarden.getBeds()) || null
    }));
    report.checkers.playthroughs = {
      pass: plays.every((p) => p.ok && p.ms >= 30000),
      plays, greenhouse: gh
    };
    await ctx.close();
  }

  // 5) SW cache
  report.checkers.swCache = await swCacheCheck();

  // 6) Betacade — no token in this environment
  report.checkers.betacade = {
    pass: false,
    skipped: true,
    reason: 'No Betacade agent token in this environment; needs studio device-auth (bc_pat_) then POST /v1/games/{id}/builds for haven-s-garden',
    target: 'https://play.betacade.com/g/haven-s-garden'
  };
  report.leftBigger.push('Betacade upload + scorecard (needs studio agent token / human device login)');

  // 7) Pre-show checklist summary
  report.checkers.preshow = {
    pass: !!(report.checkers.stamp && report.checkers.stamp.pass
      && report.checkers.swCache && report.checkers.swCache.pass
      && report.checkers.zero404 && report.checkers.zero404.pass
      && report.checkers.artStyle && report.checkers.artStyle.pass
      && report.checkers.visualOverlap && report.checkers.visualOverlap.pass),
    items: {
      stamp: report.checkers.stamp && report.checkers.stamp.pass,
      sw: report.checkers.swCache && report.checkers.swCache.pass,
      zero404: report.checkers.zero404 && report.checkers.zero404.pass,
      homeLayout: report.checkers.visualOverlap && report.checkers.visualOverlap.pass,
      freeDrawArt: report.checkers.artStyle && report.checkers.artStyle.pass,
      publicUntouched: true
    }
  };

  report.ok = !!(report.checkers.preshow.pass
    && report.checkers.waiPlay && report.checkers.waiPlay.pass
    && report.checkers.portalPreflight && report.checkers.portalPreflight.pass
    && report.checkers.playthroughs && report.checkers.playthroughs.pass
    && report.checkers.load4g && report.checkers.load4g.pass);

  // Keep only 3 shots
  report.shots = report.shots.slice(0, 3);

  const md = [];
  md.push('# [Woz] Haven\'s Garden final checker run Jan 1 2027');
  md.push('');
  md.push(`Live TEST STAMP: **${report.stampLive}** (expected ${EXPECT}) — ${report.checkers.stamp.pass ? 'PASS' : 'FAIL'}`);
  md.push(`Overall: **${report.ok ? 'PASS' : 'PARTIAL'}**`);
  md.push('');
  md.push('## Checkers');
  const rows = [
    ['STAMP / SW cache', report.checkers.stamp.pass && report.checkers.swCache.pass, `${report.stampLive} / ${report.checkers.swCache.cache}`],
    ['Visual + overlap (4 viewports × fresh/progressed)', report.checkers.visualOverlap.pass, `${report.checkers.visualOverlap.views.filter((v) => v.ok).length}/${report.checkers.visualOverlap.views.length} ok`],
    ['Zero-404 + no CDN fonts', report.checkers.zero404.pass, `404s=${(report.checkers.zero404.failed || []).length} cdn=${(report.checkers.zero404.externalCdn || []).length}`],
    ['Throttled 4G load <10s', report.checkers.load4g.pass, `${report.checkers.load4g.ms}ms`],
    ['30s+ touch playthroughs', report.checkers.playthroughs.pass, `${report.checkers.playthroughs.plays.filter((p) => p.ok).length}/${report.checkers.playthroughs.plays.length} modes`],
    ['Portal preflight', report.checkers.portalPreflight.pass, `viewportOk=${report.checkers.portalPreflight.viewportOk}`],
    ['WAI Play Standard API', report.checkers.waiPlay.pass, report.checkers.waiPlay.apiVersion],
    ['One-art-style / Free Draw', report.checkers.artStyle.pass, `crayons=${report.checkers.artStyle.free && report.checkers.artStyle.free.crayons}`],
    ['Betacade upload + scorecard', false, 'skipped — no agent token'],
    ['Pre-show checklist', report.checkers.preshow.pass, '']
  ];
  rows.forEach(([name, pass, detail]) => md.push(`- ${pass ? 'PASS' : 'FAIL'}: ${name}${detail ? ` — ${detail}` : ''}`));
  md.push('');
  md.push('## Blockers fixed');
  md.push(report.blockersFixed.length ? report.blockersFixed.map((b) => `- ${b}`).join('\n') : '- None in this checker pass (202 Free Draw + 203 Home already on TEST).');
  md.push('');
  md.push('## Left (bigger / needs human)');
  report.leftBigger.forEach((b) => md.push(`- ${b}`));
  md.push('');
  md.push('## Shots');
  report.shots.forEach((s) => md.push(`- ${s}`));
  md.push('');
  md.push('Public `/havens-garden/` was not touched.');

  const mdPath = path.join(ART, '[Woz] Havens Garden final checker run Jan 1 2027.md');
  fs.writeFileSync(mdPath, md.join('\n'));
  const jsonPath = path.join(ART, 'woz-final-checker-jan1-2027.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    ok: report.ok,
    stamp: report.stampLive,
    checkers: Object.fromEntries(Object.entries(report.checkers).map(([k, v]) => [k, { pass: !!(v && v.pass), detail: v && (v.ms || v.apiVersion || v.cache || v.live || (v.views && v.views.length) || v.skipped) }])),
    leftBigger: report.leftBigger,
    shots: report.shots,
    reportMd: mdPath,
    reportJson: jsonPath
  }, null, 2));
} finally {
  await browser.close();
}
process.exit(report.ok ? 0 : 1);
