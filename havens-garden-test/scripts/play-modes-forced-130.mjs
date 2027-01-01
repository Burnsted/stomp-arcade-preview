#!/usr/bin/env node
/**
 * Forced enter every mode via API (bypasses journey path locks) + ≥30s CDP touch.
 * Phone + tablet. Reports real state after each enter.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';

const BASE = process.env.HG_BASE || 'http://127.0.0.1:8799/arcade/havens-garden/';
const OUT = '/opt/cursor/artifacts';
const PLAY_MS = Math.max(4000, parseInt(process.env.HG_PLAY_MS || '30000', 10) || 30000);
fs.mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'phone', width: 390, height: 844, mobile: true, dpr: 2 },
  { name: 'tablet', width: 1180, height: 820, mobile: false, dpr: 1 }
];

const MODES = [
  { id: 'run', enter: 'HavensGarden.startRunner(false,{skipIntro:1,skipCard:1})', want: /RUNNER|MEADOW|RUN/ },
  { id: 'greenhouse', enter: 'HavensGarden.enterGreenhouse("water"); HavensGarden.forceGreenhouseInside()', want: /GREENHOUSE/ },
  { id: 'outdoor', enter: 'HavensGarden.enterGreenhouse("look"); HavensGarden.forceGreenhouseOutdoor()', want: /GREENHOUSE/ },
  { id: 'butterflies', enter: 'HavensGarden.startButterflyChase({card:0})', want: /BUTTER/ },
  { id: 'hive', enter: 'HavensGarden.enterHive({card:0})', want: /HIVE/ },
  { id: 'color', enter: 'HavensGarden.enterCbnMap()', want: /CBN/ },
  { id: 'market', enter: 'HavensGarden.enterMarket()', want: /MARKET/ },
  { id: 'night', enter: 'HavensGarden.enterFireflies({card:0})', want: /FIREFLY/ },
  { id: 'badges', enter: 'HavensGarden.enterBadgeBoard()', want: /BADGE/ },
  { id: 'bugbook', enter: 'HavensGarden.enterBugBook()', want: /BUG/ },
  { id: 'home', enter: 'HavensGarden.goTitleHome()', want: /MENU/ }
];

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
  });
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function playView(view) {
  const browser = await chromium.launch({
    executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    hasTouch: true,
    isMobile: view.mobile,
    deviceScaleFactor: view.dpr
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const log = [];
  const note = (m) => { log.push(m); console.log('[' + view.name + '] ' + m); };

  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(BASE + '?t=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks, null, { timeout: 180000 });
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = {};
    ex.flowerPoints = 120;
    ex.ghBlooms = 8;
    ex.journeyDone = { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1 };
    if (!ex.worlds) ex.worlds = {};
    if (!ex.worlds.wins) ex.worlds.wins = {};
    ex.worlds.wins.night = 0;
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();
  });
  note('VER ' + (await page.evaluate(() => HavensGarden.VER)));

  const results = [];
  for (const mode of MODES) {
    note('▶ ' + mode.id);
    const errors = [];
    try {
      await page.evaluate((code) => { eval(code); }, mode.enter);
      await page.waitForTimeout(500);
      // dismiss cards
      for (let i = 0; i < 4; i++) {
        await cdpTouch(client, Math.round(view.width / 2), Math.round(view.height * 0.7));
        await page.waitForTimeout(200);
      }
      const st = await page.evaluate(() => HavensGarden.getState());
      if (!mode.want.test(String(st))) {
        errors.push('state=' + st + ' expected ' + mode.want);
      }
      const t0 = Date.now();
      while (Date.now() - t0 < PLAY_MS) {
        const x = Math.round(view.width * (0.25 + Math.random() * 0.5));
        const y = Math.round(view.height * (0.35 + Math.random() * 0.4));
        await cdpTouch(client, x, y);
        await page.waitForTimeout(350);
      }
      const end = await page.evaluate(() => HavensGarden.getState());
      note('✓ ' + mode.id + ' entered=' + st + ' end=' + end + ' errors=' + errors.length);
      results.push({ id: mode.id, entered: st, end, errors });
    } catch (e) {
      note('ERR ' + mode.id + ': ' + e.message);
      results.push({ id: mode.id, errors: [e.message] });
    }
  }

  await page.screenshot({ path: OUT + '/' + view.name + '-forced-home-end-130.png' });
  await browser.close();
  return { view: view.name, results, log };
}

const all = [];
for (const v of VIEWS) all.push(await playView(v));
fs.writeFileSync(OUT + '/play-forced-130.json', JSON.stringify(all, null, 2));
const bad = all.flatMap((a) => a.results.filter((r) => r.errors && r.errors.length));
console.log('DONE failed=' + bad.length);
if (bad.length) {
  console.log(JSON.stringify(bad, null, 2));
  process.exitCode = 2;
}
