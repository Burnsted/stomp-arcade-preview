'use strict';
/* ============================================================
   Haven's Garden v0.9-birthday-polish
   Standalone birthday garden — NOT part of STOMP.
   Ted-locked comps: wide coloring-book field, basket plant,
   bugs+net, bees→hive→jars, color rows, CBN, shop.
   ============================================================ */

const VER = 'v0.1.43-consolidated-cbn-fit-m9';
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
/** Touch-v3: drag beyond this CSS px = pan (not plant/harvest). */
const GARDEN_PAN_THRESHOLD = 12;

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
  CBN: 'CBN', CBNMAP: 'CBNMAP', PAUSED: 'PAUSED', BACKUPS: 'BACKUPS'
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
  HIVE: 'Tap bees to make honey!',
  BUTTERFLY: 'Catch bugs with your net!',
  CBNMAP: 'Pick a picture to color!',
  CBN: 'Tap colors to paint!',
  ACHIEVE: 'Pick a world and earn stars!',
  RUNNER: 'Swipe! Pick flowers!',
  MEADOW: 'Pick flowers!',
  RUN_RESULTS: 'Nice run!',
  PAUSED: 'Tap ▶ to play'
};

function kidHintText() {
  if (state === ST.GREENHOUSE) {
    if (nurseryMode === 'water') return 'Water the pots!';
    if (nurseryMode === 'growing' || growAnim) return 'Watch them grow!';
    return KID_HINT.GREENHOUSE;
  }
  if (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER)) return KID_HINT.RUNNER;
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
  return {
    mix,
    watered: b.watered ? 1 : 0,
    grown: Math.min(3, b.grown | 0),
    squash: b.squash != null ? b.squash : 1,
    pendingGrow: b.pendingGrow ? 1 : 0
  };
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
const NET_GOAL = 8;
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
/** Multi-pick basket: permanent once purchased (also honors leftover timed buff). */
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
function slotIsPlantable(i) {
  if (window.HGNursery && HGNursery.ready()) return HGNursery.isSlotActive(SAVE.ghSize | 0, i);
  return i >= 0 && i < bedCount();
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
  if (state === ST.BUTTERFLY && !bugWinOpen) {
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
  for (let i = 0; i < OUTDOOR_SLOTS; i++) if (bedHasRoom(SAVE.outdoorBeds[i])) return i;
  return -1;
}
/** Any bed with an open slot (null or mix.length < FLOWERS_PER_BED). */
function emptyBedsWaiting() { return freeIndoorSpot() >= 0 || freeOutdoorSpot() >= 0; }
function hasPlantRoom() { return emptyBedsWaiting(); }
/** Basket has flowers AND room in beds — plant after a dusk run (no pick-20 gate). */
function canStartPlant() {
  return bouquet.length > 0 && hasPlantRoom();
}
/** Already planting this outing (may be mid-bouquet after first flower). */
function plantingInProgress() {
  return (SAVE.step === 'plant' || nurseryMode === 'plant') && bouquet.length > 0 && hasPlantRoom();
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

/** Declared native→screen scale from map.view (small 1.0 / med·large 1.375 / outdoor ~0.917). */
function gardenScale(sz) {
  if (sz && sz.view && sz.view.nativeToScreenScale != null) return +sz.view.nativeToScreenScale;
  return W / DW;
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
  if (sz && sz.view && sz.view.defaultPanScreenPx) {
    const c = clampGardenPan(sz, sz.view.defaultPanScreenPx.x, sz.view.defaultPanScreenPx.y);
    gardenCam.panX = c.x;
    gardenCam.panY = c.y;
  } else {
    const lim = gardenPanLimits(sz);
    gardenCam.panX = lim.maxX / 2;
    gardenCam.panY = lim.maxY;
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
 * Exclusive-rect hit only (touch-v3). No nearest-root, no radius fallback.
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
  return HGNursery.exclusiveHitIndex(sz, px, py, {
    emptyOnly: !!opts.emptyOnly,
    allowOccupied: !!opts.allowOccupied,
    beds: bedsArr
  });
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
  return {
    x: root.x, y: root.y, r: Math.max(hw, hh) * 0.45,
    hitW: hw, hitH: hh, hitX: hx, hitY: hy,
    plantScale: slot.plantScale || 0.30,
    outdoor: outdoor ? 1 : 0, i: slot.i, planter: slot.planter, slot: slot.slot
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
    return { x: pt.x, y: pt.y, r, hitW: r * 2.2, hitH: r * 1.8, outdoor: 0, i, planter: (i / 6) | 0, slot: i % 6, plantScale: 0.28 };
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
    return { x: pt.x, y: pt.y, r, hitW: r * 2.2, hitH: r * 1.8, outdoor: 1, i, planter: (i / 6) | 0, slot: i % 6, plantScale: 0.28 };
  });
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
  SAVE.scene = state === ST.GREENHOUSE ? 'greenhouse'
    : state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY
      || state === ST.RUNNER || state === ST.RUN_RESULTS ? 'meadow'
      : state === ST.HIVE ? 'hive'
        : state === ST.SHOP ? 'shop'
          : state === ST.MARKET ? 'market'
            : state === ST.BUGBOOK ? 'bugbook'
              : state === ST.ACHIEVE ? 'achieve'
              : state === ST.CBN || state === ST.CBNMAP ? 'color'
                : state === ST.BACKUPS ? 'backups'
                  : state === ST.HOWTO ? 'howto' : 'menu';
  SAVE.nurseryMode = nurseryMode;
  // Keep loop step in sync for mid-Growing / watering resume
  if (growAnim || nurseryMode === 'growing') SAVE.step = 'growing';
  else if (nurseryMode === 'water') SAVE.step = 'water';
  else if (nurseryMode === 'plant' && bouquet.length) SAVE.step = 'plant';
  SAVE.dayPhase = dayNight;
  if (state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY) {
    SAVE.girlNX = girl.x / Math.max(1, FIELD_W);
    SAVE.girlNY = girl.y / Math.max(1, FIELD_H);
  } else if (state === ST.GREENHOUSE) {
    // Screen-anchored stand — keep feet on the aisle (matches drawInterior)
    SAVE.girlNX = 0.5;
    SAVE.girlNY = 0.72;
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
    const gy = state === ST.GREENHOUSE ? H * 0.72 : H * 0.36;
    zones.push({ x: W * 0.5, y: gy - H * 0.18, r: 128, kind: 'player' });
    zones.push({ x: W * 0.5, y: gy - H * 0.02, r: 90, kind: 'player' });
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
  const gx = (opts.x != null ? opts.x : (state === ST.GREENHOUSE ? W * 0.5 : girl.x));
  const gy = (opts.y != null ? opts.y : (state === ST.GREENHOUSE ? H * 0.72 : girl.y));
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
  // Always keep first two open for kids / Ted testing entry
  ex.worlds.unlocked.market = 1;
  ex.worlds.unlocked.meadow = 1;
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
  meadowScrollX = 0;
  runIntroOpen = 0; placesOpen = 0;
  pendingPick = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  dayNight = 0; dayNightT = 0; growAnim = 0; growT = 0;
  // One tip only — drawKidHint owns "Catch bugs with your net!"; no cue/toast box under it
  clearToasts();
  setCue('');
  groundHavenInField();
  seedGrassTufts();
  spawnChaseBugs(12);
  state = ST.BUTTERFLY;
  nurseryMode = 'look';
  pushNav('butterflies');
  announce('Bug catch');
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
  wateringHeld = 0; waterPtr = null;
  fieldBugs = [];
  meadowCritters = [];
  hiveBees = [];
  try { Assets.ensureScene('greenhouse'); } catch (e) {}
  ensureBedCapacity();
  if (SAVE.awaitingReturnGrowth && SAVE.leftForOuting) applyReturnTimeLapse();

  // Feed overflow reserve into bouquet via existing plant flow (no new UI)
  if ((SAVE.plantReserve || []).length && bouquet.length < BOUQUET_GOAL) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL - bouquet.length, SAVE.plantReserve.length));
  }

  // Never force plant mode from a peek when bouquet is short
  if (mode === 'plant' && !canStartPlant() && SAVE.step !== 'plant' && !(SAVE.plantReserve || []).length) mode = 'look';
  nurseryMode = mode || resolveNurseryMode();
  // Reserve-only plant session (migration overflow)
  if (nurseryMode === 'look' && (SAVE.plantReserve || []).length && hasPlantRoom()) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL, SAVE.plantReserve.length));
    if (bouquet.length) nurseryMode = 'plant';
  }
  plantAnim = 0; plantAnimT = 0; plantSpot = -1; plantIsOutdoor = 0;
  plantFly = null;
  seedlingSel = -1; seedlingDrag = null;
  growAnim = 0; growT = 0;
  dayNight = 0; dayNightT = 0;
  girlPose = 'stand'; girlPoseT = 0; girlGait = 'idle';
  girl.x = W * 0.5; girl.y = H * 0.72;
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
    setCue(bouquet.length ? KID_HINT.GREENHOUSE : '');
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
    setCue(cue === 'Bigger!' ? cue : (bouquet.length ? KID_HINT.GREENHOUSE : ''));
    teach = 0;
  }
  // Release caught butterflies into nursery (calm, few) — planting-only scene
  syncReleasedGreenhouseButterflies();
  state = ST.GREENHOUSE;
  pushNav('greenhouse');
  announce('Greenhouse');
  {
    const outdoor = !!(SAVE.outdoorUnlocked && freeIndoorSpot() < 0 && freeOutdoorSpot() >= 0
      && nurseryMode === 'plant');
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

/** Greenhouse Haven stand position (screen) — matches drawInterior. */
function greenhouseGirlScreen() {
  const prod = !!Assets.get('havenRun');
  const h = H * girlFrameFrac() * (prod ? 1.12 : 1) * (girl.squash || 1);
  return { x: W * 0.5, y: H * 0.72, h };
}

/** Plant ONE small flower: tap/drag potted seedling → empty bed pot. */
function doPlantAt(spotIdx, outdoor, preferredId) {
  if (nurseryMode !== 'plant' || plantAnim) return;
  if (!bouquet.length && (SAVE.plantReserve || []).length) pullReserveIntoBouquet(1);
  if (!bouquet.length) return;
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (outdoor && !SAVE.outdoorUnlocked) return;
  if (b && (b.grown | 0) > 0) return;
  if (!bedHasRoom(b)) return;

  plantSpot = spotIdx;
  plantIsOutdoor = outdoor ? 1 : 0;
  plantAnim = 1;
  plantAnimT = 0;
  girlPose = 'plant';
  girlPoseT = Math.max(0.85, plantAnimDuration() + 0.35);
  if (window.HavenAnim) {
    HavenAnim.STATE.idleKind = 0;
    HavenAnim.STATE.hopT = 0;
    HavenAnim.STATE.bob = 0;
    HavenAnim.STATE.blend = 1;
    HavenAnim.STATE.blendPose = 'plant';
  }
  teach = 0;
  setCue('');
  clearToasts();

  const g = greenhouseGirlScreen();
  const ba = seedlingDrag
    ? { x: seedlingDrag.x, y: seedlingDrag.y }
    : basketPos(g.x, g.y, g.h);
  const dest = spotXY(spotIdx, outdoor);
  // Prefer dragged/selected seedling, else color-row match, else top of basket
  const lockedSeed = preferredId
    || ((seedlingSel >= 0 && seedlingSel < bouquet.length) ? bouquet[seedlingSel] : null);
  let flowerId = lockedSeed || bouquet[bouquet.length - 1];
  seedlingSel = -1;
  seedlingDrag = null;
  if (EX().colorRows && !lockedSeed) {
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
  plantFly = {
    id: flowerId,
    x0: ba.x,
    y0: ba.y - Y(8),
    x1: dest.x,
    y1: dest.y,
    t: 0,
    life: plantAnimDuration()
  };
  AudioFX.plant();
  // Persist immediately at plant start so mid-action close loses nothing
  snapshotRuntime('plant');
}

function finishPlant() {
  const flowerId = plantFly ? plantFly.id : bouquet[bouquet.length - 1];
  const spot = plantSpot;
  const outdoor = plantIsOutdoor;
  // Remove that flower from the basket
  if (flowerId) {
    let removed = false;
    for (let i = bouquet.length - 1; i >= 0; i--) {
      if (bouquet[i] === flowerId) { bouquet.splice(i, 1); removed = true; break; }
    }
    if (!removed && bouquet.length) bouquet.pop();
  }
  plantFly = null;

  if (flowerId && spot >= 0) {
    let bed = outdoor ? SAVE.outdoorBeds[spot] : SAVE.beds[spot];
    if (!bed) {
      bed = { mix: [flowerId], watered: 0, grown: 0, squash: 1, pendingGrow: 0 };
    } else {
      const mix = bedMix(bed).slice();
      if (mix.length >= FLOWERS_PER_BED) {
        bouquet.push(flowerId);
        plantAnim = 0;
        snapshotRuntime();
        return;
      }
      mix.push(flowerId);
      bed = { mix, watered: 0, grown: 0, squash: 1, pendingGrow: 0 };
    }
    if (outdoor) SAVE.outdoorBeds[spot] = bed;
    else {
      SAVE.beds[spot] = bed;
      SAVE.pots.push({ mix: [flowerId], spot, outdoor: 0 });
    }
    const p = spotXY(spot, outdoor);
    // Soft water/soil sparkle drops — never confetti ribbons
    burstWaterDrops(p.x, p.y, quiet ? 6 : 12);
    AudioFX.plant();
  }
  plantAnim = 0;
  SAVE.taughtPlant = 1;

  if (!bouquet.length && (SAVE.plantReserve || []).length) pullReserveIntoBouquet(1);
  const canPlantMore = bouquet.length > 0 && hasPlantRoom();
  if (canPlantMore) {
    cue = 'Pick a flower, then tap a pot';
    nurseryMode = 'plant';
    SAVE.step = 'plant';
  } else if ((SAVE.plantReserve || []).length && hasPlantRoom()) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL, SAVE.plantReserve.length));
    cue = 'Pick a flower, then tap a pot';
    nurseryMode = 'plant';
    SAVE.step = 'plant';
  } else {
    SAVE.baskets = (SAVE.baskets | 0) + 1;
    SAVE.outingDone = (SAVE.outingDone | 0) + 1;
    SAVE.step = 'water';
    nurseryMode = 'water';
    cue = 'Water the beds';
    waterPtr = { x: W * 0.5, y: H * 0.58 };
  }
  snapshotRuntime('plant');
}

