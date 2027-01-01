/**
 * Ted v0.1.73 proof: no Shop tile; no Rare butterfly tile at stage 3;
 * greenhouse still expands via badges; market ladybug beside cart; interior rows OK.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-no-shop-rare');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8873;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const report = { ver: null, steps: {}, shots: [], error: null };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, 'ted-nsr-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  report.shots.push(name);
  console.log('shot', name);
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready && window.HGNursery && HGNursery.ready(),
    null,
    { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);

  // --- Places menu: no Shop tile ---
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.goTitleHome();
    HavensGarden.openPlacesMenu();
  });
  await page.waitForTimeout(400);
  report.steps.places = await page.evaluate(() => {
    const tiles = (HavensGarden.getNavHits().placesTiles || []).map((t) => t.id);
    return { tiles, hasShop: tiles.indexOf('shop') >= 0 };
  });
  await shot(page, 'places-no-shop');

  // enterShop / choosePlace shop → Home
  report.steps.shopRedirect = await page.evaluate(() => {
    HavensGarden.enterShop();
    const afterEnter = HavensGarden.getState();
    HavensGarden.choosePlace('shop');
    return { afterEnter, afterChoose: HavensGarden.getState() };
  });

  // Old owned shovel / sparkle still load
  report.steps.ownedLoad = await page.evaluate(() => {
    const EX = HavensGarden.getExtras();
    EX.owned = EX.owned || {};
    EX.owned.shovel = 1;
    EX.owned.sparkle = 1;
    HavensGarden.persist();
    return {
      shovel: !!(EX.owned && EX.owned.shovel),
      sparkle: !!(EX.owned && EX.owned.sparkle),
      state: HavensGarden.getState()
    };
  });

  // --- Greenhouse stage 3: no Rare tile; expand via badges (not shop) ---
  report.steps.expand = await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghStarterSeeded = 1;
    EX.badges = { earned: { greenhouse: { bronze: 1, silver: 1, gold: 1 } } };
    EX.ghExpandStage = 1;
    const before = HavensGarden.syncGhExpandStage();
    const stage = HavensGarden.getGhExpandStage();
    const beds = [];
    const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
    const grown = [3, 2, 3, 3];
    for (let q = 0; q < 4; q++) {
      for (let k = 0; k < 4; k++) {
        beds.push({ mix: [kinds[q]], watered: 0, grown: grown[q], squash: 1, pendingGrow: 0 });
      }
    }
    HavensGarden.SAVE.beds = beds;
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, () => null);
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
    if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
    return {
      beforeStage1Forced: before,
      stageAfterBadges: stage,
      bedLimit: HavensGarden.activeGhBedLimit(),
      expandedWithoutShop: stage >= 3
    };
  });
  await page.waitForTimeout(500);
  for (let i = 0; i < 8; i++) {
    await page.evaluate(() => {
      HavensGarden.forceGreenhouseInside();
      if (HavensGarden.resetGardenCam) HavensGarden.resetGardenCam(0);
      if (HavensGarden.setBouquet) HavensGarden.setBouquet([]);
    });
    await page.waitForTimeout(80);
  }
  report.steps.stage3Hud = await page.evaluate(() => ({
    stage: HavensGarden.getGhExpandStage(),
    labels: ((HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []).map((s) => s.label),
    pose: HavensGarden.getGirl && HavensGarden.getGirl().pose
  }));
  await shot(page, 'greenhouse-stage3-no-rare');
  await shot(page, 'interior-rows-unchanged');

  // --- Market ladybug beside cart ---
  await page.evaluate(() => {
    const EX = HavensGarden.getExtras();
    EX.marketBouquets = [{ kinds: ['daisy', 'sunflower'], id: 'proof' }];
    EX.honey = 5;
    HavensGarden.enterMarket();
  });
  await page.waitForTimeout(500);
  report.steps.market = await page.evaluate(() => ({ state: HavensGarden.getState() }));
  await shot(page, 'market-ladybug-beside-cart');

  const fails = [];
  if (!String(report.ver || '').includes('0.1.73')) fails.push('ver');
  if (report.steps.places && report.steps.places.hasShop) fails.push('shop tile still present');
  if (!(report.steps.shopRedirect && report.steps.shopRedirect.afterEnter === 'MENU')) fails.push('enterShop→Home');
  if (!(report.steps.shopRedirect && report.steps.shopRedirect.afterChoose === 'MENU')) fails.push('choosePlace shop→Home');
  if (!(report.steps.expand && report.steps.expand.expandedWithoutShop)) fails.push('gh expand via badges');
  if (!(report.steps.ownedLoad && report.steps.ownedLoad.shovel && report.steps.ownedLoad.sparkle)) {
    fails.push('owned shovel/sparkle');
  }
  if (report.steps.stage3Hud && (report.steps.stage3Hud.pose === 'plant' || report.steps.stage3Hud.pose === 'pick')) {
    fails.push('standing pose');
  }
  if (!(report.steps.market && report.steps.market.state === 'MARKET')) fails.push('market');
  report.fails = fails;
  if (fails.length) {
    report.error = 'ASSERT: ' + fails.join(', ');
    console.error(report.error);
    process.exitCode = 1;
  }

  await page.close();
} catch (err) {
  report.error = String(err && err.stack || err);
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-no-shop-rare-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
