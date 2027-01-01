#!/usr/bin/env node
/**
 * Ted 201 — Greenhouse: bloomed flowers always pickable (butterfly release / stuck saves).
 * Phone + tablet, fresh + progressed, 3+ plant→water→butterfly→bloom→pick cycles.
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

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 3, playerName: 'Ada', jarsFull: 0,
    packKinds: ['daisy', 'tulip'], packs: { daisy: 4, tulip: 4 },
    howtoSeen: { menu: 1, greenhouse: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: { greenhouse: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { greenhouse: 1 }, runs: {}, seen: { greenhouse: 1 }, at: null },
    ghStarterSeeded: 1, carrying: [], stats: { sales: 0, flowersSold: 0 }
  }
};

const STUCK = {
  ...FRESH,
  taughtPlant: 1, taughtHow: 1, cycles: 2,
  beds: [
    { mix: ['daisy'], watered: 0, grown: 3, sips: 0, squash: 1 }, // stuck bloom
    { mix: ['tulip'], watered: 0, grown: 2, sips: 1, squash: 1 },
    null,
    null
  ],
  extras: {
    ...FRESH.extras,
    playerName: 'Ted', flowerPoints: 12, seeds: 4,
    carrying: ['orange', 'yellow', 'blue'], // ready to release
    howtoSeen: { menu: 1, greenhouse: 1, run: 1 },
    journeyDone: { run: 1, greenhouse: 1, butterflies: 1 }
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
    viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500, deviceScaleFactor: 2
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
  });
  return { ctx, page };
}

async function enterGh(page) {
  await page.evaluate(() => {
    try { HavensGarden.goPlantHome(); } catch (e) {}
  });
  await frames(page, 40);
  return page.evaluate(() => HavensGarden.getState());
}

async function bedProbe(page) {
  return page.evaluate(() => {
    const beds = (HavensGarden.getBeds && HavensGarden.getBeds()) || [];
    const thirsty = (HavensGarden.ghPlantThirstyProbe && HavensGarden.ghPlantThirstyProbe()) || null;
    return { state: HavensGarden.getState(), beds, thirsty, ver: HavensGarden.VER };
  });
}

async function runCycles(page, label, device) {
  const out = { label, device, steps: [] };
  // Expose helpers for thirsty + beds
  await page.evaluate(() => {
    if (!HavensGarden.ghPlantThirstyProbe) {
      HavensGarden.ghPlantThirstyProbe = () => {
        const beds = (typeof SAVE !== 'undefined' && SAVE.beds) || [];
        return beds.map((b, i) => b ? {
          i,
          grown: b.grown | 0,
          watered: b.watered | 0,
          sips: b.sips | 0,
          thirsty: typeof ghPlantThirsty === 'function' ? !!ghPlantThirsty(b) : null,
          mix: b.mix
        } : null);
      };
    }
    if (!HavensGarden.getBeds) {
      HavensGarden.getBeds = () => ((typeof SAVE !== 'undefined' && SAVE.beds) || []).map((b) => b && ({
        grown: b.grown | 0, watered: b.watered | 0, sips: b.sips | 0, mix: b.mix
      }));
    }
  });

  const st = await enterGh(page);
  out.steps.push({ enter: st });

  // Stuck-save pick: if any grown>=3 exists, it must not be thirsty and clip must work
  const before = await page.evaluate(() => HavensGarden.ghPlantThirstyProbe());
  out.steps.push({ before });
  const bloomStuck = (before || []).filter((b) => b && (b.grown | 0) >= 3);
  for (const b of bloomStuck) {
    if (b.thirsty) out.steps.push({ fail: 'stuck-bloom-thirsty', b });
  }
  if (bloomStuck.length) {
    const pick = await page.evaluate((idx) => {
      try {
        if (typeof clipBed === 'function') clipBed(idx, 0);
        else if (HavensGarden.clipBed) HavensGarden.clipBed(idx, 0);
      } catch (e) { return { err: String(e) }; }
      const beds = SAVE.beds || [];
      return { after: beds[idx], bouquet: (SAVE.bouquet || []).length };
    }, bloomStuck[0].i);
    out.steps.push({ stuckPick: pick });
    if (pick.after) out.steps.push({ fail: 'stuck-bloom-not-cleared', pick });
  }

  // 3 cycles: plant → force mid growth → butterfly release bloom → pick
  for (let c = 0; c < 3; c++) {
    const cycle = await page.evaluate((cycleIdx) => {
      const log = { cycle: cycleIdx };
      // Ensure greenhouse
      try { if (typeof goPlantHome === 'function') goPlantHome(); } catch (e) {}
      // Find empty bed or clear one
      let idx = (SAVE.beds || []).findIndex((b) => !b);
      if (idx < 0) {
        idx = 0;
        SAVE.beds[0] = null;
      }
      // Plant
      SAVE.beds[idx] = { mix: [cycleIdx % 2 ? 'tulip' : 'daisy'], watered: 0, grown: 0, sips: 0, squash: 1 };
      log.planted = { idx, thirsty: !!ghPlantThirsty(SAVE.beds[idx]) };
      // Water path to mid stage (grown 2, watered 0) — still thirsty
      SAVE.beds[idx].grown = 2;
      SAVE.beds[idx].watered = 0;
      SAVE.beds[idx].sips = 1;
      log.mid = { grown: 2, thirsty: !!ghPlantThirsty(SAVE.beds[idx]) };
      // Simulate butterfly release growth to bloom with watered=0 (the bug)
      SAVE.beds[idx].grown = 3;
      SAVE.beds[idx].watered = 0;
      SAVE.beds[idx].sips = 0;
      log.bloomed = { grown: 3, watered: 0, thirsty: !!ghPlantThirsty(SAVE.beds[idx]) };
      // Unbloomed control must stay thirsty
      const ctrl = { mix: ['sunflower'], watered: 0, grown: 1, sips: 0, squash: 1 };
      log.unbloomedThirsty = !!ghPlantThirsty(ctrl);
      // Pick bloom
      const beforeBouq = (SAVE.bouquet || []).length;
      try { clipBed(idx, 0); } catch (e) { log.pickErr = String(e); }
      log.picked = { bed: SAVE.beds[idx], bouquetDelta: (SAVE.bouquet || []).length - beforeBouq };
      log.ok = log.bloomed.thirsty === false && log.unbloomedThirsty === true && !SAVE.beds[idx] && log.picked.bouquetDelta >= 0;
      return log;
    }, c);
    out.steps.push(cycle);
    await frames(page, 12);
  }

  // Also exercise real releaseCarriedButterfly if butterflies carried
  const release = await page.evaluate(() => {
    EX().carrying = ['orange', 'yellow', 'blue', 'orange'];
    // Plant a mid bed to help
    let idx = (SAVE.beds || []).findIndex((b) => !b);
    if (idx < 0) { SAVE.beds[0] = null; idx = 0; }
    SAVE.beds[idx] = { mix: ['daisy'], watered: 1, grown: 2, sips: 2, squash: 1 };
    const before = { grown: SAVE.beds[idx].grown, watered: SAVE.beds[idx].watered };
    try { releaseCarriedButterfly(); } catch (e) { return { err: String(e) }; }
    // Keep releasing until empty / bloom
    for (let i = 0; i < 6 && (EX().carrying || []).length; i++) {
      try { releaseCarriedButterfly(); } catch (e) {}
    }
    const b = SAVE.beds[idx];
    return {
      before,
      after: b && { grown: b.grown | 0, watered: b.watered | 0, thirsty: !!ghPlantThirsty(b) },
      carrying: (EX().carrying || []).length
    };
  });
  out.steps.push({ release });
  if (release.after && (release.after.grown | 0) >= 3 && release.after.thirsty) {
    out.steps.push({ fail: 'release-bloom-still-thirsty', release });
  }
  if (release.after && (release.after.grown | 0) >= 3 && !release.after.thirsty) {
    const pick2 = await page.evaluate((idx) => {
      try { clipBed(idx, 0); } catch (e) { return { err: String(e) }; }
      return { bed: SAVE.beds[idx] };
    }, 0);
    out.steps.push({ releasePick: pick2 });
  }

  const shot = path.join(ART, `ted-201-${device}-${label}-gh.png`);
  await page.screenshot({ path: shot, fullPage: false });
  report.shots.push(shot);
  out.ok = !out.steps.some((s) => s && s.fail) && out.steps.filter((s) => s && s.ok === false).length === 0;
  // cycles with ok:false
  const badCycles = out.steps.filter((s) => s && s.ok === false);
  out.ok = out.ok && badCycles.length === 0 && !out.steps.some((s) => s && s.fail);
  report.cycles.push(out);
  return out;
}

for (const [save, label] of [[FRESH, 'fresh'], [STUCK, 'stuck']]) {
  for (const [w, h, device] of [[390, 844, 'phone'], [1180, 820, 'tablet']]) {
    const { ctx, page } = await openPage(save, w, h);
    await runCycles(page, label, device);
    await ctx.close();
  }
}

report.checks.stamp = STAMP === 'v0.1.201-howto';
report.checks.noErrors = report.errors.length === 0;
report.checks.allCycles = report.cycles.every((c) => c.ok);
report.ok = report.checks.stamp && report.checks.noErrors && report.checks.allCycles;
console.log(JSON.stringify(report, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