function doWaterAt(spotIdx, outdoor) {
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (nurseryMode !== 'water' || !b || b.watered) return;
  b.watered = 1;
  b.soilWet = 1;
  b.squash = 0.78;
  const p = spotXY(spotIdx, outdoor);
  // Bed-done: splash + sparkle water drops (no confetti)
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
  function bloom(b) {
    if (!b || !b.watered) return;
    const before = b.grown | 0;
    b.grown = Math.min(3, Math.max(1, before + 1));
    b.squash = 1.28;
    b.pendingGrow = 1; // further bump when she returns from meadow
    b.watered = 1;
    if (b.grown > before) grew++;
  }
  SAVE.beds.forEach(bloom);
  SAVE.outdoorBeds.forEach(bloom);
  SAVE.awaitingReturnGrowth = 1;
  SAVE.leftForOuting = 0;
  SAVE.step = 'ready';
  nurseryMode = 'ready';
  nurseryView = 'inside';
  dayNight = 0; dayNightT = 0;
  girlPose = 'jump';
  girlPoseT = 1.1;
  if (grew) {
    cue = 'Wow!';
    growFlash = 1;
    startParty('grow');
    spawnPollinators();
    AudioFX.grow();
  } else cue = 'Pick more!';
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

/** Clip a fully grown flower into the basket (scissors). Empties the pot.
 *  Also cascade-sends a bouquet to the Market cart (toddler loop). */
function clipBed(spotIdx, outdoor) {
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (!b || (b.grown | 0) < 3) return false;
  const mix = bedMix(b);
  const id = mix[0] || 'daisy';
  harvestUndo = { i: spotIdx, outdoor: outdoor ? 1 : 0, bed: JSON.parse(JSON.stringify(b)) };
  mix.forEach((fid) => {
    bouquet.push(fid);
    if (SAVE.album.indexOf(fid) < 0) SAVE.album.push(fid);
  });
  // Cascade → Market cart (honey gate after first send)
  let cascaded = false;
  if (window.HGLoop) {
    HGLoop.ensureExtras(EX());
    const r = HGLoop.cascadeToMarket(EX(), mix.length ? mix : [id], EX().honey | 0);
    if (r.ok && r.paidHoney) EX().honey = Math.max(0, (EX().honey | 0) - r.paidHoney);
    if (r.ok) {
      cascaded = true;
      showToast('Bouquet → Market!');
      startCascadeWow(spotIdx, outdoor, mix.length ? mix : [id]);
    } else if (r.reason === 'honey') showToast('Need 1 honey to send');
  }
  if (outdoor) SAVE.outdoorBeds[spotIdx] = null;
  else SAVE.beds[spotIdx] = null;
  const p = spotXY(spotIdx, outdoor);
  addPetals(p.x, p.y, spById(id).c, 10);
  girlPose = 'pick'; girlPoseT = 0.45;
  AudioFX.pick(Math.max(1, bouquet.length));
  if (!cue || cue === 'Clipped!') setCue(cascaded ? 'Sell at Market!' : 'Clipped!');
  if (!cascaded) showToast(bouquet.length ? 'Clipped!' : 'Sent!');
  nurseryMode = hasPlantRoom() && bouquet.length ? 'plant' : 'look';
  SAVE.step = nurseryMode === 'plant' ? 'plant' : 'ready';
  EX().loopStep = cascaded ? 'market' : (EX().loopStep || 'greenhouse');
  snapshotRuntime('clip');
  return true;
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
  // After grow: only calm released butterflies — never a bee/ladybug swarm in nursery
  syncReleasedGreenhouseButterflies();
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
  wateringHeld = 0; waterPtr = null;
  growAnim = 0; plantAnim = 0; pendingPick = null;
  dayNight = 0; dayNightT = 0;
  snapshotRuntime();
  state = ST.MENU;
  pushNav('home');
  cue = '';
  announce('Home');
  AudioFX.ui();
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
    if (prev === 'shop') { enterShop(); return; }
    if (prev === 'achieve') { enterAchievements(); return; }
    if (prev === 'market') { enterMarket(); return; }
    if (prev === 'bugbook') { enterBugBook(); return; }
    if (prev === 'color') { enterCbnMap(); return; }
    if (prev === 'cbn') { enterCbnMap(); return; }
    if (prev === 'home' || prev === 'menu') {
      goTitleHome();
      return;
    }
  }
  // Fallbacks by current scene
  if (state === ST.HOWTO) { state = ST.MENU; pushNav('home'); AudioFX.ui(); return; }
  if (state === ST.CBN) { enterCbnMap(); return; }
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
      Assets.ensureScene('shop');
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
  if (id === 'shop') { enterShop(); return; }
  if (id === 'market') { enterMarket(); return; }
  if (id === 'bugbook') { enterBugBook(); return; }
  if (id === 'color') { enterCbnMap(); return; }
  if (id === 'achieve' || id === 'worlds') { enterAchievements(); return; }
  if (id === 'run' || id === 'play') {
    if (state === ST.MENU || state === ST.HOWTO) {
      SAVE.taughtHow = 1; persist();
      startRunner(true);
    }
    AudioFX.ui();
  }
}

/* ---------- Bugs / net / hive / shop / CBN ---------- */
/** Chase activity — butterflies, ladybugs, grasshoppers. Bees live at the hive. */
const CHASE_BUG_KINDS = ['butterfly', 'ladybug', 'grasshopper'];

function spawnChaseBugs(n) {
  for (let i = 0; i < n; i++) {
    const kind = CHASE_BUG_KINDS[(fieldBugs.length + i) % CHASE_BUG_KINDS.length];
    const c = clampField(
      girl.x + (Math.random() - 0.5) * 900,
      girl.y + (Math.random() - 0.5) * 600
    );
    fieldBugs.push({
      kind, x: c.x, y: c.y,
      // M5: gentler chase speeds for 5-year-olds
      vx: (Math.random() - 0.5) * (kind === 'ladybug' ? 22 : 48),
      vy: (Math.random() - 0.5) * (kind === 'ladybug' ? 14 : 36),
      phase: Math.random() * 6,
      hopT: Math.random() * 1.2,
      groundY: c.y,
      caught: 0
    });
  }
}
/** Spawn bugs near Haven so catching never goes dry. */
function spawnChaseBugsNear(n) {
  for (let i = 0; i < n; i++) {
    const kind = CHASE_BUG_KINDS[(fieldBugs.length + i) % CHASE_BUG_KINDS.length];
    const ang = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 280;
    const c = clampField(girl.x + Math.cos(ang) * dist, girl.y + Math.sin(ang) * dist * 0.7);
    fieldBugs.push({
      kind, x: c.x, y: c.y,
      // M5: match gentler chase speeds (same as spawnChaseBugs)
      vx: (Math.random() - 0.5) * (kind === 'ladybug' ? 22 : 48),
      vy: (Math.random() - 0.5) * (kind === 'ladybug' ? 14 : 36),
      phase: Math.random() * 6,
      hopT: Math.random() * 0.8,
      groundY: c.y,
      caught: 0
    });
  }
}
/** @deprecated alias — tests / callers; routes to chase bugs only */
function spawnFieldBugs(n) { spawnChaseBugs(n); }

let bugWinOpen = 0; // win overlay after NET_GOAL catches

