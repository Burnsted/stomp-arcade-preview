/**
 * Ted v0.1.74 — Flower Run scenery refill crash sims.
 * Runs HGRunner.update across worlds × seeds at a given viewport.
 * Usage: node scripts/sim-runner-scenery.mjs [--label after] [--port 8874]
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-runner-scenery');
fs.mkdirSync(OUT, { recursive: true });

const label = (() => {
  const i = process.argv.indexOf('--label');
  return i >= 0 ? process.argv[i + 1] : 'run';
})();
const PORT = (() => {
  const i = process.argv.indexOf('--port');
  return i >= 0 ? Number(process.argv[i + 1]) : 8874;
})();

const WORLDS = ['market', 'meadow', 'bee', 'greenhouse'];
const VIEWPORTS = [
  { name: 'phone', width: 412, height: 915 },
  { name: 'desktop', width: 1280, height: 800 }
];
const RUNS_PER_VIEWPORT = 200; // across all worlds → 50 seeds × 4 worlds
const FRAMES = 900;
const DT = 1 / 60;

const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = {
  label,
  ver: null,
  viewports: {},
  knownRepro: null,
  totalRuns: 0,
  totalThrows: 0,
  throws: [],
  error: null
};

const browser = await chromium.launch({ headless: true, executablePath: chromePath });
try {
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1
    });
    await page.addInitScript(() => {
      try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    });
    await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => window.HavensGarden && window.HGRunner && HavensGarden.VER && Assets.ready,
      null,
      { timeout: 120000 }
    );
    if (!report.ver) report.ver = await page.evaluate(() => HavensGarden.VER);

    // Exact local repro case: desktop market seed 1004
    if (vp.name === 'desktop') {
      report.knownRepro = await page.evaluate(({ seed, worldId, frames, dt }) => {
        try {
          HavensGarden.startRunner(false, { skipIntro: 1, seed, worldId });
          let threw = null;
          for (let f = 0; f < frames; f++) {
            try {
              HGRunner.update(dt);
            } catch (e) {
              threw = { frame: f, message: String(e && e.message || e), stack: String(e && e.stack || '') };
              break;
            }
          }
          return { seed, worldId, viewport: '1280x800', threw };
        } catch (e) {
          return { seed, worldId, setupError: String(e && e.message || e) };
        }
      }, { seed: 1004, worldId: 'market', frames: FRAMES, dt: DT });
    }

    const vpReport = { runs: 0, throws: 0, cases: [] };
    const seedsPerWorld = Math.ceil(RUNS_PER_VIEWPORT / WORLDS.length);
    for (const worldId of WORLDS) {
      for (let s = 0; s < seedsPerWorld; s++) {
        const seed = (vp.name === 'desktop' ? 1000 : 0) + s; // include 1004 on desktop
        const result = await page.evaluate(({ seed, worldId, frames, dt }) => {
          try {
            HavensGarden.startRunner(false, { skipIntro: 1, seed, worldId });
            for (let f = 0; f < frames; f++) {
              try {
                HGRunner.update(dt);
              } catch (e) {
                return {
                  ok: false,
                  seed,
                  worldId,
                  frame: f,
                  message: String(e && e.message || e)
                };
              }
            }
            return { ok: true, seed, worldId };
          } catch (e) {
            return { ok: false, seed, worldId, frame: -1, message: String(e && e.message || e) };
          }
        }, { seed, worldId, frames: FRAMES, dt: DT });
        vpReport.runs++;
        report.totalRuns++;
        if (!result.ok) {
          vpReport.throws++;
          report.totalThrows++;
          const row = {
            viewport: vp.name,
            size: vp.width + 'x' + vp.height,
            seed: result.seed,
            worldId: result.worldId,
            frame: result.frame,
            message: result.message
          };
          vpReport.cases.push(row);
          report.throws.push(row);
        }
      }
    }
    report.viewports[vp.name] = vpReport;
    await page.close();
  }
} catch (err) {
  report.error = String(err && err.stack || err);
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

const outFile = path.join(OUT, label + '-sim.json');
fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log('wrote', outFile);
if (report.totalThrows > 0) process.exitCode = 1;
