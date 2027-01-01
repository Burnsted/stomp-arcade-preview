#!/usr/bin/env node
/** Capture title presentation + jetpack flight frames for v0.1.116. */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const OUT = '/opt/cursor/artifacts';
const BASE = process.env.HG_BASE || 'http://127.0.0.1:8799/arcade/havens-garden';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1024, height: 768 },
  deviceScaleFactor: 1,
  hasTouch: true
});
const page = await context.newPage();

await page.addInitScript(() => {
  try {
    sessionStorage.setItem('hg.skipSplash', '1');
    sessionStorage.setItem('hg.splashShown', '1');
  } catch (e) {}
});

await page.goto(BASE + '/index.html?nosplash=1&shot=title&v=116v2', {
  waitUntil: 'networkidle', timeout: 60000
});
await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState() === 'TITLE', { timeout: 45000 });
await page.evaluate(async () => {
  try { await Assets.ensureScene('title'); } catch (e) {}
  // Close name overlay if it somehow opened
  try { if (window.HGName && HGName.close) HGName.close(); } catch (e) {}
  const el = document.getElementById('nameGate') || document.querySelector('.hg-name');
  if (el) el.style.display = 'none';
});
await page.waitForTimeout(2400);
const titlePath = path.join(OUT, 'havens-garden-title-screen-116.png');
await page.screenshot({ path: titlePath });
console.log('title', titlePath, await page.evaluate(() => HavensGarden.VER));

await page.goto(BASE + '/index.html?nosplash=1&v=116j', {
  waitUntil: 'networkidle', timeout: 60000
});
await page.waitForFunction(() => window.HavensGarden && window.HGRunner, { timeout: 45000 });
await page.evaluate(async () => {
  try {
    if (window.HGName && HGName.close) HGName.close();
    const el = document.getElementById('nameGate') || document.querySelector('.hg-name');
    if (el) el.style.display = 'none';
    if (window.HGCoach) {
      if (HGCoach.forceQuiet) HGCoach.forceQuiet(1);
      if (HGCoach.dismissHowto) HGCoach.dismissHowto();
      if (HGCoach.dismissGoal) HGCoach.dismissGoal();
    }
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    if (HavensGarden.dismissGameCard) HavensGarden.dismissGameCard();
  } catch (e) {}
  try { await Assets.ensureScene('runner'); } catch (e) {}
  // Skip title → runner with jetpack flight
  HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, seed: 42, worldId: 'market' });
  HGRunner.debugForceFlight();
});
await page.waitForTimeout(500);
for (let i = 0; i < 24; i++) {
  await page.evaluate(() => { try { HGRunner.debugAdvance(1 / 30); } catch (e) {} });
}
await page.waitForTimeout(200);
const jetPath = path.join(OUT, 'havens-garden-jetpack-flight-116.png');
await page.screenshot({ path: jetPath });
console.log('jetpack', jetPath);

await browser.close();
console.log(JSON.stringify({ titlePath, jetPath }, null, 2));