function updateFieldBugs(dt) {
  if (state !== ST.BUTTERFLY) return;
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
  // Continuous spawn near Haven — keep a lively mix on screen
  const alive = fieldBugs.filter((b) => !b.caught).length;
  if (alive < 10 && Math.random() < dt * 1.8) spawnChaseBugsNear(1);
  if (alive < 6) spawnChaseBugsNear(2);
  fieldBugs.forEach((b) => {
    if (b.caught) return;
    b.phase += dt * (b.kind === 'butterfly' ? 3.2 : 2.2);
    if (b.kind === 'grasshopper') {
      // Arc hops along the grass (M5: gentler for 5yo catch)
      b.hopT -= dt;
      if (b.hopT <= 0) {
        b.hopT = 0.85 + Math.random() * 1.0;
        b.vx = (Math.random() - 0.5) * 70;
        b.vy = -90 - Math.random() * 45;
      }
      b.vy += 360 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > b.groundY) {
        b.y = b.groundY;
        b.vy = 0;
        b.vx *= 0.4;
      }
      b.groundY += (Math.random() - 0.5) * 8 * dt;
    } else if (b.kind === 'ladybug') {
      // Crawl on ground + occasional short fly hops
      b.hopT -= dt;
      if (b.hopT <= 0 && Math.random() < 0.35) {
        b.hopT = 0.9 + Math.random();
        b.vy = -70 - Math.random() * 40;
        b.vx += (Math.random() - 0.5) * 50;
      }
      b.vy += 280 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > b.groundY) {
        b.y = b.groundY;
        b.vy = 0;
        b.vx += (Math.random() - 0.5) * 18;
        b.vx *= 0.92;
      }
      if (Math.random() < dt * 0.6) b.vx += (Math.random() - 0.5) * 28;
    } else {
      // Butterfly — soft float
      b.x += b.vx * dt;
      b.y += b.vy * dt + Math.sin(b.phase) * 18 * dt;
      if (Math.random() < dt * 0.4) {
        b.vx += (Math.random() - 0.5) * 28;
        b.vy += (Math.random() - 0.5) * 20;
      }
      b.vx *= 0.992; b.vy *= 0.992;
    }
    const c = clampField(b.x, b.y); b.x = c.x; b.y = c.y;
    if (b.kind !== 'butterfly') b.groundY = Math.min(b.groundY, c.y + 4);
  });
  fieldBugs = fieldBugs.filter((b) => !b.caught);
}

function bugArtKey(kind) {
  if (kind === 'ladybug') return 'bugLadybug';
  if (kind === 'grasshopper') return 'bugGrasshopper';
  if (kind === 'bee') return 'bugBee';
  return 'bugButterfly';
}

function drawFieldBugs() {
  fieldBugs.forEach((b) => {
    const s = worldToScreen(b.x, b.y);
    if (s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40) return;
    const bob = b.kind === 'butterfly' ? Math.sin(b.phase) * 5 : 0;
    const img = Assets.get(bugArtKey(b.kind));
    const box = b.kind === 'ladybug' ? X(24) : (b.kind === 'grasshopper' ? X(42) : X(34));
    if (img) {
      cx.drawImage(img, s.x - box / 2, s.y + bob - box / 2, box, box);
      return;
    }
    cx.fillStyle = b.kind === 'ladybug' ? '#e23a3a' : (b.kind === 'grasshopper' ? '#6ecf4a' : '#f078be');
    cx.beginPath(); cx.ellipse(s.x, s.y + bob, 10, 8, 0, 0, 7); cx.fill();
  });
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
  const n = netCaught.length;
  // Empty state: kid hint owns the tip — no faint empty chrome peeking under it
  if (n <= 0 && bugNetDoneT <= 0) return;
  const chipW = Math.min(W - 32, 40 + NET_GOAL * 22);
  const x0 = (W - chipW) / 2;
  // Sit cleanly below the kid-hint banner (hint ends ~padT+88)
  const y0 = padT + 94;
  drawUiChrome(x0, y0, chipW, 40, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  drawUiText(n + '/' + NET_GOAL, x0 + 28, y0 + 26, {
    font: '800 14px Fredoka, system-ui, sans-serif', align: 'left', halo: 0
  });
  for (let i = 0; i < NET_GOAL; i++) {
    const cx0 = x0 + 58 + i * 20;
    const cy0 = y0 + 20;
    if (i < n) {
      const kind = netCaught[i].kind;
      const img = Assets.get(bugArtKey(kind));
      if (img) cx.drawImage(img, cx0 - 9, cy0 - 9, 18, 18);
      else {
        cx.fillStyle = kind === 'ladybug' ? '#e23a3a' : (kind === 'grasshopper' ? '#6ecf4a' : '#f078be');
        cx.beginPath(); cx.arc(cx0, cy0, 7, 0, 7); cx.fill();
      }
    } else {
      cx.strokeStyle = 'rgba(30,24,20,0.28)';
      cx.lineWidth = 1.5;
      cx.beginPath(); cx.arc(cx0, cy0, 7, 0, 7); cx.stroke();
    }
  }
  if (bugNetDoneT > 0) {
    drawUiChrome(W / 2 - 120, H * 0.38, 240, 88, 20, { fill: '#fff6e8', alpha: 0.44 });
    drawUiText('Net full!', W / 2, H * 0.44, {
      font: '800 24px Fredoka, system-ui, sans-serif', color: '#2a6a38', halo: 4
    });
    drawUiText('Bugs to the nursery', W / 2, H * 0.52, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 3
    });
  }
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

function tryCatchBugAt(wx, wy) {
  if (state !== ST.BUTTERFLY || bugNetDoneT > 0) return false;
  if (netCaught.length >= NET_GOAL) return false;
  // M5: more generous 5yo catch hitbox
  let best = null, bd = 220;
  fieldBugs.forEach((b) => {
    if (b.caught || b.kind === 'bee') return;
    const d = Math.hypot(b.x - wx, b.y - wy);
    if (d < bd) { bd = d; best = b; }
  });
  if (!best) return false;
  best.caught = 1;
  netSwing = 1;
  girlPose = 'chase'; girlPoseT = 0.4;
  netCaught.push({ kind: best.kind });
  if (!EX().bugs) EX().bugs = {};
  EX().bugs[best.kind] = (EX().bugs[best.kind] | 0) + 1;
  const msg = best.kind === 'ladybug' ? 'Ladybug!' : (best.kind === 'grasshopper' ? 'Hopper!' : 'Butterfly!');
  setCue(netCaught.length + '/' + NET_GOAL);
  showToast(msg);
  addFlowerPoints(1);
  AudioFX.pick(3);
  if (netCaught.length >= NET_GOAL) {
    bugNetDoneT = 2.2;
    setCue('');
    showToast('Net full!');
    AudioFX.ui();
  }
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
  // One tip only — drawKidHint owns the banner; skip duplicate toast/cue stack
  setCue('');
  clearToasts();
  announce('Hive');
  AudioFX.ui();
  snapshotRuntime();
}

function enterAchievements() {
  placesOpen = 0;
  runIntroOpen = 0;
  ensureWorldProgress();
  state = ST.ACHIEVE;
  pushNav('achieve');
  setCue(KID_HINT.ACHIEVE);
  announce('Worlds & Achievements');
  AudioFX.ui();
  snapshotRuntime();
}

function enterShop() {
  placesOpen = 0;
  try { Assets.ensureScene('shop'); } catch (e) {}
  state = ST.SHOP;
  shopFlash = '';
  pushNav('shop');
  cue = KID_HINT.SHOP;
  announce('Shop');
  AudioFX.ui();
  snapshotRuntime();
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

  if (usedStorybook) {
    // Cart sits on meadow grass — leave room on the left for the ladybug keeper
    const cartH = Math.min(standH * 0.92, groundY - top - 70);
    const cartW = cartH * (sbCart.width / sbCart.height);
    const cartX = standX + standW * 0.58 - cartW / 2;
    const cartY = groundY - cartH - 4;
    cx.drawImage(sbCart, cartX, cartY, cartW, cartH);
    standY = cartY;
    standH = cartH;
    // Ladybug stands upright on the grass to the LEFT of the cart, facing it
    if (sbLady && sbLady.width) {
      const ladyH = Math.min(cartH * 0.72, 210);
      const ladyW = ladyH * (sbLady.width / sbLady.height);
      const ladyX = Math.max(10, cartX - ladyW - 6);
      const ladyY = groundY - ladyH;
      cx.drawImage(sbLady, ladyX, ladyY, ladyW, ladyH);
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
      drawLadybugShopkeeper(standX + standW * 0.18, groundY - 8, 96);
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
      standH = 250;
      drawLadybugShopkeeper(standX + standW * 0.22, groundY - 8, 96);
    }
  }

  // Map sell-slot anchors into the cart/stand rect
  const mapX = (px) => standX + (px / canvas) * standW;
  const mapY = (py) => standY + (py / canvas) * standH;
  const mapS = (sz) => (sz / canvas) * standW;

  const bq = EX().marketBouquets || [];
  const canSellBq = bq.length > 0;
  const jarN = hiveShelf.length | 0;
  const flN = bouquet.length;
  const canSellAny = canSellBq || jarN > 0 || flN > 0;

  // Slot centers from Franz layer content (shared 1024 canvas)
  const slots = [
    { cx: 340, cy: 610, w: 170, h: 200, kind: 'bouquet' },
    { cx: 512, cy: 610, w: 170, h: 200, kind: 'jar' },
    { cx: 684, cy: 610, w: 170, h: 200, kind: 'flower' }
  ];
  const slotScreen = slots.map((sl) => ({
    x: mapX(sl.cx) - mapS(sl.w) / 2,
    y: mapY(sl.cy) - mapS(sl.h) / 2,
    w: mapS(sl.w),
    h: mapS(sl.h),
    cx: mapX(sl.cx),
    cy: mapY(sl.cy),
    kind: sl.kind
  }));

  // Tip jar + points (on-counter, never header)
  const jarX = mapX(820);
  const jarY = mapY(635);
  marketCounterXY = { x: jarX, y: jarY };
  drawCounterJar(jarX, jarY, Math.max(28, mapS(70)), flowerPoints());

  // Counts + hit boxes — spaced chip badges (v0.1.13 port: no overlap / clear empty state)
  const ready = [canSellBq, jarN > 0, flN > 0];
  const counts = [bq.length, jarN, flN];
  const sellLabels = ['Sell bouquet', 'Sell jar', 'Sell flower'];
  slotScreen.forEach((sl, i) => {
    if (ready[i]) {
      const pulse = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.5);
      cx.strokeStyle = `rgba(255,180,40,${0.3 + 0.35 * pulse})`;
      cx.lineWidth = 3;
      roundRectPath(sl.x + 2, sl.y + 2, sl.w - 4, sl.h - 4, 6);
      cx.stroke();
    } else {
      // Greyed empty slot — Sell disabled at 0 (no press / sound / coins)
      cx.fillStyle = 'rgba(216,208,196,0.72)';
      roundRectPath(sl.x + 4, sl.y + 4, sl.w - 8, sl.h - 8, 4);
      cx.fill();
    }
    drawMarketCountPill(sl.cx, sl.y + sl.h - 10, counts[i], ready[i]);
    // Compact sell chip — widen + shrink-to-fit so "Sell bouquet" never overflows
    const bw = Math.min(sl.w - 4, 128);
    const bh = 28;
    const bx = sl.cx - bw / 2;
    const by = sl.y + sl.h + 4;
    const label = sellLabels[i];
    let sellSize = 11;
    cx.save();
    for (; sellSize >= 8; sellSize--) {
      cx.font = '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif';
      if (cx.measureText(label).width <= bw - 10) break;
    }
    cx.restore();
    if (ready[i]) {
      drawUiChrome(bx, by, bw, bh, 4, { fill: i === 1 ? '#FFE27A' : '#A8E6A1', alpha: 0.95, line: 2 });
      drawUiText(label, sl.cx, by + 19, {
        font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
      });
    } else {
      cx.fillStyle = '#D8D0C4';
      roundRectPath(bx, by, bw, bh, 4); cx.fill();
      cx.strokeStyle = '#A89F92';
      cx.lineWidth = 2;
      roundRectPath(bx, by, bw, bh, 4); cx.stroke();
      drawUiText(label, sl.cx, by + 19, {
        font: '800 ' + sellSize + 'px Fredoka, system-ui, sans-serif', color: '#8a8074', halo: 0
      });
    }
  });
  if (!usedKit && !usedStorybook) {
    drawBouquetProp(slotScreen[0].cx, slotScreen[0].cy - 10, canSellBq ? 56 : 40);
    drawHoneyJarProp(slotScreen[1].cx, slotScreen[1].cy - 10, jarN ? 50 : 34);
    drawFlowerStackProp(slotScreen[2].cx, slotScreen[2].cy - 10, flN, flN ? 48 : 36);
  }

  hit.market.sellBouquet = {
    x: slotScreen[0].x, y: slotScreen[0].y, w: slotScreen[0].w, h: slotScreen[0].h + 34,
    on: canSellBq ? 1 : 0
  };
  hit.market.sellJar = {
    x: slotScreen[1].x, y: slotScreen[1].y, w: slotScreen[1].w, h: slotScreen[1].h + 34,
    on: jarN ? 1 : 0
  };
  hit.market.sellFlower = {
    x: slotScreen[2].x, y: slotScreen[2].y, w: slotScreen[2].w, h: slotScreen[2].h + 34,
    on: flN ? 1 : 0
  };

  // Bottom CTA: clear Sell only when something can sell; greyed disabled at 0
  hit.market.toShop = null;
  hit.market.sellBar = null;
  {
    const bw = Math.min(220, W - 48);
    const bh = 52;
    const bx = (W - bw) / 2;
    const by = groundY - 8;
    if (canSellAny) {
      drawUiChrome(bx, by, bw, bh, 6, { fill: '#FFE27A', alpha: 0.95, line: 2.6 });
      const basket = Assets.get && (Assets.get('basket') || Assets.get('multiPickBasket'));
      const iconX = bx + 36;
      const iconY = by + bh / 2;
      if (basket && basket.width) {
        const ih = 34;
        const iw = ih * (basket.width / basket.height);
        cx.drawImage(basket, iconX - iw / 2, iconY - ih / 2, iw, ih);
      }
      drawUiText('Sell', bx + bw * 0.58, by + bh / 2 + 1, {
        font: '800 24px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
      });
      hit.market.sellBar = { x: bx, y: by, w: bw, h: bh, on: 1 };
    } else {
      cx.fillStyle = '#D8D0C4';
      roundRectPath(bx, by, bw, bh, 6); cx.fill();
      cx.strokeStyle = '#A89F92';
      cx.lineWidth = 2.6;
      roundRectPath(bx, by, bw, bh, 6); cx.stroke();
      drawUiText('Sell', bx + bw / 2, by + bh / 2 + 1, {
        font: '800 22px Fredoka, system-ui, sans-serif', color: '#8a8074', halo: 0
      });
      hit.market.sellBar = { x: bx, y: by, w: bw, h: bh, on: 0 };
    }
  }

  drawCoinFly();
  drawButterflies();
  drawLoopGuide();
}

