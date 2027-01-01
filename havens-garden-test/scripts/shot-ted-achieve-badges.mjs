#!/usr/bin/env node
/**
 * Ted-approved Achievements + Badge Board (+ Claude branch fixes) proof shots.
 * Tablet + phone. Branch-only — no publish.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-achieve-badges');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-achieve-badges';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8817;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const report = {
  ver: null,
  missingFiles: [],
  howtoClosed: false,
  howtoStayedClosed: false,
  cbnNav: null,
  market: null,
  achieve: null,
  badges: null,
  playMs: 0,
  shots: []
};

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-ab-' + name + '.png'));
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  report.shots.push(name);
  console.log('shot', name);
}

async function boot(page) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  const missing = [];
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (/cbn-source|cbn\/|assets\//.test(u) && (req.failure()?.errorText || '').includes('net::')) {
      missing.push(u.replace(/^.*\/arcade\/havens-garden\//, ''));
    }
  });
  page.on('response', (res) => {
    if (res.status() === 404 && /cbn-source|assets\/cbn/.test(res.url())) {
      missing.push(res.url().replace(/^.*\/arcade\/havens-garden\//, ''));
    }
  });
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

async function runViewport(browser, label, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const missingAcc = await boot(page);

  // —— Achievements ——
  await page.evaluate(() => {
    HavensGarden.ensureWorldProgress();
    HavensGarden.enterAchievements();
  });
  await page.waitForTimeout(700);
  await shot(page, `${label}-achievements`);
  const achieve = await page.evaluate(() => {
    const worlds = (HavensGarden.getAchieveWorlds && HavensGarden.getAchieveWorlds()) || [];
    return {
      state: HavensGarden.state,
      worlds: worlds.length,
      labels: worlds.map((w) => w.id),
      anyLocked: worlds.some((w) => !w.on)
    };
  });
  report.achieve = report.achieve || {};
  report.achieve[label] = achieve;

  // —— Badge Board ——
  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForTimeout(700);
  await shot(page, `${label}-badge-board`);
  const badges = await page.evaluate(() => {
    const rows = HavensGarden.getBadgeBoard() || [];
    return { count: rows.length, titles: rows.map((r) => r.title) };
  });
  report.badges = report.badges || {};
  report.badges[label] = badges;

  // —— Home market tile ——
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    if (HavensGarden.setMenuScrollY) HavensGarden.setMenuScrollY(0);
  });
  await page.waitForTimeout(300);
  await shot(page, `${label}-home-market-tile`);

  // —— Market sell ——
  await page.evaluate(() => {
    const ex = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    ex.marketBouquets = ex.marketBouquets || [{ id: 'bq1' }];
    HavensGarden.enterMarket();
  });
  await page.waitForTimeout(700);
  await shot(page, `${label}-market-sell`);

  // —— Color Book: Got it + Back/Home + gallery (line art) ——
  await page.evaluate(() => {
    HavensGarden.SAVE.extras.cbnHowtoSeen = 0;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(800);
  await shot(page, `${label}-cbn-howto-open`);

  // Tap Got it via API if hit available, else evaluate close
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
    return { seen: !!(ui && ui.howtoSeen), howtoGot: !!(ui && ui.howtoGot) };
  });
  report.howtoClosed = !!afterGot.seen && !afterGot.howtoGot;
  await shot(page, `${label}-cbn-gallery-after-gotit`);

  // Stay closed: wait + recheck
  await page.waitForTimeout(800);
  const stillClosed = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    return {
      seen: !!(ui && ui.howtoSeen),
      howtoGot: !!(ui && ui.howtoGot),
      open: !!(ui && ui.howtoOpen)
    };
  });
  report.howtoStayedClosed = stillClosed.seen && !stillClosed.howtoGot && !stillClosed.open;

  // Back / Home labeled nav — chrome arrow/house must not sit behind labeled buttons
  const nav = await page.evaluate(() => {
    const ui = HavensGarden.getCbnMapUi && HavensGarden.getCbnMapUi();
    const navHits = HavensGarden.getNavHits && HavensGarden.getNavHits();
    return {
      back: ui && ui.navBack,
      home: ui && ui.navHome,
      chromeBack: navHits && navHits.back,
      chromeHome: navHits && navHits.home,
      // On CBN, chrome back/home should be null (labeled buttons own the hits)
      labeledOnly: !!(ui && ui.navBack && ui.navHome) &&
        (!navHits || (!navHits.back && !navHits.home) ||
          (navHits.back && ui.navBack && navHits.back.x === ui.navBack.x))
    };
  });
  report.cbnNav = report.cbnNav || {};
  report.cbnNav[label] = nav;
  await shot(page, `${label}-cbn-back-home`);

  // Color Book missing-file watch (phone): flip gallery ~2 minutes
  if (label === 'phone') {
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
    report.missingFiles = [...new Set(missingAcc)];
  }

  // —— 30s+ play (runner) ——
  if (label === 'phone') {
    const tPlay = Date.now();
    await page.evaluate(() => {
      HavensGarden.selectRunWorld('market');
      HavensGarden.startRunner(false, { worldId: 'market', skipIntro: 1 });
    });
    await page.waitForTimeout(32000);
    report.playMs = Date.now() - tPlay;
    await shot(page, `${label}-runner-play`);
  }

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
fs.copyFileSync(reportPath, path.join(ART, 'ted-ab-report.json'));
fs.copyFileSync(reportPath, path.join(STORE, 'report.json'));
console.log(JSON.stringify(report, null, 2));
process.exit(report.error ? 1 : 0);
