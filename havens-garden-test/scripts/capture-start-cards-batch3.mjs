/**
 * Batch 3: capture Flower Run / Greenhouse / Hive start cards at tablet,
 * and smoke every mode card at tablet + phone for overlap / cut-off.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';

const BASE = 'http://127.0.0.1:8799/arcade/havens-garden/';
const OUT = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

async function boot(page, view) {
  await page.setViewportSize(view);
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    sessionStorage.setItem('hg.skipSplash', '1');
  });
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HGNursery.ready() && Assets.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => { if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k); });
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HGNursery.ready() && Assets.ready, null, { timeout: 120000 });
}

async function openCard(page, kind) {
  await page.evaluate((kind) => {
    const ex = HavensGarden.getExtras();
    // Partial progress so "Next to open" still shows (full openAll hides the prize row)
    if (kind === 'run' || kind === 'greenhouse' || kind === 'hive') {
      ex.flowerPoints = 8;
      // leave unlocks natural
    } else {
      HGUnlocks.openAll(ex);
      ex.flowerPoints = 40;
    }
    ex.howtoSeen = {};
    HavensGarden.setCoachQuiet(0);
    HavensGarden.persist();
    if (kind === 'run') {
      HavensGarden.startRunner(false);
    } else if (kind === 'greenhouse') {
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseInside && HavensGarden.forceGreenhouseInside();
    } else if (kind === 'hive') {
      HavensGarden.enterHive({ card: 1 });
    } else if (kind === 'butterflies') {
      HavensGarden.startButterflyChase({ card: 1 });
    } else if (kind === 'market') {
      HavensGarden.enterMarket();
    } else if (kind === 'night') {
      HavensGarden.enterFireflies({ card: 1 });
    } else if (kind === 'outdoor') {
      HavensGarden.setCoachQuiet(1);
      HavensGarden.SAVE.outdoorUnlocked = 1;
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseOutdoor && HavensGarden.forceGreenhouseOutdoor();
      HavensGarden.setCoachQuiet(0);
      // Open outdoor start card directly (door helper isn't on the public API)
      if (window.HGCoach) {
        HGCoach.openGoal('outdoor', {
          title: 'Flower beds',
          verb: 'Fill',
          tip: '',
          tipLine: 'Tap a bed!',
          gesture: 'tap',
          info: { level: 1, need: 6 },
          coins: 3
        });
      }
    }
  }, kind);
  await page.waitForTimeout(700);
}

async function cardInfo(page) {
  return page.evaluate(() => {
    const coach = HavensGarden.getCoach && HavensGarden.getCoach();
    const gc = HavensGarden.gameCard;
    const runner = HavensGarden.getRunner && HavensGarden.getRunner();
    const ver = HavensGarden.VER;
    return {
      ver,
      state: HavensGarden.getState(),
      coachPhase: coach && coach.phase,
      gameCard: !!gc,
      gameTitle: gc && gc.title,
      tip: gc && gc.tip,
      tipLine: gc && gc.tipLine,
      steps: gc && gc.steps && gc.steps.length,
      stepsLabel: gc && gc.stepsLabel,
      runnerGoal: !!(runner && runner.goalCard),
      seedTray: !!(HavensGarden.getHit && HavensGarden.getHit('seedTray'))
    };
  });
}

const browser = await chromium.launch({
  executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
  headless: true
});

const views = [
  { name: 'tablet', width: 1180, height: 820 },
  { name: 'phone', width: 390, height: 844 }
];
const modes = ['run', 'greenhouse', 'hive', 'butterflies', 'market', 'night', 'outdoor'];
const report = { ver: null, checks: [], fails: [] };

for (const view of views) {
  const context = await browser.newContext({ viewport: view, hasTouch: true });
  const page = await context.newPage();
  await boot(page, view);

  for (const kind of modes) {
    await openCard(page, kind);
    const info = await cardInfo(page);
    report.ver = info.ver;
    const showing = info.coachPhase === 'goal' || info.gameCard || info.runnerGoal;
    const row = { view: view.name, kind, showing, info };
    report.checks.push(row);
    if (!showing) report.fails.push(view.name + ':' + kind + ':no-card');
    // Greenhouse: tray must be hidden while card shows (no cut-off header)
    if (kind === 'greenhouse' && showing && info.seedTray) {
      report.fails.push(view.name + ':greenhouse:seedTray-visible-under-card');
    }
    // Artifacts — tablet only, 3 cards
    if (view.name === 'tablet' && (kind === 'run' || kind === 'greenhouse' || kind === 'hive')) {
      const name = kind === 'run' ? 'artifact-flower-run-start-card'
        : kind === 'greenhouse' ? 'artifact-greenhouse-start-card'
          : 'artifact-hive-start-card';
      await page.screenshot({ path: OUT + '/' + name + '.png' });
    }
    // Also phone greenhouse for cut-off check
    if (view.name === 'phone' && kind === 'greenhouse') {
      await page.screenshot({ path: OUT + '/phone-greenhouse-start-card.png' });
    }
  }
  await context.close();
}

await browser.close();
fs.writeFileSync(OUT + '/batch3-card-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log('fails=' + report.fails.length);
process.exit(report.fails.length ? 1 : 0);