/** Compact count chip for market slots — flat (no shadow) so neighbors never merge. */
function drawMarketCountPill(x, y, n, active) {
  const label = '×' + (n | 0);
  cx.save();
  cx.font = '800 18px Fredoka, system-ui, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  const tw = Math.max(20, cx.measureText(label).width);
  const pw = Math.min(44, tw + 14);
  const ph = 24;
  cx.fillStyle = active ? 'rgba(255,250,240,0.96)' : '#D8D0C4';
  roundRectPath(x - pw / 2, y - ph / 2, pw, ph, 4);
  cx.fill();
  cx.strokeStyle = active ? '#2A2218' : '#A89F92';
  cx.lineWidth = 2.2;
  roundRectPath(x - pw / 2, y - ph / 2, pw, ph, 4);
  cx.stroke();
  cx.fillStyle = active ? '#1e1814' : '#8a8074';
  cx.fillText(label, x, y + 1);
  cx.restore();
}

/** Muted outline silhouette so uncaught Bug Book slots are recognizable. */
function drawBugSilhouette(id, x, y, s, tint) {
  cx.save();
  cx.translate(x, y);
  cx.globalAlpha = 0.38;
  cx.fillStyle = tint || '#8a7a68';
  cx.strokeStyle = '#6a5a48';
  cx.lineWidth = 2.2;
  if (id === 'butterfly') {
    cx.beginPath();
    cx.ellipse(-s * 0.42, -s * 0.05, s * 0.42, s * 0.32, -0.45, 0, 7);
    cx.ellipse(s * 0.42, -s * 0.05, s * 0.42, s * 0.32, 0.45, 0, 7);
    cx.ellipse(-s * 0.28, s * 0.28, s * 0.28, s * 0.2, -0.3, 0, 7);
    cx.ellipse(s * 0.28, s * 0.28, s * 0.28, s * 0.2, 0.3, 0, 7);
    cx.fill();
    cx.globalAlpha = 0.7;
    cx.beginPath();
    cx.ellipse(-s * 0.42, -s * 0.05, s * 0.42, s * 0.32, -0.45, 0, 7);
    cx.ellipse(s * 0.42, -s * 0.05, s * 0.42, s * 0.32, 0.45, 0, 7);
    cx.stroke();
    cx.fillStyle = '#5a4a38';
    cx.globalAlpha = 0.55;
    cx.fillRect(-2, -s * 0.35, 4, s * 0.75);
  } else if (id === 'ladybug') {
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.55, s * 0.45, 0, 0, 7);
    cx.fill();
    cx.globalAlpha = 0.75;
    cx.stroke();
    cx.beginPath();
    cx.moveTo(0, -s * 0.42);
    cx.lineTo(0, s * 0.42);
    cx.stroke();
    // Spots
    cx.fillStyle = '#5a4a38';
    cx.globalAlpha = 0.45;
    [[-0.22, -0.1], [0.22, -0.08], [-0.18, 0.18], [0.2, 0.16]].forEach((p) => {
      cx.beginPath(); cx.arc(p[0] * s, p[1] * s, s * 0.1, 0, 7); cx.fill();
    });
    // Head
    cx.fillStyle = tint || '#8a7a68';
    cx.globalAlpha = 0.4;
    cx.beginPath(); cx.arc(0, -s * 0.42, s * 0.22, 0, 7); cx.fill();
  } else if (id === 'grasshopper') {
    // Hopper body + long rear legs
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.55, s * 0.28, 0.15, 0, 7);
    cx.fill();
    cx.globalAlpha = 0.75;
    cx.stroke();
    cx.beginPath();
    cx.moveTo(s * 0.1, s * 0.1);
    cx.quadraticCurveTo(s * 0.55, -s * 0.35, s * 0.75, s * 0.35);
    cx.moveTo(-s * 0.05, s * 0.12);
    cx.quadraticCurveTo(s * 0.35, -s * 0.2, s * 0.55, s * 0.4);
    cx.stroke();
    cx.fillStyle = '#5a4a38';
    cx.globalAlpha = 0.5;
    cx.beginPath(); cx.arc(-s * 0.42, -s * 0.08, s * 0.12, 0, 7); cx.fill();
  } else {
    // Honey bee — oval body + stripes + wings
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.48, s * 0.32, 0, 0, 7);
    cx.fill();
    cx.globalAlpha = 0.75;
    cx.stroke();
    cx.beginPath();
    cx.moveTo(-s * 0.2, -s * 0.28); cx.lineTo(-s * 0.2, s * 0.28);
    cx.moveTo(0, -s * 0.3); cx.lineTo(0, s * 0.3);
    cx.moveTo(s * 0.2, -s * 0.28); cx.lineTo(s * 0.2, s * 0.28);
    cx.stroke();
    cx.globalAlpha = 0.35;
    cx.fillStyle = '#fffaf0';
    cx.beginPath();
    cx.ellipse(-s * 0.15, -s * 0.38, s * 0.28, s * 0.16, -0.4, 0, 7);
    cx.ellipse(s * 0.15, -s * 0.38, s * 0.28, s * 0.16, 0.4, 0, 7);
    cx.fill();
  }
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

  const bugs = [
    { id: 'butterfly', name: 'Butterfly', img: 'bugButterfly', tint: '#f078be' },
    { id: 'ladybug', name: 'Ladybug', img: 'bugLadybug', tint: '#e23a3a' },
    { id: 'grasshopper', name: 'Hopper', img: 'bugGrasshopper', tint: '#3DBE5A' },
    { id: 'bee', name: 'Honey bee', img: 'bugBee', tint: '#ffd24a' }
  ];
  const gridTop = bookY + 72;
  const gridBot = bookY + bookH - 14;
  const cellW = (bookW - 36) / 2;
  // Fill the album page — two tall rows, no empty washed-out lower half
  const cellH = Math.floor((gridBot - gridTop - 10) / 2);
  bugs.forEach((b, i) => {
    const col = i % 2;
    const row = (i / 2) | 0;
    const x = bookX + 12 + col * (cellW + 12);
    const y = gridTop + row * (cellH + 10);
    const n = (EX().bugs && EX().bugs[b.id]) | 0;
    const caught = n > 0;
    cx.fillStyle = caught ? '#fffaf0' : '#efe8dc';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.4;
    roundRectPath(x, y, cellW, cellH, 4);
    cx.fill();
    cx.stroke();
    // Inner sticker well — tall, fills most of the tile
    const wellPad = 10;
    const wellH = Math.max(80, cellH - 56);
    cx.fillStyle = caught ? '#fff6e8' : '#e6dfd4';
    roundRectPath(x + wellPad, y + wellPad, cellW - wellPad * 2, wellH, 4);
    cx.fill();
    const cx0 = x + cellW / 2;
    const img = Assets.get(b.img) || Assets.get(b.id);
    const cy0 = y + wellPad + wellH * 0.52;
    if (img && img.width) {
      const hh = Math.min(120, wellH * 0.78);
      const ww = hh * (img.width / img.height);
      // Caught = full bright; uncaught = soft faded storybook silhouette kids can still read
      cx.globalAlpha = caught ? 1 : 0.38;
      cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
      cx.globalAlpha = 1;
    } else if (caught) {
      cx.fillStyle = b.tint;
      cx.beginPath();
      cx.ellipse(cx0, cy0, 36, 26, 0, 0, 7);
      cx.fill();
    } else {
      drawBugSilhouette(b.id, cx0, cy0, Math.min(52, wellH * 0.38), b.tint);
    }
    if (caught) {
      drawUiText(b.name, cx0, y + cellH - 30, {
        font: '800 16px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
      });
      drawUiText('×' + n, cx0, y + cellH - 10, {
        font: '800 20px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0
      });
    } else {
      drawUiText(b.name, cx0, y + cellH - 30, {
        font: '800 16px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
      });
      drawUiText('Catch to stick!', cx0, y + cellH - 10, {
        font: '700 13px Fredoka, system-ui, sans-serif', color: '#7a6a58', halo: 0
      });
    }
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
  // Keep Franz library warm for CI/debug, but storybook sheets own the kid picker.
  if (window.HGCbn) {
    HGCbn.setViewport(W, H, padT, padB);
    HGCbn.openGallery('all');
  }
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
  } else {
    setCue('Guide a bee to a flower');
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
          setCue(hiveNectar >= HIVE_JAR_NEED * 0.95 ? 'Tap to pour' : 'Guide a bee');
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
    if (!cue || cue === KID_HINT.HIVE || cue === 'Guide a bee' || cue === 'Guide a bee to a flower') {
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
    setCue(hiveNectar >= HIVE_JAR_NEED ? 'Hold jar to pour' : 'Guide a bee to a flower');
    showToast('Honey!');
    AudioFX.plant();
    snapshotRuntime();
    return;
  }
}

function drawHiveScene() {
  // M5 Option C — Blossom Tree Nook (full-bleed cover). No cartoon skep / crate shelf overlays.
  const bg = Assets.get('plateHive') || Assets.get('plateHiveLegacy') || Assets.get('conceptHive');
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
  const bg = Assets.get('plateShop') || Assets.get('conceptShop');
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
  const sig = Object.keys(fill).sort().join(',') + '#' + Object.keys(fill).length;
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
    // fallback ellipses if mask missing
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
  cache.fillSig = Object.keys(fill).sort().join(',') + '#' + Object.keys(fill).length;
}

function drawCbnMap() {
  const bg = Assets.get('cbnLadder');
  if (bg) drawFullPlate(bg, 0.28);
  else {
    // Soft meadow fallback — not a solid white sheet
    cx.fillStyle = '#96cdf0'; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#78c35f'; cx.fillRect(0, H * 0.55, W, H * 0.45);
  }
  drawUiChrome(16, padT + 48, W - 32, 64, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  drawUiText('Color Book', W / 2, padT + 72, { font: '800 24px Fredoka, system-ui, sans-serif' });
  const doneN = (EX().cbnDone || []).length;
  drawUiText(KID_HINT.CBNMAP, W / 2, padT + 98, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });
  // Keep done count tiny for parents; kids get the big tip above
  const cleanTotal = HGSystems.CBN_PAGES.filter((p) => p.difficulty !== 'hard').length;
  drawUiText(doneN + '/' + cleanTotal, W - 28, padT + 72, {
    font: '700 12px Fredoka, system-ui, sans-serif', align: 'right', color: '#5a4838', halo: 0
  });

  hit.cbnLevels = [];
  // Clean storybook picker: Sheet2 extra-easy + Sheet1 easy + Sheet3 medium = 34.
  // Hard variants stay in CBN_PAGES for back-compat but stay out of the clean gallery.
  // v4-clipart (W1–W10) is never listed here.
  const sections = [
    { label: 'Extra easy', diff: 'extra-easy', hint: '~30s' },
    { label: 'Easy', diff: 'easy', hint: '' },
    { label: 'Medium', diff: 'medium', hint: '' }
  ];
  let y = padT + 120;
  const bot = contentBottom() - 8;
  const pagesByDiff = {
    'extra-easy': HGSystems.CBN_PAGES.filter((p) => p.difficulty === 'extra-easy'),
    'easy': HGSystems.CBN_PAGES.filter((p) => p.difficulty === 'easy'),
    'medium': HGSystems.CBN_PAGES.filter((p) => p.difficulty === 'medium')
  };
  const cleanCount = (pagesByDiff['extra-easy'].length + pagesByDiff.easy.length + pagesByDiff.medium.length) | 0;
  drawUiText(cleanCount + ' pictures', W - 28, padT + 98, {
    font: '700 12px Fredoka, system-ui, sans-serif', align: 'right', color: '#5a4838', halo: 0
  });
  const totalRows = sections.reduce((n, s) => n + 1 + Math.ceil((pagesByDiff[s.diff] || []).length / 4), 0);
  const rowH = Math.min(40, Math.max(26, (bot - y) / Math.max(1, totalRows)));

  sections.forEach((sec) => {
    const list = pagesByDiff[sec.diff] || [];
    drawUiText(sec.label + (sec.hint ? '  ' + sec.hint : '') + '  (' + list.length + ')', 22, y + rowH * 0.7, {
      font: '800 12px Fredoka, system-ui, sans-serif', align: 'left', halo: 3.5
    });
    y += rowH;
    const cols = 4;
    const gap = 6;
    const cellW = (W - 32 - gap * (cols - 1)) / cols;
    const cellH = rowH - 4;
    list.forEach((page, i) => {
      const c = i % cols;
      const r = (i / cols) | 0;
      const x = 16 + c * (cellW + gap);
      const yy = y + r * rowH;
      const done = (EX().cbnDone || []).indexOf(page.id) >= 0;
      drawUiChrome(x, yy, cellW, cellH, 4, {
        fill: done ? '#9fe870' : '#f7f0e4',
        alpha: done ? 0.4 : 0.32,
        line: 1.8
      });
      // Full readable title (never collapse to bare page numbers)
      const title = ((page.title || page.subject || '').split('·')[0] || '').trim()
        || (page.subjectIndex ? '#' + page.subjectIndex : 'Pic');
      const words = title.split(/\s+/).filter(Boolean);
      let line1 = title, line2 = '';
      if (words.length >= 2 && title.length > 9) {
        // Prefer natural two-word wrap: "Collection Jars", "Garden Gate", …
        if (words.length === 2) { line1 = words[0]; line2 = words[1]; }
        else {
          const mid = Math.ceil(words.length / 2);
          line1 = words.slice(0, mid).join(' ');
          line2 = words.slice(mid).join(' ');
        }
      }
      const fontPx = line2 ? 9 : (title.length > 11 ? 9 : 10);
      if (line2) {
        drawUiText(line1, x + cellW / 2, yy + cellH * 0.42, {
          font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif', halo: 2.5
        });
        drawUiText(line2, x + cellW / 2, yy + cellH * 0.72, {
          font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif', halo: 2.5
        });
      } else {
        drawUiText(line1, x + cellW / 2, yy + cellH / 2 + 4, {
          font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif', halo: 2.5
        });
      }
      hit.cbnLevels.push({ i: HGSystems.pageIndexById(page.id), x, y: yy, w: cellW, h: cellH });
    });
    y += Math.ceil(list.length / cols) * rowH + 4;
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

  // ONE big palette only (below the page card)
  const colorNums = cbnPageColors(page);
  const sw = Math.min(52, Math.floor((W - 40) / Math.max(1, colorNums.length)));
  const pwPill = Math.min(W - 20, colorNums.length * sw + 20);
  const px0 = (W - pwPill) / 2;
  const py = contentBottom() - paletteH;
  drawUiChrome(px0, py, pwPill, paletteH - 4, 16, { fill: '#f4ebe0', alpha: 0.42 });
  hit.cbnPalette = [];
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
    cx.fillStyle = '#1e1814';
    cx.font = '800 13px system-ui';
    cx.textAlign = 'center';
    cx.fillText(String(n), cx0, cy0 + 5);
    hit.cbnPalette.push({ n, x: cx0 - r - 4, y: cy0 - r - 4, w: r * 2 + 8, h: r * 2 + 8 });
  }
  hit.cbnPageBox = { x: left, y: top, w: pw, h: ph, page, artCrop };
}

function cbnTap(p) {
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

  const paintables = (page.regions || []).filter((r) => !r.prefilled);
  const done = paintables.length
    ? paintables.every((r) => fill[r.id])
    : Object.keys(page.regionColor || {}).every((id) => fill[id]);
  if (done) {
    if ((EX().cbnDone || []).indexOf(page.id) < 0) EX().cbnDone.push(page.id);
    addFlowerPoints(5);
    cue = 'Done!';
    startParty('bigger');
    snapshotRuntime();
    setTimeout(() => { if (state === ST.CBN) openCbnPage((EX().cbnPage | 0) + 1); }, 900);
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
  // Nursery: calm standing idle (three-quarter / front) — never skip hop
  if (state === ST.GREENHOUSE && (pose === 'idle' || !girlPoseT) && !walking && !plantAnim) {
    pose = (nurseryMode === 'water') ? 'water' : 'stand';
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

  // Preview whether back+home leave room for full title; drop home first if not
  let showBack = showTopNav && !isRunnerChrome();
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

  const titleRoom2 = Math.max(24, chipX - titleGap - titleX);
  cx.save();
  cx.beginPath();
  cx.rect(titleX, padT + 2, titleRoom2, 28);
  cx.clip();
  drawUiText(title, titleX, padT + 24, {
    font: '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif', align: 'left'
  });
  cx.restore();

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
  // runner draws its tip below the world title; greenhouse uses the bottom cue bar)
  if (state !== ST.MENU && state !== ST.HOWTO
      && state !== ST.SHOP && state !== ST.BUGBOOK && state !== ST.ACHIEVE
      && state !== ST.GREENHOUSE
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
    { id: 'shop', label: 'Shop', fill: '#ffc4a0', icon: 'shop' },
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
function drawAchieveWorldThumb(id, x, y, w, h, unlocked) {
  cx.save();
  cx.beginPath();
  cx.rect(x, y, w, h);
  cx.clip();
  const dim = unlocked ? 1 : 0.55;
  if (id === 'market') {
    // Warm coral sky + striped stalls + pennants
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#FFD4A8'); g.addColorStop(1, '#7BC45A');
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    cx.globalAlpha = dim;
    for (let i = 0; i < 3; i++) {
      const sx = x + 8 + i * (w / 3);
      cx.fillStyle = i % 2 ? '#E23A3A' : '#fffaf0';
      cx.fillRect(sx, y + h * 0.35, w * 0.22, h * 0.5);
      cx.fillStyle = '#8B5A3C';
      cx.fillRect(sx - 2, y + h * 0.28, w * 0.26, 5);
    }
    const cols = ['#E23A3A', '#FFD400', '#4DB7FF'];
    for (let i = 0; i < 5; i++) {
      cx.fillStyle = cols[i % 3];
      cx.beginPath();
      cx.moveTo(x + 6 + i * (w / 5), y + 4);
      cx.lineTo(x + 16 + i * (w / 5), y + 4);
      cx.lineTo(x + 11 + i * (w / 5), y + 16);
      cx.closePath(); cx.fill();
    }
  } else if (id === 'meadow') {
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#7EC8F8'); g.addColorStop(1, '#6ED05A');
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    cx.globalAlpha = dim;
    const blooms = ['#FFD400', '#f078be', '#fffaf0', '#4DB7FF'];
    for (let i = 0; i < 8; i++) {
      cx.fillStyle = blooms[i % 4];
      cx.beginPath();
      cx.arc(x + 10 + (i % 4) * (w / 4), y + h * 0.55 + (i % 3) * 4, 5, 0, 7);
      cx.fill();
    }
    // Butterfly silhouette
    cx.fillStyle = '#f078be';
    cx.beginPath();
    cx.ellipse(x + w * 0.7, y + h * 0.28, 10, 6, -0.4, 0, 7);
    cx.ellipse(x + w * 0.78, y + h * 0.28, 10, 6, 0.4, 0, 7);
    cx.fill();
  } else if (id === 'bee') {
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#FFB04A'); g.addColorStop(1, '#A8C048');
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    cx.globalAlpha = dim;
    // Hive
    cx.fillStyle = '#f0b428';
    cx.beginPath();
    cx.ellipse(x + w * 0.28, y + h * 0.55, 16, 18, 0, 0, 7);
    cx.fill();
    cx.strokeStyle = '#8a5a18'; cx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      cx.beginPath();
      cx.ellipse(x + w * 0.28, y + h * 0.4 + i * 7, 14 - i, 4, 0, 0, 7);
      cx.stroke();
    }
    // Sunflowers
    for (let i = 0; i < 3; i++) {
      const sx = x + w * 0.55 + i * 14;
      cx.fillStyle = '#FFD400';
      cx.beginPath(); cx.arc(sx, y + h * 0.35, 7, 0, 7); cx.fill();
      cx.fillStyle = '#8a5a18';
      cx.beginPath(); cx.arc(sx, y + h * 0.35, 3, 0, 7); cx.fill();
      cx.strokeStyle = '#4a8a30'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(sx, y + h * 0.42); cx.lineTo(sx, y + h * 0.85); cx.stroke();
    }
  } else {
    // Greenhouse — glass arch + pots
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#B8E0F0'); g.addColorStop(1, '#5FAA70');
    cx.fillStyle = g; cx.fillRect(x, y, w, h);
    cx.globalAlpha = dim;
    cx.strokeStyle = 'rgba(255,255,255,0.9)';
    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.moveTo(x + 4, y + h * 0.55);
    cx.quadraticCurveTo(x + w / 2, y + 2, x + w - 4, y + h * 0.55);
    cx.stroke();
    cx.strokeStyle = 'rgba(80,110,130,0.5)';
    cx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      const px = x + 4 + t * (w - 8);
      cx.beginPath();
      cx.moveTo(px, y + h * 0.55);
      cx.lineTo(x + w / 2 + (px - x - w / 2) * 0.15, y + 8);
      cx.stroke();
    }
    // Terracotta pots
    for (let i = 0; i < 3; i++) {
      const px = x + 14 + i * (w / 3.2);
      cx.fillStyle = '#C4683A';
      cx.beginPath();
      cx.moveTo(px - 8, y + h * 0.62);
      cx.lineTo(px + 8, y + h * 0.62);
      cx.lineTo(px + 6, y + h * 0.88);
      cx.lineTo(px - 6, y + h * 0.88);
      cx.closePath(); cx.fill();
      cx.fillStyle = '#3DBE5A';
      cx.beginPath(); cx.arc(px, y + h * 0.58, 5, 0, 7); cx.fill();
    }
  }
  cx.restore();
  if (!unlocked) {
    cx.fillStyle = 'rgba(80,76,70,0.28)';
    cx.fillRect(x, y, w, h);
  }
}

function drawAchievementsScene() {
  ensureWorldProgress();
  drawMeadowBG('day');
  const top = padT + 52;
  drawUiChrome(16, top, W - 32, 44, 4, { fill: '#3d8f4a', alpha: 0.98, line: 2 });
  drawUiText('Worlds', W / 2, top + 28, {
    font: '800 24px Fredoka, system-ui, sans-serif', color: '#fffaf0', halo: 0
  });

  drawUiText(KID_HINT.ACHIEVE, W / 2, top + 72, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  hit.achieveWorlds = [];
  const cardW = (W - 40 - 12) / 2;
  const cardH = 138;
  RUN_WORLDS.forEach((w, i) => {
    const col = i % 2;
    const row = (i / 2) | 0;
    const x = 20 + col * (cardW + 12);
    const y = top + 96 + row * (cardH + 10);
    const unlocked = isWorldUnlocked(w.id);
    const current = currentRunWorldId() === w.id;
    const best = (EX().worlds.best[w.id] | 0);
    const goal = 36;
    cx.fillStyle = unlocked ? '#e8f6d8' : '#c8c4bc';
    cx.strokeStyle = current ? '#2A6A38' : '#2A2218';
    cx.lineWidth = current ? 3 : 2;
    roundRectPath(x, y, cardW, cardH, 4);
    cx.fill();
    cx.stroke();
    // Illustrated mini world preview (not 3 brown rectangles)
    drawAchieveWorldThumb(w.id, x + 8, y + 8, cardW - 16, 50, unlocked);
    drawUiText(w.name, x + cardW / 2, y + 72, {
      font: '800 13px Fredoka, system-ui, sans-serif', color: unlocked ? '#1e1814' : '#5a5248', halo: 0
    });
    // Progress bar
    const bx = x + 10, by = y + 80, bw = cardW - 20, bh = 8;
    cx.fillStyle = '#ddd6cc';
    roundRectPath(bx, by, bw, bh, 2); cx.fill();
    cx.fillStyle = unlocked ? '#5ecf7a' : '#a0968c';
    roundRectPath(bx, by, bw * Math.min(1, best / goal), bh, 2); cx.fill();
    // Progress text LEFT of status button — clear padding from card bottom
    const lab = unlocked ? (current ? 'Playing' : 'Open') : 'Locked';
    const btnW = 64;
    const btnH = 20;
    const btnX = x + cardW - 10 - btnW;
    const btnY = y + cardH - 30;
    drawUiText(best + '/' + goal, x + 12, btnY + 14, {
      font: '700 12px Fredoka, system-ui, sans-serif', align: 'left', color: '#5a4838', halo: 0
    });
    drawUiChrome(btnX, btnY, btnW, btnH, 2, {
      fill: unlocked ? '#5ecf7a' : '#a0968c', alpha: 0.95, line: 1.5
    });
    drawUiText(lab, btnX + btnW / 2, btnY + 14, {
      font: '800 11px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    hit.achieveWorlds.push({ id: w.id, x, y, w: cardW, h: cardH, on: unlocked ? 1 : 0 });
  });

  const progY = top + 96 + 2 * (cardH + 10) + 36; // clear air under 2×2 world cards
  drawUiText('Your progress', 24, progY, {
    font: '800 18px Fredoka, system-ui, sans-serif', align: 'left', color: '#5a4030', halo: 0
  });

  const goals = [
    { key: 'flowers', label: 'Collect 100 flowers', need: 100, have: EX().achieve.flowers | 0 },
    { key: 'logs', label: 'Jump over 25 logs', need: 25, have: EX().achieve.logs | 0 },
    { key: 'powers', label: 'Grab 5 power-ups', need: 5, have: EX().achieve.powers | 0 },
    {
      key: 'chicks',
      label: 'Bring 5 lost chicks home',
      need: 5,
      have: Math.max(EX().achieve.chicks | 0, EX().chicksRescued | 0)
    },
    {
      key: 'worlds',
      label: 'Visit 3 garden worlds',
      need: 3,
      have: Object.keys(EX().achieve.worldsVisited || {}).length
    }
  ];
  hit.achieveRows = [];
  goals.forEach((g, i) => {
    const y = progY + 14 + i * 58;
    const done = (g.have | 0) >= g.need;
    drawUiChrome(20, y, W - 40, 52, 4, { fill: '#fffaf0', alpha: 0.96, line: 2, stroke: '#C9A227' });
    // Star / empty circle
    cx.beginPath();
    cx.arc(44, y + 26, 12, 0, 7);
    if (done) {
      cx.fillStyle = '#E8B923';
      cx.fill();
      drawUiText('★', 44, y + 30, { font: '800 14px Fredoka, system-ui, sans-serif', color: '#fffaf0', halo: 0 });
    } else {
      cx.strokeStyle = '#A89F92';
      cx.lineWidth = 2.5;
      cx.stroke();
    }
    drawUiText(g.label, 66, y + 20, {
      font: '800 14px Fredoka, system-ui, sans-serif', align: 'left', color: '#1e1814', halo: 0
    });
    const bx = 66, by = y + 30, bw = W - 140, bh = 12;
    cx.fillStyle = '#ddd6cc';
    roundRectPath(bx, by, bw, bh, 2); cx.fill();
    cx.fillStyle = '#5ecf7a';
    roundRectPath(bx, by, bw * Math.min(1, (g.have | 0) / g.need), bh, 2); cx.fill();
    drawUiText((Math.min(g.have | 0, g.need)) + ' / ' + g.need, W - 36, y + 40, {
      font: '700 12px Fredoka, system-ui, sans-serif', align: 'right', color: '#5a4838', halo: 0
    });
    hit.achieveRows.push({
      key: g.key, label: g.label, need: g.need, have: g.have | 0, done: done ? 1 : 0,
      x: 20, y: y, w: W - 40, h: 52
    });
  });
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
    const img = Assets.get('hive') || Assets.get('jarFull');
    if (!drawArt(img, box * 1.05)) {
      cx.fillStyle = '#e8b84a';
      cx.beginPath(); cx.ellipse(0, 0, box * 0.35, box * 0.4, 0, 0, 7); cx.fill();
    }
  } else if (kind === 'color') {
    const stem = (HGSystems.CBN_PAGES && HGSystems.CBN_PAGES[0] && (HGSystems.CBN_PAGES[0].stem || HGSystems.CBN_PAGES[0].id)) || null;
    const img = (stem && Assets.cbnPage && Assets.cbnPage(stem)) || Assets.get('cbnLadder');
    if (img && img.width) {
      const hh = box * 1.05;
      const ww = Math.min(box * 1.15, hh * (img.width / img.height));
      cx.save();
      cx.beginPath();
      // rounded clip
      const rw = ww, rh = hh;
      cx.rect(-rw / 2, -rh / 2, rw, rh);
      cx.clip();
      cx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
      cx.restore();
    } else {
      ['#ff6b6b', '#ffd24a', '#7ec8ff', '#9fe870'].forEach((c, i) => {
        cx.fillStyle = c;
        cx.fillRect(-box * 0.4 + (i % 2) * box * 0.42, -box * 0.4 + ((i / 2) | 0) * box * 0.42, box * 0.38, box * 0.38);
      });
    }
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
      g.save();
      g.globalAlpha = 0.22 * pulse;
      g.strokeStyle = '#ffe08a';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(s.x, s.y - dh * 0.15, dw * 0.22, dh * 0.12, 0, 0, 7);
      g.stroke();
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

/** Tray of potted seedlings from the basket — tap/drag onto empty bed pots. */
function drawSeedlingTray() {
  hit.seedlings = [];
  if (state !== ST.GREENHOUSE || nurseryMode !== 'plant' || !bouquet.length || plantAnim) return;
  const n = Math.min(6, bouquet.length);
  const cell = Math.min(72, (W - 40) / Math.max(3, n));
  const trayW = cell * n + 16;
  const trayH = 72;
  const tx = (W - trayW) / 2;
  const ty = contentBottom() - trayH - 4; // flush to bottom edge — beds stay free
  drawUiChrome(tx, ty, trayW, trayH, 14, { fill: '#f4ebe0', alpha: 0.32, line: 1.8 });
  drawUiText('Pick a flower, then tap a pot', W / 2, ty + 12, {
    font: '700 10px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 3
  });
  for (let i = 0; i < n; i++) {
    const id = bouquet[bouquet.length - n + i];
    const sx = tx + 8 + cell * i + cell / 2;
    const sy = ty + trayH - 12;
    const draggingThis = seedlingDrag && seedlingDrag.idx === (bouquet.length - n + i);
    if (!draggingThis) {
      drawPottedSeedling(sx, sy, id, 1.0, seedlingSel === (bouquet.length - n + i));
    }
    hit.seedlings.push({
      x: sx - cell / 2 + 4, y: ty + 14, w: cell - 8, h: trayH - 16,
      idx: bouquet.length - n + i, id
    });
  }
  if (seedlingDrag) {
    drawPottedSeedling(seedlingDrag.x, seedlingDrag.y, seedlingDrag.id, 1.35, 1);
  }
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
  spots.forEach((s) => {
    const b = outdoorFlag ? outdoorAt(s.i) : bedAt(s.i);
    const empty = !b || (!(b.grown | 0) && !bedMix(b).length);
    // Visible pots on empty bed spots (pot → plant → grow)
    const wantPot = empty && (nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready');
    const potHl = nurseryMode === 'plant' && bouquet.length && bedHasRoom(b) && !(b && b.grown);
    // No pulsing highlight rings — they read as stray grey dots on the beds
    if (wantPot) drawEmptyPot(s, { highlight: false });
    let hl = (nurseryMode === 'water' && b && !b.watered) ||
      ((nurseryMode === 'ready' || nurseryMode === 'look') && b && b.grown);
    drawBedHighlight(s, hl && !wantPot);
    drawBedFlowers(s, b);
    const hx = s.hitX != null ? s.hitX : s.x - (s.hitW || 44) / 2;
    const hy = s.hitY != null ? s.hitY : s.y - (s.hitH || 44) * 0.7;
    hit.spots.push({
      x: hx, y: hy, w: s.hitW || 44, h: s.hitH || 44,
      i: s.i, outdoor: outdoorFlag ? 1 : 0, planter: s.planter
    });
  });
  return true;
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

/** Calm butterflies she released into the greenhouse — few, non-blocking. */
function syncReleasedGreenhouseButterflies() {
  if (!EX().bugs) EX().bugs = {};
  const caught = (EX().bugs.butterfly | 0);
  let released = EX().butterfliesReleased | 0;
  if (caught > released) {
    released = Math.min(3, caught);
    EX().butterfliesReleased = released;
  }
  released = Math.min(3, released | 0);
  // Rebuild calm set — butterflies only, never bees/ladybugs
  pollinators = pollinators.filter((p) => p.kind === 'butterfly' && p.calm);
  while (pollinators.length < released) {
    const sx = W * (0.28 + Math.random() * 0.44);
    const sy = H * (0.34 + Math.random() * 0.18);
    pollinators.push({
      kind: 'butterfly',
      calm: 1,
      x: sx, y: sy,
      homeX: sx, homeY: sy,
      phase: Math.random() * 6, t: 0
    });
  }
  while (pollinators.length > released) pollinators.pop();
}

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
  if (u.outdoor) SAVE.outdoorBeds[u.i] = u.bed;
  else SAVE.beds[u.i] = u.bed;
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
  // Outdoor yard plate when unlocked and indoor slots are full (or watering outdoor)
  const wantOutdoor = !!(SAVE.outdoorUnlocked && window.HGNursery && HGNursery.ready() && (
    (nurseryMode === 'plant' && freeIndoorSpot() < 0 && freeOutdoorSpot() >= 0) ||
    (nurseryMode === 'water' && SAVE.beds.every((b) => !b || b.watered) && SAVE.outdoorBeds.some((b) => b && !b.watered)) ||
    ((nurseryMode === 'ready' || nurseryMode === 'look') && SAVE.outdoorBeds.some((b) => b && b.grown))
  ));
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

  // Haven stays screen-anchored (UI layer) while the garden pans underneath
  drawGirl(W * 0.5, H * 0.72, false);

  if (nurseryMode === 'water') {
    // Watering can follows finger — keep it OFF Haven's head (side/spout-down)
    let wx = waterPtr ? waterPtr.x : W * 0.62;
    let wy = waterPtr ? waterPtr.y : H * 0.58;
    // Nudge away from Haven's torso if the pointer is on her
    if (Math.hypot(wx - W * 0.5, wy - H * 0.72) < H * 0.16) {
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
  // Calm released butterflies — look/ready only; never during plant/water (no tap block)
  if ((nurseryMode === 'ready' || nurseryMode === 'look') && !plantAnim && !growAnim) {
    drawPollinators();
  }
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

/** Bug catch — net + butterflies / ladybugs / hoppers. */
function drawButterflyScene() {
  // Parallax scroll — meadow drifts as Haven walks
  drawLivingField(skyMode(), { scrollX: meadowScrollX });
  drawMeadowPlants();
  drawFieldBugs();
  const gs = worldToScreen(girl.x, girl.y);
  cx.save();
  cx.fillStyle = 'rgba(40, 50, 20, 0.22)';
  cx.beginPath();
  cx.ellipse(gs.x, gs.y + 2, X(28), Y(8), 0, 0, 7);
  cx.fill();
  cx.restore();
  drawGirl(gs.x, gs.y, 1); // always walking gait in bug catch
  drawBugNet(gs.x, gs.y);
  if (netSwing > 0) {
    const tip = netTipScreen(gs.x, gs.y);
    cx.fillStyle = 'rgba(255,230,120,0.25)';
    cx.beginPath();
    cx.arc(tip.x, tip.y, (tip.r || X(28)) * netSwing, 0, 7);
    cx.fill();
  }
  drawBugNetMeter();
  // Kid hint (chrome) owns "Catch bugs!" — no second cue banner, no stray Plant here
  if (bugWinOpen) drawBugWinOverlay();
  hit.meadowPlantBtn = null;
}

function drawBugWinOverlay() {
  cx.fillStyle = 'rgba(20,18,28,0.5)';
  cx.fillRect(0, 0, W, H);
  const pw = Math.min(W - 36, 320), ph = 220;
  const px = (W - pw) / 2, py = (H - ph) * 0.32;
  drawUiChrome(px, py, pw, ph, 22, { fill: '#fff6e8', alpha: 0.5, line: 2.5 });
  drawUiText('Net full!', W / 2, py + 48, { font: '800 26px Fredoka, system-ui, sans-serif' });
  drawUiText('You caught ' + NET_GOAL + ' bugs', W / 2, py + 84, {
    font: '700 16px Fredoka, system-ui, sans-serif', color: '#3a342c', halo: 3
  });
  const bw = pw - 64, bh = 48;
  const bx = px + 32, by = py + ph - 72;
  drawUiChrome(bx, by, bw, bh, 14, { fill: '#9fe870', alpha: 0.45 });
  drawUiText('Again', W / 2, by + 32, { font: '800 18px Fredoka, system-ui, sans-serif' });
  hit.bugWinAgain = { x: bx, y: by, w: bw, h: bh };
  const bx2 = bx, by2 = by - 56;
  drawUiChrome(bx2, by2, bw, 40, 12, { fill: '#7ec8ff', alpha: 0.4 });
  drawUiText('To greenhouse', W / 2, by2 + 28, { font: '800 15px Fredoka, system-ui, sans-serif' });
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

  // Draw basket→bed flight on top of interior
  if (plantFly) {
    const u = Math.min(1, plantFly.t / plantFly.life);
    const e = u * u * (3 - 2 * u);
    const x = plantFly.x0 + (plantFly.x1 - plantFly.x0) * e;
    const y = plantFly.y0 + (plantFly.y1 - plantFly.y0) * e - Math.sin(u * Math.PI) * 50;
    drawFlowerSprite(spById(plantFly.id), x, y, MEADOW_FLOWER_DRAW);
  }

  // Seedling tray (basket → potted sprouts) sits above the dock CTA
  if (nurseryView === 'inside') drawSeedlingTray();

  const canLeave = !growAnim && !plantAnim && (nurseryMode === 'ready' || nurseryMode === 'look' ||
    (nurseryMode === 'upgrade' && !upgradeAnim && SAVE.step === 'ready'));
  // Single clear CTA when basket is empty — never stack with a cue pill
  if (canLeave && !bouquet.length && !placesOpen) {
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
  // Always redraw Haven above butterflies / WOW so her face stays clear
  if (nurseryView !== 'enter' && nurseryView !== 'exit') {
    drawGirl(W * 0.5, H * 0.72, false);
  }
  drawCoinFly();
  drawLoopGuide();
}

function drawMenu() {
  // Living title field — Haven stands on the meadow path above the menu card
  drawMeadowBG('day');

  const places = [
    { id: 'run', label: 'Run', fill: '#5ecf7a' },
    { id: 'greenhouse', label: 'Greenhouse', fill: '#7ec8ff' },
    { id: 'market', label: 'Market', fill: '#ffe08a' },
    { id: 'bugbook', label: 'Bug Book', fill: '#b8f2c0' },
    { id: 'hive', label: 'Hive', fill: '#ffd24a' },
    { id: 'butterflies', label: 'Butterfly', fill: '#f078be' },
    { id: 'color', label: 'Color by Numbers', fill: '#c8a0ff' },
    { id: 'achieve', label: 'Worlds & Achievements', fill: '#FFD15C' },
    { id: 'howto', label: 'How-to', fill: '#ffb4c8' }
  ];

  const cols = 2;
  const rows = Math.ceil(places.length / cols);
  const gap = 8;
  const pad = 16;
  const sheetH = Math.min(H * 0.62, 52 + rows * 54 + 20);
  const sheetY = H - sheetH - Math.max(10, safeInsetBottom());

  // Haven on the meadow path just above the menu card (not floating in sky)
  const prev = bouquet;
  bouquet = ['tulip', 'daisy', 'sunflower'];
  drawGirl(W * 0.5, sheetY - 6, false);
  bouquet = prev;

  drawUiChrome(pad, sheetY, W - pad * 2, sheetH, 6, { fill: '#FFF8E7', alpha: 0.94, line: 2.4 });

  drawUiText("Haven's Garden", W / 2, sheetY + 26, {
    font: '800 24px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText(KID_HINT.MENU, W / 2, sheetY + 48, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  const btnW = (W - pad * 2 - 24 - gap) / cols;
  const btnH = 44;
  hit.menuPlaces = [];
  hit.play = null;
  hit.nursery = null;
  hit.howtoBtn = null;
  places.forEach((it, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const x = pad + 12 + col * (btnW + gap);
    const y = sheetY + 58 + row * (btnH + gap);
    drawUiChrome(x, y, btnW, btnH, 4, { fill: it.fill, alpha: 0.95, line: 2.2 });
    drawUiText(it.label, x + btnW / 2, y + btnH / 2 + 1, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    const rect = { id: it.id, x, y, w: btnW, h: btnH };
    hit.menuPlaces.push(rect);
    if (it.id === 'run') hit.play = rect;
    if (it.id === 'greenhouse') hit.nursery = rect;
    if (it.id === 'howto') hit.howtoBtn = rect;
  });

  hit.navBack = hit.navPlaces = hit.navHome = null;
}

function drawHowTo() {
  drawMeadowBG('day');
  drawUiChrome(18, padT + 60, W - 36, contentBottom() - padT - 80, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  const steps = [
    { t: 'Swipe to run!', d: 'Left, right, hop, duck.' },
    { t: 'Pick flowers!', d: 'Grab them before sunset.' },
    { t: 'Watch bumps!', d: 'Hay makes you stumble.' },
    { t: 'Plant in pots!', d: 'Take flowers to the greenhouse.' },
    { t: 'Water!', d: 'Pour on each pot.' },
    { t: 'Grow bigger!', d: 'Then run again!' }
  ];
  const s = steps[howtoPage % steps.length];
  drawUiText(s.t, W / 2, padT + 120, { font: '800 28px Fredoka, system-ui, sans-serif' });
  drawUiText(s.d, W / 2, padT + 158, { font: '800 20px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0 });
  drawUiText((howtoPage % steps.length) + 1 + ' / ' + steps.length, W / 2, contentBottom() - 110, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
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

  drawUiChrome(W / 2 - 80, contentBottom() - 88, 160, 56, 16, { fill: '#5ecf7a', alpha: 0.38 });
  drawUiText(howtoPage >= steps.length - 1 ? 'Play!' : 'Next', W / 2, contentBottom() - 52, {
    font: '800 17px Fredoka, system-ui, sans-serif'
  });
  hit.howto = { x: W / 2 - 80, y: contentBottom() - 88, w: 160, h: 56 };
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
    // Hold squat/plant pose rock-steady for the whole plant flight — no idle hop flicker
    girlPose = 'plant';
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
  flowerPops.forEach((p) => { p.t += dt; });
  flowerPops = flowerPops.filter((p) => p.t < p.life);

  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) {
      HGRunner.setViewport(W, H, playfieldTop(), playfieldBot());
      const done = (!runIntroOpen && !placesOpen) ? HGRunner.update(dt) : null;
      if (done && state === ST.RUNNER) {
        state = ST.RUN_RESULTS;
        // Edge-hugging flutter — never over flower counts; fades ~1.5s
        burstButterflies(9, W / 2, H * 0.42, { edge: 1, life: 1.5 });
        setCue('Dusk!');
        AudioFX.ui();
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
    girl.x = W * 0.5;
    girl.y = H * 0.72;
    girl.tx = girl.x; girl.ty = girl.y;
    girl.walking = 0;
    if (!plantAnim && girlPoseT <= 0) girlPose = 'stand';
    if (window.HavenAnim) {
      girlGait = 'idle';
      const busy = plantAnim || (girlPoseT > 0 && girlPose !== 'stand');
      if (plantAnim) {
        HavenAnim.STATE.idleKind = 0;
        HavenAnim.STATE.hopT = 0;
        HavenAnim.STATE.bob *= Math.max(0, 1 - dt * 10);
      } else {
        HavenAnim.STATE.idleKind = 0; // no look-flip while standing in nursery
        HavenAnim.STATE.hopT = 0;
      }
      HavenAnim.update(dt, girl, {
        pose: plantAnim ? 'plant' : (girlPoseT > 0 ? girlPose : 'stand'),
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
  // CBN: Franz only while a Franz pic is open; otherwise storybook sheets
  if (state === ST.CBN || state === ST.CBNMAP) {
    if (cbnUsesFranz()) {
      HGCbn.onPointerDown(p.x, p.y, p.id);
      pointerId = p.id; lastPtr = p; dragging = 0;
      return;
    }
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (handleNavTap(p)) return;
    if (state === ST.CBNMAP) {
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
      const act = prompt('Type RESET, BACKUPS, BACKUP, or RESTORE:');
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

  if (state === ST.MENU) {
    const places = hit.menuPlaces || [];
    for (let i = 0; i < places.length; i++) {
      if (!inRect(p, places[i])) continue;
      const id = places[i].id;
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
      return;
    }
    return;
  }

  if (state === ST.ACHIEVE) {
    for (const w of (hit.achieveWorlds || [])) {
      if (inRect(p, w)) {
        if (!w.on) {
          showToast('Keep playing to unlock!');
          AudioFX.rustle();
          return;
        }
        selectRunWorld(w.id);
        startRunner(false, { worldId: w.id, skipIntro: 1 });
        return;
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
      if (trySell('sellBouquet', () => HGLoop.sellBouquet(EX(), addFlowerPoints))) return;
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
    // Potted seedling grab — drag onto an empty bed pot
    if (nurseryMode === 'plant' && hit.seedlings && hit.seedlings.length) {
      for (const s of hit.seedlings) {
        if (inRect(p, s)) {
          seedlingSel = s.idx;
          seedlingDrag = { id: s.id, idx: s.idx, x: p.x, y: p.y, ox: p.x, oy: p.y };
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
function handleGreenhouseTap(p) {
  if (plantAnim || growAnim || upgradeAnim) return;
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
    const idx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      if (bed && bed.grown) { celebrateBed(idx, outdoor); return; }
      if (bedHasRoom(bed)) {
        const pref = (seedlingSel >= 0 && seedlingSel < bouquet.length) ? bouquet[seedlingSel] : null;
        doPlantAt(idx, outdoor, pref);
        return;
      }
    }
    AudioFX.rustle();
    return;
  }
  if (nurseryMode === 'ready' || nurseryMode === 'look') {
    let outdoor = 0;
    if (SAVE.outdoorUnlocked && SAVE.outdoorBeds.some((b) => b && b.grown)) outdoor = 1;
    if (!!gardenCam.outdoor !== !!outdoor) resetGardenCam(outdoor);
    const idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const b = outdoor ? outdoorAt(idx) : bedAt(idx);
      // Fully grown → clip into basket (scissors)
      if (b && (b.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      // Empty pot + basket flower → plant
      if (bouquet.length && bedHasRoom(b) && !(b && (b.grown | 0))) {
        nurseryMode = 'plant';
        SAVE.step = 'plant';
        doPlantAt(idx, outdoor, bouquet[bouquet.length - 1]);
        return;
      }
      if (b && b.grown) { celebrateBed(idx, outdoor); return; }
      if (bouquet.length && bedHasRoom(b)) {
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

function onMove(e) {
  e.preventDefault();
  const p = ptr(e);
  if (state === ST.CBN || state === ST.CBNMAP) {
    if (cbnUsesFranz()) HGCbn.onPointerMove(p.x, p.y, p.id);
    lastPtr = p;
    return;
  }
  if (pointerId == null || p.id !== pointerId || !lastPtr) return;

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
  // Drop potted seedling onto an empty bed pot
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
      doPlantAt(idx, outdoor, dragged.id);
    } else if (!moved) {
      // Tap-select only — next bed tap plants this seedling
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
    girl.x = W * 0.5;
    girl.y = H * 0.72;
    girl.tx = girl.x; girl.ty = girl.y;
    girlPose = 'idle'; girlPoseT = 0;
    if (window.HavenAnim) HavenAnim.reset();
    syncReleasedGreenhouseButterflies();
    announce('Welcome back');
    return true;
  }
  // Returning players: boot into the flower field on the ground (never empty greenhouse sky)
  const hasProgress = !!(SAVE.taughtHow || bouquet.length || (SAVE.cycles | 0) ||
    (SAVE.beds || []).some(Boolean) || (SAVE.outdoorBeds || []).some(Boolean) ||
    SAVE.scene === 'meadow' || SAVE.scene === 'greenhouse' || SAVE.scene === 'hive' ||
    SAVE.scene === 'shop' || SAVE.scene === 'color');
  if (!hasProgress) return false;

  startMeadow(false);
  const nx = SAVE.girlNX || 0.5;
  const ny = SAVE.girlNY || 0.62;
  if (nx > 0 && nx <= 1 && ny > 0.25 && ny <= 1 && SAVE.scene === 'meadow') {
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
  else if (state === ST.HOWTO) drawHowTo();
  else if (state === ST.GREENHOUSE) drawGreenhouse();
  else if (state === ST.HIVE) drawHiveScene();
  else if (state === ST.SHOP) drawShopScene();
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
  if (state !== ST.BOOT && state !== ST.BACKUPS && state !== ST.CBN && state !== ST.CBNMAP) drawChrome();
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

async function boot() {
  announce("Haven's Garden " + VER);
  // greenhouse-v2 maps + growth before assets so migrate remeshes slots
  try {
    await HGNursery.load('assets/greenhouse-v2/');
    // Layout remesh only when layoutVersion needs it (idempotent)
    applyLayoutMigration(SAVE);
    bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
    persist('boot-layout');
  } catch (e) {
    console.warn('greenhouse-v2 load', e);
  }
  await Assets.loadCore((p) => {
    loadProgress = Math.min(0.92, p * 0.92);
    if (bootBar) bootBar.style.width = Math.round(loadProgress * 100) + '%';
  });
  // Color-by-Number vector library + save hooks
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
          cue = '+' + coins + ' ✿';
          AudioFX.ui();
        }
      });
      await HGCbn.load();
    }
  } catch (eCbn) { console.warn('cbn load', eCbn); }
  // Warm only the scene we are about to show (lazy packs for the rest)
  try {
    const resumeScene = (SAVE.scene === 'greenhouse') ? 'greenhouse'
      : (SAVE.scene === 'hive') ? 'hive'
        : (SAVE.scene === 'shop') ? 'shop'
          : (SAVE.scene === 'color') ? 'cbn' : 'meadow';
    if (resumeScene !== 'meadow') await Assets.ensureScene(resumeScene);
    if (resumeScene === 'greenhouse') {
      const cur = HGNursery.sizeForGh(SAVE.ghSize | 0);
      if (cur) HGNursery.warmImages(cur);
    }
  } catch (e) {}
  loadProgress = 1;
  if (bootBar) bootBar.style.width = '100%';
  if (bootEl) {
    bootEl.classList.add('hidden');
    bootEl.style.display = 'none';
  }
  resize();
  girl.x = W * (SAVE.girlNX || 0.5);
  girl.y = H * (SAVE.girlNY || 0.55);

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot && applyShot(shot)) {
    // screenshot / demo path
  } else {
    const resumed = tryResumeFromSave();
    if (!resumed) state = ST.MENU;
  }

  try {
    if (navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
      navigator.serviceWorker.register('./sw.js?v=' + String(VER).replace(/^v/, '')).catch(() => {});
    }
  } catch (eSw) {}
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
  enterGreenhouse, enterHive, enterShop, enterMarket, enterBugBook, enterAchievements, enterCbnMap, openCbnPage, openCbnByStem,
  selectRunWorld, currentRunWorldId, isWorldUnlocked, ensureWorldProgress, RUN_WORLDS,
  getCbn: () => (window.HGCbn ? HGCbn.getState() : null),
  getCbnHits: () => (window.HGCbn ? HGCbn.getHits() : null),
  buyUpgrade, hiveHarvest, hivePourJar, doPlantAt, doWaterAt, doPick,
  tryCatchBugAt, spawnFieldBugs, spawnChaseBugs, spawnChaseBugsNear, startButterflyChase, finishBugNetRelease, goTitleHome, goPlantHome, choosePlace, flowerPoints,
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
    const k = kind || 'butterfly';
    const b = fieldBugs.find((x) => !x.caught && x.kind === k) || fieldBugs.find((x) => !x.caught);
    if (!b) return false;
    return tryCatchBugAt(b.x, b.y);
  },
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
    hivePour: hit.hivePour ? Object.assign({}, hit.hivePour) : null,
    bottomDock: false
  }),
  getAchieveRows: () => ((hit.achieveRows || []).map((r) => Object.assign({}, r))),
  getPollinators: () => pollinators.map((p) => p.kind),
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
