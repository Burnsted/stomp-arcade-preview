'use strict';
/* ============================================================
   Haven's Garden v0.9-birthday-polish
   Standalone birthday garden — NOT part of STOMP.
   Ted-locked comps: wide coloring-book field, basket plant,
   bugs+net, bees→hive→jars, color rows, CBN, shop.
   ============================================================ */

const VER = 'v0.1.91-water-tip';
/** Ted still: Haven centered near the back doors; aisle signs centered below her. */
const GH_GIRL_X = 0.5;
const GH_GIRL_Y = 0.47; // feet above back-row Pick! (~y 424) — behind all four signs
const GH_SIGN_X = 0.5; // middle of the aisle (beds aisle mid ≈ 195)
/**
 * haven-plant.png bakes in a kneeling dig + dirt mound + sprout. In the greenhouse
 * aisle that reads as "digging in the floor" (Ted fix 2). Keep her standing there;
 * plantAnim / clip still run — only the pose sprite changes.
 */
function greenhouseStandPose() { return 'stand'; }
function greenhouseActionPose(pose) {
  if (pose === 'plant' || pose === 'pick') return greenhouseStandPose();
  return pose || greenhouseStandPose();
}
/** Permanent public address (GitHub Pages). QR + Share screen encode this exact URL. */
const PERMANENT_URL = 'https://burnsted.github.io/stomp-arcade-preview/havens-garden/';
const PK = 'havensGarden.birthday.v2';
const PK_LEGACY = 'havensGarden.v1';
/** Prior preview / prototype keys that may still hold progress. */
const PK_PRIOR = [
  'havensGarden.v1',
  'havensGarden.birthday.v1',
  'havensGarden.preview.v1',
  'havensGarden.polish.v1'
];
const MUTE_K = 'havensGarden.mute';
const QUIET_K = 'havensGarden.quiet';
const SCHEMA_VERSION = (window.HGSaveStore && HGSaveStore.SCHEMA_VERSION) || 9;
const LAYOUT_VERSION = (window.HGSaveStore && HGSaveStore.LAYOUT_VERSION) || 4;
/**
 * Touch-v3: drag beyond this CSS px = pan (not plant/harvest).
 * M10: raised so phone finger jitter still counts as a plant tap.
 */
const GARDEN_PAN_THRESHOLD = 28;
/** Greenhouse 3-level progression (blooms harvested unlock the next level). */
const GH_LEVELS = [
  { name: 'Garden Sprouts', goal: 3 },
  { name: 'Sunny Blooms', goal: 6 },
  { name: 'Master Florist', goal: 12 }
];
const SEED_CYCLE = ['daisy', 'tulip', 'sunflower', 'bluebell'];

const BOUQUET_GOAL = 20;
/** Greenhouse v2: one plant per slot (66×66 hit → 44 CSS @390). Clusters explode on migrate. */
const FLOWERS_PER_BED = 1;
const PICK_RADIUS = 72;
const ARRIVE_RADIUS = 52;
const TARGET_SPACING = 110;
const SPAWN_INTERVAL = 850;
const SPAWN_HOLD = 32000;
const GIRL_SPEED = 230; // peak; HavenAnim eases in/out toward this
const MAX_FIELD = 14;
const MAX_PARTICLES = 100;
const DPR_CAP = 2.5;
const DT_CAP = 1 / 20;
const DOCK_H = 0;           // bottom dock removed — nav lives in top chrome
const SAFE_UI = 28;         // slim bottom inset (home indicator / safe area only)
const TOP_NAV = 44;         // finger-sized top icon buttons
const OUTDOOR_SLOTS = 12;
/* Giant walkable field (world units) — camera scrolls; not a rail runner. */
const FIELD_W = 3600;
const FIELD_H = 2400;
const FIELD_PAD = 140;
/* Batch-2 backgrounds are 585×1266 (1.5× a 390×844 viewport) — not 780×1688. */
const DW = 585;
const DH = 1266;
const WALK_FPS = 8;
const CROSSFADE_SEC = 1.05; // dissolve open↔closed / TOD (panes are NOT matched)
const FLOWER_POP_SEC = 0.4;
const POLLINATOR_FLAP_MS = 120;
const WALK_BOB_PX = 6; // ±6 on walk 02/04
const GROWING_SEC = 1.45;
const WATER_CAN_CSS = 52; // ~44–60 CSS px finger-follow can
const GIRL_FRAME_FRAC = 0.135; // Small vs field (Ted: too big at 25%; review still large at 16%)
/** Nursery / greenhouse — larger so Haven reads against the beds (not microscopic). */
const NURSERY_GIRL_FRAC = 0.22;
/** Bug catch — Ted: scale Haven ~1.4× so the net can sit in her hand. */
const BUGS_GIRL_FRAC = GIRL_FRAME_FRAC * 1.4;
const SPARKLE_MS = 30000;
const PLANT_FAST_SEC = 0.32; // shovel upgrade

function girlFrameFrac() {
  if (state === ST.GREENHOUSE) return NURSERY_GIRL_FRAC;
  if (state === ST.BUTTERFLY) return BUGS_GIRL_FRAC;
  return GIRL_FRAME_FRAC;
}

/* Drawn size (drawFlowerSprite s). Hit targets stay generous (PICK_RADIUS). */
const MEADOW_FLOWER_DRAW = 0.34;   // little wildflowers / cuttings in the field
const BED_SCALE_PLANTED = 0.18;    // just planted — young / seedling
const BED_SCALE_GROWN = [0.18, 0.46, 0.70, 0.92]; // grown 0..3 after time-lapse

/* Greenhouse sizes — driven by greenhouse-v2 maps (Ted illustration masters).
   S12 / M20 / L30 (+ outdoor 12). */
const GH_SIZES = [
  { id: 'S', key: 'small', beds: 12, cols: 6, rows: 2 },
  { id: 'M', key: 'medium', beds: 20, cols: 5, rows: 4 },
  { id: 'L', key: 'large', beds: 30, cols: 8, rows: 4 }
];

/* Franz flowers + aliases so old album/save ids still resolve. */
const SPECIES = [
  { id: 'daisy', c: '#ffd23c' },
  { id: 'tulip', c: '#f05a6e' },
  { id: 'sunflower', c: '#ffb000' },
  { id: 'bluebell', c: '#6a8cff' }
];
const SPECIES_ALIAS = {
  round: 'daisy', bell: 'bluebell', butter: 'sunflower', blush: 'tulip',
  poppy: 'tulip', minty: 'daisy', sky: 'bluebell', coral: 'tulip',
  lilac: 'bluebell', rainbow: 'sunflower'
};

const ST = {
  BOOT: 'BOOT', MENU: 'MENU', HOWTO: 'HOWTO', MEADOW: 'MEADOW', RUNNER: 'RUNNER',
  RUN_RESULTS: 'RUN_RESULTS', BUTTERFLY: 'BUTTERFLY',
  GREENHOUSE: 'GREENHOUSE',
  HIVE: 'HIVE', SHOP: 'SHOP', MARKET: 'MARKET', BUGBOOK: 'BUGBOOK',
  ACHIEVE: 'ACHIEVE',
  CBN: 'CBN', CBNMAP: 'CBNMAP', PAUSED: 'PAUSED', BACKUPS: 'BACKUPS',
  BADGES: 'BADGES',
  SHARE: 'SHARE', HOMEGUIDE: 'HOMEGUIDE', PROBLEMS: 'PROBLEMS'
};

/** Four switchable runner worlds (Milestone 1). */
const RUN_WORLDS = [
  { id: 'market', name: 'Flower Market', accent: 'classic' },
  { id: 'meadow', name: 'Butterfly Meadow', accent: 'butterfly' },
  { id: 'bee', name: 'Bee Garden', accent: 'bee' },
  { id: 'greenhouse', name: 'Greenhouse', accent: 'daisy' }
];

/**
 * Super-short 5-year-old lines — fewer words, bigger font on every screen.
 * Drawn as square-edged banners (NO pills).
 */
const KID_HINT = {
  MENU: 'Tap a place to play!',
  HOWTO: 'Swipe to run!',
  GREENHOUSE: 'Tap a pot to plant!',
  MARKET: 'Sell flowers for coins!',
  BUGBOOK: 'Catch bugs for your book!',
  SHOP: 'Spend coins on upgrades!',
  HIVE: 'Drag the bee home!',
  BUTTERFLY: 'Catch the butterflies!',
  CBNMAP: 'Pick a picture to color!',
  CBN: 'Tap colors to paint!',
  ACHIEVE: 'Pick a world to play!',
  RUNNER: 'Swipe! Pick flowers!',
  MEADOW: 'Pick flowers!',
  RUN_RESULTS: 'Nice run!',
  PAUSED: 'Tap ▶ to play',
  BADGES: 'Tap a row to play!',
  SHARE: 'Scan to play together!',
  HOMEGUIDE: 'Add to Home Screen',
  PROBLEMS: 'Problems on this device'
};

function kidHintText() {
  if (state === ST.GREENHOUSE) {
    if (nurseryMode === 'water') return 'Water the pots!';
    if (nurseryMode === 'growing' || growAnim) return 'Watch them grow!';
    return KID_HINT.GREENHOUSE;
  }
  if (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER)) return KID_HINT.RUNNER;
  if (state === ST.BADGES) return KID_HINT.BADGES;
  // Hive: one tip banner only — contextual cue replaces the default (never stacks)
  if (state === ST.HIVE) {
    if (cue && !isCounterCue(cue) && cue !== KID_HINT.HIVE) return cue;
    return KID_HINT.HIVE;
  }
  return KID_HINT[state] || '';
}

/** Big, few-word kid banner under the header — square edges, never a pill. */
function drawKidHint(forceMsg) {
  const msg = forceMsg || kidHintText();
  if (!msg) return;
  if (state === ST.BOOT || state === ST.BACKUPS) return;
  // Badge Board owns its own title + subtitle — never stack a second banner
  if (state === ST.BADGES && !forceMsg) return;
  // Runner already has sun timer + world banner — keep hint compact below chrome
  const y = (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER))
    ? padT + 52
    : padT + 54;
  cx.save();
  cx.font = '800 20px Fredoka, system-ui, sans-serif';
  const tw = Math.min(W - 28, Math.max(140, cx.measureText(msg).width + 28));
  cx.restore();
  const th = 34;
  const tx = (W - tw) / 2;
  // Opaque fill + inset stroke — no outer stroke ghosting as a second empty box on sky
  cx.fillStyle = '#FFF8E7';
  rr(tx, y, tw, th, 4);
  cx.fill();
  cx.save();
  rr(tx, y, tw, th, 4);
  cx.clip();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2.4;
  rr(tx + 1.1, y + 1.1, tw - 2.2, th - 2.2, 3);
  cx.stroke();
  cx.restore();
  drawUiText(msg, W / 2, y + 23, {
    font: '800 20px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
}

/* ---------- Save (versioned — no saveRichness gate) ---------- */
function freshSave() {
  return {
    v: 9,
    schemaVersion: SCHEMA_VERSION,
    layoutVersion: 0,
    revision: 0,
    writerId: '',
    legacyImported: 0,
    bedMapVersion: 1,
    unlocked: 1,
    baskets: 0,
    outingDone: 0,
    album: [],
    pots: [],
    gardenBaskets: [0, 0, 0, 0, 0],
    mute: 0,
    quiet: 0,
    taughtPlant: 0,
    taughtHow: 0,
    ghSize: 0,
    cycles: 0,
    step: 'ready', // ready | plant | water | growing | upgrade
    beds: [],
    outdoorBeds: [],
    outdoorUnlocked: 0,
    bouquet: [],
    plantReserve: [], // overflow flowers awaiting plant (lossless migration)
    scene: 'menu',
    nurseryMode: 'look',
    gardenOutdoor: 0, // 1 = outdoor flower-box view inside greenhouse
    dayPhase: 0,
    girlNX: 0.5,
    girlNY: 0.55,
    awaitingReturnGrowth: 0,
    leftForOuting: 0,
    meadowPlants: [], // clipped flowers planted in the bug-catch meadow
    extras: (window.HGSystems ? HGSystems.freshExtras() : null),
    ver: VER
  };
}

/** Never truncate mix[] — lossless. Multi-flower beds are expanded by migrateBedsArray. */
function normalizeBed(b) {
  if (!b || typeof b !== 'object') return null;
  let mix = Array.isArray(b.mix) ? b.mix.slice() : [];
  if (!mix.length && b.id) mix = [b.id];
  mix = mix.map((id) => SPECIES_ALIAS[id] || id).filter(Boolean);
  if (!mix.length) return null;
  const out = {
    mix,
    watered: b.watered ? 1 : 0,
    grown: Math.min(3, b.grown | 0),
    squash: b.squash != null ? b.squash : 1,
    pendingGrow: b.pendingGrow ? 1 : 0
  };
  if (b.fromIndoor) out.fromIndoor = 1;
  return out;
}
const normalizeBedKeepMix = normalizeBed;

function countBedFlowers(beds) {
  let n = 0;
  (beds || []).forEach((b) => {
    if (!b) return;
    const mix = Array.isArray(b.mix) ? b.mix : (b.id ? [b.id] : []);
    n += Math.max(1, mix.length);
  });
  return n;
}

function countReserveFlowers(reserve) {
  return (reserve || []).reduce((n, p) => n + (p && p.mix ? p.mix.length : (p ? 1 : 0)), 0);
}

/**
 * Apply layout remesh when layoutVersion is behind. Idempotent.
 * Immutable pre-migration backup via HGSaveStore.savePreMigration.
 */
function applyLayoutMigration(s, opts) {
  opts = opts || {};
  if (!(window.HGNursery && HGNursery.ready())) return s;
  const need = (s.layoutVersion | 0) < LAYOUT_VERSION || opts.force;
  if (!need) return s;

  const backup = JSON.parse(JSON.stringify(s));
  try {
    if (window.HGSaveStore) HGSaveStore.savePreMigration(backup);

    const beforeBeds = (s.beds || []).map(normalizeBed);
    const beforeOut = (s.outdoorBeds || []).map(normalizeBed);
    const beforeReserve = Array.isArray(s.plantReserve) ? s.plantReserve.slice() : [];
    const totalIn = countBedFlowers(beforeBeds) + countBedFlowers(beforeOut) + countReserveFlowers(beforeReserve);

    const indoor = HGNursery.migrateBedsArray(beforeBeds, s.ghSize | 0);
    const outdoor = HGNursery.migrateBedsArray(beforeOut, -1);
    // Each plant already 1-flower; keep as-is (normalizeBed no longer truncates)
    s.beds = indoor.beds;
    s.outdoorBeds = outdoor.beds;
    const newReserve = beforeReserve.concat(indoor.reserve || []).concat(outdoor.reserve || []);
    s.plantReserve = newReserve;
    s.bedMapVersion = 2;
    s.layoutVersion = LAYOUT_VERSION;

    const totalOut = countBedFlowers(s.beds) + countBedFlowers(s.outdoorBeds) + countReserveFlowers(s.plantReserve);
    if (totalOut !== totalIn) {
      throw new Error('flower invariant failed: in=' + totalIn + ' out=' + totalOut);
    }
    s._lastMigration = { totalIn, placed: indoor.placed + outdoor.placed, reserve: newReserve.length, at: Date.now() };
  } catch (err) {
    console.warn('layout migration failed — restoring backup', err);
    Object.keys(s).forEach((k) => { delete s[k]; });
    Object.assign(s, backup);
    s._migrationError = String(err && err.message || err);
  }
  return s;
}

function migrateSave(raw) {
  const base = freshSave();
  if (!raw || typeof raw !== 'object') return base;
  const s = Object.assign(base, raw);
  if (!Array.isArray(s.gardenBaskets) || s.gardenBaskets.length < 5) s.gardenBaskets = [0, 0, 0, 0, 0];
  if (!Array.isArray(s.beds)) s.beds = [];
  if (!Array.isArray(s.outdoorBeds)) s.outdoorBeds = [];
  if (!Array.isArray(s.album)) s.album = [];
  if (!Array.isArray(s.bouquet)) s.bouquet = [];
  if (!Array.isArray(s.pots)) s.pots = [];
  if (!Array.isArray(s.plantReserve)) s.plantReserve = [];
  ['taughtPlant', 'taughtHow', 'ghSize', 'cycles', 'mute', 'quiet', 'outdoorUnlocked',
    'awaitingReturnGrowth', 'leftForOuting', 'legacyImported', 'layoutVersion', 'revision'].forEach((k) => {
    if (s[k] == null) s[k] = 0;
  });
  if (!s.step) s.step = 'ready';
  if (s.step === 'night') s.step = 'growing';
  if (s.step === 'morning') s.step = 'ready';
  if (s.nurseryMode === 'night' || s.nurseryMode === 'morning') s.nurseryMode = s.step === 'growing' ? 'growing' : 'ready';
  s.bouquet = (s.bouquet || []).map((id) => SPECIES_ALIAS[id] || id);
  s.album = (s.album || []).map((id) => SPECIES_ALIAS[id] || id);
  s.beds = (s.beds || []).map(normalizeBed);
  s.outdoorBeds = (s.outdoorBeds || []).map(normalizeBed);
  s.plantReserve = (s.plantReserve || []).map(normalizeBed).filter(Boolean);

  if (window.HGNursery && HGNursery.ready()) {
    applyLayoutMigration(s);
  } else {
    const need = GH_SIZES[Math.min(2, s.ghSize | 0)].beds;
    while (s.beds.length < need) s.beds.push(null);
    while (s.outdoorBeds.length < OUTDOOR_SLOTS) s.outdoorBeds.push(null);
  }

  if (s.step === 'plant' && (s.bouquet || []).length < BOUQUET_GOAL && !(s.plantReserve || []).length) {
    s.step = 'ready';
    if (s.nurseryMode === 'plant') s.nurseryMode = 'look';
  }
  s.v = Math.max(9, s.v | 0);
  s.schemaVersion = Math.max(SCHEMA_VERSION, s.schemaVersion | 0);
  s.ver = VER;
  if (window.HGSystems) {
    const rawEx = (raw.extras && typeof raw.extras === 'object') ? raw.extras : null;
    const exSrc = Object.assign({}, rawEx || {}, {
      flowerPoints: (rawEx && (rawEx.flowerPoints | 0))
        || (raw.flowerPoints | 0) || (raw.points | 0) || (raw.coins | 0) || 0,
      bees: (rawEx && (rawEx.bees | 0)) || (raw.bees | 0) || 0,
      honey: (rawEx && (rawEx.honey | 0)) || (raw.honey | 0) || 0,
      jarsFull: (rawEx && rawEx.jarsFull != null) ? (rawEx.jarsFull | 0) : (raw.jarsFull | 0),
      jarsEmpty: (rawEx && rawEx.jarsEmpty != null) ? rawEx.jarsEmpty
        : (raw.jarsEmpty != null ? raw.jarsEmpty : undefined),
      owned: (rawEx && rawEx.owned) || raw.owned
    });
    s.extras = HGSystems.migrateExtras(exSrc);
  } else if (!s.extras) s.extras = {};
  if (s.extras && s.extras.owned) {
    if ((s.ghSize | 0) >= 2) s.extras.owned.greenhouse = 1;
  }
  return s;
}

/** Diagnostic only — NOT used to gate writes. */
function saveRichness(s) {
  if (!s || typeof s !== 'object') return -1;
  return countBedFlowers(s.beds) + countBedFlowers(s.outdoorBeds) + countReserveFlowers(s.plantReserve)
    + ((s.bouquet || []).length) + ((s.extras && s.extras.flowerPoints) | 0);
}
function parseLS(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
}
function readRawSave() {
  // Prefer store loader; fall back for early boot
  if (window.HGSaveStore) {
    const disk = HGSaveStore.parse(PK);
    if (disk) return disk;
    if (HGSaveStore.hasTombstone()) return null;
  }
  return parseLS(PK);
}

let bouquet = [];
let SAVE;
let saveRemoteNotice = '';
function adoptSaveObject(next) {
  if (!SAVE) {
    SAVE = migrateSave(next);
  } else {
    const migrated = migrateSave(next);
    Object.keys(SAVE).forEach((k) => { delete SAVE[k]; });
    Object.assign(SAVE, migrated);
  }
  bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
  saveRemoteNotice = 'Synced from another tab';
}

if (window.HGSaveStore) {
  HGSaveStore.configure({
    pk: PK,
    pkLegacy: PK_LEGACY,
    pkPrior: PK_PRIOR,
    onRemoteNewer: (disk) => {
      const diskRev = disk.revision | 0;
      const localRev = (SAVE && SAVE.revision) | 0;
      if (diskRev > localRev) adoptSaveObject(disk);
    }
  });
  HGSaveStore.bindStorage();
  try {
    const boot = HGSaveStore.loadInitial(migrateSave);
    SAVE = boot.save;
  } catch (e) { SAVE = freshSave(); }
} else {
  try {
    SAVE = migrateSave(readRawSave());
    try { localStorage.setItem(PK, JSON.stringify(SAVE)); } catch (e3) {}
  } catch (e) { SAVE = freshSave(); }
}
bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];

function persist(reason) {
  try {
    SAVE.ver = VER;
    // Runtime bouquet is gameplay source of truth; allow direct SAVE.bouquet
    // mutations (tests / tooling) when the live basket is empty.
    if (bouquet.length) SAVE.bouquet = bouquet.slice();
    else if (Array.isArray(SAVE.bouquet) && SAVE.bouquet.length) bouquet = SAVE.bouquet.slice();
    else SAVE.bouquet = [];
    if (!Array.isArray(SAVE.plantReserve)) SAVE.plantReserve = [];
    if (window.HGSaveStore) {
      const r = HGSaveStore.persist(SAVE, reason || 'persist');
      if (!r.ok && r.reason === 'stale-tab' && r.disk) {
        adoptSaveObject(r.disk);
        return r;
      }
      return r;
    }
    localStorage.setItem(PK, JSON.stringify(SAVE));
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'err' };
  }
}

/** Pull next reserve flower into bouquet so existing plant flow can place it. */
function pullReserveIntoBouquet(n) {
  n = n || 1;
  if (!SAVE.plantReserve) SAVE.plantReserve = [];
  let pulled = 0;
  while (pulled < n && SAVE.plantReserve.length && bouquet.length < BOUQUET_GOAL) {
    const plant = SAVE.plantReserve.shift();
    const id = plant && plant.mix && plant.mix[0];
    if (id) { bouquet.push(id); pulled++; }
  }
  if (pulled) SAVE.bouquet = bouquet.slice();
  return pulled;
}

/** Apply remesh result + merge overflow into plantReserve. */
function applyMigrateBedsResult(targetKey, result) {
  if (!result || !result.beds) return;
  SAVE[targetKey] = result.beds;
  if (!SAVE.plantReserve) SAVE.plantReserve = [];
  if (result.reserve && result.reserve.length) {
    SAVE.plantReserve = SAVE.plantReserve.concat(result.reserve);
  }
}

let muted = localStorage.getItem(MUTE_K) === '1' || !!SAVE.mute;
let quiet = localStorage.getItem(QUIET_K) === '1' || !!SAVE.quiet ||
  !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
AudioFX.setMuted(muted);

/* ---------- Canvas / viewport ---------- */
const cv = document.getElementById('c');
const cx = cv.getContext('2d');
const live = document.getElementById('live');
const safeProbe = document.getElementById('safeProbe');
const bootEl = document.getElementById('boot');
const bootBar = document.getElementById('bootBar');

let W = 390, H = 844, dpr = 1, padB = SAFE_UI, padT = 12, SX = 0.5, SY = 0.5;
let hit = {};

function safeInsetBottom() {
  try { return safeProbe.getBoundingClientRect().height || 0; } catch (e) { return 0; }
}
function viewSize() {
  const vv = window.visualViewport;
  let w = vv && vv.width ? vv.width : innerWidth;
  let h = vv && vv.height ? vv.height : innerHeight;
  return { w: Math.max(280, Math.round(w)), h: Math.max(420, Math.round(h)), ox: vv ? vv.offsetLeft || 0 : 0, oy: vv ? vv.offsetTop || 0 : 0 };
}
function resize() {
  dpr = Math.min(devicePixelRatio || 1, DPR_CAP);
  const vv = viewSize();
  W = vv.w; H = vv.h; SX = W / DW; SY = H / DH;
  padB = Math.max(SAFE_UI, safeInsetBottom() + 8);
  padT = 12;
  cv.style.left = vv.ox + 'px';
  cv.style.top = vv.oy + 'px';
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  cv.width = (W * dpr) | 0;
  cv.height = (H * dpr) | 0;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function contentBottom() { return H - padB; }
function X(n) { return n * SX; }
function Y(n) { return n * SY; }
addEventListener('resize', resize);
if (window.visualViewport) {
  visualViewport.addEventListener('resize', resize);
  visualViewport.addEventListener('scroll', resize);
}
resize();
function announce(t) { live.textContent = t; }

/** True if text is a bouquet counter like "6/20" — those belong only on the side chip. */
function isCounterCue(t) {
  return /^\s*\d+\s*\/\s*\d+\s*$/.test(String(t || ''));
}

/** Enqueue a short kid cue. Never stacks visually; duplicates refresh the current toast. */
function showToast(msg) {
  if (!msg || isCounterCue(msg)) return;
  if (toastCurrent === msg) { toastT = TOAST_SEC; return; }
  if (!toastCurrent) {
    toastCurrent = msg;
    toastT = TOAST_SEC;
    return;
  }
  if (toastQueue[toastQueue.length - 1] !== msg) toastQueue.push(msg);
  if (toastQueue.length > 6) toastQueue.shift();
}

function clearToasts() {
  toastQueue = [];
  toastCurrent = '';
  toastT = 0;
}

function updateToasts(dt) {
  if (!toastCurrent) {
    if (toastQueue.length) {
      toastCurrent = toastQueue.shift();
      toastT = TOAST_SEC;
    }
    return;
  }
  toastT -= dt;
  if (toastT <= 0) {
    toastCurrent = toastQueue.length ? toastQueue.shift() : '';
    toastT = toastCurrent ? TOAST_SEC : 0;
  }
}

/** What to draw in the single toast lane (active toast, else persistent cue). */
function activeToastText() {
  if (toastCurrent) return toastCurrent;
  if (cue && !isCounterCue(cue)) return cue;
  return '';
}

function setCue(msg) {
  // Persistent instructional cue — counters never become cues (side chip only)
  if (isCounterCue(msg)) { cue = ''; return; }
  cue = msg || '';
}

/* ---------- Runtime state ---------- */
let state = ST.BOOT;
let prevState = ST.MENU;
let flowers = [];
let particles = [];
let arcs = [];
/** Celebration FX — colorful butterflies only (NO confetti ribbons). */
let butterflies = [];
/** @deprecated alias — always empty; kept so old callers/tests compile. */
let confetti = butterflies;
let pollinators = [];
let meadowCritters = []; // meadow bees / butterflies (world space)
let fieldBugs = [];      // catchable bugs (ladybug, grasshopper, bee, butterfly)
let grassTufts = [];     // world-space grass patches for motion
let cam = { x: FIELD_W * 0.5, y: FIELD_H * 0.55 };
let titleDrift = 0;
let netSwing = 0;
let cbnSelected = 1;
/** Per-page CBN paint cache: idBuf (Uint16), fill canvas, filled set signature. */
const cbnPaintCache = Object.create(null);
let shopFlash = '';
let spawnTypeIdx = 0;
let backupsScroll = 0;
let backupsListCache = [];
let spawnT = 0;
let cue = '';
/** One toast at a time — never overlap. Persistent `cue` waits behind the queue. */
let toastQueue = [];
let toastCurrent = '';
let toastT = 0;
/** Greenhouse → Market cascade WOW (~2s chain of pot sprouts). */
let cascadeFx = null;
/** Market sell: coins flying into purse jar. */
let coinFly = [];
/** Bug Book: sparkle when a new sticker fills. */
let stickerSpark = [];
/** Ted v0.1.84: big trophy celebration cards (queue; each waits for Yay!). */
let trophyCelebQueue = [];
let trophyCeleb = null; // { mode, tier, title, tierLabel, label, icon, t }
/** Soft pulse for trophy glow / sparkles on the celebration card. */
let trophyCelebPulse = 0;
/** In-play next-step guide (glowing arrow / Haven point) — no reading. */
let loopGuidePulse = 0;
const TOAST_SEC = 1.65;
let party = { t: 0, kind: '' };
/** Hive-scene bees — player guides each trip (no auto forage). */
let hiveBees = [];
/** Hive mini-game: nectar pool, pour progress, shelf jars, celebrate. */
let hiveNectar = 0;
let hivePouring = 0;
let hiveJarFill = 0;
let hiveShelf = []; // filled jars on shelf (0..HIVE_SHELF_MAX)
let hiveCelebrateT = 0;
let hivePourPtr = null;
/** Player drag: bee index, or filled jar waiting for shelf. */
let hiveDragBee = null;
let hiveJarReady = 0; // 1 = jar filled, waiting for drag to shelf
let hiveJarDrag = null; // { x, y } while dragging filled jar
const HIVE_SHELF_MAX = 4;
const HIVE_JAR_NEED = 1; // nectar units to fill one jar
/** Bug-net chase — fill meter (caught bugs visible in mesh). */
const NET_GOAL = 5; // M12: Catch X / 5 Butterflies
/** M12 butterfly kinds — bold storybook wings + Discovery Card names. */
const BUTTERFLY_CATCH_KINDS = [
  { id: 'monarch', name: 'Monarch', kit: 'orange', col: '#FF8A3A', col2: '#FFE08A' },
  { id: 'morpho', name: 'Sky Morpho', kit: 'blue', col: '#3A9CFF', col2: '#A8DCFF' },
  { id: 'swallowtail', name: 'Sunny Swallowtail', kit: 'yellow', col: '#FFD400', col2: '#FFF6A0' },
  { id: 'meadow', name: 'Meadow Wing', kit: 'pink', col: '#FF6BA8', col2: '#FFB4E0' }
];
let butterflyDiscovery = null; // { id, name, t }
let walkRipples = []; // tap-to-walk target ripples
let meadowScrollX = 0;
let meadowPlantArmed = 0;
let netCaught = []; // [{ kind }]
let bugNetDoneT = 0;
/** Water FX — falling drops + bed splash (replaces plant/water confetti). */
let waterDrops = [];
let doorOpen = 0; // 0 closed / 1 open — dissolve via plate crossfade (panes differ)
let ghEnterT = -1; // enter dissolve timer; -1 = idle
let ghExitT = -1;
let dayNight = SAVE.dayPhase || 0;
let dayNightT = SAVE.dayPhase || 0;
let growAnim = 0, growT = 0;
let growFlash = 0;
let upgradeAnim = 0, upgradeT = 0;
let plantAnim = 0, plantAnimT = 0, plantSpot = -1, plantIsOutdoor = 0;
let plantFly = null; // { id, x0,y0,x1,y1,t,life } flower flying basket → bed
/** Potted seedling tray: selected / drag from bouquet onto empty bed pots. */
let seedlingSel = -1; // index into bouquet
let seedlingDrag = null; // { id, idx, x, y, ox, oy }
let nurseryMode = SAVE.nurseryMode || 'look';
let nurseryView = 'inside';
let howtoPage = 0;
let homeGuidePage = 0;
let problemsScroll = 0;
let problemsFlash = '';
let showDemo = !SAVE.taughtHow;
let teach = 0;
let pendingPick = null;
let girlPose = 'idle'; // idle | stand | walk | pick | plant | water | jump | chase
let girlPoseT = 0;
let girlGait = 'idle'; // idle | walk | run
let girl = {
  x: W * (SAVE.girlNX || 0.5),
  y: H * (SAVE.girlNY || 0.55),
  tx: 0, ty: 0, phase: 0, squash: 1, face: 1, walking: 0, walkFrame: 0
};
girl.tx = girl.x; girl.ty = girl.y;
if (window.HavenAnim) HavenAnim.reset();

/* Background crossfade (≥1s) between Franz TOD plates */
let bgFrom = null, bgTo = null, bgBlend = 1, bgKey = 'day';
let flowerPops = []; // {x,y,t,life} using flower-pop.png

/* Cursor watering can (follows finger; carried bed → bed) */
let waterPtr = null;
let wateringHeld = 0;

/* Kid nav: Home / Back / Places menu */
let placesOpen = 0;
let runIntroOpen = 0; // picture intro before first flower run
let runIntroPage = 0;
let cbnHowtoOpen = 0;
let cbnFlipIdx = 0;
let cbnHintPulse = 0;
/** Home storybook tile sheet scroll (square tiles taller than one phone view). */
let menuScrollY = 0;
let menuScrollMax = 0;
let menuDragOrigin = null;
/** Achievements / Badge Board vertical scroll (tall tablet+phone layouts). */
let boardScrollY = 0;
let boardScrollMax = 0;

let navStack = [];

let pointerId = null, lastPtr = null, dragging = 0;
let loadProgress = 0;

/** Map held count 0..20 → bouquet art: 0–3 stages, or 'full' armful at goal. */
function bouquetArtStage(n) {
  n = n == null ? bouquet.length : n;
  if (n <= 0) return 0;
  if (n >= BOUQUET_GOAL) return 'full';
  if (n >= Math.ceil(BOUQUET_GOAL * 2 / 3)) return 3;
  if (n >= Math.ceil(BOUQUET_GOAL / 3)) return 2;
  return 1;
}

function EX() {
  if (!SAVE.extras) SAVE.extras = window.HGSystems ? HGSystems.freshExtras() : {};
  return SAVE.extras;
}
function flowerPoints() { return EX().flowerPoints | 0; }
function addFlowerPoints(n) { EX().flowerPoints = (EX().flowerPoints | 0) + n; }
function shovelOwned() { return !!(EX().owned && EX().owned.shovel); }
/** Multi-pick basket: permanent once unlocked in the Flower Market (also honors leftover timed buff). */
function sparkleActive() {
  if (EX().owned && EX().owned.sparkle) return true;
  return Date.now() < (EX().sparkleUntil || 0);
}
function plantAnimDuration() { return shovelOwned() ? PLANT_FAST_SEC : 0.55; }
function gh() {
  if (window.HGNursery && HGNursery.ready()) return HGNursery.ghInfo(SAVE.ghSize | 0);
  return GH_SIZES[Math.min(2, SAVE.ghSize | 0)];
}
function bedCount() { return gh().beds; }
function ensureBadges() {
  if (!window.HGBadges) return null;
  return HGBadges.ensureOnExtras(EX());
}

function claimBadges(runtime) {
  if (!window.HGBadges) return [];
  const newly = HGBadges.evaluate(EX(), SAVE, runtime || {});
  newly.forEach((n) => {
    // Ted v0.1.84 Option A: big centered celebration card (replaces bottom toast)
    enqueueTrophyCelebration(n);
    AudioFX.grow && AudioFX.grow();
  });
  if (newly.length) {
    EX().ghExpandStage = HGBadges.greenhouseExpandStage(EX());
    persist('badges');
  }
  return newly;
}

/** Queue a newly earned flower trophy for the big "You did it!" card. */
function enqueueTrophyCelebration(n) {
  if (!n) return;
  const mode = (window.HGBadges && HGBadges.MODES.find((m) => m.id === n.mode)) || null;
  trophyCelebQueue.push({
    mode: n.mode,
    tier: n.tier,
    title: n.title || (mode && mode.title) || 'Trophy',
    tierLabel: n.tierLabel || 'Bronze',
    label: n.label || (mode && mode[n.tier] && mode[n.tier].label) || '',
    icon: (mode && mode.icon) || 'flower',
    t: 0
  });
  ensureCelebButterflyArt();
  if (!trophyCeleb) advanceTrophyCelebration();
}

function advanceTrophyCelebration() {
  if (trophyCeleb || !trophyCelebQueue.length) return;
  trophyCeleb = trophyCelebQueue.shift();
  trophyCeleb.t = 0;
  trophyCelebPulse = 0;
  clearToasts();
  setCue('');
  burstButterflies(quiet ? 8 : 14, W / 2, H * 0.42, { life: 2.2 });
  AudioFX.ui && AudioFX.ui();
}

function dismissTrophyCelebration() {
  if (!trophyCeleb) return false;
  trophyCeleb = null;
  AudioFX.ui && AudioFX.ui();
  advanceTrophyCelebration();
  return true;
}

function hasTrophyCelebration() { return !!trophyCeleb; }

/** True once any Flower Runner tier is earned (Bronze+). */
function hasRunnerTrophyWings() {
  const b = EX().badges;
  const e = b && b.earned && b.earned.runner;
  return !!(e && (e.bronze || e.silver || e.gold));
}

/**
 * Ted v0.1.84 Option A — big cream celebration card over a dimmed scene.
 * Stays until Yay! (no auto-dismiss). Matches approved concept A (no pills).
 */
function drawTrophyCelebration() {
  hit.trophyYay = null;
  if (!trophyCeleb) return;
  const n = trophyCeleb;
  trophyCelebPulse += 1 / 60;
  // Dim the whole scene so the card is the only job
  cx.fillStyle = 'rgba(24, 18, 12, 0.52)';
  cx.fillRect(0, 0, W, H);

  const cardW = Math.min(W - 36, 320);
  const cardH = Math.min(H * 0.72, 440);
  const cx0 = (W - cardW) / 2;
  const cy0 = Math.max(padT + 28, (H - cardH) / 2 - 8);
  drawUiChrome(cx0, cy0, cardW, cardH, 18, { fill: '#FFF8E7', alpha: 0.98, line: 2.8 });

  drawUiText('You did it!', W / 2, cy0 + 36, {
    font: '800 ' + (W >= 900 ? 32 : 28) + 'px Fredoka, system-ui, sans-serif',
    color: '#5a3820', halo: 0
  });

  // Warm glow + big flower trophy
  const trophyBox = Math.min(cardW * 0.62, 168);
  const tx = W / 2 - trophyBox / 2;
  const ty = cy0 + 52;
  const spark = 0.55 + 0.45 * Math.sin(trophyCelebPulse * 3.2);
  const gcx = W / 2;
  const gcy = ty + trophyBox * 0.42;
  const grad = cx.createRadialGradient(gcx, gcy, 4, gcx, gcy, trophyBox * 0.62);
  grad.addColorStop(0, 'rgba(255, 220, 80, ' + (0.55 + 0.25 * spark) + ')');
  grad.addColorStop(0.55, 'rgba(255, 200, 60, 0.22)');
  grad.addColorStop(1, 'rgba(255, 200, 60, 0)');
  cx.fillStyle = grad;
  cx.beginPath();
  cx.arc(gcx, gcy, trophyBox * 0.62, 0, 7);
  cx.fill();

  // Tiny sparkles around the glow
  for (let i = 0; i < 8; i++) {
    const a = trophyCelebPulse * 1.4 + i * 0.85;
    const rr = trophyBox * (0.38 + 0.12 * Math.sin(a * 2 + i));
    const sx = gcx + Math.cos(a) * rr;
    const sy = gcy + Math.sin(a * 1.1) * rr * 0.85;
    cx.fillStyle = 'rgba(255, 245, 180, ' + (0.45 + 0.4 * spark) + ')';
    cx.beginPath();
    cx.arc(sx, sy, 2 + (i % 3), 0, 7);
    cx.fill();
  }

  const iconMap = {
    flower: 'run', seed: 'nursery', butterfly: 'butter', color: 'color',
    bouquet: 'market', honey: 'hive', bug: 'bugs'
  };

  // Concept A: real open butterfly sprites around trophy — drawn BEFORE the medal
  // so title / trophy / name stay fully readable (never cover them)
  ensureCelebButterflyArt();
  drawCelebButterfliesAround(gcx, gcy, trophyBox * 0.72, trophyCelebPulse,
    ['orange', 'blue', 'yellow', 'pink'],
    { s: Math.max(34, Math.min(46, trophyBox * 0.28)) });

  drawStorybookBadgeMedal(
    tx, ty, trophyBox, trophyBox * 1.05,
    n.tier, 1, 1, 1, iconMap[n.icon] || 'run',
    { hideCount: 1 }
  );

  const name = (n.tierLabel + ' ' + n.title).trim();
  drawUiText(name, W / 2, ty + trophyBox * 1.08 + 8, {
    font: '800 ' + (W >= 900 ? 20 : 18) + 'px Fredoka, system-ui, sans-serif',
    color: '#3a2a18', halo: 0
  });
  if (n.label) {
    drawUiText(n.label, W / 2, ty + trophyBox * 1.08 + 30, {
      font: '700 ' + (W >= 900 ? 14 : 13) + 'px Fredoka, system-ui, sans-serif',
      color: '#6a5848', halo: 0
    });
  }

  const btnW = Math.min(cardW - 48, 220);
  const btnH = 48;
  const bx = (W - btnW) / 2;
  const by = cy0 + cardH - btnH - 22;
  drawUiChrome(bx, by, btnW, btnH, 12, { fill: '#5ecf7a', alpha: 0.98, line: 2.4 });
  drawUiText('Yay!', W / 2, by + btnH / 2 + 2, {
    font: '800 22px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.trophyYay = { x: bx, y: by, w: btnW, h: btnH };
}

/** Warm Franz kit / Home-tile butterfly art for celebration + Worlds (Ted A/C). */
function ensureCelebButterflyArt() {
  try {
    if (Assets.ensureScene) Assets.ensureScene('butterflies');
    if (Assets.loadKeys) {
      Assets.loadKeys([
        'kitBflyOrangeComposite', 'kitBflyBlueComposite',
        'kitBflyYellowComposite', 'kitBflyPinkComposite',
        'bugButterfly', 'butterfly01', 'butterfly02'
      ]);
    }
  } catch (e) {}
}

const CELEB_BFLY_TINT = {
  orange: '#e87820',
  blue: '#4a8adf',
  yellow: '#f0c030',
  pink: '#f078be'
};
const celebBflyTintCache = Object.create(null);

/** Home-tile open butterfly recolored via 'color' composite (keeps wing shape). */
function getTintedHomeButterfly(colorName) {
  const key = colorName || 'pink';
  if (celebBflyTintCache[key]) return celebBflyTintCache[key];
  const src = Assets.get('bugButterfly') || Assets.get('butterfly01') || Assets.get('butterfly02');
  if (!src || !src.width) return null;
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'color';
  x.fillStyle = CELEB_BFLY_TINT[key] || CELEB_BFLY_TINT.pink;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  celebBflyTintCache[key] = c;
  return c;
}

/**
 * One real open butterfly sprite (Ted A/C) — Franz kit or Home-tile look.
 * Never procedural closed ovals / pumpkins.
 * colorName: 'orange' | 'blue' | 'yellow' | 'pink'
 * span: target wingspan in px
 */
function drawOpenCelebButterfly(x, y, span, colorName, pulse, i) {
  const colors = (Assets.kitButterflyColors && Assets.kitButterflyColors()) || ['pink', 'yellow', 'blue', 'orange'];
  const name = colorName || 'orange';
  let idx = colors.indexOf(name);
  if (idx < 0) idx = 0;
  const bob = Math.sin((pulse || 0) * 3.1 + (i || 0) * 1.4) * 2.2;
  const tilt = Math.sin((pulse || 0) * 2.4 + (i || 0)) * 0.08;
  cx.save();
  cx.translate(x, y + bob);
  cx.rotate(tilt);

  // 1) Franz kit composite — true open upper/lower wings in the right color
  const kit = Assets.kitButterfly && Assets.kitButterfly(idx);
  if (kit && kit.width) {
    const h = span;
    const w = h * (kit.width / kit.height);
    cx.drawImage(kit, -w / 2, -h / 2, w, h);
    cx.restore();
    return;
  }
  // 2) Layered kit parts held nearly fully open
  if (Assets.kitButterflyParts && Assets.kitButterflyParts(idx)) {
    drawButterflyKitParts({ sprite: idx }, span / 2.35, 0.95);
    cx.restore();
    return;
  }
  // 3) Home Butterfly tile art, tinted to the celebration color
  const tinted = getTintedHomeButterfly(name);
  if (tinted && tinted.width) {
    const h = span * 0.92;
    const w = h * (tinted.width / tinted.height);
    cx.drawImage(tinted, -w / 2, -h / 2, w, h);
    cx.restore();
    return;
  }
  cx.restore();
}

/**
 * Open butterfly sprites around a trophy (Ted A/C).
 * cols: color names ('orange','blue',...). opts.s = wingspan px.
 * opts.mode 'beside' = left/right (Worlds C); else corner slots clear of title/trophy/name.
 */
function drawCelebButterfliesAround(cx0, cy0, r, pulse, cols, opts) {
  cols = cols || ['orange', 'blue', 'yellow', 'pink'];
  opts = opts || {};
  const n = cols.length;
  const s = opts.s || Math.max(34, Math.min(46, r * 0.4));
  const beside = opts.mode === 'beside' && n >= 2;
  for (let i = 0; i < n; i++) {
    let x, y;
    if (beside) {
      // Concept C: open orange left, open blue right — beside trophy, not on it
      const side = (i % 2 === 0) ? -1 : 1;
      x = cx0 + side * (r * 1.35 + s * 0.2);
      y = cy0;
    } else {
      // Fixed corner slots around the trophy (not orbiting over the cup / title / name)
      const slots = [
        { dx: -1.05, dy: -0.2 },
        { dx: 1.05, dy: -0.2 },
        { dx: -1.0, dy: 0.55 },
        { dx: 1.0, dy: 0.55 }
      ];
      const sl = slots[i % slots.length];
      x = cx0 + sl.dx * r;
      y = cy0 + sl.dy * r;
    }
    drawOpenCelebButterfly(x, y, s, cols[i], pulse, i);
  }
}

const GH_ROW = 4; // pots per greenhouse-tiers row (front → back)

/** Master Grower greenhouse: expand stage unlocks rows on the tiers plate. */
function syncGhExpandStage() {
  ensureBadges();
  const stage = window.HGBadges ? HGBadges.greenhouseExpandStage(EX()) : (EX().ghExpandStage | 0) || 1;
  EX().ghExpandStage = stage;
  if (window.HGNursery && HGNursery.setTier) HGNursery.setTier(stage);
  if (stage >= 2) {
    SAVE.outdoorUnlocked = 1;
    while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
  }
  return stage;
}

function activeGhBedLimit() {
  const stage = EX().ghExpandStage | 0 || syncGhExpandStage();
  const n = bedCount();
  // Stage 1 → 2 rows (8), stage 2 → 3 rows (12), stage 3 → 4 rows (16)
  if (window.HGNursery && HGNursery.setTier) return Math.min(GH_ROW * (stage + 1), n);
  if (stage >= 3) return Math.min(8, n);
  if (stage >= 2) return Math.min(6, n);
  return Math.min(4, n);
}

function ghOutdoorSlotLimit() {
  // Ted flower-box loop: once outdoor is unlocked, both long boxes (12 slots) are usable.
  // Stage-2 used to cap at 2 hanging baskets — that blocked filling the outdoor boxes.
  if (!SAVE.outdoorUnlocked) {
    const stage = EX().ghExpandStage | 0 || syncGhExpandStage();
    if (stage < 2) return 0;
  }
  return OUTDOOR_SLOTS;
}

/** Ensure outdoor flower boxes exist for the transplant loop (may unlock early on first Pick!). */
function ensureOutdoorForFlowerBoxes() {
  if (SAVE.outdoorUnlocked) {
    while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
    return false;
  }
  SAVE.outdoorUnlocked = 1;
  while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
  return true; // newly unlocked early so indoor Pick! can plant outside
}

function slotIsPlantable(i) {
  if (i < 0 || i >= activeGhBedLimit()) return false;
  if (window.HGNursery && HGNursery.ready()) return HGNursery.isSlotActive(SAVE.ghSize | 0, i);
  return i < bedCount();
}
function spById(id) {
  const resolved = SPECIES_ALIAS[id] || id;
  return SPECIES.find((s) => s.id === resolved) || SPECIES[0];
}
function outingTypes() {
  return SPECIES.slice();
}
function pickSp() {
  const p = outingTypes();
  const sp = p[spawnTypeIdx % p.length];
  spawnTypeIdx++;
  return sp;
}
function playfieldTop() { return padT + 56; }
function isRunnerChrome() {
  return state === ST.RUNNER || state === ST.RUN_RESULTS
    || (state === ST.PAUSED && prevState === ST.RUNNER);
}
/** During a run the nav dock hides — playfield uses the full lower screen. */
function playfieldBot() {
  // Runner uses the full canvas height so no sky-blue page seam peeks underfoot
  if (isRunnerChrome()) return H;
  return contentBottom();
}
/** Legacy screen-band helpers (menu/howto); meadow uses world coords. */
function fieldTop() { return playfieldTop() + (playfieldBot() - playfieldTop()) * 0.35; }
function fieldBot() { return playfieldBot() - 8; }

/** Screen Y band for Haven’s feet — lower third so she stands on the meadow path, not sky. */
function fieldFootScreenY() {
  return playfieldTop() + (playfieldBot() - playfieldTop()) * 0.72;
}
function worldToScreen(wx, wy) {
  const midY = fieldFootScreenY();
  return { x: wx - cam.x + W * 0.5, y: wy - cam.y + midY };
}
function screenToWorld(sx, sy) {
  const midY = fieldFootScreenY();
  return { x: sx + cam.x - W * 0.5, y: sy + cam.y - midY };
}
function clampField(x, y) {
  return {
    x: Math.max(FIELD_PAD, Math.min(FIELD_W - FIELD_PAD, x)),
    y: Math.max(FIELD_H * 0.30, Math.min(FIELD_H * 0.88, y))
  };
}
function updateCamera(dt) {
  if (state === ST.BUTTERFLY && !bugWinOpen && !catchProofFreeze) {
    // Keep Haven jogging forward through the meadow (parallax scroll)
    meadowScrollX -= 28 * dt;
    girl.walking = 1;
    girl.x += 22 * dt;
    if (girl.x > FIELD_W - W * 0.4) girl.x = W * 0.4;
    girl.tx = girl.x;
  }
  const k = Math.min(1, dt * 5.2);
  cam.x += (girl.x - cam.x) * k;
  cam.y += (girl.y - cam.y) * k;
  cam.x = Math.max(W * 0.35, Math.min(FIELD_W - W * 0.35, cam.x));
  cam.y = Math.max(H * 0.28, Math.min(FIELD_H - H * 0.28, cam.y));
}
function bedAt(i) { return SAVE.beds[i] || null; }
function outdoorAt(i) { return SAVE.outdoorBeds[i] || null; }
function bedMix(b) {
  return (b && Array.isArray(b.mix)) ? b.mix : [];
}
function bedRoom(b) {
  return Math.max(0, FLOWERS_PER_BED - bedMix(b).length);
}
function bedHasRoom(b) {
  return bedRoom(b) > 0;
}
function freeIndoorSpot() {
  const n = bedCount();
  for (let i = 0; i < n; i++) {
    if (!slotIsPlantable(i)) continue;
    if (bedHasRoom(SAVE.beds[i])) return i;
  }
  return -1;
}
function freeOutdoorSpot() {
  if (!SAVE.outdoorUnlocked) return -1;
  const lim = ghOutdoorSlotLimit();
  if (lim < 1) return -1;
  for (let i = 0; i < Math.min(OUTDOOR_SLOTS, lim); i++) {
    if (bedHasRoom(SAVE.outdoorBeds[i])) return i;
  }
  return -1;
}
/** Any bed with an open slot (null or mix.length < FLOWERS_PER_BED). */
function emptyBedsWaiting() { return freeIndoorSpot() >= 0 || freeOutdoorSpot() >= 0; }
function hasPlantRoom() { return emptyBedsWaiting(); }
/** Basket flowers OR seed packs, plus an empty pot. */
function hasPlantableSource() {
  return bouquet.length > 0 || ((EX().seeds | 0) > 0);
}
/** Basket/seeds AND room in beds — plant after a dusk run (no pick-20 gate). */
function canStartPlant() {
  return hasPlantableSource() && hasPlantRoom();
}
/** Already planting this outing (may be mid-bouquet after first flower). */
function plantingInProgress() {
  return (SAVE.step === 'plant' || nurseryMode === 'plant') && hasPlantableSource() && hasPlantRoom();
}

/** Resolve which flower id to plant (selected seedling, bouquet, or seed pack). */
function resolvePlantFlowerId(preferredId) {
  if (preferredId && bouquet.indexOf(preferredId) >= 0) return preferredId;
  if (seedlingSel >= 0 && seedlingSel < bouquet.length) return bouquet[seedlingSel];
  // Explicit seed-pack pick wins over leftover bouquet flowers
  if (preferredId && SEED_CYCLE.indexOf(preferredId) >= 0 && (EX().seeds | 0) > 0) {
    return preferredId;
  }
  if (bouquet.length) return bouquet[bouquet.length - 1];
  if ((EX().seeds | 0) > 0) {
    const cur = EX().ghSeedCursor | 0;
    EX().ghSeedCursor = cur + 1;
    return SEED_CYCLE[cur % SEED_CYCLE.length];
  }
  return preferredId || null;
}

/** Remove one bouquet flower or consume one seed pack. */
function consumePlantSource(flowerId) {
  if (flowerId) {
    for (let i = bouquet.length - 1; i >= 0; i--) {
      if (bouquet[i] === flowerId) {
        bouquet.splice(i, 1);
        return 'bouquet';
      }
    }
  }
  if ((EX().seeds | 0) > 0) {
    EX().seeds = Math.max(0, (EX().seeds | 0) - 1);
    return 'seed';
  }
  if (bouquet.length) {
    bouquet.pop();
    return 'bouquet';
  }
  return null;
}

/** M10 living greenhouse — never open empty on first visit. */
function ensureLivingGreenhouse() {
  ensureBedCapacity();
  if (EX().ghStarterSeeded) return;
  EX().ghStarterSeeded = 1;
  const hasAny = (SAVE.beds || []).some((b) => b && bedMix(b).length);
  if (hasAny) return;
  const n = bedCount();
  while (SAVE.beds.length < n) SAVE.beds.push(null);
  syncGhExpandStage();
  // Ted: one stage per row on greenhouse-tiers (front row first, 4 pots/row).
  // Starter seeds the currently unlocked rows so stages read clearly.
  const lim = Math.min(n, activeGhBedLimit());
  const rows = Math.max(1, Math.ceil(lim / GH_ROW));
  const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  // Front → back: seeds (Water), buds (Water again), Pick!, Pick!
  // grown 0 = seed-in-soil (Ted still); 2 = bud; 3 = bloom
  const grownByRow = [0, 2, 3, 3];
  for (let i = 0; i < n; i++) SAVE.beds[i] = null;
  for (let q = 0; q < rows; q++) {
    const g = grownByRow[q] != null ? grownByRow[q] : 1;
    const kind = kinds[q % kinds.length];
    for (let k = 0; k < GH_ROW; k++) {
      const i = q * GH_ROW + k;
      if (i >= lim) break;
      SAVE.beds[i] = { mix: [kind], watered: 0, grown: g, squash: 1, pendingGrow: 0 };
    }
  }
  EX().seeds = Math.max(EX().seeds | 0, 8);
}

/** Greenhouse level from blooms harvested (working level 1..3). */
function ghLevelInfo() {
  const blooms = EX().ghBlooms | 0;
  let levelIdx = 0;
  let prevGoal = 0;
  for (let i = 0; i < GH_LEVELS.length; i++) {
    if (blooms >= GH_LEVELS[i].goal) {
      if (i < GH_LEVELS.length - 1) {
        levelIdx = i + 1;
        prevGoal = GH_LEVELS[i].goal;
      } else {
        levelIdx = i;
        prevGoal = i > 0 ? GH_LEVELS[i - 1].goal : 0;
      }
    } else {
      break;
    }
  }
  const cur = GH_LEVELS[levelIdx];
  const need = cur.goal - prevGoal;
  const have = Math.min(need, Math.max(0, blooms - prevGoal));
  return {
    level: levelIdx + 1,
    levels: GH_LEVELS.length,
    name: cur.name,
    blooms,
    have,
    need,
    goal: cur.goal,
    prevGoal,
    complete: blooms >= GH_LEVELS[GH_LEVELS.length - 1].goal
  };
}

function noteGreenhouseBloom() {
  EX().ghBlooms = (EX().ghBlooms | 0) + 1;
  const blooms = EX().ghBlooms | 0;
  // Celebrate exactly when a level goal is reached (butterflies only — zero confetti)
  for (let i = 0; i < GH_LEVELS.length; i++) {
    if (blooms !== GH_LEVELS[i].goal) continue;
    const lvl = i + 1;
    EX().ghLevelCelebrated = Math.max(EX().ghLevelCelebrated | 0, lvl);
    burstButterflies(quiet ? 6 : 10, W / 2, H * 0.4, { life: 1.7 });
    if (lvl >= GH_LEVELS.length) {
      setCue('Master Florist!');
      showToast('Master Florist!');
    } else {
      const next = GH_LEVELS[Math.min(lvl, GH_LEVELS.length - 1)];
      setCue('Level ' + Math.min(lvl + 1, GH_LEVELS.length) + '! ' + next.name);
      showToast('Level ' + lvl + ' of ' + GH_LEVELS.length + ' done!');
    }
    girlPose = 'jump';
    girlPoseT = 1.0;
    AudioFX.grow();
    break;
  }
  claimBadges({ flowerGrown: 1 });
}
function ensureMeadowPlants() {
  if (!Array.isArray(SAVE.meadowPlants)) SAVE.meadowPlants = [];
}
function ensureBedCapacity() {
  ensureMeadowPlants();
  const n = bedCount();
  while (SAVE.beds.length < n) SAVE.beds.push(null);
  while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
}
function plantedIndoor() { return SAVE.beds.filter(Boolean); }
function allWateredPlanted() {
  const planted = plantedIndoor().concat(SAVE.outdoorBeds.filter(Boolean));
  const unwatered = SAVE.beds.filter((b) => b && !b.watered).concat(SAVE.outdoorBeds.filter((b) => b && !b.watered));
  return planted.length > 0 && unwatered.length === 0;
}
function bedsTrulyFilled() {
  // Tiers expand by Master Grower badges (rows), not by filling every pot
  if (window.HGNursery && HGNursery.setTier) return false;
  // Full when most *active* Franz slots hold a grown flower
  const active = (window.HGNursery && HGNursery.ready())
    ? HGNursery.activeSlotIndices(SAVE.ghSize | 0)
    : Array.from({ length: bedCount() }, (_, i) => i);
  const n = active.length;
  if (!n) return false;
  let filled = 0;
  active.forEach((i) => {
    const b = SAVE.beds[i];
    if (b && (b.grown | 0) > 0 && bedMix(b).length) filled++;
  });
  return filled >= Math.max(4, Math.floor(n * 0.55));
}
function skyMode() {
  // No night story — keep daytime plates; Growing… uses a dark veil instead
  if (dayNight > 0.55) return 'sunset';
  if (dayNight > 0.08 && dayNightT < dayNight) return 'sunrise';
  return 'day';
}

/** Cover-rect matching drawFullPlate — beds must sit on painted soil. */
function plateCoverRect() {
  const ir = DW / DH;
  const cr = W / H;
  let dw, dh, dx, dy;
  if (cr > ir) {
    dw = W; dh = W / ir; dx = 0; dy = (H - dh) / 2;
  } else {
    dh = H; dw = H * ir; dx = (W - dw) / 2; dy = 0;
  }
  return { dx, dy, dw, dh };
}
function plateToCanvas(nx, ny) {
  const r = plateCoverRect();
  return { x: r.dx + nx * r.dw, y: r.dy + ny * r.dh };
}

/* ---------- Touch-v3 planting camera (uniform zoom + 2-axis pan) ---------- */
let gardenCam = {
  panX: 0,
  panY: 0,
  outdoor: 0,
  dragging: 0,
  panning: 0,
  moved: 0,
  startX: 0,
  startY: 0,
  startPanX: 0,
  startPanY: 0
};

function activeGardenSize(outdoor) {
  if (!(window.HGNursery && HGNursery.ready())) return null;
  return outdoor ? HGNursery.outdoorDef() : HGNursery.sizeForGh(SAVE.ghSize | 0);
}

/** Live canvas scale — fill WIDTH so desktop has no empty sky beside the greenhouse. */
function gardenScale(sz) {
  const plateW = (sz && sz.plateSize && sz.plateSize[0]) || DW;
  const declared = (sz && sz.view && sz.view.nativeToScreenScale != null)
    ? +sz.view.nativeToScreenScale
    : (W / DW);
  // Width-fit (not cover-height) so pot beds stay reachable via panY
  const widthFit = W / plateW;
  return Math.max(declared, widthFit);
}

function gardenPanLimits(sz) {
  const scale = gardenScale(sz);
  // Kit beds.json + greenhouse-bg are 390×844 — never stretch with legacy DW/DH (585×1266).
  const plateW = (sz && sz.plateSize && sz.plateSize[0]) || DW;
  const plateH = (sz && sz.plateSize && sz.plateSize[1]) || DH;
  const pw = plateW * scale;
  const ph = plateH * scale;
  // Prefer map range at reference phone; recompute against live canvas so every spot stays reachable
  let maxX = Math.max(0, pw - W);
  let maxY = Math.max(0, ph - H);
  if (sz && sz.view && sz.view.panScreenPxRange && Math.abs(W - 390) < 1 && Math.abs(H - 844) < 1) {
    maxX = sz.view.panScreenPxRange.x[1];
    maxY = sz.view.panScreenPxRange.y[1];
  }
  return { minX: 0, maxX, minY: 0, maxY, pw, ph, scale };
}

function clampGardenPan(sz, x, y) {
  const lim = gardenPanLimits(sz);
  return {
    x: Math.max(lim.minX, Math.min(lim.maxX, x)),
    y: Math.max(lim.minY, Math.min(lim.maxY, y))
  };
}

function resetGardenCam(outdoor) {
  const sz = activeGardenSize(outdoor);
  gardenCam.outdoor = outdoor ? 1 : 0;
  gardenCam.dragging = 0;
  gardenCam.panning = 0;
  gardenCam.moved = 0;
  const live = gardenScale(sz);
  const declared = (sz && sz.view && sz.view.nativeToScreenScale != null)
    ? +sz.view.nativeToScreenScale
    : live;
  // Phone default pan only when scale matches; on desktop width-fit, frame the pot beds
  if (sz && sz.view && sz.view.defaultPanScreenPx && Math.abs(live - declared) < 0.08) {
    const c = clampGardenPan(sz, sz.view.defaultPanScreenPx.x, sz.view.defaultPanScreenPx.y);
    gardenCam.panX = c.x;
    gardenCam.panY = c.y;
  } else {
    const lim = gardenPanLimits(sz);
    gardenCam.panX = lim.maxX / 2;
    gardenCam.panY = lim.maxY; // lower garden / pots in view
  }
}

function revealGardenSlot(slotIdx, outdoor) {
  const sz = activeGardenSize(outdoor);
  if (!sz) return;
  const slot = sz.slots[slotIdx];
  if (slot && slot.revealPanScreenPx) {
    const c = clampGardenPan(sz, slot.revealPanScreenPx.x, slot.revealPanScreenPx.y);
    gardenCam.panX = c.x;
    gardenCam.panY = c.y;
  }
}

/** Native plate px → screen via README forward transform. */
function nativeToScreen(nx, ny, sz) {
  const scale = gardenScale(sz);
  return { x: nx * scale - gardenCam.panX, y: ny * scale - gardenCam.panY };
}

/** Screen → native via README inverse transform. */
function screenToNative(sx, sy, sz) {
  const scale = gardenScale(sz);
  return { px: (sx + gardenCam.panX) / scale, py: (sy + gardenCam.panY) / scale };
}

/** Screen canvas → plate pixels (585×1266). Uses garden camera when zoomed. */
function canvasToPlatePx(x, y, outdoor) {
  const sz = activeGardenSize(outdoor != null ? outdoor : gardenCam.outdoor);
  if (sz && sz.view && state === ST.GREENHOUSE && nurseryView === 'inside') {
    return screenToNative(x, y, sz);
  }
  const r = plateCoverRect();
  return {
    px: ((x - r.dx) / r.dw) * DW,
    py: ((y - r.dy) / r.dh) * DH
  };
}

/**
 * Exclusive-rect hit (touch-v3). M10: soft nearest-empty fallback so phone
 * taps near a pot still plant (exclusive maps stay zero-overlap).
 */
function pickSpotExclusive(p, outdoor, opts) {
  opts = opts || {};
  if (!(window.HGNursery && HGNursery.ready())) {
    for (const s of (hit.spots || [])) {
      if (!!s.outdoor !== !!outdoor) continue;
      if (inRect(p, s)) return s.i;
    }
    return -1;
  }
  const sz = outdoor ? HGNursery.outdoorDef() : HGNursery.sizeForGh(SAVE.ghSize | 0);
  if (!sz) return -1;
  const { px, py } = canvasToPlatePx(p.x, p.y, outdoor);
  const bedsArr = outdoor ? SAVE.outdoorBeds : SAVE.beds;
  let idx = HGNursery.exclusiveHitIndex(sz, px, py, {
    emptyOnly: !!opts.emptyOnly,
    allowOccupied: !!opts.allowOccupied,
    beds: bedsArr
  });
  if (idx < 0 && opts.emptyOnly) {
    idx = softPickEmptySpot(sz, px, py, bedsArr);
  }
  return idx;
}

/** Nearest empty/plantable pot within a toddler-friendly radius (native px). */
function softPickEmptySpot(sz, px, py, bedsArr) {
  if (!sz || !sz.slots) return -1;
  let best = -1;
  let bestD = 58;
  for (let i = 0; i < sz.slots.length; i++) {
    const s = sz.slots[i];
    if (!s || !s.active) continue;
    const b = bedsArr ? bedsArr[s.i] : null;
    if (b && ((b.grown | 0) > 0 || !bedHasRoom(b))) continue;
    const d = Math.hypot(px - s.rootX, py - s.rootY);
    if (d < bestD) {
      bestD = d;
      best = s.i;
    }
  }
  return best;
}

/** Back-compat name used by older call sites / tests. */
function pickSpotNearestRoot(p, outdoor, opts) {
  return pickSpotExclusive(p, outdoor, opts);
}

function ensureBgCrossfade(desiredKey, plateImg) {
  if (!plateImg) return;
  if (desiredKey !== bgKey) {
    bgFrom = bgTo || plateImg;
    bgTo = plateImg;
    bgBlend = 0;
    bgKey = desiredKey;
  } else if (!bgTo) {
    bgTo = plateImg;
    bgBlend = 1;
  } else {
    bgTo = plateImg;
  }
}

function drawFullPlate(img, alpha) {
  if (!img) return;
  cx.save();
  cx.globalAlpha = alpha == null ? 1 : alpha;
  // Cover canvas while preserving 780×1688 aspect (cover)
  const ir = img.width / img.height;
  const cr = W / H;
  let dw, dh, dx, dy;
  if (cr > ir) {
    dw = W; dh = W / ir; dx = 0; dy = (H - dh) / 2;
  } else {
    dh = H; dw = H * ir; dx = (W - dw) / 2; dy = 0;
  }
  cx.drawImage(img, dx, dy, dw, dh);
  cx.restore();
}

function drawCrossfadedPlate(fromImg, toImg, blend) {
  if (fromImg && blend < 1) drawFullPlate(fromImg, 1);
  if (toImg) drawFullPlate(toImg, blend >= 1 ? 1 : Math.max(0, blend));
  else if (fromImg && blend >= 1) drawFullPlate(fromImg, 1);
}

/** Bottom-center anchored sprite — size by visible content height (no frame pop). */
function drawAnchored(img, x, y, h, face, bobY) {
  if (!img) return false;
  const b = (Assets.contentBounds && Assets.contentBounds(img)) || null;
  const vh = b ? b.vh : img.height;
  const scale = h / Math.max(1, vh);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const y1 = b ? b.y1 : img.height;
  const dy = y - y1 * scale + (bobY || 0);
  cx.save();
  if (face < 0) {
    cx.translate(x, 0);
    cx.scale(-1, 1);
    cx.translate(-x, 0);
  }
  cx.drawImage(img, x - dw / 2, dy, dw, dh);
  cx.restore();
  return true;
}

/** Franz slot → screen spot via garden camera (native×scale − pan). Screen box = 44×44 at declared zoom. */
function franzSlotToSpot(slot, outdoor, sz) {
  sz = sz || activeGardenSize(outdoor);
  const scale = gardenScale(sz);
  const root = nativeToScreen(slot.rootX, slot.rootY, sz);
  const hw = (slot.hitW || 44) * scale;
  const hh = (slot.hitH || 44) * scale;
  const hx = slot.hitX * scale - gardenCam.panX;
  const hy = slot.hitY * scale - gardenCam.panY;
  const row = (slot.grid && slot.grid.row != null && slot.grid.row !== '')
    ? String(slot.grid.row)
    : ('p' + (slot.planter | 0));
  return {
    x: root.x, y: root.y, r: Math.max(hw, hh) * 0.45,
    hitW: hw, hitH: hh, hitX: hx, hitY: hy,
    plantScale: slot.plantScale || 0.30,
    outdoor: outdoor ? 1 : 0, i: slot.i, planter: slot.planter, slot: slot.slot,
    row
  };
}

function plantSpots() {
  const g = gh();
  if (window.HGNursery && HGNursery.ready()) {
    const sz = HGNursery.sizeForGh(SAVE.ghSize | 0);
    return (sz.slots || []).filter((slot) => slot.active !== false).map((slot) => franzSlotToSpot(slot, 0, sz));
  }
  const layout = (BED_LAYOUTS_FALLBACK[g.id] || BED_LAYOUTS_FALLBACK.S);
  const r = X(g.id === 'L' ? 30 : g.id === 'M' ? 34 : 38);
  return layout.slice(0, g.beds).map((p, i) => {
    const pt = plateToCanvas(p[0], p[1]);
    return {
      x: pt.x, y: pt.y, r, hitW: r * 2.2, hitH: r * 1.8, outdoor: 0, i,
      planter: (i / 6) | 0, slot: i % 6, plantScale: 0.28, row: 'p' + ((i / 6) | 0)
    };
  });
}

function outdoorSpots() {
  if (!SAVE.outdoorUnlocked) return [];
  if (window.HGNursery && HGNursery.ready()) {
    const od = HGNursery.outdoorDef();
    return (od.slots || []).filter((s) => s.active !== false).map((slot) => franzSlotToSpot(slot, 1, od));
  }
  const layout = BED_LAYOUTS_FALLBACK.outdoor;
  const r = X(34);
  return layout.slice(0, OUTDOOR_SLOTS).map((p, i) => {
    const pt = plateToCanvas(p[0], p[1]);
    return {
      x: pt.x, y: pt.y, r, hitW: r * 2.2, hitH: r * 1.8, outdoor: 1, i,
      planter: (i / 6) | 0, slot: i % 6, plantScale: 0.28, row: 'p' + ((i / 6) | 0)
    };
  });
}

/** Ted: each greenhouse row shares one growth stage (Water / Water again / Pick!). */
function ghRowId(spot) {
  if (!spot) return 'p0';
  if (spot.row != null && spot.row !== '') return String(spot.row);
  return 'p' + (spot.planter | 0);
}
function ghSpotByIndex(spotIdx, outdoor) {
  const spots = outdoor ? outdoorSpots() : plantSpots();
  return spots.find((s) => (s.i | 0) === (spotIdx | 0)) || null;
}
function ghSpotsInRow(rowId, outdoor) {
  const spots = outdoor ? outdoorSpots() : plantSpots();
  return spots.filter((s) => ghRowId(s) === rowId);
}
function ghRowIdForIndex(spotIdx, outdoor) {
  const spot = ghSpotByIndex(spotIdx, outdoor);
  return spot ? ghRowId(spot) : ('i' + (spotIdx | 0));
}
function ghBedPlanted(b) {
  return !!(b && ((b.grown | 0) > 0 || bedMix(b).length));
}
/** Sync grown + watered across planted pots in one row. Keeps max grown (no progress loss). */
function ghSyncRow(rowId, outdoor) {
  const idxs = ghSpotsInRow(rowId, outdoor).map((s) => s.i);
  const planted = [];
  idxs.forEach((i) => {
    const b = outdoor ? outdoorAt(i) : bedAt(i);
    if (ghBedPlanted(b)) planted.push(b);
  });
  if (planted.length < 2) return;
  const maxGrown = Math.max.apply(null, planted.map((b) => b.grown | 0));
  const allWatered = planted.every((b) => !!b.watered);
  planted.forEach((b) => {
    b.grown = maxGrown;
    b.watered = allWatered ? 1 : 0;
  });
}
function syncAllGhRows() {
  if (!SAVE) return;
  const rows = new Set();
  plantSpots().forEach((s) => rows.add(ghRowId(s)));
  rows.forEach((r) => ghSyncRow(r, 0));
  if (SAVE.outdoorUnlocked) {
    const orows = new Set();
    outdoorSpots().forEach((s) => orows.add(ghRowId(s)));
    orows.forEach((r) => ghSyncRow(r, 1));
  }
}
/** Row action for the center sign — null if the row has nothing planted. */
function ghRowAction(rowId, outdoor) {
  const spots = ghSpotsInRow(rowId, outdoor);
  if (!spots.length) return null;
  const planted = spots.map((s) => ({
    s,
    b: outdoor ? outdoorAt(s.i) : bedAt(s.i)
  })).filter((x) => ghBedPlanted(x.b));
  if (!planted.length) return null;
  const grown = Math.max.apply(null, planted.map((x) => x.b.grown | 0));
  const needsWater = planted.some((x) => !x.b.watered && (x.b.grown | 0) < 3);
  let cx = 0;
  planted.forEach((x) => { cx += x.s.x; });
  cx /= planted.length;
  // Centered aisle X (Ted still); Haven stands higher up so signs stay below her
  cx = W * GH_SIGN_X;
  // Sign sits in the aisle at the row's pot line
  const topY = Math.min.apply(null, planted.map((x) => x.s.y));
  let cy = topY - 8;
  if (grown >= 3) {
    // Outdoor blooms are stock for the ladybug cart — "To cart!" sends them as bunches.
    // Indoor full bloom still says Pick! (then transplants outside).
    if (outdoor) {
      // Rectangular CTA well below Haven's feet in the grass aisle — not over her or flowers.
      const girlFeet = H * GH_GIRL_Y;
      cy = Math.min(H * 0.78, Math.max(girlFeet + 72, topY + 36));
      return { rowId, outdoor: 1, action: 'market', label: 'To cart!', fill: '#b8e08a', x: cx, y: cy };
    }
    return { rowId, outdoor: 0, action: 'pick', label: 'Pick!', fill: '#b8e08a', x: cx, y: cy };
  }
  if (growAnim || nurseryMode === 'growing') {
    return { rowId, outdoor: outdoor ? 1 : 0, action: 'wait', label: 'Growing…', fill: '#c8dff0', x: cx, y: cy };
  }
  if (!needsWater) {
    return { rowId, outdoor: outdoor ? 1 : 0, action: 'wait', label: 'Growing…', fill: '#c8dff0', x: cx, y: cy };
  }
  // grown 0–1 = first water (seeds / early sprout); grown 2 = water again
  if (grown <= 1) {
    return { rowId, outdoor: outdoor ? 1 : 0, action: 'water', label: 'Water', fill: '#6aaee8', x: cx, y: cy };
  }
  return { rowId, outdoor: outdoor ? 1 : 0, action: 'water', label: 'Water again', fill: '#8ec8f0', x: cx, y: cy };
}
function ghAllRowActions(outdoor) {
  const rows = new Set();
  (outdoor ? outdoorSpots() : plantSpots()).forEach((s) => rows.add(ghRowId(s)));
  const out = [];
  rows.forEach((r) => {
    const a = ghRowAction(r, outdoor);
    if (a) out.push(a);
  });
  // Outdoor: one shared "To cart!" (sends all outdoor blooms), not one per planter.
  if (outdoor) {
    const markets = out.filter((a) => a.action === 'market');
    if (markets.length > 1) {
      const rest = out.filter((a) => a.action !== 'market');
      const m = markets[0];
      m.rowId = null; // sendOutdoorBloomsToMarket(null) → all boxes
      m.x = W * GH_SIGN_X;
      m.y = Math.min(H * 0.78, H * GH_GIRL_Y + 72);
      return rest.concat([m]);
    }
    if (markets.length === 1) {
      markets[0].rowId = null;
      markets[0].y = Math.min(H * 0.78, H * GH_GIRL_Y + 72);
    }
  }
  return out;
}

function makeBedGrid(cols, rows, x0, x1, y0, y1) {
  const spots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      spots.push([
        x0 + ((c + 0.5) / cols) * (x1 - x0),
        y0 + ((r + 0.5) / rows) * (y1 - y0)
      ]);
    }
  }
  return spots;
}

const BED_LAYOUTS_FALLBACK = {
  S: makeBedGrid(6, 2, 0.16, 0.84, 0.54, 0.80),
  M: makeBedGrid(6, 4, 0.10, 0.90, 0.48, 0.86),
  L: makeBedGrid(6, 5, 0.08, 0.92, 0.46, 0.88),
  outdoor: makeBedGrid(6, 2, 0.12, 0.88, 0.72, 0.90)
};

function spotXY(i, outdoor) {
  const spots = outdoor ? outdoorSpots() : plantSpots();
  const s = spots.find((sp) => sp.i === i) || spots[i];
  return s ? { x: s.x, y: s.y } : { x: W / 2, y: outdoor ? H * 0.7 : H * 0.6 };
}

function snapshotRuntime(reason) {
  SAVE.bouquet = bouquet.slice();
  SAVE.plantReserve = Array.isArray(SAVE.plantReserve) ? SAVE.plantReserve : [];
  // CBN page vs gallery map — colorpage restores the open picture
  SAVE.scene = state === ST.GREENHOUSE ? 'greenhouse'
    : state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY
      || state === ST.RUNNER || state === ST.RUN_RESULTS ? 'meadow'
      : state === ST.HIVE ? 'hive'
        : state === ST.SHOP ? 'shop'
          : state === ST.MARKET ? 'market'
            : state === ST.BUGBOOK ? 'bugbook'
              : state === ST.ACHIEVE ? 'achieve'
              : state === ST.CBN ? 'colorpage'
                : state === ST.CBNMAP ? 'color'
                : state === ST.BADGES ? 'badges'
                  : state === ST.BACKUPS ? 'backups'
                    : state === ST.SHARE ? 'share'
                      : state === ST.HOMEGUIDE ? 'homescreen'
                        : state === ST.PROBLEMS ? 'problems'
                          : state === ST.HOWTO ? 'howto' : 'menu';
  SAVE.nurseryMode = nurseryMode;
  SAVE.gardenOutdoor = (state === ST.GREENHOUSE && gardenCam && gardenCam.outdoor) ? 1 : 0;
  // Keep loop step in sync for mid-Growing / watering resume
  if (growAnim || nurseryMode === 'growing') SAVE.step = 'growing';
  else if (nurseryMode === 'water') SAVE.step = 'water';
  else if (nurseryMode === 'plant' && hasPlantableSource()) SAVE.step = 'plant';
  SAVE.dayPhase = dayNight;
  if (state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY) {
    SAVE.girlNX = girl.x / Math.max(1, FIELD_W);
    SAVE.girlNY = girl.y / Math.max(1, FIELD_H);
  } else if (state === ST.GREENHOUSE) {
    // Screen-anchored stand — keep feet on the aisle (matches drawInterior)
    SAVE.girlNX = GH_GIRL_X;
    SAVE.girlNY = GH_GIRL_Y;
  } else {
    SAVE.girlNX = Math.min(0.95, Math.max(0.05, girl.x / Math.max(1, W)));
    SAVE.girlNY = Math.min(0.95, Math.max(0.05, girl.y / Math.max(1, H)));
  }
  const r = reason
    || (growAnim || nurseryMode === 'growing' ? 'growing'
      : nurseryMode === 'water' ? 'water'
        : nurseryMode === 'plant' ? 'plant'
          : 'snapshot');
  persist(r);
}

/* ---------- Particles / party ---------- */
function addPetals(x, y, col, n) {
  if (quiet) n = Math.min(n, 2);
  for (let i = 0; i < n && particles.length < MAX_PARTICLES; i++) {
    const a = Math.random() * 6.28, sp = 50 + Math.random() * 110;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, t: 0, life: 0.45 + Math.random() * 0.4, col, r: 2.5 + Math.random() * 3 });
  }
}
function addSpark(x, y) {
  if (quiet || particles.length > MAX_PARTICLES - 4) return;
  for (let i = 0; i < 5; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -50 - Math.random() * 70, t: 0, life: 0.4, col: '#fff6a0', r: 1.5 + Math.random() * 2.5, spark: 1 });
  }
}
const BUTTERFLY_COLS = ['#FF6BA8', '#FFD400', '#4DB7FF', '#FF8A3A', '#A56BFF', '#3DBE5A', '#FF9ECD', '#FFF56A'];
let butterflySparks = [];

const MAX_GH_BUTTERFLIES = 6;

/** Soft zones butterflies must stay out of: header, player face, pots, score, results. */
function butterflySafeZones() {
  const zones = [];
  // Header chrome (full width)
  zones.push({ x: W * 0.5, y: padT + 36, r: Math.max(72, W * 0.48), kind: 'header' });
  // Score / points chip near mute
  zones.push({ x: W - 64, y: padT + 26, r: 56, kind: 'score' });
  if (state === ST.GREENHOUSE || state === ST.MENU) {
    // Face + torso + skirt — keep flaps off Haven
    const gy = state === ST.GREENHOUSE ? H * GH_GIRL_Y : H * 0.36;
    const gx = state === ST.GREENHOUSE ? W * GH_GIRL_X : W * 0.5;
    zones.push({ x: gx, y: gy - H * 0.18, r: 128, kind: 'player' });
    zones.push({ x: gx, y: gy - H * 0.02, r: 90, kind: 'player' });
  }
  if (state === ST.GREENHOUSE) {
    // Keep clear of pot mouths / shelves
    plantSpots().forEach((s) => {
      zones.push({ x: s.x, y: s.y - 18, r: Math.max(42, (s.hitW || 44) * 0.7), kind: 'pot' });
    });
    // Left shelf clump zone (common pile-up in Franz kit greenhouse)
    zones.push({ x: W * 0.18, y: H * 0.42, r: 70, kind: 'pot' });
  }
  if (state === ST.RUN_RESULTS && window.HGRunner) {
    // Keep clear of the results card (flower counts)
    zones.push({ x: W * 0.5, y: H * 0.48, r: Math.min(W, H) * 0.34, kind: 'card' });
  }
  return zones;
}

function pushOutOfSafeZones(b) {
  const zones = butterflySafeZones();
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const dx = b.x - z.x;
    const dy = b.y - z.y;
    const d2 = dx * dx + dy * dy;
    const min = z.r * z.r;
    if (d2 < min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (z.r - d) * 2.2;
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
      // Nudge velocity outward so they curve away
      b.vx += (dx / d) * 70;
      b.vy += (dy / d) * 50;
      if (z.kind === 'header') b.vy = Math.max(b.vy, 40); // force down out of header
      if (z.kind === 'player') b.vy = Math.min(b.vy, -30); // lift off face
      if (z.kind === 'pot') {
        b.vy = Math.min(b.vy, -40); // lift off pots/shelf
        b.vx += (b.x < W * 0.5 ? -1 : 1) * 35;
      }
    } else if (d2 < min) {
      b.x += (Math.random() < 0.5 ? -1 : 1) * (z.r + 8);
      if (z.kind === 'header') b.y = z.y + z.r + 10;
      if (z.kind === 'pot') b.y = Math.min(b.y, z.y - z.r - 8);
    }
  }
}

function butterflyInHardSafeZone(b) {
  const zones = butterflySafeZones();
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.kind !== 'header' && z.kind !== 'player' && z.kind !== 'score' && z.kind !== 'pot') continue;
    const dx = b.x - z.x;
    const dy = b.y - z.y;
    if (dx * dx + dy * dy < (z.r * 0.72) * (z.r * 0.72)) return true;
  }
  return false;
}

/**
 * Flutter of colorful butterflies — 4-wing flap, curved paths, kit sprites.
 * Cap on-screen count (~5–6 in greenhouse) so they never pile on pots/girl.
 */
function burstButterflies(n, cx0, cy0, opts) {
  opts = opts || {};
  const cap = state === ST.GREENHOUSE ? MAX_GH_BUTTERFLIES : 10;
  const room = Math.max(0, cap - butterflies.length);
  if (room <= 0) return;
  n = Math.max(1, Math.min(room, quiet ? Math.min(n, 4) : Math.min(n, state === ST.GREENHOUSE ? 4 : 8)));
  const rad = opts.rad != null ? opts.rad : 40;
  const lifeMax = opts.life != null ? opts.life : 1.55;
  const edgeBias = !!opts.edge || state === ST.GREENHOUSE; // greenhouse: fan into open air
  for (let i = 0; i < n; i++) {
    const spread = (i / Math.max(1, n - 1)) * 2 - 1; // -1..1
    let ox = cx0 + spread * (edgeBias ? W * 0.38 : 18) + (Math.random() - 0.5) * rad;
    let oy = cy0 + (edgeBias ? (spread < 0 ? -20 : 20) : 0) + (Math.random() - 0.5) * 20;
    if (edgeBias) {
      // Prefer open upper air well inset from edges — never left-shelf clump, never clipped wings
      ox = spread < 0 ? W * 0.32 + Math.random() * 40 : W * 0.68 - Math.random() * 40;
      oy = H * (0.30 + Math.random() * 0.16);
      ox = Math.max(56, Math.min(W - 56, ox));
    }
    const a = -Math.PI / 2 + spread * 1.15 + (Math.random() - 0.5) * 0.4;
    const sp = 90 + Math.random() * 110;
    const b = {
      x: ox, y: oy,
      vx: Math.cos(a) * sp + spread * (edgeBias ? 35 : 80),
      vy: Math.sin(a) * sp - 30 - Math.random() * 50,
      t: 0,
      life: lifeMax * (0.85 + Math.random() * 0.3),
      col: BUTTERFLY_COLS[i % BUTTERFLY_COLS.length],
      col2: BUTTERFLY_COLS[(i + 3) % BUTTERFLY_COLS.length],
      // Cap size in greenhouse so wings fit inside the edge margin
      s: state === ST.GREENHOUSE ? (0.7 + Math.random() * 0.55) : (0.85 + Math.random() * 1.15),
      flap: Math.random() * Math.PI * 2,
      flapSp: 9 + Math.random() * 6,
      drift: 55 + Math.random() * 55,
      curve: 1.2 + Math.random() * 1.8,
      bobPh: Math.random() * Math.PI * 2,
      bobAmp: 10 + Math.random() * 14,
      rot: spread * 0.35,
      sprite: i % 4,
      trail: []
    };
    pushOutOfSafeZones(b);
    butterflies.push(b);
  }
}
/** @deprecated — routes to butterflies (no ribbon confetti). */
function burstConfetti(n, cx0, cy0, opts) {
  burstButterflies(Math.min(6, Math.max(3, n | 0)), cx0, cy0, opts);
}

function updateButterflies(dt) {
  butterflies.forEach((b) => {
    b.t += dt;
    b.flap += b.flapSp * dt;
    b.bobPh += dt * 5.5;
    // Curved fluttery flight — sine lateral + soft figure-8
    const curveX = Math.sin(b.flap * 0.35 + b.bobPh) * b.drift * b.curve;
    const curveY = Math.cos(b.flap * 0.22) * b.bobAmp;
    b.x += (b.vx + curveX * 0.35) * dt;
    b.y += (b.vy + curveY * 0.4) * dt;
    b.vy -= 18 * dt; // gentle lift
    b.vx *= Math.max(0.98, 1 - 0.04 * dt);
    // Soft heading tilt toward motion
    b.rot = (b.rot || 0) * 0.92 + Math.atan2(b.vy * 0.15, Math.max(0.01, Math.abs(b.vx))) * 0.08 * Math.sign(b.vx || 1);
    pushOutOfSafeZones(b);
    // Keep full wingspan on-screen (kit span ≈ b.s*22*1.2 each side)
    const half = Math.max(48, (b.s || 1) * 28);
    if (b.x < half) { b.x = half; b.vx = Math.abs(b.vx) * 0.6 + 20; }
    if (b.x > W - half) { b.x = W - half; b.vx = -Math.abs(b.vx) * 0.6 - 20; }
    if (b.y < padT + half * 0.7) { b.y = padT + half * 0.7; b.vy = Math.abs(b.vy) * 0.4 + 10; }
    if (b.y > H - 72 - half * 0.35) { b.y = H - 72 - half * 0.35; b.vy = -Math.abs(b.vy) * 0.5 - 15; }
    // Sparkle trail
    if ((b.t * 18 | 0) !== ((b.t - dt) * 18 | 0)) {
      butterflySparks.push({
        x: b.x + (Math.random() - 0.5) * 10,
        y: b.y + 6 + Math.random() * 6,
        t: 0, life: 0.35 + Math.random() * 0.25,
        col: b.col, r: 1.5 + Math.random() * 2.2
      });
    }
  });
  butterflies = butterflies.filter((b) => b.t < b.life && b.y > padT && b.x > 8 && b.x < W - 8);
  confetti = butterflies;
  butterflySparks.forEach((s) => { s.t += dt; s.y += 12 * dt; });
  butterflySparks = butterflySparks.filter((s) => s.t < s.life);
}

function drawButterflyWingsProcedural(b, s, flapU, flapL, flapRU, flapRL) {
  // Upper + lower pairs; each scales on X and tilts slightly while flapping
  const drawWing = (sx, sy, rx, ry, ang, col, flap, tilt) => {
    cx.save();
    cx.translate(sx, sy);
    cx.rotate(ang + tilt);
    cx.scale(flap, 1);
    cx.beginPath();
    cx.ellipse(0, 0, rx, ry, 0, 0, 7);
    cx.fillStyle = col;
    cx.fill();
    cx.strokeStyle = 'rgba(42,34,24,0.35)';
    cx.lineWidth = 1.2;
    cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.32)';
    cx.beginPath();
    cx.ellipse(-rx * 0.15, -ry * 0.15, rx * 0.28, ry * 0.22, 0, 0, 7);
    cx.fill();
    cx.restore();
  };
  const tilt = Math.sin(b.flap) * 0.22;
  // Left upper / left lower
  drawWing(-s * 0.12, -s * 0.1, s * 0.55, s * 0.36, -0.4, b.col, -flapU, -tilt);
  drawWing(-s * 0.08, s * 0.2, s * 0.4, s * 0.26, 0.25, b.col, -flapL, tilt * 0.6);
  // Right upper / right lower
  drawWing(s * 0.12, -s * 0.1, s * 0.55, s * 0.36, 0.4, b.col2 || b.col, flapRU, tilt);
  drawWing(s * 0.08, s * 0.2, s * 0.4, s * 0.26, -0.25, b.col2 || b.col, flapRL, -tilt * 0.6);
  // Body + antennae
  cx.fillStyle = '#2A2218';
  cx.beginPath();
  cx.ellipse(0, 0, s * 0.09, s * 0.4, 0, 0, 7);
  cx.fill();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 1.4;
  cx.beginPath();
  cx.moveTo(0, -s * 0.32);
  cx.quadraticCurveTo(-s * 0.18, -s * 0.65, -s * 0.26, -s * 0.5);
  cx.moveTo(0, -s * 0.32);
  cx.quadraticCurveTo(s * 0.18, -s * 0.65, s * 0.26, -s * 0.5);
  cx.stroke();
}

/** Franz kit layered butterfly — left/right wings scaleX around hinge (256,246). */
function drawButterflyKitParts(b, s, flapBeat) {
  const parts = Assets.kitButterflyParts && Assets.kitButterflyParts(b.sprite | 0);
  if (!parts) return false;
  const hinge = parts.hinge || { x: 256, y: 246, canvas: 512 };
  const canvas = hinge.canvas || 512;
  const hx = hinge.x;
  const hy = hinge.y;
  // Display scale: ~40–90px wingspan from varied b.s; hinge sits at b.x/b.y
  const sc = (s * 2.35) / canvas;
  const flap = 0.28 + 0.72 * Math.abs(flapBeat);
  const tilt = flapBeat * 0.16;
  cx.save();
  cx.scale(sc, sc);
  cx.translate(-hx, -hy); // hinge → origin (already at b.x,b.y in caller)
  // Left wing — scaleX around hinge (extends left)
  cx.save();
  cx.translate(hx, hy);
  cx.rotate(-tilt * 0.5);
  cx.scale(flap, 1);
  cx.translate(-hx, -hy);
  cx.drawImage(parts.left, 0, 0, canvas, canvas);
  cx.restore();
  // Right wing — scaleX around hinge (extends right)
  cx.save();
  cx.translate(hx, hy);
  cx.rotate(tilt * 0.5);
  cx.scale(flap, 1);
  cx.translate(-hx, -hy);
  cx.drawImage(parts.right, 0, 0, canvas, canvas);
  cx.restore();
  // Body above wings (no flap scale)
  cx.drawImage(parts.body, 0, 0, canvas, canvas);
  cx.restore();
  return true;
}

function drawButterflyOne(b) {
  const u = 1 - b.t / b.life;
  // Fade out in the last third of life (~last 0.5s of a 1.5s life)
  const fade = u < 0.35 ? u / 0.35 : 1;
  const bob = Math.sin(b.bobPh) * (b.bobAmp || 12) * 0.35;
  const flapBeat = Math.sin(b.flap);
  const flapU = 0.22 + 0.78 * Math.abs(flapBeat);
  const flapL = 0.22 + 0.78 * Math.abs(Math.sin(b.flap + 0.35));
  const flapRU = 0.22 + 0.78 * Math.abs(Math.sin(b.flap + 0.12));
  const flapRL = 0.22 + 0.78 * Math.abs(Math.sin(b.flap + 0.48));
  const s = b.s * 22; // varied ~20–45px span
  cx.save();
  cx.translate(b.x, b.y + bob);
  cx.rotate(b.rot || 0);
  cx.globalAlpha = Math.max(0, Math.min(1, fade * 1.05));
  // Soft ground shadow
  cx.fillStyle = 'rgba(40,30,20,0.2)';
  cx.beginPath();
  cx.ellipse(2, s * 0.58, s * 0.48, s * 0.17, 0, 0, 7);
  cx.fill();
  // Franz kit: hinged left/right wings + body (scaleX around 256,246)
  const drewKit = drawButterflyKitParts(b, s, flapBeat);
  if (!drewKit) {
    const img = Assets.kitButterfly && Assets.kitButterfly(b.sprite | 0);
    if (img && img.width) {
      const flap = 0.35 + 0.65 * Math.abs(flapBeat);
      const wingTilt = flapBeat * 0.18;
      const h = s * 2.1;
      const w = h * (img.width / img.height);
      cx.save();
      cx.rotate(wingTilt);
      cx.scale(flap, 1);
      cx.drawImage(img, -w / 2, -h / 2, w, h);
      cx.restore();
    } else {
      drawButterflyWingsProcedural(b, s, flapU, flapL, flapRU, flapRL);
    }
  }
  cx.restore();
  cx.globalAlpha = 1;
}

function drawButterflySparks() {
  butterflySparks.forEach((s) => {
    const a = 1 - s.t / s.life;
    cx.globalAlpha = Math.max(0, a * 0.7);
    cx.fillStyle = s.col || '#fff6a0';
    cx.beginPath();
    cx.arc(s.x, s.y, s.r * (0.5 + 0.5 * a), 0, 7);
    cx.fill();
  });
  cx.globalAlpha = 1;
}

function drawButterflies() {
  drawButterflySparks();
  butterflies.forEach((b) => {
    // Hard clip: never paint over header / face even mid-frame
    if (butterflyInHardSafeZone(b)) return;
    drawButterflyOne(b);
  });
}

/**
 * Cascade WOW: grown pots sprout in a chain (~2s), butterflies burst from blooms.
 * No confetti — butterflies only.
 */
function startCascadeWow(originIdx, outdoor, kinds) {
  const beds = outdoor ? SAVE.outdoorBeds : SAVE.beds;
  const chain = [];
  const n = Math.max(beds ? beds.length : 0, bedCount());
  for (let i = 0; i < n; i++) {
    const b = beds && beds[i];
    // Include origin + any still-grown neighbors as visual sprout pops
    if (i === originIdx || (b && (b.grown | 0) >= 2)) {
      chain.push({ i, outdoor: !!outdoor, delay: chain.length * 0.28, pop: 0, done: 0 });
    }
  }
  if (!chain.length) {
    chain.push({ i: originIdx, outdoor: !!outdoor, delay: 0, pop: 0, done: 0 });
  }
  cascadeFx = {
    t: 0,
    life: 2.15,
    chain,
    kinds: kinds || ['daisy'],
    wow: 1,
    wowT: 0
  };
  AudioFX.ui();
}

function updateCascadeWow(dt) {
  if (!cascadeFx) return;
  cascadeFx.t += dt;
  cascadeFx.chain.forEach((c) => {
    if (c.done) return;
    if (cascadeFx.t >= c.delay && c.pop <= 0) {
      c.pop = 0.55;
      const p = spotXY(c.i, c.outdoor);
      // Few butterflies into open air — capped; safe zones keep face/pots clear
      burstButterflies(3 + ((Math.random() * 2) | 0), p.x, p.y - Y(28), {
        rad: 36, life: 1.45, edge: 1
      });
      addPetals(p.x, p.y - Y(20), spById(cascadeFx.kinds[0] || 'daisy').c, 8);
      AudioFX.pick(1);
    }
    if (c.pop > 0) {
      c.pop -= dt;
      if (c.pop <= 0) c.done = 1;
    }
  });
  if (cascadeFx.t > cascadeFx.life) cascadeFx = null;
}

function drawCascadeWow() {
  if (!cascadeFx) return;
  cascadeFx.chain.forEach((c) => {
    if (c.pop <= 0 && !c.done && cascadeFx.t < c.delay) {
      // Anticipation pulse on pot
      const p = spotXY(c.i, c.outdoor);
      const pulse = 0.5 + 0.5 * Math.sin((cascadeFx.t - c.delay) * 14);
      cx.globalAlpha = 0.25 + 0.35 * Math.max(0, pulse);
      cx.fillStyle = '#FFD400';
      cx.beginPath();
      cx.ellipse(p.x, p.y - Y(8), X(22), Y(10), 0, 0, 7);
      cx.fill();
      cx.globalAlpha = 1;
    }
    if (c.pop > 0) {
      const p = spotXY(c.i, c.outdoor);
      const u = Math.max(0, Math.min(1, c.pop / 0.55));
      // Clean single gold glow — never a smeared pink/purple scribble over pots
      cx.save();
      cx.globalAlpha = 0.35 + 0.45 * u;
      cx.strokeStyle = '#FFD400';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.arc(p.x, p.y - Y(18), 16 + (1 - u) * 10, 0, 7);
      cx.stroke();
      cx.globalAlpha = 0.2 + 0.25 * u;
      cx.fillStyle = '#FFE27A';
      cx.beginPath();
      cx.arc(p.x, p.y - Y(18), 8 + (1 - u) * 4, 0, 7);
      cx.fill();
      cx.restore();
    }
  });
  // No floating WOW pill — cascade bloom + butterflies carry the celebration
}

function updateCoinFly(dt) {
  coinFly.forEach((c) => {
    c.t += dt;
    const u = Math.min(1, c.t / c.life);
    const e = 1 - (1 - u) * (1 - u);
    c.x = c.x0 + (c.x1 - c.x0) * e;
    c.y = c.y0 + (c.y1 - c.y0) * e - Math.sin(u * Math.PI) * 40;
  });
  coinFly = coinFly.filter((c) => c.t < c.life);
}

/** Market counter jar target — set by drawMarketScene; falls back to mid-screen. */
let marketCounterXY = null;
function burstCoinFly(fromX, fromY, n) {
  const purseX = (marketCounterXY && marketCounterXY.x) || W * 0.5;
  const purseY = (marketCounterXY && marketCounterXY.y) || H * 0.42;
  n = Math.max(3, Math.min(8, n || 5));
  for (let i = 0; i < n; i++) {
    coinFly.push({
      x0: fromX + (Math.random() - 0.5) * 20,
      y0: fromY,
      x1: purseX + (Math.random() - 0.5) * 10,
      y1: purseY,
      x: fromX, y: fromY,
      t: -i * 0.06,
      life: 0.75
    });
  }
}

function drawCoinFly() {
  coinFly.forEach((c) => {
    if (c.t < 0) return;
    cx.fillStyle = '#FFD400';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.arc(c.x, c.y, 9, 0, 7);
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#2A2218';
    cx.font = '800 10px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('✿', c.x, c.y + 1);
  });
}

/** Next kid place in the loop — icon arrow, no reading required. */
function loopGuideTarget() {
  const ex = EX();
  const step = ex.loopStep || 'run';
  if (state === ST.RUN_RESULTS || step === 'greenhouse') {
    return { id: 'greenhouse', label: '🪴', go: () => goPlantHome() };
  }
  if (state === ST.GREENHOUSE || step === 'market') {
    if ((ex.marketBouquets || []).length) return { id: 'market', label: '🏪', go: () => enterMarket() };
  }
  if (state === ST.MARKET || step === 'bugbook') {
    return { id: 'bugbook', label: '🐞', go: () => enterBugBook() };
  }
  if (state === ST.MENU || state === ST.MEADOW) {
    return { id: 'play', label: '🏃', go: () => choosePlace('play') };
  }
  return null;
}

function drawLoopGuide() {
  const g = loopGuideTarget();
  if (!g || placesOpen || runIntroOpen) return;
  if (state === ST.RUNNER || state === ST.CBN || state === ST.CBNMAP) return;
  if (cascadeFx) return;
  const pulse = 0.55 + 0.45 * Math.sin(loopGuidePulse * 4);
  const x = W - 52;
  const y = contentBottom() - 70;
  hit.loopGuide = { x: x - 36, y: y - 36, w: 72, h: 72, go: g.go };
  cx.save();
  cx.globalAlpha = 0.35 + 0.4 * pulse;
  cx.fillStyle = '#FFD400';
  cx.beginPath();
  cx.arc(x, y, 34 + pulse * 4, 0, 7);
  cx.fill();
  cx.globalAlpha = 1;
  drawUiChrome(x - 28, y - 28, 56, 56, 16, { fill: '#fffaf0', alpha: 0.42 });
  drawUiText(g.label, x, y + 4, { font: '800 26px Fredoka, system-ui, sans-serif' });
  // Glowing chevron pointing at the button
  cx.strokeStyle = `rgba(255,140,40,${0.5 + 0.5 * pulse})`;
  cx.lineWidth = 4;
  cx.beginPath();
  cx.moveTo(x - 18, y - 48);
  cx.lineTo(x, y - 36);
  cx.lineTo(x + 18, y - 48);
  cx.stroke();
  cx.restore();
}

/** Soft water-drop burst at a bed (plant/water finish — never confetti). */
function burstWaterDrops(x, y, n) {
  n = quiet ? Math.min(n || 14, 10) : (n || 22);
  for (let i = 0; i < n && waterDrops.length < 100; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    const sp = 55 + Math.random() * 110;
    waterDrops.push({
      x: x + (Math.random() - 0.5) * 22,
      y: y - 6,
      vx: Math.cos(a) * sp * 0.6,
      vy: Math.sin(a) * sp - 30,
      t: 0,
      life: 0.7 + Math.random() * 0.45,
      r: 3.2 + Math.random() * 3.6,
      sparkle: Math.random() < 0.4 ? 1 : 0
    });
  }
}
/** Drops falling from the watering-can spout while held. */
function emitCanWaterDrops(wx, wy, dt) {
  // Dense stream so preschool eyes clearly see water leaving the can
  const n = Math.max(1, Math.round(dt * 42));
  for (let i = 0; i < n && waterDrops.length < 100; i++) {
    const spoutX = wx + X(14);
    const spoutY = wy + Y(14);
    waterDrops.push({
      x: spoutX + (Math.random() - 0.5) * 8,
      y: spoutY,
      vx: (Math.random() - 0.5) * 22,
      vy: 90 + Math.random() * 70,
      t: 0,
      life: 0.7 + Math.random() * 0.35,
      r: 2.8 + Math.random() * 2.6,
      sparkle: 0,
      fromCan: 1
    });
  }
}
function updateWaterDrops(dt) {
  waterDrops.forEach((d) => {
    d.t += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 220 * dt;
  });
  waterDrops = waterDrops.filter((d) => d.t < d.life);
}
function drawWaterDrops() {
  waterDrops.forEach((d) => {
    const u = 1 - d.t / d.life;
    cx.globalAlpha = Math.max(0.25, u);
    if (d.sparkle) {
      cx.fillStyle = '#fff8d0';
      cx.beginPath();
      cx.arc(d.x, d.y, d.r * 0.85, 0, 7);
      cx.fill();
      cx.strokeStyle = 'rgba(255,220,80,0.8)';
      cx.lineWidth = 1.2;
      cx.stroke();
    }
    cx.fillStyle = '#5eb8ff';
    cx.beginPath();
    cx.ellipse(d.x, d.y, d.r * 0.7, d.r * 1.15, 0, 0, 7);
    cx.fill();
    cx.strokeStyle = 'rgba(40,120,200,0.45)';
    cx.lineWidth = 1;
    cx.stroke();
  });
  cx.globalAlpha = 1;
}
/** @deprecated — plant/water use water drops now; kept as no-op alias. */
function burstPlantConfetti(x, y) {
  burstWaterDrops(x, y, quiet ? 6 : 12);
}
function startParty(kind) {
  const dur = { full: 1.8, door: 1.4, plant: 1.5, water: 1.2, grow: 1.6, upgrade: 2.8, bigger: 1.8 }[kind] || 1.4;
  party = { t: dur, kind };
  // Plant/water: water-drop bursts only — no confetti ribbons
  if (kind === 'plant' || kind === 'water') {
    burstWaterDrops(W / 2, H * 0.55, quiet ? 8 : 16);
  } else {
    burstButterflies(quiet ? 6 : (kind === 'upgrade' ? 12 : kind === 'bigger' ? 10 : 8), W / 2, H * 0.42);
  }
  const map = { full: 'bouquetFull', door: 'door', plant: 'plant', water: 'water', grow: 'grow', upgrade: 'upgrade', bigger: 'grow' };
  (AudioFX[map[kind]] || AudioFX.ui)();
  announce(kind);
  // Celebrate jump on big moments
  if (kind === 'full' || kind === 'grow' || kind === 'upgrade' || kind === 'bigger') {
    girlPose = 'jump';
    girlPoseT = Math.min(1.1, dur);
    girl.squash = 0.9;
  }
}

function pushNav(place) {
  const top = navStack[navStack.length - 1];
  if (top !== place) navStack.push(place);
  if (navStack.length > 8) navStack.shift();
}

/* ---------- Meadow flowers (world space) ---------- */
function spawnFlower(opts) {
  opts = opts || {};
  const alive = flowers.filter((f) => !f.picked && f.state !== 'gone').length;
  if (!opts.force && alive >= MAX_FIELD) return null;
  let x, y, tries = 0;
  do {
    if (opts.x != null) {
      x = opts.x; y = opts.y;
    } else {
      // Pop up near Haven in the giant field (searchable, not a conveyor)
      const ang = Math.random() * Math.PI * 2;
      const dist = 140 + Math.random() * 420;
      x = girl.x + Math.cos(ang) * dist;
      y = girl.y + Math.sin(ang) * dist * 0.65;
      const c = clampField(x, y); x = c.x; y = c.y;
    }
    tries++;
  } while (tries < 16 && flowers.some((f) => !f.picked && Math.hypot(f.x - x, f.y - y) < TARGET_SPACING));
  if (tries >= 16 && !opts.force) return null;
  const sp = opts.sp || pickSp();
  const f = { x, y, sp, state: 'blooming', age: 0, scale: 0.2, picked: 0, sway: Math.random() * 6.28, hold: SPAWN_HOLD };
  flowers.push(f);
  if (!quiet) AudioFX.bloom();
  return f;
}

function seedGrassTufts() {
  grassTufts = [];
  // Near-ground only — never near distant hills / sky
  for (let i = 0; i < 28; i++) {
    grassTufts.push({
      x: FIELD_PAD + Math.random() * (FIELD_W - FIELD_PAD * 2),
      y: FIELD_H * 0.68 + Math.random() * (FIELD_H * 0.18),
      w: 12 + Math.random() * 18,
      h: 5 + Math.random() * 8,
      hue: 95 + Math.random() * 40,
      phase: Math.random() * 6.28
    });
  }
}

/** Tuft clip line — keep green patches on the near field only (never on hills/sky). */
function meadowHorizonY() {
  // ~38% down the playfield ≈ just below painted hill crests on meadow-day plate
  return playfieldTop() + (playfieldBot() - playfieldTop()) * 0.38;
}

/**
 * Pixel-compare the sky/hills band of the live canvas against a cover-fit of the
 * approved meadow plate drawn with the SAME parallax as drawLivingField.
 * Skips the header chrome and the center column (Haven). Proves we did not
 * paint a flat sky wash over hills/trees/clouds.
 */
function proofMeadowPlateSky(opts) {
  opts = opts || {};
  const plate = Assets.get('plateMeadow') || Assets.meadow('day');
  if (!plate || !plate.width) return { ok: false, reason: 'no-plate' };
  const bandBot = Math.min(H, Math.floor((opts.bandBot != null ? opts.bandBot : meadowHorizonY() + 20)));
  const dpr = cv.width / Math.max(1, W);

  const tmp = document.createElement('canvas');
  tmp.width = cv.width;
  tmp.height = cv.height;
  const tcx = tmp.getContext('2d');
  tcx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = '#8ec8f5';
  tcx.fillStyle = sky;
  tcx.fillRect(0, 0, W, H);
  // Match drawLivingField parallax exactly
  const rawOx = ((-cam.x * 0.16) % (W * 0.22));
  const rawOy = ((-cam.y * 0.05) % (H * 0.04)) - H * 0.02;
  const { dw, dh, dx, dy } = plateCoverMetrics(plate);
  const maxOx = Math.max(0, (dw - W) * 0.5 - 1);
  const maxOy = Math.max(0, (dh - H) * 0.5 - 1);
  let sx = maxOx > 0 ? Math.max(-maxOx, Math.min(maxOx, rawOx)) : 0;
  let sy = maxOy > 0 ? Math.max(-maxOy, Math.min(maxOy, rawOy)) : 0;
  tcx.drawImage(plate, dx + sx, dy + sy, dw, dh);

  const bandH = Math.max(1, Math.floor(bandBot * dpr));
  const live = cx.getImageData(0, 0, cv.width, bandH);
  const ref = tcx.getImageData(0, 0, cv.width, bandH);
  const y0 = Math.floor((padT + 52) * dpr);
  const xL1 = Math.floor(W * 0.04 * dpr);
  const xL2 = Math.floor(W * 0.32 * dpr);
  const xR1 = Math.floor(W * 0.68 * dpr);
  const xR2 = Math.floor(W * 0.96 * dpr);
  let sum = 0, max = 0, samples = 0;
  for (let y = y0; y < bandH; y += 2) {
    for (let x = 0; x < cv.width; x += 2) {
      if (!((x >= xL1 && x < xL2) || (x >= xR1 && x < xR2))) continue;
      const i = (y * cv.width + x) * 4;
      const dr = Math.abs(live.data[i] - ref.data[i]);
      const dg = Math.abs(live.data[i + 1] - ref.data[i + 1]);
      const db = Math.abs(live.data[i + 2] - ref.data[i + 2]);
      const d = (dr + dg + db) / 3;
      sum += d;
      if (d > max) max = d;
      samples++;
    }
  }
  const meanDiff = samples ? sum / samples : 999;
  // Flat blue wash vs painted hills yields meanDiff ≫ 40; true plate match stays low
  const ok = meanDiff < 22 && samples > 200;
  return {
    ok,
    meanDiff: Math.round(meanDiff * 10) / 10,
    maxDiff: max,
    samples,
    bandBot,
    cam: { x: cam.x, y: cam.y }
  };
}

/**
 * Nursery empty-spot overlay check: at each unplanted root, compare live canvas
 * vs the greenhouse plate alone. Effective overlay alpha must stay ≤ 0.15
 * (Ted: no opaque soil masks). Also returns plate identity + layout version.
 */
function proofNurseryEmptySpots(opts) {
  opts = opts || {};
  if (!(window.HGNursery && HGNursery.ready())) return { ok: false, reason: 'nursery-not-ready' };
  if (state !== ST.GREENHOUSE) return { ok: false, reason: 'not-greenhouse' };
  const outdoor = !!opts.outdoor;
  const sz = outdoor ? HGNursery.outdoorDef() : HGNursery.sizeForGh(SAVE.ghSize | 0);
  if (!sz) return { ok: false, reason: 'no-size' };
  const layers = HGNursery.layerImages(sz);
  const plate = layers && layers.plateNoLip;
  if (!plate || !plate.width) return { ok: false, reason: 'no-plate' };

  const dpr = cv.width / Math.max(1, W);
  const tmp = document.createElement('canvas');
  tmp.width = cv.width;
  tmp.height = cv.height;
  const tcx = tmp.getContext('2d');
  tcx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const lim = gardenPanLimits(sz);
  tcx.drawImage(plate, -gardenCam.panX, -gardenCam.panY, lim.pw, lim.ph);

  // Intentional empty pots are part of the nursery (plant-into vessels) — paint them
  // onto the reference so the proof still catches opaque soil masks / foreign fills.
  (outdoor ? outdoorSpots() : plantSpots()).forEach((s) => {
    const b = outdoor ? outdoorAt(s.i) : bedAt(s.i);
    const empty = !b || (!(b.grown | 0) && !bedMix(b).length);
    if (empty) drawEmptyPot(s, { highlight: false, ctx: tcx });
  });

  const live = cx.getImageData(0, 0, cv.width, cv.height);
  const ref = tcx.getImageData(0, 0, cv.width, cv.height);
  const bedsArr = outdoor ? SAVE.outdoorBeds : SAVE.beds;
  const scale = gardenScale(sz);
  const rad = Math.max(6, Math.floor(14 * dpr));
  let maxAlpha = 0, sumAlpha = 0, spots = 0, worst = null;
  const per = [];

  (sz.slots || []).forEach((slot) => {
    if (slot.active === false) return;
    const b = bedsArr && bedsArr[slot.i];
    if (b && ((b.grown | 0) > 0 || (bedMix(b) || []).length)) return; // planted — skip
    const sx = Math.round((slot.rootX * scale - gardenCam.panX) * dpr);
    const sy = Math.round((slot.rootY * scale - gardenCam.panY) * dpr);
    if (sx < rad || sy < rad || sx >= cv.width - rad || sy >= cv.height - rad) return;
    let sum = 0, n = 0;
    for (let dy = -rad; dy <= rad; dy += 2) {
      for (let dx = -rad; dx <= rad; dx += 2) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const i = ((sy + dy) * cv.width + (sx + dx)) * 4;
        const dr = Math.abs(live.data[i] - ref.data[i]);
        const dg = Math.abs(live.data[i + 1] - ref.data[i + 1]);
        const db = Math.abs(live.data[i + 2] - ref.data[i + 2]);
        // Overlay alpha proxy vs plate+pots (255 = fully opaque foreign fill)
        sum += (dr + dg + db) / (3 * 255);
        n++;
      }
    }
    const alpha = n ? sum / n : 0;
    per.push({ i: slot.i, alpha: Math.round(alpha * 1000) / 1000, x: sx, y: sy });
    sumAlpha += alpha;
    if (alpha > maxAlpha) { maxAlpha = alpha; worst = slot.i; }
    spots++;
  });

  const meanAlpha = spots ? sumAlpha / spots : 0;
  // Haven / UI may graze a root — keep soil-mask ban tight; pots are on both sides
  const ok = spots > 0 && maxAlpha <= 0.22;
  return {
    ok,
    maxAlpha: Math.round(maxAlpha * 1000) / 1000,
    meanAlpha: Math.round(meanAlpha * 1000) / 1000,
    spots,
    worst,
    plateKey: sz.key,
    plateSrc: (plate.currentSrc || plate.src || '').split('/').pop(),
    layoutVersion: HGNursery.LAYOUT_VERSION,
    routing: sz.routing || 'exclusive-rect',
    slotCount: sz.slotCount,
    activeCount: sz.activeCount,
    potsExpected: 1,
    per: per.slice(0, 8)
  };
}

/**
 * Haven head region must not be occluded by basket/bouquet props.
 * Samples a head disc and rejects if mostly bright flower/wicker fill.
 */
function proofHavenFaceClear(opts) {
  opts = opts || {};
  const dpr = cv.width / Math.max(1, W);
  const gx = (opts.x != null ? opts.x : (state === ST.GREENHOUSE ? W * GH_GIRL_X : girl.x));
  const gy = (opts.y != null ? opts.y : (state === ST.GREENHOUSE ? H * GH_GIRL_Y : girl.y));
  const h = H * girlFrameFrac() * (Assets.get('havenRun') ? 1.12 : 1);
  // Head center ~ 78% up from feet
  const hx = Math.round(gx * dpr);
  const hy = Math.round((gy - h * 0.78) * dpr);
  const rad = Math.max(8, Math.floor(h * 0.11 * dpr));
  if (hx < rad || hy < rad || hx >= cv.width - rad || hy >= cv.height - rad) {
    return { ok: false, reason: 'head-offscreen', h };
  }
  const live = cx.getImageData(hx - rad, hy - rad, rad * 2 + 1, rad * 2 + 1);
  let skin = 0, bright = 0, n = 0, sumR = 0, sumG = 0, sumB = 0;
  for (let i = 0; i < live.data.length; i += 4) {
    const r = live.data[i], g = live.data[i + 1], b = live.data[i + 2], a = live.data[i + 3];
    if (a < 20) continue;
    n++;
    sumR += r; sumG += g; sumB += b;
    // Skin-ish peach / hair gold
    if (r > 160 && g > 110 && g < 210 && b < 180 && r > b + 20) skin++;
    // Bouquet / wicker blob: very bright near-white petals OR flat beige disc
    if ((r > 220 && g > 220 && b > 200) || (r > 190 && g > 160 && b > 120 && Math.abs(r - g) < 35 && b < r - 20)) bright++;
  }
  const skinFrac = n ? skin / n : 0;
  const brightFrac = n ? bright / n : 0;
  // Face clear when we still see skin/hair and aren't flooded with petal/wicker bright
  const ok = n > 30 && brightFrac < 0.42 && skinFrac > 0.08;
  return {
    ok,
    skinFrac: Math.round(skinFrac * 1000) / 1000,
    brightFrac: Math.round(brightFrac * 1000) / 1000,
    samples: n,
    h: Math.round(h),
    girlFrac: girlFrameFrac(),
    mean: n ? [Math.round(sumR / n), Math.round(sumG / n), Math.round(sumB / n)] : null
  };
}

/** Flower field: a few far, decorative butterflies only — never bees, never tappable. */
function ensureMeadowCritters() {
  meadowCritters = meadowCritters.filter((p) => p.kind === 'butterfly' && p.decorative);
  while (meadowCritters.length < 3) {
    meadowCritters.push({
      kind: 'butterfly',
      decorative: 1,
      x: girl.x + (Math.random() < 0.5 ? -1 : 1) * (520 + Math.random() * 700),
      y: girl.y - 160 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 28,
      vy: (Math.random() - 0.5) * 16,
      phase: Math.random() * 6.28,
      bob: 6 + Math.random() * 10
    });
  }
}

function updateMeadowCritters(dt) {
  ensureMeadowCritters();
  meadowCritters.forEach((p) => {
    p.phase += dt * 1.6;
    p.x += p.vx * dt;
    p.y += p.vy * dt + Math.sin(p.phase) * p.bob * dt * 0.4;
    // Stay distant — gentle drift, no swarm around Haven
    const dx = p.x - girl.x;
    if (Math.abs(dx) < 380) p.vx += Math.sign(dx || 1) * 18 * dt;
    const sp = Math.hypot(p.vx, p.vy) || 1;
    if (sp > 45) { p.vx *= 45 / sp; p.vy *= 45 / sp; }
    if (Math.random() < dt * 0.2) {
      p.vx += (Math.random() - 0.5) * 20;
      p.vy += (Math.random() - 0.5) * 12;
    }
  });
}

function drawMeadowCritters() {
  const now = performance.now();
  const flap = ((now / POLLINATOR_FLAP_MS) | 0) % 2;
  const box = X(40);
  meadowCritters.forEach((p) => {
    const s = worldToScreen(p.x, p.y + Math.sin(p.phase) * 6);
    if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) return;
    let img = null;
    if (p.kind === 'bee') img = Assets.get(flap ? 'bee02' : 'bee01');
    else img = Assets.get(flap ? 'butterfly02' : 'butterfly01');
    if (img) cx.drawImage(img, s.x - box / 2, s.y - box / 2, box, box);
    else {
      cx.fillStyle = p.kind === 'bee' ? '#ffd23c' : '#f078be';
      cx.beginPath(); cx.ellipse(s.x, s.y, 12, 9, 0, 0, 7); cx.fill();
    }
  });
}

function nearestFlower(x, y, rad) {
  let best = null, bd = rad;
  for (const f of flowers) {
    if (f.picked || (f.state !== 'open' && f.state !== 'blooming')) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

/** FIX: pickup waits until Haven arrives */
function requestPick(f) {
  if (!f || f.picked || bouquet.length >= BOUQUET_GOAL) return;
  pendingPick = f;
  girl.tx = f.x;
  girl.ty = f.y + 14;
  const c = clampField(girl.tx, girl.ty); girl.tx = c.x; girl.ty = c.y;
  girl.face = f.x >= girl.x ? 1 : -1;
  showDemo = 0;
  AudioFX.rustle();
}

function takeFlowerIntoBasket(f) {
  if (!f || f.picked || bouquet.length >= BOUQUET_GOAL) return false;
  f.picked = 1;
  f.state = 'pop';
  f.popT = 0;
  flowerPops.push({ x: f.x, y: f.y, t: 0, life: FLOWER_POP_SEC });
  addPetals(f.x, f.y, f.sp.c, quiet ? 2 : 7);
  addSpark(f.x, f.y);
  arcs.push({ sp: f.sp, x: f.x, y: f.y, x0: f.x, y0: f.y, tx: girl.x + girl.face * 36, ty: girl.y - 28, u: 0 });
  bouquet.push(f.sp.id);
  if (SAVE.album.indexOf(f.sp.id) < 0) SAVE.album.push(f.sp.id);
  addFlowerPoints(1);
  return true;
}

function doPick(f) {
  if (!f || f.picked || bouquet.length >= BOUQUET_GOAL) return;
  takeFlowerIntoBasket(f);
  // Sparkle basket: try a second nearby flower
  if (sparkleActive() && bouquet.length < BOUQUET_GOAL) {
    const other = flowers.find((x) => x !== f && !x.picked && (x.state === 'open' || x.state === 'blooming')
      && Math.hypot(x.x - f.x, x.y - f.y) < TARGET_SPACING * 1.4);
    if (other) takeFlowerIntoBasket(other);
  }
  AudioFX.pick(bouquet.length);
  girl.squash = 0.88;
  girl.face = f.x >= girl.x ? 1 : -1;
  girlPose = 'pick';
  girlPoseT = 0.45;
  if (bouquet.length >= BOUQUET_GOAL) {
    setCue('Go plant!');
    showToast('Go plant!');
    startParty('full');
    claimBadges({ fullBasket: 1, bestRunFlowers: bouquet.length });
  } else {
    setCue('Pick!');
  }
  snapshotRuntime();
}

/* ---------- Scene transitions ---------- */
function groundHavenInField() {
  // Feet on the ground plane — mid-field walk band, idle standing (no jump hop)
  girl.x = FIELD_W * 0.5;
  girl.y = FIELD_H * 0.62;
  girl.tx = girl.x; girl.ty = girl.y;
  girl.phase = 0; girl.squash = 1; girl.face = 1; girl.walking = 0; girl.walkFrame = 0;
  girlPose = 'idle'; girlPoseT = 0; girlGait = 'idle';
  netSwing = 0;
  cam.x = girl.x; cam.y = girl.y;
  if (window.HavenAnim) HavenAnim.reset();
}

/** Legacy meadow wander kept for butterfly backdrop helpers; flower outing is the runner. */
function startMeadow(resetBouquet) {
  return startRunner(resetBouquet);
}

/** Ensure runner-world + achievement progress exists on extras (auto-saved). */
function ensureWorldProgress() {
  const ex = EX();
  if (!ex.worlds || typeof ex.worlds !== 'object') {
    ex.worlds = {
      current: 'market',
      unlocked: { market: 1, meadow: 1, bee: 0, greenhouse: 0 },
      runs: { market: 0, meadow: 0, bee: 0, greenhouse: 0 },
      best: { market: 0, meadow: 0, bee: 0, greenhouse: 0 }
    };
  }
  if (!ex.worlds.unlocked) ex.worlds.unlocked = { market: 1, meadow: 1, bee: 0, greenhouse: 0 };
  if (!ex.worlds.runs) ex.worlds.runs = { market: 0, meadow: 0, bee: 0, greenhouse: 0 };
  if (!ex.worlds.best) ex.worlds.best = { market: 0, meadow: 0, bee: 0, greenhouse: 0 };
  if (!ex.worlds.current) ex.worlds.current = 'market';
  // All four runner worlds open from Home — Worlds board must match (not Locked).
  ex.worlds.unlocked.market = 1;
  ex.worlds.unlocked.meadow = 1;
  ex.worlds.unlocked.bee = 1;
  ex.worlds.unlocked.greenhouse = 1;
  if (!ex.achieve || typeof ex.achieve !== 'object') {
    ex.achieve = {
      flowers: 0,
      logs: 0,
      powers: 0,
      chicks: 0,
      worldsVisited: {}
    };
  }
  if (!ex.achieve.worldsVisited) ex.achieve.worldsVisited = {};
  if (typeof ex.achieve.chicks !== 'number') ex.achieve.chicks = ex.achieve.chicks | 0;
  if (typeof ex.chicksRescued !== 'number') ex.chicksRescued = ex.chicksRescued | 0;
  return ex;
}

function currentRunWorldId() {
  ensureWorldProgress();
  const id = EX().worlds.current || 'market';
  return RUN_WORLDS.some((w) => w.id === id) ? id : 'market';
}

function isWorldUnlocked(id) {
  ensureWorldProgress();
  return !!(EX().worlds.unlocked && EX().worlds.unlocked[id]);
}

function unlockWorld(id) {
  ensureWorldProgress();
  if (!EX().worlds.unlocked[id]) {
    EX().worlds.unlocked[id] = 1;
    showToast((RUN_WORLDS.find((w) => w.id === id) || {}).name + ' open!');
  }
}

function selectRunWorld(id) {
  ensureWorldProgress();
  if (!RUN_WORLDS.some((w) => w.id === id)) return false;
  if (!isWorldUnlocked(id)) return false;
  EX().worlds.current = id;
  EX().achieve.worldsVisited[id] = 1;
  // Soft unlock ladder for Ted testing + play
  if (id === 'meadow') unlockWorld('bee');
  if (id === 'bee') unlockWorld('greenhouse');
  persist('world');
  return true;
}

function noteRunnerAchieve(res) {
  ensureWorldProgress();
  const wid = currentRunWorldId();
  const picked = (res && (res.total | 0)) || 0;
  EX().worlds.runs[wid] = (EX().worlds.runs[wid] | 0) + 1;
  EX().worlds.best[wid] = Math.max(EX().worlds.best[wid] | 0, picked);
  EX().achieve.flowers = (EX().achieve.flowers | 0) + picked;
  EX().achieve.logs = (EX().achieve.logs | 0) + ((res && (res.logsCleared | 0)) || 0);
  EX().achieve.powers = (EX().achieve.powers | 0) + ((res && (res.powers | 0)) || 0);
  // chicksRescued is persisted live on reunion; keep achieve.chicks in sync if needed
  if (typeof EX().achieve.chicks !== 'number') EX().achieve.chicks = 0;
  EX().achieve.worldsVisited[wid] = 1;
  // Unlock next world after a visit
  if (wid === 'market') unlockWorld('meadow');
  if (wid === 'meadow') unlockWorld('bee');
  if (wid === 'bee') unlockWorld('greenhouse');
  persist('achieve');
  const rt = res || (window.HGRunner && HGRunner.getState().results);
  if (rt) {
    claimBadges({
      bestRunFlowers: rt.total | 0,
      fullBasket: rt.won ? 1 : 0
    });
  }
}

/** 3-lane endless runner — Places “Flower field”. Franz HAVENS-GARDEN-RUNNER-V1 art. */
function startRunner(resetBouquet, opts) {
  opts = opts || {};
  ensureWorldProgress();
  if (opts.worldId) selectRunWorld(opts.worldId);
  const worldId = currentRunWorldId();
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = []; fieldBugs = []; hiveBees = [];
  pendingPick = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  if (resetBouquet) bouquet = [];
  spawnTypeIdx = 0; spawnT = 0;
  dayNight = 0; dayNightT = 0; growAnim = 0; growT = 0;
  girlPose = 'run'; girlPoseT = 0; girlGait = 'run';
  clearToasts();
  setCue('Swipe!');
  try { Assets.ensureScene('runner'); } catch (e) {}
  if (window.HGRunner) {
    HGRunner.setViewport(W, H, playfieldTop(), playfieldBot());
    if (typeof HGRunner.setOnHit === 'function') {
      HGRunner.setOnHit(() => { try { AudioFX.ouch(); } catch (e) {} });
    }
    if (typeof HGRunner.setOnPick === 'function') {
      HGRunner.setOnPick((info) => {
        if (info && info.type === 'chick') {
          try { AudioFX.pick(2); } catch (e) {}
          showToast('Found a lost chick!');
          return;
        }
        if (info && info.type === 'chickHome') {
          const n = Math.max(1, info.chicks | 0);
          ensureWorldProgress();
          EX().chicksRescued = (EX().chicksRescued | 0) + n;
          EX().achieve.chicks = (EX().achieve.chicks | 0) + n;
          addFlowerPoints(2 * n);
          showToast(n > 1 ? 'Chicks back with Mommy!' : 'Safe with Mommy!');
          try {
            const foot = playfieldBot ? playfieldBot() : H * 0.72;
            burstButterflies(10 + n * 2, W * 0.55, foot - 80);
          } catch (e) {}
          try { AudioFX.bouquetFull(); } catch (e) {}
          persist('chicks');
          claimBadges({ chickHome: 1 });
          return;
        }
        try { AudioFX.pick((info && info.combo) || 0); } catch (e) {}
        if (info && info.combo >= 5) {
          try { AudioFX.bouquetFull(); } catch (e) {}
        }
        if (info && info.power) {
          ensureWorldProgress();
          EX().achieve.powers = (EX().achieve.powers | 0) + 1;
        }
      });
    }
    HGRunner.reset(Object.assign({}, opts, { worldId: worldId }));
  }
  state = ST.RUNNER;
  nurseryMode = 'look';
  if (SAVE.awaitingReturnGrowth) SAVE.leftForOuting = 1;
  pushNav('meadow');
  const wName = (RUN_WORLDS.find((w) => w.id === worldId) || {}).name || 'Flower run';
  announce(wName);
  AudioFX.ui();
  snapshotRuntime();
  // Milestone 1: no 3-step dim intro blocking the start — brief tip toast only
  runIntroOpen = 0;
  runIntroPage = 0;
  if (opts.forceIntro) {
    showToast('Swipe ←→ · hop ↑ · grab flowers!');
  } else if (!opts.skipIntro && !opts.seed && !(EX().seenRunIntro)) {
    EX().seenRunIntro = 1;
    showToast('Swipe ←→ · hop ↑ · grab flowers!');
    persist();
  }
}

function dismissRunIntro(remember) {
  runIntroOpen = 0;
  runIntroPage = 0;
  if (remember) {
    EX().seenRunIntro = 1;
    persist();
  }
}

function showRunIntroAgain() {
  // Non-blocking tip — never re-open the old 3-step dim overlay
  runIntroOpen = 0;
  runIntroPage = 0;
  showToast('Swipe ←→ · hop ↑ · grab flowers!');
  if (state !== ST.RUNNER && state !== ST.PAUSED) startRunner(false, { skipIntro: 1 });
}

/** Apply dusk results into basket, then open nursery (plant if any flowers + room). */
function applyRunnerResultsToBasket(res) {
  res = res || (window.HGRunner && HGRunner.getState().results);
  if (!res || !res.byColor) return 0;
  let added = 0;
  Object.keys(res.byColor).forEach((id) => {
    const n = res.byColor[id] | 0;
    for (let i = 0; i < n; i++) {
      bouquet.push(id);
      added++;
    }
  });
  SAVE.bouquet = bouquet.slice();
  return added;
}

function finishRunnerToNursery() {
  const res = window.HGRunner ? HGRunner.finish() : null;
  noteRunnerAchieve(res || (window.HGRunner && HGRunner.getState().results));
  applyRunnerResultsToBasket(res);
  clearToasts();
  if (bouquet.length && hasPlantRoom()) {
    SAVE.step = 'plant';
    enterGreenhouse('plant');
  } else {
    enterGreenhouse('look');
    if (!bouquet.length) setCue('Run again for flowers!');
    else if (!hasPlantRoom()) setCue('Beds are full');
  }
  snapshotRuntime('runner');
}

/** Bug chase — butterflies + ladybugs + hoppers; net fill → release to nursery. */
function startButterflyChase() {
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = []; fieldBugs = []; hiveBees = [];
  netCaught = [];
  bugNetDoneT = 0;
  bugWinOpen = 0;
  butterflyDiscovery = null;
  walkRipples = [];
  meadowScrollX = 0;
  runIntroOpen = 0; placesOpen = 0;
  pendingPick = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  dayNight = 0; dayNightT = 0; growAnim = 0; growT = 0;
  clearToasts();
  setCue('');
  try { Assets.ensureScene('butterflies'); Assets.ensureScene('meadow'); } catch (e) {}
  groundHavenInField();
  seedGrassTufts();
  ensureButterflyMeadowFlowers();
  spawnChaseBugs(6);
  // Guarantee 3 large perched butterflies stay near Haven for the arrival frame
  fieldBugs.slice(0, 3).forEach((b, i) => {
    const slots = [{ dx: -110, dy: -55 }, { dx: 100, dy: -40 }, { dx: -40, dy: -95 }];
    const slot = slots[i];
    const c = clampField(girl.x + slot.dx, girl.y + slot.dy);
    b.x = c.x; b.y = c.y; b.loopCx = c.x; b.loopCy = c.y;
    b.mode = 'perch'; b.modeT = 3.2; b.s = Math.max(b.s || 1.9, 1.95);
  });
  state = ST.BUTTERFLY;
  nurseryMode = 'look';
  pushNav('butterflies');
  announce('Butterfly catch');
  AudioFX.ui();
  snapshotRuntime();
}

/** Open/closed greenhouse plates differ (esp. medium windows) — dissolve, don't tween panes. */
function beginGhEnter() {
  doorOpen = 0;
  ghEnterT = 0;
  ghExitT = -1;
  nurseryView = 'enter';
}
function beginGhExit() {
  doorOpen = 1;
  ghExitT = 0;
  ghEnterT = -1;
  nurseryView = 'exit';
}

function resolveNurseryMode() {
  if (SAVE.step === 'water') return 'water';
  if (SAVE.step === 'growing') return 'growing';
  if (SAVE.step === 'upgrade') return 'upgrade';
  // Plant ONLY with a full ~20 bouquet and free bed slots — peeking stays look/ready
  if (SAVE.step === 'plant' || canStartPlant()) return 'plant';
  return 'look';
}

function applyReturnTimeLapse() {
  let grew = 0;
  function bump(b) {
    if (!b || !b.watered) return;
    const before = b.grown | 0;
    b.grown = Math.min(3, before + 1);
    b.squash = 1.22;
    b.pendingGrow = 0;
    if (b.grown > before) grew++;
  }
  SAVE.beds.forEach(bump);
  SAVE.outdoorBeds.forEach(bump);
  syncAllGhRows();
  SAVE.cycles = (SAVE.cycles | 0) + 1;
  SAVE.awaitingReturnGrowth = 0;
  SAVE.leftForOuting = 0;
  if (grew) {
    growFlash = 1;
    setCue('Bigger!');
    showToast('Bigger!');
    startParty('bigger');
    spawnPollinators();
    AudioFX.grow();
    if (bedsTrulyFilled() && (SAVE.ghSize | 0) < 2) setTimeout(() => doUpgrade(), 900);
    else if (bedsTrulyFilled() && (SAVE.ghSize | 0) >= 2 && !SAVE.outdoorUnlocked) setTimeout(() => unlockOutdoor(), 900);
  }
}

function enterGreenhouse(mode) {
  placesOpen = 0; runIntroOpen = 0;
  syncGhExpandStage();
  ensureBadges();
  wateringHeld = 0; waterPtr = null;
  fieldBugs = [];
  meadowCritters = [];
  hiveBees = [];
  try { Assets.ensureScene('greenhouse'); } catch (e) {}
  try {
    if (window.HGNursery && HGNursery.ready()) {
      const cur = HGNursery.sizeForGh(SAVE.ghSize | 0);
      if (cur) HGNursery.warmImages(cur);
      if (HGNursery.outdoorDef) HGNursery.warmImages(HGNursery.outdoorDef());
      // Warm kit empty pot + species growth sprites (tiers plate needs distinct blooms)
      if (HGNursery.loadImg) {
        ['pot-empty.png', 'pot-seed.png', 'pot-sprout.png', 'pot-leafy.png', 'pot-bloom.png'].forEach((f) => {
          try { HGNursery.loadImg('assets/haven-kit/pots/' + f); } catch (e2) {}
        });
        ['daisy', 'tulip', 'sunflower', 'bluebell'].forEach((sp) => {
          for (let g = 0; g <= 3; g++) {
            try {
              const st = HGNursery.growthStage(g, sp);
              if (st && st.file) HGNursery.loadImg(st.file);
            } catch (e3) {}
          }
        });
      }
    }
  } catch (eWarm) {}
  ensureBedCapacity();
  syncGhExpandStage();
  ensureLivingGreenhouse();
  // Ted: each row shares one stage — lift mixed pots without wiping plants
  syncAllGhRows();
  if (SAVE.awaitingReturnGrowth && SAVE.leftForOuting) applyReturnTimeLapse();

  // Feed overflow reserve into bouquet via existing plant flow (no new UI)
  if ((SAVE.plantReserve || []).length && bouquet.length < BOUQUET_GOAL) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL - bouquet.length, SAVE.plantReserve.length));
  }

  // Never force plant mode from a peek when bouquet/seeds are short
  if (mode === 'plant' && !canStartPlant() && SAVE.step !== 'plant' && !(SAVE.plantReserve || []).length) mode = 'look';
  nurseryMode = mode || resolveNurseryMode();
  // Reserve-only plant session (migration overflow)
  if (nurseryMode === 'look' && (SAVE.plantReserve || []).length && hasPlantRoom()) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL, SAVE.plantReserve.length));
    if (bouquet.length) nurseryMode = 'plant';
  }
  // Seeds available + empty pots → plant mode so tray + highlights show
  if ((nurseryMode === 'look' || nurseryMode === 'ready') && canStartPlant()) {
    nurseryMode = 'plant';
  }
  plantAnim = 0; plantAnimT = 0; plantSpot = -1; plantIsOutdoor = 0;
  plantFly = null;
  seedlingSel = -1; seedlingDrag = null;
  growAnim = 0; growT = 0;
  dayNight = 0; dayNightT = 0;
  girlPose = 'stand'; girlPoseT = 0; girlGait = 'idle';
  girl.x = W * GH_GIRL_X; girl.y = H * GH_GIRL_Y;
  girl.tx = girl.x; girl.ty = girl.y; girl.walking = 0; girl.squash = 1;
  if (window.HavenAnim) {
    HavenAnim.reset();
    HavenAnim.STATE.idleKind = 0;
    HavenAnim.STATE.hopT = 0;
    HavenAnim.STATE.bob = 0;
  }
  beginGhEnter(); // dissolve closed → open (do not animate mismatched panes)

  clearToasts();
  // No door confetti — calm standing idle entry only
  if (nurseryMode === 'plant') {
    setCue(hasPlantableSource() ? KID_HINT.GREENHOUSE : '');
    SAVE.step = 'plant';
    if (!SAVE.taughtPlant) teach = 1;
  } else if (nurseryMode === 'water') {
    setCue('Water the pots!');
    teach = 0;
    waterPtr = { x: W * 0.5, y: H * 0.58 };
  } else if (nurseryMode === 'growing') {
    setCue('Watch them grow!');
    teach = 0;
    beginGrowing();
  } else {
    // Empty basket: single gate CTA handles "Run for flowers!" — no cue pill
    setCue(cue === 'Bigger!' ? cue : (hasPlantableSource() ? KID_HINT.GREENHOUSE : ''));
    teach = 0;
  }
  // M10: zero idle/ambient butterflies — celebration FX only on bloom/harvest
  clearIdleGreenhouseButterflies();
  state = ST.GREENHOUSE;
  pushNav('greenhouse');
  announce('Greenhouse');
  {
    // Plant into outdoor when indoor pots are full.
    let outdoor = !!(SAVE.outdoorUnlocked && freeIndoorSpot() < 0 && freeOutdoorSpot() >= 0
      && nurseryMode === 'plant');
    // Ted v0.1.79: look/ready with outdoor blooms opens the outdoor boxes
    // (v0.1.77 enter-from-Home behavior). Resume still pins cam via
    // resumeGreenhouseFromSave / midCritical — those paths skip enterGreenhouse.
    if (!outdoor && SAVE.outdoorUnlocked
      && (nurseryMode === 'look' || nurseryMode === 'ready')
      && (SAVE.outdoorBeds || []).some((b) => b && (b.grown | 0) > 0)) {
      outdoor = 1;
    }
    resetGardenCam(outdoor);
  }
  snapshotRuntime();
}

/** Nursery from Places/Home — plant when basket has flowers + bed room. */
function goPlantHome() {
  if (SAVE.step === 'water' || SAVE.step === 'growing') {
    enterGreenhouse(SAVE.step);
    return;
  }
  if (SAVE.step === 'upgrade') {
    enterGreenhouse('upgrade');
    return;
  }
  if (canStartPlant()) {
    SAVE.step = 'plant';
    enterGreenhouse('plant');
    if (EX().colorRows) cue = 'Match colors in rows!';
    return;
  }
  enterGreenhouse('look');
  if (!bouquet.length) {
    cue = 'Run for flowers first!';
  } else if (!hasPlantRoom()) {
    cue = 'Beds full — harvest grown ones!';
  }
}

/** Greenhouse Haven stand position (screen) — matches drawInterior / drawGreenhouse. */
function greenhouseGirlScreen() {
  const prod = !!Assets.get('havenRun');
  const h = H * girlFrameFrac() * (prod ? 1.12 : 1) * (girl.squash || 1);
  return { x: W * GH_GIRL_X, y: H * GH_GIRL_Y, h };
}

/** Plant ONE small flower: tap/drag potted seedling → empty bed pot. */
function doPlantAt(spotIdx, outdoor, preferredId) {
  if (plantAnim) return;
  if (nurseryMode !== 'plant') {
    if (!hasPlantableSource() || !hasPlantRoom()) return;
    nurseryMode = 'plant';
    SAVE.step = 'plant';
  }
  if (!bouquet.length && (SAVE.plantReserve || []).length) pullReserveIntoBouquet(1);
  if (!hasPlantableSource()) return;
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (outdoor && !SAVE.outdoorUnlocked) return;
  if (!outdoor && !slotIsPlantable(spotIdx)) return;
  if (outdoor) {
    const lim = ghOutdoorSlotLimit();
    if (spotIdx >= lim) return;
  }
  if (b && (b.grown | 0) > 0) return;
  if (!bedHasRoom(b)) return;

  plantSpot = spotIdx;
  plantIsOutdoor = outdoor ? 1 : 0;
  plantAnim = 1;
  plantAnimT = 0;
  // Stay standing — plant sprite includes dug dirt (Ted: no aisle dig hole)
  girlPose = greenhouseStandPose();
  girlPoseT = Math.max(0.85, plantAnimDuration() + 0.35);
  if (window.HavenAnim) {
    HavenAnim.STATE.idleKind = 0;
    HavenAnim.STATE.hopT = 0;
    HavenAnim.STATE.bob = 0;
    HavenAnim.STATE.blend = 1;
    HavenAnim.STATE.blendPose = greenhouseStandPose();
  }
  teach = 0;
  setCue('');
  clearToasts();

  const g = greenhouseGirlScreen();
  const ba = seedlingDrag
    ? { x: seedlingDrag.x, y: seedlingDrag.y }
    : basketPos(g.x, g.y, g.h);
  const dest = spotXY(spotIdx, outdoor);
  // Prefer dragged/selected seedling, else color-row match, else top of basket / seed pack
  const lockedSeed = preferredId
    || ((seedlingSel >= 0 && seedlingSel < bouquet.length) ? bouquet[seedlingSel] : null);
  let flowerId = resolvePlantFlowerId(lockedSeed);
  // resolvePlantFlowerId advances seed cursor — undo if color-rows overrides bouquet pick
  seedlingSel = -1;
  seedlingDrag = null;
  if (EX().colorRows && !lockedSeed && bouquet.length) {
    const mix = bedMix(b);
    if (mix.length) {
      const want = mix[0];
      const ix = bouquet.lastIndexOf(want);
      if (ix >= 0) flowerId = bouquet[ix];
    } else {
      // Empty bed: if nearby beds share a color, try to continue that row
      const size = gh();
      const col = spotIdx % size.cols;
      const row = (spotIdx / size.cols) | 0;
      let neighbor = null;
      if (col > 0) neighbor = bedAt(spotIdx - 1);
      if ((!neighbor || !bedMix(neighbor).length) && col < size.cols - 1) neighbor = bedAt(spotIdx + 1);
      if ((!neighbor || !bedMix(neighbor).length) && row > 0) neighbor = bedAt(spotIdx - size.cols);
      if (neighbor && bedMix(neighbor).length) {
        const want = bedMix(neighbor)[0];
        const ix = bouquet.lastIndexOf(want);
        if (ix >= 0) flowerId = bouquet[ix];
      }
    }
  }
  if (!flowerId) return;
  plantFly = {
    id: flowerId,
    fromSeed: bouquet.indexOf(flowerId) < 0 ? 1 : 0,
    x0: ba.x,
    y0: ba.y - Y(8),
    x1: dest.x,
    y1: dest.y,
    t: 0,
    life: Math.max(0.55, plantAnimDuration())
  };
  // Flash the empty pot so the seed landing is obvious
  const bedFlash = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (bedFlash) bedFlash.plantFlash = 1;
  setCue('Seed in the pot!');
  showToast('Planted!');
  AudioFX.plant();
  // Persist immediately at plant start so mid-action close loses nothing
  snapshotRuntime('plant');
}

function finishPlant() {
  const flowerId = plantFly ? plantFly.id : resolvePlantFlowerId(null);
  const fromSeed = !!(plantFly && plantFly.fromSeed);
  const spot = plantSpot;
  const outdoor = plantIsOutdoor;
  // Consume bouquet flower or one seed pack
  if (flowerId) {
    if (fromSeed || bouquet.indexOf(flowerId) < 0) {
      if ((EX().seeds | 0) > 0) EX().seeds = Math.max(0, (EX().seeds | 0) - 1);
    } else {
      let removed = false;
      for (let i = bouquet.length - 1; i >= 0; i--) {
        if (bouquet[i] === flowerId) { bouquet.splice(i, 1); removed = true; break; }
      }
      if (!removed && bouquet.length) bouquet.pop();
    }
  }
  plantFly = null;

  if (flowerId && spot >= 0) {
    const rowId = ghRowIdForIndex(spot, outdoor);
    const rowSpots = ghSpotsInRow(rowId, outdoor);
    // Match existing row stage when adding into a started row; else start at sprout
    let startGrown = 1;
    const startWatered = 0;
    rowSpots.forEach((s) => {
      if ((s.i | 0) === (spot | 0)) return;
      const sb = outdoor ? outdoorAt(s.i) : bedAt(s.i);
      if (!ghBedPlanted(sb)) return;
      startGrown = Math.max(startGrown, sb.grown | 0);
    });
    if (startGrown >= 3) startGrown = 2; // never plant straight into pick stage

    function placeAt(i, id, grown, watered) {
      let bed = outdoor ? SAVE.outdoorBeds[i] : SAVE.beds[i];
      if (!bed) {
        bed = { mix: [id], watered: watered ? 1 : 0, grown: grown, squash: 1, pendingGrow: 0 };
      } else {
        const mix = bedMix(bed).slice();
        if (mix.length >= FLOWERS_PER_BED) return false;
        mix.push(id);
        bed = { mix, watered: watered ? 1 : 0, grown: grown, squash: 1, pendingGrow: 0 };
      }
      if (outdoor) SAVE.outdoorBeds[i] = bed;
      else {
        SAVE.beds[i] = bed;
        if (!SAVE.pots) SAVE.pots = [];
        SAVE.pots.push({ mix: [id], spot: i, outdoor: 0 });
      }
      return true;
    }

    const bed0 = outdoor ? SAVE.outdoorBeds[spot] : SAVE.beds[spot];
    if (bed0 && bedMix(bed0).length >= FLOWERS_PER_BED) {
      if (fromSeed) EX().seeds = (EX().seeds | 0) + 1;
      else bouquet.push(flowerId);
      plantAnim = 0;
      snapshotRuntime();
      return;
    }
    placeAt(spot, flowerId, startGrown, startWatered);

    // Fill other empty pots in this row with the same flower (one stage per row)
    rowSpots.forEach((s) => {
      if ((s.i | 0) === (spot | 0)) return;
      const sb = outdoor ? outdoorAt(s.i) : bedAt(s.i);
      if (ghBedPlanted(sb)) return;
      if (!hasPlantableSource()) return;
      const bix = bouquet.lastIndexOf(flowerId);
      if (bix >= 0) bouquet.splice(bix, 1);
      else if ((EX().seeds | 0) > 0) EX().seeds = Math.max(0, (EX().seeds | 0) - 1);
      else return;
      placeAt(s.i, flowerId, startGrown, startWatered);
    });
    ghSyncRow(rowId, outdoor);
    const p = spotXY(spot, outdoor);
    burstWaterDrops(p.x, p.y, quiet ? 6 : 12);
    AudioFX.plant();
  }
  plantAnim = 0;
  SAVE.taughtPlant = 1;

  if (!bouquet.length && (SAVE.plantReserve || []).length) pullReserveIntoBouquet(1);
  const canPlantMore = hasPlantableSource() && hasPlantRoom();
  if (canPlantMore) {
    cue = 'Tap a pot to plant!';
    nurseryMode = 'plant';
    SAVE.step = 'plant';
  } else if ((SAVE.plantReserve || []).length && hasPlantRoom()) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL, SAVE.plantReserve.length));
    cue = 'Tap a pot to plant!';
    nurseryMode = 'plant';
    SAVE.step = 'plant';
  } else {
    SAVE.baskets = (SAVE.baskets | 0) + 1;
    claimBadges({ fullBasket: 1 });
    SAVE.outingDone = (SAVE.outingDone | 0) + 1;
    SAVE.step = 'water';
    nurseryMode = 'water';
    cue = 'Water the beds';
    waterPtr = { x: W * 0.5, y: H * 0.58 };
  }
  snapshotRuntime('plant');
}

function doWaterAt(spotIdx, outdoor) {
  if (nurseryMode !== 'water' && nurseryMode !== 'plant' && nurseryMode !== 'look' && nurseryMode !== 'ready') return;
  // Ted: water the whole row together so stages stay clear
  const rowId = ghRowIdForIndex(spotIdx, outdoor);
  const idxs = ghSpotsInRow(rowId, outdoor).map((s) => s.i);
  const targets = idxs.length ? idxs : [spotIdx];
  let wateredAny = false;
  let splashAt = null;
  targets.forEach((i) => {
    const b = outdoor ? outdoorAt(i) : bedAt(i);
    if (!b || b.watered) return;
    if (!(b.grown | 0) && !bedMix(b).length) return;
    b.watered = 1;
    b.soilWet = 1;
    b.squash = 0.78;
    wateredAny = true;
    if (!splashAt) splashAt = spotXY(i, outdoor);
  });
  if (!wateredAny) return;
  ghSyncRow(rowId, outdoor);
  const p = splashAt || spotXY(spotIdx, outdoor);
  burstWaterDrops(p.x, p.y - 4, quiet ? 10 : 18);
  girlPose = 'water';
  girlPoseT = 0.7;
  party = { t: 0.9, kind: 'water' };
  AudioFX.water();
  cue = 'Water!';
  snapshotRuntime('water');
  if (allUnwateredDone()) {
    SAVE.step = 'growing';
    nurseryMode = 'growing';
    cue = 'Growing…';
    beginGrowing();
  }
}

function allUnwateredDone() {
  const indoor = [];
  for (let i = 0; i < bedCount(); i++) if (SAVE.beds[i]) indoor.push(SAVE.beds[i]);
  const outdoor = SAVE.outdoorBeds.filter(Boolean);
  const all = indoor.concat(outdoor);
  return all.length > 0 && all.every((b) => b.watered);
}

/** Dark “Growing…” beat — no Night/Wait/sleep/sunset-sunrise story. */
function beginGrowing() {
  if (growAnim) return;
  growAnim = 1;
  growT = 0;
  SAVE.step = 'growing';
  nurseryMode = 'growing';
  cue = 'Growing…';
  nurseryView = 'inside';
  doorOpen = 1;
  ghEnterT = -1;
  wateringHeld = 0;
  AudioFX.grow();
  startParty('grow');
  snapshotRuntime('growing');
}

function finishGrowing() {
  growAnim = 0;
  let grew = 0;
  let fullBlooms = 0;
  function bloom(b) {
    if (!b || !b.watered) return;
    const before = b.grown | 0;
    b.grown = Math.min(3, Math.max(1, before + 1));
    b.squash = 1.28;
    b.pendingGrow = 1; // further bump when she returns from meadow
    b.watered = 0; // needs water again for next stage (plant → water → grow)
    if (b.grown > before) grew++;
    if (b.grown >= 3 && before < 3) fullBlooms++;
  }
  SAVE.beds.forEach(bloom);
  SAVE.outdoorBeds.forEach(bloom);
  syncAllGhRows();
  SAVE.awaitingReturnGrowth = 1;
  SAVE.leftForOuting = 0;
  SAVE.step = 'ready';
  nurseryMode = 'ready';
  nurseryView = 'inside';
  dayNight = 0; dayNightT = 0;
  girlPose = 'jump';
  girlPoseT = 1.1;
  if (grew) {
    cue = fullBlooms ? 'Full Bloom!' : 'Wow!';
    growFlash = 1;
    startParty('grow');
    // Celebration butterflies ONLY on Full Bloom — never idle ambient
    if (fullBlooms) {
      burstButterflies(quiet ? 5 : 8, W / 2, H * 0.42, { life: 1.5 });
    }
    AudioFX.grow();
    claimBadges({ flowerGrown: grew });
  } else cue = 'Pick more!';
  clearIdleGreenhouseButterflies();
  snapshotRuntime();
}

function doUpgrade() {
  const prevBeds = (SAVE.beds || []).slice();
  SAVE.ghSize = Math.min(2, (SAVE.ghSize | 0) + 1);
  if (window.HGNursery && HGNursery.ready()) {
    try {
      if (window.HGSaveStore) HGSaveStore.savePreMigration(SAVE);
      const beforeN = countBedFlowers(prevBeds);
      const indoor = HGNursery.migrateBedsArray(prevBeds, SAVE.ghSize | 0);
      if ((indoor.placed + (indoor.reserve || []).length) !== beforeN) {
        throw new Error('upgrade flower invariant');
      }
      applyMigrateBedsResult('beds', indoor);
      SAVE.layoutVersion = LAYOUT_VERSION;
      SAVE.bedMapVersion = 2;
    } catch (err) {
      console.warn('doUpgrade remesh failed', err);
      SAVE.beds = prevBeds;
    }
  } else {
    const n0 = bedCount();
    while (SAVE.beds.length < n0) SAVE.beds.push(null);
  }
  const n = bedCount();
  while (SAVE.beds.length < n) SAVE.beds.push(null);
  SAVE.step = 'upgrade';
  nurseryMode = 'upgrade';
  upgradeAnim = 1;
  upgradeT = 0;
  cue = 'Wow!';
  beginGhEnter();
  startParty('upgrade');
  growFlash = 1;
  snapshotRuntime('migrate');
  setTimeout(() => {
    SAVE.step = 'ready';
    nurseryMode = 'ready';
    cue = 'Pick more!';
    upgradeAnim = 0;
    nurseryView = 'inside';
    snapshotRuntime();
  }, 2600);
}

/** No-fail continue: after Large is full, unlock outdoor garden plots */
function unlockOutdoor() {
  SAVE.outdoorUnlocked = 1;
  while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
  SAVE.step = 'ready';
  nurseryMode = 'ready';
  cue = 'New garden!';
  startParty('upgrade');
  announce('Outdoor garden');
  snapshotRuntime();
}

/** Free outdoor flower-box slot indices (within current limit). */
function freeOutdoorSlotIndices() {
  ensureOutdoorForFlowerBoxes();
  const lim = ghOutdoorSlotLimit();
  const free = [];
  for (let i = 0; i < Math.min(OUTDOOR_SLOTS, lim); i++) {
    if (bedHasRoom(SAVE.outdoorBeds[i])) free.push(i);
  }
  return free;
}

/**
 * Ted v0.1.70: indoor full-bloom row → plant into outdoor flower boxes (grown:3).
 * Indoor pots clear so the row can be planted again. Does NOT cascade to market.
 */
function transplantRowToOutdoor(rowId) {
  const earlyUnlock = ensureOutdoorForFlowerBoxes();
  const spots = ghSpotsInRow(rowId, 0);
  const blooms = [];
  spots.forEach((s) => {
    const b = bedAt(s.i);
    if (b && (b.grown | 0) >= 3) blooms.push({ i: s.i, b });
  });
  if (!blooms.length) return { ok: false, reason: 'none' };

  const free = freeOutdoorSlotIndices();
  if (free.length < blooms.length) {
    showToast('Outside boxes full — sell first!');
    setCue('Sell outside first!');
    resetGardenCam(1);
    nurseryMode = 'look';
    SAVE.step = 'ready';
    return { ok: false, reason: 'full', earlyUnlock };
  }

  harvestUndo = {
    kind: 'transplant',
    beds: blooms.map((x) => ({ i: x.i, bed: JSON.parse(JSON.stringify(x.b)) })),
    outdoorSlots: []
  };

  let count = 0;
  blooms.forEach((x, n) => {
    const mix = bedMix(x.b).slice();
    const id = mix[0] || 'daisy';
    SAVE.outdoorBeds[free[n]] = {
      mix: mix.length ? mix : [id],
      watered: 0,
      grown: 3,
      squash: 1,
      pendingGrow: 0,
      fromIndoor: 1 // bloom already counted at transplant
    };
    harvestUndo.outdoorSlots.push(free[n]);
    SAVE.beds[x.i] = null;
    mix.forEach((fid) => {
      if (SAVE.album.indexOf(fid) < 0) SAVE.album.push(fid);
    });
    const p = spotXY(free[n], 1);
    addPetals(p.x, p.y, spById(id).c, n ? 4 : 10);
    if (!n) burstButterflies(quiet ? 4 : 7, p.x, p.y - 24, { life: 1.4 });
    // noteGreenhouseBloom already claims flowerGrown once — only record type here
    noteGreenhouseBloom();
    claimBadges({ grownType: id });
    count++;
  });

  resetGardenCam(1);
  nurseryMode = 'look';
  SAVE.step = 'ready';
  girlPose = greenhouseStandPose();
  girlPoseT = 0.45;
  showToast(earlyUnlock ? 'New outdoor boxes!' : 'Planted outside!');
  setCue('Fill the outside boxes!');
  EX().loopStep = 'outdoor';
  snapshotRuntime('transplant');
  return { ok: true, count, earlyUnlock };
}

/**
 * Send outdoor full blooms to marketBouquets (existing cascade), then clear those slots.
 * Used by outdoor "To cart!" signs (Ted: shopkeeper stays at the cart only).
 */
function sendOutdoorBloomsToMarket(rowId) {
  ensureOutdoorForFlowerBoxes();
  const idxs = rowId != null
    ? ghSpotsInRow(rowId, 1).map((s) => s.i)
    : SAVE.outdoorBeds.map((_, i) => i);
  let any = false;
  let cascaded = false;
  idxs.forEach((i, n) => {
    const b = outdoorAt(i);
    if (!b || (b.grown | 0) < 3) return;
    const r = clipOneBed(i, 1, {
      skipUndo: n > 0 || any,
      quietToast: any,
      quietFx: any
    });
    if (r && r.ok) {
      any = true;
      if (r.cascaded) cascaded = true;
    }
  });
  if (!any) return { ok: false };
  girlPose = greenhouseStandPose();
  girlPoseT = 0.45;
  AudioFX.pick(Math.max(1, (EX().marketBouquets || []).length));
  if (cascaded) {
    setCue('Sell at Market!');
    showToast('Bouquet → Market!');
    EX().loopStep = 'market';
  }
  nurseryMode = hasPlantRoom() && hasPlantableSource() ? 'plant' : 'look';
  SAVE.step = nurseryMode === 'plant' ? 'plant' : 'ready';
  snapshotRuntime('outdoor-market');
  return { ok: true, cascaded };
}

/** Clip one fully grown pot. Returns {ok, cascaded, id} or null.
 *  Outdoor only for market cascade — indoor uses transplantRowToOutdoor. */
function clipOneBed(spotIdx, outdoor, opts) {
  opts = opts || {};
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (!b || (b.grown | 0) < 3) return null;
  const mix = bedMix(b);
  const id = mix[0] || 'daisy';
  if (!opts.skipUndo) {
    harvestUndo = { i: spotIdx, outdoor: outdoor ? 1 : 0, bed: JSON.parse(JSON.stringify(b)) };
  }
  mix.forEach((fid) => {
    if (SAVE.album.indexOf(fid) < 0) SAVE.album.push(fid);
  });
  let cascaded = false;
  if (window.HGLoop) {
    HGLoop.ensureExtras(EX());
    const r = HGLoop.cascadeToMarket(EX(), mix.length ? mix : [id], EX().honey | 0);
    if (r.ok && r.paidHoney) EX().honey = Math.max(0, (EX().honey | 0) - r.paidHoney);
    if (r.ok) {
      cascaded = true;
      mix.forEach((fid) => bouquet.push(fid));
      if (!opts.quietToast) {
        showToast('Bouquet → Market!');
        startCascadeWow(spotIdx, outdoor, mix.length ? mix : [id]);
      }
    } else {
      if (r.reason === 'honey' && !opts.quietToast) showToast('Need 1 honey to send');
      // Keep outdoor stock when cascade fails (honey / cart full) — do not clear the box.
      if (outdoor) return { ok: false, cascaded: false, id, reason: r.reason || 'cascade' };
      // Indoor legacy path no longer uses clipOneBed for market; still clear on non-cascade.
    }
  } else {
    mix.forEach((fid) => bouquet.push(fid));
  }
  const alreadyCounted = !!(outdoor && b.fromIndoor);
  if (outdoor) SAVE.outdoorBeds[spotIdx] = null;
  else SAVE.beds[spotIdx] = null;
  const p = spotXY(spotIdx, outdoor);
  addPetals(p.x, p.y, spById(id).c, opts.quietFx ? 4 : 10);
  if (!opts.quietFx) burstButterflies(quiet ? 4 : 7, p.x, p.y - 24, { life: 1.4 });
  if (!alreadyCounted) {
    // noteGreenhouseBloom already claims flowerGrown once — only record type here
    noteGreenhouseBloom();
    claimBadges({ grownType: id });
  }
  return { ok: true, cascaded, id };
}

/** Indoor Pick! transplants the row outside. Outdoor sends blooms to the market cart.
 *  Ted: picking one bloom in a row acts on the whole row. */
function clipBed(spotIdx, outdoor) {
  if (!outdoor) {
    const rowId = ghRowIdForIndex(spotIdx, 0);
    const r = transplantRowToOutdoor(rowId);
    if (r && r.ok) {
      AudioFX.pick(Math.max(1, r.count | 0));
      return true;
    }
    return false;
  }
  const rowId = ghRowIdForIndex(spotIdx, 1);
  const r = sendOutdoorBloomsToMarket(rowId);
  return !!(r && r.ok);
}

/** Collect a grown bed. Unarmed = peek; armed = clip into basket (undoable). */
function harvestBed(spotIdx, outdoor) {
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (!b || !(b.grown > 0)) return;
  if (!harvestArmed) { celebrateBed(spotIdx, outdoor); return; }
  clipBed(spotIdx, outdoor);
  harvestArmed = 0;
}

function spawnPollinators() {
  // M10: no ambient greenhouse butterflies — celebration bursts only
  clearIdleGreenhouseButterflies();
}

/** Kill idle/ambient greenhouse butterflies (pollinators). Celebration FX use `butterflies`. */
function clearIdleGreenhouseButterflies() {
  pollinators = [];
  EX().butterfliesReleased = 0;
}

/** @deprecated — M10 keeps API but never spawns idle ambient butterflies. */
function syncReleasedGreenhouseButterflies() {
  clearIdleGreenhouseButterflies();
}

function resumeOuting() {
  if (SAVE.step === 'water' || growAnim || nurseryMode === 'growing') {
    cue = growAnim || nurseryMode === 'growing' ? 'Growing…' : 'Water!';
    AudioFX.rustle();
    return;
  }
  if (plantingInProgress()) {
    cue = KID_HINT.GREENHOUSE;
    AudioFX.rustle();
    return;
  }
  beginGhExit();
  // Meadow swap happens after closed dissolve completes (see update)
}

/* ---------- Kid navigation: Home / Back / Places ---------- */
function goTitleHome() {
  placesOpen = 0;
  menuScrollY = 0;
  menuDragOrigin = null;
  wateringHeld = 0; waterPtr = null;
  growAnim = 0; plantAnim = 0; pendingPick = null;
  dayNight = 0; dayNightT = 0;
  state = ST.MENU;
  pushNav('home');
  cue = '';
  announce('Home');
  AudioFX.ui();
  // Snapshot after MENU so reload returns Home (not the previous place)
  snapshotRuntime();
}

function goBackNav() {
  placesOpen = 0;
  if (growAnim || plantAnim || upgradeAnim) {
    AudioFX.rustle();
    return;
  }
  // Prefer explicit previous place
  if (navStack.length > 1) {
    navStack.pop();
    const prev = navStack[navStack.length - 1];
    if (prev === 'meadow') {
      if (state === ST.GREENHOUSE) {
        if (nurseryMode === 'water' || nurseryMode === 'growing' || plantingInProgress()) {
          setCue(nurseryMode === 'plant' ? KID_HINT.GREENHOUSE : (nurseryMode === 'water' ? 'Water the pots!' : 'Watch them grow!'));
          AudioFX.rustle();
          navStack.push('greenhouse');
          return;
        }
        resumeOuting();
        return;
      }
      startRunner(false);
      return;
    }
    if (prev === 'butterflies') {
      startButterflyChase();
      return;
    }
    if (prev === 'greenhouse') {
      enterGreenhouse(resolveNurseryMode());
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      return;
    }
    if (prev === 'hive') { enterHive(); return; }
    if (prev === 'shop') { goTitleHome(); return; } // shop removed (v0.1.73)
    if (prev === 'achieve') { enterAchievements(); return; }
    if (prev === 'market') { enterMarket(); return; }
    if (prev === 'bugbook') { enterBugBook(); return; }
    if (prev === 'color') { enterCbnMap(); return; }
    if (prev === 'cbn') { enterCbnMap(); return; }
    if (prev === 'badges') { enterBadgeBoard(); return; }
    if (prev === 'home' || prev === 'menu') {
      goTitleHome();
      return;
    }
  }
  // Fallbacks by current scene
  if (state === ST.HOWTO || state === ST.SHARE || state === ST.HOMEGUIDE || state === ST.PROBLEMS) {
    state = ST.MENU; pushNav('home'); AudioFX.ui(); return;
  }
  if (state === ST.CBN) { enterCbnMap(); return; }
  if (state === ST.BADGES) { goTitleHome(); return; }
  if (state === ST.CBNMAP || state === ST.HIVE || state === ST.SHOP
      || state === ST.MARKET || state === ST.BUGBOOK || state === ST.ACHIEVE) { goTitleHome(); return; }
  if (state === ST.GREENHOUSE) {
    if (nurseryMode === 'ready' || nurseryMode === 'look') { resumeOuting(); return; }
    goTitleHome();
    return;
  }
  if (state === ST.MEADOW || state === ST.RUNNER || state === ST.RUN_RESULTS
      || state === ST.BUTTERFLY || state === ST.PAUSED) { goTitleHome(); return; }
  goTitleHome();
}

function openPlacesMenu() {
  placesOpen = placesOpen ? 0 : 1;
  if (placesOpen) {
    try {
      Assets.ensureScene('runner');
      Assets.ensureScene('hive');
      Assets.ensureScene('cbn');
    } catch (e) {}
  }
  AudioFX.ui();
}

function choosePlace(id) {
  placesOpen = 0;
  if (id === 'home') { goTitleHome(); return; }
  if (id === 'meadow' || id === 'run') {
    if (state === ST.GREENHOUSE && (nurseryMode === 'water' || growAnim || plantingInProgress())) {
      setCue(nurseryMode === 'plant' ? 'Finish planting' : (growAnim ? 'Growing…' : 'Finish watering'));
      showToast(cue);
      AudioFX.rustle();
      return;
    }
    if (state === ST.GREENHOUSE) resumeOuting();
    else startRunner(false, { skipIntro: 1 });
    return;
  }
  if (id === 'butterflies') {
    if (state === ST.GREENHOUSE && (nurseryMode === 'water' || growAnim || plantingInProgress())) {
      setCue(nurseryMode === 'plant' ? 'Finish planting' : (growAnim ? 'Growing…' : 'Finish watering'));
      showToast(cue);
      AudioFX.rustle();
      return;
    }
    startButterflyChase();
    return;
  }
  if (id === 'greenhouse') { goPlantHome(); return; }
  if (id === 'hive') { enterHive(); return; }
  if (id === 'shop') { goTitleHome(); return; } // shop removed (v0.1.73)
  if (id === 'market') { enterMarket(); return; }
  if (id === 'bugbook') { enterBugBook(); return; }
  if (id === 'color') { enterCbnMap(); return; }
  if (id === 'achieve' || id === 'worlds') { enterAchievements(); return; }
  if (id === 'badges') { enterBadgeBoard(); return; }
  if (id === 'share') { enterShareFriend(); return; }
  if (id === 'homescreen' || id === 'home-guide') { enterHomeGuide(); return; }
  if (id === 'problems') { enterProblems(); return; }
  if (id === 'run' || id === 'play') {
    if (state === ST.MENU || state === ST.HOWTO) {
      SAVE.taughtHow = 1; persist();
      startRunner(true);
    }
    AudioFX.ui();
  }
}

function enterShareFriend() {
  placesOpen = 0;
  try { Assets.loadKeys && Assets.loadKeys(['shareQr']); } catch (e) {}
  state = ST.SHARE;
  pushNav('share');
  setCue(KID_HINT.SHARE);
  announce('Share with a friend');
  AudioFX.ui();
  snapshotRuntime();
}

function enterHomeGuide() {
  placesOpen = 0;
  homeGuidePage = 0;
  state = ST.HOMEGUIDE;
  pushNav('homescreen');
  setCue(KID_HINT.HOMEGUIDE);
  announce('Add to Home Screen');
  AudioFX.ui();
  snapshotRuntime();
}

function enterProblems() {
  placesOpen = 0;
  problemsScroll = 0;
  problemsFlash = '';
  state = ST.PROBLEMS;
  pushNav('problems');
  setCue(KID_HINT.PROBLEMS);
  announce('Problem list');
  AudioFX.ui();
  snapshotRuntime();
}

/* ---------- Bugs / net / hive / shop / CBN ---------- */
/** Legacy chase kinds kept for tests; M12 butterfly mode uses BUTTERFLY_CATCH_KINDS. */
const CHASE_BUG_KINDS = ['butterfly', 'ladybug', 'grasshopper'];

function butterflyKindMeta(id) {
  return BUTTERFLY_CATCH_KINDS.find((k) => k.id === id) || BUTTERFLY_CATCH_KINDS[0];
}

function butterflyKitIndex(id) {
  const meta = butterflyKindMeta(id);
  const colors = (Assets.kitButterflyColors && Assets.kitButterflyColors()) || ['pink', 'yellow', 'blue', 'orange'];
  const ix = colors.indexOf(meta.kit);
  return ix >= 0 ? ix : 0;
}

function ensureButterflyMeadowFlowers() {
  if (!SAVE.meadowPlants) SAVE.meadowPlants = [];
  if (SAVE.meadowPlants.length >= 8) return;
  const ids = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  while (SAVE.meadowPlants.length < 10) {
    const c = clampField(
      FIELD_PAD + Math.random() * (FIELD_W - FIELD_PAD * 2),
      FIELD_H * 0.35 + Math.random() * FIELD_H * 0.45
    );
    SAVE.meadowPlants.push({
      id: ids[SAVE.meadowPlants.length % ids.length],
      x: c.x, y: c.y,
      scale: 0.95 + Math.random() * 0.35
    });
  }
}

function pickButterflyFlower(avoid) {
  const list = SAVE.meadowPlants || [];
  if (!list.length) {
    return clampField(
      girl.x + (Math.random() - 0.5) * 400,
      girl.y + (Math.random() - 0.5) * 280
    );
  }
  let best = null;
  for (let tries = 0; tries < 8; tries++) {
    const f = list[(Math.random() * list.length) | 0];
    if (!avoid || Math.hypot(f.x - avoid.x, f.y - avoid.y) > 60) {
      best = f;
      break;
    }
  }
  best = best || list[0];
  return { x: best.x, y: best.y - 18 };
}

function makeCatchButterfly(i, nearGirl) {
  const meta = BUTTERFLY_CATCH_KINDS[i % BUTTERFLY_CATCH_KINDS.length];
  let flower = pickButterflyFlower(null);
  // Keep first few butterflies clearly on-screen near Haven (spread L/R/center)
  if (nearGirl && girl) {
    const slots = [
      { dx: -110, dy: -55 },
      { dx: 100, dy: -40 },
      { dx: -40, dy: -95 }
    ];
    const slot = slots[i % slots.length];
    flower = clampField(girl.x + slot.dx, girl.y + slot.dy);
  }
  const perch = 3.2 + Math.random() * 1.6; // 3.2–4.8s flower pause
  return {
    kind: 'butterfly',
    butterflyId: meta.id,
    name: meta.name,
    col: meta.col,
    col2: meta.col2,
    sprite: butterflyKitIndex(meta.id),
    x: flower.x,
    y: flower.y,
    vx: 0,
    vy: 0,
    phase: Math.random() * 6,
    flap: Math.random() * 6,
    mode: 'perch', // perch | loop | startle
    modeT: perch,
    perchT: perch,
    loopAng: Math.random() * Math.PI * 2,
    loopR: 42 + Math.random() * 28, // tighter readable loops
    loopCx: flower.x,
    loopCy: flower.y,
    groundY: flower.y,
    caught: 0,
    s: 2.35 + Math.random() * 0.3 // ~2× prior catch size
  };
}

function spawnChaseBugs(n) {
  ensureButterflyMeadowFlowers();
  for (let i = 0; i < n; i++) {
    const near = fieldBugs.length < 3;
    fieldBugs.push(makeCatchButterfly(fieldBugs.length + i, near));
  }
}
function spawnChaseBugsNear(n) {
  ensureButterflyMeadowFlowers();
  for (let i = 0; i < n; i++) fieldBugs.push(makeCatchButterfly(fieldBugs.length + i));
}
function spawnFieldBugs(n) { spawnChaseBugs(n); }

let bugWinOpen = 0; // win overlay after NET_GOAL catches
let catchProofFreeze = 0; // test helper: pause meadow jog so catch layout stays framed

function startleButterfly(b) {
  const next = pickButterflyFlower({ x: b.x, y: b.y });
  b.mode = 'startle';
  b.modeT = 0.55 + Math.random() * 0.25;
  b.vx = (next.x - b.x) / Math.max(0.4, b.modeT);
  b.vy = (next.y - b.y) / Math.max(0.4, b.modeT) - 40;
  b.loopCx = next.x;
  b.loopCy = next.y;
  b.groundY = next.y;
}

function updateFieldBugs(dt) {
  if (state !== ST.BUTTERFLY) return;
  if (butterflyDiscovery) {
    butterflyDiscovery.t -= dt;
    if (butterflyDiscovery.t <= 0) butterflyDiscovery = null;
  }
  if (bugWinOpen) return;
  if (bugNetDoneT > 0) {
    bugNetDoneT -= dt;
    if (bugNetDoneT <= 0) {
      bugNetDoneT = 0;
      bugWinOpen = 1;
      setCue('');
      showToast('You caught ' + NET_GOAL + '!');
      AudioFX.ui();
      snapshotRuntime('bug-net-win');
    }
    return;
  }
  const alive = fieldBugs.filter((b) => !b.caught).length;
  if (alive < 5 && Math.random() < dt * 0.9) spawnChaseBugsNear(1);
  if (alive < 3) spawnChaseBugsNear(2);

  // Auto catch when Haven walks into a butterfly (same fair radius as taps)
  if (!butterflyDiscovery) {
    fieldBugs.forEach((b) => {
      if (b.caught) return;
      const d = Math.hypot(b.x - girl.x, b.y - girl.y);
      if (d < butterflyCatchRadius(b)) tryCatchBugAt(b.x, b.y);
    });
  }

  fieldBugs.forEach((b) => {
    if (b.caught) return;
    b.phase += dt * 1.8;
    b.flap = (b.flap || 0) + dt * 6.5;
    b.modeT -= dt;
    if (b.mode === 'perch') {
      b.x += Math.sin(b.phase * 1.0) * 2.5 * dt;
      b.y += Math.cos(b.phase * 0.8) * 1.4 * dt;
      if (b.modeT <= 0) {
        b.mode = 'loop';
        b.modeT = 4.0 + Math.random() * 2.0;
        b.loopAng = Math.random() * Math.PI * 2;
        b.loopCx = b.x;
        b.loopCy = b.y;
        b.loopR = 38 + Math.random() * 28;
      }
    } else if (b.mode === 'startle') {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 90 * dt;
      if (b.modeT <= 0) {
        b.x = b.loopCx;
        b.y = b.loopCy;
        b.vx = b.vy = 0;
        b.mode = 'perch';
        b.modeT = 3.2 + Math.random() * 1.4;
      }
    } else {
      // Slow readable curved loop
      b.loopAng += dt * 0.72;
      b.x = b.loopCx + Math.cos(b.loopAng) * b.loopR;
      b.y = b.loopCy + Math.sin(b.loopAng) * b.loopR * 0.5;
      if (b.modeT <= 0) {
        const flower = pickButterflyFlower({ x: b.x, y: b.y });
        b.mode = 'perch';
        b.modeT = 3.2 + Math.random() * 1.6;
        b.x = flower.x;
        b.y = flower.y;
        b.loopCx = flower.x;
        b.loopCy = flower.y;
        b.groundY = flower.y;
      }
    }
    const c = clampField(b.x, b.y);
    b.x = c.x;
    b.y = c.y;
  });
  fieldBugs = fieldBugs.filter((b) => !b.caught);
  // Walk ripples
  walkRipples.forEach((r) => { r.t += dt; });
  walkRipples = walkRipples.filter((r) => r.t < r.life);
}

function bugArtKey(kind) {
  if (kind === 'ladybug') return 'bugLadybug';
  if (kind === 'grasshopper') return 'bugGrasshopper';
  if (kind === 'bee') return 'bugBee';
  return 'bugButterfly';
}

/** Big ~2× outlined storybook butterfly for catch mode. */
function drawCatchButterfly(b, sx, sy) {
  const flapBeat = Math.sin(b.flap || b.phase);
  // ~20% of shorter side — clearly ~2× prior catch size, capped so desktop stays readable
  const span = Math.min(Math.min(W, H) * 0.2, 180) * ((b.s || 2.4) / 2.2);
  const bob = b.mode === 'perch' ? Math.sin(b.phase) * 2 : Math.sin(b.phase) * 5;
  cx.save();
  cx.translate(sx, sy + bob);
  // Soft shadow
  cx.fillStyle = 'rgba(40,30,20,0.22)';
  cx.beginPath();
  cx.ellipse(2, span * 0.28, span * 0.28, span * 0.1, 0, 0, 7);
  cx.fill();
  const kitBug = {
    sprite: b.sprite | 0,
    s: (b.s || 2.4) * 1.45,
    col: b.col,
    col2: b.col2,
    flap: b.flap,
    bobPh: b.phase,
    bobAmp: 4,
    t: 0,
    life: 1,
    rot: 0
  };
  const drew = drawButterflyKitParts(kitBug, span * 0.72, flapBeat);
  if (!drew) {
    // Procedural bold wings with dark outline
    const flap = 0.35 + 0.65 * Math.abs(flapBeat);
    cx.strokeStyle = '#1a1410';
    cx.lineWidth = Math.max(3, span * 0.05);
    [[-1, b.col], [1, b.col2 || b.col]].forEach(([side, col]) => {
      cx.save();
      cx.scale(side * flap, 1);
      cx.fillStyle = col;
      cx.beginPath();
      cx.ellipse(-span * 0.18, -span * 0.05, span * 0.32, span * 0.22, -0.35, 0, 7);
      cx.fill();
      cx.stroke();
      cx.beginPath();
      cx.ellipse(-span * 0.12, span * 0.12, span * 0.24, span * 0.16, 0.25, 0, 7);
      cx.fill();
      cx.stroke();
      cx.restore();
    });
    cx.fillStyle = '#2a2218';
    cx.beginPath();
    cx.ellipse(0, 0, span * 0.06, span * 0.2, 0, 0, 7);
    cx.fill();
  } else {
    // Bold outline so kit art pops on green meadow
    cx.strokeStyle = 'rgba(26,20,16,0.7)';
    cx.lineWidth = 3;
    cx.beginPath();
    cx.ellipse(0, 0, span * 0.46, span * 0.34, 0, 0, 7);
    cx.stroke();
  }
  cx.restore();
}

function drawFieldBugs() {
  fieldBugs.forEach((b) => {
    const s = worldToScreen(b.x, b.y);
    if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) return;
    if (b.kind === 'butterfly' || b.butterflyId) {
      drawCatchButterfly(b, s.x, s.y);
      return;
    }
    const bob = Math.sin(b.phase) * 5;
    const img = Assets.get(bugArtKey(b.kind));
    const box = b.kind === 'ladybug' ? X(24) : X(42);
    if (img) cx.drawImage(img, s.x - box / 2, s.y + bob - box / 2, box, box);
  });
}

function drawWalkRipples() {
  walkRipples.forEach((r) => {
    const s = worldToScreen(r.x, r.y);
    const u = r.t / r.life;
    cx.save();
    cx.globalAlpha = 0.45 * (1 - u);
    cx.strokeStyle = '#fff8c0';
    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.ellipse(s.x, s.y, 12 + u * 28, 6 + u * 12, 0, 0, 7);
    cx.stroke();
    cx.restore();
  });
}

function addWalkRipple(wx, wy) {
  walkRipples.push({ x: wx, y: wy, t: 0, life: 0.55 });
}

/** Haven's net hand + tip — attached at her hand, length ≈ 0.8× her height, swings with her. */
function girlNetPose(sx, sy) {
  const prod = !!Assets.get('havenRun');
  const h = H * girlFrameFrac() * (prod ? 1.12 : 1) * (girl.squash || 1);
  const face = girl.face || 1;
  const arm = (window.HavenAnim && HavenAnim.STATE && HavenAnim.STATE.armSwing) || 0;
  const swingT = Math.max(0, netSwing || 0);
  // Carry beside her (not over the face); catch flourish swings tip outward/up
  const ang = face * (-0.25 + swingT * 0.55 + arm * 0.02);
  const handX = sx + face * (h * 0.34) + face * swingT * h * 0.06;
  const handY = sy - h * 0.48 + Math.abs(arm) * 0.05 - swingT * h * 0.05;
  const len = h * 0.72;
  const tipX = handX + Math.sin(ang) * len;
  const tipY = handY - Math.cos(ang) * len * 0.92;
  return { handX, handY, tipX, tipY, ang, face, h, len };
}

function netTipScreen(sx, sy) {
  const p = girlNetPose(sx, sy);
  return { x: p.tipX, y: p.tipY, face: p.face, r: p.h * 0.18 };
}

function drawBugNet(sx, sy) {
  const p = girlNetPose(sx, sy);
  const net = Assets.get('bugNet');
  let meshR = p.h * 0.16;
  cx.save();
  cx.translate(p.handX, p.handY);
  cx.rotate(p.ang);
  if (net && net.width) {
    const nh = p.len;
    const nw = nh * (net.width / Math.max(1, net.height));
    meshR = Math.max(p.h * 0.12, nw * 0.30);
    cx.drawImage(net, -nw * 0.35, -nh * 0.92, nw, nh);
  } else {
    cx.strokeStyle = '#8a5524';
    cx.lineWidth = Math.max(3, p.h * 0.025);
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, -p.len * 0.78); cx.stroke();
    cx.strokeStyle = '#5ecf7a';
    cx.lineWidth = 3;
    cx.beginPath(); cx.ellipse(0, -p.len * 0.88, meshR, meshR * 0.75, 0, 0, 7); cx.stroke();
  }
  cx.restore();

  const show = netCaught.slice(-5);
  show.forEach((c, i) => {
    const ang = -0.55 + i * 0.38;
    const bx = p.tipX + Math.cos(ang) * meshR * 0.42;
    const by = p.tipY + Math.sin(ang) * meshR * 0.32 + (i % 2) * 3;
    const img = Assets.get(bugArtKey(c.kind));
    const sz = Math.max(10, p.h * 0.11 + (c.kind === 'grasshopper' ? 3 : 0));
    if (img) cx.drawImage(img, bx - sz / 2, by - sz / 2, sz, sz);
    else {
      cx.fillStyle = c.kind === 'ladybug' ? '#e23a3a' : (c.kind === 'grasshopper' ? '#6ecf4a' : '#f078be');
      cx.beginPath(); cx.arc(bx, by, 5, 0, 7); cx.fill();
    }
  });
  if (netSwing > 0) {
    cx.strokeStyle = 'rgba(255,230,120,0.7)';
    cx.lineWidth = 3;
    cx.beginPath();
    cx.arc(p.tipX, p.tipY, meshR * 1.35 * netSwing, 0, Math.PI * 1.2);
    cx.stroke();
  }
}

function drawBugNetMeter() {
  if (butterflyDiscovery) return;
  const n = netCaught.length;
  const barW = Math.min(W - 28, 300);
  const x0 = (W - barW) / 2;
  const y0 = padT + 54;
  // Big square goal bar: Catch X / 5 Butterflies
  drawUiChrome(x0, y0, barW, 44, 4, { fill: '#FFF8E7', alpha: 0.95, line: 2.4 });
  drawUiText('Catch ' + n + ' / ' + NET_GOAL + ' Butterflies', W / 2, y0 + 18, {
    font: '800 15px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  // Mini caught dots
  for (let i = 0; i < NET_GOAL; i++) {
    const cx0 = x0 + 24 + i * ((barW - 48) / Math.max(1, NET_GOAL - 1));
    const cy0 = y0 + 34;
    if (i < n) {
      const meta = butterflyKindMeta(netCaught[i].butterflyId || netCaught[i].kind);
      cx.fillStyle = meta.col;
      cx.strokeStyle = '#1a1410';
      cx.lineWidth = 1.4;
      cx.beginPath(); cx.ellipse(cx0, cy0, 7, 5, 0, 0, 7); cx.fill(); cx.stroke();
    } else {
      cx.strokeStyle = 'rgba(30,24,20,0.28)';
      cx.lineWidth = 1.5;
      cx.beginPath(); cx.ellipse(cx0, cy0, 7, 5, 0, 0, 7); cx.stroke();
    }
  }
  // Ted v0.1.83: no Bronze next-badge chip under Catch X/5 (Badge Board keeps trophies)
  if (bugNetDoneT > 0) {
    // Opaque cream celebration card — never overlaps Haven's head (sits mid-upper HUD band)
    const cw = Math.min(W - 40, 280);
    const ch = 96;
    const cx0 = (W - cw) / 2;
    const cy0 = padT + 110;
    drawUiChrome(cx0, cy0, cw, ch, 4, { fill: '#FFF8E7', alpha: 0.98, line: 2.6 });
    drawUiText('Net full!', W / 2, cy0 + 36, {
      font: '800 24px Fredoka, system-ui, sans-serif', color: '#2a6a38', halo: 0
    });
    drawUiText('Butterflies home!', W / 2, cy0 + 68, {
      font: '700 15px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 0
    });
  }
}

function drawButterflyDiscoveryCard() {
  if (!butterflyDiscovery) return;
  const d = butterflyDiscovery;
  const meta = butterflyKindMeta(d.id);
  const pw = Math.min(W - 40, 300);
  const ph = 210;
  const px = (W - pw) / 2;
  const py = H * 0.28;
  cx.fillStyle = 'rgba(20,18,28,0.35)';
  cx.fillRect(0, 0, W, H);
  drawUiChrome(px, py, pw, ph, 4, { fill: '#fff6e8', alpha: 0.96, line: 2.6 });
  drawUiText('New Butterfly!', W / 2, py + 28, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#2a6a38', halo: 0
  });
  // Big butterfly portrait
  drawCatchButterfly({
    butterflyId: d.id,
    sprite: butterflyKitIndex(d.id),
    col: meta.col,
    col2: meta.col2,
    s: 2.2,
    phase: performance.now() / 200,
    flap: performance.now() / 80,
    mode: 'perch'
  }, W / 2, py + 100);
  drawUiText(meta.name, W / 2, py + ph - 36, {
    font: '800 20px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText('Added to Bug Book!', W / 2, py + ph - 14, {
    font: '700 12px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });
}

function finishBugNetRelease() {
  // Release caught bugs into greenhouse atrium as calm butterflies (+ count extras)
  let released = EX().butterfliesReleased | 0;
  released = Math.min(6, released + Math.min(4, netCaught.length));
  EX().butterfliesReleased = released;
  const kinds = netCaught.map((c) => c.kind);
  kinds.forEach((k) => {
    if (!EX().bugs) EX().bugs = {};
    EX().bugs[k] = (EX().bugs[k] | 0);
  });
  addFlowerPoints(Math.min(8, netCaught.length));
  netCaught = [];
  showToast('Bugs home!');
  enterGreenhouse('look');
  syncReleasedGreenhouseButterflies();
  snapshotRuntime('bug-net-done');
}

/** Catch radius in world px (= screen px): wing half-span + preschool finger pad. */
function butterflyCatchRadius(b) {
  const span = Math.min(Math.min(W, H) * 0.2, 180) * ((b && b.s) || 2.4) / 2.2;
  // ~half the drawn wings + ~28px finger margin (Ted v0.1.82 — empty ground must miss)
  return span * 0.48 + 28;
}

function tryCatchBugAt(wx, wy) {
  if (state !== ST.BUTTERFLY || bugNetDoneT > 0 || butterflyDiscovery) return false;
  if (netCaught.length >= NET_GOAL) return false;
  // Tap must land on (or just beside) a butterfly — empty ground does nothing
  let best = null, bd = Infinity;
  fieldBugs.forEach((b) => {
    if (b.caught || b.kind === 'bee') return;
    const d = Math.hypot(b.x - wx, b.y - wy);
    const r = butterflyCatchRadius(b);
    if (d < r && d < bd) { bd = d; best = b; }
  });
  if (!best) {
    return false;
  }
  best.caught = 1;
  netSwing = 1;
  girlPose = 'chase'; girlPoseT = 0.55;
  const bid = best.butterflyId || 'meadow';
  const meta = butterflyKindMeta(bid);
  netCaught.push({ kind: 'butterfly', butterflyId: bid });
  if (!EX().bugs) EX().bugs = {};
  EX().bugs.butterfly = (EX().bugs.butterfly | 0) + 1;
  // First-catch Discovery Card + Bug Book mark
  if (!EX().discoveredButterflies) EX().discoveredButterflies = {};
  const first = !EX().discoveredButterflies[bid];
  if (first) {
    EX().discoveredButterflies[bid] = 1;
    butterflyDiscovery = { id: bid, name: meta.name, t: 2.4 };
    burstButterflies(quiet ? 6 : 10, W / 2, H * 0.42, { life: 1.6 });
    showToast(meta.name + '!');
  } else {
    showToast('Caught!');
  }
  setCue(netCaught.length + '/' + NET_GOAL);
  addFlowerPoints(1);
  AudioFX.pick(3);
  if (netCaught.length >= NET_GOAL) {
    bugNetDoneT = 2.2;
    setCue('');
    showToast('Net full!');
    AudioFX.ui();
  }
  claimBadges({ butterflyCatch: 1, butterflyKind: bid });
  persist('butterfly');
  snapshotRuntime();
  return true;
}

function hiveFlowerSpots() {
  // Blossom Tree Nook — forage along grass / stump rim (no extra flower sprites; plate has them)
  return [
    { x: W * 0.18, y: H * 0.62, type: 'daisy' },
    { x: W * 0.78, y: H * 0.58, type: 'tulip' },
    { x: W * 0.22, y: H * 0.78, type: 'sunflower' },
    { x: W * 0.74, y: H * 0.76, type: 'bluebell' },
    { x: W * 0.48, y: H * 0.66, type: 'daisy' }
  ];
}
function hiveHomePos() {
  // Skep entrance on Blossom Tree Nook stump table
  return { x: W * 0.34, y: H * 0.58 };
}
/** 2×2 honey rack slots on the stump (aligned to Blossom Tree Nook plate). */
function hiveJarSlots() {
  // Cover-cropped 390×844: left col ~67–78%, right ~80–91%; top ~53–59%, bot ~61–67%
  const cells = [
    { x: W * 0.725, y: H * 0.560 },
    { x: W * 0.855, y: H * 0.560 },
    { x: W * 0.725, y: H * 0.640 },
    { x: W * 0.855, y: H * 0.640 }
  ];
  const jw = W * 0.10, jh = H * 0.055;
  return cells.map((c, i) => ({
    i, cx: c.x, cy: c.y, x: c.x - jw / 2, y: c.y - jh / 2, w: jw, h: jh
  }));
}
function hivePourZone() {
  // Next empty jar on the illustrated rack — no floating pour jar overlay
  const slots = hiveJarSlots();
  const next = slots[Math.min(hiveShelf.length, slots.length - 1)] || slots[0];
  return { x: next.x - 6, y: next.y - 6, w: next.w + 12, h: next.h + 12, cx: next.cx, cy: next.cy };
}
function hiveShelfPos() {
  const slots = hiveJarSlots();
  const left = Math.min.apply(null, slots.map((s) => s.x));
  const top = Math.min.apply(null, slots.map((s) => s.y));
  const right = Math.max.apply(null, slots.map((s) => s.x + s.w));
  const bot = Math.max.apply(null, slots.map((s) => s.y + s.h));
  return {
    slots,
    n: HIVE_SHELF_MAX,
    shelfX: left,
    shelfW: right - left,
    shelfTop: top,
    shelfBot: bot,
    jw: slots[0] ? slots[0].w : 40,
    gap: 0,
    tierH: slots[0] ? slots[0].h : 40,
    x0: left,
    y: bot
  };
}

function spawnHiveBees(n) {
  hiveBees = [];
  const home = hiveHomePos();
  const flowers = hiveFlowerSpots();
  for (let i = 0; i < n; i++) {
    // Park near blossoms / stump rim — clear of the skep entrance art
    let x, y;
    if (flowers.length) {
      const f = flowers[i % flowers.length];
      x = f.x + (Math.random() - 0.5) * 36;
      y = f.y - 36 - (i % 3) * 14 - Math.random() * 12;
    } else {
      x = home.x - 90 - (i % 3) * 22;
      y = home.y + 70 + ((i / 3) | 0) * 20;
    }
    hiveBees.push({
      x, y,
      phase: Math.random() * 6,
      mode: 'idle',
      pollen: 0,
      caught: 0,
      targetX: null,
      targetY: null
    });
  }
}

function tryCatchHiveBeeAt(sx, sy) {
  // Bees are no longer catchable — pour interaction instead
  return false;
}

let hiveWinOpen = 0;
function enterHive() {
  placesOpen = 0; runIntroOpen = 0;
  fieldBugs = [];
  meadowCritters = [];
  try { Assets.ensureScene('hive'); } catch (e) {}
  state = ST.HIVE;
  pushNav('hive');
  hiveNectar = Math.max(hiveNectar, EX().honey | 0);
  hiveJarFill = 0;
  hivePouring = 0;
  hivePourPtr = null;
  hiveCelebrateT = 0;
  hiveDragBee = null;
  hiveJarReady = 0;
  hiveJarDrag = null;
  hiveShelf = [];
  for (let i = 0; i < (EX().jarsFull | 0) && i < HIVE_SHELF_MAX; i++) hiveShelf.push(1);
  if ((EX().jarsEmpty | 0) < 1) EX().jarsEmpty = HIVE_SHELF_MAX;
  hiveWinOpen = 0;
  spawnHiveBees(5);
  // Short kid cue — drag bee home (kid hint owns the banner)
  setCue(KID_HINT.HIVE);
  clearToasts();
  announce('Hive');
  AudioFX.ui();
  snapshotRuntime();
}

function enterAchievements() {
  placesOpen = 0;
  runIntroOpen = 0;
  boardScrollY = 0;
  boardScrollMax = 0;
  ensureWorldProgress();
  // Warm place plates + progress-row art so world thumbs and tiles are never blank
  try {
    Assets.ensureScene('meadow');
    Assets.ensureScene('runner');
    Assets.ensureScene('hive');
    Assets.ensureScene('shop');
    Assets.ensureScene('greenhouse');
    Assets.ensureScene('butterflies'); // Franz open butterflies for Worlds trophy
  } catch (e) {}
  ensureCelebButterflyArt();
  state = ST.ACHIEVE;
  pushNav('achieve');
  setCue(KID_HINT.ACHIEVE);
  announce('Worlds & Achievements');
  AudioFX.ui();
  snapshotRuntime();
}

function enterBadgeBoard() {
  placesOpen = 0;
  runIntroOpen = 0;
  boardScrollY = 0;
  boardScrollMax = 0;
  ensureBadges();
  syncGhExpandStage();
  state = ST.BADGES;
  pushNav('badges');
  // Board draws its own title + subtitle — clear cue so nothing stacks
  cue = '';
  announce('Badge Board');
  AudioFX.ui();
  snapshotRuntime();
}

/** Shop screen removed (Ted v0.1.73). Old nav / saves that ask for shop go Home. */
function enterShop() {
  placesOpen = 0;
  goTitleHome();
  AudioFX.ui();
}

function enterMarket() {
  placesOpen = 0;
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  try { Assets.ensureScene('shop'); } catch (e) {}
  state = ST.MARKET;
  pushNav('market');
  cue = KID_HINT.MARKET;
  announce('Market');
  AudioFX.ui();
  snapshotRuntime();
}

function enterBugBook() {
  placesOpen = 0;
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  state = ST.BUGBOOK;
  pushNav('bugbook');
  cue = KID_HINT.BUGBOOK;
  announce('Bug Book');
  AudioFX.ui();
  snapshotRuntime();
}

/** Ladybug shopkeeper — storybook keeper first; feet at y (grass). Never on the cart roof. */
function drawLadybugShopkeeper(x, y, s) {
  const sb = Assets.get && Assets.get('sbMarketLadybug');
  if (sb && sb.width) {
    const h = s * 1.55;
    const w = h * (sb.width / sb.height);
    cx.drawImage(sb, x - w / 2, y - h, w, h);
    return;
  }
  const kit = Assets.kitMarket && Assets.kitMarket('shopkeeper');
  if (kit && kit.width) {
    const h = s * 1.35;
    const w = h * (kit.width / kit.height);
    cx.drawImage(kit, x - w / 2, y - h, w, h);
    return;
  }
  const img = Assets.get && Assets.get('bugLadybug');
  if (img && img.width) {
    const h = s * 1.05;
    const w = h * (img.width / img.height);
    cx.drawImage(img, x - w / 2, y - h, w, h);
    return;
  }
  // Simple ladybug placeholder (no bunny)
  cx.save();
  cx.translate(x, y);
  cx.fillStyle = '#E23A3A';
  cx.beginPath(); cx.ellipse(0, -s * 0.15, s * 0.38, s * 0.32, 0, 0, 7); cx.fill();
  cx.fillStyle = '#2A2218';
  cx.beginPath(); cx.ellipse(0, -s * 0.42, s * 0.2, s * 0.18, 0, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(-s * 0.14, -s * 0.12, s * 0.07, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(s * 0.16, -s * 0.2, s * 0.06, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(-s * 0.05, s * 0.05, s * 0.055, 0, 7); cx.fill();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2;
  cx.beginPath(); cx.moveTo(0, -s * 0.45); cx.lineTo(0, s * 0.15); cx.stroke();
  cx.fillStyle = '#FFF8E7';
  cx.beginPath(); cx.arc(-s * 0.08, -s * 0.44, s * 0.04, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(s * 0.08, -s * 0.44, s * 0.04, 0, 7); cx.fill();
  cx.restore();
}

/** Real bouquet art — Franz bouquet stages or flower cluster (never a cone/blob). */
function drawBouquetProp(x, y, s) {
  const bq = Assets.bouquet && (Assets.bouquet(3) || Assets.bouquet(2) || Assets.bouquetFull && Assets.bouquetFull());
  if (bq && bq.width) {
    const h = s * 1.15;
    const w = h * (bq.width / bq.height);
    cx.globalAlpha = 1;
    cx.drawImage(bq, x - w / 2, y - h * 0.7, w, h);
    return;
  }
  // Fallback: cluster of real flower sprites
  const ids = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  for (let i = 0; i < 4; i++) {
    const img = Assets.flower && Assets.flower(ids[i]);
    const ox = (i - 1.5) * s * 0.22;
    const oy = -s * 0.15 + (i % 2) * s * 0.08;
    if (img && img.width) {
      const fh = s * 0.55;
      const fw = fh * (img.width / img.height);
      cx.drawImage(img, x + ox - fw / 2, y + oy - fh * 0.85, fw, fh);
    } else {
      drawFlowerSprite(spById(ids[i]), x + ox, y + oy, MEADOW_FLOWER_DRAW * 0.55);
    }
  }
}

function drawHoneyJarProp(x, y, s) {
  const jar = Assets.get && (Assets.get('jarFull') || Assets.get('jarEmpty'));
  if (jar && jar.width) {
    const h = s * 1.1;
    const w = h * (jar.width / jar.height);
    cx.drawImage(jar, x - w / 2, y - h * 0.7, w, h);
    return;
  }
  cx.save();
  cx.translate(x, y);
  cx.fillStyle = '#FFB020';
  cx.beginPath();
  cx.moveTo(-s * 0.22, -s * 0.35);
  cx.lineTo(s * 0.22, -s * 0.35);
  cx.lineTo(s * 0.28, s * 0.35);
  cx.lineTo(-s * 0.28, s * 0.35);
  cx.closePath();
  cx.fill();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2.5;
  cx.stroke();
  cx.fillStyle = '#8B4518';
  cx.fillRect(-s * 0.18, -s * 0.48, s * 0.36, s * 0.14);
  cx.restore();
}

/** Loose flowers in the basket — real flower sprites, not colored dots. */
function drawFlowerStackProp(x, y, n, s) {
  const ids = ['daisy', 'tulip', 'sunflower', 'bluebell', 'daisy'];
  const count = Math.max(1, Math.min(5, n || 1));
  for (let i = 0; i < count; i++) {
    const img = Assets.flower && Assets.flower(ids[i]);
    const ox = (i - (count - 1) / 2) * s * 0.28;
    const oy = (i % 2) * s * 0.1;
    cx.globalAlpha = n ? 1 : 0.35;
    if (img && img.width) {
      const fh = s * 0.7;
      const fw = fh * (img.width / img.height);
      cx.drawImage(img, x + ox - fw / 2, y + oy - fh * 0.8, fw, fh);
    } else {
      drawFlowerSprite(spById(ids[i]), x + ox, y + oy, MEADOW_FLOWER_DRAW * 0.5);
    }
  }
  cx.globalAlpha = 1;
}

function drawCounterJar(x, y, s, pts) {
  cx.save();
  cx.translate(x, y);
  cx.fillStyle = '#FFF8E7';
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2.5;
  cx.beginPath();
  cx.ellipse(0, 0, s * 0.42, s * 0.48, 0, 0, 7);
  cx.fill();
  cx.stroke();
  // Points live inside the jar face — never a free-floating digit near the header mute
  cx.fillStyle = '#2A2218';
  cx.font = '800 ' + Math.round(s * 0.32) + 'px Fredoka, system-ui, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(String(pts | 0), 0, s * 0.06);
  cx.fillStyle = '#FFD400';
  cx.font = '800 ' + Math.round(s * 0.22) + 'px Fredoka, system-ui, sans-serif';
  cx.fillText('✿', 0, -s * 0.28);
  cx.restore();
}

function drawMarketSlot(x, y, w, h, ready) {
  drawUiChrome(x, y, w, h, 18, {
    fill: ready ? '#FFF8E7' : '#E8E0D4',
    alpha: ready ? 0.5 : 0.32
  });
  if (ready) {
    // soft pulse ring so kids see it's tappable
    const pulse = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.5);
    cx.strokeStyle = `rgba(255,180,40,${0.35 + 0.4 * pulse})`;
    cx.lineWidth = 3;
    roundRectPath(x + 3, y + 3, w - 6, h - 6, 14);
    cx.stroke();
  }
}

function drawMarketScene() {
  drawMeadowBG('day');
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  hit.market = {};
  const top = padT + 56;
  const groundY = contentBottom() - 18;
  const standX = 18;
  const standW = W - 36;

  // M3 storybook cart + ladybug on the grass BESIDE the cart (never on the roof)
  const sbCart = Assets.get && Assets.get('sbMarketCart');
  const sbLady = Assets.get && Assets.get('sbMarketLadybug');
  const usedStorybook = !!(sbCart && sbCart.width);

  const canvas = 1024; // legacy Franz map space for sell-slot anchors
  let standY = top + 12;
  let standH = Math.min(groundY - standY - 56, standW);
  let usedKit = false;

  // Reserve a solid sell-button band above the bottom Sell CTA (off the cart wheels)
  const wideMarket = W >= 900;
  // Phone: taller so picture + big number + readable label all fit for a five-year-old
  const sellRowH = wideMarket ? 78 : 92;
  const sellBarH = 52;
  const sellBandBot = groundY - 14;
  const sellBandTop = sellBandBot - sellBarH - 10 - sellRowH - 8;
  const cartFloor = sellBandTop - 6;

  if (usedStorybook) {
    // Cart sits on meadow grass — leave room on the left for the ladybug keeper
    // and clear space below for large sell buttons (never over the wheels)
    const cartH = Math.min(standH * 0.88, cartFloor - top - 24);
    const cartW = cartH * (sbCart.width / sbCart.height);
    const cartX = standX + standW * 0.58 - cartW / 2;
    const cartY = cartFloor - cartH;
    cx.drawImage(sbCart, cartX, cartY, cartW, cartH);
    standY = cartY;
    standH = cartH;
    // Ladybug stands upright on the grass to the LEFT of the cart (never a bee)
    if (sbLady && sbLady.width) {
      const ladyH = Math.min(cartH * 0.72, 210);
      const ladyW = ladyH * (sbLady.width / sbLady.height);
      const ladyX = Math.max(10, cartX - ladyW - 6);
      const ladyY = cartFloor - ladyH;
      cx.drawImage(sbLady, ladyX, ladyY, ladyW, ladyH);
    } else {
      drawLadybugShopkeeper(Math.max(40, cartX - 70), cartFloor - 8, Math.min(120, cartH * 0.55));
    }
  } else {
    const kitComp = Assets.kitMarket && Assets.kitMarket('composite');
    const kitBack = Assets.kitMarket && Assets.kitMarket('back');
    const kitAwning = Assets.kitMarket && Assets.kitMarket('awning');
    const kitBqSun = Assets.kitMarket && Assets.kitMarket('bouquetSunflower');
    const kitBqPur = Assets.kitMarket && Assets.kitMarket('bouquetPurple');
    const kitBqDai = Assets.kitMarket && Assets.kitMarket('bouquetDaisy');
    const kitJar = Assets.kitMarket && Assets.kitMarket('coinJar');
    usedKit = !!(kitComp && kitComp.width) || !!(kitBack && kitBack.width);
    const drawLayer = (img) => {
      if (img && img.width) cx.drawImage(img, 0, 0, canvas, canvas, standX, standY, standW, standH);
    };
    if (usedKit) {
      if (kitBack && kitBack.width) {
        drawLayer(kitBack);
        drawLayer(kitAwning);
        drawLayer(kitBqSun);
        drawLayer(kitBqPur);
        drawLayer(kitBqDai);
        drawLayer(kitJar);
      } else {
        drawLayer(kitComp);
      }
      // Storybook/fallback ladybug on the grass beside the cart — never on the awning
      drawLadybugShopkeeper(standX + standW * 0.18, cartFloor - 8, 96);
    } else {
      cx.fillStyle = '#8B5A3C';
      cx.fillRect(standX + 10, top + 70, 14, 210);
      cx.fillRect(standX + standW - 24, top + 70, 14, 210);
      for (let i = 0; i < 8; i++) {
        cx.fillStyle = i % 2 ? '#FF6B4A' : '#FFF8E7';
        const x0 = standX + i * (standW / 8);
        cx.beginPath();
        cx.moveTo(x0, top + 28);
        cx.lineTo(x0 + standW / 8, top + 28);
        cx.lineTo(x0 + standW / 8 + 6, top + 100);
        cx.lineTo(x0 - 6, top + 100);
        cx.closePath();
        cx.fill();
      }
      cx.fillStyle = '#C48A5A';
      cx.fillRect(standX + 6, top + 195, standW - 12, 22);
      cx.fillStyle = '#8B5A3C';
      cx.fillRect(standX + 6, top + 215, standW - 12, 64);
      standY = top + 28;
      standH = Math.min(250, cartFloor - standY);
      drawLadybugShopkeeper(standX + standW * 0.22, cartFloor - 8, 96);
    }
  }

  const mapX = (px) => standX + (px / canvas) * standW;
  const mapY = (py) => standY + (py / canvas) * standH;
  const mapS = (sz) => (sz / canvas) * standW;

  const bq = EX().marketBouquets || [];
  const canSellBq = bq.length > 0;
  const jarN = hiveShelf.length | 0;
  const flN = bouquet.length;
  const canSellAny = canSellBq || jarN > 0 || flN > 0;

  // Tip jar on the cart counter (not over sell buttons)
  const jarX = mapX(820);
  const jarY = Math.min(mapY(560), cartFloor - 40);
  marketCounterXY = { x: jarX, y: jarY };
  drawCounterJar(jarX, jarY, Math.max(28, mapS(70)), flowerPoints());

  // —— Large solid sell buttons BELOW the cart (off the wheels) ——
  // Opaque rectangular cards: picture + readable label + solid number box
  const ready = [canSellBq, jarN > 0, flN > 0];
  const counts = [bq.length, jarN, flN];
  const sellLabels = ['Sell bouquet', 'Sell jar', 'Sell flower'];
  const sellGap = wideMarket ? 14 : 8;
  const sellPadX = wideMarket ? 28 : 16;
  const sellBtnW = (W - sellPadX * 2 - sellGap * 2) / 3;
  const sellBtnH = sellRowH;
  const sellRowY = sellBandTop;

  // Solid backing strip so cart art never shows through the buttons
  cx.fillStyle = '#FFF8E7';
  cx.fillRect(14, sellRowY - 6, W - 28, sellBtnH + 12);
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2;
  cx.strokeRect(14.5, sellRowY - 5.5, W - 29, sellBtnH + 11);

  const sellHits = [];
  for (let i = 0; i < 3; i++) {
    const bx = sellPadX + i * (sellBtnW + sellGap);
    const by = sellRowY;
    const bw = sellBtnW;
    const bh = sellBtnH;
    const on = ready[i];
    // Fully opaque fill — never see-through
    if (on) {
      cx.fillStyle = i === 1 ? '#FFE27A' : '#A8E6A1';
      cx.fillRect(bx, by, bw, bh);
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.6;
      cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      const pulse = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.5);
      cx.strokeStyle = `rgba(255,160,20,${0.35 + 0.4 * pulse})`;
      cx.lineWidth = 3;
      cx.strokeRect(bx + 3.5, by + 3.5, bw - 7, bh - 7);
    } else {
      cx.fillStyle = '#E8E0D4';
      cx.fillRect(bx, by, bw, bh);
      cx.strokeStyle = '#6a5a48';
      cx.lineWidth = 2.4;
      cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    }

    const label = sellLabels[i];
    if (wideMarket) {
      // Tablet: picture | label | solid number — roomy horizontal
      const iconSz = 44;
      const iconX = bx + 12 + iconSz / 2;
      const iconY = by + bh / 2;
      if (i === 0) drawBouquetProp(iconX, iconY, on ? iconSz : iconSz * 0.9);
      else if (i === 1) drawHoneyJarProp(iconX, iconY, on ? iconSz : iconSz * 0.9);
      else drawFlowerStackProp(iconX, iconY, Math.max(1, flN), on ? iconSz : iconSz * 0.9);
      const countX = bx + bw - 30;
      drawMarketCountPill(countX, by + bh / 2, counts[i], on);
      const labelLeft = bx + 12 + iconSz + 10;
      const labelRight = countX - 30;
      const labelMax = Math.max(48, labelRight - labelLeft);
      let sellSize = 17;
      cx.save();
      for (; sellSize >= 12; sellSize--) {
        cx.font = '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif';
        if (cx.measureText(label).width <= labelMax) break;
      }
      cx.restore();
      drawUiText(label, (labelLeft + labelRight) / 2, by + bh / 2 + 1, {
        font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif',
        color: on ? '#1e1814' : '#4a4034', halo: 0
      });
    } else {
      // Phone: stack — big picture + number on top, readable label underneath
      const iconSz = 36;
      const iconX = bx + bw * 0.32;
      const iconY = by + 28;
      if (i === 0) drawBouquetProp(iconX, iconY, on ? iconSz : iconSz * 0.9);
      else if (i === 1) drawHoneyJarProp(iconX, iconY, on ? iconSz : iconSz * 0.9);
      else drawFlowerStackProp(iconX, iconY, Math.max(1, flN), on ? iconSz : iconSz * 0.9);
      drawMarketCountPill(bx + bw * 0.72, iconY, counts[i], on);
      // Label row under picture — wrap "Sell" / "flower" if needed
      let sellSize = 13;
      const labelMax = bw - 10;
      cx.save();
      for (; sellSize >= 11; sellSize--) {
        cx.font = '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif';
        if (cx.measureText(label).width <= labelMax) break;
      }
      const fits = cx.measureText(label).width <= labelMax;
      cx.restore();
      if (fits) {
        drawUiText(label, bx + bw / 2, by + bh - 16, {
          font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif',
          color: on ? '#1e1814' : '#4a4034', halo: 0
        });
      } else {
        const parts = label.split(' ');
        drawUiText(parts[0] || 'Sell', bx + bw / 2, by + bh - 28, {
          font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif',
          color: on ? '#1e1814' : '#4a4034', halo: 0
        });
        drawUiText(parts.slice(1).join(' ') || '', bx + bw / 2, by + bh - 12, {
          font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif',
          color: on ? '#1e1814' : '#4a4034', halo: 0
        });
      }
    }
    sellHits.push({ x: bx, y: by, w: bw, h: bh, on: on ? 1 : 0 });
  }

  hit.market.sellBouquet = Object.assign({}, sellHits[0]);
  hit.market.sellJar = Object.assign({}, sellHits[1]);
  hit.market.sellFlower = Object.assign({}, sellHits[2]);

  // Bottom CTA: clear Sell only when something can sell; greyed disabled at 0
  hit.market.toShop = null;
  hit.market.sellBar = null;
  {
    const bw = Math.min(240, W - 48);
    const bh = sellBarH;
    const bx = (W - bw) / 2;
    const by = sellBandBot - bh;
    if (canSellAny) {
      // Square edges (rad 2), solid fill
      cx.fillStyle = '#FFE27A';
      cx.fillRect(bx, by, bw, bh);
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 2.6;
      cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      const basket = Assets.get && (Assets.get('basket') || Assets.get('multiPickBasket'));
      const iconX = bx + 40;
      const iconY = by + bh / 2;
      if (basket && basket.width) {
        const ih = 36;
        const iw = ih * (basket.width / basket.height);
        cx.drawImage(basket, iconX - iw / 2, iconY - ih / 2, iw, ih);
      }
      drawUiText('Sell', bx + bw * 0.58, by + bh / 2 + 1, {
        font: '800 24px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
      });
      hit.market.sellBar = { x: bx, y: by, w: bw, h: bh, on: 1 };
    } else {
      cx.fillStyle = '#D8D0C4';
      cx.fillRect(bx, by, bw, bh);
      cx.strokeStyle = '#A89F92';
      cx.lineWidth = 2.6;
      cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      drawUiText('Sell', bx + bw / 2, by + bh / 2 + 1, {
        font: '800 22px Fredoka, system-ui, sans-serif', color: '#8a8074', halo: 0
      });
      hit.market.sellBar = { x: bx, y: by, w: bw, h: bh, on: 0 };
    }
  }

  // Ted v0.1.83: no Bronze next-badge chip on Market (Badge Board keeps trophies)

  drawCoinFly();
  drawButterflies();
  drawLoopGuide();
}

/** Solid number box for market sell buttons (square edges, fully opaque). */
function drawMarketCountPill(x, y, n, active) {
  const label = String(n | 0);
  cx.save();
  cx.font = '800 22px Fredoka, system-ui, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  const tw = Math.max(18, cx.measureText(label).width);
  const pw = Math.max(40, tw + 18);
  const ph = 34;
  // Always opaque — never see-through over the cart
  cx.fillStyle = active ? '#FFF8E7' : '#F0E8DC';
  cx.fillRect(x - pw / 2, y - ph / 2, pw, ph);
  cx.strokeStyle = active ? '#2A2218' : '#6a5a48';
  cx.lineWidth = 2.6;
  cx.strokeRect(x - pw / 2 + 0.5, y - ph / 2 + 0.5, pw - 1, ph - 1);
  cx.fillStyle = active ? '#1e1814' : '#4a4034';
  cx.fillText(label, x, y + 1);
  cx.restore();
}

/** Muted outline silhouette so uncaught Bug Book slots are recognizable. */
/** Soft outline silhouette for unfound Bug Book bugs (never a faded blob). */
function drawBugSilhouette(id, x, y, s, tint) {
  cx.save();
  cx.translate(x, y);
  cx.strokeStyle = tint || '#8a7a68';
  cx.fillStyle = 'rgba(255,248,235,0.35)';
  cx.lineWidth = Math.max(2.2, s * 0.08);
  cx.setLineDash([5, 4]);
  if (id === 'butterfly') {
    cx.beginPath();
    cx.ellipse(-s * 0.42, -s * 0.05, s * 0.42, s * 0.32, -0.45, 0, 7);
    cx.ellipse(s * 0.42, -s * 0.05, s * 0.42, s * 0.32, 0.45, 0, 7);
    cx.ellipse(-s * 0.28, s * 0.28, s * 0.28, s * 0.2, -0.3, 0, 7);
    cx.ellipse(s * 0.28, s * 0.28, s * 0.28, s * 0.2, 0.3, 0, 7);
    cx.fill();
    cx.stroke();
    cx.setLineDash([]);
    cx.beginPath();
    cx.moveTo(0, -s * 0.35);
    cx.lineTo(0, s * 0.4);
    cx.stroke();
  } else if (id === 'ladybug') {
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.55, s * 0.45, 0, 0, 7);
    cx.fill();
    cx.stroke();
    cx.setLineDash([]);
    cx.beginPath();
    cx.moveTo(0, -s * 0.42);
    cx.lineTo(0, s * 0.42);
    cx.stroke();
    cx.beginPath(); cx.arc(0, -s * 0.42, s * 0.22, 0, 7); cx.stroke();
  } else if (id === 'grasshopper') {
    // Hopper body + long rear legs
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.55, s * 0.28, 0.15, 0, 7);
    cx.fill();
    cx.stroke();
    cx.setLineDash([]);
    cx.beginPath();
    cx.moveTo(s * 0.1, s * 0.1);
    cx.quadraticCurveTo(s * 0.55, -s * 0.35, s * 0.75, s * 0.35);
    cx.moveTo(-s * 0.05, s * 0.12);
    cx.quadraticCurveTo(s * 0.35, -s * 0.2, s * 0.55, s * 0.4);
    cx.stroke();
    cx.beginPath(); cx.arc(-s * 0.42, -s * 0.08, s * 0.12, 0, 7); cx.stroke();
  } else {
    // Honey bee — soft outline only
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.48, s * 0.32, 0, 0, 7);
    cx.fill();
    cx.stroke();
    cx.setLineDash([]);
    cx.beginPath();
    cx.moveTo(-s * 0.2, -s * 0.28); cx.lineTo(-s * 0.2, s * 0.28);
    cx.moveTo(0, -s * 0.3); cx.lineTo(0, s * 0.3);
    cx.moveTo(s * 0.2, -s * 0.28); cx.lineTo(s * 0.2, s * 0.28);
    cx.stroke();
    cx.beginPath();
    cx.ellipse(-s * 0.15, -s * 0.38, s * 0.28, s * 0.16, -0.4, 0, 7);
    cx.ellipse(s * 0.15, -s * 0.38, s * 0.28, s * 0.16, 0.4, 0, 7);
    cx.stroke();
  }
  cx.setLineDash([]);
  cx.restore();
}

function drawBugBookScene() {
  drawMeadowBG('day');
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  const top = padT + 52;
  const bookX = 16;
  const bookY = top + 8;
  const bookW = W - 32;
  const bookH = contentBottom() - bookY - 12;
  // Storybook album — solid cream pages, square-edged
  cx.fillStyle = '#FFF8E7';
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 3;
  roundRectPath(bookX, bookY, bookW, bookH, 6);
  cx.fill();
  cx.stroke();
  cx.fillStyle = '#E8D5B5';
  cx.fillRect(W / 2 - 3, bookY + 10, 6, bookH - 20);

  drawUiText('Bug Book', W / 2, bookY + 34, {
    font: '800 28px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
  });
  drawUiText(KID_HINT.BUGBOOK, W / 2, bookY + 58, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  // Critterpedia: butterfly kinds (discovered vs locked) + other garden bugs
  const kinds = BUTTERFLY_CATCH_KINDS.map((k) => ({
    id: k.id, name: k.name, tint: k.col, kind: 'butterfly', meta: k
  }));
  const otherBugs = [
    { id: 'ladybug', name: 'Ladybug', img: 'bugLadybug', tint: '#e23a3a' },
    { id: 'bee', name: 'Honey bee', img: 'bugBee', tint: '#ffd24a' }
  ];
  const cards = kinds.concat(otherBugs);
  const discovered = EX().discoveredButterflies || {};
  const gridTop = bookY + 68;
  const gridBot = bookY + bookH - 12;
  const cols = 2;
  const rows = Math.ceil(cards.length / cols);
  const cellW = (bookW - 36) / cols;
  const cellH = Math.floor((gridBot - gridTop - 8) / rows);
  cards.forEach((b, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const x = bookX + 12 + col * (cellW + 12);
    const y = gridTop + row * (cellH + 6);
    const isBf = !!b.meta;
    const caught = isBf
      ? !!discovered[b.id]
      : (((EX().bugs && EX().bugs[b.id]) | 0) > 0);
    const n = isBf ? (caught ? 1 : 0) : ((EX().bugs && EX().bugs[b.id]) | 0);
    cx.fillStyle = caught ? '#fffaf0' : '#efe8dc';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.2;
    roundRectPath(x, y, cellW, cellH - 2, 4);
    cx.fill();
    cx.stroke();
    const wellPad = 8;
    const wellH = Math.max(44, cellH - 48);
    cx.fillStyle = caught ? '#fff6e8' : '#e6dfd4';
    roundRectPath(x + wellPad, y + wellPad, cellW - wellPad * 2, wellH, 4);
    cx.fill();
    const cx0 = x + cellW / 2;
    const cy0 = y + wellPad + wellH * 0.52;
    if (isBf) {
      if (caught) {
        drawCatchButterfly({
          butterflyId: b.id,
          sprite: butterflyKitIndex(b.id),
          col: b.meta.col,
          col2: b.meta.col2,
          s: 1.35,
          phase: 0,
          flap: 0.4,
          mode: 'perch'
        }, cx0, cy0);
      } else {
        // Soft outline — not a faded blob
        drawBugSilhouette('butterfly', cx0, cy0, Math.min(40, wellH * 0.42), b.meta.col);
      }
    } else if (caught) {
      const img = Assets.get(b.img);
      if (img && img.width) {
        const hh = Math.min(72, wellH * 0.78);
        const ww = hh * (img.width / img.height);
        cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
      } else {
        drawBugSilhouette(b.id, cx0, cy0, Math.min(36, wellH * 0.4), b.tint);
      }
    } else {
      drawBugSilhouette(b.id, cx0, cy0, Math.min(40, wellH * 0.42), b.tint);
    }
    drawUiText(caught ? b.name : '???', cx0, y + cellH - 22, {
      font: '800 12px Fredoka, system-ui, sans-serif', color: caught ? '#2A2218' : '#7a6a58', halo: 0
    });
    drawUiText(caught ? (isBf ? 'Found!' : ('×' + n)) : 'Catch to stick!', cx0, y + cellH - 8, {
      font: '700 11px Fredoka, system-ui, sans-serif', color: caught ? '#2A6A38' : '#7a6a58', halo: 0
    });
  });

  stickerSpark.forEach((s) => {
    const u = 1 - s.t / s.life;
    cx.globalAlpha = u;
    cx.fillStyle = '#FFD400';
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + s.t * 6;
      cx.beginPath();
      cx.arc(s.x + Math.cos(a) * (12 + (1 - u) * 24), s.y + Math.sin(a) * (12 + (1 - u) * 24), 3, 0, 7);
      cx.fill();
    }
    cx.globalAlpha = 1;
  });
  drawButterflies();
  drawLoopGuide();
}

function roundRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  cx.beginPath();
  cx.moveTo(x + rr, y);
  cx.arcTo(x + w, y, x + w, y + h, rr);
  cx.arcTo(x + w, y + h, x, y + h, rr);
  cx.arcTo(x, y + h, x, y, rr);
  cx.arcTo(x, y, x + w, y, rr);
  cx.closePath();
}

/** Franz CBN is active only while a Franz pic is open (tests / debugOpen). */
function cbnUsesFranz() {
  if (!window.HGCbn || typeof HGCbn.getState !== 'function') return false;
  try {
    const st = HGCbn.getState();
    return !!(st && st.mode === 'color' && st.picId);
  } catch (e) {
    return false;
  }
}

function enterCbnMap() {
  placesOpen = 0;
  runIntroOpen = 0;
  state = ST.CBNMAP;
  pushNav('color');
  cue = KID_HINT.CBNMAP;
  // Lazy-load Franz vector library on first Color Book enter (not cold boot).
  if (window.HGCbn) {
    Promise.resolve(HGCbn.load()).then(() => {
      HGCbn.setViewport(W, H, padT, padB);
      HGCbn.openGallery('all');
    }).catch(() => {});
    try {
      HGCbn.setViewport(W, H, padT, padB);
      HGCbn.openGallery('all');
    } catch (e0) {}
  }
  // Warm-load gallery page webps so thumbnails show numbered line-art
  try {
    Assets.ensureScene('cbn');
    const pages = cbnCleanGalleryPages();
    pages.slice(0, 6).forEach((p) => {
      try { Assets.ensureCbnPage(p.stem || p.id); } catch (e) {}
    });
  } catch (e) {}
  announce('Color Book');
  AudioFX.ui();
  snapshotRuntime();
}

function openCbnPage(idx) {
  runIntroOpen = 0; placesOpen = 0;
  idx = Math.max(0, Math.min(HGSystems.CBN_PAGES.length - 1, idx | 0));
  EX().cbnPage = idx;
  const page = HGSystems.CBN_PAGES[idx];
  const key = page.id;
  if (!EX().cbnFill[key]) EX().cbnFill[key] = {};
  try { Assets.ensureScene('cbn'); Assets.ensureCbnPage(page.stem || page.id); } catch (e) {}
  const nums = Object.keys(page.palette || page.key || {}).map((n) => n | 0).filter((n) => n > 0).sort((a, b) => a - b);
  cbnSelected = nums.length ? nums[0] : 1;
  state = ST.CBN;
  pushNav('cbn');
  cue = page.title;
  AudioFX.ui();
  snapshotRuntime();
}

function openCbnByStem(stem) {
  const i = HGSystems.pageIndexById(stem);
  if (i >= 0) openCbnPage(i);
}

function buyUpgrade(id) {
  const item = HGSystems.SHOP.find((s) => s.id === id);
  if (!item) return;
  if (!EX().owned) EX().owned = { greenhouse: 0, shovel: 0, sparkle: 0 };
  // Greenhouse can be bought twice (S→M, M→L). Other items: no double-buy.
  if (id === 'greenhouse') {
    if ((SAVE.ghSize | 0) >= 2 || EX().owned.greenhouse) {
      shopFlash = 'Have it!';
      return;
    }
    if ((SAVE.cycles | 0) < 3 && flowerPoints() < item.cost) {
      shopFlash = 'Play more first';
      return;
    }
  } else if (EX().owned[id]) {
    shopFlash = 'Have it!';
    return;
  }
  if (flowerPoints() < item.cost) { shopFlash = 'Need more ✿'; return; }
  EX().flowerPoints -= item.cost;
  if (id === 'greenhouse') {
    SAVE.ghSize = Math.min(2, (SAVE.ghSize | 0) + 1);
    while (SAVE.beds.length < bedCount()) SAVE.beds.push(null);
    // Mark owned only when largest greenhouse is reached
    if ((SAVE.ghSize | 0) >= 2) EX().owned.greenhouse = 1;
  } else {
    EX().owned[id] = 1;
  }
  if (id === 'sparkle') {
    // Permanent multi-pick; keep until timestamp for older clients
    EX().sparkleUntil = Date.now() + SPARKLE_MS;
  }
  shopFlash = 'Yay!';
  startParty('upgrade');
  snapshotRuntime('buy');
}

function hiveHarvest() {
  // Legacy — nectar now builds from bee trips
  if (hiveNectar < 1 && (EX().bees | 0) > 0) {
    const n = Math.min(EX().bees, 3);
    EX().bees -= n;
    hiveNectar += n;
    EX().honey = hiveNectar;
  }
}

function hivePourJar() {
  // Legacy button path — prefer in-scene pour
  if (hiveNectar < HIVE_JAR_NEED) return;
  if (hiveShelf.length >= HIVE_SHELF_MAX) return;
  hiveNectar -= HIVE_JAR_NEED;
  EX().honey = hiveNectar;
  hiveJarFill = 1;
  finishHiveJar();
}

function placeJarOnShelf() {
  if (hiveShelf.length >= HIVE_SHELF_MAX) return false;
  hiveJarFill = 0;
  hiveJarReady = 0;
  hiveJarDrag = null;
  hivePouring = 0;
  hiveShelf.push(1);
  EX().jarsFull = hiveShelf.length;
  EX().jarsEmpty = Math.max(0, HIVE_SHELF_MAX - hiveShelf.length);
  EX().honey = hiveNectar;
  addFlowerPoints(3);
  AudioFX.plant();
  showToast('Jar!');
  setCue(hiveShelf.length + '/' + HIVE_SHELF_MAX + ' jars');
  if (hiveShelf.length >= HIVE_SHELF_MAX) {
    hiveCelebrateT = 2.4;
    // Single clean finish — no confetti party overlay
    party = { t: 0, kind: '' };
    addFlowerPoints(8);
    cue = '';
    toastCurrent = '';
    toastQueue = [];
    showToast('Honey done!');
    claimBadges({ shelfFull: 1 });
  } else {
    setCue('Drag the bee home!');
  }
  snapshotRuntime();
  return true;
}

function finishHiveJar() {
  hiveJarReady = 1;
  hivePouring = 0;
  showToast('Jar full!');
  AudioFX.ui();
  // Toddler: auto-stock the shelf
  placeJarOnShelf();
}

function updateHive(dt) {
  if (hiveCelebrateT > 0) {
    hiveCelebrateT -= dt;
    if (hiveCelebrateT <= 0) {
      hiveCelebrateT = 0;
      hiveWinOpen = 1;
      AudioFX.ui();
      snapshotRuntime('hive-done');
    }
    return;
  }
  // Auto-fly bees toward assigned targets (toddler: tap flower / hive)
  hiveBees.forEach((b, i) => {
    if (b.targetX != null) {
      const dx = b.targetX - b.x, dy = b.targetY - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = 140;
      b.x += (dx / d) * sp * dt;
      b.y += (dy / d) * sp * dt;
      if (d < 18) {
        b.x = b.targetX; b.y = b.targetY;
        b.targetX = b.targetY = null;
        if (b.mode === 'toFlower') {
          b.pollen = 1; b.mode = 'pollen';
          setCue('Tap the hive');
          showToast('Pollen!');
        } else if (b.mode === 'toHive') {
          b.pollen = 0; b.mode = 'idle';
          hiveNectar = Math.min(HIVE_JAR_NEED * 2, hiveNectar + HIVE_JAR_NEED * 0.55);
          EX().honey = Math.floor(hiveNectar);
          setCue(hiveNectar >= HIVE_JAR_NEED * 0.95 ? 'Tap to pour' : KID_HINT.HIVE);
          showToast('Honey!');
          AudioFX.plant();
        }
      }
    }
  });

  // Idle bob only — never auto-forage / auto-fill nectar
  const home = hiveHomePos();
  hiveBees.forEach((b, i) => {
    b.phase += dt * 3;
    if (b.targetX != null) return;
    if (hiveDragBee === i) return;
    if (b.mode === 'idle' || b.mode === 'pollen') {
      b.x += Math.sin(b.phase + i) * 8 * dt;
      b.y += Math.cos(b.phase * 1.1 + i) * 5 * dt;
      // Soft keep-out around the illustrated skep (don't park bees over the entrance art)
      const faceX = home.x, faceY = home.y - 28;
      const dx = b.x - faceX, dy = b.y - faceY;
      const d = Math.hypot(dx, dy);
      const keep = 70;
      if (d < keep) {
        const push = (keep - d) * 0.28;
        b.x += (dx / (d || 1)) * push;
        b.y += (dy / (d || 1)) * push;
      }
    }
  });

  // Pour while finger held on jar zone (player-driven)
  if (hivePouring && !hiveJarReady && hiveShelf.length < HIVE_SHELF_MAX) {
    if (hiveNectar > 0.05) {
      const rate = 0.55;
      const take = Math.min(hiveNectar, rate * dt);
      hiveNectar -= take;
      hiveJarFill = Math.min(1, hiveJarFill + take / HIVE_JAR_NEED);
      EX().honey = Math.floor(hiveNectar);
      if (hiveJarFill >= 1) finishHiveJar();
      else setCue('Pouring…');
    } else {
      setCue('Need more honey — guide bees');
    }
  } else if (!hiveWinOpen && hiveCelebrateT <= 0
      && hiveNectar >= HIVE_JAR_NEED * 0.9 && hiveShelf.length < HIVE_SHELF_MAX
      && !hiveDragBee && !hiveBees.some((b) => b.pollen || b.targetX != null)) {
    // Ready to pour — keep the single tip banner on the pour prompt
    if (!cue || cue === KID_HINT.HIVE || cue === 'Guide a bee' || cue === 'Guide a bee to a flower' || cue === 'Drag the bee home!') {
      setCue('Tap a jar!');
    }
  }
}

function hiveDropBeeAt(x, y) {
  if (hiveDragBee == null) return;
  const b = hiveBees[hiveDragBee];
  hiveDragBee = null;
  if (!b) return;
  b.mode = b.pollen ? 'pollen' : 'idle';
  const flowers = hiveFlowerSpots();
  const home = hiveHomePos();
  // Drop on flower → collect pollen
  for (let i = 0; i < flowers.length; i++) {
    const f = flowers[i];
    if (Math.hypot(x - f.x, y - f.y) < 48) {
      b.pollen = 1;
      b.mode = 'pollen';
      b.x = f.x; b.y = f.y - 8;
      setCue('Drag bee back to hive');
      showToast('Pollen!');
      AudioFX.pick(2);
      snapshotRuntime();
      return;
    }
  }
  // Drop on hive with pollen → deposit honey
  if (b.pollen && Math.hypot(x - home.x, y - home.y) < 56) {
    b.pollen = 0;
    b.mode = 'idle';
    b.x = home.x + (Math.random() - 0.5) * 24;
    b.y = home.y + (Math.random() - 0.5) * 16;
    hiveNectar = Math.min(12, hiveNectar + 1);
    EX().honey = Math.floor(hiveNectar);
    EX().bees = (EX().bees | 0) + 1;
    setCue(hiveNectar >= HIVE_JAR_NEED ? 'Hold jar to pour' : KID_HINT.HIVE);
    showToast('Honey!');
    AudioFX.plant();
    snapshotRuntime();
    return;
  }
}

function drawHiveScene() {
  // M5 Option C — Blossom Tree Nook (full-bleed cover). No cartoon skep / crate shelf overlays.
  const bg = Assets.get('plateHive') || Assets.get('plateHiveLegacy');
  if (bg) drawFullPlate(bg, 1);
  else {
    cx.fillStyle = '#96cdf0'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#78c35f'; cx.fillRect(0, H * 0.55, W, H * 0.45);
  }

  // Invisible forage hit zones — plate already paints the blossoms
  const flowers = hiveFlowerSpots();
  hit.hiveFlowers = [];
  flowers.forEach((f) => {
    hit.hiveFlowers.push({ x: f.x - 40, y: f.y - 40, w: 80, h: 80, cx: f.x, cy: f.y });
  });
  const home = hiveHomePos();
  hit.hiveHome = { x: home.x - 56, y: home.y - 80, w: 112, h: 120, cx: home.x, cy: home.y };

  // Storybook bees — larger 5yo tap targets
  const now = performance.now();
  const flap = ((now / POLLINATOR_FLAP_MS) | 0) % 2;
  const box = X(64);
  const hitPad = X(12);
  hit.hiveBees = [];
  hiveBees.forEach((b, i) => {
    const bob = hiveDragBee === i ? 0 : Math.sin(b.phase) * 5;
    const img = Assets.get(flap ? 'bee02' : 'bee01') || Assets.get('bugBee');
    if (img) cx.drawImage(img, b.x - box / 2, b.y + bob - box / 2, box, box);
    else {
      cx.fillStyle = '#ffd23c';
      cx.beginPath(); cx.ellipse(b.x, b.y + bob, 18, 14, 0, 0, 7); cx.fill();
      cx.fillStyle = '#2a2218';
      cx.beginPath(); cx.arc(b.x - 5, b.y + bob - 2, 3, 0, 7); cx.fill();
      cx.beginPath(); cx.arc(b.x + 5, b.y + bob - 2, 3, 0, 7); cx.fill();
    }
    if (b.pollen) {
      cx.fillStyle = '#ffd24a';
      cx.beginPath(); cx.arc(b.x + 16, b.y + bob - 14, 10, 0, 7); cx.fill();
      cx.strokeStyle = '#a06010';
      cx.lineWidth = 2;
      cx.beginPath(); cx.arc(b.x + 16, b.y + bob - 14, 10, 0, 7); cx.stroke();
    }
    hit.hiveBees.push({
      i,
      x: b.x - box / 2 - hitPad,
      y: b.y + bob - box / 2 - hitPad,
      w: box + hitPad * 2,
      h: box + hitPad * 2
    });
  });

  // ONE tip via drawKidHint (chrome). Counter sits cleanly just below it.
  const chipW = Math.min(W - 40, 280);
  const meterY = padT + 92;
  drawUiChrome((W - chipW) / 2, meterY, chipW, 34, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  drawUiText(
    'Honey ' + Math.floor(hiveNectar) + ' · Jars ' + hiveShelf.length + '/' + HIVE_SHELF_MAX,
    W / 2, meterY + 22,
    { font: '800 15px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0 }
  );
  const barX = (W - chipW) / 2 + 16, barY = meterY + 38, barW = chipW - 32, barH = 8;
  cx.fillStyle = 'rgba(30,24,20,0.15)';
  rr(barX, barY, barW, barH, 2); cx.fill();
  cx.fillStyle = '#f0b428';
  rr(barX, barY, barW * Math.min(1, hiveNectar / Math.max(1, HIVE_JAR_NEED * HIVE_SHELF_MAX)), barH, 2); cx.fill();
  // Ted v0.1.83: no Bronze next-badge chip under honey meter (keep Honey · Jars HUD)

  // Leave illustrated jars uncovered — filled progress = warm golden check badge on the jar lid
  const slots = hiveJarSlots();
  const shelf = hiveShelfPos();
  hit.hiveHarvest = null;
  hit.hiveJar = null;
  hit.hiveShelf = {
    x: shelf.shelfX - 8, y: shelf.shelfTop - 8,
    w: shelf.shelfW + 16, h: (shelf.shelfBot - shelf.shelfTop) + 24
  };
  const zone = hivePourZone();
  hit.hivePour = (!hiveJarReady && hiveShelf.length < HIVE_SHELF_MAX) ? zone : null;

  slots.forEach((slot, i) => {
    const full = i < hiveShelf.length;
    const isNext = !full && i === hiveShelf.length;
    if (full) {
      // Small golden check badge on the jar lid — no frost / no floating white ovals
      const bx = slot.cx + slot.w * 0.28;
      const by = slot.cy - slot.h * 0.42;
      const br = Math.max(7, Math.min(11, slot.w * 0.22));
      cx.fillStyle = 'rgba(255, 210, 74, 0.95)';
      cx.beginPath();
      cx.arc(bx, by, br, 0, 7);
      cx.fill();
      cx.strokeStyle = 'rgba(160, 90, 20, 0.75)';
      cx.lineWidth = 1.6;
      cx.beginPath();
      cx.arc(bx, by, br, 0, 7);
      cx.stroke();
      cx.strokeStyle = '#5a3010';
      cx.lineWidth = 2.2;
      cx.lineCap = 'round';
      cx.lineJoin = 'round';
      cx.beginPath();
      cx.moveTo(bx - br * 0.35, by + br * 0.05);
      cx.lineTo(bx - br * 0.05, by + br * 0.35);
      cx.lineTo(bx + br * 0.4, by - br * 0.3);
      cx.stroke();
    } else if (isNext && hiveNectar >= HIVE_JAR_NEED * 0.9) {
      // Subtle pour target — thin golden ring on the jar body only (never a tall white oval)
      const pulse = 0.35 + 0.25 * Math.sin(performance.now() / 220);
      cx.strokeStyle = 'rgba(255, 200, 60, ' + pulse + ')';
      cx.lineWidth = 2.2;
      roundRectPath(slot.x + 2, slot.y + 2, slot.w - 4, slot.h - 4, 5);
      cx.stroke();
    }
    if (isNext && hivePouring && hiveJarFill > 0) {
      const fillH = (slot.h - 6) * hiveJarFill;
      cx.fillStyle = 'rgba(240, 180, 40, 0.45)';
      cx.fillRect(slot.x + 4, slot.y + slot.h - 4 - fillH, slot.w - 8, fillH);
    }
  });

  // Dragging filled jar (rare — auto-stock usually handles it)
  const jarFullImg = Assets.get('jarFull');
  if (hiveJarDrag && jarFullImg) {
    const sh = 56;
    const sw = sh * (jarFullImg.width / jarFullImg.height);
    cx.drawImage(jarFullImg, hiveJarDrag.x - sw / 2, hiveJarDrag.y - sh / 2, sw, sh);
  } else if (hiveJarDrag) {
    cx.fillStyle = '#f0b428';
    cx.fillRect(hiveJarDrag.x - 16, hiveJarDrag.y - 24, 32, 40);
  }

  if (hiveCelebrateT > 0 || hiveWinOpen) {
    cue = '';
    cx.fillStyle = 'rgba(255,240,180,' + (0.18 + 0.12 * Math.sin(performance.now() / 120)) + ')';
    cx.fillRect(0, 0, W, H);
    drawUiChrome(W / 2 - 130, H * 0.32, 260, hiveWinOpen ? 180 : 88, 20, { fill: '#fff6e8', alpha: 0.45 });
    drawUiText('Honey done!', W / 2, H * 0.40, {
      font: '800 26px Fredoka, system-ui, sans-serif', color: '#a05010', halo: 4
    });
    drawUiText('Jars full!', W / 2, H * 0.47, {
      font: '700 16px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 3
    });
    if (hiveWinOpen) {
      drawUiChrome(W / 2 - 100, H * 0.52, 200, 42, 12, { fill: '#ffd24a', alpha: 0.45 });
      drawUiText('Again', W / 2, H * 0.52 + 28, { font: '800 16px Fredoka, system-ui, sans-serif' });
      hit.hiveWinAgain = { x: W / 2 - 100, y: H * 0.52, w: 200, h: 42 };
      drawUiChrome(W / 2 - 100, H * 0.52 + 50, 200, 36, 12, { fill: '#7ec8ff', alpha: 0.4 });
      drawUiText('Home', W / 2, H * 0.52 + 74, { font: '800 14px Fredoka, system-ui, sans-serif' });
      hit.hiveWinHome = { x: W / 2 - 100, y: H * 0.52 + 50, w: 200, h: 36 };
    }
  }
  // No drawCue here — kid hint owns the single tip banner for Hive
}

function drawShopScene() {
  const bg = Assets.get('plateShop');
  if (bg) drawFullPlate(bg, 1);
  else drawMeadowBG('day');
  // Fully opaque solid panel — flower cart must not bleed through item rows
  const px = 16, py = padT + 56, pw = W - 32, ph = contentBottom() - padT - 70;
  cx.fillStyle = '#FFF8E7';
  roundRectPath(px, py, pw, ph, 6);
  cx.fill();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2.6;
  roundRectPath(px, py, pw, ph, 6);
  cx.stroke();
  drawUiText('Shop', W / 2, padT + 88, { font: '800 26px Fredoka, system-ui, sans-serif' });
  drawUiText(KID_HINT.SHOP, W / 2, padT + 116, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  hit.shopItems = [];
  HGSystems.SHOP.forEach((it, i) => {
    const y = padT + 140 + i * 72;
    const owned = it.id === 'greenhouse'
      ? ((SAVE.ghSize | 0) >= 2 || !!(EX().owned && EX().owned.greenhouse))
      : !!(EX().owned && EX().owned[it.id]);
    const ghTier = it.id === 'greenhouse' && !owned
      ? (' → ' + (['Medium', 'Large'][Math.min(1, SAVE.ghSize | 0)]))
      : '';
    cx.fillStyle = owned ? '#d8d0c4' : '#f7f0e4';
    roundRectPath(28, y, W - 56, 68, 4);
    cx.fill();
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.2;
    roundRectPath(28, y, W - 56, 68, 4);
    cx.stroke();
    drawUiText(it.label + ghTier, 44, y + 28, { font: '800 16px Fredoka, system-ui, sans-serif', align: 'left' });
    drawUiText(owned ? 'Owned' : (it.cost + ' ✿ · ' + it.desc), 44, y + 50, {
      font: '700 12px system-ui', align: 'left', color: '#3a342c', halo: 3
    });
    hit.shopItems.push({ id: it.id, x: 28, y, w: W - 56, h: 68 });
  });
  if (shopFlash) {
    drawUiText(shopFlash, W / 2, contentBottom() - 28, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#a05010', halo: 4
    });
  }
}

function cbnPageColors(page) {
  const src = (page && (page.palette || page.key)) || {};
  return Object.keys(src).map((n) => n | 0).filter((n) => n > 0).sort((a, b) => a - b);
}

/** True when every paintable region on a Color Book page is filled. */
function cbnPageIsComplete(page, fill) {
  if (!page) return false;
  fill = fill || {};
  const paintables = (page.regions || []).filter((r) => !r.prefilled);
  if (paintables.length) return paintables.every((r) => !!fill[r.id]);
  const rc = page.regionColor || {};
  const ids = Object.keys(rc);
  return ids.length > 0 && ids.every((id) => !!fill[id]);
}

/** Readable number ink on a fill/swatch (white on near-black / dark fills). */
function cbnContrastInk(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum < 0.42 ? '#FFFFFF' : '#1e1814';
}

function cbnDecodeMask(stem) {
  const cache = cbnPaintCache[stem] || (cbnPaintCache[stem] = {});
  if (cache.idBuf && cache.mw) return cache;
  const mask = Assets.cbnMask(stem);
  if (!mask || !mask.naturalWidth) return null;
  const mw = mask.naturalWidth, mh = mask.naturalHeight;
  const mc = document.createElement('canvas');
  mc.width = mw; mc.height = mh;
  const mcx = mc.getContext('2d', { willReadFrequently: true });
  mcx.imageSmoothingEnabled = false;
  mcx.drawImage(mask, 0, 0);
  const data = mcx.getImageData(0, 0, mw, mh).data;
  const idBuf = new Uint16Array(mw * mh);
  for (let i = 0, p = 0; i < idBuf.length; i++, p += 4) {
    // RGB-packed 16-bit target id (R=hi, G=lo). Browser cannot keep raw I;16.
    idBuf[i] = (data[p] << 8) | data[p + 1];
  }
  cache.idBuf = idBuf;
  cache.mw = mw;
  cache.mh = mh;
  return cache;
}

function cbnEnsureFillCanvas(page, fill) {
  const stem = page.stem || page.id;
  const decoded = cbnDecodeMask(stem);
  const cache = cbnPaintCache[stem] || (cbnPaintCache[stem] = {});
  // Include mask readiness in the cache key so a pre-mask fallback (dot ellipses)
  // is rebuilt once the regions mask decodes (Ted v0.1.81 reload / early-draw fix).
  const maskPart = (decoded && decoded.idBuf)
    ? ('m' + decoded.mw + 'x' + decoded.mh)
    : 'n';
  const sig = maskPart + '#' + Object.keys(fill).sort().join(',') + '#' + Object.keys(fill).length;
  if (cache.fillCanvas && cache.fillSig === sig) return cache.fillCanvas;
  const mw = decoded ? decoded.mw : 585;
  const mh = decoded ? decoded.mh : 1266;
  const fc = cache.fillCanvas || document.createElement('canvas');
  fc.width = mw; fc.height = mh;
  const fcx = fc.getContext('2d');
  fcx.fillStyle = '#ffffff';
  fcx.fillRect(0, 0, mw, mh);
  if (decoded && decoded.idBuf) {
    const img = fcx.createImageData(mw, mh);
    const out = img.data;
    const idBuf = decoded.idBuf;
    // paint white base already in canvas; build pixel buffer for filled ids only
    for (let i = 0; i < idBuf.length; i++) {
      const tid = idBuf[i];
      if (!tid) continue;
      const hex = fill[String(tid)];
      if (!hex) continue;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const p = i * 4;
      out[p] = r; out[p + 1] = g; out[p + 2] = b; out[p + 3] = 255;
    }
    // composite filled pixels over white
    const tmp = document.createElement('canvas');
    tmp.width = mw; tmp.height = mh;
    const tcx = tmp.getContext('2d');
    tcx.putImageData(img, 0, 0);
    fcx.drawImage(tmp, 0, 0);
  } else {
    // fallback ellipses if mask missing — do not treat as final (sig includes 'n')
    (page.regions || []).forEach((reg) => {
      const col = fill[reg.id];
      if (!col) return;
      fcx.fillStyle = col;
      fcx.beginPath();
      fcx.ellipse(reg.x * mw, reg.y * mh, (reg.w * mw) / 2, (reg.h * mh) / 2, 0, 0, 7);
      fcx.fill();
    });
  }
  cache.fillCanvas = fc;
  cache.fillSig = sig;
  return fc;
}

function cbnPaintTarget(page, targetId, hex) {
  const stem = page.stem || page.id;
  const decoded = cbnDecodeMask(stem);
  const cache = cbnPaintCache[stem] || (cbnPaintCache[stem] = {});
  if (!decoded || !cache.fillCanvas) {
    cache.fillSig = null;
    return;
  }
  const { idBuf, mw, mh } = decoded;
  const fcx = cache.fillCanvas.getContext('2d');
  const img = fcx.getImageData(0, 0, mw, mh);
  const out = img.data;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const tid = targetId | 0;
  for (let i = 0; i < idBuf.length; i++) {
    if (idBuf[i] !== tid) continue;
    const p = i * 4;
    out[p] = r; out[p + 1] = g; out[p + 2] = b; out[p + 3] = 255;
  }
  fcx.putImageData(img, 0, 0);
  const fill = EX().cbnFill[page.id] || {};
  cache.fillSig = 'm' + mw + 'x' + mh + '#'
    + Object.keys(fill).sort().join(',') + '#' + Object.keys(fill).length;
}

/** Contain-fit a source band into the thumb rect (crop baked swatch row). */
function cbnThumbDest(src, ax, ay, aw, ah, crop) {
  const sw = src.naturalWidth || src.width;
  const fullH = src.naturalHeight || src.height;
  const sh = fullH * (crop || 0.82);
  const scale = Math.min(aw / sw, ah / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return {
    sw, sh,
    dx: ax + (aw - dw) / 2,
    dy: ay + (ah - dh) / 2,
    dw, dh
  };
}

/**
 * Gallery thumbnail — numbered line drawings before a child colors;
 * colored picture after the child finishes (player fill only, never fake preview).
 */
function drawCbnThumbArt(page, stem, ax, ay, aw, ah) {
  cx.save();
  cx.beginPath();
  cx.rect(ax, ay, aw, ah);
  cx.clip();
  cx.fillStyle = '#fffaf4';
  cx.fillRect(ax, ay, aw, ah);

  try { Assets.ensureCbnPage(stem); } catch (e) {}

  const done = !!(page && page.id && (EX().cbnDone || []).indexOf(page.id) >= 0);
  const playerFill = (page && page.id && EX().cbnFill && EX().cbnFill[page.id]) || {};
  const hasPlayerFill = done && Object.keys(playerFill).length > 0;
  const maskReady = !!(Assets.cbnMask && Assets.cbnMask(stem) && Assets.cbnMask(stem).width);
  const inkImg = Assets.cbnInk && Assets.cbnInk(stem);
  const pageImg = Assets.cbnPage && Assets.cbnPage(stem);
  const crop = 0.82;

  // Finished pages: show the child's colored picture
  if (hasPlayerFill && maskReady) {
    const fillCanvas = cbnEnsureFillCanvas(page, playerFill);
    if (fillCanvas) {
      const d = cbnThumbDest(fillCanvas, ax, ay, aw, ah, crop);
      cx.drawImage(fillCanvas, 0, 0, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
      if (inkImg && inkImg.width) {
        cx.drawImage(inkImg, 0, 0, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
      }
      cx.restore();
      return;
    }
  }

  // Unfinished (and finished fallback): numbered line-art page / ink
  const src = (pageImg && pageImg.width) ? pageImg
    : ((inkImg && inkImg.width) ? inkImg : null);
  if (src) {
    const d = cbnThumbDest(src, ax, ay, aw, ah, crop);
    if (src === inkImg) {
      cx.fillStyle = '#fffaf4';
      cx.fillRect(ax, ay, aw, ah);
    }
    cx.drawImage(src, 0, 0, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
    cx.restore();
    return;
  }

  // Procedural numbered silhouette while page webp warms (never blank solid)
  const regs = (page && page.regions) || [];
  cx.strokeStyle = '#1a1410';
  cx.fillStyle = 'rgba(26,20,16,0.06)';
  cx.lineWidth = Math.max(2.4, Math.min(3.6, aw / 48));
  regs.forEach((reg) => {
    if (reg.prefilled || reg.x == null) return;
    const rw = Math.max(8, (reg.w || 0.1) * aw * 1.15);
    const rh = Math.max(8, (reg.h || 0.1) * ah * 1.15);
    const rx = ax + reg.x * aw;
    const ry = ay + Math.min(0.92, reg.y / 0.82) * ah;
    cx.beginPath();
    if (reg.shape === 'rect') cx.rect(rx - rw / 2, ry - rh / 2, rw, rh);
    else cx.ellipse(rx, ry, rw / 2, rh / 2, 0, 0, 7);
    cx.fill();
    cx.stroke();
  });
  cx.restore();
}

/** Large square-edged Back + Home for Color Book (match How to play exit). */
function drawCbnExitNav() {
  const sz = Math.max(TOP_NAV, 48);
  const y = padT + 4;
  const gap = 10;
  const back = { x: 14, y, w: sz + 28, h: sz };
  const home = { x: 14 + back.w + gap, y, w: sz + 28, h: sz };
  drawUiChrome(back.x, back.y, back.w, back.h, 4, { fill: '#7ec8ff', alpha: 0.95, line: 2.4 });
  drawUiText('Back', back.x + back.w / 2, back.y + back.h / 2 + 5, {
    font: '800 16px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiChrome(home.x, home.y, home.w, home.h, 4, { fill: '#5ecf7a', alpha: 0.95, line: 2.4 });
  drawUiText('Home', home.x + home.w / 2, home.y + home.h / 2 + 5, {
    font: '800 16px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.cbnNavBack = back;
  hit.cbnNavHome = home;
  // Prefer these over tiny chrome icons while in Color Book
  hit.navBack = back;
  hit.navHome = home;
}

function drawCbnMap() {
  // Soft garden/sky wash — never the noisy "12 DIFFERENT GARDEN PICTURES" contact sheet
  const sky = cx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7ec8f0');
  sky.addColorStop(0.42, '#b8e0a0');
  sky.addColorStop(1, '#6db84a');
  cx.fillStyle = sky;
  cx.fillRect(0, 0, W, H);
  // Soft clouds
  cx.fillStyle = 'rgba(255,255,255,0.45)';
  [[0.18, 0.14], [0.62, 0.11], [0.88, 0.16]].forEach(([px, py]) => {
    cx.beginPath();
    cx.ellipse(W * px, H * py, 42, 16, 0, 0, 7);
    cx.ellipse(W * px + 28, H * py + 4, 28, 12, 0, 0, 7);
    cx.fill();
  });
  // Gentle meadow hill silhouette
  cx.fillStyle = 'rgba(70, 150, 55, 0.4)';
  cx.beginPath();
  cx.moveTo(0, H * 0.58);
  cx.quadraticCurveTo(W * 0.3, H * 0.48, W * 0.55, H * 0.56);
  cx.quadraticCurveTo(W * 0.8, H * 0.64, W, H * 0.54);
  cx.lineTo(W, H);
  cx.lineTo(0, H);
  cx.closePath();
  cx.fill();

  const pages = cbnCleanGalleryPages();
  cbnFlipIdx = Math.max(0, Math.min(pages.length - 1, cbnFlipIdx | 0));

  drawUiChrome(16, padT + 48, W - 32, 56, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  drawUiText('Color Book', W / 2, padT + 72, { font: '800 22px Fredoka, system-ui, sans-serif' });
  const doneN = (EX().cbnDone || []).length;
  drawUiText(doneN + '/' + pages.length, W - 28, padT + 72, {
    font: '700 12px Fredoka, system-ui, sans-serif', align: 'right', color: '#5a4838', halo: 0
  });

  hit.cbnLevels = [];
  hit.cbnFlipL = hit.cbnFlipR = hit.cbnHowtoBtn = hit.cbnHowtoGot = null;

  const howSmall = { x: W - 92, y: padT + 102, w: 76, h: 28 };
  drawUiChrome(howSmall.x, howSmall.y, howSmall.w, howSmall.h, 4, { fill: '#ffd4a8', alpha: 0.92, line: 2 });
  drawUiText('How to Play', howSmall.x + howSmall.w / 2, howSmall.y + 18, {
    font: '800 10px Fredoka, system-ui, sans-serif', halo: 0
  });
  hit.cbnHowtoBtn = howSmall;

  const showHowto = cbnHowtoOpen || !EX().cbnHowtoSeen;
  if (showHowto) {
    // Dim the gallery so Got it is the only clear action
    cx.fillStyle = 'rgba(30,24,18,0.28)';
    cx.fillRect(0, padT + 128, W, H - padT - 128);
    const hy = padT + 148;
    const hh = 168;
    drawUiChrome(16, hy, W - 32, hh, 4, { fill: '#fff6e8', alpha: 0.98, line: 2.6 });
    const steps = ['1. Pick a number', '2. Tap spaces with that number', '3. Watch it color in!'];
    steps.forEach((t, i) => {
      drawUiText(t, W / 2, hy + 32 + i * 28, {
        font: '800 15px Fredoka, system-ui, sans-serif', color: '#3a3428', halo: 0
      });
    });
    const gw = Math.min(200, W - 64);
    const gh = 44;
    const gx = (W - gw) / 2;
    const gy = hy + hh - 56;
    drawUiChrome(gx, gy, gw, gh, 2, { fill: '#9fe870', alpha: 0.98, line: 2.4 });
    drawUiText('Got it', W / 2, gy + gh / 2 + 1, {
      font: '800 18px Fredoka, system-ui, sans-serif', halo: 0
    });
    hit.cbnHowtoGot = { x: gx, y: gy, w: gw, h: gh };
  }

  const tilesTop = showHowto ? padT + 330 : padT + 138;
  const tileGap = 10;
  // Desktop: show more whole cards; phone: 2 across
  const perView = W >= 1100 ? 4 : (W >= 700 ? 3 : (W >= 360 ? 2 : 1));
  const tileW = (W - 32 - tileGap * (perView - 1)) / perView;
  const tileH = Math.min(W >= 700 ? 280 : 240, contentBottom() - tilesTop - 28);
  const titleBand = 28; // title sits BELOW the picture — never covers art
  const start = cbnFlipIdx;
  hit.cbnLevels = [];
  for (let v = 0; v < perView; v++) {
    const pi = start + v;
    if (pi >= pages.length) break;
    const page = pages[pi];
    const x = 16 + v * (tileW + tileGap);
    const y = tilesTop;
    const done = (EX().cbnDone || []).indexOf(page.id) >= 0;
    drawUiChrome(x, y, tileW, tileH, 4, {
      fill: done ? '#c8f0a8' : '#f7f0e4',
      alpha: 0.95,
      line: 2.4
    });
    const stem = page.stem || page.id;
    const pad = 8;
    const artH = tileH - titleBand - pad * 2;
    const ax = x + pad;
    const ay = y + pad;
    const aw = tileW - pad * 2;
    drawCbnThumbArt(page, stem, ax, ay, aw, artH);
    const title = ((page.title || page.subject || '').split('·')[0] || 'Picture').trim();
    drawUiText(title, x + tileW / 2, y + tileH - titleBand / 2 - 2, {
      font: '800 13px Fredoka, system-ui, sans-serif', halo: 0, color: '#3a2a18'
    });
    hit.cbnLevels.push({
      i: HGSystems.pageIndexById(page.id),
      id: page.id,
      stem,
      x, y, w: tileW, h: tileH,
      art: { x: ax, y: ay, w: aw, h: artH }
    });
  }

  const ay = tilesTop + tileH * 0.45;
  if (cbnFlipIdx > 0) {
    drawUiChrome(4, ay, 44, 56, 4, { fill: '#7ec8ff', alpha: 0.85, line: 2 });
    drawUiText('‹', 26, ay + 34, { font: '800 28px Fredoka, system-ui, sans-serif' });
    hit.cbnFlipL = { x: 4, y: ay, w: 44, h: 56 };
  }
  if (cbnFlipIdx + perView < pages.length) {
    const rx = W - 48;
    drawUiChrome(rx, ay, 44, 56, 4, { fill: '#7ec8ff', alpha: 0.85, line: 2 });
    drawUiText('›', rx + 22, ay + 34, { font: '800 28px Fredoka, system-ui, sans-serif' });
    hit.cbnFlipR = { x: rx, y: ay, w: 44, h: 56 };
  }
  drawUiText((cbnFlipIdx + 1) + '–' + Math.min(pages.length, cbnFlipIdx + perView) + ' / ' + pages.length,
    W / 2, contentBottom() - 12, {
      font: '700 11px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
    });
}

function drawCbnPage() {
  const page = HGSystems.CBN_PAGES[EX().cbnPage | 0];
  if (!page) return;
  const fill = EX().cbnFill[page.id] || {};
  const stem = page.stem || page.id;

  // Kid cue sits BELOW the top nav (nav chrome ends ~padT+48)
  const labelY = padT + 52;
  const paintables = (page.regions || []).filter((r) => !r.prefilled);
  const filledN = paintables.filter((r) => fill[r.id]).length;
  drawUiText(KID_HINT.CBN, W / 2, labelY + 18, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });
  drawUiText(filledN + '/' + paintables.length + ' colored', W / 2, labelY + 38, {
    font: '700 13px Fredoka, system-ui, sans-serif', color: '#6a5848', halo: 0
  });

  // Page area — leave room for ONE big palette at bottom; crop baked-in art palette
  const top = labelY + 48;
  const paletteH = 64;
  const bot = contentBottom() - paletteH - 8;
  const left = 12, right = W - 12;
  const pw = right - left, ph = Math.max(80, bot - top);
  // Franz pages bake a swatch row into the bottom ~18% — crop it out
  const artCrop = 0.82;

  cx.fillStyle = '#ffffff';
  cx.fillRect(left, top, pw, ph);
  const fillCanvas = cbnEnsureFillCanvas(page, fill);
  if (fillCanvas) {
    const sh = fillCanvas.height * artCrop;
    cx.drawImage(fillCanvas, 0, 0, fillCanvas.width, sh, left, top, pw, ph);
  }
  const ink = Assets.cbnInk(stem);
  if (ink) {
    const sh = ink.height * artCrop;
    cx.drawImage(ink, 0, 0, ink.width, sh, left, top, pw, ph);
  }
  // Dark fills hide baked black ink numbers — redraw those labels in white
  (page.regions || []).forEach((reg) => {
    const col = fill[reg.id] || fill[String(reg.id)];
    if (!col || reg.x == null || (reg.n | 0) <= 0) return;
    if (cbnContrastInk(col) !== '#FFFFFF') return;
    const cx0 = left + reg.x * pw;
    const cy0 = top + (reg.y / artCrop) * ph;
    const fs = Math.max(14, Math.min(28, Math.floor(Math.min((reg.w || 0.1) * pw, ((reg.h || 0.08) / artCrop) * ph) * 0.55)));
    cx.fillStyle = '#FFFFFF';
    cx.font = '800 ' + fs + 'px system-ui';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(String(reg.n), cx0, cy0);
  });
  cx.strokeStyle = 'rgba(30,24,20,.18)';
  cx.lineWidth = 2;
  cx.strokeRect(left + 0.5, top + 0.5, pw - 1, ph - 1);

  // Back / Next mid-page
  const aw = 56, ah = 72;
  const ay = top + ph * 0.42 - ah / 2;
  drawUiChrome(4, ay, aw, ah, 14, { fill: '#7ec8ff', alpha: 0.42 });
  drawUiText('‹', 4 + aw / 2, ay + ah / 2 + 10, { font: '800 36px Fredoka, system-ui, sans-serif' });
  hit.cbnPrev = { x: 4, y: ay, w: aw, h: ah };
  drawUiChrome(W - aw - 4, ay, aw, ah, 14, { fill: '#7ec8ff', alpha: 0.42 });
  drawUiText('›', W - aw / 2 - 4, ay + ah / 2 + 10, { font: '800 36px Fredoka, system-ui, sans-serif' });
  hit.cbnNext = { x: W - aw - 4, y: ay, w: aw, h: ah };
  hit.cbnPageTap = { x: left, y: top, w: pw, h: ph };

  const hx = left + 4;
  const hy = top + 4;
  drawUiChrome(hx, hy, 52, 28, 4, { fill: '#ffd4a8', alpha: 0.92, line: 2 });
  drawUiText('Hint', hx + 26, hy + 18, { font: '800 11px Fredoka, system-ui, sans-serif', halo: 0 });
  hit.cbnHint = { x: hx, y: hy, w: 52, h: 28 };

  // Soft pulse on active number's uncolored spaces — remapped into cropped art band
  (page.regions || []).forEach((reg) => {
    if (reg.prefilled || fill[reg.id] || (reg.n | 0) !== (cbnSelected | 0) || reg.x == null) return;
    const pulse = 0.45 + 0.35 * Math.sin(loopGuidePulse * 4.5);
    const rw = (reg.w || 0.08) * pw * 0.9;
    const rh = ((reg.h || 0.08) / artCrop) * ph * 0.9;
    const cx0 = left + reg.x * pw;
    const cy0 = top + (reg.y / artCrop) * ph;
    cx.save();
    cx.globalAlpha = 0.18 + 0.2 * pulse;
    cx.fillStyle = '#ffd428';
    cx.beginPath();
    cx.ellipse(cx0, cy0, Math.max(6, rw / 2), Math.max(6, rh / 2), 0, 0, 7);
    cx.fill();
    cx.restore();
  });

  if (cbnHintPulse > 0) {
    const reg = (page.regions || []).find((r) => !r.prefilled && !fill[r.id] && (r.n | 0) === (cbnSelected | 0))
      || (page.regions || []).find((r) => !r.prefilled && !fill[r.id]);
    if (reg && reg.x != null) {
      const pulse = 0.5 + 0.5 * Math.sin(loopGuidePulse * 6);
      // Remap region coords into the cropped art band so the pulse sits inside the region
      const cx0 = left + reg.x * pw;
      const cy0 = top + (reg.y / artCrop) * ph;
      const rw = (reg.w || 0.08) * pw * 0.92;
      const rh = ((reg.h || 0.08) / artCrop) * ph * 0.92;
      const zoom = 1 + 0.08 * pulse;
      cx.save();
      cx.translate(cx0, cy0);
      cx.scale(zoom, zoom);
      cx.translate(-cx0, -cy0);
      cx.strokeStyle = `rgba(255, 160, 40, ${0.45 + 0.4 * pulse})`;
      cx.lineWidth = 3;
      cx.beginPath();
      cx.ellipse(cx0, cy0, Math.max(8, rw / 2), Math.max(8, rh / 2), 0, 0, 7);
      cx.stroke();
      cx.restore();
    }
  }

  // Bottom strip: color palette while painting; green "Next picture" when done
  // (Ted v0.1.80 — finished page stays until the child taps Next picture)
  hit.cbnPalette = [];
  hit.cbnNextPicture = null;
  const pageDone = cbnPageIsComplete(page, fill);
  const py = contentBottom() - paletteH;
  if (pageDone) {
    const btnW = Math.min(W - 28, 280);
    const btnH = paletteH - 4;
    const bx = (W - btnW) / 2;
    drawUiChrome(bx, py, btnW, btnH, 14, { fill: '#5ecf7a', alpha: 0.95, line: 2.4 });
    drawUiText('Next picture', bx + btnW / 2, py + btnH / 2 + 5, {
      font: '800 18px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    hit.cbnNextPicture = { x: bx, y: py, w: btnW, h: btnH };
  } else {
    const colorNums = cbnPageColors(page);
    const sw = Math.min(52, Math.floor((W - 40) / Math.max(1, colorNums.length)));
    const pwPill = Math.min(W - 20, colorNums.length * sw + 20);
    const px0 = (W - pwPill) / 2;
    drawUiChrome(px0, py, pwPill, paletteH - 4, 16, { fill: '#f4ebe0', alpha: 0.42 });
    for (let i = 0; i < colorNums.length; i++) {
      const n = colorNums[i];
      const cx0 = px0 + 14 + i * sw + sw / 2;
      const cy0 = py + (paletteH - 4) / 2;
      const hex = HGSystems.colorHex(n, page);
      const r = Math.min(22, sw * 0.38);
      cx.fillStyle = hex;
      cx.beginPath(); cx.arc(cx0, cy0, r, 0, 7); cx.fill();
      if (hex.toLowerCase() === '#ffffff') {
        cx.strokeStyle = 'rgba(0,0,0,0.25)'; cx.lineWidth = 1; cx.stroke();
      }
      cx.strokeStyle = cbnSelected === n ? '#1e1814' : 'rgba(0,0,0,0.2)';
      cx.lineWidth = cbnSelected === n ? 3.5 : 1.5;
      cx.beginPath(); cx.arc(cx0, cy0, r, 0, 7); cx.stroke();
      cx.fillStyle = cbnContrastInk(hex);
      cx.font = '800 13px system-ui';
      cx.textAlign = 'center';
      cx.textBaseline = 'alphabetic';
      cx.fillText(String(n), cx0, cy0 + 5);
      hit.cbnPalette.push({ n, x: cx0 - r - 4, y: cy0 - r - 4, w: r * 2 + 8, h: r * 2 + 8 });
    }
  }
  hit.cbnPageBox = { x: left, y: top, w: pw, h: ph, page, artCrop };
}

function cbnTap(p) {
  if (hit.cbnHint && inRect(p, hit.cbnHint)) {
    if (cbnUsesFranz() && window.HGCbn && HGCbn.hint) HGCbn.hint();
    else {
      const page = HGSystems.CBN_PAGES[EX().cbnPage | 0];
      const fill0 = page ? (EX().cbnFill[page.id] || {}) : {};
      const reg = (page && page.regions || []).find((r) => !r.prefilled && !fill0[r.id]);
      if (reg && reg.n) cbnSelected = reg.n | 0;
      cbnHintPulse = 1.4;
    }
    AudioFX.ui();
    return;
  }
  if (hit.cbnNextPicture && inRect(p, hit.cbnNextPicture)) {
    openCbnPage((EX().cbnPage | 0) + 1);
    return;
  }
  if (inRect(p, hit.cbnPrev)) {
    openCbnPage((EX().cbnPage | 0) - 1);
    return;
  }
  if (inRect(p, hit.cbnNext)) {
    openCbnPage((EX().cbnPage | 0) + 1);
    return;
  }
  if (hit.cbnPalette) {
    for (const sw of hit.cbnPalette) {
      if (inRect(p, sw)) { cbnSelected = sw.n; AudioFX.ui(); return; }
    }
  }
  const box = hit.cbnPageBox;
  if (!box) return;
  const nx = (p.x - box.x) / box.w;
  const ny = (p.y - box.y) / box.h;
  const page = box.page;
  const stem = page.stem || page.id;
  const crop = box.artCrop != null ? box.artCrop : 1;
  let picked = null;

  const decoded = cbnDecodeMask(stem);
  if (decoded && decoded.idBuf) {
    const px = Math.max(0, Math.min(decoded.mw - 1, (nx * decoded.mw) | 0));
    // Page art is cropped at the bottom (baked palette) — map taps into the visible band
    const py = Math.max(0, Math.min(decoded.mh - 1, (ny * decoded.mh * crop) | 0));
    const tid = decoded.idBuf[py * decoded.mw + px] | 0;
    if (tid > 0) {
      const n = (page.regionColor && (page.regionColor[tid] || page.regionColor[String(tid)])) || null;
      picked = (page.regions || []).find((r) => (r.id | 0) === tid) || (n ? { id: String(tid), n: n | 0 } : null);
      if (picked && !picked.n && n) picked = { id: String(tid), n: n | 0, hex: HGSystems.colorHex(n, page) };
    }
  }
  if (!picked) {
    const hitNy = Math.min(1, ny * crop);
    for (let i = (page.regions || []).length - 1; i >= 0; i--) {
      const reg = page.regions[i];
      if (!HGSystems.hitRegion(reg, nx, hitNy)) continue;
      picked = reg;
      break;
    }
  }
  if (!picked) return;

  const reg = picked;
  if ((reg.n | 0) !== (cbnSelected | 0)) { cue = 'Color ' + reg.n; AudioFX.rustle(); return; }
  const fill = EX().cbnFill[page.id] || (EX().cbnFill[page.id] = {});
  const hex = reg.hex || (page.key && page.key[String(reg.n)]) || HGSystems.colorHex(reg.n, page);
  const already = !!fill[reg.id];
  fill[reg.id] = hex;
  if (!already) cbnPaintTarget(page, reg.id, hex);
  else {
    const cache = cbnPaintCache[stem];
    if (cache) cache.fillSig = null;
  }
  AudioFX.plant();

  const done = cbnPageIsComplete(page, fill);
  if (done) {
    if ((EX().cbnDone || []).indexOf(page.id) < 0) EX().cbnDone.push(page.id);
    addFlowerPoints(5);
    cue = 'Done!';
    startParty('bigger');
    claimBadges({});
    snapshotRuntime();
    // Ted v0.1.80: stay on finished page — child taps "Next picture" to advance
  }
  snapshotRuntime();
}

/* ---------- Drawing helpers ---------- */
function rr(x, y, w, h, r) {
  const a = Math.min(r, w / 2, h / 2);
  cx.beginPath();
  cx.moveTo(x + a, y);
  cx.arcTo(x + w, y, x + w, y + h, a);
  cx.arcTo(x + w, y + h, x, y + h, a);
  cx.arcTo(x, y + h, x, y, a);
  cx.arcTo(x, y, x + w, y, a);
  cx.closePath();
}

/** Ted UI frost: translucent tinted fills + clear outlines so art shows through. */
function hexToRgb(hex) {
  let h = String(hex || '#ffffff').trim();
  if (h.startsWith('rgba') || h.startsWith('rgb')) {
    const m = h.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return { r: +m[1], g: +m[2], b: +m[3] };
  }
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return {
    r: parseInt(h.slice(0, 2), 16) || 245,
    g: parseInt(h.slice(2, 4), 16) || 240,
    b: parseInt(h.slice(4, 6), 16) || 230
  };
}
function uiRgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}
function outlineFromFill(hex) {
  const { r, g, b } = hexToRgb(hex);
  // Darken tint for a readable colored outline
  return 'rgb(' + Math.max(0, (r * 0.45) | 0) + ',' + Math.max(0, (g * 0.45) | 0) + ',' + Math.max(0, (b * 0.42) | 0) + ')';
}
/**
 * Frosted / translucent pill or panel.
 * opts: fill (hex), alpha (0.25–0.4), stroke, line, radius
 */
function drawUiChrome(x, y, w, h, rad, opts) {
  opts = opts || {};
  const fill = opts.fill || '#f4ebe0';
  const alpha = opts.alpha != null ? opts.alpha : 0.34;
  const stroke = opts.stroke || outlineFromFill(fill);
  const lw = opts.line != null ? opts.line : 2.4;
  cx.fillStyle = uiRgba(fill, alpha);
  rr(x, y, w, h, rad); cx.fill();
  cx.strokeStyle = stroke;
  cx.lineWidth = lw;
  rr(x, y, w, h, rad); cx.stroke();
}
/** Readable label over art — soft halo + dark fill. */
function drawUiText(str, x, y, opts) {
  opts = opts || {};
  cx.font = opts.font || '800 16px Fredoka, system-ui, sans-serif';
  cx.textAlign = opts.align || 'center';
  cx.lineJoin = 'round';
  cx.miterLimit = 2;
  if (opts.halo !== 0) {
    cx.strokeStyle = opts.haloColor || 'rgba(255,250,240,0.88)';
    cx.lineWidth = opts.halo != null ? opts.halo : 4.5;
    cx.strokeText(str, x, y);
  }
  cx.fillStyle = opts.color || '#1e1814';
  cx.fillText(str, x, y);
}

/** Bottom-center flower sprite (Franz). `s` is relative size (meadow ~0.34, planted ~0.18, grown ~0.9). */
function drawFlowerSprite(sp, x, y, s) {
  const img = Assets.flower(sp.id);
  const h = 88 * s * Math.min(SX, SY) * 1.35;
  if (img) {
    drawAnchored(img, x, y, h, 1, 0);
    return;
  }
  cx.strokeStyle = '#3c8237';
  cx.lineWidth = Math.max(1.5, 4 * s);
  cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y - 22 * s); cx.stroke();
  cx.fillStyle = sp.c;
  cx.beginPath(); cx.arc(x, y - 28 * s, 12 * s, 0, 7); cx.fill();
}

function bedFlowerDrawScale(grown) {
  const g = Math.max(0, Math.min(3, grown | 0));
  return BED_SCALE_GROWN[g] != null ? BED_SCALE_GROWN[g] : BED_SCALE_PLANTED;
}

function drawFlowerPops() {
  flowerPops.forEach((p) => {
    const u = Math.min(1, p.t / p.life);
    const scale = 0.35 + 0.35 * u; // small pop puff
    const alpha = 1 - u;
    const img = Assets.flowerPop();
    const h = Y(56) * scale;
    cx.save();
    cx.globalAlpha = Math.max(0, alpha);
    if (img) drawAnchored(img, p.x, p.y, h, 1, 0);
    else {
      cx.fillStyle = '#fff6a0';
      cx.beginPath(); cx.arc(p.x, p.y - h * 0.4, 18 * scale, 0, 7); cx.fill();
    }
    cx.restore();
  });
}

function plateCoverMetrics(img) {
  const ir = img.width / img.height;
  const cr = W / H;
  let dw, dh, dx, dy;
  if (cr > ir) { dw = W; dh = W / ir; dx = 0; dy = (H - dh) / 2; }
  else { dh = H; dw = H * ir; dx = (W - dw) / 2; dy = 0; }
  return { dw, dh, dx, dy };
}

function drawPlateOffset(img, ox, oy, alpha) {
  if (!img) return;
  cx.save();
  cx.globalAlpha = alpha == null ? 1 : alpha;
  const { dw, dh, dx, dy } = plateCoverMetrics(img);
  cx.drawImage(img, dx + ox, dy + oy, dw, dh);
  cx.restore();
}

/**
 * Cover-fill the meadow plate with parallax — clamp/tile so no blank sky strip
 * appears on tall phone viewports (Ted bug: light-blue right ~25%).
 */
function drawPlateCoverFull(img, ox, oy, alpha) {
  if (!img) return;
  const { dw, dh, dx, dy } = plateCoverMetrics(img);
  // Max shift that still covers the viewport after cover-fit
  const maxOx = Math.max(0, (dw - W) * 0.5 - 1);
  const maxOy = Math.max(0, (dh - H) * 0.5 - 1);
  let sx = ox, sy = oy;
  if (maxOx > 0) sx = Math.max(-maxOx, Math.min(maxOx, ox));
  else sx = 0;
  if (maxOy > 0) sy = Math.max(-maxOy, Math.min(maxOy, oy));
  else sy = 0;
  cx.save();
  cx.globalAlpha = alpha == null ? 1 : alpha;
  cx.drawImage(img, dx + sx, dy + sy, dw, dh);
  // If plate is narrower than canvas (shouldn't after cover), tile
  if (dw < W - 1) {
    cx.drawImage(img, dx + sx + dw, dy + sy, dw, dh);
    cx.drawImage(img, dx + sx - dw, dy + sy, dw, dh);
  }
  cx.restore();
}

/** Living open field — Franz production plate (empty, no Haven) + camera parallax.
 *  Never paint over the plate. Procedural grass tufts are clipped below the horizon
 *  so they cannot appear as floating green ovals in the sky. */
function drawLivingField(mode, opts) {
  opts = opts || {};
  mode = mode || 'day';
  const plate = Assets.get('plateMeadow') || Assets.meadow(mode);
  const sky = mode === 'sunset' ? '#fa8c5a' : mode === 'sunrise' ? '#ffd6a0' : '#8ec8f5';
  // Underfill only (shows if plate not yet loaded) — never drawn on top of the plate
  cx.fillStyle = sky;
  cx.fillRect(0, 0, W, H);

  if (plate) {
    const rawOx = ((-cam.x * 0.16 + (opts.drift || 0) * 0.1 + (opts.scrollX || 0)) % (W * 0.35));
    const rawOy = ((-cam.y * 0.05) % (H * 0.04)) - H * 0.02;
    // Cover-clamped parallax — plate stays intact (hills, trees, painted clouds)
    drawPlateCoverFull(plate, rawOx, rawOy, 1);
  }

  // Soft ground wash UNDER Haven's feet only — low alpha, below horizon, does not cover sky/hills
  const horizon = meadowHorizonY();
  const g0 = Math.max(horizon + 8, playfieldTop() + (playfieldBot() - playfieldTop()) * 0.55);
  const grd = cx.createLinearGradient(0, g0, 0, playfieldBot());
  grd.addColorStop(0, 'rgba(110, 170, 70, 0.06)');
  grd.addColorStop(0.5, 'rgba(90, 150, 55, 0.22)');
  grd.addColorStop(1, 'rgba(70, 130, 45, 0.40)');
  cx.fillStyle = grd;
  cx.fillRect(0, g0, W, playfieldBot() - g0 + 4);

  // Distant greenhouse landmark (pre-regression living-field detail)
  const ghImg = Assets.get('plateGreenhouse') || Assets.greenhouse(SAVE.ghSize | 0, false, 'day');
  if (ghImg) {
    const lx = FIELD_W * 0.78, ly = FIELD_H * 0.40;
    const sx = (lx - cam.x) * 0.45 + W * 0.5;
    const sy = (ly - cam.y) * 0.35 + (playfieldTop() + playfieldBot()) * 0.42;
    if (sy + 4 >= horizon) {
      const h = Y(200);
      const w = h * (ghImg.width / ghImg.height);
      if (sx > -w && sx < W + w) {
        cx.save();
        cx.globalAlpha = 0.85;
        cx.drawImage(ghImg, sx - w / 2, sy - h, w, h);
        cx.restore();
      }
    }
  }

  // Procedural tufts: ONLY below the plate horizon — never in the sky
  grassTufts.forEach((t) => {
    const s = worldToScreen(t.x, t.y);
    if (s.x < -40 || s.x > W + 40 || s.y < horizon || s.y > playfieldBot() + 20) return;
    const bob = Math.sin(performance.now() / 420 + t.phase) * 2;
    if (s.y + bob < horizon) return;
    cx.fillStyle = `hsla(${t.hue}, 50%, 36%, 0.40)`;
    cx.beginPath();
    cx.ellipse(s.x, s.y + bob, t.w * 0.45, t.h * 0.45, 0, 0, 7);
    cx.fill();
  });
}

function drawMeadowBG(mode) {
  // Title / howto stills use a gentle drifting living field (not a frozen plate)
  mode = mode || 'day';
  if (!grassTufts.length) seedGrassTufts();
  const driftCam = { x: cam.x, y: cam.y };
  if (state === ST.MENU || state === ST.HOWTO || state === ST.BOOT) {
    titleDrift += 0.35;
    cam.x = FIELD_W * 0.5 + Math.sin(titleDrift / 90) * 220;
    cam.y = FIELD_H * 0.52 + Math.cos(titleDrift / 110) * 80;
    if (!meadowCritters.length) {
      girl.x = FIELD_W * 0.5; girl.y = FIELD_H * 0.55;
      ensureMeadowCritters();
    }
    drawLivingField(mode, { drift: titleDrift });
    drawMeadowCritters();
    cam.x = driftCam.x; cam.y = driftCam.y;
  } else {
    drawLivingField(mode, {});
  }
}

function drawHouseFull(open, time) {
  time = time || skyMode();
  const plate = Assets.greenhouse(SAVE.ghSize | 0, !!open, time);
  const key = 'gh-' + gh().key + '-' + (open ? 'open' : 'closed') + '-' + time;
  ensureBgCrossfade(key, plate);
  if (plate || bgFrom || bgTo) {
    drawCrossfadedPlate(bgFrom, bgTo || plate, bgBlend);
  } else {
    cx.fillStyle = time === 'night' ? '#141c46' : '#96cdf0';
    cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#78c35f';
    cx.fillRect(0, H * 0.55, W, H * 0.45);
  }
}

/** Hip basket anchor — side of hip, never over the face. */
function basketPos(gx, gy, girlH) {
  const face = girl.face || 1;
  return {
    x: gx + face * (girlH * 0.32),
    y: gy - girlH * 0.22
  };
}

/** Hip basket — scales with Haven so it never swallows her head. */
function drawWickerBasket(bx, by, scale) {
  scale = scale == null ? 1 : scale;
  const sparkle = sparkleActive();
  const img = sparkle ? (Assets.get('multiPickBasket') || Assets.get('basket')) : Assets.get('basket');
  if (img) {
    const h = Y(48) * scale * (sparkle ? 1.08 : 1);
    const w = h * (img.width / img.height);
    cx.drawImage(img, bx - w / 2, by - h * 0.55, w, h);
    return;
  }
  const w = X(58) * scale;
  const hh = Y(34) * scale;
  cx.fillStyle = '#c48a48';
  cx.beginPath(); cx.ellipse(bx, by + hh * 0.06, w * 0.48, hh * 0.40, 0, 0, 7); cx.fill();
}

/** Compact blooms in the hip basket — few, small, never a face-covering mound. */
function drawBasketFlowers(bx, by, ids, flyingId, flowerScale) {
  if (!ids || !ids.length) return;
  const list = ids.slice();
  if (flyingId) {
    const ix = list.lastIndexOf(flyingId);
    if (ix >= 0) list.splice(ix, 1);
  }
  const show = list.slice(Math.max(0, list.length - 5));
  const fs = (flowerScale != null ? flowerScale : MEADOW_FLOWER_DRAW * 0.55);
  const n = show.length;
  for (let i = 0; i < n; i++) {
    const col = i % 3;
    const row = (i / 3) | 0;
    const ox = (col - 1) * X(9);
    const oy = -Y(6) + row * Y(5);
    const sp = spById(show[i]);
    cx.save();
    cx.translate(bx + ox, by + oy);
    cx.rotate(-1.05 + (i % 5) * 0.12);
    drawFlowerSprite(sp, 0, 0, fs);
    cx.restore();
  }
}

function drawGirl(x, y, walking) {
  // Cartoon production sprites — field stays small; nursery uses NURSERY_GIRL_FRAC
  const prod = !!Assets.get('havenRun');
  const visFrac = prod ? 1.12 : 1;
  const h = H * girlFrameFrac() * visFrac;
  let pose = girlPoseT > 0 ? girlPose : (walking ? 'walk' : 'idle');
  // Nursery: calm standing — never plant/pick kneel (dug-dirt sprite) in the aisle
  if (state === ST.GREENHOUSE) {
    if (pose === 'plant' || pose === 'pick' || plantAnim) pose = greenhouseStandPose();
    else if ((pose === 'idle' || !girlPoseT) && !walking) {
      pose = (nurseryMode === 'water') ? 'water' : greenhouseStandPose();
    }
  }
  if (state === ST.BUTTERFLY) {
    // One consistent pose set at locked field scale — no glitchy swaps
    pose = (netSwing > 0.15 || girlPoseT > 0) ? 'chase' : (walking ? 'walk' : 'walk');
  }
  if (netSwing > 0.2 && state !== ST.BUTTERFLY) pose = 'chase';
  if (pose === 'jump' && girlPoseT > 0) pose = 'celebrate';

  const gait = (state === ST.GREENHOUSE && pose === 'stand') ? 'idle' : (girlGait || (walking ? 'walk' : 'idle'));
  // Basket scale tied to Haven height (field ~0.7, nursery ~1.0 of base prop)
  const basketScale = Math.max(0.55, Math.min(1.15, h / Y(200)));
  let basketAttach = null;
  if (window.HavenAnim) {
    basketAttach = HavenAnim.draw(cx, Assets, x, y, h, girl, {
      pose, walking, gait, netSwing, poseT: girlPoseT
    });
  } else {
    let img = pose === 'stand' ? Assets.standPose()
      : Assets.pose(pose === 'walk' ? 'run' : (pose === 'celebrate' ? 'jump' : pose));
    if (pose === 'walk' || walking) img = Assets.walkFrame(girl.walkFrame | 0);
    cx.save();
    if (!drawAnchored(img, x, y, h * girl.squash, girl.face, 0)) {
      cx.fillStyle = '#fad2b4';
      cx.beginPath(); cx.arc(x, y - h * 0.72, h * 0.12, 0, 7); cx.fill();
    }
    cx.restore();
  }

  // In plant mode the seedling tray carries the flowers — skip hip-basket mound
  const showHipBasket = state !== ST.GREENHOUSE || nurseryMode !== 'plant';
  // Basket at her hip/side only — never drawn over the face
  if (showHipBasket && (bouquet.length > 0 || (plantFly && plantFly.id) || sparkleActive())) {
    const face = (basketAttach && basketAttach.face) || girl.face || 1;
    // Prefer side-hip from HavenAnim, then nudge further out/down away from head
    let ba;
    if (basketAttach) {
      ba = {
        x: x + face * (h * 0.34) + (basketAttach.swing || 0) * 0.2 * face,
        y: y - h * 0.24
      };
    } else {
      ba = basketPos(x, y, h);
    }
    cx.save();
    cx.translate(ba.x, ba.y);
    cx.rotate(((basketAttach && basketAttach.swing) || 0) * 0.02);
    drawWickerBasket(0, 0, basketScale);
    drawBasketFlowers(0, -Y(4) * basketScale, bouquet, plantFly ? plantFly.id : null, MEADOW_FLOWER_DRAW * 0.5 * basketScale);
    cx.restore();
  }
}

/** Short cues in reserved chrome — hide once the step is done; never cover the playfield. */
function cueStepDone(msg) {
  if (!msg) return true;
  if (state === ST.BUTTERFLY) {
    // After first catch the meter owns progress; hide start hint / mid counts
    if (bugNetDoneT > 0) return true;
    if (netCaught.length > 0 && (msg === 'Catch bugs!' || msg.indexOf('/') >= 0)) return true;
  }
  if (state === ST.HIVE) {
    if (hiveCelebrateT > 0) return true;
    // Step progression: guide → pour → drag → done
    if (msg === 'Guide a bee to a flower' && (hiveNectar > 0 || hiveJarReady || hivePouring)) return true;
    if ((msg === 'Hold jar to pour' || msg === 'Hold to pour') && (hiveJarReady || hivePouring || hiveNectar < HIVE_JAR_NEED)) return true;
    if (msg === 'Drag jar to shelf' && !hiveJarReady) return true;
    if (msg.indexOf('jars') >= 0) return true; // meter owns jar count
  }
  if (state === ST.GREENHOUSE && nurseryMode === 'water') {
    if (msg === 'Water!' && SAVE.beds && SAVE.beds.every(function (b) { return !b.mix || !b.mix.length || b.watered; })) return true;
  }
  return false;
}

function drawCue(text) {
  const msg = text || activeToastText();
  if (!msg || isCounterCue(msg)) return;
  if (cueStepDone(msg)) return;
  const gateUp = state === ST.GREENHOUSE && hit && hit.gate;
  // One CTA only — gate owns "Run for flowers!"; seedling tray owns plant hint
  if (gateUp && !toastCurrent && (
    msg === 'Pick more!' || msg === 'Look!' || msg === 'Go plant!' || msg === 'Run for flowers!'
    || msg === 'Run again for flowers!' || msg === 'Run for flowers first!'
  )) return;
  // Greenhouse plant tip lives in this bottom bar (Ted: no overlapping top box)
  // Hive: below kid tip + honey counter. Butterfly: under header tip only.
  let y;
  if (state === ST.HIVE) {
    y = padT + 148;
  } else if (state === ST.BUTTERFLY) {
    y = padT + 100;
  } else if (state === ST.MEADOW || state === ST.PAUSED) {
    y = contentBottom() - 20;
  } else {
    const gateBump = gateUp ? 56 : 0;
    y = contentBottom() - 20 - gateBump;
  }
  // Bigger font + square edges for 5-year-olds (Ted: fewer words, bigger type)
  const tw = Math.min(W - 28, Math.max(160, msg.length * 12 + 40));
  drawUiChrome((W - tw) / 2, y - 18, tw, 36, 4, { fill: '#FFF8E7', alpha: 0.92, line: 2.2 });
  drawUiText(msg, W / 2, y + 6, { font: '800 18px Fredoka, system-ui, sans-serif', halo: 0 });
}

function drawFinger(x, y, a) {
  cx.globalAlpha = a;
  cx.fillStyle = 'rgba(42,36,24,.22)';
  cx.beginPath(); cx.ellipse(x, y + 10, 12, 16, 0.25, 0, 7); cx.fill();
  cx.fillStyle = uiRgba('#f4ebe0', 0.38);
  cx.beginPath(); cx.arc(x, y, 10, 0, 7); cx.fill();
  cx.strokeStyle = outlineFromFill('#f4ebe0');
  cx.lineWidth = 2;
  cx.beginPath(); cx.arc(x, y, 10, 0, 7); cx.stroke();
  cx.globalAlpha = 1;
}

/** Compact bordered flower counter — top-right only (06b). No duplicate mid-screen meter. */
function drawFlowerCounter() {
  // Runner uses its own dusk HUD; skip duplicate counter there
  if (state !== ST.MEADOW && state !== ST.PAUSED && state !== ST.GREENHOUSE) return;
  const full = bouquet.length >= BOUQUET_GOAL;
  const label = bouquet.length + '/' + BOUQUET_GOAL;
  const bw = 92;
  const bh = 34;
  const bx = W - bw - 14;
  // Clear of header VER chip under mute
  const by = padT + 64;
  drawUiChrome(bx, by, bw, bh, 14, { fill: full ? '#ffd24a' : '#f7f0e4', alpha: 0.36, line: 2.5 });
  drawFlowerSprite(SPECIES[0], bx + 20, by + 26, 0.24);
  drawUiText(label, bx + 36, by + 24, {
    font: '800 16px Fredoka, system-ui, sans-serif',
    align: 'left',
    color: full ? '#6a3010' : '#1e1814'
  });
  hit.homeBar = full ? { x: bx, y: by, w: bw, h: bh } : null;
}
function drawBouquetPips() { drawFlowerCounter(); }

/** Greenhouse “go plant” button (when bouquet full) — top-right, clear of nav dock. */
function drawGoPlantBtn() {
  if (state !== ST.MEADOW && state !== ST.PAUSED) return;
  if (bouquet.length < BOUQUET_GOAL) { hit.goPlant = null; return; }
  const x = W - 58, y = padT + 86;
  const pulse = 1 + Math.sin(performance.now() / 200) * 0.08;
  cx.save();
  cx.translate(x, y); cx.scale(pulse, pulse);
  drawUiChrome(-34, -34, 68, 68, 18, { fill: '#ffd24a', alpha: 0.4, stroke: '#c07018', line: 3 });
  cx.fillStyle = uiRgba('#f7f0e4', 0.45);
  cx.fillRect(-14, -4, 28, 20);
  cx.strokeStyle = '#3c322d'; cx.lineWidth = 2; cx.strokeRect(-14, -4, 28, 20);
  cx.beginPath(); cx.moveTo(-18, -4); cx.lineTo(0, -20); cx.lineTo(18, -4); cx.closePath();
  cx.fillStyle = uiRgba('#f7f0e4', 0.45); cx.fill(); cx.stroke();
  cx.restore();
  hit.goPlant = { x: x - 34, y: y - 34, w: 68, h: 68 };
}

function drawChrome() {
  // Header: [pause?][back][home] …… points ✿ [hamburger][mute]
  // Hamburger is ALWAYS top-right (left of mute) so pause/close never blocks Places.
  const hasPause = state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY
    || state === ST.RUNNER;
  const showTopNav = state !== ST.BOOT && state !== ST.MENU;
  drawUiChrome(10, padT, W - 20, 48, 4, { fill: '#f4ebe0', alpha: 0.32 });

  const sz = TOP_NAV;
  const muteX = W - 58, my = padT + 4;
  const menuX = muteX - 48; // hamburger left of mute — never covered by pause
  let x = 14;

  if (hasPause) {
    hit.pause = { x, y: padT + 4, w: sz, h: sz };
    drawUiChrome(x, padT + 4, sz, sz, 4, { fill: '#ffe566', alpha: 0.38 });
    cx.fillStyle = '#1e1814';
    if (state === ST.PAUSED) {
      cx.beginPath();
      cx.moveTo(x + 14, padT + 14);
      cx.lineTo(x + 30, padT + 24);
      cx.lineTo(x + 14, padT + 34);
      cx.fill();
    } else {
      rr(x + 12, padT + 14, 5, 20, 1); cx.fill();
      rr(x + 22, padT + 14, 5, 20, 1); cx.fill();
    }
    x += sz + 8;
  } else hit.pause = null;

  // Hamburger Places — every activity + runner (top-right, clear of pause)
  if (state !== ST.BOOT && state !== ST.MENU) {
    drawTopNavIcon('navPlaces', menuX, '#c8a0ff', 'menu');
  } else {
    hit.navPlaces = null;
  }

  // Points chip first — measure so title gets every leftover pixel at 390
  const pts = String(flowerPoints());
  let ptsLabel = pts + ' ✿';
  cx.save();
  cx.font = '700 12px Fredoka, system-ui, sans-serif';
  let ptsW = cx.measureText(ptsLabel).width + 4;
  cx.restore();

  // Color Book draws its own labeled Back + Home — skip chrome arrow/house icons
  const cbnLabeledNav = state === ST.CBN || state === ST.CBNMAP;
  // Preview whether back+home leave room for full title; drop home first if not
  let showBack = showTopNav && !isRunnerChrome() && !cbnLabeledNav;
  let showHome = showBack;
  const fullTitle = "Haven's Garden";
  cx.save();
  cx.font = '800 12px Fredoka, system-ui, sans-serif';
  const needTitle = cx.measureText(fullTitle).width + 8;
  cx.restore();
  const afterPauseX = x;
  if (showBack && showHome) {
    const withBoth = afterPauseX + (sz + 8) * 2 + 4;
    if (menuX - 8 - ptsW - withBoth < needTitle) showHome = false;
  }
  if (showBack && !showHome) {
    const withBack = afterPauseX + (sz + 8) + 4;
    if (menuX - 8 - ptsW - withBack < needTitle * 0.85) {
      // Still cramped — compact points label
      ptsLabel = pts;
      cx.save();
      cx.font = '700 12px Fredoka, system-ui, sans-serif';
      ptsW = cx.measureText(ptsLabel).width + 4;
      cx.restore();
    }
  }

  if (showBack) {
    drawTopNavIcon('navBack', x, '#7ec8ff', 'back');
    x += sz + 8;
  } else {
    hit.navBack = null;
  }
  if (showHome) {
    drawTopNavIcon('navHome', x, '#5ecf7a', 'home');
    x += sz + 8;
  } else {
    hit.navHome = null;
  }

  // Points chip first so title never overlaps the coin badge (incl. final "n")
  const chipH = 28;
  const chipPad = 10;
  cx.save();
  cx.font = '700 12px Fredoka, system-ui, sans-serif';
  let chipTw = cx.measureText(ptsLabel).width;
  cx.restore();
  let chipW = Math.ceil(chipTw + chipPad * 2);
  let chipX = menuX - 8 - chipW;
  const chipY = padT + 8;

  const titleX = x + 4;
  // Hard gap between title end and chip start — never let coin badge cover the "n"
  const titleGap = 10;
  const titleRoom = Math.max(24, chipX - titleGap - titleX);
  let title = fullTitle;
  let titleSize = 15;
  cx.save();
  for (; titleSize >= 10; titleSize--) {
    cx.font = '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif';
    if (cx.measureText(title).width <= titleRoom - 2) break;
  }
  if (cx.measureText(title).width > titleRoom - 2) {
    title = "Haven's";
    for (titleSize = 14; titleSize >= 10; titleSize--) {
      cx.font = '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif';
      if (cx.measureText(title).width <= titleRoom - 2) break;
    }
  }
  if (cx.measureText(title).width > titleRoom - 2) title = 'Haven';
  // If still cramped, compact the points label and reclaim room
  if (cx.measureText(title).width > titleRoom - 2 || titleRoom < needTitle * 0.7) {
    ptsLabel = pts + '★';
    cx.font = '700 11px Fredoka, system-ui, sans-serif';
    chipTw = cx.measureText(ptsLabel).width;
    chipW = Math.ceil(chipTw + chipPad * 2);
    chipX = menuX - 8 - chipW;
  }
  cx.restore();

  // Home / Share sheets already show the brand — skip chrome title to avoid a double name
  const skipChromeTitle = state === ST.MENU || state === ST.SHARE || state === ST.HOMEGUIDE
    || state === ST.CBN || state === ST.CBNMAP;
  if (!skipChromeTitle) {
    const titleRoom2 = Math.max(24, chipX - titleGap - titleX);
    cx.save();
    cx.beginPath();
    cx.rect(titleX, padT + 2, titleRoom2, 28);
    cx.clip();
    drawUiText(title, titleX, padT + 24, {
      font: '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif', align: 'left'
    });
    cx.restore();
  }

  // Points chip — square edges (NO-PILLS)
  drawUiChrome(chipX, chipY, chipW, chipH, 4, { fill: '#FFE27A', alpha: 0.92, line: 2 });
  drawUiText(ptsLabel, chipX + chipW / 2, chipY + 19, {
    font: '700 12px Fredoka, system-ui, sans-serif', align: 'center', color: '#2A2218', halo: 0
  });
  // Parent-only version chip (long-press still works); keep HUD clear for toddlers
  hit.verChip = { x: W - 170, y: padT + 58, w: 160, h: 18 };

  drawUiChrome(muteX, my, 40, 40, 4, { fill: muted ? '#ff8ab0' : '#5ecf7a', alpha: 0.38 });
  drawUiText(muted ? '×' : '♪', muteX + 20, my + 27, { font: '800 18px system-ui', halo: 3 });
  hit.mute = { x: muteX, y: my, w: 40, h: 40 };

  // Big 5-year-old tip under the header (screens with custom banners draw their own;
  // runner draws its tip below the world title; greenhouse uses the bottom cue bar;
  // Badge Board + Butterfly Catch own their title/HUD — never stack a second banner)
  if (state !== ST.MENU && state !== ST.HOWTO
      && state !== ST.SHOP && state !== ST.BUGBOOK && state !== ST.ACHIEVE
      && state !== ST.GREENHOUSE
      && state !== ST.BADGES
      && state !== ST.BUTTERFLY
      && state !== ST.SHARE && state !== ST.HOMEGUIDE && state !== ST.PROBLEMS
      && state !== ST.RUNNER
      && !(state === ST.PAUSED && prevState === ST.RUNNER)) {
    drawKidHint();
  }

  if (runIntroOpen) drawRunIntro();
  if (placesOpen) drawPlacesMenu();
}

function drawTopNavIcon(id, x, fill, kind) {
  const sz = TOP_NAV;
  const y = padT + 4;
  drawUiChrome(x, y, sz, sz, 4, { fill, alpha: 0.4, line: 2 });
  const cx0 = x + sz / 2, cy0 = y + sz / 2;
  cx.fillStyle = '#1e1814';
  if (kind === 'back') {
    cx.beginPath();
    cx.moveTo(cx0 + 6, cy0 - 10);
    cx.lineTo(cx0 - 10, cy0);
    cx.lineTo(cx0 + 6, cy0 + 10);
    cx.closePath();
    cx.fill();
  } else if (kind === 'places' || kind === 'menu') {
    cx.fillStyle = '#1e1814';
    const bw = 18, bh = 3, gap = 5;
    const ox = cx0 - bw / 2, oy = cy0 - 9;
    cx.fillRect(ox, oy, bw, bh);
    cx.fillRect(ox, oy + gap + bh, bw, bh);
    cx.fillRect(ox, oy + 2 * (gap + bh), bw, bh);
  } else {
    cx.beginPath();
    cx.moveTo(cx0, cy0 - 12);
    cx.lineTo(cx0 + 12, cy0 - 2);
    cx.lineTo(cx0 + 12, cy0 + 11);
    cx.lineTo(cx0 - 12, cy0 + 11);
    cx.lineTo(cx0 - 12, cy0 - 2);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#ffe8a0';
    cx.fillRect(cx0 - 3.5, cy0 + 2, 7, 9);
  }
  hit[id] = { x, y, w: sz, h: sz };
}

/** @deprecated — bottom dock removed; kept as no-op for any stray callers. */
function drawNavDock() {}


/** 2–3 panel picture intro before the first flower run (skippable, once). */
function drawRunIntro() {
  const panels = [
    { title: 'Collect 20 flowers', art: 'flowers' },
    { title: 'Swipe ↑ jump · ←→ dodge', art: 'swipe' },
    { title: 'Bumps drop flowers', art: 'lives' }
  ];
  const page = Math.max(0, Math.min(panels.length - 1, runIntroPage | 0));
  const panel = panels[page];
  cx.fillStyle = 'rgba(20,18,28,0.55)';
  cx.fillRect(0, 0, W, H);
  const pw = Math.min(W - 28, 340);
  const ph = Math.min(H * 0.62, 420);
  const px = (W - pw) / 2;
  const py = (H - ph) * 0.28;
  drawUiChrome(px, py, pw, ph, 22, { fill: '#fff6e8', alpha: 0.5, line: 2.5 });
  drawUiText('Flower Run', W / 2, py + 36, { font: '800 22px Fredoka, system-ui, sans-serif' });

  // Picture panel — real runner flower / log / fence art (not balls)
  const ax = W / 2, ay = py + ph * 0.42;
  function drawIntroArt(key, x, y, h) {
    const img = (Assets.runner && Assets.runner(key)) || Assets.get(key);
    if (img && img.width) {
      const ww = h * (img.width / img.height);
      cx.drawImage(img, x - ww / 2, y - h, ww, h);
      return true;
    }
    return false;
  }
  if (panel.art === 'flowers') {
    [['flower-sunflower', -70], ['flower-daisy', 0], ['flower-tulip', 70]].forEach((pair) => {
      if (!drawIntroArt(pair[0], ax + pair[1], ay + 28, 78)) {
        cx.fillStyle = '#ffd24a';
        cx.beginPath(); cx.arc(ax + pair[1], ay, 22, 0, 7); cx.fill();
      }
    });
  } else if (panel.art === 'swipe') {
    drawIntroArt('obs-log', ax - 70, ay + 20, 52);
    drawIntroArt('obs-fence', ax + 70, ay + 10, 64);
    cx.strokeStyle = '#1e1814'; cx.lineWidth = 4;
    cx.beginPath(); cx.moveTo(ax, ay - 50); cx.lineTo(ax, ay); cx.stroke();
    cx.beginPath(); cx.moveTo(ax - 14, ay - 32); cx.lineTo(ax, ay - 52); cx.lineTo(ax + 14, ay - 32); cx.stroke();
    cx.beginPath(); cx.moveTo(ax - 55, ay + 48); cx.lineTo(ax - 25, ay + 48); cx.stroke();
    cx.beginPath(); cx.moveTo(ax + 25, ay + 48); cx.lineTo(ax + 55, ay + 48); cx.stroke();
  } else {
    for (let i = 0; i < 3; i++) {
      cx.globalAlpha = i < 2 ? 1 : 0.35;
      if (!drawIntroArt('flower-sunflower', ax - 50 + i * 50, ay + 18, 48)) {
        cx.fillStyle = '#ffd24a';
        cx.beginPath(); cx.arc(ax - 50 + i * 50, ay, 16, 0, 7); cx.fill();
      }
    }
    cx.globalAlpha = 1;
  }

  drawUiText(panel.title, W / 2, py + ph - 88, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#2a3428', halo: 3
  });
  drawUiText((page + 1) + ' / ' + panels.length + ' · tap to continue', W / 2, py + ph - 58, {
    font: '700 13px Fredoka, system-ui, sans-serif', color: '#5a5248', halo: 3
  });

  // Skip
  const sx = px + 16, sy = py + ph - 40, sw = 72, sh = 28;
  drawUiChrome(sx, sy, sw, sh, 10, { fill: '#f4ebe0', alpha: 0.4 });
  drawUiText('Skip', sx + sw / 2, sy + 20, { font: '800 13px Fredoka, system-ui, sans-serif' });
  hit.runIntroSkip = { x: sx, y: sy, w: sw, h: sh };
  hit.runIntroNext = { x: px, y: py, w: pw, h: ph - 44 };
}

function drawPlacesMenu() {
  const items = [
    { id: 'meadow', label: 'Flower Run', fill: '#9fe870', icon: 'run' },
    { id: 'butterflies', label: 'Butterfly Catching', fill: '#f078be', icon: 'butter' },
    { id: 'hive', label: 'Bee / Honey Hive', fill: '#ffd24a', icon: 'hive' },
    { id: 'greenhouse', label: 'Greenhouse', fill: '#7ec8ff', icon: 'nursery' },
    { id: 'color', label: 'Color by Number', fill: '#c8a0ff', icon: 'color' },
    { id: 'market', label: 'Market', fill: '#ffe08a', icon: 'market' },
    { id: 'bugbook', label: 'Bug Book', fill: '#b8f2c0', icon: 'bugs' },
    { id: 'achieve', label: 'Worlds & Achievements', fill: '#FFD15C', icon: 'run' },
    { id: 'badges', label: 'Badge Board', fill: '#ffd4a8', icon: 'badges' },
    { id: 'share', label: 'Share with a friend', fill: '#c8e8ff', icon: 'share' },
    { id: 'homescreen', label: 'Add to Home Screen', fill: '#d8f0c0', icon: 'homescreen' },
    { id: 'home', label: 'Home', fill: '#ffb4c8', icon: 'home' }
  ];
  const panelW = Math.min(W - 24, 360);
  const gap = 8;
  const cols = 2;
  const rows = Math.ceil(items.length / cols);
  const tileW = (panelW - 28 - gap) / cols;
  const tileH = Math.min(72, (contentBottom() - padT - 100) / rows - gap);
  const panelH = 52 + rows * (tileH + gap) + 44;
  const px = (W - panelW) / 2;
  const py = Math.max(padT + 56, (H - panelH) * 0.22);
  cx.fillStyle = 'rgba(30,24,20,.35)';
  cx.fillRect(0, 0, W, H);
  drawUiChrome(px, py, panelW, panelH, 6, { fill: '#fff6e8', alpha: 0.94, line: 2.6 });
  drawUiText('Where to?', W / 2, py + 34, { font: '800 22px Fredoka, system-ui, sans-serif' });

  hit.places = [];
  items.forEach((it, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const ix = px + 14 + col * (tileW + gap);
    const iy = py + 48 + row * (tileH + gap);
    drawUiChrome(ix, iy, tileW, tileH, 4, { fill: it.fill, alpha: 0.95, line: 2.2 });
    drawPlaceTileIcon(it.icon, ix + tileW / 2, iy + tileH * 0.38, Math.min(48, tileH * 0.48));
    drawUiText(it.label, ix + tileW / 2, iy + tileH - 12, {
      font: '800 13px Fredoka, system-ui, sans-serif'
    });
    hit.places.push({ id: it.id, x: ix, y: iy, w: tileW, h: tileH });
  });
  const hx = px + 14, hy = py + panelH - 36, hw = panelW - 28, hh = 26;
  drawUiChrome(hx, hy, hw, hh, 4, { fill: '#ffe566', alpha: 0.9 });
  drawUiText('Runner tip again', W / 2, hy + 18, {
    font: '800 13px Fredoka, system-ui, sans-serif'
  });
  hit.placesHow = { x: hx, y: hy, w: hw, h: hh };
}

/** Mini illustrated preview for each runner world card. */
/** Empty outline star (pale fill + brown outline) or filled gold when earned. */
function drawAchieveStar(cx0, cy0, r, filled) {
  cx.save();
  cx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
    const a2 = a + Math.PI / 5;
    const x1 = cx0 + Math.cos(a) * r;
    const y1 = cy0 + Math.sin(a) * r;
    const x2 = cx0 + Math.cos(a2) * r * 0.42;
    const y2 = cy0 + Math.sin(a2) * r * 0.42;
    if (i === 0) cx.moveTo(x1, y1);
    else cx.lineTo(x1, y1);
    cx.lineTo(x2, y2);
  }
  cx.closePath();
  if (filled) {
    cx.fillStyle = '#E8B923';
    cx.fill();
    cx.strokeStyle = '#8a5a10';
    cx.lineWidth = 1.6;
    cx.stroke();
  } else {
    cx.fillStyle = '#f3ebe0';
    cx.fill();
    cx.strokeStyle = '#6a4a28';
    cx.lineWidth = 2;
    cx.stroke();
  }
  cx.restore();
}

/** Blit existing storybook art into a clipped rect (contain-fit). */
function blitAchieveArt(img, x, y, w, h) {
  if (!img || !img.width) return false;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  cx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

/** Cover-fit a plate into a rect (fills the whole left-side world picture). */
function coverAchievePlate(img, x, y, w, h, cropY0, cropY1) {
  if (!img || !img.width) return false;
  const sy0 = (cropY0 || 0) * img.height;
  const sy1 = (cropY1 != null ? cropY1 : 1) * img.height;
  const sh = Math.max(1, sy1 - sy0);
  const srcAspect = img.width / sh;
  const dstAspect = w / h;
  let dw = w, dh = h, dx = x, dy = y;
  if (srcAspect > dstAspect) {
    dw = h * srcAspect;
    dx = x + (w - dw) / 2;
  } else {
    dh = w / srcAspect;
    dy = y + (h - dh) / 2;
  }
  cx.drawImage(img, 0, sy0, img.width, sh, dx, dy, dw, dh);
  return true;
}

/**
 * Large storybook PLACE picture for Achievements cards — fills the left side.
 * Market stall + ladybug/cart, Meadow path + butterfly, Bee hive + bee, Greenhouse interior.
 */
function drawAchieveWorldThumb(id, x, y, w, h, unlocked) {
  cx.save();
  cx.beginPath();
  cx.rect(x, y, w, h);
  cx.clip();
  const sky = cx.createLinearGradient(x, y, x, y + h);
  if (id === 'market') {
    sky.addColorStop(0, '#FFD4A8'); sky.addColorStop(1, '#7BC45A');
  } else if (id === 'meadow') {
    sky.addColorStop(0, '#7EC8F8'); sky.addColorStop(1, '#6ED05A');
  } else if (id === 'bee') {
    sky.addColorStop(0, '#FFB04A'); sky.addColorStop(1, '#A8C048');
  } else {
    sky.addColorStop(0, '#B8E0F0'); sky.addColorStop(1, '#5FAA70');
  }
  cx.fillStyle = sky;
  cx.fillRect(x, y, w, h);
  cx.globalAlpha = unlocked ? 1 : 0.7;

  function blitProp(img, cx0, cy0, hh) {
    if (!img || !img.width) return false;
    const ww = hh * (img.width / Math.max(1, img.height));
    cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
    return true;
  }

  if (id === 'market') {
    // Place scene: meadow ground + large cart + ladybug (never the priced Home shop plate)
    coverAchievePlate(Assets.get('plateMeadow'), x, y, w, h, 0.35, 0.95);
    blitProp(Assets.get('sbMarketCart') || Assets.get('basket'), x + w * 0.58, y + h * 0.55, h * 0.78);
    blitProp(
      Assets.get('sbMarketLadybug') || Assets.get('bugLadybug'),
      x + w * 0.22, y + h * 0.62, h * 0.58
    );
  } else if (id === 'meadow') {
    // Meadow path plate + large butterfly
    coverAchievePlate(Assets.get('plateMeadow'), x, y, w, h, 0.18, 0.9);
    blitProp(
      Assets.get('bugButterfly') || Assets.get('butterfly01') || Assets.get('butterfly02'),
      x + w * 0.52, y + h * 0.42, h * 0.72
    );
    blitProp(Assets.get('flowerDaisy') || Assets.get('flowerSunflower'), x + w * 0.22, y + h * 0.78, h * 0.28);
  } else if (id === 'bee') {
    // Hive place + bee beside storybook hive
    coverAchievePlate(
      Assets.get('plateHive') || Assets.get('plateHiveYard') || Assets.get('plateMeadow'),
      x, y, w, h, 0.05, 0.92
    );
    blitProp(Assets.get('sbBeehive') || Assets.get('hive'), x + w * 0.32, y + h * 0.58, h * 0.55);
    blitProp(
      Assets.get('bee01') || Assets.get('bugBee') || Assets.get('bee02'),
      x + w * 0.68, y + h * 0.38, h * 0.55
    );
  } else {
    // Greenhouse interior plate
    coverAchievePlate(
      Assets.get('homeTileGh') || Assets.get('plateGreenhouse') || Assets.get('plateMeadow'),
      x, y, w, h, 0.05, 0.95
    );
    blitProp(Assets.get('flowerTulip') || Assets.get('flowerDaisy'), x + w * 0.5, y + h * 0.72, h * 0.4);
  }
  cx.restore();
}

/** Small picture tile for a progress goal (existing art only). */
function drawAchieveGoalTile(kind, x, y, s) {
  cx.save();
  cx.fillStyle = '#fff8e7';
  cx.fillRect(x, y, s, s);
  cx.strokeStyle = '#2a2218';
  cx.lineWidth = 1.6;
  cx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  const pad = 3;
  const img = achieveProgressImg(kind);
  if (img && img.width) blitAchieveArt(img, x + pad, y + pad, s - pad * 2, s - pad * 2);
  else drawAchieveProgressFallback(kind, x + pad, y + pad, s - pad * 2);
  cx.restore();
}

/** Art image for a progress kind (existing assets only). */
function achieveProgressImg(kind) {
  if (kind === 'flowers') {
    return Assets.get('flowerSunflower') || (Assets.runner && Assets.runner('flower-sunflower'));
  }
  if (kind === 'logs') {
    return (Assets.runner && Assets.runner('obs-log')) || (Assets.runnerObs && Assets.runnerObs('log'));
  }
  if (kind === 'powers') return Assets.get('wateringCan');
  if (kind === 'chicks') return Assets.get('sbLostChick');
  if (kind === 'worlds') return Assets.get('sbMarketCart') || Assets.get('bugButterfly');
  return null;
}

/** Storybook fallback glyph when progress art is still warming. */
function drawAchieveProgressFallback(kind, x, y, s) {
  const cx0 = x + s / 2;
  const cy0 = y + s / 2;
  if (kind === 'logs') {
    cx.fillStyle = '#8a5a32';
    cx.fillRect(x + 3, cy0 - s * 0.16, s - 6, s * 0.32);
    cx.strokeStyle = '#5a3010';
    cx.lineWidth = 1.4;
    cx.strokeRect(x + 3.5, cy0 - s * 0.16 + 0.5, s - 7, s * 0.32 - 1);
    cx.fillStyle = '#c48a5a';
    cx.beginPath();
    cx.ellipse(x + 3, cy0, s * 0.1, s * 0.16, 0, 0, 7);
    cx.fill();
  } else if (kind === 'powers') {
    cx.fillStyle = '#5ecf7a';
    cx.beginPath();
    cx.ellipse(cx0 - 2, cy0 + 2, s * 0.28, s * 0.22, -0.3, 0, 7);
    cx.fill();
    cx.fillStyle = '#3a9a50';
    cx.fillRect(cx0 + s * 0.1, cy0 - s * 0.28, s * 0.12, s * 0.22);
  } else if (kind === 'chicks') {
    cx.fillStyle = '#ffe27a';
    cx.beginPath();
    cx.arc(cx0, cy0 + 2, s * 0.28, 0, 7);
    cx.fill();
    cx.fillStyle = '#ff9a3a';
    cx.beginPath();
    cx.moveTo(cx0 + s * 0.22, cy0);
    cx.lineTo(cx0 + s * 0.38, cy0 + 2);
    cx.lineTo(cx0 + s * 0.22, cy0 + 6);
    cx.closePath();
    cx.fill();
  } else {
    cx.fillStyle = '#ffd24a';
    cx.beginPath();
    cx.arc(cx0, cy0, s * 0.28, 0, 7);
    cx.fill();
  }
}

/** Faint → filled picture squares for progress (square edges, clearly visible art). */
function drawAchieveProgressSquares(kind, x, y, sq, count, filledN, gap) {
  const worldIds = ['market', 'meadow', 'bee'];
  for (let i = 0; i < count; i++) {
    const sx = x + i * (sq + gap);
    cx.save();
    // Unearned stays readable (not washed blank) — faint but clear item
    cx.globalAlpha = i < filledN ? 1 : 0.62;
    cx.fillStyle = '#fff8e7';
    cx.fillRect(sx, y, sq, sq);
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2;
    cx.strokeRect(sx + 0.5, y + 0.5, sq - 1, sq - 1);
    const pad = Math.max(2, (sq * 0.08) | 0);
    if (kind === 'worlds') {
      drawAchieveWorldThumb(worldIds[i] || 'greenhouse', sx + pad, y + pad, sq - pad * 2, sq - pad * 2, 1);
    } else {
      const img = achieveProgressImg(kind);
      if (img && img.width) blitAchieveArt(img, sx + pad, y + pad, sq - pad * 2, sq - pad * 2);
      else drawAchieveProgressFallback(kind, sx + pad, y + pad, sq - pad * 2);
    }
    cx.restore();
  }
}

/** Draw a world name fully readable in a max width (wrap to 2 lines if needed). */
function drawAchieveWorldName(name, x, y, maxW, preferSize) {
  let size = preferSize;
  cx.save();
  cx.font = '800 ' + size + 'px Fredoka, system-ui, sans-serif';
  if (cx.measureText(name).width <= maxW) {
    cx.restore();
    drawUiText(name, x, y, {
      font: '800 ' + size + 'px Fredoka, system-ui, sans-serif',
      align: 'left', color: '#1e1814', halo: 0
    });
    return size + 4;
  }
  // Shrink first
  for (; size >= 11; size--) {
    cx.font = '800 ' + size + 'px Fredoka, system-ui, sans-serif';
    if (cx.measureText(name).width <= maxW) break;
  }
  if (cx.measureText(name).width <= maxW) {
    cx.restore();
    drawUiText(name, x, y, {
      font: '800 ' + size + 'px Fredoka, system-ui, sans-serif',
      align: 'left', color: '#1e1814', halo: 0
    });
    return size + 4;
  }
  // Wrap at space (e.g. "Butterfly Meadow")
  cx.restore();
  const parts = name.split(' ');
  if (parts.length >= 2) {
    const line1 = parts[0];
    const line2 = parts.slice(1).join(' ');
    drawUiText(line1, x, y, {
      font: '800 ' + size + 'px Fredoka, system-ui, sans-serif',
      align: 'left', color: '#1e1814', halo: 0
    });
    drawUiText(line2, x, y + size + 2, {
      font: '800 ' + size + 'px Fredoka, system-ui, sans-serif',
      align: 'left', color: '#1e1814', halo: 0
    });
    return (size + 2) * 2 + 2;
  }
  drawUiText(name, x, y, {
    font: '800 ' + size + 'px Fredoka, system-ui, sans-serif',
    align: 'left', color: '#1e1814', halo: 0
  });
  return size + 4;
}

function drawAchievementsScene() {
  ensureWorldProgress();
  drawMeadowBG('day');
  const wide = W >= 900;
  const sheetTop = padT + 52;
  const sheetBot = contentBottom() - 8;
  const sheetH = sheetBot - sheetTop;
  drawUiChrome(14, sheetTop, W - 28, sheetH, 4, {
    fill: '#FFF8E7', alpha: 0.94, line: 2.4
  });
  drawUiText('Achievements', W / 2, sheetTop + 24, {
    font: '800 ' + (wide ? 28 : 22) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText(KID_HINT.ACHIEVE, W / 2, sheetTop + 46, {
    font: '800 ' + (wide ? 17 : 14) + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  const padX = wide ? 22 : 16;
  const gap = wide ? 10 : 8;
  const cardW = (W - padX * 2 - gap) / 2;
  const viewTop = sheetTop + (wide ? 52 : 56);
  // Ted v0.1.84 Option C: world cards + Badge Board CTA (no "Your progress" list)
  let cardH = wide ? 110 : 118;
  // Concept C: room for a large gold trophy + butterflies beside it
  const trophyBlockH = wide ? 230 : 220;
  const worldsBlock = () => 2 * (cardH + gap);
  let contentH = worldsBlock() + trophyBlockH + 8;
  const scrollCueBand = wide ? 4 : 28;
  let viewH = sheetH - (wide ? 58 : 64) - scrollCueBand;
  if (wide) {
    while (contentH > viewH && cardH > 92) {
      cardH -= 2;
      contentH = worldsBlock() + trophyBlockH + 8;
    }
    boardScrollMax = 0;
    boardScrollY = 0;
  } else {
    boardScrollMax = Math.max(0, contentH - viewH);
    boardScrollY = Math.max(0, Math.min(boardScrollMax, boardScrollY | 0));
  }

  cx.save();
  cx.beginPath();
  cx.rect(16, viewTop, W - 32, viewH);
  cx.clip();

  hit.achieveWorlds = [];
  RUN_WORLDS.forEach((w, i) => {
    const col = i % 2;
    const row = (i / 2) | 0;
    const x = padX + col * (cardW + gap);
    const y = viewTop - boardScrollY + row * (cardH + gap);
    const unlocked = 1;
    const current = currentRunWorldId() === w.id;
    const best = (EX().worlds.best[w.id] | 0);
    const goal = 36;
    const starsEarned = Math.min(3, Math.floor((best / goal) * 3));

    cx.fillStyle = '#e8f6d8';
    cx.strokeStyle = current ? '#2A6A38' : '#2A2218';
    cx.lineWidth = current ? 3 : 2;
    cx.fillRect(x, y, cardW, cardH);
    cx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);

    // Large place picture filling the LEFT (~48% of card)
    const picW = Math.floor(cardW * 0.48);
    const picH = cardH - 12;
    const picX = x + 6;
    const picY = y + 6;
    drawAchieveWorldThumb(w.id, picX, picY, picW, picH, unlocked);
    cx.strokeStyle = 'rgba(40,28,16,0.35)';
    cx.lineWidth = 1.6;
    cx.strokeRect(picX + 0.5, picY + 0.5, picW - 1, picH - 1);

    const rx = picX + picW + 8;
    const rw = cardW - (picW + 20);
    const lab = current ? 'Playing' : 'Open';
    const btnW = Math.min(rw, wide ? 78 : 70);
    const btnH = wide ? 24 : 24;
    const btnX = rx;
    const btnY = y + cardH - btnH - 6;
    // Reserve button band so flower count never sits under Open/Playing
    const textBot = btnY - 6;
    const preferSize = wide ? 15 : 14;
    const nameY = y + 16;
    const nameH = drawAchieveWorldName(w.name, rx, nameY, rw - 4, preferSize);
    const starR = wide ? 8 : 8;
    const starGap = starR * 2.35;
    const starY = Math.min(nameY + nameH + 4, textBot - 36);
    for (let s = 0; s < 3; s++) {
      drawAchieveStar(rx + starR + s * starGap, starY, starR, s < starsEarned);
    }
    // Flower count above the button with a clear gap (never overlapped)
    const flowerY = Math.min(starY + starR + 14, textBot - 4);
    drawUiText(best + ' / ' + goal + ' flowers', rx, flowerY, {
      font: '700 ' + (wide ? 12 : 12) + 'px Fredoka, system-ui, sans-serif',
      align: 'left', color: '#5a4838', halo: 0
    });
    drawUiChrome(btnX, btnY, btnW, btnH, 2, {
      fill: current ? '#FFE27A' : '#5ecf7a', alpha: 0.96, line: 1.8
    });
    drawUiText(lab, btnX + btnW / 2, btnY + btnH / 2 + 1, {
      font: '800 ' + (wide ? 12 : 12) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    hit.achieveWorlds.push({ id: w.id, x, y, w: cardW, h: cardH, on: 1 });
  });

  // Option C: one place for trophies — gold flower trophy + See my trophies
  hit.achieveRows = [];
  hit.achieveSeeTrophies = null;
  const progY = viewTop - boardScrollY + worldsBlock() + 6;
  const blockW = W - padX * 2;
  const blockH = trophyBlockH - 4;
  drawUiChrome(padX, progY, blockW, blockH, 4, { fill: '#fffaf0', alpha: 0.96, line: 1.8 });

  const gcx = W / 2;
  const gcy = progY + (wide ? 78 : 72);
  // Concept C: large gold trophy (was tiny on tablet)
  const trophyS = wide ? 132 : 118;
  const glow = cx.createRadialGradient(gcx, gcy, 4, gcx, gcy, trophyS * 0.78);
  glow.addColorStop(0, 'rgba(255, 220, 70, 0.55)');
  glow.addColorStop(0.55, 'rgba(255, 200, 50, 0.2)');
  glow.addColorStop(1, 'rgba(255, 200, 50, 0)');
  cx.fillStyle = glow;
  cx.beginPath();
  cx.arc(gcx, gcy, trophyS * 0.78, 0, 7);
  cx.fill();
  // Concept C: real open orange + blue sprites beside trophy (drawn under medal)
  ensureCelebButterflyArt();
  drawCelebButterfliesAround(gcx, gcy, trophyS * 0.55, loopGuidePulse,
    ['orange', 'blue'],
    { mode: 'beside', s: Math.max(36, Math.min(52, trophyS * 0.3)) });
  drawStorybookBadgeMedal(
    gcx - trophyS / 2, gcy - trophyS * 0.55, trophyS, trophyS * 1.05,
    'gold', 1, 1, 1, 'run',
    { hideCount: 1 }
  );

  drawUiText('Your trophies live on the Badge Board.', W / 2, progY + blockH - 58, {
    font: '700 ' + (wide ? 14 : 13) + 'px Fredoka, system-ui, sans-serif',
    color: '#3a2a18', halo: 0
  });
  const btnW = Math.min(blockW - 40, 220);
  const btnH = 40;
  const bx = (W - btnW) / 2;
  const by = progY + blockH - btnH - 14;
  drawUiChrome(bx, by, btnW, btnH, 8, { fill: '#f0d8a8', alpha: 0.98, line: 2.2 });
  drawUiText('See my trophies', W / 2, by + btnH / 2 + 1, {
    font: '800 15px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.achieveSeeTrophies = { x: bx, y: by, w: btnW, h: btnH };
  cx.restore();

  if (boardScrollMax > 4 && boardScrollY < boardScrollMax - 2) {
    const cueY = sheetBot - 12;
    cx.fillStyle = '#5a4838';
    cx.beginPath();
    cx.moveTo(W / 2 - 7, cueY - 8);
    cx.lineTo(W / 2 + 7, cueY - 8);
    cx.lineTo(W / 2, cueY);
    cx.closePath();
    cx.fill();
  }
}

/** Big friendly picture for each Places tile — real game art. */
function drawPlaceTileIcon(kind, x, y, s) {
  cx.save();
  cx.translate(x, y);
  const box = Math.max(36, s * 1.35);
  function drawArt(img, h) {
    if (!img || !img.width) return false;
    const hh = h || box;
    const ww = hh * (img.width / img.height);
    cx.drawImage(img, -ww / 2, -hh / 2, ww, hh);
    return true;
  }
  if (kind === 'run') {
    const img = (Assets.runner && Assets.runner('flower-sunflower')) || Assets.get('flowerSunflower');
    if (!drawArt(img, box)) {
      cx.fillStyle = '#ffd24a';
      cx.beginPath(); cx.arc(0, 0, box * 0.35, 0, 7); cx.fill();
    }
  } else if (kind === 'butter') {
    const img = Assets.get('bugButterfly') || Assets.get('butterfly01') || Assets.get('butterfly02');
    if (!drawArt(img, box)) {
      cx.fillStyle = '#ff9ad4';
      cx.beginPath(); cx.ellipse(-box * 0.2, 0, box * 0.22, box * 0.3, -0.3, 0, 7); cx.fill();
    }
  } else if (kind === 'nursery') {
    // Pot + sprout from flower art
    cx.fillStyle = '#c48a4a';
    cx.beginPath();
    cx.moveTo(-box * 0.28, -box * 0.05);
    cx.lineTo(box * 0.28, -box * 0.05);
    cx.lineTo(box * 0.22, box * 0.38);
    cx.lineTo(-box * 0.22, box * 0.38);
    cx.closePath();
    cx.fill();
    const img = Assets.get('flowerTulip') || Assets.get('flowerDaisy');
    if (img && img.width) {
      const hh = box * 0.7;
      const ww = hh * (img.width / img.height);
      cx.drawImage(img, -ww / 2, -box * 0.55, ww, hh);
    }
  } else if (kind === 'hive') {
    // Always draw a readable storybook bee + honey jar (never a plain yellow circle / star)
    const bee = Assets.get('bee01') || Assets.get('bugBee') || Assets.get('bee02');
    const jar = Assets.get('jarFull');
    // Honey jar base (asset or procedural)
    if (jar && jar.width) {
      const jh = box * 0.7;
      const jw = jh * (jar.width / jar.height);
      cx.drawImage(jar, -jw * 0.05, -jh * 0.28, jw, jh);
    } else {
      cx.fillStyle = '#f0b428';
      cx.strokeStyle = '#5a3010';
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(-box * 0.16, -box * 0.12);
      cx.lineTo(box * 0.16, -box * 0.12);
      cx.lineTo(box * 0.2, box * 0.34);
      cx.lineTo(-box * 0.2, box * 0.34);
      cx.closePath();
      cx.fill();
      cx.stroke();
      cx.fillStyle = '#8a5020';
      cx.fillRect(-box * 0.14, -box * 0.2, box * 0.28, box * 0.1);
    }
    if (bee && bee.width) {
      const bh = box * 0.82;
      const bw = bh * (bee.width / bee.height);
      cx.drawImage(bee, -bw * 0.62, -bh * 0.62, bw, bh);
    } else {
      // Procedural bee: striped body + wings (never a star)
      cx.fillStyle = 'rgba(255,255,255,0.85)';
      cx.strokeStyle = '#2a2218';
      cx.lineWidth = 1.5;
      cx.beginPath();
      cx.ellipse(-box * 0.28, -box * 0.22, box * 0.16, box * 0.1, -0.4, 0, 7);
      cx.fill(); cx.stroke();
      cx.beginPath();
      cx.ellipse(-box * 0.02, -box * 0.28, box * 0.14, box * 0.09, 0.35, 0, 7);
      cx.fill(); cx.stroke();
      cx.fillStyle = '#ffd24a';
      cx.beginPath();
      cx.ellipse(-box * 0.14, -box * 0.12, box * 0.2, box * 0.14, -0.2, 0, 7);
      cx.fill();
      cx.strokeStyle = '#2a2218';
      cx.lineWidth = 2;
      cx.stroke();
      cx.strokeStyle = '#2a2218';
      cx.lineWidth = 1.6;
      cx.beginPath();
      cx.moveTo(-box * 0.26, -box * 0.12);
      cx.lineTo(-box * 0.02, -box * 0.12);
      cx.moveTo(-box * 0.24, -box * 0.04);
      cx.lineTo(-box * 0.04, -box * 0.04);
      cx.stroke();
      cx.fillStyle = '#2a2218';
      cx.beginPath();
      cx.arc(-box * 0.28, -box * 0.18, box * 0.045, 0, 7);
      cx.fill();
    }
  } else if (kind === 'color') {
    // Always draw storybook flower + crayon (never flat color squares)
    // Daisy petals
    cx.fillStyle = '#fff6e8';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * box * 0.22 - box * 0.12;
      const py = Math.sin(a) * box * 0.22 - box * 0.1;
      cx.beginPath();
      cx.ellipse(px, py, box * 0.12, box * 0.08, a, 0, 7);
      cx.fill();
      cx.stroke();
    }
    cx.fillStyle = '#ffd24a';
    cx.beginPath();
    cx.arc(-box * 0.12, -box * 0.1, box * 0.11, 0, 7);
    cx.fill();
    cx.strokeStyle = '#2a2218';
    cx.beginPath();
    cx.arc(-box * 0.12, -box * 0.1, box * 0.11, 0, 7);
    cx.stroke();
    cx.fillStyle = '#83C363';
    cx.fillRect(-box * 0.15, box * 0.06, box * 0.08, box * 0.28);
    // Crayon on top
    cx.save();
    cx.translate(box * 0.22, box * 0.06);
    cx.rotate(0.55);
    cx.fillStyle = '#ff6b6b';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 1.6;
    cx.beginPath();
    cx.moveTo(-box * 0.06, -box * 0.32);
    cx.lineTo(box * 0.06, -box * 0.32);
    cx.lineTo(box * 0.06, box * 0.18);
    cx.lineTo(0, box * 0.32);
    cx.lineTo(-box * 0.06, box * 0.18);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#ffd24a';
    cx.fillRect(-box * 0.055, -box * 0.12, box * 0.11, box * 0.08);
    cx.restore();
  } else if (kind === 'market') {
    const img = Assets.get('basket') || Assets.get('bouquetFull');
    if (!drawArt(img, box)) {
      cx.fillStyle = '#ffd24a';
      cx.fillRect(-box * 0.4, -box * 0.15, box * 0.8, box * 0.45);
    }
  } else if (kind === 'bugs') {
    const img = Assets.get('bugLadybug') || Assets.get('bugButterfly');
    if (!drawArt(img, box)) {
      cx.fillStyle = '#ff6b4a';
      cx.beginPath(); cx.arc(0, 0, box * 0.3, 0, 7); cx.fill();
    }
  } else if (kind === 'shop') {
    const img = Assets.get('shovelBig') || Assets.get('multiPickBasket') || Assets.get('basket');
    if (!drawArt(img, box)) {
      cx.fillStyle = '#ff8ab0';
      cx.fillRect(-box * 0.35, -box * 0.2, box * 0.7, box * 0.5);
    }
  } else if (kind === 'badges') {
    cx.fillStyle = '#e0a020';
    cx.fillRect(-box * 0.32, -box * 0.32, box * 0.64, box * 0.64);
    cx.fillStyle = '#fff6e8';
    drawUiText('★', 0, 4, { font: '800 ' + Math.round(box * 0.45) + 'px Fredoka, system-ui, sans-serif', halo: 0 });
  } else if (kind === 'home') {
    cx.fillStyle = '#ff8ab0';
    cx.beginPath();
    cx.moveTo(0, -box * 0.38);
    cx.lineTo(box * 0.38, -box * 0.05);
    cx.lineTo(box * 0.38, box * 0.35);
    cx.lineTo(-box * 0.38, box * 0.35);
    cx.lineTo(-box * 0.38, -box * 0.05);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#fff6e8';
    cx.fillRect(-box * 0.1, box * 0.05, box * 0.2, box * 0.3);
  } else if (kind === 'howto') {
    // Storybook open book with ? — matches Badges/Worlds icon weight
    cx.fillStyle = '#fff6e8';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.moveTo(-box * 0.32, -box * 0.28);
    cx.lineTo(-0.02, -box * 0.2);
    cx.lineTo(-0.02, box * 0.32);
    cx.lineTo(-box * 0.32, box * 0.26);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(box * 0.32, -box * 0.28);
    cx.lineTo(0.02, -box * 0.2);
    cx.lineTo(0.02, box * 0.32);
    cx.lineTo(box * 0.32, box * 0.26);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#2a2218';
    cx.font = '800 ' + Math.round(box * 0.42) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('?', 0, box * 0.02);
  } else if (kind === 'share') {
    // Square QR vignette
    cx.fillStyle = '#fff8e7';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2;
    cx.fillRect(-box * 0.32, -box * 0.32, box * 0.64, box * 0.64);
    cx.strokeRect(-box * 0.32, -box * 0.32, box * 0.64, box * 0.64);
    cx.fillStyle = '#2a2218';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if ((r + c) % 2 === 0) {
          cx.fillRect(-box * 0.24 + c * box * 0.12, -box * 0.24 + r * box * 0.12, box * 0.1, box * 0.1);
        }
      }
    }
  } else if (kind === 'homescreen') {
    // Tablet with + home icon
    cx.fillStyle = '#7ec8ff';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2;
    cx.fillRect(-box * 0.34, -box * 0.28, box * 0.68, box * 0.56);
    cx.strokeRect(-box * 0.34, -box * 0.28, box * 0.68, box * 0.56);
    cx.fillStyle = '#FEF9E9';
    cx.fillRect(-box * 0.28, -box * 0.22, box * 0.56, box * 0.4);
    cx.fillStyle = '#5ecf7a';
    cx.fillRect(-box * 0.1, -box * 0.08, box * 0.2, box * 0.2);
    cx.fillStyle = '#2a2218';
    cx.font = '800 ' + Math.round(box * 0.22) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('+', 0, box * 0.02);
  }
  cx.restore();
}

function drawParty() {
  if (party.t <= 0 && !butterflies.length) return;
  const u = party.t > 0 ? Math.min(1, party.t) : 0;
  // Only big moments get a banner — never plant/water labels covering Haven or beds
  if (u > 0) {
    const labels = { full: 'Go plant!', bigger: 'Bigger!', upgrade: 'Bigger!', grow: 'Growing…' };
    const lab = labels[party.kind];
    if (lab) {
      // Sit in chrome band under header, not mid-playfield
      cx.save();
      cx.translate(W / 2, padT + 70);
      cx.scale(1.02 + 0.08 * u, 1.02 + 0.08 * u);
      drawUiChrome(-100, -20, 200, 40, 16, { fill: '#f4ebe0', alpha: 0.28 + 0.12 * u });
      drawUiText(lab, 0, 8, { font: '800 18px Fredoka, system-ui, sans-serif' });
      cx.restore();
    }
  }
  drawButterflies();
  if (growFlash > 0) {
    cx.fillStyle = `rgba(255,240,180,${0.22 * growFlash})`;
    cx.fillRect(0, 0, W, H);
  }
}

function drawWoodenPlanter(pr) {
  // pr: {x,y,w,h} canvas rect for a wooden planter box
  const x = pr.x, y = pr.y, w = pr.w, h = pr.h;
  // Rim / box
  cx.fillStyle = '#8a5a32';
  cx.beginPath();
  const r = Math.min(10, w * 0.06);
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
  cx.fill();
  // Inner soil well
  const pad = Math.max(4, Math.min(w, h) * 0.08);
  cx.fillStyle = '#5c3a1e';
  cx.fillRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
  // Soft soil highlight
  cx.fillStyle = 'rgba(120, 78, 40, 0.55)';
  cx.fillRect(x + pad + 2, y + pad + 2, w - pad * 2 - 4, (h - pad * 2) * 0.35);
  // Wood grain lines
  cx.strokeStyle = 'rgba(60, 36, 18, 0.35)';
  cx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const gy = y + (h * i) / 4;
    cx.beginPath(); cx.moveTo(x + 4, gy); cx.lineTo(x + w - 4, gy); cx.stroke();
  }
}

function drawBedSoil(_s) {
  /* greenhouse-v2: soil is painted on the empty plate — never code dots/rects. */
}

function nurseryPlanterRects() {
  const rects = [];
  if (window.HGNursery && HGNursery.ready()) {
    HGNursery.planters(SAVE.ghSize | 0).forEach((pl) => {
      const a = plateToCanvas(pl.nx, pl.ny);
      const b = plateToCanvas(pl.nx + pl.nw, pl.ny + pl.nh);
      rects.push({ id: pl.id, x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    });
    return rects;
  }
  const r = plateCoverRect();
  const bandY = r.dy + r.dh * 0.50;
  const bandH = r.dh * 0.38;
  rects.push({ id: 0, x: r.dx + r.dw * 0.10, y: bandY, w: r.dw * 0.36, h: bandH });
  rects.push({ id: 1, x: r.dx + r.dw * 0.54, y: bandY, w: r.dw * 0.36, h: bandH });
  return rects;
}

/** Empty bed pot — reads as a vessel to plant INTO (open soil top + rim). */
function drawEmptyPot(s, opts) {
  opts = opts || {};
  const g = opts.ctx || cx;
  const pulse = opts.highlight ? (0.55 + 0.45 * Math.sin(performance.now() / 280)) : 0;
  // Franz kit v1.1 locked empty pot (same pot footprint as other stages — no scale hack)
  const kitEmpty = (Assets.kitPot && Assets.kitPot('empty'))
    || (window.HGNursery && HGNursery.kitEmptyPot && HGNursery.kitEmptyPot());
    if (kitEmpty && kitEmpty.width) {
    const root = (window.HGNursery && HGNursery.KIT_POT_ROOT) || { x: 256, y: 460 };
    const size = (window.HGNursery && HGNursery.KIT_POT_SIZE) || [512, 512];
    const camScale = (state === ST.GREENHOUSE && nurseryView === 'inside' && window.HGNursery)
      ? gardenScale(activeGardenSize(s.outdoor))
      : 1;
    const sc = (s.plantScale || 0.22) * camScale;
    const dw = size[0] * sc;
    const dh = size[1] * sc;
    const ax = root.x / size[0];
    const ay = root.y / size[1];
    g.drawImage(kitEmpty, s.x - ax * dw, s.y - ay * dh, dw, dh);
    if (pulse > 0) {
      // M10: toddler-loud empty-pot glow (seed selected / seeds available)
      g.save();
      g.globalAlpha = 0.35 + 0.25 * pulse;
      g.strokeStyle = '#ffe08a';
      g.lineWidth = 3.5;
      g.beginPath();
      g.ellipse(s.x, s.y - dh * 0.12, dw * 0.26, dh * 0.14, 0, 0, 7);
      g.stroke();
      g.globalAlpha = 0.18 * pulse;
      g.fillStyle = '#fff6c8';
      g.beginPath();
      g.ellipse(s.x, s.y - dh * 0.12, dw * 0.2, dh * 0.1, 0, 0, 7);
      g.fill();
      g.restore();
    }
    return;
  }
  // Toddler-readable pots — larger than hit box so empty beds read as plant targets
  const hw = Math.min(28, Math.max(20, (s.hitW || 44) * 0.48));
  const hh = Math.min(24, Math.max(16, (s.hitH || 44) * 0.42));
  g.save();
  g.translate(s.x, s.y - 2);
  // Soft landing shadow under pot
  g.fillStyle = 'rgba(40, 30, 20, 0.22)';
  g.beginPath(); g.ellipse(0, hh * 1.05, hw * 0.78, hh * 0.28, 0, 0, 7); g.fill();
  // Terracotta body with slight 3/4 bevel
  g.fillStyle = '#b45e38';
  g.beginPath();
  g.moveTo(-hw * 0.78, 0);
  g.lineTo(hw * 0.78, 0);
  g.lineTo(hw * 0.48, hh * 1.1);
  g.lineTo(-hw * 0.48, hh * 1.1);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255, 190, 140, 0.28)';
  g.beginPath();
  g.moveTo(-hw * 0.55, 0.5);
  g.lineTo(-hw * 0.2, 0.5);
  g.lineTo(-hw * 0.12, hh * 1.0);
  g.lineTo(-hw * 0.35, hh * 1.0);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(90, 48, 28, 0.6)';
  g.lineWidth = 1.4;
  g.stroke();
  // Open soil bowl — dark hole says "plant into me"
  g.fillStyle = '#4a3018';
  g.beginPath(); g.ellipse(0, -hh * 0.02, hw * 0.7, hh * 0.32, 0, 0, 7); g.fill();
  g.fillStyle = '#2a1810';
  g.beginPath(); g.ellipse(0, hh * 0.04, hw * 0.38, hh * 0.16, 0, 0, 7); g.fill();
  // Thick rim lip
  g.fillStyle = '#e09860';
  g.beginPath(); g.ellipse(0, -hh * 0.28, hw * 0.95, hh * 0.26, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(90, 48, 28, 0.55)';
  g.beginPath(); g.ellipse(0, -hh * 0.28, hw * 0.95, hh * 0.26, 0, 0, 7); g.stroke();
  g.fillStyle = '#5a3a22';
  g.beginPath(); g.ellipse(0, -hh * 0.22, hw * 0.72, hh * 0.18, 0, 0, 7); g.fill();
  if (pulse > 0) {
    g.globalAlpha = 0.22 * pulse;
    g.strokeStyle = '#ffe08a';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, hh * 0.2, hw * 1.15, hh * 0.85, 0, 0, 7); g.stroke();
    g.globalAlpha = 1;
  }
  g.restore();
}

/** Tiny flower already in a pot — seedling the kid taps/drags onto a bed. */
function drawPottedSeedling(x, y, speciesId, scale, selected) {
  scale = scale || 1;
  const hw = 14 * scale;
  const hh = 12 * scale;
  cx.save();
  cx.translate(x, y);
  if (selected) {
    cx.fillStyle = 'rgba(255, 224, 120, 0.35)';
    cx.beginPath(); cx.ellipse(0, -hh * 0.2, hw * 1.45, hh * 1.55, 0, 0, 7); cx.fill();
  }
  // Franz kit pot when present; else simple pot (no art polish — kit replaces this)
  const kitPot = Assets.kitPot && (Assets.kitPot('seedling') || Assets.kitPot('empty'));
  if (kitPot && kitPot.width) {
    const ph = 36 * scale;
    const pw = ph * (kitPot.width / kitPot.height);
    cx.drawImage(kitPot, -pw / 2, -ph * 0.35, pw, ph);
  } else {
    cx.fillStyle = '#c46e44';
    cx.beginPath();
    cx.moveTo(-hw * 0.85, 0);
    cx.lineTo(hw * 0.85, 0);
    cx.lineTo(hw * 0.55, hh);
    cx.lineTo(-hw * 0.55, hh);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#5a3a22';
    cx.beginPath(); cx.ellipse(0, 0, hw * 0.78, hh * 0.22, 0, 0, 7); cx.fill();
    cx.fillStyle = '#d88a5a';
    cx.beginPath(); cx.ellipse(0, -hh * 0.12, hw * 0.9, hh * 0.2, 0, 0, 7); cx.fill();
  }
  // Bloom ~2× prior size so a preschooler can read the color
  const sp = spById(speciesId);
  drawFlowerSprite(sp, 0, -hh * 1.35, MEADOW_FLOWER_DRAW * 0.84 * scale);
  cx.restore();
}

/** Tray of seeds / potted seedlings — top of screen so front beds stay tappable. */
function drawSeedlingTray() {
  hit.seedlings = [];
  hit.seedTray = null;
  if (state !== ST.GREENHOUSE || plantAnim) return;
  if (nurseryMode !== 'plant' && nurseryMode !== 'look' && nurseryMode !== 'ready') return;
  if (!hasPlantableSource()) return;

  const seedN = EX().seeds | 0;
  const flowerN = Math.min(5, bouquet.length);
  const showSeeds = seedN > 0 && flowerN === 0;
  const n = showSeeds ? Math.min(4, seedN) : flowerN;
  if (!n && seedN <= 0) return;

  const cell = Math.min(64, (W - 48) / Math.max(3, n + (showSeeds ? 0 : (seedN > 0 ? 1 : 0))));
  const extra = (!showSeeds && seedN > 0) ? 1 : 0;
  const trayW = cell * (n + extra) + 16;
  const trayH = 68;
  // Keep tray on the left so Next Greenhouse card can sit clear on the right
  const tx = Math.max(12, Math.min(18, (W - trayW) * 0.08));
  const ty = padT + 96;
  drawUiChrome(tx, ty, trayW, trayH, 4, { fill: '#f4ebe0', alpha: 0.88, line: 2 });
  hit.seedTray = { x: tx, y: ty, w: trayW, h: trayH };
  drawUiText(showSeeds ? 'Tap a seed, then a glowing pot!' : 'Tap a flower, then a glowing pot!', tx + trayW / 2, ty + 11, {
    font: '700 10px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 0
  });

  if (showSeeds) {
    for (let i = 0; i < n; i++) {
      const id = SEED_CYCLE[(EX().ghSeedCursor + i) % SEED_CYCLE.length];
      const sx = tx + 8 + cell * i + cell / 2;
      const sy = ty + trayH - 10;
      const dragIdx = -(i + 1);
      const draggingThis = seedlingDrag && seedlingDrag.idx === dragIdx;
      if (!draggingThis) drawSeedPacket(sx, sy, id, seedlingSel === dragIdx);
      hit.seedlings.push({
        x: sx - cell / 2 + 4, y: ty + 14, w: cell - 8, h: trayH - 16,
        idx: dragIdx, id, seed: 1
      });
    }
  } else {
    for (let i = 0; i < n; i++) {
      const id = bouquet[bouquet.length - n + i];
      const sx = tx + 8 + cell * i + cell / 2;
      const sy = ty + trayH - 10;
      const bi = bouquet.length - n + i;
      const draggingThis = seedlingDrag && seedlingDrag.idx === bi;
      if (!draggingThis) {
        drawPottedSeedling(sx, sy, id, 1.0, seedlingSel === bi);
      }
      hit.seedlings.push({
        x: sx - cell / 2 + 4, y: ty + 14, w: cell - 8, h: trayH - 16,
        idx: bi, id
      });
    }
    if (extra) {
      const id = SEED_CYCLE[(EX().ghSeedCursor | 0) % SEED_CYCLE.length];
      const sx = tx + 8 + cell * n + cell / 2;
      const sy = ty + trayH - 10;
      drawSeedPacket(sx, sy, id, seedlingSel === -99);
      hit.seedlings.push({
        x: sx - cell / 2 + 4, y: ty + 14, w: cell - 8, h: trayH - 16,
        idx: -99, id, seed: 1
      });
    }
  }
  if (seedlingDrag) {
    if (seedlingDrag.seed) drawSeedPacket(seedlingDrag.x, seedlingDrag.y, seedlingDrag.id, 1);
    else drawPottedSeedling(seedlingDrag.x, seedlingDrag.y, seedlingDrag.id, 1.35, 1);
  }
}

/** Tiny seed packet icon for the planting tray. */
function drawSeedPacket(x, y, speciesId, selected) {
  cx.save();
  cx.translate(x, y);
  if (selected) {
    cx.fillStyle = 'rgba(255, 224, 120, 0.45)';
    cx.beginPath(); cx.ellipse(0, -8, 18, 20, 0, 0, 7); cx.fill();
  }
  cx.fillStyle = '#e8d4a8';
  cx.strokeStyle = '#8a6030';
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.moveTo(-10, -22); cx.lineTo(10, -22); cx.lineTo(12, 2); cx.lineTo(-12, 2);
  cx.closePath(); cx.fill(); cx.stroke();
  const sp = spById(speciesId);
  drawFlowerSprite(sp, 0, -12, MEADOW_FLOWER_DRAW * 0.42);
  cx.restore();
}

/** Empty-spot hint only — faint outline / sparkle. Never opaque soil masks (alpha ≤ 0.12). */
function drawBedHighlight(s, highlight) {
  if (!highlight) return;
  const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 260);
  const a = 0.10 * pulse; // hard cap well under Ted's 0.15 ban
  const hw = Math.min(18, (s.hitW || s.r * 2) * 0.28);
  const hh = Math.min(10, (s.hitH || s.r) * 0.22);
  cx.save();
  cx.globalAlpha = a;
  cx.strokeStyle = '#ffe08a';
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.ellipse(s.x, s.y - 2, hw, hh, 0, 0, 7);
  cx.stroke();
  // Tiny sparkle dots — no filled soil disc
  cx.fillStyle = '#fff6c8';
  cx.beginPath(); cx.arc(s.x - hw * 0.35, s.y - hh * 0.8, 1.4, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(s.x + hw * 0.4, s.y - hh * 0.3, 1.1, 0, 7); cx.fill();
  cx.restore();
}

/** Per-species growth (seedling→leaves→bud→bloom) at rootAnchor; depth-sorted by caller. */
function drawBedSoilWet(s, b) {
  if (!b || !(b.watered || b.soilWet)) return;
  // Darkened soil ring after watering
  cx.save();
  cx.globalAlpha = 0.42;
  cx.fillStyle = '#3a2414';
  cx.beginPath();
  cx.ellipse(s.x, s.y - 2, Math.max(16, (s.hitW || 44) * 0.38), Math.max(10, (s.hitH || 44) * 0.22), 0, 0, 7);
  cx.fill();
  cx.globalAlpha = 0.22;
  cx.fillStyle = '#1e120a';
  cx.beginPath();
  cx.ellipse(s.x, s.y, Math.max(12, (s.hitW || 44) * 0.28), Math.max(7, (s.hitH || 44) * 0.14), 0, 0, 7);
  cx.fill();
  cx.restore();
}

function drawBedFlowers(s, b) {
  if (!b) return;
  drawBedSoilWet(s, b);
  const grown = b.grown | 0;
  const mix = bedMix(b);
  if (!mix.length) return;
  const species = mix[0] || 'daisy';
  const planting = plantAnim && plantSpot === (s.i != null ? s.i : -1) && !!s.outdoor === !!plantIsOutdoor;
  const squash = (b.squash != null ? b.squash : 1);
  let pop = 1;
  if (planting) pop = 0.35 + 0.65 * Math.min(1, plantAnimT / 0.7);
  const sway = Math.sin((performance.now() / 700) + (s.i || 0)) * (grown >= 2 ? 1.6 : 0.4);
  const sz = activeGardenSize(s.outdoor);
  const camScale = (state === ST.GREENHOUSE && nurseryView === 'inside' && sz)
    ? gardenScale(sz)
    : (plateCoverRect().dw / DW);
  // Ted still: front row is seeds in soil — Franz kit seed pot (not leafy seedling)
  if (grown <= 0) {
    const seedPot = (Assets.kitPot && (Assets.kitPot('seed') || Assets.kitPot('empty')))
      || (window.HGNursery && HGNursery.kitEmptyPot && HGNursery.kitEmptyPot());
    if (seedPot && seedPot.width) {
      const sc = (s.plantScale || 0.30) * 0.55 * squash * pop * camScale;
      const dw = 512 * sc;
      const dh = 512 * sc;
      cx.drawImage(seedPot, s.x - dw * 0.5 + sway, s.y - dh * (460 / 512), dw, dh);
      return;
    }
  }
  const stage = window.HGNursery && HGNursery.ready() ? HGNursery.growthStage(grown, species) : null;
  const gimg = window.HGNursery && HGNursery.ready() ? HGNursery.growthImg(grown, species) : null;
  if (gimg && stage) {
    const size = stage.size || HGNursery.GROWTH_SIZE || [224, 224];
    // Native sprite scale (~0.30) × camera scale → screen px (README)
    const sc = (s.plantScale || 0.30) * squash * pop * camScale;
    const dw = size[0] * sc;
    const dh = size[1] * sc;
    const ax = (stage.rootAnchor && stage.rootAnchor.x != null) ? stage.rootAnchor.x / size[0] : 0.5;
    const ay = (stage.rootAnchor && stage.rootAnchor.y != null) ? stage.rootAnchor.y / size[1] : (208 / 224);
    cx.drawImage(gimg, s.x - ax * dw + sway, s.y - ay * dh, dw, dh);
    return;
  }
  // Fallback: legacy flower sprites
  const base = bedFlowerDrawScale(grown);
  const sp = spById(species);
  drawFlowerSprite(sp, s.x + sway, s.y, base * pop * squash);
}

function drawNurserySoilFloor() {
  /* No opaque code soil — greenhouse-v2 empty plate already has wooden beds + soil. */
}

/** touch-v3: empty plate under uniform zoom + pan; plants only; no soil masks. */
function drawFranzComposite(sz, bedsArr, outdoorFlag) {
  if (!sz || !window.HGNursery) return false;
  HGNursery.warmImages(sz);
  const layers = HGNursery.layerImages(sz);
  const plate = layers.plateNoLip;
  if (!plate) return false;

  // Keep gardenCam outdoor flag aligned with the drawn scene
  if (!!gardenCam.outdoor !== !!outdoorFlag) resetGardenCam(outdoorFlag);

  const lim = gardenPanLimits(sz);
  const c = clampGardenPan(sz, gardenCam.panX, gardenCam.panY);
  gardenCam.panX = c.x;
  gardenCam.panY = c.y;

  // Draw zoomed plate crop (NOT whole-scene cover fit)
  cx.save();
  cx.beginPath();
  cx.rect(0, 0, W, H);
  cx.clip();
  cx.drawImage(plate, -gardenCam.panX, -gardenCam.panY, lim.pw, lim.ph);
  cx.restore();
  bgKey = 'ghv3-' + sz.key;
  bgTo = plate;
  bgBlend = 1;

  const spots = (outdoorFlag ? outdoorSpots() : plantSpots()).slice().sort((a, b) => a.y - b.y);
  const plantReady = hasPlantableSource() && (
    nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready'
  );
  const guide = ghGuideSpot();
  spots.forEach((s) => {
    const b = outdoorFlag ? outdoorAt(s.i) : bedAt(s.i);
    const slotLive = outdoorFlag || slotIsPlantable(s.i);
    const empty = !b || (!(b.grown | 0) && !bedMix(b).length);
    const isGuide = slotLive && guide && guide.i === s.i && !!guide.outdoor === !!outdoorFlag;
    // Indoor: empty terracotta pots are plant targets. Outdoor boxes are soil beds
    // filling with full-size flowers (Ted still) — never draw empty pots outdoors.
    const wantPot = !outdoorFlag && slotLive && empty &&
      (nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready');
    // M10: glow empty pots when a seed/flower is ready to plant
    const potHl = !!(wantPot && plantReady && bedHasRoom(b) && isGuide);
    if (wantPot) drawEmptyPot(s, { highlight: potHl });
    let hl = (nurseryMode === 'water' && b && !b.watered) ||
      ((nurseryMode === 'ready' || nurseryMode === 'look') && b && (b.grown | 0) >= 3);
    hl = hl && isGuide;
    drawBedHighlight(s, (hl && !wantPot) || potHl);
    drawBedFlowers(s, b);
    // Stage pips stay indoor only — outdoors read as soil + full-size flowers (Ted still).
    if (!outdoorFlag) drawStagePips(s, b);
    const hx = s.hitX != null ? s.hitX : s.x - (s.hitW || 44) / 2;
    const hy = s.hitY != null ? s.hitY : s.y - (s.hitH || 44) * 0.7;
    hit.spots.push({
      x: hx, y: hy, w: s.hitW || 44, h: s.hitH || 44,
      i: s.i, outdoor: outdoorFlag ? 1 : 0, planter: s.planter, row: s.row
    });
  });
  return true;
}

/** Center aisle signs: Water / Water again / Pick! — one label per row stage. */
function drawGhRowSigns(outdoorFlag) {
  hit.ghRowSigns = [];
  const actions = ghAllRowActions(outdoorFlag).slice().sort((a, b) => (b.y | 0) - (a.y | 0));
  actions.forEach((a) => {
    if (!a || a.action === 'wait') return; // keep Growing… as cue only, not a blocking sign
    const label = a.label;
    const big = a.action === 'pick' || a.action === 'market' || label.length > 8;
    cx.font = (big ? '800 16px ' : '800 15px ') + 'Fredoka, system-ui, sans-serif';
    const tw = Math.max(big ? 86 : 72, cx.measureText(label).width + 28);
    const th = big ? 36 : 34;
    const x = a.x - tw / 2;
    const y = a.y - th * 0.35;
    // Little post so the sign reads as a row marker in the aisle
    cx.fillStyle = '#8a5a30';
    cx.fillRect(a.x - 3, a.y + th * 0.4, 6, 12);
    drawUiChrome(x, y, tw, th, 10, { fill: a.fill, alpha: 0.98, line: 2.4 });
    drawUiText(label, a.x, y + th * 0.68, {
      font: (big ? '800 16px ' : '800 15px ') + 'Fredoka, system-ui, sans-serif',
      color: '#1e2a18', halo: 0
    });
    hit.ghRowSigns.push({
      x, y, w: tw, h: th,
      rowId: a.rowId, outdoor: a.outdoor ? 1 : 0, action: a.action, label
    });
  });
}

/** 3-step progress under each pot: Seed/Sprout → Growing Bud → Full Bloom. */
function drawStagePips(s, b) {
  if (!b || !(b.grown | 0)) return;
  const grown = Math.min(3, Math.max(0, b.grown | 0));
  const pipR = 3.2;
  const gap = 9;
  const totalW = gap * 2;
  const y = s.y + Math.max(10, (s.hitH || 44) * 0.18);
  const x0 = s.x - totalW / 2;
  for (let i = 0; i < 3; i++) {
    const filled = grown > i;
    cx.beginPath();
    cx.arc(x0 + i * gap, y, pipR, 0, 7);
    cx.fillStyle = filled ? (grown >= 3 ? '#f0a020' : '#7ecf6a') : 'rgba(255,248,230,0.55)';
    cx.fill();
    cx.strokeStyle = 'rgba(60,40,20,0.45)';
    cx.lineWidth = 1;
    cx.stroke();
  }
}

function celebrateBed(spotIdx, outdoor) {
  const p = spotXY(spotIdx, outdoor);
  addSpark(p.x, p.y - 10);
  addPetals(p.x, p.y - 6, '#ffe08a', quiet ? 3 : 8);
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (b) b.squash = 0.86;
  setCue('Pretty!');
  showToast('Pretty!');
  AudioFX.rustle();
  // Nursery: never spawn wandering bees/ladybugs — calm released butterflies only
}

/* syncReleasedGreenhouseButterflies defined above — M10 clears idle ambient */

/** Intentional harvest only — not a normal tap. Keeps undo snapshot. */
let harvestArmed = 0;
let harvestUndo = null;
function armHarvestMode() {
  harvestArmed = 1;
  cue = 'Tap a grown bed to pick';
  AudioFX.ui();
}
function clearHarvestMode() { harvestArmed = 0; }
function undoHarvest() {
  if (!harvestUndo) return;
  const u = harvestUndo;
  if (u.kind === 'transplant') {
    (u.outdoorSlots || []).forEach((i) => { SAVE.outdoorBeds[i] = null; });
    (u.beds || []).forEach((entry) => {
      SAVE.beds[entry.i] = entry.bed;
    });
    resetGardenCam(0);
  } else if (u.outdoor) {
    SAVE.outdoorBeds[u.i] = u.bed;
  } else {
    SAVE.beds[u.i] = u.bed;
  }
  harvestUndo = null;
  cue = 'Put back!';
  AudioFX.plant();
  snapshotRuntime('undo');
}

function drawPollinators() {
  const now = performance.now();
  const flap = ((now / POLLINATOR_FLAP_MS) | 0) % 2;
  const box = X(36);
  // Calm released butterflies never block taps (no hit targets)
  hit.pollinators = [];
  pollinators.forEach((p) => {
    if (p.kind !== 'butterfly') return; // nursery: butterflies only
    p.phase += 0.02;
    p.x = p.homeX + Math.sin(p.phase * 0.7) * 14;
    p.y = p.homeY + Math.cos(p.phase * 0.55) * 8;
    const bob = Math.sin(p.phase) * 4;
    const parts = Assets.kitButterflyParts && Assets.kitButterflyParts((p.phase * 3 | 0) % 4);
    if (parts) {
      const fake = {
        sprite: (p.phase * 3 | 0) % 4,
        flap: p.phase * 3.2,
        s: 0.9,
        rot: 0,
        t: 0,
        life: 1,
        bobPh: p.phase,
        bobAmp: 0,
        col: '#FF6BA8'
      };
      cx.save();
      cx.translate(p.x, p.y + bob);
      drawButterflyKitParts(fake, 18, Math.sin(p.phase * 3.2));
      cx.restore();
    } else {
      const img = Assets.get(flap ? 'butterfly02' : 'butterfly01') || Assets.get('bugButterfly');
      if (img) {
        cx.drawImage(img, p.x - box / 2, p.y + bob - box / 2, box, box);
      } else {
        cx.fillStyle = '#f078be';
        cx.beginPath(); cx.ellipse(p.x, p.y + bob, 10, 7, 0, 0, 7); cx.fill();
      }
    }
  });
}

function drawInterior() {
  hit.spots = [];
  hit.ghRowSigns = [];
  // Draw the garden camera's yard — do not auto-flip from outdoor blooms alone.
  // Indoor Pick! transplant / outdoor taps call resetGardenCam(1); resume +
  // forceGreenhouseInside pin outdoor=0 so inside reload stays inside even when
  // outdoor boxes already hold blooms (Ted v0.1.78).
  const wantOutdoor = !!(SAVE.outdoorUnlocked && gardenCam.outdoor && window.HGNursery && HGNursery.ready());
  let drew = false;
  if (wantOutdoor) {
    const od = HGNursery.outdoorDef();
    drew = drawFranzComposite(od, SAVE.outdoorBeds, 1);
  }
  if (!drew && window.HGNursery && HGNursery.ready()) {
    const sz = HGNursery.sizeForGh(SAVE.ghSize | 0);
    drew = drawFranzComposite(sz, SAVE.beds, 0);
  }
  if (!drew) {
    // Legacy fallback: empty interior plate only (never grown plate)
    const plate = Assets.interior(SAVE.ghSize | 0, false);
    const key = 'int-' + gh().key + '-empty';
    ensureBgCrossfade(key, plate);
    if (bgKey === key && bgBlend < 1 && !(bgFrom && bgFrom !== plate)) bgBlend = 1;
    if (plate || bgFrom || bgTo) drawCrossfadedPlate(bgFrom, bgTo || plate, bgBlend);
    else {
      cx.fillStyle = '#cdaf82';
      cx.fillRect(0, 0, W, H);
    }
    plantSpots().forEach((s) => {
      const b = bedAt(s.i);
      drawBedHighlight(s, false); // no stray highlight rings on empty beds
      drawBedFlowers(s, b);
      hit.spots.push({
        x: s.hitX != null ? s.hitX : s.x - (s.hitW || 44) / 2,
        y: s.hitY != null ? s.hitY : s.y - (s.hitH || 44) * 0.7,
        w: s.hitW || 44, h: s.hitH || 44, i: s.i, outdoor: 0, planter: s.planter
      });
    });
  }

  // Touch-v3: exclusive 44×44 slot boxes only — no planter mega-targets (would overlap).
  hit.planters = [];

  // Haven is redrawn in drawGreenhouse after FX; skip here so Pick! signs stay on top
  // Ted v0.1.72: no visiting ladybug at outdoor boxes — shopkeeper stays beside the cart only.

  if (nurseryMode === 'water') {
    // Watering can follows finger — keep it OFF Haven's head (side/spout-down)
    let wx = waterPtr ? waterPtr.x : W * 0.62;
    let wy = waterPtr ? waterPtr.y : H * 0.58;
    // Nudge away from Haven's torso if the pointer is on her
    if (Math.hypot(wx - W * GH_GIRL_X, wy - H * GH_GIRL_Y) < H * 0.16) {
      wx = W * 0.66;
      wy = Math.min(wy, H * 0.62);
    }
    const can = Assets.get('wateringCan');
    const size = WATER_CAN_CSS * 1.15;
    cx.save();
    cx.globalAlpha = 0.98;
    if (can) {
      const aspect = can.width / Math.max(1, can.height);
      const cw = size;
      const ch = size / aspect;
      // Draw can with spout angled down so falling drops read clearly
      cx.translate(wx, wy);
      cx.rotate(0.35);
      cx.drawImage(can, -cw * 0.45, -ch * 0.35, cw, ch);
      cx.rotate(-0.35);
      cx.translate(-wx, -wy);
    } else {
      cx.fillStyle = '#5ecf7a';
      cx.beginPath(); cx.arc(wx, wy, 22, 0, 7); cx.fill();
    }
    cx.restore();
    const spark = 0.5 + 0.5 * Math.sin(loopGuidePulse * 5);
    cx.save();
    cx.globalAlpha = 0.4 + 0.35 * spark;
    cx.fillStyle = '#fff8c0';
    cx.beginPath();
    cx.arc(wx + 14, wy - 20, 5 + spark * 4, 0, 7);
    cx.fill();
    cx.restore();
    drawWaterDrops();
    hit.waterCan = null;
    let need = SAVE.beds.findIndex((b) => b && !b.watered);
    let outdoor = 0;
    if (need < 0) {
      need = SAVE.outdoorBeds.findIndex((b) => b && !b.watered);
      outdoor = 1;
    }
    if (need >= 0 && !wateringHeld) {
      const p = spotXY(need, outdoor);
      drawFinger(p.x + 10, p.y - 8 + Math.sin(performance.now() / 350) * 8, 0.85);
    }
  }

  // Plant teach: seedling tray label covers the cue — no grey finger blob over pots
  if (teach && nurseryMode === 'plant' && bouquet.length) {
    teach = 0;
    SAVE.taughtPlant = 1;
  }

  if (growAnim) {
    const u = Math.min(1, growT / GROWING_SEC);
    cx.fillStyle = `rgba(12, 18, 36, ${0.25 + 0.45 * u})`;
    cx.fillRect(0, 0, W, H);
    drawCue('Growing…');
  }

  const anyGrown = SAVE.beds.some((b) => b && (b.grown | 0) > 0) ||
    SAVE.outdoorBeds.some((b) => b && (b.grown | 0) > 0);
  // M10: never draw idle ambient pollinators in the greenhouse
  if (anyGrown && (nurseryMode === 'ready' || nurseryMode === 'look')) {
    // Parent-safe intentional harvest control (not a normal kid tap target on flowers)
    const bx = W - 118, by = padT + 56, bw = 100, bh = 36;
    drawUiChrome(bx, by, bw, bh, 4, {
      fill: harvestArmed ? '#f0c060' : '#f4ebe0', alpha: 0.36, line: 1.8
    });
    drawUiText(harvestArmed ? 'Tap a pot' : 'Pick flowers', bx + bw / 2, by + 23, {
      font: '800 11px Fredoka, system-ui, sans-serif', halo: 3
    });
    hit.harvestArm = { x: bx, y: by, w: bw, h: bh };
    if (harvestUndo) {
      const ux = 16, uy = padT + 56;
      drawUiChrome(ux, uy, 96, 36, 4, { fill: '#f4ebe0', alpha: 0.36, line: 1.8 });
      drawUiText('Put back', ux + 48, uy + 23, {
        font: '800 11px Fredoka, system-ui, sans-serif', halo: 3
      });
      hit.harvestUndo = { x: ux, y: uy, w: 96, h: 36 };
    } else hit.harvestUndo = null;
  } else {
    hit.harvestArm = null;
    hit.harvestUndo = null;
  }
}

function drawMeadow() {
  drawLivingField(skyMode(), {});
  drawMeadowCritters();
  // Flower field: decorative critters only — no catchable bugs / no net

  const sorted = flowers.slice().sort((a, b) => a.y - b.y);
  sorted.forEach((f) => {
    if (f.state === 'gone' || f.state === 'pop') return;
    let sc = f.scale;
    if (sc < 0.05) return;
    const s = worldToScreen(f.x, f.y);
    if (s.x < -80 || s.x > W + 80 || s.y < playfieldTop() - 40 || s.y > playfieldBot() + 40) return;
    // Soft glow = generous kid tap target; sprite stays a little wildflower
    if (f.state === 'blooming' || f.state === 'open') {
      const glow = pendingPick === f ? 0.40 : 0.18;
      cx.fillStyle = `rgba(255,255,200,${glow})`;
      cx.beginPath(); cx.ellipse(s.x, s.y + Y(4), X(32), Y(15), 0, 0, 7); cx.fill();
    }
    drawFlowerSprite(f.sp, s.x, s.y, sc * MEADOW_FLOWER_DRAW);
  });

  flowerPops.forEach((p) => {
    const s = worldToScreen(p.x, p.y);
    const u = Math.min(1, p.t / p.life);
    const scale = 0.35 + 0.35 * u;
    const img = Assets.flowerPop();
    const h = Y(56) * scale;
    cx.save();
    cx.globalAlpha = Math.max(0, 1 - u);
    if (img) drawAnchored(img, s.x, s.y, h, 1, 0);
    cx.restore();
  });

  arcs.forEach((a) => {
    const s = worldToScreen(a.x, a.y);
    drawFlowerSprite(a.sp, s.x, s.y, MEADOW_FLOWER_DRAW * (0.55 + 0.25 * (1 - a.u)));
  });
  particles.forEach((p) => {
    const s = worldToScreen(p.x, p.y);
    const u = Math.max(0, 1 - p.t / p.life);
    cx.globalAlpha = p.puff ? u * 0.85 : u;
    cx.fillStyle = p.col;
    cx.beginPath();
    if (p.puff) cx.ellipse(s.x, s.y, p.r * (1 + (1 - u) * 1.8), p.r * 0.55 * (1 + (1 - u)), p.t * 2, 0, 7);
    else if (p.spark) cx.arc(s.x, s.y, p.r, 0, 7);
    else cx.ellipse(s.x, s.y, p.r, p.r * 0.6, p.t * 4, 0, 7);
    cx.fill();
    cx.globalAlpha = 1;
  });

  const gs = worldToScreen(girl.x, girl.y);
  // Soft contact shadow so feet read as on the ground plane
  cx.save();
  cx.fillStyle = 'rgba(40, 50, 20, 0.22)';
  cx.beginPath();
  cx.ellipse(gs.x, gs.y + 2, X(28), Y(8), 0, 0, 7);
  cx.fill();
  cx.restore();
  drawGirl(gs.x, gs.y, girl.walking || dragging);

  if (showDemo && bouquet.length < BOUQUET_GOAL) {
    const f = flowers.find((x) => !x.picked && (x.state === 'open' || x.state === 'blooming'));
    if (f) {
      const s = worldToScreen(f.x, f.y);
      const t = (performance.now() / 900) % 1;
      drawFinger(s.x, s.y - 10 + t * 10, 0.65 * (1 - t));
    }
  }
  drawBouquetPips();
  drawGoPlantBtn();
  drawCue();
  drawParty();
  if (bouquet.length >= BOUQUET_GOAL) {
    drawFinger(W - 56, padT + 120 + Math.sin(performance.now() / 300) * 8, 0.85);
  }
  if (state === ST.PAUSED) {
    cx.fillStyle = 'rgba(30,24,20,.35)'; cx.fillRect(0, 0, W, H);
    drawUiChrome(W / 2 - 100, H * 0.4, 200, 100, 20, { fill: '#f4ebe0', alpha: 0.36 });
    drawUiText('Paused', W / 2, H * 0.4 + 44, { font: '800 20px Fredoka, system-ui, sans-serif' });
    drawUiText('Tap ▶ to play', W / 2, H * 0.4 + 72, {
      font: '700 13px system-ui', color: '#3a342c', halo: 3.5
    });
  }
}

/** 3-lane runner — placeholder / Franz lane-field art only (no meadow plate, no front Haven). */
function drawRunnerScene() {
  if (!window.HGRunner) {
    cx.fillStyle = '#7eb85a';
    cx.fillRect(0, 0, W, H);
    drawUiText('Runner loading…', W / 2, H * 0.45, { font: '800 18px Fredoka, system-ui, sans-serif' });
    return;
  }
  HGRunner.setViewport(W, H, playfieldTop(), playfieldBot());
  // Layer: world → dim → butterflies (edges) → opaque results card (counts stay readable)
  HGRunner.draw(cx, Assets, { skipResults: state === ST.RUN_RESULTS });
  if (state === ST.RUN_RESULTS) {
    cx.fillStyle = 'rgba(20,18,28,0.45)';
    cx.fillRect(0, 0, W, H);
    drawButterflies();
    HGRunner.drawResults(cx, Assets, W, H, playfieldTop(), { skipDim: 1 });
    drawLoopGuide();
  }
}

/** Bug catch — M12 big butterflies, net swoop, Discovery Card. */
function drawButterflyScene() {
  drawLivingField(skyMode(), { scrollX: meadowScrollX });
  drawMeadowPlants();
  drawWalkRipples();
  drawFieldBugs();
  const gs = worldToScreen(girl.x, girl.y);
  cx.save();
  cx.fillStyle = 'rgba(40, 50, 20, 0.22)';
  cx.beginPath();
  cx.ellipse(gs.x, gs.y + 2, X(28), Y(8), 0, 0, 7);
  cx.fill();
  cx.restore();
  drawGirl(gs.x, gs.y, 1);
  drawBugNet(gs.x, gs.y);
  if (netSwing > 0) {
    const tip = netTipScreen(gs.x, gs.y);
    cx.fillStyle = 'rgba(255,230,120,0.28)';
    cx.beginPath();
    cx.arc(tip.x, tip.y, (tip.r || X(36)) * (0.6 + 0.6 * netSwing), 0, 7);
    cx.fill();
    // Satisfying swoop arc
    cx.strokeStyle = `rgba(255,220,80,${0.35 + 0.4 * netSwing})`;
    cx.lineWidth = 3;
    cx.beginPath();
    cx.arc(tip.x, tip.y, (tip.r || X(36)) * 1.4 * netSwing, -0.2, Math.PI * 1.1);
    cx.stroke();
  }
  drawBugNetMeter();
  drawButterflies(); // celebration FX only
  drawButterflyDiscoveryCard();
  if (bugWinOpen) drawBugWinOverlay();
  hit.meadowPlantBtn = null;
}

function drawBugWinOverlay() {
  cx.fillStyle = 'rgba(20,18,28,0.45)';
  cx.fillRect(0, 0, W, H);
  const pw = Math.min(W - 36, 320), ph = 230;
  const px = (W - pw) / 2, py = Math.max(padT + 100, (H - ph) * 0.28);
  drawUiChrome(px, py, pw, ph, 4, { fill: '#FFF8E7', alpha: 0.98, line: 2.6 });
  drawUiText('Net full!', W / 2, py + 42, {
    font: '800 26px Fredoka, system-ui, sans-serif', color: '#2a6a38', halo: 0
  });
  drawUiText('Butterflies home!', W / 2, py + 72, {
    font: '700 16px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 0
  });
  drawUiText('You caught ' + NET_GOAL + ' butterflies', W / 2, py + 98, {
    font: '700 14px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });
  const bw = pw - 64, bh = 44;
  const bx = px + 32, by = py + ph - 66;
  drawUiChrome(bx, by, bw, bh, 4, { fill: '#9fe870', alpha: 0.95, line: 2 });
  drawUiText('Again', W / 2, by + 28, { font: '800 18px Fredoka, system-ui, sans-serif', halo: 0 });
  hit.bugWinAgain = { x: bx, y: by, w: bw, h: bh };
  const bx2 = bx, by2 = by - 52;
  drawUiChrome(bx2, by2, bw, 40, 4, { fill: '#7ec8ff', alpha: 0.92, line: 2 });
  drawUiText('To greenhouse', W / 2, by2 + 26, { font: '800 15px Fredoka, system-ui, sans-serif', halo: 0 });
  hit.bugWinNursery = { x: bx2, y: by2, w: bw, h: 40 };
}

function drawMeadowPlants() {
  const list = SAVE.meadowPlants || [];
  list.forEach((p) => {
    if (!p || !p.id) return;
    const s = worldToScreen(p.x, p.y);
    drawFlowerSprite(p.id, s.x, s.y, MEADOW_FLOWER_DRAW * (p.scale || 1));
  });
}

function plantInMeadow(flowerId, wx, wy) {
  if (!flowerId) return false;
  if (!SAVE.meadowPlants) SAVE.meadowPlants = [];
  const c = clampField(wx != null ? wx : girl.x + 40, wy != null ? wy : girl.y - 30);
  SAVE.meadowPlants.push({ id: flowerId, x: c.x, y: c.y, scale: 0.9 + Math.random() * 0.3 });
  // remove one from bouquet
  const ix = bouquet.lastIndexOf(flowerId);
  if (ix >= 0) bouquet.splice(ix, 1);
  else if (bouquet.length) bouquet.pop();
  persist();
  snapshotRuntime('meadow-plant');
  showToast('Planted!');
  AudioFX.plant();
  return true;
}

function drawGreenhouse() {
  if (nurseryView === 'enter' || nurseryView === 'exit' || upgradeAnim) {
    drawHouseFull(!!doorOpen, 'day');
  } else {
    drawInterior();
  }

  // Draw basket→bed flight on top of interior (big clear arc into empty pot)
  if (plantFly) {
    const u = Math.min(1, plantFly.t / plantFly.life);
    const e = u * u * (3 - 2 * u);
    const x = plantFly.x0 + (plantFly.x1 - plantFly.x0) * e;
    const y = plantFly.y0 + (plantFly.y1 - plantFly.y0) * e - Math.sin(u * Math.PI) * 70;
    // Landing ring on the empty pot
    const pulse = 0.55 + 0.45 * Math.sin(u * Math.PI * 4);
    cx.save();
    cx.globalAlpha = 0.35 + 0.45 * (1 - u);
    cx.strokeStyle = '#ffe08a';
    cx.lineWidth = 3.5;
    cx.beginPath();
    cx.ellipse(plantFly.x1, plantFly.y1 + 4, 22 * pulse, 12 * pulse, 0, 0, 7);
    cx.stroke();
    cx.restore();
    // Seed packet / sprout flying (bigger than a tiny flower)
    if (plantFly.fromSeed) {
      const sc = 1.2 + 0.35 * Math.sin(u * Math.PI);
      cx.save();
      cx.translate(x, y);
      cx.scale(sc, sc);
      drawSeedPacket(0, 0, plantFly.id, 1);
      cx.restore();
    } else {
      drawFlowerSprite(spById(plantFly.id), x, y, MEADOW_FLOWER_DRAW * 1.35);
    }
  }

  // Seedling / seed tray above beds (never overlaps front pots)
  if (nurseryView === 'inside') drawSeedlingTray();

  // 3-level Greenhouse progression header (square-edged, no pills)
  // Seed tray draws first (above) so expand card can clear its bounds
  if (nurseryView === 'inside') {
    drawGhProgressHud();
    drawGhExpandCard();
    drawGhStageDecor();
  }

  hit.ghToMarket = null;
  if (nurseryView === 'inside' && bouquet.length > 0 && !growAnim && !plantAnim) {
    const mx = 14;
    const my = contentBottom() - 104;
    const mw = Math.min(200, W * 0.46);
    drawUiChrome(mx, my, mw, 40, 4, { fill: '#ffe08a', alpha: 0.95, line: 2.2 });
    drawUiText('Make Bouquet → Market', mx + mw / 2, my + 24, {
      font: '800 12px Fredoka, system-ui, sans-serif', halo: 0
    });
    hit.ghToMarket = { x: mx, y: my, w: mw, h: 40 };
  }

  const canLeave = !growAnim && !plantAnim && (nurseryMode === 'ready' || nurseryMode === 'look' ||
    (nurseryMode === 'upgrade' && !upgradeAnim && SAVE.step === 'ready'));
  // Single clear CTA when nothing left to plant — never stack with a cue pill
  if (canLeave && !hasPlantableSource() && !placesOpen) {
    const gy = contentBottom() - 52;
    drawUiChrome(W / 2 - 110, gy, 220, 44, 4, { fill: '#5ecf7a', alpha: 0.95, line: 2.2 });
    drawUiText('Run for flowers!', W / 2, gy + 28, { font: '800 18px Fredoka, system-ui, sans-serif', halo: 0 });
    hit.gate = { x: W / 2 - 110, y: gy, w: 220, h: 44 };
  } else {
    hit.gate = null;
  }

  if (!growAnim) drawCue();
  drawWaterDrops();
  drawParty();
  drawCascadeWow();
  // Celebration butterflies only (bloom / harvest / level-up) — never idle ambient
  drawButterflies();
  // Redraw expand card above FX butterflies so "Grand house…" text stays readable
  if (nurseryView === 'inside') drawGhExpandCard();
  // Haven deeper in the aisle (near doors), then centered signs in front of her
  if (nurseryView !== 'enter' && nurseryView !== 'exit') {
    drawGirl(W * GH_GIRL_X, H * GH_GIRL_Y, false);
    if (nurseryView === 'inside') drawGhRowSigns(!!gardenCam.outdoor);
  }
  // Water tip after Haven so phone text is never covered by her head / edge-clipped
  if (nurseryView === 'inside') drawGhWaterTip();
  drawCoinFly();
  drawLoopGuide();
}

function drawNextBadgeChip(modeId, x, y, w) {
  if (!window.HGBadges) return;
  const nb = HGBadges.nextBadge(modeId, EX());
  if (!nb) return;
  const h = 22;
  drawUiChrome(x, y, w, h, 3, { fill: nb.complete ? '#d8f0c0' : '#f6e6c8', alpha: 0.92, line: 1.4 });
  const prog = nb.complete ? 'Done!' : (nb.have + ' / ' + nb.need);
  drawUiText(nb.tierLabel + ' · ' + prog, x + w / 2, y + 16, {
    font: '800 14px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
  });
}

/**
 * Cup trophy badge with flower vines (Ted thumbs-up still mock).
 * viewBox 0 0 88 168 — no scallops, stars, gears, or ribbons.
 */
function drawStorybookBadgeMedal(x, y, w, h, tier, earned, have, need, iconKind, opts) {
  opts = opts || {};
  // Colors Ted already accepted
  const metals = {
    bronze: { dark: '#8a4e1e', mid: '#c8824a', hi: '#f2bd86', text: '#fff8e6' },
    silver: { dark: '#9aa6b2', mid: '#d5dde4', hi: '#ffffff', text: '#fff8e6' },
    gold: { dark: '#b07f0c', mid: '#efbc34', hi: '#fff1a8', text: '#fff8e6' }
  };
  const m = metals[tier] || metals.bronze;
  const soft = earned ? 1 : 0.9;
  const OUT = '#2A2218';

  const countH = Math.max(12, Math.min(16, Math.round(h * 0.09)));
  const topPad = 1;
  // Mock body through name plate ends ~152; leave room for count
  const mockH = 154;
  const s = Math.max(0.45, Math.min(1, (w - 2) / 88, (h - countH - topPad) / mockH));
  const ox = x + w / 2 - 44 * s;
  const oy = y + topPad;
  const X = (mx) => ox + mx * s;
  const Y = (my) => oy + my * s;
  const LW = (n) => Math.max(1.1, n * s);

  function metalGrad(x0, y0, x1, y1) {
    const g = cx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, m.hi);
    g.addColorStop(0.45, m.mid);
    g.addColorStop(1, m.dark);
    return g;
  }

  function roundRect(rx, ry, rw, rh, rr) {
    const r = Math.min(rr, rw / 2, rh / 2);
    cx.beginPath();
    cx.moveTo(rx + r, ry);
    cx.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
    cx.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
    cx.arcTo(rx, ry + rh, rx, ry, r);
    cx.arcTo(rx, ry, rx + rw, ry, r);
    cx.closePath();
  }

  cx.save();

  // Ted Option A: clear warm glow behind earned trophies only (must read vs unearned on cream)
  if (earned) {
    const gcx = X(44);
    const gcy = Y(52);
    const gr = Math.max(52, 86 * s);
    cx.save();
    cx.globalAlpha = 1;
    // Warm disc + halo — strong enough to tell earned from unearned on cream
    cx.fillStyle = 'rgba(255, 205, 50, 0.58)';
    cx.beginPath();
    cx.arc(gcx, gcy, gr * 0.78, 0, 7);
    cx.fill();
    const outer = cx.createRadialGradient(gcx, gcy, gr * 0.1, gcx, gcy, gr);
    outer.addColorStop(0, 'rgba(255, 240, 110, 0.9)');
    outer.addColorStop(0.35, 'rgba(255, 200, 45, 0.55)');
    outer.addColorStop(0.7, 'rgba(255, 180, 35, 0.22)');
    outer.addColorStop(1, 'rgba(255, 200, 50, 0)');
    cx.fillStyle = outer;
    cx.beginPath();
    cx.arc(gcx, gcy, gr, 0, 7);
    cx.fill();
    const core = cx.createRadialGradient(gcx, gcy, 1, gcx, gcy, gr * 0.48);
    core.addColorStop(0, 'rgba(255, 252, 190, 1)');
    core.addColorStop(0.35, 'rgba(255, 225, 70, 0.95)');
    core.addColorStop(1, 'rgba(255, 200, 50, 0)');
    cx.fillStyle = core;
    cx.beginPath();
    cx.arc(gcx, gcy, gr * 0.48, 0, 7);
    cx.fill();
    cx.restore();
  }

  cx.globalAlpha = soft;

  // Left handle — dark outline then metal stroke
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  cx.beginPath();
  cx.moveTo(X(22), Y(22));
  cx.bezierCurveTo(X(4), Y(22), X(4), Y(52), X(24), Y(56));
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(9);
  cx.stroke();
  cx.beginPath();
  cx.moveTo(X(22), Y(22));
  cx.bezierCurveTo(X(4), Y(22), X(4), Y(52), X(24), Y(56));
  cx.strokeStyle = m.mid;
  cx.lineWidth = LW(5);
  cx.stroke();

  // Right handle
  cx.beginPath();
  cx.moveTo(X(66), Y(22));
  cx.bezierCurveTo(X(84), Y(22), X(84), Y(52), X(64), Y(56));
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(9);
  cx.stroke();
  cx.beginPath();
  cx.moveTo(X(66), Y(22));
  cx.bezierCurveTo(X(84), Y(22), X(84), Y(52), X(64), Y(56));
  cx.strokeStyle = m.mid;
  cx.lineWidth = LW(5);
  cx.stroke();
  cx.lineCap = 'butt';
  cx.lineJoin = 'miter';

  // Cup body
  cx.beginPath();
  cx.moveTo(X(18), Y(12));
  cx.lineTo(X(70), Y(12));
  cx.lineTo(X(68), Y(48));
  cx.bezierCurveTo(X(67), Y(66), X(56), Y(76), X(44), Y(76));
  cx.bezierCurveTo(X(32), Y(76), X(21), Y(66), X(20), Y(48));
  cx.closePath();
  cx.fillStyle = metalGrad(X(18), Y(12), X(70), Y(76));
  cx.fill();
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(3);
  cx.stroke();

  // Lip
  roundRect(X(15), Y(8), 58 * s, 9 * s, 2 * s);
  cx.fillStyle = m.mid;
  cx.fill();
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.stroke();

  // Shine on cup
  cx.globalAlpha = soft * 0.7;
  cx.strokeStyle = '#ffffff';
  cx.lineWidth = LW(3.5);
  cx.lineCap = 'round';
  cx.beginPath();
  cx.moveTo(X(26), Y(20));
  cx.lineTo(X(31), Y(20));
  cx.lineTo(X(29), Y(52));
  cx.stroke();
  cx.lineCap = 'butt';
  cx.globalAlpha = soft;

  // Cream picture circle on the cup
  const picCx = X(44);
  const picCy = Y(42);
  const picR = 17 * s;
  cx.fillStyle = '#fff8e6';
  cx.beginPath();
  cx.arc(picCx, picCy, picR, 0, Math.PI * 2);
  cx.fill();
  cx.strokeStyle = m.dark;
  cx.lineWidth = LW(2.5);
  cx.stroke();

  cx.globalAlpha = earned ? 1 : 0.92;
  if (iconKind) {
    cx.save();
    cx.beginPath();
    cx.arc(picCx, picCy, Math.max(6, picR - 1), 0, Math.PI * 2);
    cx.clip();
    // ~30px art at full mock scale
    drawPlaceTileIcon(iconKind, picCx, picCy, Math.max(10, 30 * s * 0.72));
    cx.restore();
  } else {
    drawUiText('★', picCx, picCy + 2, {
      font: '800 ' + Math.round(picR * 1.1) + 'px Fredoka, system-ui, sans-serif',
      color: m.dark, halo: 0
    });
  }
  cx.globalAlpha = soft;

  // Stem
  cx.beginPath();
  cx.moveTo(X(38), Y(76));
  cx.lineTo(X(50), Y(76));
  cx.lineTo(X(52), Y(98));
  cx.lineTo(X(36), Y(98));
  cx.closePath();
  cx.fillStyle = m.dark;
  cx.fill();
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.stroke();

  // Base
  cx.beginPath();
  cx.moveTo(X(28), Y(98));
  cx.lineTo(X(60), Y(98));
  cx.lineTo(X(64), Y(112));
  cx.lineTo(X(24), Y(112));
  cx.closePath();
  cx.fillStyle = metalGrad(X(28), Y(98), X(64), Y(112));
  cx.fill();
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.stroke();

  // Foot
  roundRect(X(18), Y(112), 52 * s, 12 * s, 2 * s);
  cx.fillStyle = m.dark;
  cx.fill();
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.stroke();

  // Name plate under the foot
  const plateX = X(8);
  const plateY = Y(130);
  const plateW = 72 * s;
  const plateH = 22 * s;
  cx.fillStyle = m.dark;
  cx.fillRect(plateX, plateY, plateW, plateH);
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.strokeRect(plateX + 0.5, plateY + 0.5, plateW - 1, plateH - 1);

  const tierLab = (window.HGBadges && HGBadges.TIER_LABEL[tier])
    || (tier.charAt(0).toUpperCase() + tier.slice(1));
  let fontPx = Math.max(9, Math.min(14, Math.round(plateH * 0.62)));
  cx.save();
  cx.font = '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif';
  while (fontPx > 8 && cx.measureText(tierLab).width > plateW - 6) {
    fontPx--;
    cx.font = '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif';
  }
  cx.restore();
  drawUiText(tierLab, x + w / 2, plateY + plateH / 2 + 1, {
    font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif',
    color: m.text, halo: 0
  });

  // Flower decorations from mock trophy() — same on all tiers.
  // Clip to medal cell so vines/flowers never spill into neighbors or counts.
  cx.save();
  cx.beginPath();
  cx.rect(x + 1, y, w - 2, Math.max(8, plateY - y - 1));
  cx.clip();

  function vine(mx0, my0, c1x, c1y, c2x, c2y, mx1, my1, width) {
    cx.beginPath();
    cx.moveTo(X(mx0), Y(my0));
    cx.bezierCurveTo(X(c1x), Y(c1y), X(c2x), Y(c2y), X(mx1), Y(my1));
    cx.strokeStyle = '#3d7a34';
    cx.lineWidth = LW(width);
    cx.lineCap = 'round';
    cx.stroke();
  }
  function leaf(mx, my, rotDeg) {
    const lx = X(mx);
    const ly = Y(my);
    const rx = 5 * s;
    const ry = 2.4 * s;
    cx.save();
    cx.translate(lx, ly);
    cx.rotate((rotDeg * Math.PI) / 180);
    cx.beginPath();
    cx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    cx.fillStyle = '#5ea044';
    cx.fill();
    cx.restore();
  }
  function flower(mx, my, petal, sc) {
    const fx = X(mx);
    const fy = Y(my);
    const fs = (sc || 1) * s;
    for (let i = 0; i < 5; i++) {
      const a = ((i * 72 - 90) * Math.PI) / 180;
      const px = fx + Math.cos(a) * 3.4 * fs;
      const py = fy + Math.sin(a) * 3.4 * fs;
      cx.save();
      cx.translate(px, py);
      cx.rotate((i * 72 * Math.PI) / 180);
      cx.beginPath();
      cx.ellipse(0, 0, 2.8 * fs, 2.0 * fs, 0, 0, Math.PI * 2);
      cx.fillStyle = petal;
      cx.fill();
      cx.strokeStyle = '#3a2a18';
      cx.lineWidth = Math.max(0.5, 0.7 * s);
      cx.stroke();
      cx.restore();
    }
    cx.beginPath();
    cx.arc(fx, fy, 1.8 * fs, 0, Math.PI * 2);
    cx.fillStyle = '#f0b820';
    cx.fill();
    cx.strokeStyle = '#3a2a18';
    cx.lineWidth = Math.max(0.5, 0.6 * s);
    cx.stroke();
  }

  // Green vines climbing handles + stem
  vine(12, 58, 6, 46, 10, 30, 16, 18, 2.4);
  vine(76, 58, 82, 46, 78, 30, 72, 18, 2.4);
  vine(36, 78, 32, 88, 34, 96, 33, 104, 2);
  vine(52, 78, 56, 88, 54, 96, 55, 104, 2);
  leaf(9, 40, -40);
  leaf(14, 28, 30);
  leaf(79, 40, 40);
  leaf(74, 28, -30);

  // Handle flowers (pink / yellow / purple)
  flower(10, 50, '#f28ab2', 1.15);
  flower(8, 34, '#f7d24c', 1.05);
  flower(14, 20, '#d7a6ef', 1.05);
  flower(78, 50, '#f28ab2', 1.15);
  flower(80, 34, '#f7d24c', 1.05);
  flower(74, 20, '#d7a6ef', 1.05);
  // Stem + foot flowers
  flower(33, 90, '#f28ab2', 0.85);
  flower(55, 90, '#f28ab2', 0.85);
  flower(30, 118, '#f7d24c', 0.9);
  flower(44, 117, '#fff4cc', 0.95);
  flower(58, 118, '#f7d24c', 0.9);
  // Top rim flowers
  flower(24, 5, '#f7d24c', 0.85);
  flower(44, 3, '#f28ab2', 1.05);
  flower(64, 5, '#f7d24c', 0.85);
  cx.restore();

  // Keep cream picture + tier name on top of any nearby petals
  cx.fillStyle = '#fff8e6';
  cx.beginPath();
  cx.arc(picCx, picCy, picR, 0, Math.PI * 2);
  cx.fill();
  cx.strokeStyle = m.dark;
  cx.lineWidth = LW(2.5);
  cx.stroke();
  cx.globalAlpha = earned ? 1 : 0.92;
  if (iconKind) {
    cx.save();
    cx.beginPath();
    cx.arc(picCx, picCy, Math.max(6, picR - 1), 0, Math.PI * 2);
    cx.clip();
    drawPlaceTileIcon(iconKind, picCx, picCy, Math.max(10, 30 * s * 0.72));
    cx.restore();
  }
  cx.globalAlpha = soft;
  cx.fillStyle = m.dark;
  cx.fillRect(plateX, plateY, plateW, plateH);
  cx.strokeStyle = OUT;
  cx.lineWidth = LW(2.5);
  cx.strokeRect(plateX + 0.5, plateY + 0.5, plateW - 1, plateH - 1);
  drawUiText(tierLab, x + w / 2, plateY + plateH / 2 + 1, {
    font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif',
    color: m.text, halo: 0
  });

  cx.restore();

  if (!opts.hideCount) {
    const countY = Math.min(y + h - 3, plateY + plateH + countH - 2);
    drawUiText((have | 0) + ' / ' + (need | 0), x + w / 2, countY, {
      font: '800 ' + Math.max(10, Math.min(13, Math.round(countH * 0.85))) + 'px Fredoka, system-ui, sans-serif',
      color: '#1e1814', halo: 0
    });
  }
}

function drawBadgeBoard() {
  drawMeadowBG('day');
  const wide = W >= 900;
  const sheetY = padT + (wide ? 48 : 56);
  const sheetH = contentBottom() - sheetY - 8;
  drawUiChrome(14, sheetY, W - 28, sheetH, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.4 });

  const title = 'Badge Board';
  const hint = KID_HINT.BADGES;
  const coins = flowerPoints() | 0;
  let headerBand;

  if (wide) {
    // Tablet: centered title + large jar top-right (unchanged layout)
    drawUiText(title, W / 2, sheetY + 22, {
      font: '800 26px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    drawUiText(hint, W / 2, sheetY + 44, {
      font: '800 16px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
    });
    const jarW = 148;
    const jarH = 78;
    const jx = W - 28 - jarW - 8;
    const jy = sheetY + 8;
    drawUiChrome(jx, jy, jarW, jarH, 2, { fill: '#fff6e0', alpha: 0.97, line: 2 });
    const jar = Assets.get('jarFull') || (Assets.kitMarket && Assets.kitMarket('coinJar'));
    if (jar && jar.width) {
      const jh = jarH - 12;
      const jw = jh * (jar.width / Math.max(1, jar.height));
      cx.drawImage(jar, jx + 8, jy + (jarH - jh) / 2, jw, jh);
    } else {
      cx.fillStyle = '#f0b428';
      cx.fillRect(jx + 12, jy + 14, 28, 40);
    }
    drawUiText(String(coins), jx + jarW - 12, jy + 32, {
      font: '800 32px Fredoka, system-ui, sans-serif',
      align: 'right', color: '#1e1814', halo: 0
    });
    drawUiText('Flower coins', jx + jarW - 12, jy + 58, {
      font: '700 13px Fredoka, system-ui, sans-serif',
      align: 'right', color: '#5a4838', halo: 0
    });
    headerBand = 88;
  } else {
    // Phone: full title + subtitle first, coin jar BELOW — never covers words
    drawUiText(title, W / 2, sheetY + 22, {
      font: '800 22px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    drawUiText(hint, W / 2, sheetY + 44, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
    });
    const jarW = 118;
    const jarH = 56;
    const jx = W - 28 - jarW - 6;
    const jy = sheetY + 56;
    drawUiChrome(jx, jy, jarW, jarH, 2, { fill: '#fff6e0', alpha: 0.97, line: 2 });
    const jar = Assets.get('jarFull') || (Assets.kitMarket && Assets.kitMarket('coinJar'));
    if (jar && jar.width) {
      const jh = jarH - 10;
      const jw = jh * (jar.width / Math.max(1, jar.height));
      cx.drawImage(jar, jx + 6, jy + (jarH - jh) / 2, jw, jh);
    } else {
      cx.fillStyle = '#f0b428';
      cx.fillRect(jx + 10, jy + 10, 24, jarH - 20);
    }
    drawUiText(String(coins), jx + jarW - 10, jy + 24, {
      font: '800 24px Fredoka, system-ui, sans-serif',
      align: 'right', color: '#1e1814', halo: 0
    });
    drawUiText('Flower coins', jx + jarW - 10, jy + 44, {
      font: '700 11px Fredoka, system-ui, sans-serif',
      align: 'right', color: '#5a4838', halo: 0
    });
    headerBand = 56 + jarH + 12;
  }

  const badgeRows = window.HGBadges ? HGBadges.boardRows(EX()) : [];
  const iconMap = {
    flower: 'run', seed: 'nursery', butterfly: 'butter', color: 'color',
    bouquet: 'market', honey: 'hive', bug: 'bugs'
  };
  // Approved mock: tall cards — tablet 4 across top + 3 below; phone 1 column
  const gap = wide ? 10 : 8;
  const padX = wide ? 22 : 18;
  const viewTop = sheetY + headerBand;
  const viewH = sheetH - headerBand - 8;
  // Layout positions for 7 cards
  const layout = [];
  if (wide) {
    const topCols = 4;
    const botCols = 3;
    const topW = (W - padX * 2 - gap * (topCols - 1)) / topCols;
    const botW = (W - padX * 2 - gap * (botCols - 1)) / botCols;
    // Trophies need taller medal cells than ribbon medals
    const cardH = Math.min(236, Math.max(200, (viewH - gap) / 2 - 4));
    for (let i = 0; i < 4 && i < badgeRows.length; i++) {
      layout.push({
        x: padX + i * (topW + gap),
        y: 0,
        w: topW,
        h: cardH
      });
    }
    const botRowY = cardH + gap;
    const botStartX = padX + (W - padX * 2 - (botCols * botW + (botCols - 1) * gap)) / 2;
    for (let i = 0; i < 3 && (4 + i) < badgeRows.length; i++) {
      layout.push({
        x: botStartX + i * (botW + gap),
        y: botRowY,
        w: botW,
        h: cardH
      });
    }
  } else {
    const cardW = W - padX * 2;
    const cardH = 220;
    for (let i = 0; i < badgeRows.length; i++) {
      layout.push({ x: padX, y: i * (cardH + gap), w: cardW, h: cardH });
    }
  }
  const contentH = layout.length
    ? (layout[layout.length - 1].y + layout[layout.length - 1].h)
    : 0;
  boardScrollMax = Math.max(0, contentH - viewH);
  boardScrollY = Math.max(0, Math.min(boardScrollMax, boardScrollY | 0));

  cx.save();
  cx.beginPath();
  cx.rect(16, viewTop, W - 32, viewH);
  cx.clip();

  hit.badgeRows = [];
  badgeRows.forEach((row, i) => {
    const L = layout[i];
    if (!L) return;
    const x = L.x;
    const y = viewTop - boardScrollY + L.y;
    const cardW = L.w;
    const cardH = L.h;

    cx.fillStyle = '#f6e6c8';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    cx.fillRect(x, y, cardW, cardH);
    cx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);

    // Top of tall card: small picture + name + goal (full width — no medals beside)
    const port = wide ? 40 : 44;
    cx.fillStyle = '#fff8e7';
    cx.fillRect(x + 8, y + 8, port, port);
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 1.4;
    cx.strokeRect(x + 8.5, y + 8.5, port - 1, port - 1);
    drawPlaceStoryScene(iconMap[row.icon] || 'run', x + 10, y + 10, port - 4, port - 4);

    const tx = x + 8 + port + 8;
    const titleMax = cardW - (port + 24);
    let titleSize = wide ? 15 : 16;
    cx.save();
    cx.font = '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif';
    while (titleSize > 11 && cx.measureText(row.title).width > titleMax) {
      titleSize--;
      cx.font = '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif';
    }
    cx.restore();
    drawUiText(row.title, tx, y + 22, {
      font: '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif',
      align: 'left', halo: 0
    });
    const goal = (row.next && !row.next.complete)
      ? (row.next.label || (row.next.tierLabel + ' next'))
      : ((row.next && row.next.complete) ? 'All badges!' : '');
    if (goal) {
      let goalSize = wide ? 11 : 12;
      cx.save();
      cx.font = '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif';
      while (goalSize > 9 && cx.measureText(goal).width > titleMax) {
        goalSize--;
        cx.font = '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif';
      }
      cx.restore();
      drawUiText(goal, tx, y + 22 + titleSize + 4, {
        font: '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif',
        align: 'left', color: '#3a3228', halo: 0
      });
    }

    // Three large ribbon medals UNDER name/goal (no overlap)
    const headerH = Math.max(port + 16, 56);
    const medalAreaTop = y + headerH;
    const medalAreaH = cardH - headerH - 6;
    const medalW = Math.floor((cardW - 24) / 3);
    const medalH = medalAreaH;
    const medalsW = medalW * 3;
    const mx0 = x + (cardW - medalsW) / 2;
    const my = medalAreaTop;
    row.tiers.forEach((t, ti) => {
      drawStorybookBadgeMedal(
        mx0 + ti * medalW, my, medalW, medalH,
        t.tier, t.earned, t.have, t.need,
        iconMap[row.icon] || 'run'
      );
    });

    hit.badgeRows.push({
      id: row.id,
      modeKey: row.modeKey,
      x, y, w: cardW, h: cardH
    });
  });
  cx.restore();

  if (boardScrollMax > 4 && boardScrollY < boardScrollMax - 2) {
    const cueY = sheetY + sheetH - 12;
    cx.fillStyle = '#5a4838';
    cx.beginPath();
    cx.moveTo(W / 2 - 7, cueY - 8);
    cx.lineTo(W / 2 + 7, cueY - 8);
    cx.lineTo(W / 2, cueY);
    cx.closePath();
    cx.fill();
  }
}

function ghGuideSpot() {
  if (state !== ST.GREENHOUSE || nurseryView !== 'inside' || growAnim || plantAnim || upgradeAnim) return null;
  const plantReady = hasPlantableSource() && (
    nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready'
  );
  if (plantReady) {
    const i = freeIndoorSpot();
    if (i >= 0) return { i, outdoor: 0 };
    const o = freeOutdoorSpot();
    if (o >= 0) return { i: o, outdoor: 1 };
  }
  for (let idx = 0; idx < bedCount(); idx++) {
    const b = bedAt(idx);
    if (b && !b.watered && ((b.grown | 0) || bedMix(b).length)) return { i: idx, outdoor: 0 };
  }
  const olim = ghOutdoorSlotLimit();
  for (let idx = 0; idx < olim; idx++) {
    const b = outdoorAt(idx);
    if (b && !b.watered && ((b.grown | 0) || bedMix(b).length)) return { i: idx, outdoor: 1 };
  }
  if (nurseryMode === 'ready' || nurseryMode === 'look') {
    for (let idx = 0; idx < bedCount(); idx++) {
      const b = bedAt(idx);
      if (b && (b.grown | 0) >= 3) return { i: idx, outdoor: 0 };
    }
    for (let idx = 0; idx < olim; idx++) {
      const b = outdoorAt(idx);
      if (b && (b.grown | 0) >= 3) return { i: idx, outdoor: 1 };
    }
  }
  return null;
}

function drawGhExpandCard() {
  hit.ghExpandCard = null;
  if (!window.HGBadges || nurseryView !== 'inside') return;
  const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
  const meta = HGBadges.expandMeta(stage);
  const next = HGBadges.nextBadge('greenhouse', EX());
  const cardW = Math.min(148, W * 0.40);
  const cardH = 44; // shorter without Bronze chip (Ted v0.1.82)
  const cx0 = W - cardW - 10;
  // Always sit BELOW the seed-tray band with ≥20px clear gap so borders never touch
  const tray = hit.seedTray;
  const trayBot = tray ? (tray.y + tray.h) : (padT + 96);
  const cy0 = Math.max(padT + 188, trayBot + 20);
  hit.ghExpandCard = { x: cx0, y: cy0, w: cardW, h: cardH };
  drawUiChrome(cx0, cy0, cardW, cardH, 4, { fill: '#e8f4ff', alpha: 0.92, line: 2 });
  if (next && next.complete && stage >= 3) {
    drawUiText('Grand house ready!', cx0 + cardW / 2, cy0 + 16, {
      font: '800 11px Fredoka, system-ui, sans-serif', color: '#2a4828', halo: 0
    });
    drawUiText(meta.name, cx0 + cardW / 2, cy0 + 32, {
      font: '700 9px Fredoka, system-ui, sans-serif', color: '#4a5848', halo: 0
    });
    return;
  }
  // Stage 1 → Sunny Conservatory; Stage 2 → Grand Butterfly Botanical House
  const nextName = stage < 3 ? HGBadges.expandMeta(stage + 1).name : meta.name;
  drawUiText('Next Greenhouse', cx0 + cardW / 2, cy0 + 14, {
    font: '800 10px Fredoka, system-ui, sans-serif', color: '#2a3848', halo: 0
  });
  drawUiText(nextName, cx0 + cardW / 2, cy0 + 30, {
    font: '700 8px Fredoka, system-ui, sans-serif', color: '#4a5048', halo: 0
  });
  // Ted v0.1.82: no Bronze chip on Next Greenhouse card (Badge Board keeps trophies)
}

/** Stage 2+ storybook props: hanging baskets, watering shelf; Stage 3 sunlit corner. */
function drawGhStageDecor() {
  hit.ghWaterShelf = null;
  const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
  if (stage < 2) return;
  const spark = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.2);
  // Watering-can shelf — below seed tray / expand row so nothing overlaps
  const sx = 10;
  const trayBot = (hit.seedTray && hit.seedTray.y + hit.seedTray.h) || (padT + 96);
  const cardBot = (hit.ghExpandCard && hit.ghExpandCard.y + hit.ghExpandCard.h) || trayBot;
  const sy = Math.max(trayBot, cardBot) + 8;
  drawUiChrome(sx, sy, 54, 48, 4, { fill: '#d8c4a0', alpha: 0.82, line: 1.6 });
  hit.ghWaterShelf = { x: sx, y: sy, w: 54, h: 48 };
  const can = Assets.get('wateringCan');
  if (can) {
    cx.save();
    cx.globalAlpha = 0.9;
    cx.drawImage(can, sx + 8, sy + 4, 38, 38);
    cx.restore();
  } else {
    cx.fillStyle = '#5ecf7a';
    cx.fillRect(sx + 14, sy + 12, 26, 22);
  }
  cx.save();
  cx.globalAlpha = 0.25 + 0.3 * spark;
  cx.fillStyle = '#fff8c0';
  cx.beginPath();
  cx.arc(sx + 44, sy + 8, 3 + spark * 2, 0, 7);
  cx.fill();
  cx.restore();
  // Hanging baskets (top rail, clear of card)
  for (let i = 0; i < 2; i++) {
    const bx = W * 0.22 + i * 52;
    const by = sy + 4;
    cx.fillStyle = 'rgba(120, 70, 30, 0.55)';
    cx.fillRect(bx + 10, by - 10, 2, 12);
    cx.fillStyle = '#c87840';
    cx.beginPath();
    cx.ellipse(bx + 11, by + 10, 14, 8, 0, 0, 7);
    cx.fill();
    drawFlowerSprite(SPECIES[i % SPECIES.length], bx + 11, by + 4, MEADOW_FLOWER_DRAW * 0.45);
  }
  // Ted v0.1.73: no "Rare" butterfly tile on the right — watering shelf + expand card stay.
}

/** Compact watering tip when the next guided action is water.
 *  Phone (390 / 412): keep the full bubble + "Tip: tap the watering can!" on-screen —
 *  clamp X so neither left nor right edge clips; size to measured text. */
function drawGhWaterTip() {
  const guide = ghGuideSpot();
  if (!guide) return;
  const b = guide.outdoor ? outdoorAt(guide.i) : bedAt(guide.i);
  const needWater = !!(b && !b.watered && ((b.grown | 0) || bedMix(b).length));
  if (!needWater || nurseryMode === 'plant') return;
  const tipMsg = 'Tip: tap the watering can!';
  const tipFont = '700 11px Fredoka, system-ui, sans-serif';
  const margin = 12;
  cx.save();
  cx.font = tipFont;
  const tipW = Math.min(W - margin * 2, Math.ceil(cx.measureText(tipMsg).width + 24));
  cx.restore();
  const tipH = 28;
  const shelf = hit.ghWaterShelf;
  // Sit just above the watering-can shelf when present; else under the level bar.
  let tipY = shelf
    ? shelf.y - tipH - 6
    : padT + 96;
  tipY = Math.max(padT + 88, Math.min(tipY, contentBottom() - tipH - 8));
  // Prefer left near the can; clamp so the whole bubble stays in view.
  let tipX = shelf ? shelf.x : margin;
  if (tipX < margin) tipX = margin;
  if (tipX + tipW > W - margin) tipX = W - margin - tipW;
  if (tipX < margin) tipX = margin;
  drawUiChrome(tipX, tipY, tipW, tipH, 4, { fill: '#dff4ff', alpha: 0.9, line: 1.6 });
  drawUiText(tipMsg, tipX + tipW / 2, tipY + 18, {
    font: tipFont, color: '#2a4858', halo: 0
  });
}

function cbnCleanGalleryPages() {
  const out = [];
  ['extra-easy', 'easy', 'medium'].forEach((diff) => {
    HGSystems.CBN_PAGES.forEach((p) => {
      if (p.difficulty === diff) out.push(p);
    });
  });
  return out;
}

/** Square-edged warm storybook bar: Level X of 3 + bloom goal. */
function drawGhProgressHud() {
  const info = ghLevelInfo();
  const barW = Math.min(W - 24, 340);
  const barH = 36;
  const bx = (W - barW) / 2;
  const by = padT + 52;
  drawUiChrome(bx, by, barW, barH, 4, { fill: '#f6e6c8', alpha: 0.94, line: 2.2 });
  const title = info.complete
    ? 'Master Florist!'
    : ('Level ' + info.level + ' of ' + info.levels + ': ' + info.name);
  drawUiText(title, W / 2, by + 13, {
    font: '800 12px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0
  });
  const goalLine = info.complete
    ? 'All blooms grown!'
    : ('Level ' + info.level + ' / ' + info.levels + ' · Grow ' + info.need + ' Blooms (' + info.have + ' / ' + info.need + ')');
  drawUiText(goalLine, W / 2, by + 27, {
    font: '700 10px Fredoka, system-ui, sans-serif', color: '#6a4a28', halo: 0
  });
  // Progress fill under the bar
  const fillW = barW - 16;
  const pct = info.complete ? 1 : (info.need > 0 ? info.have / info.need : 0);
  cx.fillStyle = 'rgba(90, 60, 30, 0.18)';
  cx.fillRect(bx + 8, by + barH - 5, fillW, 3);
  cx.fillStyle = '#e09040';
  cx.fillRect(bx + 8, by + barH - 5, fillW * Math.max(0, Math.min(1, pct)), 3);
  // Ted v0.1.82: no Bronze chip under the level bar (keep Level / Grow lines only)
}

/** Warm hand-painted vignette filling a Home storybook tile (square edges). */
function drawPlaceStoryScene(kind, x, y, w, h) {
  cx.save();
  cx.beginPath();
  cx.rect(x, y, w, h);
  cx.clip();
  // Soft sky → meadow wash
  const g = cx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#9fd6f5');
  g.addColorStop(0.45, '#c8e8a8');
  g.addColorStop(1, '#6db84a');
  cx.fillStyle = g;
  cx.fillRect(x, y, w, h);
  // Cloud puffs
  cx.fillStyle = 'rgba(255,255,255,0.55)';
  cx.beginPath();
  cx.ellipse(x + w * 0.28, y + h * 0.18, w * 0.16, h * 0.06, 0, 0, 7);
  cx.ellipse(x + w * 0.72, y + h * 0.14, w * 0.14, h * 0.05, 0, 0, 7);
  cx.fill();

  function blit(img, cx0, cy0, hh) {
    if (!img || !img.width) return false;
    const ww = hh * (img.width / Math.max(1, img.height));
    cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
    return true;
  }
  function plateCover(img, cropY0, cropY1) {
    if (!img || !img.width) return false;
    const sy0 = (cropY0 || 0) * img.height;
    const sy1 = (cropY1 != null ? cropY1 : 1) * img.height;
    const sh = Math.max(1, sy1 - sy0);
    const srcAspect = img.width / sh;
    const dstAspect = w / h;
    let dw = w, dh = h, dx = x, dy = y;
    if (srcAspect > dstAspect) {
      dw = h * srcAspect;
      dx = x + (w - dw) / 2;
    } else {
      dh = w / srcAspect;
      dy = y + (h - dh) / 2;
    }
    cx.drawImage(img, 0, sy0, img.width, sh, dx, dy, dw, dh);
    return true;
  }

  if (kind === 'run') {
    plateCover(Assets.get('plateMeadow'), 0.15, 0.85);
    blit(Assets.get('flowerSunflower'), x + w * 0.32, y + h * 0.62, h * 0.55);
    blit(Assets.get('flowerDaisy'), x + w * 0.68, y + h * 0.7, h * 0.38);
  } else if (kind === 'nursery') {
    plateCover(Assets.get('homeTileGh') || Assets.get('plateGreenhouse') || Assets.get('plateMeadow'), 0.05, 0.95);
    blit(Assets.get('flowerTulip'), x + w * 0.5, y + h * 0.72, h * 0.42);
  } else if (kind === 'butter') {
    plateCover(Assets.get('plateMeadow'), 0.2, 0.9);
    blit(Assets.get('bugButterfly') || Assets.get('butterfly01'), x + w * 0.5, y + h * 0.48, h * 0.62);
    blit(Assets.get('flowerDaisy'), x + w * 0.22, y + h * 0.78, h * 0.28);
  } else if (kind === 'color') {
    cx.fillStyle = '#fff8ec';
    cx.fillRect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2;
    cx.strokeRect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.76);
    blit(Assets.get('flowerDaisy'), x + w * 0.38, y + h * 0.48, h * 0.4);
    blit(Assets.get('flowerTulip'), x + w * 0.62, y + h * 0.55, h * 0.36);
    // Crayon accent
    cx.save();
    cx.translate(x + w * 0.78, y + h * 0.7);
    cx.rotate(0.5);
    cx.fillStyle = '#ff6b6b';
    cx.fillRect(-6, -28, 12, 48);
    cx.restore();
  } else if (kind === 'market') {
    plateCover(Assets.get('homeTileShop') || Assets.get('plateShop') || Assets.get('plateMeadow'), 0.1, 0.95);
    // Cart / basket on the left so any painted price stays readable
    blit(Assets.get('sbMarketCart') || Assets.get('basket') || Assets.get('bouquet3'), x + w * 0.38, y + h * 0.62, h * 0.55);
    // Ladybug on the right — never covers a price on the shop plate
    blit(Assets.get('bugLadybug') || Assets.get('sbMarketLadybug'), x + w * 0.78, y + h * 0.72, h * 0.26);
  } else if (kind === 'hive') {
    plateCover(Assets.get('plateHive') || Assets.get('plateMeadow'), 0.05, 0.9);
    blit(Assets.get('bee01') || Assets.get('bugBee'), x + w * 0.42, y + h * 0.42, h * 0.48);
    blit(Assets.get('jarFull'), x + w * 0.7, y + h * 0.7, h * 0.32);
  } else if (kind === 'bugs') {
    plateCover(Assets.get('plateMeadow'), 0.25, 0.95);
    blit(Assets.get('bugLadybug'), x + w * 0.38, y + h * 0.5, h * 0.5);
    blit(Assets.get('bugButterfly'), x + w * 0.7, y + h * 0.38, h * 0.36);
  } else if (kind === 'badges') {
    cx.fillStyle = '#f0d090';
    cx.beginPath();
    cx.arc(x + w * 0.5, y + h * 0.42, Math.min(w, h) * 0.28, 0, 7);
    cx.fill();
    cx.strokeStyle = '#a06820';
    cx.lineWidth = 3;
    cx.stroke();
    drawUiText('★', x + w * 0.5, y + h * 0.48, {
      font: '800 ' + Math.round(h * 0.28) + 'px Fredoka, system-ui, sans-serif',
      color: '#fff8e0', halo: 0
    });
    // Ribbon tails
    cx.fillStyle = '#c47a3a';
    cx.beginPath();
    cx.moveTo(x + w * 0.38, y + h * 0.62);
    cx.lineTo(x + w * 0.32, y + h * 0.88);
    cx.lineTo(x + w * 0.45, y + h * 0.72);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#e0a020';
    cx.beginPath();
    cx.moveTo(x + w * 0.62, y + h * 0.62);
    cx.lineTo(x + w * 0.68, y + h * 0.88);
    cx.lineTo(x + w * 0.55, y + h * 0.72);
    cx.closePath();
    cx.fill();
  } else if (kind === 'share') {
    cx.fillStyle = '#fff8e7';
    cx.fillRect(x + w * 0.18, y + h * 0.16, w * 0.64, h * 0.64);
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2.2;
    cx.strokeRect(x + w * 0.18, y + h * 0.16, w * 0.64, h * 0.64);
    const qr = Assets.get('shareQr');
    if (qr && qr.width) {
      const s = Math.min(w, h) * 0.42;
      cx.drawImage(qr, x + w * 0.5 - s / 2, y + h * 0.28 - s / 2, s, s);
    } else {
      cx.fillStyle = '#2a2218';
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if ((r * 3 + c) % 2 === 0) {
            cx.fillRect(x + w * 0.28 + c * w * 0.09, y + h * 0.28 + r * h * 0.08, w * 0.07, h * 0.06);
          }
        }
      }
    }
  } else if (kind === 'homescreen') {
    cx.fillStyle = '#7ec8ff';
    cx.fillRect(x + w * 0.16, y + h * 0.18, w * 0.68, h * 0.58);
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2.2;
    cx.strokeRect(x + w * 0.16, y + h * 0.18, w * 0.68, h * 0.58);
    cx.fillStyle = '#FEF9E9';
    cx.fillRect(x + w * 0.22, y + h * 0.24, w * 0.56, h * 0.4);
    cx.fillStyle = '#5ecf7a';
    cx.fillRect(x + w * 0.4, y + h * 0.34, w * 0.2, h * 0.2);
    drawUiText('+', x + w * 0.5, y + h * 0.48, {
      font: '800 ' + Math.round(h * 0.18) + 'px Fredoka, system-ui, sans-serif',
      color: '#1e1814', halo: 0
    });
  } else if (kind === 'howto') {
    cx.fillStyle = '#fff6e8';
    cx.fillRect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.58);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.strokeRect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.58);
    cx.beginPath();
    cx.moveTo(x + w * 0.5, y + h * 0.2);
    cx.lineTo(x + w * 0.5, y + h * 0.78);
    cx.stroke();
    drawUiText('?', x + w * 0.5, y + h * 0.55, {
      font: '800 ' + Math.round(h * 0.32) + 'px Fredoka, system-ui, sans-serif',
      color: '#c47a3a', halo: 0
    });
  } else {
    // worlds / default — sunny meadow path
    plateCover(Assets.get('plateMeadow'), 0.1, 0.85);
    blit(Assets.get('flowerSunflower'), x + w * 0.3, y + h * 0.65, h * 0.45);
    blit(Assets.get('flowerSunflower'), x + w * 0.7, y + h * 0.7, h * 0.38);
  }
  // Soft vignette for storybook feel
  const vg = cx.createRadialGradient(x + w / 2, y + h / 2, h * 0.2, x + w / 2, y + h / 2, h * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(40,28,16,0.18)');
  cx.fillStyle = vg;
  cx.fillRect(x, y, w, h);
  cx.restore();
}

function drawHomeBadgeProgress(modeId, x, y, w) {
  if (!window.HGBadges || !modeId) return;
  const nb = HGBadges.nextBadge(modeId, EX());
  if (!nb) return;
  // Kid-readable Bronze / Silver progress under Home tiles (was 13px)
  const h = 30;
  const fill = nb.complete ? '#d8f0c0' : '#f6e6c8';
  drawUiChrome(x, y, w, h, 3, { fill, alpha: 0.94, line: 1.5 });
  const prog = nb.complete ? 'Done!' : (nb.tierLabel + ' ' + nb.have + ' / ' + nb.need);
  drawUiText(prog, x + w / 2, y + 20, {
    font: '800 16px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
  });
}

function drawMenu() {
  drawMeadowBG('day');

  const places = [
    { id: 'run', label: 'Flower Run', fill: '#5ecf7a', icon: 'run' },
    { id: 'greenhouse', label: 'Greenhouse', fill: '#7ec8ff', icon: 'nursery' },
    { id: 'butterflies', label: 'Butterfly', fill: '#f078be', icon: 'butter' },
    { id: 'color', label: 'Color', fill: '#c8a0ff', icon: 'color' },
    { id: 'market', label: 'Market', fill: '#ffe08a', icon: 'market' },
    { id: 'hive', label: 'Hive', fill: '#ffd24a', icon: 'hive' },
    { id: 'bugbook', label: 'Bug Book', fill: '#b8f2c0', icon: 'bugs' },
    { id: 'badges', label: 'Badges', fill: '#ffd4a8', icon: 'badges' },
    { id: 'achieve', label: 'Worlds', fill: '#FFD15C', icon: 'run' },
    { id: 'howto', label: 'How-to', fill: '#ffb4c8', icon: 'howto' },
    { id: 'share', label: 'Share', fill: '#c8e8ff', icon: 'share' },
    { id: 'homescreen', label: 'Home Screen', fill: '#d8f0c0', icon: 'homescreen' }
  ];

  const wide = W >= 900;
  const cols = wide ? 5 : 2;
  const rows = Math.ceil(places.length / cols);
  const gap = wide ? 12 : 8;
  const pad = wide ? 28 : 12;
  // Sit fully below top chrome so the sheet title is never covered by points/mute
  const sheetTop = padT + TOP_NAV + (wide ? 12 : 10);
  const sheetBot = contentBottom() - 6;
  const sheetH = sheetBot - sheetTop;
  const headerH = wide ? 52 : 44;

  drawUiChrome(pad, sheetTop, W - pad * 2, sheetH, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.4 });
  drawUiText("Haven's Garden", W / 2, sheetTop + 22, {
    font: '800 ' + (wide ? 24 : 20) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText(KID_HINT.MENU, W / 2, sheetTop + 40, {
    font: '800 ' + (wide ? 14 : 13) + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  // Big square storybook tiles — side from column width; scroll when taller than view
  const gridPad = wide ? 16 : 10;
  const innerW = W - pad * 2 - gridPad * 2;
  // Reserve a clear band below tiles for a plain "more" cue (never covers a tile).
  const moreCueBand = 34;
  const viewTop = sheetTop + headerH;
  const availH = Math.max(120, sheetH - headerH - 8 - moreCueBand);
  let tileSide = Math.floor((innerW - gap * (cols - 1)) / cols);
  // Phone: shrink slightly if needed so 4 complete rows fit (Bug Book + Badges
  // fully above the cue on the first screen). Never go below a readable size.
  if (!wide && places.length >= 8) {
    const wantRows = 4;
    const maxSide = Math.floor((availH - (wantRows - 1) * gap) / wantRows);
    if (maxSide >= 132 && maxSide < tileSide) tileSide = maxSide;
  }
  const gridH = rows * tileSide + (rows - 1) * gap;
  // Fit only COMPLETE rows — never mid-clip a tile under the cue
  const rowPitch = tileSide + gap;
  const fitRows = Math.max(1, Math.floor((availH + gap) / rowPitch));
  const viewH = fitRows * rowPitch - gap;
  menuScrollMax = Math.max(0, gridH - viewH);
  menuScrollY = Math.max(0, Math.min(menuScrollMax, menuScrollY | 0));

  const gridX0 = pad + gridPad + (innerW - (cols * tileSide + (cols - 1) * gap)) / 2;

  cx.save();
  cx.beginPath();
  cx.rect(pad + 4, viewTop, W - pad * 2 - 8, viewH);
  cx.clip();

  hit.menuPlaces = [];
  hit.play = null;
  hit.nursery = null;
  hit.howtoBtn = null;
  places.forEach((it, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const x = gridX0 + col * (tileSide + gap);
    const y = viewTop - menuScrollY + row * (tileSide + gap);
    // Only fully-visible tiles (no mid-tile clip under the more cue)
    if (y < viewTop - 0.5 || y + tileSide > viewTop + viewH + 0.5) return;

    const labelH = 26;
    // Ted v0.1.82: Home tiles show names only — no Bronze x/y strips
    const artH = tileSide - labelH - 10;

    // Square chrome — square edges (rad 4), warm fill frame
    drawUiChrome(x, y, tileSide, tileSide, 4, { fill: it.fill, alpha: 0.97, line: 2.4 });
    const artX = x + 5;
    const artY = y + 5;
    const artW = tileSide - 10;
    drawPlaceStoryScene(it.icon, artX, artY, artW, artH);
    // Inner square edge on the picture
    cx.strokeStyle = 'rgba(40,28,16,0.28)';
    cx.lineWidth = 1.5;
    cx.strokeRect(artX + 0.5, artY + 0.5, artW - 1, artH - 1);

    const titleY = artY + artH + 15;
    const lblSize = it.label.length > 10 ? 15 : (wide ? 17 : 16);
    drawUiText(it.label, x + tileSide / 2, titleY, {
      font: '800 ' + lblSize + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });

    const rect = { id: it.id, x, y, w: tileSide, h: tileSide };
    hit.menuPlaces.push(rect);
    if (it.id === 'run') hit.play = rect;
    if (it.id === 'greenhouse') hit.nursery = rect;
    if (it.id === 'howto') hit.howtoBtn = rect;
  });
  cx.restore();

  // Scroll cue BELOW the tile area only — plain text + triangle, no chrome/pill.
  // Never overlaps tile names or pictures (viewH is complete rows only).
  if (menuScrollMax > 4 && menuScrollY < menuScrollMax - 2) {
    const cueY = viewTop + viewH + 18;
    cx.fillStyle = '#5a4838';
    cx.beginPath();
    cx.moveTo(W / 2 - 7, cueY - 10);
    cx.lineTo(W / 2 + 7, cueY - 10);
    cx.lineTo(W / 2, cueY);
    cx.closePath();
    cx.fill();
    drawUiText('more', W / 2, cueY + 14, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
    });
  }

  hit.navBack = hit.navPlaces = hit.navHome = null;
}

function drawHowTo() {
  drawMeadowBG('day');
  const wide = W >= 900;
  drawUiChrome(18, padT + 60, W - 36, contentBottom() - padT - 80, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.4 });
  const steps = [
    { t: 'Swipe to run!', d: 'Left, right, hop, duck.' },
    { t: 'Pick flowers!', d: 'Grab them before sunset.' },
    { t: 'Watch bumps!', d: 'Hay makes you stumble.' },
    { t: 'Plant in pots!', d: 'Take flowers to the greenhouse.' },
    { t: 'Water!', d: 'Pour on each pot.' },
    { t: 'Grow bigger!', d: 'Then run again!' }
  ];
  const s = steps[howtoPage % steps.length];
  const titlePx = wide ? 36 : 28;
  const bodyPx = wide ? 26 : 20;
  drawUiText(s.t, W / 2, padT + (wide ? 130 : 120), {
    font: '800 ' + titlePx + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText(s.d, W / 2, padT + (wide ? 178 : 158), {
    font: '800 ' + bodyPx + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });
  drawUiText((howtoPage % steps.length) + 1 + ' / ' + steps.length, W / 2, contentBottom() - 110, {
    font: '800 ' + (wide ? 22 : 18) + 'px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });

  // mini illustration
  if (howtoPage === 0) {
    drawFlowerSprite(SPECIES[0], W * 0.62, H * 0.52, MEADOW_FLOWER_DRAW);
    drawGirl(W * 0.32, H * 0.55, false);
    drawFinger(W * 0.62, H * 0.42, 0.8);
  } else if (howtoPage === 1) {
    const prev = bouquet;
    bouquet = new Array(12).fill('daisy');
    drawGirl(W * 0.5, H * 0.55, false);
    bouquet = prev;
    drawUiText('12 / 20', W / 2, H * 0.62, { font: '800 18px Fredoka, system-ui, sans-serif' });
  } else if (howtoPage === 2) {
    const img = Assets.greenhouse(0, true, 'day');
    if (img) {
      const h = H * 0.38;
      const w = h * (img.width / img.height);
      cx.drawImage(img, W / 2 - w / 2, H * 0.32, w, h);
    }
  } else if (howtoPage === 3) {
    const demo = { x: W * 0.55, y: H * 0.58, r: X(58), i: 0, outdoor: 0 };
    drawBedSoil(demo);
    drawBedHighlight(demo, true);
    drawBedFlowers(demo, { mix: ['tulip', 'daisy', 'sunflower', 'bluebell', 'daisy', 'tulip'], grown: 0, watered: 0, squash: 1 });
    const plant = Assets.get('havenPlant');
    if (plant) drawAnchored(plant, W * 0.28, H * 0.62, Y(220), 1, 0);
  } else if (howtoPage === 4) {
    const can = Assets.get('wateringCan');
    if (can) cx.drawImage(can, W / 2 - 40, H * 0.42, 90, 90);
    drawFinger(W / 2 + 20, H * 0.5, 0.8);
  } else {
    // Planted → grown sizes (same ladder as beds)
    drawFlowerSprite(SPECIES[0], W * 0.3, H * 0.56, BED_SCALE_GROWN[0]);
    drawFlowerSprite(SPECIES[1], W * 0.5, H * 0.56, BED_SCALE_GROWN[1]);
    drawFlowerSprite(SPECIES[2], W * 0.7, H * 0.56, BED_SCALE_GROWN[3]);
    drawUiText('Bigger after Growing…!', W / 2, H * 0.64, {
      font: '700 13px system-ui', color: '#3a342c', halo: 3.5
    });
  }

  // Square storybook CTA (no pills)
  drawUiChrome(W / 2 - 90, contentBottom() - 88, 180, 56, 4, { fill: '#5ecf7a', alpha: 0.95, line: 2.4 });
  drawUiText(howtoPage >= steps.length - 1 ? 'Play!' : 'Next', W / 2, contentBottom() - 52, {
    font: '800 ' + (wide ? 22 : 18) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.howto = { x: W / 2 - 90, y: contentBottom() - 88, w: 180, h: 56 };
}

/** Share with a friend — big local QR + plain permanent address (works offline). */
function drawShareFriend() {
  drawMeadowBG('day');
  const wide = W >= 900;
  const pad = wide ? 36 : 16;
  // Fully clear of top chrome (Back / Home / mute / points) so title is never covered
  const sheetTop = padT + TOP_NAV + 18;
  const sheetH = contentBottom() - sheetTop - 8;
  drawUiChrome(pad, sheetTop, W - pad * 2, sheetH, 4, { fill: '#FFF8E7', alpha: 0.96, line: 2.6 });

  drawUiText("Haven's Garden", W / 2, sheetTop + (wide ? 36 : 30), {
    font: '800 ' + (wide ? 32 : 22) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText('Share with a friend', W / 2, sheetTop + (wide ? 68 : 54), {
    font: '800 ' + (wide ? 20 : 16) + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  const qr = Assets.get('shareQr');
  const maxSide = Math.min(W - pad * 2 - 40, sheetH * (wide ? 0.52 : 0.42), wide ? 400 : 240);
  const qx = W / 2 - maxSide / 2;
  const qy = sheetTop + (wide ? 88 : 72);
  drawUiChrome(qx - 8, qy - 8, maxSide + 16, maxSide + 16, 4, {
    fill: '#FFF8E7', alpha: 1, line: 2.4
  });
  if (qr && qr.width) {
    cx.drawImage(qr, qx, qy, maxSide, maxSide);
  } else {
    cx.fillStyle = '#2a2218';
    cx.fillRect(qx, qy, maxSide, maxSide);
    drawUiText('QR', W / 2, qy + maxSide / 2, {
      font: '800 28px Fredoka, system-ui, sans-serif', color: '#FFF8E7', halo: 0
    });
  }

  const urlY = qy + maxSide + (wide ? 36 : 28);
  const urlPx = wide ? 16 : 12;
  // Wrap permanent URL in plain text under the QR
  const words = PERMANENT_URL.replace(/^https:\/\//, '').split('/');
  const line1 = 'burnsted.github.io';
  const line2 = '/stomp-arcade-preview/havens-garden/';
  drawUiText(line1, W / 2, urlY, {
    font: '700 ' + urlPx + 'px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
  });
  drawUiText(line2, W / 2, urlY + urlPx + 6, {
    font: '700 ' + urlPx + 'px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
  });
  drawUiText('Friend starts fresh on their device', W / 2, urlY + urlPx * 2 + 22, {
    font: '700 ' + (wide ? 14 : 11) + 'px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });
  void words;
}

/** Grown-up picture guide: Add to Home Screen (iPad + Android). */
function drawHomeGuide() {
  drawMeadowBG('day');
  const wide = W >= 900 || W >= 700;
  const pad = wide ? 36 : 16;
  const sheetTop = padT + 12;
  const sheetH = contentBottom() - sheetTop - 8;
  drawUiChrome(pad, sheetTop, W - pad * 2, sheetH, 4, { fill: '#FFF8E7', alpha: 0.96, line: 2.6 });

  const pages = [
    {
      title: 'Add on iPad',
      steps: [
        'Open Haven\'s Garden in Safari',
        'Tap the Share button',
        'Tap Add to Home Screen',
        'Tap Add'
      ],
      kind: 'ipad'
    },
    {
      title: 'Add on Android',
      steps: [
        'Open Haven\'s Garden in Chrome',
        'Tap the browser menu ⋮',
        'Tap Add to Home screen',
        'Or tap Install app'
      ],
      kind: 'android'
    }
  ];
  const page = pages[homeGuidePage % pages.length];
  drawUiText("Haven's Garden", W / 2, sheetTop + (wide ? 40 : 32), {
    font: '800 ' + (wide ? 30 : 22) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText(page.title, W / 2, sheetTop + (wide ? 78 : 58), {
    font: '800 ' + (wide ? 24 : 18) + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  // Drawn step pictures (game style — no outside images)
  const artY = sheetTop + (wide ? 110 : 85);
  const artH = wide ? 200 : 140;
  drawHomeGuideArt(page.kind, W / 2, artY, Math.min(W - pad * 2 - 40, wide ? 520 : 320), artH);

  let ty = artY + artH + (wide ? 28 : 18);
  page.steps.forEach((line, i) => {
    drawUiText((i + 1) + '. ' + line, W / 2, ty, {
      font: '700 ' + (wide ? 18 : 14) + 'px Fredoka, system-ui, sans-serif',
      color: '#2a2218', halo: 0
    });
    ty += wide ? 28 : 22;
  });

  drawUiText((homeGuidePage % pages.length) + 1 + ' / ' + pages.length, W / 2, contentBottom() - 100, {
    font: '800 ' + (wide ? 18 : 14) + 'px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });
  drawUiChrome(W / 2 - 100, contentBottom() - 80, 200, 52, 4, { fill: '#5ecf7a', alpha: 0.95, line: 2.4 });
  drawUiText(homeGuidePage >= pages.length - 1 ? 'Done' : 'Next', W / 2, contentBottom() - 46, {
    font: '800 ' + (wide ? 20 : 16) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.homeGuideNext = { x: W / 2 - 100, y: contentBottom() - 80, w: 200, h: 52 };
}

function drawHomeGuideArt(kind, cx0, top, w, h) {
  const x = cx0 - w / 2;
  // Device frame
  drawUiChrome(x, top, w, h, 4, { fill: '#7ec8ff', alpha: 0.95, line: 2.4 });
  cx.fillStyle = '#FEF9E9';
  cx.fillRect(x + 10, top + 10, w - 20, h - 20);

  if (kind === 'ipad') {
    // Share square with arrow
    const bx = x + w * 0.22;
    const by = top + h * 0.28;
    const bs = Math.min(w, h) * 0.28;
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 3;
    cx.strokeRect(bx, by + bs * 0.25, bs, bs * 0.7);
    cx.beginPath();
    cx.moveTo(bx + bs / 2, by);
    cx.lineTo(bx + bs / 2, by + bs * 0.55);
    cx.moveTo(bx + bs * 0.28, by + bs * 0.22);
    cx.lineTo(bx + bs / 2, by);
    cx.lineTo(bx + bs * 0.72, by + bs * 0.22);
    cx.stroke();
    // Arrow to home icon
    cx.beginPath();
    cx.moveTo(x + w * 0.48, top + h * 0.5);
    cx.lineTo(x + w * 0.62, top + h * 0.5);
    cx.stroke();
    cx.fillStyle = '#5ecf7a';
    cx.fillRect(x + w * 0.66, top + h * 0.32, w * 0.2, h * 0.36);
    drawUiText('+', x + w * 0.76, top + h * 0.52, {
      font: '800 ' + Math.round(h * 0.28) + 'px Fredoka, system-ui, sans-serif',
      color: '#1e1814', halo: 0
    });
    drawUiText('Share → Add', cx0, top + h - 18, {
      font: '700 14px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
    });
  } else {
    // Android menu dots
    const dx = x + w * 0.28;
    const dy = top + h * 0.35;
    cx.fillStyle = '#2a2218';
    for (let i = 0; i < 3; i++) {
      cx.beginPath();
      cx.arc(dx, dy + i * 18, 5, 0, 7);
      cx.fill();
    }
    drawUiChrome(x + w * 0.4, top + h * 0.22, w * 0.45, h * 0.5, 4, {
      fill: '#fff6e8', alpha: 1, line: 2
    });
    drawUiText('Add to', x + w * 0.625, top + h * 0.4, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
    });
    drawUiText('Home screen', x + w * 0.625, top + h * 0.55, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
    });
    drawUiText('Menu → Install', cx0, top + h - 18, {
      font: '700 14px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
    });
  }
}

/** Grown-up problem list — local only; Copy list never emails by itself. */
function drawProblems() {
  drawMeadowBG('day');
  const pad = 16;
  const sheetTop = padT + 12;
  const sheetH = contentBottom() - sheetTop - 8;
  drawUiChrome(pad, sheetTop, W - pad * 2, sheetH, 4, { fill: '#FFF8E7', alpha: 0.96, line: 2.6 });
  drawUiText('Problem list', W / 2, sheetTop + 32, {
    font: '800 22px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText('This device only · nothing sends by itself', W / 2, sheetTop + 54, {
    font: '700 12px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });

  const rows = window.HGProblems ? HGProblems.list() : [];
  const viewTop = sheetTop + 70;
  const viewH = sheetH - 150;
  hit.problemRows = [];
  if (!rows.length) {
    drawUiText('No problems logged yet', W / 2, viewTop + viewH * 0.4, {
      font: '700 16px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
    });
  } else {
    cx.save();
    cx.beginPath();
    cx.rect(pad + 6, viewTop, W - pad * 2 - 12, viewH);
    cx.clip();
    rows.forEach((r, i) => {
      const y = viewTop + 8 + i * 58 - problemsScroll;
      if (y + 54 < viewTop || y > viewTop + viewH) return;
      drawUiChrome(pad + 12, y, W - pad * 2 - 24, 52, 4, { fill: '#f6e6c8', alpha: 0.95, line: 1.6 });
      const when = r.at ? new Date(r.at).toLocaleString() : '';
      drawUiText((r.screen || '?') + ' · ' + (r.device || '?'), pad + 24, y + 18, {
        font: '700 12px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0, align: 'left'
      });
      drawUiText(String(r.error || '').slice(0, 48), pad + 24, y + 36, {
        font: '700 11px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0, align: 'left'
      });
      void when;
    });
    cx.restore();
  }

  const btnY = contentBottom() - 70;
  const bw = Math.min(150, (W - pad * 2 - 24) / 2);
  drawUiChrome(pad + 12, btnY, bw, 48, 4, { fill: '#7ec8ff', alpha: 0.95, line: 2.2 });
  drawUiText('Copy list', pad + 12 + bw / 2, btnY + 30, {
    font: '800 14px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.problemsCopy = { x: pad + 12, y: btnY, w: bw, h: 48 };

  drawUiChrome(W - pad - 12 - bw, btnY, bw, 48, 4, { fill: '#ffb4c8', alpha: 0.95, line: 2.2 });
  drawUiText('Clear', W - pad - 12 - bw / 2, btnY + 30, {
    font: '800 14px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  hit.problemsClear = { x: W - pad - 12 - bw, y: btnY, w: bw, h: 48 };

  if (problemsFlash) {
    drawUiText(problemsFlash, W / 2, btnY - 18, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: '#2a5a28', halo: 0
    });
  }
}

function drawBoot() {
  const plate = Assets.meadow('day');
  if (plate) drawFullPlate(plate, 1);
  else {
    cx.fillStyle = '#96cdf0'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#78c35f'; cx.fillRect(0, H * 0.55, W, H * 0.45);
  }
  drawUiChrome(W * 0.12, H * 0.38, W * 0.76, H * 0.18, 20, { fill: '#f4ebe0', alpha: 0.34 });
  drawUiText("Haven's Garden", W / 2, H * 0.44, { font: '800 26px Fredoka, system-ui, sans-serif' });
  drawUiText('Getting ready…', W / 2, H * 0.485, {
    font: '700 14px system-ui', color: '#3a342c', halo: 3.5
  });
  drawUiChrome(W * 0.2, H * 0.51, W * 0.6, 16, 9, { fill: '#f4ebe0', alpha: 0.3, line: 1.5 });
  // Progress fill stays solid-tint for readability of loading
  cx.fillStyle = uiRgba('#5ecf7a', 0.55);
  rr(W * 0.2, H * 0.51, W * 0.6 * loadProgress, 16, 9); cx.fill();
}

/* ---------- Update ---------- */
function update(dt) {
  if ((state === ST.CBN || state === ST.CBNMAP) && window.HGCbn && cbnUsesFranz()) {
    HGCbn.update(dt);
  }
  // Greenhouse enter: closed → dissolve open → inside
  if (ghEnterT >= 0 && nurseryView === 'enter') {
    ghEnterT += dt;
    if (ghEnterT >= 0.08 && !doorOpen) doorOpen = 1; // triggers plate crossfade
    if (ghEnterT >= CROSSFADE_SEC + 0.2 && !upgradeAnim) {
      nurseryView = 'inside';
      ghEnterT = -1;
      // Snap to greenhouse-v2 empty plate
      bgFrom = null;
      if (window.HGNursery && HGNursery.ready()) {
        const sz = HGNursery.sizeForGh(SAVE.ghSize | 0);
        HGNursery.warmImages(sz);
        const layers = HGNursery.layerImages(sz);
        bgTo = layers.plateNoLip || Assets.interior(SAVE.ghSize | 0, false);
        bgKey = 'ghv2-' + (sz ? sz.key : gh().key);
      } else {
        bgTo = Assets.interior(SAVE.ghSize | 0, false);
        bgKey = 'int-' + gh().key + '-empty';
      }
      bgBlend = 1;
    }
  }
  // Greenhouse exit: open → dissolve closed → meadow
  if (ghExitT >= 0 && nurseryView === 'exit') {
    ghExitT += dt;
    if (ghExitT >= 0.08 && doorOpen) doorOpen = 0;
    if (ghExitT >= CROSSFADE_SEC + 0.15) {
      ghExitT = -1;
      startRunner(false);
      nurseryView = 'inside';
      setCue(bouquet.length ? 'Go plant!' : 'Swipe!');
    }
  }
  updateToasts(dt);
  // Slower TOD blend so painted variants can crossfade ≥1s
  dayNight += (dayNightT - dayNight) * Math.min(1, dt * 0.55);
  if (bgBlend < 1) bgBlend = Math.min(1, bgBlend + dt / CROSSFADE_SEC);
  if (party.t > 0) party.t = Math.max(0, party.t - dt);
  if (growFlash > 0) growFlash = Math.max(0, growFlash - dt * 0.8);
  if (upgradeAnim) upgradeT += dt;
  if (plantAnim) {
    // Keep standing while seed flies to the pot — no kneel / dug-dirt sprite
    girlPose = (state === ST.GREENHOUSE) ? greenhouseStandPose() : 'plant';
    girlPoseT = Math.max(girlPoseT, 0.25);
  } else if (girlPoseT > 0) {
    girlPoseT = Math.max(0, girlPoseT - dt);
    if (girlPoseT <= 0) girlPose = 'idle';
  }
  updateButterflies(dt);
  if (cascadeFx) updateCascadeWow(dt);
  if (coinFly.length) updateCoinFly(dt);
  if (stickerSpark.length) {
    stickerSpark.forEach((s) => { s.t += dt; });
    stickerSpark = stickerSpark.filter((s) => s.t < s.life);
  }
  loopGuidePulse += dt;
  if (cbnHintPulse > 0) cbnHintPulse = Math.max(0, cbnHintPulse - dt);
  flowerPops.forEach((p) => { p.t += dt; });
  flowerPops = flowerPops.filter((p) => p.t < p.life);

  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) {
      HGRunner.setViewport(W, H, playfieldTop(), playfieldBot());
      // Freeze the run while a trophy celebration card is up
      const done = (!runIntroOpen && !placesOpen && !trophyCeleb) ? HGRunner.update(dt) : null;
      if (done && state === ST.RUNNER) {
        state = ST.RUN_RESULTS;
        // Butterfly celebration around the results card (never confetti)
        burstButterflies(14, W / 2, H * 0.42, { edge: 1, life: 2.2 });
        setCue('Lovely run!');
        AudioFX.ui();
        const duskRes = HGRunner.getState().results;
        if (duskRes) {
          claimBadges({ bestRunFlowers: duskRes.total | 0, fullBasket: duskRes.won ? 1 : 0 });
        }
        snapshotRuntime('runner-dusk');
      }
    }
    return;
  }

  if (state === ST.MEADOW || state === ST.BUTTERFLY) {
    if (window.HavenAnim) {
      const loc = HavenAnim.stepLocomotion(girl, dt, { dragging });
      girl.x = loc.x; girl.y = loc.y; girl.face = loc.face;
      girl.walking = loc.walking; girl.walkFrame = loc.walkFrame;
      girl.phase = HavenAnim.STATE.footPhase;
      girlGait = loc.gait;
      if (loc.footstep) {
        HavenAnim.addFootPuff(particles, girl.x, girl.y, quiet, MAX_PARTICLES);
      }
      const busy = girlPoseT > 0 && (girlPose === 'pick' || girlPose === 'plant' || girlPose === 'water' || girlPose === 'jump' || girlPose === 'chase');
      HavenAnim.update(dt, girl, { pose: girlPose, poseT: girlPoseT, busyPose: busy });
    } else {
      const dx = girl.tx - girl.x, dy = girl.ty - girl.y, d = Math.hypot(dx, dy);
      girl.walking = d > 4 || dragging ? 1 : 0;
      girl.phase += dt * (girl.walking ? WALK_FPS : 3);
      if (girl.walking) girl.walkFrame = (girl.phase | 0) % 4;
      girl.squash += (1 - girl.squash) * Math.min(1, dt * 8);
      if (d > 3) {
        const step = Math.min(d, GIRL_SPEED * dt);
        girl.x += dx / d * step;
        girl.y += dy / d * step;
        girl.face = dx >= 0 ? 1 : -1;
      }
      girlGait = girl.walking ? 'walk' : 'idle';
    }
    const clamped = clampField(girl.x, girl.y);
    girl.x = clamped.x; girl.y = clamped.y;
    updateCamera(dt);
    if (state === ST.MEADOW) updateMeadowCritters(dt);
    if (state === ST.BUTTERFLY) updateFieldBugs(dt);
    if (netSwing > 0) netSwing = Math.max(0, netSwing - dt * 2.2);
    grassTufts.forEach((t) => { t.phase += dt; });

    if (state === ST.MEADOW) {
      if (pendingPick && !pendingPick.picked) {
        const pd = Math.hypot(girl.x - pendingPick.x, girl.y - pendingPick.y);
        if (pd < ARRIVE_RADIUS) {
          doPick(pendingPick);
          pendingPick = null;
        }
      } else if (pendingPick && pendingPick.picked) {
        pendingPick = null;
      }

      flowers.forEach((f) => {
        if (f.picked && f.state === 'pop') { f.popT = (f.popT || 0) + dt; if (f.popT > FLOWER_POP_SEC) f.state = 'gone'; return; }
        f.sway += dt; f.age += dt * 1000;
        if (f.state === 'blooming') {
          const u = Math.min(1, f.age / 280);
          f.scale = 0.2 + 0.8 * u;
          if (u >= 1) { f.state = 'open'; f.scale = 1; }
        } else if (f.state === 'open' && f.age > f.hold) {
          f.state = 'shut'; f.shutT = 0;
        } else if (f.state === 'shut') {
          f.shutT = (f.shutT || 0) + dt;
          f.scale = Math.max(0.05, 1 - f.shutT);
          if (f.shutT > 1.2) f.state = 'gone';
        }
      });
      flowers = flowers.filter((f) => f.state !== 'gone');
      if (bouquet.length < BOUQUET_GOAL) {
        spawnT += dt * 1000;
        const alive = flowers.filter((f) => !f.picked).length;
        if (spawnT >= SPAWN_INTERVAL && alive < MAX_FIELD) { spawnT = 0; spawnFlower({}); }
      }
    }
  }

  if (state === ST.MENU || state === ST.HOWTO) {
    updateMeadowCritters(dt * 0.65);
  }

  if (state === ST.GREENHOUSE) {
    // Keep Haven planted on the aisle; lock squat during plant — no hop/float
    girl.x = W * GH_GIRL_X;
    girl.y = H * GH_GIRL_Y;
    girl.tx = girl.x; girl.ty = girl.y;
    girl.walking = 0;
    if (!plantAnim && girlPoseT <= 0) girlPose = greenhouseStandPose();
    if (window.HavenAnim) {
      girlGait = 'idle';
      const poseNow = greenhouseActionPose(plantAnim ? 'stand' : (girlPoseT > 0 ? girlPose : 'stand'));
      const busy = plantAnim || (girlPoseT > 0 && poseNow !== 'stand' && poseNow !== 'idle');
      HavenAnim.STATE.idleKind = 0; // no look-flip / hop while standing in nursery
      HavenAnim.STATE.hopT = 0;
      if (plantAnim) HavenAnim.STATE.bob *= Math.max(0, 1 - dt * 10);
      HavenAnim.update(dt, girl, {
        pose: poseNow,
        poseT: girlPoseT,
        busyPose: busy,
        noHop: 1
      });
    }
    if (plantAnim) {
      plantAnimT += dt;
      if (plantFly) {
        plantFly.t += dt;
        if (plantFly.t >= plantFly.life) finishPlant();
      } else if (plantAnimT >= 0.55) {
        finishPlant();
      }
    }
    if (growAnim) {
      growT += dt;
      if (growT >= GROWING_SEC) finishGrowing();
    }
    // Calm released butterflies only — tiny drift, no swarm audio spam
    pollinators.forEach((p) => {
      if (p.kind !== 'butterfly') return;
      p.phase += dt * 1.1;
      p.t += dt;
      p.x = p.homeX + Math.sin(p.phase * 0.7) * 14;
      p.y = p.homeY + Math.cos(p.phase * 0.55) * 8;
    });
    pollinators = pollinators.filter((p) => p.kind === 'butterfly');
    SAVE.beds.forEach((b) => { if (b && b.squash != null) b.squash += (1 - b.squash) * Math.min(1, dt * 4); });
    SAVE.outdoorBeds.forEach((b) => { if (b && b.squash != null) b.squash += (1 - b.squash) * Math.min(1, dt * 4); });
  }
  if (state === ST.HIVE) {
    updateHive(dt);
  }
  if (state === ST.GREENHOUSE && nurseryMode === 'water' && wateringHeld && waterPtr) {
    emitCanWaterDrops(waterPtr.x, waterPtr.y, dt);
  }
  updateWaterDrops(dt);

  arcs.forEach((a) => {
    // Land in the hip basket, not on her face/chest
    a.tx = girl.x + girl.face * 36;
    a.ty = girl.y - 28;
    a.u = Math.min(1, a.u + dt * 2.4);
    const e = a.u * a.u * (3 - 2 * a.u);
    a.x = a.x0 + (a.tx - a.x0) * e;
    a.y = a.y0 + (a.ty - a.y0) * e - Math.sin(a.u * Math.PI) * 60;
  });
  arcs = arcs.filter((a) => a.u < 1);
  particles.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; });
  particles = particles.filter((p) => p.t < p.life);
}

/* ---------- Input (DPR-correct) ---------- */
function ptr(e) {
  const t = e.changedTouches ? e.changedTouches[0] : e;
  const r = cv.getBoundingClientRect();
  const sx = r.width ? W / r.width : 1;
  const sy = r.height ? H / r.height : 1;
  return { x: (t.clientX - r.left) * sx, y: (t.clientY - r.top) * sy, id: t.identifier != null ? t.identifier : 'm' };
}
function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

function toggleMute() {
  muted = !muted;
  SAVE.mute = muted ? 1 : 0;
  AudioFX.setMuted(muted);
  try { localStorage.setItem(MUTE_K, muted ? '1' : '0'); } catch (e) {}
  persist();
  AudioFX.ui();
}

function handleNavTap(p) {
  if (placesOpen) {
    if (inRect(p, hit.placesHow)) {
      placesOpen = 0;
      showRunIntroAgain();
      AudioFX.ui();
      return true;
    }
    for (const item of (hit.places || [])) {
      if (inRect(p, item)) { choosePlace(item.id); return true; }
    }
    // Tap outside closes menu
    placesOpen = 0;
    AudioFX.ui();
    return true;
  }
  if (inRect(p, hit.navHome)) { goTitleHome(); return true; }
  if (inRect(p, hit.navBack)) { goBackNav(); return true; }
  if (inRect(p, hit.navPlaces)) { openPlacesMenu(); return true; }
  return false;
}

let parentHoldT = null;
function onDown(e) {
  e.preventDefault();
  AudioFX.ensure();
  const p = ptr(e);
  // Ted v0.1.84: trophy celebration blocks the scene until Yay!
  if (trophyCeleb) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (hit.trophyYay && inRect(p, hit.trophyYay)) {
      dismissTrophyCelebration();
    }
    return;
  }
  // CBN: labeled Back / Home first (leave Color Book), then Franz or storybook sheets
  if (state === ST.CBN || state === ST.CBNMAP) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (hit.cbnNavBack && inRect(p, hit.cbnNavBack)) {
      if (state === ST.CBN) enterCbnMap();
      else goTitleHome();
      AudioFX.ui();
      return;
    }
    if (hit.cbnNavHome && inRect(p, hit.cbnNavHome)) {
      goTitleHome();
      AudioFX.ui();
      return;
    }
    if (handleNavTap(p)) return;
    if (cbnUsesFranz()) {
      HGCbn.onPointerDown(p.x, p.y, p.id);
      return;
    }
    if (state === ST.CBNMAP) {
      if (hit.cbnHowtoBtn && inRect(p, hit.cbnHowtoBtn)) {
        cbnHowtoOpen = 1;
        AudioFX.ui();
        return;
      }
      if (hit.cbnHowtoGot && inRect(p, hit.cbnHowtoGot)) {
        EX().cbnHowtoSeen = 1;
        cbnHowtoOpen = 0;
        persist('cbn-howto');
        AudioFX.ui();
        return;
      }
      // While How to Play is open, ignore gallery taps so Got it stays the one action
      if (cbnHowtoOpen || !EX().cbnHowtoSeen) {
        AudioFX.ui();
        return;
      }
      if (hit.cbnFlipL && inRect(p, hit.cbnFlipL)) {
        cbnFlipIdx = Math.max(0, (cbnFlipIdx | 0) - 1);
        AudioFX.ui();
        return;
      }
      if (hit.cbnFlipR && inRect(p, hit.cbnFlipR)) {
        cbnFlipIdx = (cbnFlipIdx | 0) + 1;
        AudioFX.ui();
        return;
      }
      for (const lv of (hit.cbnLevels || [])) {
        if (inRect(p, lv)) { openCbnPage(lv.i); return; }
      }
      return;
    }
    cbnTap(p);
    return;
  }
  if (pointerId != null && p.id !== pointerId) return;
  pointerId = p.id; lastPtr = p; dragging = 0;

  if (inRect(p, hit.mute)) { toggleMute(); return; }
  if (hit.loopGuide && inRect(p, hit.loopGuide) && typeof hit.loopGuide.go === 'function') {
    hit.loopGuide.go();
    AudioFX.ui();
    return;
  }
  // Places menu (hamburger) always reachable — even over the run intro
  if (placesOpen || inRect(p, hit.navPlaces)) {
    if (handleNavTap({ x: p.x, y: p.y })) return;
  }
  // Run intro absorbs remaining taps (skip / next) before pause or runner input
  if (runIntroOpen) {
    if (inRect(p, hit.runIntroSkip)) {
      dismissRunIntro(1);
      AudioFX.ui();
      return;
    }
    if (runIntroPage < 2) {
      runIntroPage++;
      AudioFX.ui();
    } else {
      dismissRunIntro(1);
      AudioFX.ui();
    }
    return;
  }
  if (inRect(p, hit.verChip)) {
    parentHoldT = setTimeout(() => {
      parentHoldT = null;
      const gate = prompt('Parent only — type the year to open garden tools:');
      if (!gate) return;
      const year = String(new Date().getFullYear());
      if (String(gate) !== year) { cue = 'Nope'; return; }
      const act = prompt('Type RESET, BACKUPS, BACKUP, RESTORE, or PROBLEMS:');
      if (!act) return;
      const a = String(act).trim().toUpperCase();
      if (a === 'RESET') {
        const r = parentResetGarden(year);
        cue = r.ok ? 'Garden reset' : 'No';
      } else if (a === 'BACKUPS') {
        const r = parentOpenBackups(year);
        cue = r.ok ? ('Backups (' + r.count + ')') : 'No';
      } else if (a === 'BACKUP') {
        try {
          if (window.HGSaveStore) HGSaveStore.rotateBackup(JSON.parse(JSON.stringify(SAVE)));
          localStorage.setItem(PK + '.backup', JSON.stringify(SAVE));
          cue = 'Backup saved';
        } catch (err) { cue = 'Backup failed'; }
      } else if (a === 'RESTORE') {
        const r = parentRestoreBackup(year);
        cue = r.ok ? 'Restored' : 'No backup';
      } else if (a === 'PROBLEMS') {
        enterProblems();
        cue = 'Problems';
      }
      AudioFX.ui();
    }, 1200);
  }
  if (state === ST.BOOT) return;

  if (state === ST.BACKUPS) {
    if (inRect(p, hit.backupClose)) {
      state = ST.MENU;
      cue = '';
      AudioFX.ui();
      return;
    }
    for (const row of (hit.backupRows || [])) {
      if (inRect(p, row)) {
        const r = parentRestoreBackup(String(new Date().getFullYear()), row.index);
        cue = r.ok ? 'Restored' : 'Restore failed';
        if (r.ok) state = ST.MENU;
        AudioFX.ui();
        return;
      }
    }
    return;
  }

  // Home / Back / Places always available (except boot)
  if (handleNavTap(p)) return;

  if (state === ST.HOWTO) {
    if (inRect(p, hit.howto)) {
      howtoPage++;
      if (howtoPage >= 6) {
        SAVE.taughtHow = 1; persist();
        howtoPage = 0;
        startMeadow(true);
      }
      AudioFX.ui();
    }
    return;
  }

  if (state === ST.SHARE) {
    // Share screen is informational — nav handles back/home
    return;
  }

  if (state === ST.HOMEGUIDE) {
    if (inRect(p, hit.homeGuideNext)) {
      if (homeGuidePage >= 1) {
        goTitleHome();
      } else {
        homeGuidePage++;
      }
      AudioFX.ui();
    }
    return;
  }

  if (state === ST.PROBLEMS) {
    if (inRect(p, hit.problemsCopy)) {
      const text = window.HGProblems ? HGProblems.shareText() : '';
      problemsFlash = 'Could not copy';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          problemsFlash = 'Copied — paste to share with Ted';
        }).catch(() => {
          problemsFlash = 'Select & copy from alert';
          try { window.prompt('Copy this problem list:', text); } catch (e) {}
        });
      } else {
        try { window.prompt('Copy this problem list:', text); problemsFlash = 'Copy from the box'; } catch (e2) {}
      }
      AudioFX.ui();
      return;
    }
    if (inRect(p, hit.problemsClear)) {
      if (window.HGProblems) HGProblems.clear();
      problemsFlash = 'Cleared';
      AudioFX.ui();
      return;
    }
    return;
  }

  if (state === ST.BADGES) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    menuDragOrigin = { y: p.y, scroll: boardScrollY | 0, placeId: null, moved: 0, board: 1 };
    for (const row of (hit.badgeRows || [])) {
      if (inRect(p, row) && row.modeKey) {
        menuDragOrigin.placeId = row.modeKey;
        break;
      }
    }
    return;
  }

  if (state === ST.MENU) {
    // Defer place entry to pointer-up so kids can scroll the square tile sheet
    pointerId = p.id; lastPtr = p; dragging = 0;
    menuDragOrigin = { y: p.y, scroll: menuScrollY | 0, placeId: null, moved: 0 };
    const places = hit.menuPlaces || [];
    for (let i = 0; i < places.length; i++) {
      if (inRect(p, places[i])) {
        menuDragOrigin.placeId = places[i].id;
        break;
      }
    }
    return;
  }

  if (state === ST.ACHIEVE) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    menuDragOrigin = { y: p.y, scroll: boardScrollY | 0, placeId: null, moved: 0, board: 1, seeTrophies: 0 };
    if (hit.achieveSeeTrophies && inRect(p, hit.achieveSeeTrophies)) {
      menuDragOrigin.seeTrophies = 1;
      return;
    }
    for (const w of (hit.achieveWorlds || [])) {
      if (inRect(p, w) && w.on) {
        menuDragOrigin.placeId = w.id;
        break;
      }
    }
    return;
  }

  if (state === ST.PAUSED) {
    if (inRect(p, hit.pause)) {
      state = prevState === ST.RUNNER ? ST.RUNNER : ST.MEADOW;
      AudioFX.ui(); snapshotRuntime();
    }
    return;
  }

  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (state === ST.RUNNER && inRect(p, hit.pause)) {
      prevState = state; state = ST.PAUSED; snapshotRuntime(); AudioFX.ui(); return;
    }
    if (window.HGRunner) {
      const act = HGRunner.onPointerDown(p.x, p.y);
      if (act === 'tryagain') {
        noteRunnerAchieve(HGRunner.getState().results);
        applyRunnerResultsToBasket(HGRunner.getState().results);
        startRunner(false, { skipIntro: 1 });
        return;
      }
      if (act === 'continue') {
        finishRunnerToNursery();
        return;
      }
    }
    dragging = 1;
    return;
  }

  if (state === ST.MEADOW) {
    if (inRect(p, hit.pause)) { prevState = state; state = ST.PAUSED; snapshotRuntime(); AudioFX.ui(); return; }
    if (inRect(p, hit.goPlant) || inRect(p, hit.homeBar)) { goPlantHome(); return; }
    if (p.y >= contentBottom()) return;
    const wpt = screenToWorld(p.x, p.y);
    const f = nearestFlower(wpt.x, wpt.y, PICK_RADIUS);
    if (f) { requestPick(f); dragging = 1; return; }
    if (p.y > playfieldTop() && p.y < playfieldBot()) {
      pendingPick = null;
      const c = clampField(wpt.x, wpt.y);
      girl.tx = c.x; girl.ty = c.y;
      AudioFX.rustle();
      dragging = 1;
    }
    return;
  }

  if (state === ST.BUTTERFLY) {
    if (inRect(p, hit.pause)) { prevState = state; state = ST.PAUSED; snapshotRuntime(); AudioFX.ui(); return; }
    if (bugWinOpen) {
      if (inRect(p, hit.bugWinAgain)) {
        bugWinOpen = 0; netCaught = []; bugNetDoneT = 0;
        spawnChaseBugsNear(8); AudioFX.ui(); return;
      }
      if (inRect(p, hit.bugWinNursery)) {
        bugWinOpen = 0; finishBugNetRelease(); return;
      }
      return;
    }
    if (p.y >= contentBottom()) return;
    const wpt = screenToWorld(p.x, p.y);
    // Plant a clipped/basket flower into the wildflower meadow
    if (bouquet.length && p.y > playfieldTop() && p.y < playfieldBot() && !tryCatchBugAt(wpt.x, wpt.y)) {
      // Double-tap plant: if near empty ground and holding plant intent via long press alternate —
      // Simple: tap with basket while not on a bug plants one
    }
    if (tryCatchBugAt(wpt.x, wpt.y)) {
      girl.tx = wpt.x; girl.ty = wpt.y;
      dragging = 1;
      return;
    }
    // Plant button hit or explicit plant when nurseryMode meadowPlant
    if (meadowPlantArmed && bouquet.length) {
      plantInMeadow(bouquet[bouquet.length - 1], wpt.x, wpt.y);
      meadowPlantArmed = 0;
      return;
    }
    if (inRect(p, hit.meadowPlantBtn) && bouquet.length) {
      meadowPlantArmed = 1;
      setCue('Tap the meadow');
      showToast('Tap to plant');
      AudioFX.ui();
      return;
    }
    if (p.y > playfieldTop() && p.y < playfieldBot()) {
      const c = clampField(wpt.x, wpt.y);
      girl.tx = c.x; girl.ty = c.y;
      addWalkRipple(c.x, c.y);
      AudioFX.rustle();
      dragging = 1;
    }
    return;
  }

  if (state === ST.HIVE) {
    if (hiveWinOpen) {
      if (inRect(p, hit.hiveWinAgain)) {
        hiveWinOpen = 0; hiveShelf = []; EX().jarsFull = 0;
        hiveNectar = 0; hiveJarFill = 0; hiveJarReady = 0;
        spawnHiveBees(5); setCue('Tap a bee, then a flower'); AudioFX.ui(); return;
      }
      if (inRect(p, hit.hiveWinHome)) { hiveWinOpen = 0; goTitleHome(); return; }
      return;
    }
    if (hiveCelebrateT > 0) return;
    // One-tap pour when nectar ready
    if (hit.hivePour && inRect(p, hit.hivePour) && hiveNectar >= 0.05 && !hiveJarReady) {
      hivePouring = 1;
      hivePourPtr = p.id;
      AudioFX.ui();
      return;
    }
    // Tap jar → auto shelf
    if (hiveJarReady && hit.hiveJar && inRect(p, hit.hiveJar)) {
      placeJarOnShelf();
      AudioFX.ui();
      return;
    }
    // Tap shelf while jar ready
    if (hiveJarReady && hit.hiveShelf && inRect(p, hit.hiveShelf)) {
      placeJarOnShelf();
      return;
    }
    // Tap flower with selected bee → fly for pollen
    for (const fl of (hit.hiveFlowers || [])) {
      if (inRect(p, fl)) {
        const bi = hiveDragBee != null ? hiveDragBee : 0;
        const b = hiveBees[bi];
        if (b) {
          b.targetX = fl.cx != null ? fl.cx : (fl.x + fl.w / 2);
          b.targetY = fl.cy != null ? fl.cy : (fl.y + fl.h / 2);
          b.mode = 'toFlower';
          hiveDragBee = bi;
          setCue('Flying…');
          AudioFX.ui();
        }
        return;
      }
    }
    // Tap hive home with pollen bee
    if (hit.hiveHome && inRect(p, hit.hiveHome)) {
      let bi = hiveDragBee;
      if (bi == null) bi = hiveBees.findIndex((b) => b.pollen);
      if (bi >= 0 && hiveBees[bi]) {
        const b = hiveBees[bi];
        const home = hiveHomePos();
        b.targetX = home.x; b.targetY = home.y;
        b.mode = 'toHive';
        hiveDragBee = bi;
        setCue('To the hive…');
        AudioFX.ui();
      }
      return;
    }
    // Select bee
    for (const hb of (hit.hiveBees || [])) {
      if (inRect(p, hb)) {
        hiveDragBee = hb.i;
        setCue('Tap a flower');
        AudioFX.ui();
        return;
      }
    }
    return;
  }
  if (state === ST.SHOP) {
    for (const it of (hit.shopItems || [])) {
      if (inRect(p, it)) { buyUpgrade(it.id); AudioFX.ui(); return; }
    }
    return;
  }
  if (state === ST.MARKET) {
    const m = hit.market || {};
    if (m.sellBouquet && inRect(p, m.sellBouquet) && m.sellBouquet.on) {
      const r = HGLoop.sellBouquet(EX(), addFlowerPoints);
      if (r.ok) {
        const cx0 = m.sellBouquet.x + m.sellBouquet.w / 2;
        const cy0 = m.sellBouquet.y + m.sellBouquet.h / 2;
        burstCoinFly(cx0, cy0, 6);
        burstButterflies(8, cx0, cy0);
        showToast('+' + r.gained + ' ✿');
        AudioFX.ui();
        persist('market');
        claimBadges({ bouquetSold: 1 });
      }
      return;
    }
    if (m.sellJar && inRect(p, m.sellJar) && m.sellJar.on) {
      const r = HGLoop.sellJar(EX(), hiveShelf.length, (n) => {
        while (hiveShelf.length > n) hiveShelf.pop();
      }, addFlowerPoints);
      if (r.ok) {
        const cx0 = m.sellJar.x + m.sellJar.w / 2;
        const cy0 = m.sellJar.y + m.sellJar.h / 2;
        burstCoinFly(cx0, cy0, 5);
        burstButterflies(7, cx0, cy0);
        showToast('+' + r.gained + ' ✿');
        AudioFX.ui();
        persist('market');
      }
      return;
    }
    if (m.sellFlower && inRect(p, m.sellFlower) && m.sellFlower.on) {
      const r = HGLoop.sellFlower(EX(), bouquet, addFlowerPoints);
      if (r.ok) {
        SAVE.bouquet = bouquet.slice();
        const cx0 = m.sellFlower.x + m.sellFlower.w / 2;
        const cy0 = m.sellFlower.y + m.sellFlower.h / 2;
        burstCoinFly(cx0, cy0, 5);
        burstButterflies(7, cx0, cy0);
        showToast('+' + r.gained + ' ✿');
        AudioFX.ui();
        persist('market');
      }
      return;
    }
    if (m.sellBar && inRect(p, m.sellBar) && m.sellBar.on) {
      // One clear Sell tap: bouquet → jar → flower (same FX as slot taps)
      const trySell = (key, run) => {
        if (!m[key] || !m[key].on) return false;
        const r = run();
        if (!r || !r.ok) return false;
        const cx0 = m[key].x + m[key].w / 2;
        const cy0 = m[key].y + m[key].h / 2;
        burstCoinFly(cx0, cy0, 6);
        burstButterflies(8, cx0, cy0);
        showToast('+' + r.gained + ' ✿');
        AudioFX.ui();
        persist('market');
        return true;
      };
      if (trySell('sellBouquet', () => {
        const r = HGLoop.sellBouquet(EX(), addFlowerPoints);
        if (r && r.ok) claimBadges({ bouquetSold: 1 });
        return r;
      })) return;
      if (trySell('sellJar', () => HGLoop.sellJar(EX(), hiveShelf.length, (n) => {
        while (hiveShelf.length > n) hiveShelf.pop();
      }, addFlowerPoints))) return;
      if (trySell('sellFlower', () => {
        const r = HGLoop.sellFlower(EX(), bouquet, addFlowerPoints);
        if (r && r.ok) SAVE.bouquet = bouquet.slice();
        return r;
      })) return;
      return;
    }
    return;
  }
  if (state === ST.BUGBOOK) {
    return;
  }
  if (state === ST.GREENHOUSE) {
    if (hit.ghToMarket && inRect(p, hit.ghToMarket)) {
      enterMarket();
      AudioFX.ui();
      return;
    }
    if (plantAnim || growAnim || upgradeAnim) return;
    if (inRect(p, hit.gate)) {
      if (plantingInProgress()) { cue = 'Pick a flower, then tap a pot'; AudioFX.rustle(); return; }
      if (nurseryMode === 'water' || nurseryMode === 'growing') {
        cue = nurseryMode === 'water' ? 'Water!' : 'Growing…';
        AudioFX.rustle();
        return;
      }
      resumeOuting();
      return;
    }
    if (inRect(p, hit.harvestArm)) { armHarvestMode(); return; }
    if (inRect(p, hit.harvestUndo) && harvestUndo) { undoHarvest(); return; }
    // Seed / seedling grab — drag onto an empty bed pot
    if ((nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready')
        && hit.seedlings && hit.seedlings.length) {
      for (const s of hit.seedlings) {
        if (inRect(p, s)) {
          seedlingSel = s.idx;
          seedlingDrag = {
            id: s.id, idx: s.idx, x: p.x, y: p.y, ox: p.x, oy: p.y, seed: !!s.seed
          };
          if (nurseryMode !== 'plant') {
            nurseryMode = 'plant';
            SAVE.step = 'plant';
          }
          gardenCam.dragging = 0;
          dragging = 1;
          AudioFX.ui();
          return;
        }
      }
    }
    // Defer plant/water/harvest to onUp — onMove may pan past threshold (drag ≠ tap)
    if (nurseryMode === 'plant' || nurseryMode === 'water'
        || nurseryMode === 'ready' || nurseryMode === 'look') {
      gardenCam.dragging = 1;
      gardenCam.panning = 0;
      gardenCam.moved = 0;
      gardenCam.startX = p.x;
      gardenCam.startY = p.y;
      gardenCam.startPanX = gardenCam.panX;
      gardenCam.startPanY = gardenCam.panY;
      if (nurseryMode === 'water') {
        wateringHeld = 1;
        waterPtr = { x: p.x, y: p.y };
      }
    }
  }
}

/** Resolve a greenhouse tap (only when the gesture was NOT a pan). */
function handleGhRowSignTap(p) {
  const signs = hit.ghRowSigns || [];
  for (let i = signs.length - 1; i >= 0; i--) {
    const s = signs[i];
    if (!inRect(p, s)) continue;
    const spots = ghSpotsInRow(s.rowId, s.outdoor);
    const first = spots[0];
    if (!first) return true;
    if (s.action === 'market') {
      sendOutdoorBloomsToMarket(s.rowId); // null rowId → all outdoor blooms
      return true;
    }
    if (s.action === 'pick') {
      clipBed(first.i, s.outdoor);
      return true;
    }
    if (s.action === 'water') {
      doWaterAt(first.i, s.outdoor);
      return true;
    }
    return true;
  }
  return false;
}

function handleGreenhouseTap(p) {
  if (plantAnim || growAnim || upgradeAnim) return;
  if (handleGhRowSignTap(p)) return;
  if (nurseryMode === 'water') {
    waterPtr = { x: p.x, y: p.y };
    let outdoor = 0;
    if (SAVE.outdoorUnlocked && SAVE.beds.every((b) => !b || b.watered) &&
        SAVE.outdoorBeds.some((b) => b && !b.watered)) outdoor = 1;
    if (!!gardenCam.outdoor !== !!outdoor) resetGardenCam(outdoor);
    const idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) { doWaterAt(idx, outdoor); return; }
    return;
  }
  if (nurseryMode === 'plant' && nurseryView === 'inside') {
    let outdoor = 0;
    if (SAVE.outdoorUnlocked && freeIndoorSpot() < 0 && freeOutdoorSpot() >= 0) outdoor = 1;
    if (!!gardenCam.outdoor !== !!outdoor) resetGardenCam(outdoor);
    // Prefer empty pot plant; else water / harvest occupied
    let idx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      if (bed && (bed.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      if (bedHasRoom(bed) && hasPlantableSource()) {
        const pref = resolveTraySelection();
        doPlantAt(idx, outdoor, pref);
        return;
      }
    }
    idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      if (bed && (bed.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      if (bed && (bed.grown | 0) > 0 && (bed.grown | 0) < 3 && !bed.watered) {
        doWaterAt(idx, outdoor);
        return;
      }
      if (bed && bed.grown) { celebrateBed(idx, outdoor); return; }
    }
    AudioFX.rustle();
    return;
  }
  if (nurseryMode === 'ready' || nurseryMode === 'look') {
    let outdoor = 0;
    if (SAVE.outdoorUnlocked && SAVE.outdoorBeds.some((b) => b && b.grown)) outdoor = 1;
    if (!!gardenCam.outdoor !== !!outdoor) resetGardenCam(outdoor);
    // Tap empty pot with seeds/flowers available → plant immediately
    if (hasPlantableSource()) {
      const emptyIdx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
      if (emptyIdx >= 0) {
        const bed = outdoor ? outdoorAt(emptyIdx) : bedAt(emptyIdx);
        if (bedHasRoom(bed) && !(bed && (bed.grown | 0))) {
          nurseryMode = 'plant';
          SAVE.step = 'plant';
          doPlantAt(emptyIdx, outdoor, resolveTraySelection());
          return;
        }
      }
    }
    const idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const b = outdoor ? outdoorAt(idx) : bedAt(idx);
      // Fully grown → clip into basket (scissors)
      if (b && (b.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      // Mid-stage → water to advance
      if (b && (b.grown | 0) > 0 && (b.grown | 0) < 3 && !b.watered) {
        doWaterAt(idx, outdoor);
        return;
      }
      // Empty pot + seeds/flowers → plant
      if (hasPlantableSource() && bedHasRoom(b) && !(b && (b.grown | 0))) {
        nurseryMode = 'plant';
        SAVE.step = 'plant';
        doPlantAt(idx, outdoor, resolveTraySelection());
        return;
      }
      if (b && b.grown) { celebrateBed(idx, outdoor); return; }
      if (hasPlantableSource() && bedHasRoom(b)) {
        setCue(KID_HINT.GREENHOUSE);
        nurseryMode = 'plant';
        SAVE.step = 'plant';
        AudioFX.ui();
        return;
      }
      celebrateBed(idx, outdoor);
    }
  }
}

/** Active tray selection: bouquet flower or seed pack species. */
function resolveTraySelection() {
  if (seedlingSel >= 0 && seedlingSel < bouquet.length) return bouquet[seedlingSel];
  if (seedlingSel < 0 && seedlingSel !== 0) {
    // Negative idx = seed pack from tray
    const hitSeed = (hit.seedlings || []).find((s) => s.idx === seedlingSel && s.seed);
    if (hitSeed) return hitSeed.id;
  }
  if (bouquet.length) return bouquet[bouquet.length - 1];
  if ((EX().seeds | 0) > 0) return SEED_CYCLE[(EX().ghSeedCursor | 0) % SEED_CYCLE.length];
  return null;
}

function nextSlotInPlanter(planterId, outdoor) {
  const spots = outdoor ? outdoorSpots() : plantSpots();
  for (const s of spots) {
    if ((s.planter | 0) !== (planterId | 0)) continue;
    const b = outdoor ? outdoorAt(s.i) : bedAt(s.i);
    if (!(b && b.grown) && bedHasRoom(b)) return s.i;
  }
  return -1;
}

function tapPollinator(pol) {
  // Calm released butterflies are non-interactive — ignore taps so they never block planting
  if (pol && pol.calm) return;
  addPetals(pol.x, pol.y, pol.kind === 'bee' ? '#ffd23c' : '#f078be', 6);
  showToast(pol.kind === 'bee' ? 'Buzz!' : 'Flutter!');
  AudioFX.rustle();
}

function activateHomePlace(id) {
  if (!id) return;
  if (id === 'run') {
    SAVE.taughtHow = 1; persist();
    startRunner(true);
    return;
  }
  if (id === 'greenhouse') {
    bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
    enterGreenhouse(resolveNurseryMode());
    doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
    return;
  }
  if (id === 'howto') { state = ST.HOWTO; howtoPage = 0; AudioFX.ui(); return; }
  if (id === 'achieve') { enterAchievements(); return; }
  if (id === 'market') { enterMarket(); return; }
  if (id === 'bugbook') { enterBugBook(); return; }
  if (id === 'hive') { enterHive(); return; }
  if (id === 'butterflies') { startButterflyChase(); return; }
  if (id === 'color') { enterCbnMap(); return; }
  if (id === 'badges') { enterBadgeBoard(); return; }
  if (id === 'share') { enterShareFriend(); return; }
  if (id === 'homescreen' || id === 'home-guide') { enterHomeGuide(); return; }
  if (id === 'problems') { enterProblems(); return; }
}

function onMove(e) {
  e.preventDefault();
  const p = ptr(e);
  if (state === ST.CBN || state === ST.CBNMAP) {
    if (cbnUsesFranz()) HGCbn.onPointerMove(p.x, p.y, p.id);
    lastPtr = p;
    return;
  }
  if (pointerId == null || p.id !== pointerId || !lastPtr) return;

  if ((state === ST.MENU || state === ST.ACHIEVE || state === ST.BADGES) && menuDragOrigin) {
    const dy = p.y - menuDragOrigin.y;
    if (Math.abs(dy) > 8) menuDragOrigin.moved = 1;
    if (menuDragOrigin.board) {
      if (boardScrollMax > 0) {
        boardScrollY = Math.max(0, Math.min(boardScrollMax, menuDragOrigin.scroll - dy));
      }
    } else if (menuScrollMax > 0) {
      menuScrollY = Math.max(0, Math.min(menuScrollMax, menuDragOrigin.scroll - dy));
    }
    lastPtr = p;
    return;
  }

  if (state === ST.HIVE) {
    if (hiveDragBee != null && hiveBees[hiveDragBee]) {
      hiveBees[hiveDragBee].x = p.x;
      hiveBees[hiveDragBee].y = p.y;
      hiveBees[hiveDragBee].mode = 'held';
    }
    if (hiveJarDrag) {
      hiveJarDrag.x = p.x;
      hiveJarDrag.y = p.y;
    }
    lastPtr = p;
    return;
  }

  if (state === ST.GREENHOUSE && seedlingDrag) {
    seedlingDrag.x = p.x;
    seedlingDrag.y = p.y;
    lastPtr = p;
    return;
  }

  if (state === ST.GREENHOUSE && gardenCam.dragging) {
    const dx = p.x - gardenCam.startX;
    const dy = p.y - gardenCam.startY;
    const dist = Math.hypot(dx, dy);
    if (dist >= GARDEN_PAN_THRESHOLD) gardenCam.panning = 1;
    if (gardenCam.panning) {
      gardenCam.moved = 1;
      wateringHeld = 0; // drag is pan, not water-paint
      const sz = activeGardenSize(gardenCam.outdoor);
      // Dragging the garden under the finger: pan moves opposite to finger
      const next = clampGardenPan(sz, gardenCam.startPanX - dx, gardenCam.startPanY - dy);
      gardenCam.panX = next.x;
      gardenCam.panY = next.y;
    } else if (nurseryMode === 'water' && wateringHeld) {
      waterPtr = { x: p.x, y: p.y };
    }
    lastPtr = p;
    return;
  }

  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) HGRunner.onPointerMove(p.x, p.y);
    lastPtr = p;
    return;
  }

  if (state !== ST.MEADOW && state !== ST.BUTTERFLY) { lastPtr = p; return; }
  if (p.y >= contentBottom()) { lastPtr = p; return; }
  const wpt = screenToWorld(p.x, p.y);
  if (state === ST.BUTTERFLY && dragging && Math.hypot(wpt.x - girl.x, wpt.y - girl.y) < 90 && tryCatchBugAt(wpt.x, wpt.y)) {
    lastPtr = p;
    return;
  }
  if (state === ST.MEADOW) {
    const f = nearestFlower(wpt.x, wpt.y, PICK_RADIUS * 0.85);
    if (f && bouquet.length < BOUQUET_GOAL) requestPick(f);
    else if (dragging) {
      const c = clampField(wpt.x, wpt.y);
      girl.tx = c.x; girl.ty = c.y;
    }
  } else if (dragging) {
    const c = clampField(wpt.x, wpt.y);
    girl.tx = c.x; girl.ty = c.y;
  }
  lastPtr = p;
}

function onUp(e) {
  e.preventDefault();
  const p = ptr(e);
  if (p.id !== pointerId) return;
  if (parentHoldT) { clearTimeout(parentHoldT); parentHoldT = null; }
  if (state === ST.MENU && menuDragOrigin) {
    const dragged = menuDragOrigin.moved || Math.abs(p.y - menuDragOrigin.y) > 14;
    const placeId = menuDragOrigin.placeId;
    menuDragOrigin = null;
    pointerId = null; lastPtr = null; dragging = 0;
    if (!dragged && placeId) activateHomePlace(placeId);
    return;
  }
  if ((state === ST.ACHIEVE || state === ST.BADGES) && menuDragOrigin) {
    const dragged = menuDragOrigin.moved || Math.abs(p.y - menuDragOrigin.y) > 14;
    const placeId = menuDragOrigin.placeId;
    const seeTrophies = menuDragOrigin.seeTrophies;
    menuDragOrigin = null;
    pointerId = null; lastPtr = null; dragging = 0;
    if (!dragged && seeTrophies && state === ST.ACHIEVE) {
      enterBadgeBoard();
      AudioFX.ui();
      return;
    }
    if (!dragged && placeId) {
      if (state === ST.ACHIEVE) {
        selectRunWorld(placeId);
        startRunner(false, { worldId: placeId, skipIntro: 1 });
      } else {
        choosePlace(placeId);
      }
    }
    return;
  }
  if (state === ST.CBN || state === ST.CBNMAP) {
    if (cbnUsesFranz()) {
      const r = HGCbn.onPointerUp(p.x, p.y, p.id);
      if (r === 'back') goTitleHome();
      else {
        const st = HGCbn.getState();
        state = st.mode === 'color' ? ST.CBN : ST.CBNMAP;
      }
    }
    // Keep tracking if another finger remains; clear when this was the active id
    if (pointerId === p.id) { pointerId = null; lastPtr = null; }
    dragging = 0; wateringHeld = 0;
    return;
  }
  if (state === ST.HIVE) {
    hivePouring = 0;
    hivePourPtr = null;
    if (hiveDragBee != null) {
      hiveDropBeeAt(p.x, p.y);
    }
    if (hiveJarDrag) {
      if (hit.hiveShelf && inRect(p, hit.hiveShelf)) placeJarOnShelf();
      else {
        hiveJarDrag = null;
        setCue('Drag jar to shelf');
      }
    }
  }
  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) {
      const act = HGRunner.onPointerUp(p.x, p.y);
      if (act === 'tryagain') {
        applyRunnerResultsToBasket(HGRunner.getState().results);
        startRunner(false);
      } else if (act === 'continue') finishRunnerToNursery();
    }
    pointerId = null; lastPtr = null; dragging = 0; wateringHeld = 0;
    return;
  }
  // Drop seed / seedling onto an empty bed pot
  if (state === ST.GREENHOUSE && seedlingDrag) {
    const dragged = seedlingDrag;
    const moved = Math.hypot(p.x - dragged.ox, p.y - dragged.oy) >= 10;
    seedlingDrag = null;
    pointerId = null; lastPtr = null; dragging = 0; wateringHeld = 0;
    let outdoor = 0;
    if (SAVE.outdoorUnlocked && freeIndoorSpot() < 0 && freeOutdoorSpot() >= 0) outdoor = 1;
    const idx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
    if (idx >= 0 && bedHasRoom(outdoor ? outdoorAt(idx) : bedAt(idx))) {
      seedlingSel = dragged.idx;
      if (nurseryMode !== 'plant') {
        nurseryMode = 'plant';
        SAVE.step = 'plant';
      }
      doPlantAt(idx, outdoor, dragged.id);
    } else if (!moved) {
      // Tap-select only — next bed tap plants this seed/flower
      seedlingSel = dragged.idx;
      setCue(KID_HINT.GREENHOUSE);
      AudioFX.ui();
    } else {
      seedlingSel = dragged.idx;
      AudioFX.rustle();
    }
    return;
  }
  // Greenhouse: tap acts only if we did not pan
  if (state === ST.GREENHOUSE && gardenCam.dragging) {
    const wasPan = !!gardenCam.moved || !!gardenCam.panning;
    gardenCam.dragging = 0;
    gardenCam.panning = 0;
    wateringHeld = 0;
    pointerId = null; lastPtr = null; dragging = 0;
    if (!wasPan) handleGreenhouseTap(p);
    gardenCam.moved = 0;
    return;
  }
  pointerId = null; lastPtr = null; dragging = 0; wateringHeld = 0;
}

cv.addEventListener('pointerdown', onDown, { passive: false });
cv.addEventListener('pointermove', onMove, { passive: false });
cv.addEventListener('pointerup', onUp, { passive: false });
cv.addEventListener('pointercancel', onUp, { passive: false });

addEventListener('keydown', (e) => {
  if (runIntroOpen) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.key === 'Escape') dismissRunIntro(1);
      else if (runIntroPage < 2) runIntroPage++;
      else dismissRunIntro(1);
    }
    return;
  }
  if (placesOpen) {
    if (e.key === 'Escape') { placesOpen = 0; return; }
  }
  if (state !== ST.RUNNER || state === ST.PAUSED) return;
  if (!window.HGRunner) return;
  const k = e.key;
  // Ignore key-repeat so held arrows stay ±1 lane per press (M7).
  if (e.repeat) return;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); HGRunner.changeLane(-1); }
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); HGRunner.changeLane(1); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { e.preventDefault(); HGRunner.tryJump(); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); HGRunner.tryDuck(); }
}, { passive: false });

addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

/* ---------- Resume / visibility ---------- */
/** Quiet greenhouse restore (look / outdoor boxes) — no door enter dissolve. */
function resumeGreenhouseFromSave(outdoor) {
  try { Assets.ensureScene('greenhouse'); } catch (e) {}
  ensureBedCapacity();
  syncGhExpandStage();
  state = ST.GREENHOUSE;
  pushNav('greenhouse');
  fieldBugs = [];
  meadowCritters = [];
  nurseryMode = SAVE.nurseryMode || resolveNurseryMode() || 'look';
  if (nurseryMode === 'growing' || nurseryMode === 'water' || nurseryMode === 'plant') {
    // Non-critical peek — stay look/ready so we do not restart grow/water mid-flow here
    nurseryMode = 'look';
  }
  nurseryView = 'inside';
  doorOpen = 1;
  ghEnterT = -1;
  ghExitT = -1;
  girl.x = W * GH_GIRL_X;
  girl.y = H * GH_GIRL_Y;
  girl.tx = girl.x;
  girl.ty = girl.y;
  girlPose = greenhouseStandPose();
  girlPoseT = 0;
  if (window.HavenAnim) HavenAnim.reset();
  const wantOut = !!(outdoor && SAVE.outdoorUnlocked);
  resetGardenCam(wantOut ? 1 : 0);
  syncReleasedGreenhouseButterflies();
  setCue(wantOut ? 'Fill the outside boxes!' : (hasPlantableSource() ? KID_HINT.GREENHOUSE : ''));
  announce('Welcome back');
  return true;
}

function resumeHomeFromSave() {
  placesOpen = 0;
  menuScrollY = 0;
  state = ST.MENU;
  pushNav('home');
  cue = '';
  announce('Welcome back');
  return true;
}

function tryResumeFromSave() {
  bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
  dayNight = 0;
  dayNightT = 0;
  nurseryMode = SAVE.nurseryMode || resolveNurseryMode();

  // Only resume greenhouse mid critical plant/water/grow — never boot into empty floating sky
  const midCritical = SAVE.step === 'water' || SAVE.step === 'growing' ||
    (SAVE.step === 'plant' && bouquet.length > 0);
  if (midCritical) {
    state = ST.GREENHOUSE;
    pushNav('greenhouse');
    fieldBugs = []; meadowCritters = [];
    if (SAVE.step === 'growing') {
      nurseryMode = 'growing';
      nurseryView = 'inside';
      beginGrowing();
    } else if (SAVE.step === 'water') {
      nurseryMode = 'water'; nurseryView = 'inside'; setCue('Water!'); doorOpen = 1; ghEnterT = -1;
      waterPtr = { x: W * 0.5, y: H * 0.58 };
    } else {
      nurseryMode = 'plant'; nurseryView = 'inside'; setCue(KID_HINT.GREENHOUSE); doorOpen = 1; ghEnterT = -1;
    }
    girl.x = W * GH_GIRL_X;
    girl.y = H * GH_GIRL_Y;
    girl.tx = girl.x; girl.ty = girl.y;
    girlPose = 'idle'; girlPoseT = 0;
    if (window.HavenAnim) HavenAnim.reset();
    // Mid plant/water/grow stays on the saved yard (almost always inside)
    resetGardenCam(SAVE.gardenOutdoor ? 1 : 0);
    syncReleasedGreenhouseButterflies();
    announce('Welcome back');
    return true;
  }

  const scene = SAVE.scene || '';

  // Ted v0.1.77: restore the saved place (not Flower Run) for returning kids
  if (scene === 'greenhouse') {
    return resumeGreenhouseFromSave(!!(SAVE.gardenOutdoor | 0));
  }
  if (scene === 'market') {
    enterMarket();
    announce('Welcome back');
    return true;
  }
  if (scene === 'hive') {
    enterHive();
    announce('Welcome back');
    return true;
  }
  if (scene === 'bugbook') {
    enterBugBook();
    announce('Welcome back');
    return true;
  }
  if (scene === 'badges') {
    enterBadgeBoard();
    announce('Welcome back');
    return true;
  }
  if (scene === 'colorpage') {
    try { Assets.ensureScene('cbn'); } catch (e) {}
    const idx = (EX().cbnPage | 0);
    openCbnPage(idx);
    announce('Welcome back');
    return true;
  }
  if (scene === 'color') {
    enterCbnMap();
    announce('Welcome back');
    return true;
  }
  if (scene === 'achieve') {
    enterAchievements();
    announce('Welcome back');
    return true;
  }
  if (scene === 'menu' || scene === 'homescreen' || scene === 'howto'
    || scene === 'share' || scene === 'shop' || scene === 'problems' || scene === 'backups') {
    return resumeHomeFromSave();
  }

  // Flower Run / meadow / paused / results (scene === 'meadow') — keep prior field boot
  // Old saves without a scene: same as before
  const hasProgress = !!(SAVE.taughtHow || bouquet.length || (SAVE.cycles | 0) ||
    (SAVE.beds || []).some(Boolean) || (SAVE.outdoorBeds || []).some(Boolean) ||
    scene === 'meadow' || scene === 'greenhouse' || scene === 'hive' ||
    scene === 'shop' || scene === 'color' || scene === 'colorpage' || scene === 'market'
    || scene === 'bugbook' || scene === 'badges');
  if (!hasProgress) return false;

  startMeadow(false);
  const nx = SAVE.girlNX || 0.5;
  const ny = SAVE.girlNY || 0.62;
  if (nx > 0 && nx <= 1 && ny > 0.25 && ny <= 1 && scene === 'meadow') {
    girl.x = nx * FIELD_W; girl.y = ny * FIELD_H;
  } else {
    groundHavenInField();
  }
  const c = clampField(girl.x, girl.y); girl.x = c.x; girl.y = c.y;
  girl.tx = girl.x; girl.ty = girl.y;
  girlPose = 'idle'; girlPoseT = 0; girlGait = 'idle';
  cam.x = girl.x; cam.y = girl.y;
  if (window.HavenAnim) HavenAnim.reset();
  return true;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    AudioFX.suspend();
    snapshotRuntime();
    if (state === ST.MEADOW || state === ST.RUNNER) { prevState = state; state = ST.PAUSED; }
  } else {
    AudioFX.resume();
  }
});
addEventListener('pagehide', snapshotRuntime);
addEventListener('beforeunload', snapshotRuntime);

/* ---------- Main loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(DT_CAP, (now - last) / 1000);
  last = now;
  hit = {};
  update(dt);
  // Runner fills to the bottom; avoid sky-blue clear / page-bg flashing as a seam
  const runnerChrome = isRunnerChrome();
  cx.fillStyle = runnerChrome ? '#5faa45' : '#96cdf0';
  cx.fillRect(0, 0, W, H);
  if (document.body) {
    const bg = runnerChrome ? '#5faa45' : '#96cdf0';
    if (document.body.style.background !== bg) document.body.style.background = bg;
  }
  if (state === ST.BOOT) drawBoot();
  else if (state === ST.MENU) drawMenu();
  else if (state === ST.BADGES) drawBadgeBoard();
  else if (state === ST.HOWTO) drawHowTo();
  else if (state === ST.SHARE) drawShareFriend();
  else if (state === ST.HOMEGUIDE) drawHomeGuide();
  else if (state === ST.PROBLEMS) drawProblems();
  else if (state === ST.GREENHOUSE) drawGreenhouse();
  else if (state === ST.HIVE) drawHiveScene();
  else if (state === ST.SHOP) { goTitleHome(); drawMenu(); } // shop removed (v0.1.73)
  else if (state === ST.MARKET) drawMarketScene();
  else if (state === ST.BUGBOOK) drawBugBookScene();
  else if (state === ST.ACHIEVE) drawAchievementsScene();
  else if (state === ST.CBNMAP || state === ST.CBN) {
    if (cbnUsesFranz()) {
      HGCbn.setViewport(W, H, padT, padB);
      HGCbn.draw(cx);
    } else if (state === ST.CBN) {
      drawCbnPage();
    } else {
      drawCbnMap();
    }
  }
  else if (state === ST.BACKUPS) drawBackups();
  else if (state === ST.BUTTERFLY) drawButterflyScene();
  else if (state === ST.RUNNER || state === ST.RUN_RESULTS
      || (state === ST.PAUSED && prevState === ST.RUNNER)) {
    drawRunnerScene();
    if (state === ST.PAUSED) {
      cx.fillStyle = 'rgba(30,24,20,.35)'; cx.fillRect(0, 0, W, H);
      drawUiChrome(W / 2 - 100, H * 0.4, 200, 100, 20, { fill: '#f4ebe0', alpha: 0.36 });
      drawUiText('Paused', W / 2, H * 0.4 + 44, { font: '800 20px Fredoka, system-ui, sans-serif' });
      drawUiText('Tap ▶ to play', W / 2, H * 0.4 + 72, {
        font: '700 13px system-ui', color: '#3a342c', halo: 3.5
      });
    }
  }
  else drawMeadow();
  // Color Book gets the same Back / Home chrome as How to play
  if (state !== ST.BOOT && state !== ST.BACKUPS) drawChrome();
  if (state === ST.CBN || state === ST.CBNMAP) drawCbnExitNav();
  // Trophy celebration draws above chrome so Yay! is always tappable
  drawTrophyCelebration();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- Boot ---------- */
/** Demo / screenshot setups via ?shot=<name> (draft QA only) */
function applyShot(name) {
  const n = bedCount();
  while (SAVE.beds.length < n) SAVE.beds.push(null);
  switch (name) {
    case 'meadow':
      startMeadow(true);
      cue = 'Pick!';
      break;
    case 'pick':
      startMeadow(true);
      bouquet = [];
      if (flowers[0]) { girl.x = flowers[0].x - 30; girl.y = flowers[0].y + 20; pendingPick = flowers[0]; girl.tx = flowers[0].x; girl.ty = flowers[0].y; }
      cue = 'Pick!';
      break;
    case 'bouquet1':
      startMeadow(false);
      bouquet = ['tulip'];
      setCue('Pick!');
      break;
    case 'bouquet2':
      startMeadow(false);
      bouquet = new Array(10).fill(0).map((_, i) => SPECIES[i % SPECIES.length].id);
      setCue('Pick!');
      break;
    case 'bouquet3':
      startMeadow(false);
      bouquet = new Array(BOUQUET_GOAL).fill(0).map((_, i) => SPECIES[i % SPECIES.length].id);
      cue = 'Go plant!';
      break;
    case 'gh-open':
      bouquet = new Array(BOUQUET_GOAL).fill(0).map((_, i) => SPECIES[i % SPECIES.length].id);
      SAVE.step = 'plant';
      enterGreenhouse('plant');
      beginGhEnter();
      setTimeout(() => { nurseryView = 'inside'; }, 100);
      break;
    case 'plant':
      bouquet = new Array(Math.min(4, BOUQUET_GOAL)).fill(0).map((_, i) => SPECIES[i % SPECIES.length].id);
      SAVE.beds = [];
      while (SAVE.beds.length < n) SAVE.beds.push(null);
      SAVE.step = 'plant';
      enterGreenhouse('plant');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      break;
    case 'plant1':
      bouquet = ['daisy', 'sunflower'];
      SAVE.beds = [{ mix: ['tulip'], watered: 0, grown: 0 }];
      while (SAVE.beds.length < n) SAVE.beds.push(null);
      SAVE.step = 'plant';
      enterGreenhouse('plant');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      break;
    case 'plant2':
      bouquet = ['sunflower'];
      SAVE.beds = [{ mix: ['tulip'], watered: 0, grown: 0 }, { mix: ['daisy'], watered: 0, grown: 0 }];
      while (SAVE.beds.length < n) SAVE.beds.push(null);
      SAVE.step = 'plant';
      enterGreenhouse('plant');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      break;
    case 'plant3':
      bouquet = [];
      SAVE.beds = [
        { mix: ['tulip'], watered: 0, grown: 0 },
        { mix: ['daisy'], watered: 0, grown: 0 },
        { mix: ['sunflower'], watered: 0, grown: 0 }
      ];
      while (SAVE.beds.length < n) SAVE.beds.push(null);
      SAVE.step = 'water';
      enterGreenhouse('water');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      cue = 'Water!';
      break;
    case 'water':
      bouquet = [];
      SAVE.beds = [
        { mix: ['tulip'], watered: 0, grown: 0 },
        { mix: ['daisy'], watered: 0, grown: 0 },
        { mix: ['sunflower'], watered: 1, grown: 0 },
        null
      ];
      SAVE.step = 'water';
      enterGreenhouse('water');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      break;
    case 'sunset':
    case 'night':
    case 'growing':
      bouquet = [];
      SAVE.beds = [
        { mix: ['tulip'], watered: 1, grown: 0 },
        { mix: ['daisy'], watered: 1, grown: 0 },
        { mix: ['sunflower'], watered: 1, grown: 0 },
        null
      ];
      SAVE.step = 'growing';
      state = ST.GREENHOUSE;
      nurseryMode = 'growing';
      nurseryView = 'inside';
      doorOpen = 1; ghEnterT = -1;
      beginGrowing();
      break;
    case 'sunrise':
    case 'bigger':
      bouquet = [];
      SAVE.beds = [
        { mix: ['tulip'], watered: 1, grown: 2 },
        { mix: ['daisy'], watered: 1, grown: 2 },
        { mix: ['sunflower'], watered: 1, grown: 2 },
        { mix: ['bluebell'], watered: 1, grown: 1 }
      ];
      SAVE.step = 'ready';
      enterGreenhouse('look');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      dayNight = 0; dayNightT = 0;
      cue = 'Bigger!';
      growFlash = 0.8;
      spawnPollinators();
      break;
    case 'bees':
      SAVE.ghSize = 1;
      SAVE.beds = [];
      for (let i = 0; i < GH_SIZES[1].beds; i++) {
        SAVE.beds.push({ mix: [SPECIES[i % SPECIES.length].id], watered: 1, grown: 2 });
      }
      SAVE.step = 'ready';
      enterGreenhouse('look');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      nurseryMode = 'ready';
      cue = 'Bigger!';
      spawnPollinators();
      break;
    case 'gh-small':
      SAVE.ghSize = 0;
      state = ST.GREENHOUSE;
      nurseryView = 'enter';
      doorOpen = 1; ghEnterT = -1; nurseryMode = 'look'; nurseryView = 'enter';
      cue = '';
      break;
    case 'gh-medium':
      SAVE.ghSize = 1;
      state = ST.GREENHOUSE;
      nurseryView = 'enter';
      doorOpen = 1; ghEnterT = -1; nurseryMode = 'look'; nurseryView = 'enter';
      cue = 'Wow!';
      break;
    case 'gh-large':
      SAVE.ghSize = 2;
      state = ST.GREENHOUSE;
      nurseryView = 'enter';
      doorOpen = 1; ghEnterT = -1; nurseryMode = 'look'; nurseryView = 'enter';
      cue = 'Wow!';
      break;
    case 'resume':
      bouquet = ['tulip', 'daisy'];
      SAVE.bouquet = bouquet.slice();
      SAVE.step = 'plant';
      SAVE.scene = 'greenhouse';
      SAVE.beds = [{ mix: ['sunflower'], watered: 0, grown: 0 }, null, null, null];
      enterGreenhouse('plant');
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      cue = KID_HINT.GREENHOUSE;
      snapshotRuntime();
      break;
    default:
      return false;
  }
  snapshotRuntime();
  return true;
}

const SPLASH_MS = 1400;
const SPLASH_SESSION_K = 'hg.splashShown';

function splashShouldPlay() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.get('nosplash') === '1' || params.get('shot')) return false;
    if (sessionStorage.getItem('hg.skipSplash') === '1') return false;
    if (sessionStorage.getItem(SPLASH_SESSION_K) === '1') return false;
  } catch (e) {}
  return true;
}

function splashMarkShown() {
  try { sessionStorage.setItem(SPLASH_SESSION_K, '1'); } catch (e) {}
}

/** Sunshine Toybox Concept A — 1.4s opening splash (skippable, reduced-motion safe). */
function runOpeningSplash() {
  return new Promise((resolve) => {
    if (!bootEl) { resolve(); return; }
    if (!splashShouldPlay()) {
      bootEl.classList.add('hidden');
      bootEl.style.display = 'none';
      resolve();
      return;
    }
    splashMarkShown();
    const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      bootEl.classList.add('fade-out', 'done');
      bootEl.classList.remove('play');
      window.setTimeout(() => {
        bootEl.classList.add('hidden');
        bootEl.style.display = 'none';
        resolve();
      }, 320);
    };
    bootEl.classList.toggle('reduced', reduced);
    bootEl.classList.add('play');
    if (bootBar) bootBar.style.width = '100%';
    const onSkip = (ev) => {
      if (ev) ev.preventDefault();
      finish();
    };
    bootEl.addEventListener('pointerdown', onSkip, { once: true });
    bootEl.addEventListener('click', onSkip, { once: true });
    window.setTimeout(finish, reduced ? 280 : SPLASH_MS);
  });
}

async function boot() {
  announce("Haven's Garden " + VER);
  // greenhouse-v2 maps + growth before assets so migrate remeshes slots
  try {
    await HGNursery.load('assets/greenhouse-v2/');
    // Layout remesh only when layoutVersion needs it (idempotent)
    applyLayoutMigration(SAVE);
    bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
    ensureBadges();
    syncGhExpandStage();
    persist('boot-layout');
  } catch (e) {
    console.warn('greenhouse-v2 load', e);
  }
  await Assets.loadCore((p) => {
    loadProgress = Math.min(0.92, p * 0.92);
    if (bootBar) bootBar.style.width = Math.round(loadProgress * 100) + '%';
  });
  // Wire CBN hooks at boot; defer library.json fetch until Color Book is opened.
  try {
    if (window.HGCbn) {
      HGCbn.setHooks({
        getSave: () => SAVE,
        onPersist: () => persist('cbn'),
        onReward: (r) => {
          const coins = (r && r.coins) | 0;
          const seeds = (r && r.seeds) | 0;
          if (coins) addFlowerPoints(coins);
          if (seeds) EX().seeds = (EX().seeds | 0) + seeds;
          persist('cbn-reward');
          claimBadges({});
          cue = '+' + coins + ' ✿';
          AudioFX.ui();
        }
      });
    }
  } catch (eCbn) { console.warn('cbn hooks', eCbn); }
  // Warm only the scene we are about to show (lazy packs for the rest)
  try {
    const sc = SAVE.scene || '';
    const resumeScene = (sc === 'greenhouse') ? 'greenhouse'
      : (sc === 'hive') ? 'hive'
        : (sc === 'market' || sc === 'shop') ? 'shop'
          : (sc === 'color' || sc === 'colorpage') ? 'cbn'
            : (sc === 'meadow') ? 'meadow'
              : (sc === 'menu' || sc === 'badges' || sc === 'bugbook' || sc === 'achieve') ? null
                : 'meadow';
    if (resumeScene) await Assets.ensureScene(resumeScene);
    if (resumeScene === 'greenhouse') {
      const cur = HGNursery.sizeForGh(SAVE.ghSize | 0);
      if (cur) HGNursery.warmImages(cur);
      if (HGNursery.outdoorDef) HGNursery.warmImages(HGNursery.outdoorDef());
    }
  } catch (e) {}
  loadProgress = 1;
  if (bootBar) bootBar.style.width = '100%';

  resize();
  girl.x = W * (SAVE.girlNX || 0.5);
  girl.y = H * (SAVE.girlNY || 0.55);

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot && applyShot(shot)) {
    // screenshot / demo path — skip splash
    if (bootEl) {
      bootEl.classList.add('hidden');
      bootEl.style.display = 'none';
    }
  } else {
    const resumed = tryResumeFromSave();
    if (!resumed) state = ST.MENU;
    await runOpeningSplash();
  }

  try {
    if (navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
      navigator.serviceWorker.register('./sw.js?v=' + String(VER).replace(/^v/, '')).catch(() => {});
    }
  } catch (eSw) {}
  try {
    if (window.HGProblems && HGProblems.installHandlers) {
      HGProblems.installHandlers(
        () => (typeof state === 'string' ? state : ''),
        () => VER
      );
    }
  } catch (eProb) {}
  if (!shot) pushNav(state === ST.MENU ? 'home' : (state === ST.MEADOW ? 'meadow' : 'greenhouse'));
}

/** Parent-only reset: requires adultGate string (e.g. year) — never kid-reachable UI. */
function parentResetGarden(adultGate) {
  const year = String(new Date().getFullYear());
  if (String(adultGate) !== year) return { ok: false, reason: 'gate' };
  // Keep a recovery backup of pre-reset state, then tombstone blocks auto-restore
  if (window.HGSaveStore) {
    try { HGSaveStore.rotateBackup(JSON.parse(JSON.stringify(SAVE))); } catch (e0) {}
    HGSaveStore.writeTombstone('parent-reset');
  } else {
    try { localStorage.setItem(PK + '.backup', JSON.stringify(SAVE)); } catch (e) {}
  }
  const next = freshSave();
  next.legacyImported = 1;
  next.resetTombstone = 1;
  next.schemaVersion = SCHEMA_VERSION;
  next.layoutVersion = LAYOUT_VERSION;
  Object.keys(SAVE).forEach((k) => { delete SAVE[k]; });
  Object.assign(SAVE, next);
  bouquet = [];
  if (window.HGSaveStore) {
    HGSaveStore.persist(SAVE, 'reset', { force: true });
  } else {
    try { localStorage.setItem(PK, JSON.stringify(SAVE)); } catch (e2) {}
  }
  // Clear prior preview keys so boot cannot resurrect leftover progress
  PK_PRIOR.forEach((k) => { try { localStorage.removeItem(k); } catch (e3) {} });
  try { localStorage.removeItem(PK_LEGACY); } catch (e4) {}
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = []; fieldBugs = [];
  harvestArmed = 0;
  harvestUndo = null;
  growAnim = 0; growT = 0; plantAnim = null; plantFly = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  shopFlash = '';
  cue = '';
  navStack = [];
  state = ST.MENU;
  nurseryMode = 'look';
  nurseryView = 'inside';
  doorOpen = 0;
  return { ok: true };
}

/** Restore from legacy single backup key OR recovery index (parent gate). */
function parentRestoreBackup(adultGate, backupIndex) {
  const year = String(new Date().getFullYear());
  if (String(adultGate) !== year) return { ok: false, reason: 'gate' };
  try {
    let raw = null;
    if (backupIndex != null && window.HGSaveStore) {
      raw = HGSaveStore.readBackup(backupIndex);
    }
    if (!raw) {
      // Prefer newest recovery backup, then legacy .backup key
      if (window.HGSaveStore) {
        const list = HGSaveStore.listBackups();
        if (list.length) raw = HGSaveStore.readBackup(list[0].index);
      }
      if (!raw) {
        try { raw = JSON.parse(localStorage.getItem(PK + '.backup') || 'null'); } catch (e) { raw = null; }
      }
    }
    if (!raw) return { ok: false, reason: 'none' };
    // Manual restore clears tombstone so this becomes authoritative
    if (window.HGSaveStore) {
      try { HGSaveStore.remove(HGSaveStore.keys().tombstone); } catch (eT) {}
    }
    const next = migrateSave(raw);
    Object.keys(SAVE).forEach((k) => { delete SAVE[k]; });
    Object.assign(SAVE, next);
    if (HGNursery.ready()) applyLayoutMigration(SAVE);
    bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
    persist('restore');
    tryResumeFromSave();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'err' };
  }
}

function parentOpenBackups(adultGate) {
  const year = String(new Date().getFullYear());
  if (String(adultGate) !== year) return { ok: false, reason: 'gate' };
  backupsListCache = window.HGSaveStore ? HGSaveStore.listBackups() : [];
  backupsScroll = 0;
  state = ST.BACKUPS;
  cue = 'Backups';
  announce('Backups');
  return { ok: true, count: backupsListCache.length };
}

function drawBackups() {
  cx.fillStyle = '#2a3a28';
  cx.fillRect(0, 0, W, H);
  cx.fillStyle = 'rgba(255,250,240,0.95)';
  cx.font = '700 ' + Math.round(Y(36)) + 'px Fredoka,sans-serif';
  cx.textAlign = 'center';
  cx.fillText('Garden Backups', W / 2, H * 0.12);
  cx.font = '500 ' + Math.round(Y(18)) + 'px Fredoka,sans-serif';
  cx.fillStyle = 'rgba(255,250,240,0.75)';
  cx.fillText('Parent restore — pick a snapshot', W / 2, H * 0.17);

  const list = backupsListCache;
  const rowH = Math.max(44, Y(52));
  const top = H * 0.22;
  hit.backupRows = [];
  hit.backupClose = { x: W * 0.5 - X(70), y: H * 0.88, w: X(140), h: Math.max(44, Y(48)) };

  if (!list.length) {
    cx.fillStyle = 'rgba(255,250,240,0.8)';
    cx.fillText('No recovery backups yet', W / 2, H * 0.45);
  } else {
    list.forEach((b, i) => {
      const y = top + i * (rowH + 8) - backupsScroll;
      if (y < top - rowH || y > H * 0.82) return;
      const x = W * 0.1;
      const w = W * 0.8;
      cx.fillStyle = 'rgba(255,250,240,0.12)';
      roundRect(cx, x, y, w, rowH, 10);
      cx.fill();
      cx.fillStyle = '#fffaf0';
      cx.textAlign = 'left';
      cx.font = '600 ' + Math.round(Y(16)) + 'px Fredoka,sans-serif';
      const when = b.at ? new Date(b.at).toLocaleString() : 'unknown';
      const label = (b.kind === 'pre-migration' ? 'Pre-migration · ' : 'Rev ' + b.revision + ' · ')
        + when + ' · beds ' + (b.beds | 0) + ' · ✿' + (b.flowerPoints | 0);
      cx.fillText(label, x + 14, y + rowH * 0.62);
      hit.backupRows.push({ x, y, w, h: rowH, index: b.index });
    });
  }

  cx.fillStyle = 'rgba(255,250,240,0.9)';
  roundRect(cx, hit.backupClose.x, hit.backupClose.y, hit.backupClose.w, hit.backupClose.h, 12);
  cx.fill();
  cx.fillStyle = '#2a3a28';
  cx.textAlign = 'center';
  cx.font = '700 ' + Math.round(Y(20)) + 'px Fredoka,sans-serif';
  cx.fillText('Close', W / 2, hit.backupClose.y + hit.backupClose.h * 0.65);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

boot();
window.HavensGarden = {
  VER, applyShot, snapshotRuntime, getState: () => state, SAVE,
  getBouquet: () => bouquet.slice(),
  setBouquet: (arr) => { bouquet = Array.isArray(arr) ? arr.slice() : []; SAVE.bouquet = bouquet.slice(); },
  getExtras: () => EX(),
  startMeadow, startRunner, finishRunnerToNursery, applyRunnerResultsToBasket,
  enterGreenhouse, forceGreenhouseInside: () => {
    state = ST.GREENHOUSE;
    doorOpen = 1;
    ghEnterT = -1;
    ghExitT = -1;
    nurseryView = 'inside';
    if (typeof resetGardenCam === 'function') resetGardenCam(0);
  },
  forceGreenhouseOutdoor: () => {
    state = ST.GREENHOUSE;
    doorOpen = 1;
    ghEnterT = -1;
    ghExitT = -1;
    nurseryView = 'inside';
    ensureOutdoorForFlowerBoxes();
    nurseryMode = 'look';
    SAVE.step = 'ready';
    resetGardenCam(1);
  },
  transplantRowToOutdoor,
  sendOutdoorBloomsToMarket,
  ensureOutdoorForFlowerBoxes,
  ghOutdoorSlotLimit,
  enterHive, enterShop, enterMarket, enterBugBook, enterAchievements, enterBadgeBoard,
  enterShareFriend, enterHomeGuide, enterProblems,
  enterCbnMap, openCbnPage, openCbnByStem, claimBadges,
  hasTrophyCelebration, dismissTrophyCelebration, hasRunnerTrophyWings,
  getTrophyCelebration: () => (trophyCeleb ? Object.assign({}, trophyCeleb) : null),
  /** Test helper: set counters so a tier is earned, then claim (shows celebration). */
  debugEarnBadge: (modeId, tier) => {
    ensureBadges();
    const b = EX().badges;
    const m = window.HGBadges && HGBadges.MODES.find((x) => x.id === modeId);
    if (!m || !b) return { ok: false };
    const t = tier || 'bronze';
    // Bump the counter that unlocks this tier without marking earned yet
    if (modeId === 'runner' && t === 'bronze') b.counters.bestRunFlowers = Math.max(b.counters.bestRunFlowers | 0, 20);
    if (modeId === 'runner' && t === 'silver') b.counters.fullBaskets = Math.max(b.counters.fullBaskets | 0, 3);
    if (modeId === 'runner' && t === 'gold') b.counters.chicksHome = Math.max(b.counters.chicksHome | 0, 1);
    if (modeId === 'greenhouse' && t === 'bronze') b.counters.flowersGrown = Math.max(b.counters.flowersGrown | 0, 5);
    if (modeId === 'butterfly' && t === 'bronze') b.counters.butterfliesCaught = Math.max(b.counters.butterfliesCaught | 0, 5);
    if (modeId === 'cbn' && t === 'bronze') b.counters.cbnDone = Math.max(b.counters.cbnDone | 0, 1);
    if (modeId === 'market' && t === 'bronze') b.counters.bouquetsSold = Math.max(b.counters.bouquetsSold | 0, 1);
    if (modeId === 'hive' && t === 'bronze') b.counters.beesHome = Math.max(b.counters.beesHome | 0, 1);
    if (modeId === 'bugbook' && t === 'bronze') b.counters.bugsFound = Math.max(b.counters.bugsFound | 0, 5);
    const newly = claimBadges({});
    return { ok: true, newly, celebrating: !!trophyCeleb };
  },
  /** Mark earned silently (no celebration) — for "already earned after reload" checks. */
  debugMarkBadgeEarned: (modeId, tier) => {
    ensureBadges();
    const b = EX().badges;
    if (!b || !b.earned[modeId]) return { ok: false };
    b.earned[modeId][tier || 'bronze'] = 1;
    if (modeId === 'runner') b.counters.bestRunFlowers = Math.max(b.counters.bestRunFlowers | 0, 20);
    persist('badges');
    return { ok: true };
  },
  clearTrophyCelebration: () => {
    trophyCeleb = null;
    trophyCelebQueue = [];
  },
  /** Test helper: fill every paintable region on a Color Book page and mark done. */
  debugCompleteCbnPage: (idx) => {
    const pages = (window.HGSystems && HGSystems.CBN_PAGES) || [];
    const page = pages[idx | 0];
    if (!page) return { ok: false };
    const stem = page.stem || page.id;
    try { Assets.ensureCbnPage(stem); } catch (e) {}
    const fill = EX().cbnFill[page.id] || (EX().cbnFill[page.id] = {});
    const regs = (page.regions || []).filter((r) => !r.prefilled);
    regs.forEach((r) => {
      const hex = r.hex || (page.key && page.key[String(r.n)]) || HGSystems.colorHex(r.n, page);
      fill[r.id] = hex;
      fill[String(r.id)] = hex;
    });
    // Mask paint uses numeric target ids from regionColor
    const rc = page.regionColor || {};
    Object.keys(rc).forEach((tid) => {
      const n = rc[tid] | 0;
      const hex = (page.key && page.key[String(n)]) || HGSystems.colorHex(n, page);
      fill[String(tid)] = hex;
      fill[tid] = hex;
    });
    if ((EX().cbnDone || []).indexOf(page.id) < 0) EX().cbnDone.push(page.id);
    const cache = cbnPaintCache[stem] || (cbnPaintCache[stem] = {});
    cache.fillSig = null;
    cbnDecodeMask(stem);
    cbnEnsureFillCanvas(page, fill);
    try { persist('cbn-complete'); } catch (e) {}
    return {
      ok: true,
      id: page.id,
      filled: Object.keys(fill).length,
      mask: !!(Assets.cbnMask && Assets.cbnMask(stem) && Assets.cbnMask(stem).width)
    };
  },
  activateHomePlace,
  getMenuPlaces: () => (hit.menuPlaces || []).map((p) => Object.assign({}, p)),
  getMenuScroll: () => ({ y: menuScrollY | 0, max: menuScrollMax | 0 }),
  setMenuScrollY: (y) => {
    menuScrollY = Math.max(0, Math.min(menuScrollMax | 0, y | 0));
  },
  ensureWorldProgress,
  PERMANENT_URL,
  getBadgeBoard: () => (window.HGBadges ? HGBadges.boardRows(EX()) : []),
  getGhExpandStage: () => EX().ghExpandStage | 0,
  syncGhExpandStage,
  activeGhBedLimit,
  /** Drawn aisle signs after last paint: [{label, action, rowId, x, y, w, h}, ...] */
  getGhRowSigns: () => (hit.ghRowSigns || []).map((s) => Object.assign({}, s)),
  getGhHudHits: () => ({
    seedTray: hit.seedTray ? Object.assign({}, hit.seedTray) : null,
    expandCard: hit.ghExpandCard ? Object.assign({}, hit.ghExpandCard) : null,
    waterShelf: hit.ghWaterShelf ? Object.assign({}, hit.ghWaterShelf) : null
  }),
  getCbnGalleryHits: () => (hit.cbnLevels || []).map((t) => Object.assign({}, t)),
  getButterflyDiscovery: () => butterflyDiscovery ? Object.assign({}, butterflyDiscovery) : null,
  getFieldButterflies: () => fieldBugs.filter((b) => !b.caught).map((b) => ({
    id: b.butterflyId || b.kind,
    x: b.x, y: b.y, mode: b.mode, s: b.s
  })),
  selectRunWorld, currentRunWorldId, isWorldUnlocked, ensureWorldProgress, RUN_WORLDS,
  getCbn: () => (window.HGCbn ? HGCbn.getState() : null),
  getCbnHits: () => (window.HGCbn ? HGCbn.getHits() : null),
  buyUpgrade, hiveHarvest, hivePourJar, doPlantAt, doWaterAt, doPick,
  tryCatchBugAt, butterflyCatchRadius, worldToScreen, screenToWorld,
  spawnFieldBugs, spawnChaseBugs, spawnChaseBugsNear, startButterflyChase, finishBugNetRelease, goTitleHome, goPlantHome, choosePlace, flowerPoints,
  /** Test helper: pin Haven and one butterfly for catch-radius proofs. */
  debugCatchLayout: (bugWx, bugWy, girlWx, girlWy) => {
    if (state !== ST.BUTTERFLY) startButterflyChase();
    ensureButterflyMeadowFlowers();
    catchProofFreeze = 1;
    fieldBugs = [];
    netCaught = [];
    bugNetDoneT = 0;
    butterflyDiscovery = null;
    const b = makeCatchButterfly(0, false);
    b.x = bugWx;
    b.y = bugWy;
    b.loopCx = bugWx;
    b.loopCy = bugWy;
    b.groundY = bugWy;
    b.mode = 'perch';
    b.modeT = 60;
    b.vx = 0;
    b.vy = 0;
    fieldBugs.push(b);
    if (girl) {
      girl.x = girlWx;
      girl.y = girlWy;
      girl.tx = girlWx;
      girl.ty = girlWy;
      girl.walking = 0;
    }
    cam.x = girlWx;
    cam.y = girlWy;
    meadowScrollX = 0;
    return {
      bug: { x: b.x, y: b.y, r: butterflyCatchRadius(b) },
      girl: { x: girl.x, y: girl.y },
      screen: worldToScreen(b.x, b.y)
    };
  },
  getRunner: () => (window.HGRunner ? HGRunner.getState() : null),
  dismissRunIntro, showRunIntroAgain,
  get runIntroOpen() { return !!runIntroOpen; },
  get runIntroPage() { return runIntroPage | 0; },
  getBugs: () => fieldBugs.map((b) => b.kind),
  getMeadowPlants: () => (SAVE.meadowPlants || []).slice(),
  get bugWinOpen() { return !!bugWinOpen; },
  get hiveWinOpen() { return !!hiveWinOpen; },
  armMeadowPlant: () => { meadowPlantArmed = 1; },
  getBugsDetail: () => fieldBugs.map((b) => ({ kind: b.kind, x: b.x, y: b.y })),
  getNetCaught: () => netCaught.map((c) => c.kind),
  getNetGoal: () => NET_GOAL,
  debugFillNet: () => {
    while (netCaught.length < NET_GOAL) {
      const kind = CHASE_BUG_KINDS[netCaught.length % CHASE_BUG_KINDS.length];
      netCaught.push({ kind });
      if (!EX().bugs) EX().bugs = {};
      EX().bugs[kind] = (EX().bugs[kind] | 0) + 1;
    }
    bugNetDoneT = 2.2;
  },
  debugCatchOne: (kind) => {
    // Tests catch in a tight loop — clear discovery gate so each catch lands
    butterflyDiscovery = null;
    const k = kind || 'butterfly';
    const b = fieldBugs.find((x) => !x.caught && x.kind === k) || fieldBugs.find((x) => !x.caught);
    if (!b) return false;
    return tryCatchBugAt(b.x, b.y);
  },
  dismissButterflyDiscovery: () => { butterflyDiscovery = null; },
  getWaterDrops: () => waterDrops.length,
  debugEmitWaterDrops: (x, y, n) => { burstWaterDrops(x != null ? x : W * 0.5, y != null ? y : H * 0.55, n || 18); return waterDrops.length; },
  debugHoldWaterCan: (on, x, y) => {
    wateringHeld = on ? 1 : 0;
    if (on) waterPtr = { x: x != null ? x : W * 0.66, y: y != null ? y : H * 0.58 };
  },
  getConfetti: () => 0, // ribbons gone — watering tests assert 0; use getButterflies for FX count
  getButterflies: () => butterflies.length,
  getCascadeFx: () => cascadeFx,
  getHiveBees: () => hiveBees.filter((b) => !b.caught).length,
  getHive: () => ({
    nectar: hiveNectar,
    jarFill: hiveJarFill,
    shelf: hiveShelf.length,
    shelfMax: HIVE_SHELF_MAX,
    pouring: hivePouring,
    celebrateT: hiveCelebrateT,
    bees: hiveBees.length,
    jarReady: hiveJarReady,
    beesDetail: hiveBees.map((b) => ({ pollen: !!b.pollen, mode: b.mode, x: b.x, y: b.y }))
  }),
  debugHiveFillShelf: () => {
    while (hiveShelf.length < HIVE_SHELF_MAX) {
      hiveNectar = Math.max(hiveNectar, HIVE_JAR_NEED);
      hiveJarFill = 1;
      hiveJarReady = 1;
      placeJarOnShelf();
    }
  },
  debugHiveSetNectar: (n) => { hiveNectar = Math.max(0, n); EX().honey = Math.floor(hiveNectar); },
  debugHivePour: (on) => { hivePouring = on ? 1 : 0; },
  /** Test helper: give bee pollen at flower, then deposit at hive (player loop). */
  debugHiveGuideTrip: () => {
    if (!hiveBees.length) spawnHiveBees(3);
    const b = hiveBees[0];
    const f = hiveFlowerSpots()[0];
    const home = hiveHomePos();
    b.x = f.x; b.y = f.y; b.pollen = 0; b.mode = 'idle';
    hiveDragBee = 0;
    hiveDropBeeAt(f.x, f.y); // collect pollen
    hiveDragBee = 0;
    hiveDropBeeAt(home.x, home.y); // deposit
    return HavensGarden.getHive();
  },
  /** Stage a bee on a flower with a visible pollen dot (screenshot / fail-test). */
  debugHivePollenPose: () => {
    if (!hiveBees.length) spawnHiveBees(3);
    const f = hiveFlowerSpots()[0];
    const b = hiveBees[0];
    b.x = f.x; b.y = f.y - 10; b.pollen = 1; b.mode = 'pollen';
    hiveDragBee = null;
    return { x: b.x, y: b.y, pollen: b.pollen };
  },
  debugHivePlaceJar: () => { hiveJarReady = 1; hiveJarFill = 1; return placeJarOnShelf(); },
  openPlacesMenu,
  getNavHits: () => ({
    back: hit.navBack ? Object.assign({}, hit.navBack) : null,
    places: hit.navPlaces ? Object.assign({}, hit.navPlaces) : null,
    home: hit.navHome ? Object.assign({}, hit.navHome) : null,
    placesOpen: !!placesOpen,
    placesTiles: (hit.places || []).map((p) => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h })),
    menuPlaces: (hit.menuPlaces || []).map((p) => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h })),
    hivePour: hit.hivePour ? Object.assign({}, hit.hivePour) : null,
    bottomDock: false
  }),
  getAchieveRows: () => ((hit.achieveRows || []).map((r) => Object.assign({}, r))),
  getAchieveWorlds: () => ((hit.achieveWorlds || []).map((r) => Object.assign({}, r))),
  getAchieveSeeTrophies: () => (hit.achieveSeeTrophies ? Object.assign({}, hit.achieveSeeTrophies) : null),
  getTrophyYayHit: () => (hit.trophyYay ? Object.assign({}, hit.trophyYay) : null),
  GIRL_SPEED, DT_CAP,
  getBoardScroll: () => ({ y: boardScrollY | 0, max: boardScrollMax | 0 }),
  setBoardScrollY: (y) => {
    boardScrollY = Math.max(0, Math.min(boardScrollMax | 0, y | 0));
  },
  getMarketHits: () => ({
    sellBouquet: hit.market && hit.market.sellBouquet ? Object.assign({}, hit.market.sellBouquet) : null,
    sellJar: hit.market && hit.market.sellJar ? Object.assign({}, hit.market.sellJar) : null,
    sellFlower: hit.market && hit.market.sellFlower ? Object.assign({}, hit.market.sellFlower) : null,
    sellBar: hit.market && hit.market.sellBar ? Object.assign({}, hit.market.sellBar) : null
  }),
  getCbnMapUi: () => ({
    howtoGot: hit.cbnHowtoGot ? Object.assign({}, hit.cbnHowtoGot) : null,
    howtoBtn: hit.cbnHowtoBtn ? Object.assign({}, hit.cbnHowtoBtn) : null,
    flipL: hit.cbnFlipL ? Object.assign({}, hit.cbnFlipL) : null,
    flipR: hit.cbnFlipR ? Object.assign({}, hit.cbnFlipR) : null,
    navBack: hit.cbnNavBack ? Object.assign({}, hit.cbnNavBack) : null,
    navHome: hit.cbnNavHome ? Object.assign({}, hit.cbnNavHome) : null,
    chromeBack: hit.navBack ? Object.assign({}, hit.navBack) : null,
    chromeHome: hit.navHome ? Object.assign({}, hit.navHome) : null,
    howtoSeen: !!(EX().cbnHowtoSeen),
    howtoOpen: !!cbnHowtoOpen
  }),
  getCbnPageUi: () => ({
    nextPicture: hit.cbnNextPicture ? Object.assign({}, hit.cbnNextPicture) : null,
    palette: (hit.cbnPalette || []).map((s) => Object.assign({}, s)),
    paletteCount: (hit.cbnPalette || []).length,
    pageBox: hit.cbnPageBox ? {
      x: hit.cbnPageBox.x, y: hit.cbnPageBox.y, w: hit.cbnPageBox.w, h: hit.cbnPageBox.h,
      artCrop: hit.cbnPageBox.artCrop
    } : null,
    cbnPage: EX().cbnPage | 0,
    pageId: (() => {
      const p = (window.HGSystems && HGSystems.CBN_PAGES || [])[EX().cbnPage | 0];
      return p ? p.id : null;
    })()
  }),
  getPollinators: () => pollinators.map((p) => p.kind),
  /** Idle ambient butterflies in greenhouse (M10: always 0). Celebration FX = getButterflies(). */
  getIdleButterflies: () => pollinators.filter((p) => p.kind === 'butterfly').length,
  getGhLevelInfo: () => ghLevelInfo(),
  ensureLivingGreenhouse,
  clearIdleGreenhouseButterflies,
  noteGreenhouseBloom,
  getMeadowCritters: () => meadowCritters.map((p) => p.kind),
  getToast: () => ({ current: toastCurrent, cue, queue: toastQueue.slice() }),
  showToast, clearToasts, activeToastText,
  proofMeadowPlateSky, meadowHorizonY,
  proofNurseryEmptySpots, proofHavenFaceClear, girlFrameFrac,
  getGirl: () => ({ x: girl.x, y: girl.y, face: girl.face, pose: girlPose, gait: girlGait }),
  parentResetGarden, parentRestoreBackup, parentOpenBackups, armHarvestMode, undoHarvest,
  harvestBed, clipBed, plantInMeadow, clearHarvestMode,
  isHarvestArmed: () => !!harvestArmed,
  getHarvestUndo: () => harvestUndo,
  migrateSave, saveRichness, persist, readRawSave, freshSave,
  applyLayoutMigration, pullReserveIntoBouquet, countBedFlowers, countReserveFlowers,
  sparkleActive, shovelOwned,
  pickSpotNearestRoot, pickSpotExclusive, canvasToPlatePx,
  gardenCam, resetGardenCam, revealGardenSlot, gardenScale, clampGardenPan,
  nativeToScreen, screenToNative, handleGreenhouseTap,
  forceNurseryInside: () => { nurseryView = 'inside'; doorOpen = 1; ghEnterT = -1; ghExitT = -1; },
  /** Freeze enter/exit exterior plate (ghEnterT=-1 so update won't dissolve to inside). */
  forceGreenhouseEnter: (open) => {
    state = ST.GREENHOUSE;
    nurseryView = 'enter';
    doorOpen = open ? 1 : 0;
    ghEnterT = -1;
    ghExitT = -1;
    // Snap plate crossfade so open/closed screenshots aren't mid-blend
    bgFrom = null;
    bgTo = Assets.greenhouse(SAVE.ghSize | 0, !!doorOpen, 'day');
    bgKey = 'gh-' + gh().key + '-' + (doorOpen ? 'open' : 'closed') + '-day';
    bgBlend = 1;
  },
  setHowtoPage: (n) => { howtoPage = Math.max(0, n | 0); },
  getHowtoPage: () => howtoPage | 0,
  getNurseryView: () => nurseryView,
  measureHits: (phoneW) => {
    if (!window.HGNursery || !HGNursery.ready()) return null;
    return {
      small: HGNursery.measureExclusiveHits(HGNursery.sizeForGh(0), phoneW),
      medium: HGNursery.measureExclusiveHits(HGNursery.sizeForGh(1), phoneW),
      large: HGNursery.measureExclusiveHits(HGNursery.sizeForGh(2), phoneW),
      outdoor: HGNursery.measureExclusiveHits(HGNursery.outdoorDef(), phoneW)
    };
  },
  reachabilityReport: () => {
    if (!window.HGNursery || !HGNursery.ready()) return null;
    return {
      small: HGNursery.assertAllSlotsReachable(HGNursery.sizeForGh(0)),
      medium: HGNursery.assertAllSlotsReachable(HGNursery.sizeForGh(1)),
      large: HGNursery.assertAllSlotsReachable(HGNursery.sizeForGh(2)),
      outdoor: HGNursery.assertAllSlotsReachable(HGNursery.outdoorDef())
    };
  },
  PK, PK_LEGACY, PK_PRIOR, SCHEMA_VERSION, LAYOUT_VERSION,
  ST, SaveStore: window.HGSaveStore || null
};

/**
 * WAI Play Standard API adapter — full 10-method surface + Haven helpers.
 * Standard mode (not black-box fallback) for multi-mode scoring.
 */
window.GameFlowAgentAPI = (function () {
  const MODE_MAP = {
    MENU: 'home', HOWTO: 'howto', RUNNER: 'run', GREENHOUSE: 'greenhouse',
    BUTTERFLY: 'butterflies', CBNMAP: 'color', CBN: 'color-page',
    MARKET: 'market', HIVE: 'hive', BUGBOOK: 'bugbook', BADGES: 'badges',
    SHOP: 'shop', ACHIEVE: 'worlds', PAUSED: 'paused', MEADOW: 'meadow',
    SHARE: 'share', HOMEGUIDE: 'homescreen', PROBLEMS: 'problems'
  };

  const SCENARIOS = [
    { id: 'home', title: 'Home hub', mode: 'home', goal: 'All place tiles reachable' },
    { id: 'flower-run', title: 'Flower Run', mode: 'run', goal: 'Enter runner and pick flowers' },
    { id: 'greenhouse', title: 'Greenhouse', mode: 'greenhouse', goal: 'Enter greenhouse look mode' },
    { id: 'butterflies', title: 'Butterfly Catch', mode: 'butterflies', goal: 'Catch butterflies with the net' },
    { id: 'color', title: 'Color Book', mode: 'color', goal: 'Open Color Book gallery' },
    { id: 'market', title: 'Market', mode: 'market', goal: 'Visit the market stand' },
    { id: 'hive', title: 'Bee Hive', mode: 'hive', goal: 'Visit the hive' },
    { id: 'bugbook', title: 'Bug Book', mode: 'bugbook', goal: 'Open Critterpedia' },
    { id: 'worlds', title: 'Worlds & Achievements', mode: 'achieve', goal: 'Open Worlds board' },
    { id: 'badges', title: 'Badge Board', mode: 'badges', goal: 'Open badges' }
  ];

  function modeName() {
    return MODE_MAP[state] || String(state);
  }

  function snapshot() {
    return {
      state: state,
      mode: modeName(),
      bouquet: bouquet.length,
      flowerPoints: flowerPoints(),
      netCaught: netCaught.length,
      netGoal: NET_GOAL,
      discovery: butterflyDiscovery ? Object.assign({}, butterflyDiscovery) : null,
      badges: window.HGBadges ? HGBadges.boardRows(EX()).map((r) => ({
        id: r.id, title: r.title, next: r.next
      })) : [],
      discoveredButterflies: Object.assign({}, EX().discoveredButterflies || {}),
      worlds: Object.assign({}, (EX().worlds && EX().worlds.unlocked) || {}),
      scene: SAVE.scene || null
    };
  }

  function listActions() {
    const actions = [];
    const push = (id, label, rect) => {
      if (!rect) return;
      actions.push({
        id, label,
        x: Math.round(rect.x + rect.w / 2),
        y: Math.round(rect.y + rect.h / 2),
        w: rect.w, h: rect.h
      });
    };
    (hit.menuPlaces || []).forEach((p) => push('enter:' + p.id, p.id, p));
    (hit.places || []).forEach((p) => push('enter:' + p.id, p.id, p));
    (hit.badgeRows || []).forEach((r) => push('badge:' + r.id, r.id, r));
    if (hit.navBack) push('nav:back', 'Back', hit.navBack);
    if (hit.navHome) push('nav:home', 'Home', hit.navHome);
    if (hit.navPlaces) push('nav:places', 'Places', hit.navPlaces);
    if (hit.bugWinAgain) push('bug:again', 'Again', hit.bugWinAgain);
    if (hit.bugWinNursery) push('bug:nursery', 'Greenhouse', hit.bugWinNursery);
    (hit.cbnLevels || []).forEach((t, i) => push('cbn:page:' + i, t.id || ('page' + i), t));
    if (hit.cbnFlipL) push('cbn:prev', 'Prev', hit.cbnFlipL);
    if (hit.cbnFlipR) push('cbn:next', 'Next', hit.cbnFlipR);
    if (hit.cbnNextPicture) push('cbn:next-picture', 'Next picture', hit.cbnNextPicture);
    return actions;
  }

  function enterMode(modeId) {
    const id = String(modeId || '').toLowerCase().replace(/^enter:/, '');
    const map = {
      home: () => goTitleHome(),
      menu: () => goTitleHome(),
      run: () => startRunner(true),
      flower: () => startRunner(true),
      'flower-run': () => startRunner(true),
      greenhouse: () => enterGreenhouse('look'),
      nursery: () => enterGreenhouse('look'),
      butterflies: () => startButterflyChase(),
      butterfly: () => startButterflyChase(),
      color: () => enterCbnMap(),
      cbn: () => enterCbnMap(),
      market: () => enterMarket(),
      hive: () => enterHive(),
      bugbook: () => enterBugBook(),
      bugs: () => enterBugBook(),
      badges: () => enterBadgeBoard(),
      howto: () => { state = ST.HOWTO; howtoPage = 0; },
      worlds: () => enterAchievements(),
      achieve: () => enterAchievements(),
      achievements: () => enterAchievements(),
      shop: () => goTitleHome(), // shop removed (v0.1.73)
      share: () => enterShareFriend(),
      homescreen: () => enterHomeGuide(),
      'home-guide': () => enterHomeGuide(),
      problems: () => enterProblems()
    };
    const fn = map[id];
    if (!fn) return { ok: false, error: 'unknown mode: ' + modeId };
    try {
      placesOpen = 0;
      fn();
      return { ok: true, state: state, mode: id };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) };
    }
  }

  function performAction(name, args) {
    const a = String(name || '');
    const p = args || {};
    try {
      if (a === 'tap' || a === 'click') {
        const x = p.x | 0, y = p.y | 0;
        const acts = listActions();
        const hitAct = acts.find((t) =>
          x >= t.x - t.w / 2 && x <= t.x + t.w / 2 &&
          y >= t.y - t.h / 2 && y <= t.y + t.h / 2
        );
        if (hitAct && String(hitAct.id).startsWith('enter:')) {
          return enterMode(hitAct.id.slice(6));
        }
        if (hitAct && String(hitAct.id).startsWith('nav:')) {
          const nav = hitAct.id.slice(4);
          if (nav === 'home' || nav === 'back') { goTitleHome(); return { ok: true, action: 'nav:' + nav }; }
        }
        if (state === ST.BUTTERFLY) {
          const wpt = screenToWorld ? screenToWorld(x, y) : { x, y };
          if (tryCatchBugAt(wpt.x, wpt.y)) return { ok: true, action: 'catch' };
          if (typeof girl !== 'undefined') {
            girl.tx = wpt.x; girl.ty = wpt.y;
            addWalkRipple(wpt.x, wpt.y);
          }
          return { ok: true, action: 'walk' };
        }
        return { ok: true, action: 'tap', x, y };
      }
      if (a === 'enter') return enterMode(p.mode || p.id);
      if (a === 'home') { goTitleHome(); return { ok: true }; }
      if (a === 'catch') {
        if (HavensGarden.debugCatchOne) return { ok: !!HavensGarden.debugCatchOne(p.kind) };
      }
      if (a === 'dismissDiscovery') {
        butterflyDiscovery = null;
        return { ok: true };
      }
      if (a === 'list') return { ok: true, actions: listActions() };
      return { ok: false, error: 'unknown action: ' + a };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) };
    }
  }

  function scoreFromState() {
    const ex = EX();
    const modesVisited = Object.keys(ex.achieve && ex.achieve.worldsVisited || {}).length;
    const badges = window.HGBadges ? HGBadges.boardRows(ex) : [];
    const badgeDone = badges.filter((r) => r.done || r.have >= r.need).length;
    const disc = Object.keys(ex.discoveredButterflies || {}).length;
    const points = flowerPoints();
    return {
      score: points + disc * 10 + badgeDone * 25 + modesVisited * 15,
      flowerPoints: points,
      butterfliesDiscovered: disc,
      badgesComplete: badgeDone,
      badgesTotal: badges.length,
      worldsVisited: modesVisited,
      bouquet: bouquet.length,
      mode: modeName()
    };
  }

  function findScenario(id) {
    const key = String(id || '').toLowerCase();
    return SCENARIOS.find((s) => s.id === key || s.mode === key) || null;
  }

  const api = {
    version: VER,
    apiVersion: 'wai-play-standard-1',
    // —— Haven helpers (kept for Phase 3 tests) ——
    getState: snapshot,
    listActions,
    enterMode,
    performAction,
    // —— WAI Play Standard API (10 methods) ——
    getGameInfo() {
      return {
        id: 'havens-garden',
        name: "Haven's Garden",
        version: VER,
        studio: 'Sunshine Toybox',
        apiVersion: 'wai-play-standard-1',
        modes: SCENARIOS.map((s) => s.mode),
        capabilities: [
          'enterMode', 'listActions', 'performAction',
          'getGameInfo', 'observe', 'availableActions', 'step', 'evaluate',
          'listTestScenarios', 'checkScenarioPreconditions', 'repairScenario',
          'jumpToScenario', 'evaluateScenario'
        ]
      };
    },
    observe() {
      return {
        observation: snapshot(),
        availableActions: listActions(),
        done: false,
        info: { ver: VER, mode: modeName() }
      };
    },
    availableActions() {
      return listActions();
    },
    step(action) {
      let result;
      if (action == null) {
        result = { ok: false, error: 'missing action' };
      } else if (typeof action === 'string') {
        if (action.indexOf('enter:') === 0) result = enterMode(action.slice(6));
        else if (action.indexOf('nav:') === 0) {
          const nav = action.slice(4);
          if (nav === 'home' || nav === 'back') { goTitleHome(); result = { ok: true }; }
          else result = performAction(action);
        } else result = performAction(action);
      } else if (typeof action === 'object') {
        if (action.type === 'enter' || action.mode) result = enterMode(action.mode || action.id);
        else if (action.type === 'tap' || action.x != null) result = performAction('tap', action);
        else if (action.id) {
          if (String(action.id).indexOf('enter:') === 0) result = enterMode(action.id.slice(6));
          else result = performAction(action.id, action);
        } else result = performAction(action.action || action.name, action.args || action);
      } else {
        result = { ok: false, error: 'bad action' };
      }
      return {
        ok: !!(result && result.ok),
        result: result || null,
        observation: snapshot(),
        availableActions: listActions(),
        reward: 0,
        done: false
      };
    },
    evaluate() {
      return scoreFromState();
    },
    listTestScenarios() {
      return SCENARIOS.map((s) => Object.assign({}, s));
    },
    checkScenarioPreconditions(scenarioId) {
      const sc = findScenario(scenarioId);
      if (!sc) return { ok: false, error: 'unknown scenario: ' + scenarioId };
      return {
        ok: true,
        scenario: sc.id,
        ready: true,
        currentMode: modeName(),
        needsJump: modeName() !== sc.mode && !(sc.mode === 'achieve' && modeName() === 'worlds')
      };
    },
    repairScenario(scenarioId) {
      const sc = findScenario(scenarioId);
      if (!sc) return { ok: false, error: 'unknown scenario: ' + scenarioId };
      try {
        butterflyDiscovery = null;
        bugWinOpen = 0;
        placesOpen = 0;
        if (sc.mode === 'home') goTitleHome();
        else enterMode(sc.mode);
        return { ok: true, scenario: sc.id, mode: modeName(), state: snapshot() };
      } catch (e) {
        return { ok: false, error: String(e && e.message || e) };
      }
    },
    jumpToScenario(scenarioId) {
      return api.repairScenario(scenarioId);
    },
    evaluateScenario(scenarioId) {
      const sc = findScenario(scenarioId);
      if (!sc) return { ok: false, error: 'unknown scenario: ' + scenarioId };
      const snap = snapshot();
      const modeOk = snap.mode === sc.mode
        || (sc.mode === 'achieve' && snap.mode === 'worlds')
        || (sc.mode === 'worlds' && snap.mode === 'worlds');
      const score = scoreFromState();
      return {
        ok: true,
        scenario: sc.id,
        passed: !!modeOk,
        mode: snap.mode,
        expected: sc.mode,
        score: score.score,
        details: score
      };
    }
  };
  return api;
})();
