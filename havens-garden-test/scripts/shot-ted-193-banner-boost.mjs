#!/usr/bin/env node
/**
 * Ted 193 — banner A on EVERY screen + boost body-width multi wings.
 * Visits Home, Worlds, W2/W3, Bug Book, Badges, Share, Settings, Shop, reset card.
 * Asserts bannerProbe.bannerAPresent + countersHaveIcons on each.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { createReadStream, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(ART, { recursive: true });

function ct(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.html') return 'text/html';
  if (ext === '.js') return 'text/javascript';
  if (ext === '.css') return 'text/css';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.json' || ext === '.webmanifest') return 'application/json';
  if (ext === '.woff2') return 'font/woff2';
  return 'application/octet-stream';
}

async function serve(root) {
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.join(root, rel.replace(/^\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': ct(file) });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function waitBanner(page) {
  await page.waitForFunction(() => {
    const bp = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
    return bp && bp.allReady && bp.paint && bp.paint.art && bp.countersHaveIcons;
  }, null, { timeout: 20000 });
}

async function frames(page, n) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

async function probeBanner(page, id) {
  await frames(page, 12);
  await waitBanner(page);
  const bp = await page.evaluate(() => HavensGarden.bannerProbe());
  return {
    id,
    state: await page.evaluate(() => HavensGarden.getState()),
    bannerAPresent: !!(bp && bp.bannerAPresent),
    countersHaveIcons: !!(bp && bp.countersHaveIcons),
    art: !!(bp && bp.paint && bp.paint.art),
    paint: bp && bp.paint,
    ok: !!(bp && bp.bannerAPresent && bp.countersHaveIcons && bp.paint && bp.paint.art)
  };
}

async function main() {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const report = { screens: [], boost: null, errors: [], stamp: null };
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${port}/?nosplash=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState, { timeout: 25000 });
  report.stamp = await page.evaluate(() => (window.HavensGarden && HavensGarden.VER) || document.querySelector('small')?.textContent || null);
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
    HavensGarden.goTitleHome && HavensGarden.goTitleHome();
  });
  await frames(page, 20);
  await waitBanner(page);

  // —— Screens that must show banner A ——
  const visits = ['home', 'bugbook', 'worlds', 'badges', 'share', 'settings', 'shop'];

  for (const id of visits) {
    await page.evaluate((id) => {
      const map = {
        home: () => HavensGarden.goTitleHome && HavensGarden.goTitleHome(),
        bugbook: () => HavensGarden.enterBugBook && HavensGarden.enterBugBook(),
        worlds: () => HavensGarden.enterAchievements && HavensGarden.enterAchievements(),
        badges: () => HavensGarden.enterBadgeBoard && HavensGarden.enterBadgeBoard(),
        share: () => HavensGarden.enterShareFriend && HavensGarden.enterShareFriend(),
        settings: () => HavensGarden.enterSettings && HavensGarden.enterSettings(),
        shop: () => HavensGarden.enterShop && HavensGarden.enterShop()
      };
      map[id] && map[id]();
    }, id);
    const row = await probeBanner(page, id);
    report.screens.push(row);
    if (id === 'bugbook' || id === 'worlds' || id === 'home' || id === 'settings' || id === 'badges' || id === 'share' || id === 'shop') {
      await page.screenshot({ path: path.join(ART, `ted-193-${id}-banner.png`), fullPage: false });
    }
  }

  // Unlock W2/W3 and open maps/games
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras ? HavensGarden.getExtras() : (HavensGarden.EX && HavensGarden.EX());
    if (ex) {
      ex.world1BugGate = 1;
      if (!ex.bugs1) ex.bugs1 = {};
      ['ladybug','grasshopper','rolypoly','woollybear','monarch','morpho','swallowtail','meadow','honeybee','emperor','cabbage','firefly']
        .forEach((id) => { ex.bugs1[id] = 1; });
      // W3 unlock flag if present
      ex.world2Gate = 1;
      ex.world3Gate = 1;
      if (HavensGarden.persist) HavensGarden.persist('test');
    }
    HavensGarden.enterAchievements && HavensGarden.enterAchievements();
  });
  report.screens.push(await probeBanner(page, 'worlds-open'));
  await page.screenshot({ path: path.join(ART, 'ted-193-worlds-banner.png'), fullPage: false });

  // World 2 play host
  await page.evaluate(() => {
    if (HavensGarden.enterWorldPlay) HavensGarden.enterWorldPlay(2);
    if (window.HGWorld2) { HGWorld2.wake && HGWorld2.wake(); HGWorld2.setView && HGWorld2.setView(innerWidth, innerHeight); }
  });
  report.screens.push(await probeBanner(page, 'world2'));
  await page.screenshot({ path: path.join(ART, 'ted-193-world2-banner.png'), fullPage: false });

  await page.evaluate(() => {
    if (HavensGarden.enterWorldPlay) HavensGarden.enterWorldPlay(3);
    if (window.HGWorld3) { HGWorld3.wake && HGWorld3.wake(); HGWorld3.setView && HGWorld3.setView(innerWidth, innerHeight); }
  });
  report.screens.push(await probeBanner(page, 'world3'));
  await page.screenshot({ path: path.join(ART, 'ted-193-world3-banner.png'), fullPage: false });

  // Reset confirm card (Settings Start over / ?reset=1)
  await page.evaluate(() => {
    HavensGarden.enterSettings && HavensGarden.enterSettings();
    if (HavensGarden.askPreviewReset) HavensGarden.askPreviewReset('settings');
  });
  report.screens.push(await probeBanner(page, 'settings-reset'));
  await page.screenshot({ path: path.join(ART, 'ted-193-reset-banner.png'), fullPage: false });
  // Dismiss reset card so later shots are clean (tap No via apply path cancel)
  await page.evaluate(() => {
    // Re-enter settings without confirm by going home then settings
    HavensGarden.goTitleHome && HavensGarden.goTitleHome();
  });
  // Hard-clear: reload keeps banners cached; soft path — startRunner clears overlay games
  await page.goto(`http://127.0.0.1:${port}/?nosplash=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState, { timeout: 25000 });
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
    HavensGarden.goTitleHome && HavensGarden.goTitleHome();
  });
  await waitBanner(page);

  // —— Boost shot ——
  await page.evaluate(async () => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    try { HavensGarden.dismissTrophyCelebration && HavensGarden.dismissTrophyCelebration(); } catch (e) {}
    HavensGarden.goTitleHome && HavensGarden.goTitleHome();
    await Assets.ensureScene('runner');
    await Assets.loadKeys(['runner_haven_boost_multi']);
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow', goal: 20, targetFlower: 'daisy', seed: 19301
    });
    for (let i = 0; i < 40; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugForceFlight(4);
  });
  await frames(page, 20);
  await waitBanner(page);
  const boost = await page.evaluate(() => {
    const p = HGRunner.layoutProbe();
    const bp = HavensGarden.bannerProbe();
    return {
      wingSpan: p.boostWingSpan,
      havenH: p.havenH,
      ratio: p.boostWingSpan && p.havenH ? p.boostWingSpan / p.havenH : null,
      bannerOk: !!(bp && bp.bannerAPresent && bp.countersHaveIcons)
    };
  });
  report.boost = boost;
  await page.screenshot({ path: path.join(ART, 'ted-193-fr-boost-phone-upright.png'), fullPage: false });

  // Bug Book report shot (banner A)
  await page.evaluate(() => HavensGarden.enterBugBook && HavensGarden.enterBugBook());
  await frames(page, 15);
  await waitBanner(page);
  await page.screenshot({ path: path.join(ART, 'ted-193-bugbook-banner.png'), fullPage: false });

  const screensOk = report.screens.every((s) => s.ok);
  const boostOk = boost && boost.ratio >= 0.48 && boost.ratio <= 0.78 && boost.bannerOk;
  report.ok = screensOk && boostOk && report.errors.length === 0;
  fs.writeFileSync(path.join(ART, 'ted-193-banner-boost.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
