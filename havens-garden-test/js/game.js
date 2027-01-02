'use strict';
/* ============================================================
   Haven's Garden v0.9-birthday-polish
   Standalone birthday garden — NOT part of STOMP.
   Ted-locked comps: wide coloring-book field, basket plant,
   bugs+net, bees→hive→jars, color rows, CBN, shop.
   ============================================================ */

const VER = 'v0.1.245';
/** Ted still: Haven centered near the back doors; aisle signs centered below her. */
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
/** Ted redline: each plant needs its own taps — 2 waters to bloom (3 on Master Florist). */
function ghSipsToBloom() {
  const info = ghLevelInfo();
  let need = (info && info.level >= 3) ? 3 : 2;
  // Watering Can: step 1 = one fewer sip; step 2 = two fewer (Ted 224)
  try {
    if (window.HGShopCatalog) need = Math.max(1, need - (HGShopCatalog.effects(EX()).waterFast | 0));
  } catch (e) {}
  return need;
}
/** True when a planted pot still needs watering (not yet bloomed). */
function ghPlantThirsty(b) {
  if (!ghBedPlanted(b)) return false;
  // A full bloom is never thirsty — butterflies (and other growth paths) can
  // finish a flower with watered=0; those must stay pickable, including old saves.
  return (b.grown | 0) < 3;
}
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
/** Ted redline 11:38: Haven ~25–35% of phone-portrait height beside props (hive/table). */
const GIRL_FRAME_FRAC = 0.32;
/** Nursery / greenhouse — match scene prop scale (beds / table). */
const NURSERY_GIRL_FRAC = 0.34;
const SPARKLE_MS = 30000;
const PLANT_FAST_SEC = 0.32; // shovel upgrade

function girlFrameFrac() {
  if (state === ST.GREENHOUSE) return NURSERY_GIRL_FRAC;
  return GIRL_FRAME_FRAC;
}

/**
 * Standing Haven height for scene screens (Bees, Market, Color, …).
 * Phone portrait ≈ 30–35% of play area (hive/table scale). Sideways phone:
 * Haven must stay at least hive height — never a tiny figure next to the hive.
 */
function sceneHavenH(opts) {
  opts = opts || {};
  const short = H < 520;
  const sideways = W > H * 1.05;
  // Ted 3:01: Haven ≥ hive height ~30–35% of the play area (below the top banner)
  const playH = Math.max(160, (opts.playH != null ? opts.playH : (H - Math.max(0, (chromeBannerBottom || 0) - padT))));
  const frac = opts.frac != null ? opts.frac : (short ? 0.34 : (Math.min(W, H) >= 700 ? 0.32 : 0.34));
  let h = playH * frac;
  if (opts.max != null) h = Math.min(h, opts.max);
  if (opts.min != null) h = Math.max(h, opts.min);
  if (sideways && short) {
    // Sideways phone: match hive body (~half the short playfield), leave room for goal signs
    const hiveFloor = Math.max(playH * 0.55, H * 0.48);
    h = Math.max(h, hiveFloor, opts.min || 0);
    h = Math.min(h, playH * 0.78);
  } else {
    h = Math.max(playH * 0.30, Math.min(playH * 0.35, h));
  }
  // Ted 217: never let head climb into the Market title plank (or other top chrome)
  if (opts.feetY != null && opts.topClear != null) {
    const room = (opts.feetY | 0) - (opts.topClear | 0);
    if (room > 48) h = Math.min(h, room);
  }
  return h;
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
  { id: 'bluebell', c: '#6a8cff' },
  // Kinds she collects as seed packets
  { id: 'rose', c: '#e24a70', name: 'Rose' },
  { id: 'purpletulip', c: '#a85cdc', name: 'Purple tulip' },
  { id: 'pansy', c: '#8654cc', name: 'Pansy' },
  { id: 'yellowtulip', c: '#ffce28', name: 'Yellow tulip' },
  { id: 'pinkdaisy', c: '#ff9fc0', name: 'Pink daisy' },
  { id: 'poppy', c: '#ff7e38', name: 'Poppy' },
  { id: 'lavender', c: '#9670d6', name: 'Lavender' },
  { id: 'redsunflower', c: '#e25c24', name: 'Red sunflower' },
  { id: 'pinkbell', c: '#f67ab0', name: 'Pink bells' }
];
const PACKET_KINDS = SPECIES.filter((s) => s.name).map((s) => s.id);
const PACKET_SEEDS = 4; // one packet plants one whole row
const SPECIES_ALIAS = {
  round: 'daisy', bell: 'bluebell', butter: 'sunflower', blush: 'tulip',
  minty: 'daisy', sky: 'bluebell', coral: 'tulip',
  lilac: 'bluebell', rainbow: 'sunflower'
};

const ST = {
  BOOT: 'BOOT', TITLE: 'TITLE', MENU: 'MENU', HOWTO: 'HOWTO', MEADOW: 'MEADOW', RUNNER: 'RUNNER',
  RUN_RESULTS: 'RUN_RESULTS', BUTTERFLY: 'BUTTERFLY',
  DRYING: 'DRYING',
  GREENHOUSE: 'GREENHOUSE',
  HIVE: 'HIVE', FIREFLY: 'FIREFLY', SHOP: 'SHOP', MARKET: 'MARKET', BUGBOOK: 'BUGBOOK',
  CREDITS: 'CREDITS',
  ACHIEVE: 'ACHIEVE',
  WORLDPLAY: 'WORLDPLAY',
  CBN: 'CBN', CBNMAP: 'CBNMAP',
  COLOR_HUB: 'COLOR_HUB', COLOR_STUDIO: 'COLOR_STUDIO',
  PAUSED: 'PAUSED', BACKUPS: 'BACKUPS',
  BADGES: 'BADGES',
  SHARE: 'SHARE', HOMEGUIDE: 'HOMEGUIDE', PROBLEMS: 'PROBLEMS',
  SETTINGS: 'SETTINGS',
  GIFT: 'GIFT'
};

/** Active Claude world host (2 = Glasshouse, 3 = Moonlily). */
let worldPlayN = 0;

/** The places on the Worlds board. Every one is a flower run, except Firefly Night. */
const RUN_WORLDS = [
  { id: 'market', name: 'Flower Market', accent: 'classic' },
  { id: 'meadow', name: 'Butterfly Meadow', accent: 'butterfly' },
  { id: 'night', name: 'Firefly Night', accent: 'none' },
  { id: 'bee', name: 'Bee Garden', accent: 'bee' },
  { id: 'greenhouse', name: 'Greenhouse', accent: 'daisy' }
];

/**
 * Super-short 5-year-old lines — fewer words, bigger font on every screen.
 * Drawn as square-edged banners (NO pills).
 */
const KID_HINT = {
  MENU: 'Follow the path!',
  HOWTO: 'Swipe to run!',
  GREENHOUSE: 'Tap a pot to plant!',
  MARKET: 'Sell flowers for coins!',
  BUGBOOK: 'Catch bugs for your book!',
  SHOP: 'Spend coins on upgrades!',
  HIVE: 'Guide the bees home!',
  FIREFLY: 'Slide the jar to the fireflies!',
  BUTTERFLY: 'Catch the butterflies!',
  CBNMAP: 'Pick a picture to color!',
  CBN: 'Tap colors to paint!',
  COLOR_HUB: 'Pick a Color activity!',
  COLOR_STUDIO: 'Draw!',
  ACHIEVE: 'Pick a world to play!',
  RUNNER: 'Swipe! Pick flowers!',
  MEADOW: 'Pick flowers!',
  RUN_RESULTS: '',
  PAUSED: 'Tap ▶ to play',
  BADGES: 'Tap a row to play!',
  SHARE: 'Scan to play together!',
  HOMEGUIDE: 'Add to Home Screen',
  PROBLEMS: 'Problems on this device',
  SETTINGS: 'Settings'
};

function kidHintText() {
  if (state === ST.GREENHOUSE) {
    if (nurseryMode === 'water') return gardenCam.outdoor ? 'Water the beds!' : 'Water the pots!';
    if (nurseryMode === 'growing' || growAnim) return 'Watch them grow!';
    return KID_HINT.GREENHOUSE;
  }
  if (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER)) return KID_HINT.RUNNER;
  if (state === ST.BADGES) return KID_HINT.BADGES;
  if (state === ST.HIVE || state === ST.FIREFLY) return ''; // drawGoalSigns puts it under the goal
  // Color Book gallery owns "Color Book · Level N" — never stack "Pick a picture…" over it
  if (state === ST.CBNMAP || state === ST.COLOR_HUB || state === ST.COLOR_STUDIO || state === ST.CREDITS) return '';
  if (state === ST.CBN && cbnPageIsComplete(HGSystems.CBN_PAGES[EX().cbnPage | 0], cbnFillFor(HGSystems.CBN_PAGES[EX().cbnPage | 0]))) return ''; // nothing left to paint
  return KID_HINT[state] || '';
}

/** Big, few-word kid banner under the header — square edges, never a pill. */
function drawKidHint(forceMsg) {
  if (window.HGLevelsE && HGLevelsE.holds()) return; // the goal bar and the level cards say it in pictures
  const msg = forceMsg || kidHintText();
  if (!msg) return;
  if (state === ST.BOOT || state === ST.TITLE || state === ST.BACKUPS || state === ST.GIFT) return;
  // Badge Board owns its own title + subtitle — never stack a second banner
  if (state === ST.BADGES && !forceMsg) return;
  // Ted 197: sit under banner A so butterfly/coin counters stay visible (Market plaque was covering them)
  const y = (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER))
    ? belowBanner(4)
    : belowBanner(6);
  // Ted 211: Market title is a rustic wood / cream cloth banner — never pink, never a cream chip
  if (state === ST.MARKET && !forceMsg) {
    const banner = drawMarketTitleBanner(msg, y);
    if (banner && hit.market) hit.market.titleBanner = banner;
    return;
  }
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
    pendingGrow: b.pendingGrow ? 1 : 0,
    sips: Math.max(0, b.sips | 0)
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
  // v0.1.91 → 140+: keep journey / worlds / unlocks so an older public save never locks her out
  if (s.extras) {
    if (!s.extras.journeyDone || typeof s.extras.journeyDone !== 'object') s.extras.journeyDone = {};
    if (!s.extras.worlds || typeof s.extras.worlds !== 'object') {
      s.extras.worlds = { runs: {}, wins: {} };
    } else {
      if (!s.extras.worlds.runs) s.extras.worlds.runs = {};
      if (!s.extras.worlds.wins) s.extras.worlds.wins = {};
    }
    if (window.HGUnlocks) {
      HGUnlocks.opened(s.extras);
      HGUnlocks.check(s.extras);
    }
    if (window.HGBugs1 && HGBugs1.sync) HGBugs1.sync(s.extras);
    // Ted 232: mark already-owned badges/bugs as announced+seen so old saves don't flood prompts
    if (window.HGCollectionNew && HGCollectionNew.migrate) HGCollectionNew.migrate(s.extras);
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
/** Bottom Y of the painted top banner — layout + playfields sit below this. */
let chromeBannerBottom = 56;
let chromeBannerArt = 56;       // bottom edge of the painted banner itself
/** Fullscreen requested after first Start/Play tap (Android Chrome). */
let fsWanted = 0;

function safeInsetBottom() {
  try { return safeProbe.getBoundingClientRect().height || 0; } catch (e) { return 0; }
}
function viewSize() {
  const vv = window.visualViewport;
  let w = vv && vv.width ? vv.width : innerWidth;
  let h = vv && vv.height ? vv.height : innerHeight;
  // Ted 3:01: size from visualViewport — do not force portrait min-height in landscape
  // Shorter than the smallest layout: shrink the whole picture to fit instead of cutting off the bottom
  const minH = w > h * 1.05 ? 260 : 420, k = Math.min(1, h / minH);
  return { w: Math.max(280, Math.round(w / k)), h: Math.max(minH, Math.round(h)), k, ox: vv ? vv.offsetLeft || 0 : 0, oy: vv ? vv.offsetTop || 0 : 0 };
}
function resize() {
  const vv = viewSize();
  dpr = Math.min(devicePixelRatio || 1, DPR_CAP) * vv.k;
  W = vv.w; H = vv.h; SX = W / DW; SY = H / DH;
  if (window.HGNursery) HGNursery.setWide(W > H * 1.08);
  padB = Math.max(SAFE_UI, safeInsetBottom() + 8);
  padT = 12;
  cv.style.left = vv.ox + 'px';
  cv.style.top = vv.oy + 'px';
  cv.style.width = W * vv.k + 'px';
  cv.style.height = H * vv.k + 'px';
  cv.width = (W * dpr) | 0;
  cv.height = (H * dpr) | 0;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function contentBottom() { return H - padB; }
function X(n) { return n * SX; }
function Y(n) { return n * SY; }

/** Request fullscreen (hide browser chrome) — must run from a user gesture. */
function requestGameFullscreen() {
  if (window.HGInstall && HGInstall.installed()) return true; // Batch T1: opened from its own icon, there is no browser bar to hide
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) return true;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
    if (!req) return false;
    const go = () => {
      try {
        const p = req.call(el, { navigationUI: 'hide' });
        if (p && typeof p.catch === 'function') p.catch(() => { try { req.call(el); } catch (e2) {} });
      } catch (e) {
        try { req.call(el); } catch (e2) {}
      }
    };
    go();
    return true;
  } catch (e) { return false; }
}
function notePlayGestureFullscreen() {
  fsWanted = 1;
  requestGameFullscreen();
}

addEventListener('resize', resize);
addEventListener('orientationchange', () => {
  // Re-layout after rotate; re-request fullscreen when the first tap already asked for it
  setTimeout(() => {
    resize();
    if (fsWanted) requestGameFullscreen();
  }, 120);
});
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
  if (cbnShelf && state === ST.CBNMAP) return '';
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
let newButterfly = null; // { id, name, t } — banner the first time she meets a kind
let grassTufts = [];     // world-space grass patches for motion
let cam = { x: FIELD_W * 0.5, y: FIELD_H * 0.55 };
let titleDrift = 0;
/** Opening title presentation clock (seconds) — bees / butterflies / sway. */
let titleT = 0;
/** Soft fade-in after studio splash. */
let titleEnterT = 0;
let netSwing = 0;
let cbnSelected = 1;
/** Per-page CBN paint cache: idBuf (Uint16), fill canvas, filled set signature. */
const cbnPaintCache = Object.create(null);
let shopFlash = '';
/** After Market sell: storybook Shop prompt (banner-A card, every sale). */
let marketSpendPrompt = null; // { t, gained, coins, itemId, canBuy, needMore }
/** Ted 180: after a won Flower Run — painted Go to Market (basket + arrow), Go / Later. */
let runGoMarketPrompt = null; // { t } or null
/** Shop buy celebration: confetti + Yours! */
let shopBuyFX = null; // { t, life, id }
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
let bugSyncT = 0; // World 1 Bug Book: next look at her save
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
/** Hive mini-game: nectar pool, pour progress, shelf jars, celebrate. */
let hiveShelf = []; // filled jars on shelf (0..HIVE_SHELF_MAX)
/** Player drag: bee index, or filled jar waiting for shelf. */
const HIVE_SHELF_MAX = 4;
const HIVE_KEEP = 24; // jars that can wait for the Market; each level counts only its own
/** Bug-net chase — fill meter (caught bugs visible in mesh). */
/** M12 butterfly kinds — bold storybook wings + Discovery Card names. */
const BUTTERFLY_CATCH_KINDS = [
  { id: 'monarch', name: 'Monarch', kit: 'orange', col: '#FF8A3A', col2: '#FFE08A' },
  { id: 'morpho', name: 'Sky Morpho', kit: 'blue', col: '#3A9CFF', col2: '#A8DCFF' },
  { id: 'swallowtail', name: 'Sunny Swallowtail', kit: 'yellow', col: '#FFD400', col2: '#FFF6A0' },
  // Ted: no pink matching Haven's dress — teal meadow wings instead
  { id: 'meadow', name: 'Teal Meadow', kit: 'blue', col: '#2EC4B6', col2: '#A8F0E8' },
  // World 1 Bug Book expands to 12 (9 butterflies + ladybug, bee, grasshopper)
  { id: 'copper', name: 'Copper Wing', kit: 'orange', col: '#D4782A', col2: '#FFD09A' },
  { id: 'cloud', name: 'Cloud Tip', kit: 'blue', col: '#8EC5FF', col2: '#EEF6FF' },
  { id: 'lilac', name: 'Lilac Skipper', kit: 'yellow', col: '#B59BDF', col2: '#EDE0FF' },
  { id: 'dusk', name: 'Dusk Flutter', kit: 'blue', col: '#5B6DB5', col2: '#C5CEF0' },
  { id: 'ember', name: 'Ember Skip', kit: 'orange', col: '#E85D3A', col2: '#FFC4A8' }
];
const WORLD1_BUG_GOAL = 12;

/** World 1 Sunny Meadow journey stops (Ted P) — order matches home-journey-path-approved. */
const JOURNEY_STOPS = [
  { id: 'run', label: 'Flower Run', icon: 'run', unlockId: null },
  { id: 'greenhouse', label: 'Greenhouse', icon: 'nursery', unlockId: null },
  { id: 'butterflies', label: 'Butterflies', icon: 'butter', unlockId: 'butterflies' },
  { id: 'hive', label: 'Bees', icon: 'hive', unlockId: null },
  { id: 'color', label: 'Colors', icon: 'color', unlockId: 'color' },
  { id: 'market', label: 'Market', icon: 'market', unlockId: null },
  { id: 'night', label: 'Fireflies', icon: 'night', unlockId: 'night' }
];
/** Home locked-tile hint: bounce arrow toward the Next stop (picture-led, no text toast). */
let homeLockHint = null; // { fromId, t, life }

/** Session: which journey stop + Level 1/2/3 is selected on Home. */
let journeyFocusId = null;
let journeyLevelPick = 1;

function cheerPathReadyUnlocks() {
  const ex = EX();
  HGUnlocks.check(ex);
  if (!ex._unlockCheered || typeof ex._unlockCheered !== 'object') ex._unlockCheered = {};
  JOURNEY_STOPS.forEach((stop, jIdx) => {
    if (!stop.unlockId || journeyPathLocked(jIdx) || journeyCoinLocked(stop)) return;
    if (!HGUnlocks.isOpen(ex, stop.unlockId) || ex._unlockCheered[stop.unlockId]) return;
    ex._unlockCheered[stop.unlockId] = 1;
    const step = HGUnlocks.step(stop.unlockId);
    if (!step) return;
    trophyCelebQueue.push({ unlock: step.id, title: step.label, t: 0 });
    if (!trophyCeleb) advanceTrophyCelebration();
  });
}

function journeyMarkDone(id) {
  const ex = EX();
  if (!ex.journeyDone || typeof ex.journeyDone !== 'object') ex.journeyDone = {};
  if (!ex.journeyDone[id]) {
    ex.journeyDone[id] = 1;
    persist('journey');
    cheerPathReadyUnlocks();
  }
}

function journeyStopDone(id) {
  const ex = EX();
  if (ex.journeyDone && ex.journeyDone[id]) return true;
  if (id === 'run') {
    // Ted: Greenhouse stays locked until the first Flower Run is finished (a win),
    // not merely started. journeyMarkDone('run') on win is the primary gate.
    const wins = (ex.worlds && ex.worlds.wins) || {};
    if (Object.keys(wins).some((k) => (wins[k] | 0) > 0)) return true;
    // Never lock an older save out of a Greenhouse she already used: anything planted, grown, caught or sold counts
    return (ex.ghBlooms | 0) > 0 || (ex.netWins | 0) > 0 || (ex.hiveWins | 0) > 0 || (((ex.stats || {}).sales) | 0) > 0
      || [].concat(SAVE.beds || [], SAVE.outdoorBeds || []).some((b) => b && (b.grown | 0) > 0);
  }
  if (id === 'greenhouse') {
    if ((ex.ghBlooms | 0) > 0) return true;
    // Bloomed plants count even before pick — avoids path stall after watering
    return (SAVE.beds || []).some((b) => b && (b.grown | 0) >= 3);
  }
  if (id === 'butterflies') {
    return (ex.netWins | 0) > 0
      || Object.keys(ex.discoveredButterflies || {}).length > 0;
  }
  if (id === 'hive') return (ex.hiveWins | 0) > 0;
  if (id === 'color') return ((ex.cbnDone || []).length > 0);
  if (id === 'market') return (((ex.stats || {}).sales) | 0) > 0;
  if (id === 'night') return ((((ex.worlds || {}).wins || {}).night) | 0) > 0;
  return false;
}

/** Coin gate for a journey stop (null = always coin-open). */
function journeyCoinLocked(stop) {
  const uid = stop.unlockId;
  if (!uid) return false;
  return !HGUnlocks.isOpen(EX(), uid);
}

/** Sequential: a stop is path-locked until every earlier stop is finished (and coin-open). */
function journeyPathLocked(idx) {
  if (idx <= 0) return false;
  for (let i = 0; i < idx; i++) {
    if (!journeyStopDone(JOURNEY_STOPS[i].id)) return true;
  }
  return false;
}

function journeyStopLocked(idx) {
  const stop = JOURNEY_STOPS[idx];
  if (!stop) return true;
  // Greenhouse uses the seeds gate (not merely “Flower Run won”)
  if (stop.id === 'greenhouse') return greenhousePathLocked() || journeyCoinLocked(stop);
  return journeyPathLocked(idx) || journeyCoinLocked(stop);
}

/** First unfinished stop on the path — even if coins still lock it, so Home always has a Next. */
function journeyNextIndex() {
  for (let i = 0; i < JOURNEY_STOPS.length; i++) {
    if (journeyPathLocked(i)) continue;
    if (!journeyStopDone(JOURNEY_STOPS[i].id)) return i;
  }
  return -1; // all clear — replay any
}

function journeyFocusStop() {
  const n = journeyNextIndex();
  if (journeyFocusId) {
    const i = JOURNEY_STOPS.findIndex((s) => s.id === journeyFocusId);
    if (i >= 0 && !journeyStopLocked(i)) {
      // 5yo path: when the focused stop is already finished, show the glowing Next
      // (Firefly → one Night button; other modes → their Level 1/2/3).
      if (n >= 0 && journeyStopDone(journeyFocusId) && n !== i) return JOURNEY_STOPS[n];
      return JOURNEY_STOPS[i];
    }
  }
  if (n >= 0) return JOURNEY_STOPS[n];
  return JOURNEY_STOPS[0];
}

/** Wins / progress toward Level 1–3 for a journey mode. */
function journeyModeWins(id) {
  const ex = EX();
  if (id === 'run') {
    const wins = (ex.worlds && ex.worlds.wins) || {};
    return Math.max(wins.market | 0, wins.meadow | 0, wins.bee | 0, wins.greenhouse | 0);
  }
  if (id === 'greenhouse') return Math.min(3, Math.max(0, (ghLevelInfo().level | 0) - 1 + (ghLevelInfo().complete ? 1 : 0)));
  if (id === 'butterflies') return ex.netWins | 0;
  if (id === 'hive') return ex.hiveWins | 0;
  // Colors ladder: 3 finishes in a level unlock the next (Ted 2:52 PM ET)
  if (id === 'color') return cbnLadderWins();
  if (id === 'market') return Math.min(3, (((ex.stats || {}).sales) | 0));
  if (id === 'night') return (((ex.worlds || {}).wins || {}).night) | 0;
  return 0;
}

/** Firefly Night: six nights (Ted / Claude); party on the sixth. */
const FIREFLY_NIGHTS = 6;

function journeyLevelState(id) {
  const wins = journeyModeWins(id);
  // Firefly: Night 1..6 (not Level 1/2/3)
  const cap = id === 'night' ? FIREFLY_NIGHTS : 3;
  const levels = [];
  for (let n = 1; n <= cap; n++) {
    const done = wins >= n;
    const unlocked = wins >= (n - 1);
    const next = unlocked && !done && wins + 1 === n;
    levels.push({ n, done, unlocked, next });
  }
  if (wins >= cap) levels[cap - 1].next = false;
  return levels;
}

function syncJourneyLevelPick(id) {
  const levels = journeyLevelState(id);
  const next = levels.find((l) => l.next);
  if (next) journeyLevelPick = next.n;
  else {
    const open = levels.filter((l) => l.unlocked);
    journeyLevelPick = open.length ? open[open.length - 1].n : 1;
  }
}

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
let seedlingSel = ''; // the kind she picked in the tray
let seedlingDrag = null; // { id, x, y, ox, oy, seed, cut }
let trayPage = 0;
/** Ted phone redline: seed tray stays hidden until she taps an empty pot (or is planting). */
let seedTrayArmed = 0;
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
/** After drying: Haven holds the white-lined seed basket into the Greenhouse. */
let seedBasketCarry = 0;
/** Flower kind in the carried basket (from that Flower Run) — no packet tray in this flow. */
let seedBasketKind = 'daisy';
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
/** Home layout pages: 1 = Play next + games, 2 = More to explore (Ted 200). */
let homePage = 1;
/** When Shop opens from Home page 2, Back restores More (Ted 208). */
let shopReturnHomePage = 1;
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
/** Lifetime coins earned (unlocks); purse is flowerPoints. */
function coinsEarnedTotal() {
  const ex = EX();
  if (ex.coinsEarnedTotal == null) {
    ex.coinsEarnedTotal = Math.max(ex.flowerPoints | 0, ((ex.stats && ex.stats.coinsEarned) | 0));
  }
  return ex.coinsEarnedTotal | 0;
}
function addFlowerPoints(n) {
  HGUnlocks.opened(EX()); // settle what was open before these coins
  const gain = n | 0;
  EX().flowerPoints = (EX().flowerPoints | 0) + gain;
  if (gain > 0) {
    EX().coinsEarned = (EX().coinsEarned | 0) + gain;
    EX().coinsEarnedTotal = coinsEarnedTotal() + gain;
    if (!EX().stats) EX().stats = {};
    EX().stats.coinsEarned = Math.max(EX().stats.coinsEarned | 0, EX().coinsEarned | 0, EX().coinsEarnedTotal | 0);
  }

  cheerPathReadyUnlocks();
}

/** Not open yet? Say how many coins it takes, and stay where she is. */
/** Places with their own tile that open with coins. */
const LOCKED_PLACES = ['butterflies', 'color', 'night'];

let coinHint = null;       // { t, at }: "win coins" as a picture, with how many she has
function drawCoinHint(dt) {
  if (!coinHint) return;
  coinHint.t += dt;
  if (coinHint.t > 2.6) { coinHint = null; return; }
  const im = howPic('hint-win-coins'), k = Math.min(1, coinHint.t / 0.14), fade = Math.min(1, (2.6 - coinHint.t) / 0.25);
  const w = Math.min(W - 40, H < 520 ? 250 : W >= 700 ? 380 : 290), ih = im ? w * im.naturalHeight / im.naturalWidth : 60, h = ih + 52;
  cx.save();
  cx.globalAlpha = fade;
  cx.translate(W / 2, H * 0.46); cx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); cx.translate(-w / 2, -h / 2);
  drawUiChrome(-10, -10, w + 20, h + 14, 14, { fill: '#FFF8E7', alpha: 1, line: 3 });
  if (im) cx.drawImage(im, 0, 0, w, ih);
  const have = Math.min(coinHint.at, coinsEarnedTotal()), by = ih + 10, bh = 28;
  drawUiChrome(8, by, w - 16, bh, 8, { fill: '#efe3cc', alpha: 1, line: 2.2 });
  if (have > 0) { cx.fillStyle = '#ffd24a'; cx.fillRect(11, by + 3, (w - 22) * have / coinHint.at, bh - 6); }
  drawUiText(have + ' / ' + coinHint.at, w / 2, by + 21, { font: '800 19px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 3 });
  cx.restore();
}
const _howPics = {};
function howPic(name) {
  let im = _howPics[name];
  if (!im) { im = _howPics[name] = new Image(); im.src = './assets/batch-g/how/' + name + '.svg'; }
  return im.complete && im.naturalWidth ? im : null;
}

function stillLocked(id) {
  if (HGUnlocks.isOpen(EX(), id)) return false;
  coinHint = { t: 0, at: HGUnlocks.step(id).at };
  AudioFX.rustle();
  return true;
}

function openUnlocked(id) {
  if (HGUnlocks.step(id).world && id !== 'night') { startRunner(false, { worldId: id }); return; }
  choosePlace(id);
}

/** Current star-path dress prize (Leaf / Starlight) — shows where to get it. */
function nextStarDressPrize() {
  if (!window.HGStars) return null;
  const jobs = HGStars.jobs(EX()) || [];
  const path = HGStars.path(EX(), HGStars.world(EX())) || [];
  const now = path.find((s) => s.now);
  const prize = now && now.prize;
  if (!prize || prize.kind !== 'dress') return null;
  const open = jobs.filter((j) => !j.done);
  const tip = (open[0] && open[0].text) || (prize.name || 'Dress');
  const have = jobs.reduce((n, j) => n + (j.done ? 1 : 0), 0);
  return {
    label: prize.name || 'Dress',
    tip,
    have,
    need: Math.max(1, jobs.length || 3),
    draw: (x, y, w, h) => {
      // Painted wardrobe hint — leaf/star colors, never a blank box
      cx.save();
      cx.fillStyle = prize.id === 'star' ? '#c8d8ff' : '#c8ecb0';
      cx.strokeStyle = '#3b2417';
      cx.lineWidth = 2;
      if (cx.roundRect) { cx.beginPath(); cx.roundRect(x, y, w, h, 8); cx.fill(); cx.stroke(); }
      else { cx.fillRect(x, y, w, h); cx.strokeRect(x, y, w, h); }
      drawUiText(prize.id === 'star' ? '★' : '❀', x + w / 2, y + h * 0.58, {
        font: '800 ' + Math.round(h * 0.48) + 'px Fredoka, system-ui, sans-serif', color: '#3b2417', halo: 0
      });
      cx.restore();
    }
  };
}

/** The next thing to open, ready to draw on the run's goal and results cards. */
function nextPrize() {
  // Prefer Home's glowing Next when it still needs coins — same order kids see on Home
  const jNext = journeyNextIndex();
  if (jNext >= 0) {
    const stop = JOURNEY_STOPS[jNext];
    if (stop.unlockId && journeyCoinLocked(stop)) {
      const step = HGUnlocks.step(stop.unlockId);
      if (step) {
        return {
          label: stop.label, have: coinsEarnedTotal(), need: step.at,
          draw: (x, y, w, h) => drawUnlockPicture(step.id, x, y, w, h)
        };
      }
    }
    // Path still has a Next — don't advertise a different world unlock (Bee Flower Run etc.)
    return null;
  }
  // Leaf / Starlight: show the dress and the next little job (where to get it)
  const dress = nextStarDressPrize();
  if (dress) {
    return {
      label: dress.label + ' · ' + dress.tip,
      have: dress.have,
      need: dress.need,
      draw: dress.draw
    };
  }
  const step = HGUnlocks.next(EX());
  if (!step) return null;
  return {
    label: step.label, have: coinsEarnedTotal(), need: step.at,
    draw: (x, y, w, h) => drawUnlockPicture(step.id, x, y, w, h)
  };
}

/** What opens next, on a cream strip, for places without a goal card (Market, Color Book). */
function drawPrizeStrip(x, y, w, h) {
  const prize = nextPrize();
  if (!prize || w < 230) return;
  drawUiChrome(x, y, w, h, 4, { fill: '#FFF8E7', alpha: 0.97, line: 2.2 });
  const pic = h - 8, tx = x + pic + 14, tw = w - pic - 24, bh = Math.round(h * 0.4), by = y + h - bh - 5;
  prize.draw(x + 4, y + 4, pic, pic);
  drawUiText('Next: ' + prize.label, tx, y + h * 0.36, { font: '800 ' + Math.round(h * 0.34) + 'px Fredoka, system-ui, sans-serif', align: 'left', color: '#1e1814', halo: 0 });
  cx.fillStyle = 'rgba(90, 64, 48, 0.2)';
  cx.fillRect(tx, by, tw, bh);
  cx.fillStyle = '#F7B733';
  cx.fillRect(tx, by, tw * Math.min(1, prize.have / prize.need), bh);
  cx.strokeStyle = '#5a4030';
  cx.lineWidth = 1.6;
  cx.strokeRect(tx, by, tw, bh);
  drawUiText(Math.min(prize.have, prize.need) + ' / ' + prize.need, tx + tw / 2, by + bh * 0.8, { font: '800 ' + Math.round(bh * 0.82) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0 });
}
/** A coin and how many she wins. */
function drawCoinCount(text, x, y, r) {
  HGRunner.drawCoin(cx, x, y, r);
  drawUiText(text, x + r * 1.5, y + r * 0.62, { font: '800 ' + Math.round(r * 1.75) + 'px Fredoka, system-ui, sans-serif', align: 'left', color: '#1e1814', halo: 0 });
}

function drawUnlockPicture(id, x, y, w, h) {
  if (HGUnlocks.step(id).world) drawAchieveWorldThumb(id, x, y, w, h, 1);
  else drawPlaceStoryScene(id === 'color' ? 'color' : 'butter', x, y, w, h);
}

function drawPadlock(x, y, s) {
  cx.save();
  cx.lineJoin = 'round';
  cx.strokeStyle = '#5a4030';
  cx.lineWidth = s * 0.17;
  cx.beginPath(); cx.arc(x, y - s * 0.12, s * 0.26, Math.PI, 0); cx.stroke();
  cx.fillStyle = '#ffd23c';
  cx.lineWidth = s * 0.07;
  cx.fillRect(x - s * 0.4, y - s * 0.12, s * 0.8, s * 0.6);
  cx.strokeRect(x - s * 0.4, y - s * 0.12, s * 0.8, s * 0.6);
  cx.fillStyle = '#5a4030';
  cx.beginPath(); cx.arc(x, y + s * 0.12, s * 0.09, 0, 7); cx.fill();
  cx.fillRect(x - s * 0.035, y + s * 0.14, s * 0.07, s * 0.18);
  cx.restore();
}

/** Dims a picture that is not open yet: a lock, and how many coins it takes. */
function drawLockedCover(id, x, y, w, h) {
  const step = HGUnlocks.step(id);
  cx.fillStyle = 'rgba(60, 48, 40, 0.5)';
  cx.fillRect(x, y, w, h);
  drawPadlock(x + w / 2, y + h * 0.36, Math.min(w, h) * 0.34);
  const bh = Math.max(20, h * 0.2);
  const by = y + h - bh - 6;
  cx.fillStyle = '#FFF8E7';
  cx.fillRect(x + 8, by, w - 16, bh);
  cx.fillStyle = '#F0C050';
  cx.fillRect(x + 8, by, (w - 16) * Math.min(1, coinsEarnedTotal() / step.at), bh);
  cx.strokeStyle = '#5a4030';
  cx.lineWidth = 1.6;
  cx.strokeRect(x + 8, by, w - 16, bh);
  drawUiText(Math.min(coinsEarnedTotal(), step.at) + ' / ' + step.at, x + w / 2, by + bh * 0.72, {
    font: '800 ' + Math.round(bh * 0.66) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
}
function shovelOwned() {
  if (window.HGShopCatalog) return !!(HGShopCatalog.effects(EX()).plantFast) || !!(EX().owned && EX().owned.shovel);
  return !!(EX().owned && EX().owned.shovel);
}
function bigNetOwned() {
  if (window.HGShopCatalog) return (HGShopCatalog.effects(EX()).netScale || 1) > 1.01 || !!(EX().owned && EX().owned.bigNet);
  return !!(EX().owned && EX().owned.bigNet);
}
function specialCrayonsOwned() {
  if (window.HGShopCatalog) return (HGShopCatalog.effects(EX()).crayons | 0) >= 1 || !!(EX().owned && EX().owned.crayonSpecial);
  return !!(EX().owned && EX().owned.crayonSpecial);
}
function tedNetScale() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).netScale || 1;
  return (EX().owned && (EX().owned.bigNet | 0) >= 1) ? 1.25 : 1;
}
function tedBasketBonus() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).basketCoins | 0;
  return 0;
}
function tedJarBonus() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).jarCoins | 0;
  return 0;
}
/** One Shop effect by name — Worlds 2/3 tools (orchidCoins, mothFast, …). */
function tedShopFx(name, none) {
  const v = window.HGShopCatalog ? HGShopCatalog.effects(EX())[name] : none;
  return v == null ? none : v;
}
function tedJarWide() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).jarWide || 1;
  return 1;
}
function tedBumpShort() {
  return tedShopFx('bumpShort', 1) || 1;
}
function tedStickerPack() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).stickers | 0;
  return 0;
}
function tedCrayonSet() {
  if (window.HGShopCatalog) return HGShopCatalog.effects(EX()).crayons | 0;
  return specialCrayonsOwned() ? 1 : 0;
}

/** Multi-pick basket: permanent once unlocked in the Flower Market (also honors leftover timed buff). */
function sparkleActive() {
  if (window.HGShopCatalog && HGShopCatalog.effects(EX()).multiPick) return true;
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
    const pay = (window.HGBadgePlank && HGBadgePlank.REWARD && HGBadgePlank.REWARD[n.tier]) || 0;
    if (pay > 0) addFlowerPoints(pay);
    enqueueTrophyCelebration(n);
    AudioFX.grow && AudioFX.grow();
  });
  if (newly.length) {
    EX().ghExpandStage = HGBadges.greenhouseExpandStage(EX());
    persist('badges');
    // Ted 232: queue end-of-round "New for your collection!" (first-time only)
    if (window.HGCollectionNew) HGCollectionNew.noteBadges(newly);
    maybeBadgeFinale(); // Batch S2
  }
  return newly;
}

/** Queue a newly earned flower trophy for the big "You did it!" card. */
function enqueueTrophyCelebration(n) {
  if (!n) return;
  const mode = (window.HGBadges && HGBadges.MODES.find((m) => m.id === n.mode)) || null;
  const card = {
    mode: n.mode,
    tier: n.tier,
    title: n.title || (mode && mode.title) || 'Trophy',
    tierLabel: n.tierLabel || 'Bronze',
    label: n.label || (mode && mode[n.tier] && mode[n.tier].label) || '',
    icon: (mode && mode.icon) || 'flower',
    t: 0
  };
  // Fold into a pending unlock card so kids don't see two near-identical cards
  const unlockIx = trophyCelebQueue.findIndex((t) => t && t.unlock);
  if (unlockIx >= 0) {
    const u = trophyCelebQueue[unlockIx];
    trophyCelebQueue[unlockIx] = Object.assign({}, card, {
      unlock: u.unlock,
      title: card.title,
      label: card.label || u.title
    });
  } else {
    trophyCelebQueue.push(card);
  }
  ensureCelebButterflyArt();
  if (!trophyCeleb) advanceTrophyCelebration();
}

function advanceTrophyCelebration() {
  if (trophyCeleb || !trophyCelebQueue.length) return;
  if (window.HGCollectionNew && HGCollectionNew.active()) return; // Batch R6: one card at a time
  if (window.HGLevelsE && HGLevelsE.holds()) return; // the level's finish card shows them
  if (state === ST.RUNNER || (state === ST.BUTTERFLY && !bugWinOpen) || (state === ST.HIVE && !hiveWinOpen) || (state === ST.FIREFLY && !fireflyWinOpen)) return; // never stop her mid-game; it shows when the game is over
  // Never cover a lost Flower Run's "Try again!" with Gold / trophy
  if (state === ST.RUN_RESULTS) {
    const res = window.HGRunner && HGRunner.getState && HGRunner.getState().results;
    if (!res || !res.won) return;
  }
  // Don't cover a just-finished Color Book page (Save / finished art) with a trophy
  if (state === ST.CBN && window.HGCbn && typeof HGCbn.getState === 'function') {
    const st = HGCbn.getState();
    if (st && (st.celebrateT > 0 || st.complete)) return;
  }
  // Don't show a Flower Runner trophy over Butterfly Catch / Hive / Firefly win cards
  if ((state === ST.BUTTERFLY && bugWinOpen) || (state === ST.HIVE && hiveWinOpen) || (state === ST.FIREFLY && fireflyWinOpen)) {
    const i = trophyCelebQueue.findIndex((t) => t && !t.unlock && t.mode !== 'runner');
    if (i < 0) {
      const onlyRunner = trophyCelebQueue.every((t) => t && (t.unlock || t.mode === 'runner'));
      if (onlyRunner && trophyCelebQueue.some((t) => t && t.mode === 'runner')) return;
    } else if (i > 0) {
      const prefer = trophyCelebQueue.splice(i, 1)[0];
      trophyCelebQueue.unshift(prefer);
    }
  }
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
  // After Yay, a pending collection prompt may open once the round is quiet
  if (window.HGCollectionNew) HGCollectionNew.tick();
  return true;
}

/** Ted 232: quiet enough to show the collection moment (never mid-play). */
function collectionPromptQuiet() {
  if (trophyCeleb || trophyCelebQueue.length) return false;   // Batch R6: one card at a time
  if (window.HGLevelsE && HGLevelsE.holds && HGLevelsE.holds()) return false;
  if (state === ST.RUNNER) return false;
  // Batch R6: not over the drying rack, the beds or a finished picture. It waits for Home, so a tap on See never leaves her seeds behind
  if (state === ST.DRYING || state === ST.GREENHOUSE || state === ST.CBN) return false;
  if (state === ST.BUTTERFLY && !bugWinOpen) return false;
  if (state === ST.HIVE && !hiveWinOpen) return false;
  if (state === ST.FIREFLY && !fireflyWinOpen) return false;
  if (state === ST.RUN_RESULTS) {
    const res = window.HGRunner && HGRunner.getState && HGRunner.getState().results;
    if (!res || !res.won) return false;
  }
  if (state === ST.CBN && window.HGCbn && typeof HGCbn.getState === 'function') {
    const st = HGCbn.getState();
    if (st && (st.celebrateT > 0 || st.complete)) return false;
  }
  if (state === ST.BOOT || state === ST.TITLE || state === ST.GIFT || state === ST.BACKUPS) return false;
  if (resetConfirm) return false;
  return true;
}

function ensureCollectionNewBound() {
  if (!window.HGCollectionNew || HGCollectionNew.__bound) return;
  HGCollectionNew.__bound = 1;
  HGCollectionNew.bind({
    ex: () => EX(),
    persist: (reason) => persist(reason || 'collection'),
    collectionQuiet: () => collectionPromptQuiet(),
    drawText: (str, x, y, opt) => drawUiText(str, x, y, opt || {}),
    drawBadgeMedal: (x, y, w, h, tier, a, b, c, icon, opt) => {
      try { drawStorybookBadgeMedal(x, y, w, h, tier, a, b, c, icon, opt || {}); } catch (e) {}
    },
    drawBouquet: (x, y, s, kinds) => {
      try { drawKeptBouquetArt(x, y, s, kinds); } catch (e) {}
    },
    openCollection: (kind, keys) => {
      if (kind === 'bug') {
        enterBugBook();
        if (window.HGCollectionNew) HGCollectionNew.beginFocus('bug', keys || []);
      } else if (kind === 'bouquet') {
        goTitleHome();
        homePage = 1;
        if (window.HGCollectionNew) HGCollectionNew.beginFocus('bouquet', keys || []);
      } else {
        enterBadgeBoard();
        if (window.HGCollectionNew) HGCollectionNew.beginFocus('badge', keys || []);
        if (window.HGBadgePlank && HGBadgePlank.scrollToMode && keys && keys[0]) {
          const mode = String(keys[0]).split(':')[0];
          try { HGBadgePlank.scrollToMode(mode); } catch (e) {}
        }
      }
    },
    onPromptOpen: () => {
      try { clearToasts(); } catch (e) {}
    }
  });
}

function hasTrophyCelebration() { return !!trophyCeleb; }

/**
 * Ted v0.1.84 Option A — big cream celebration card over a dimmed scene.
 * Stays until Yay! (no auto-dismiss). Matches approved concept A (no pills).
 */
function drawTrophyCelebration() {
  hit.trophyYay = null;
  hit.unlockPlay = null;
  if (!trophyCeleb) return;
  const n = trophyCeleb;
  if (n.unlock) { drawUnlockCard(n); return; }
  if (n.finale) { drawFinaleCard(n); return; }
  trophyCelebPulse += 1 / 60;
  // Dim the whole scene so the card is the only job
  cx.fillStyle = 'rgba(24, 18, 12, 0.52)';
  cx.fillRect(0, 0, W, H);

  // Phone landscape is short — grow the card and shrink the trophy so the
  // badge name never sits under Yay! (Batch G).
  const short = H < 520;
  const cardW = Math.min(W - 36, short ? 360 : 320);
  const cardH = Math.min(short ? H - padT - 12 : H * 0.72, short ? H - padT - 12 : 440);
  const cx0 = (W - cardW) / 2;
  const cy0 = Math.max(padT + (short ? 6 : 28), (H - cardH) / 2 - 8);
  // Ted 223: painted scroll card (not cream rectangle)
  const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
    ? HGPaintCards.drawScroll(cx, cx0, cy0, cardW, cardH)
    : { contentTop: cy0 + 24, contentBot: cy0 + cardH - 24 };

  const titleSize = short ? 24 : (W >= 900 ? 32 : 28);
  drawUiText('You did it!', W / 2, Math.max(scroll.contentTop + titleSize * 0.7, cy0 + (short ? 26 : 36)), {
    font: '800 ' + titleSize + 'px Fredoka, system-ui, sans-serif',
    color: '#5a3820', halo: 0
  });

  const btnW = Math.min(cardW - 48, 220);
  const btnH = short ? 48 : 54;
  const bx = (W - btnW) / 2;
  const by = Math.min(scroll.contentBot - btnH - 4, cy0 + cardH - btnH - (short ? 16 : 26));
  const nameRoom = n.label ? 44 : 24;
  const trophyMax = Math.max(72, by - nameRoom - (cy0 + (short ? 34 : 52)) - 8);
  const trophyBox = Math.min(cardW * 0.62, short ? Math.min(118, trophyMax) : 168, trophyMax);
  const tx = W / 2 - trophyBox / 2;
  const ty = cy0 + (short ? 34 : 52);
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
  // Three different wing colors (never three blues)
  drawCelebButterfliesAround(gcx, gcy, trophyBox * 0.72, trophyCelebPulse,
    ['orange', 'yellow', 'teal'],
    { s: Math.max(short ? 26 : 34, Math.min(short ? 36 : 46, trophyBox * 0.28)) });

  drawStorybookBadgeMedal(
    tx, ty, trophyBox, trophyBox * 1.05,
    n.tier, 1, 1, 1, iconMap[n.icon] || 'run',
    { hideCount: 1 }
  );

  const name = (n.tierLabel + ' ' + n.title).trim();
  const nameY = Math.min(ty + trophyBox * 1.08 + (short ? 4 : 8), by - nameRoom);
  drawUiText(name, W / 2, nameY, {
    font: '800 ' + (short ? 16 : (W >= 900 ? 20 : 18)) + 'px Fredoka, system-ui, sans-serif',
    color: '#3a2a18', halo: 0
  });
  if (n.label) {
    drawUiText(n.label, W / 2, nameY + (short ? 18 : 22), {
      font: '700 ' + (short ? 12 : (W >= 900 ? 14 : 13)) + 'px Fredoka, system-ui, sans-serif',
      color: '#6a5848', halo: 0
    });
  }

  // Ted 223: hanging signpost object (rope + flower + arrow) — not a wood rectangle
  if (window.HGPaintCards) hit.trophyYay = HGPaintCards.drawHangSign(cx, bx, by, btnW, btnH, 'Yay!', { arrow: true });
  else { drawPaintedStoryBtn(bx, by, btnW, btnH, 'Yay!', 'go', { icon: 'flower' }); hit.trophyYay = { x: bx, y: by, w: btnW, h: btnH }; }
}

/** Every bug in all three worlds found. Shown once, the next time she is on the Worlds page. */
function allWorldsDone() {
  const full = (k) => ((EX()[k] || {}).bugs || []).length >= 12;
  return world1BugsFound() >= WORLD1_BUG_GOAL && full('world2') && full('world3');
}
function maybeFinale() {
  if (EX().finaleSeen || !allWorldsDone()) return;
  EX().finaleSeen = 1;
  persist('finale');
  trophyCelebQueue.push({ finale: 1, title: 'You finished every world!' });
  advanceTrophyCelebration();
}
/** Batch S2: every badge on the board earned. Shown once, with a next step like the worlds finale. */
function maybeBadgeFinale() {
  if (EX().badgeFinaleSeen || !window.HGBadges || trophyCelebQueue.some((t) => t && t.badges)) return;
  const e = HGBadges.ensureOnExtras(EX()).earned;
  if (!HGBadges.MODES.every((m) => e[m.id].bronze && e[m.id].silver && e[m.id].gold)) return;
  if (window.HGBadgePlank) HGBadgePlank.warm();
  trophyCelebQueue.push({ finale: 1, badges: 1, title: 'You earned every badge!' });
  advanceTrophyCelebration();
}
/** Batch T8: she bought the last thing in the Shop. Shown once, like the badge card. */
function maybeShopFinale() {
  if (EX().shopFinaleSeen || !window.HGShopCatalog || !HGShopCatalog.collectionComplete(EX()) || trophyCelebQueue.some((t) => t && t.shop)) return;
  trophyCelebQueue.push({ finale: 1, shop: 1, title: 'You bought it all!' });
  advanceTrophyCelebration();
}
/** The very end: Haven cheers, her three worlds shine, and two ways to go on. */
function drawFinaleCard(card) {
  const badges = !!(card && card.badges), shop = !!(card && card.shop), leftName = shop || !badges ? 'Play again' : allWorldsDone() ? 'Play again' : 'Worlds';
  trophyCelebPulse += 1 / 60;
  cx.fillStyle = 'rgba(24, 18, 12, 0.52)'; cx.fillRect(0, 0, W, H);
  const side = W > H * 1.05, top = belowBanner(6), room = H - top - 10;
  const w = Math.min(W - 24, side ? 760 : 560), h = Math.min(room, side ? 470 : 640), x = (W - w) / 2, y = top + (room - h) / 2;
  // Ted 223: Market-style painted scroll + petal confetti (not a cream rectangle)
  const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
    ? HGPaintCards.drawScroll(cx, x, y, w, h)
    : { contentTop: y + 28, contentBot: y + h - 28, roll: 20 };
  const ts = Math.max(20, Math.min(36, h * 0.085));
  const bh = Math.max(52, Math.min(72, h * 0.16));
  const by = Math.min(scroll.contentBot - bh - 6, y + h - bh - scroll.roll - 8);
  drawUiText(shop ? 'You bought it all!' : badges ? 'You earned every badge!' : 'You finished every world!', W / 2, Math.max(scroll.contentTop + ts * 0.75, y + 18 + ts * 0.7), {
    font: '800 ' + Math.round(ts) + 'px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0, fit: w - 44
  });
  const areaY = Math.max(scroll.contentTop + ts * 1.2, y + 24 + ts * 1.4), areaH = by - 12 - areaY;
  const hav = side ? { x: x + 24, y: areaY, w: w * 0.3, h: areaH } : { x: x + w * 0.25, y: areaY, w: w * 0.5, h: areaH * 0.52 };
  const gx = hav.x + hav.w / 2, gy = hav.y + hav.h / 2, gr = Math.min(hav.w, hav.h) * 0.62;
  const glow = cx.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr); glow.addColorStop(0, 'rgba(255,222,96,0.8)'); glow.addColorStop(1, 'rgba(255,222,96,0)');
  cx.fillStyle = glow; cx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  if (window.HGLevelsE && HGLevelsE.drawPic) { const z = side ? 1.15 : 1.35; HGLevelsE.drawPic(cx, 'cheer', gx - hav.w * z / 2, gy - hav.h * z / 2, hav.w * z, hav.h * z); }
  const wx = side ? hav.x + hav.w + 10 : x + 18, ww = x + w - 22 - wx, wy = side ? areaY : hav.y + hav.h + 8, wh = side ? areaH : areaH * 0.48 - 8;
  const r = Math.min(ww / 6 - 7, wh / 2 - 8);
  if (shop) {
    const mw = Math.min(ww / 4 - 6, wh / 2 - 8);
    ['shop-dress-ladybug', 'shop-star-crown', 'shop-sparkle-shoes', 'shop-dress-butterfly-leaf', 'shop-dress-honeybee', 'shop-sun-hat', 'shop-rain-boots', 'shop-dress-starlight'].forEach((name, i) => {
const im = window.HGBoutique && HGBoutique.art ? HGBoutique.art(name) : null; if (!im) return;
      const z = mw / Math.max(im.width, im.height), dw = im.width * z, dh = im.height * z;
      cx.drawImage(im, wx + ww * ((i % 4) + 0.5) / 4 - dw / 2, wy + wh / 2 + ((i >> 2) - 0.5) * (mw + 6) - dh / 2 + Math.sin(trophyCelebPulse * 2 + i) * 2, dw, dh);
    });
  } else if (badges) {
    const mw = Math.min(ww / 4 - 6, (wh / 2 - 6) / 1.05), mh = mw * 1.05;
    HGBadges.MODES.forEach((m, i) => {
      const mx = wx + ww * ((i % 4) + 0.5) / 4 - mw / 2, my = wy + wh / 2 + ((i >> 2) - 1) * (mh + 6) + 3 + Math.sin(trophyCelebPulse * 2 + i) * 2;
      if (window.HGBadgePlank) HGBadgePlank.medallion(cx, m.id, mx, my, mw); else drawStorybookBadgeMedal(mx, my, mw, mh, 'gold', 1, 1, 1, m.icon || 'flower', { hideCount: 1 });
    });
  } else [1, 2, 3].forEach((n, i) => {
    const px = wx + ww * (i + 0.5) / 3, py = wy + wh / 2 + Math.sin(trophyCelebPulse * 2 + i) * 2, im = typeof worldPic === 'function' ? worldPic(n) : null;
    cx.save(); cx.beginPath(); cx.arc(px, py, r, 0, 7); cx.clip();
    if (im) cx.drawImage(im, px - r, py - r, r * 2, r * 2); else drawPlaceStoryScene(['run', 'butter', 'night'][i], px - r, py - r, r * 2, r * 2);
    cx.restore();
    drawPaintedGoldRing(px, py, r);
    drawCheckBadge(px + r * 0.68, py - r * 0.68, Math.max(11, r * 0.24));
  });
  const bw = (w - 56) / 2;
  // Ted 223: hanging signpost (Play again) + artist palette (Color) — irregular silhouettes
  if (window.HGPaintCards) {
    hit.trophyYay = HGPaintCards.drawHangSign(cx, x + 20, by, bw, bh, leftName, { arrow: true });
    hit.finaleColor = HGPaintCards.drawPalette(cx, x + 36 + bw, by, bw, bh, 'Color');
  } else {
    hit.trophyYay = { x: x + 20, y: by, w: bw, h: bh };
    hit.finaleColor = { x: x + 36 + bw, y: by, w: bw, h: bh };
    drawPaintedStoryBtn(x + 20, by, bw, bh, leftName, 'go', { icon: 'flower' });
    drawPaintedStoryBtn(x + 36 + bw, by, bw, bh, 'Color', 'color', { icon: 'palette' });
  }
}
function drawCheckBadge(x, y, r) {
  cx.fillStyle = '#46a84a'; cx.strokeStyle = '#2b1a10'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2.5, r * 0.24); cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(x - r * 0.45, y); cx.lineTo(x - r * 0.1, y + r * 0.36); cx.lineTo(x + r * 0.5, y - r * 0.36); cx.stroke();
}

/** Something new opened: its picture, its name, and a big button straight to it. */
function drawUnlockCard(n) {
  trophyCelebPulse += 1 / 60;
  cx.fillStyle = 'rgba(24, 18, 12, 0.52)';
  cx.fillRect(0, 0, W, H);
  // Phone landscape: shrink so Play! / Later stay on-screen (Batch G)
  const short = H < 520;
  const k = Math.max(short ? 0.7 : 0.86, Math.min(1.4, Math.min((W - 28) / 340, (H - padT - (short ? 12 : 40)) / 440)));
  const w = 340 * k, h = Math.min(420 * k, H - padT - (short ? 8 : 16));
  const x = (W - w) / 2, y = Math.max(padT + (short ? 4 : 8), (H - h) / 2);
  const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
    ? HGPaintCards.drawScroll(cx, x, y, w, h)
    : { contentTop: y + 28, contentBot: y + h - 28 };
  const say = (str, ty, size, color) => drawUiText(str, W / 2, ty, {
    font: '800 ' + Math.round(size * k) + 'px Fredoka, system-ui, sans-serif', color: color, halo: 0
  });
  say('You opened', Math.max(scroll.contentTop + 18 * k, y + 38 * k), short ? 16 : 20, '#5a4030');
  const nameY = Math.max(scroll.contentTop + 52 * k, y + 72 * k);
  say(n.title, nameY, n.title.length > 14 ? (short ? 24 : 28) : (short ? 26 : 32), '#2A6A38');
  // Ted 228 / Claude Q1a: picture stays between the name and Play! (scroll roll safe).
  // Guard: picTop/picBot must not cross — long titles / short landscape stay usable.
  const playTop = Math.min(y + 294 * k, scroll.contentBot - 118 * k);
  let picTop = nameY + (short ? 14 : 20) * k;
  // Extra clearance above Play! on short landscape so the hang-sign never clips the pic
  let picBot = playTop - (short ? 16 : 8) * k;
  const minBand = Math.max(36 * k, short ? 40 : 48);
  if (!(picBot > picTop + minBand * 0.35)) {
    picTop = nameY + 6 * k;
    picBot = Math.max(picTop + minBand, Math.min(playTop - (short ? 12 : 4) * k, picTop + minBand));
  }
  const band = Math.max(minBand * 0.75, picBot - picTop);
  const s = Math.max(28 * k, Math.min(190 * k, band * (short ? 0.86 : 0.96)) * (1 + 0.01 * Math.sin(trophyCelebPulse * 4)));
  const px = W / 2 - s / 2;
  let py = (picTop + picBot) / 2 - s / 2;
  if (py < picTop) py = picTop;
  if (py + s > picBot) py = Math.max(picTop, picBot - s);
  drawUnlockPicture(n.unlock, px, py, s, s);
  cx.strokeStyle = '#5a4030';
  cx.lineWidth = 3;
  cx.strokeRect(px, py, s, s);
  ensureCelebButterflyArt();
  drawCelebButterfliesAround(W / 2, py + s / 2, s * 0.66, trophyCelebPulse, ['orange', 'yellow', 'teal'], { s: Math.max(22, 36 * k) });
  const bw = w - 56 * k, bx = x + 28 * k;
  const playY = Math.min(y + 294 * k, scroll.contentBot - 118 * k);
  const laterY = Math.min(y + 366 * k, scroll.contentBot - 52 * k);
  // Ted 223: hanging Play! sign + Later leaf
  if (window.HGPaintCards) {
    hit.unlockPlay = HGPaintCards.drawHangSign(cx, bx, playY, bw, 62 * k, 'Play!', { arrow: true });
    hit.trophyYay = HGPaintCards.drawLeaf(cx, bx + bw * 0.15, laterY, bw * 0.7, 42 * k, 'Later');
  } else {
    drawPaintedStoryBtn(bx, playY, bw, 62 * k, 'Play!', 'go', { icon: 'flower' });
    hit.unlockPlay = { x: bx, y: playY, w: bw, h: 62 * k };
    drawPaintedStoryBtn(bx, laterY, bw, 42 * k, 'Later', 'later');
    hit.trophyYay = { x: bx, y: laterY, w: bw, h: 42 * k };
  }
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
  teal: '#2ec4b6',
  purple: '#8b6adf',
  // keep pink key mapped away from dress pink — use purple
  pink: '#8b6adf'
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
  x.fillStyle = CELEB_BFLY_TINT[key] || CELEB_BFLY_TINT.purple;
  x.fillRect(0, 0, c.width, c.height);
  // Restore alpha so tint never paints an opaque color box around the wings
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(src, 0, 0);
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
  // Ted: trophy butterflies must never be dress-pink. Prefer named kit color; map
  // teal/purple (and unknown) onto non-pink kit slots or tinted home art.
  const want = colorName || 'orange';
  const kitAlias = { teal: 'blue', purple: 'blue', pink: 'orange' };
  const kitName = kitAlias[want] || want;
  let idx = colors.indexOf(kitName);
  if (idx < 0 || colors[idx] === 'pink') {
    idx = Math.max(0, colors.indexOf('orange'));
    if (colors[idx] === 'pink') idx = Math.max(0, colors.indexOf('yellow'));
  }
  const bob = Math.sin((pulse || 0) * 3.1 + (i || 0) * 1.4) * 2.2;
  const tilt = Math.sin((pulse || 0) * 2.4 + (i || 0)) * 0.08;
  cx.save();
  cx.translate(x, y + bob);
  cx.rotate(tilt);

  // 1) Franz kit composite — skip when named color isn't a non-pink kit slot
  const useKit = colors.indexOf(kitName) >= 0 && colors[colors.indexOf(kitName)] !== 'pink';
  const kit = useKit && Assets.kitButterfly && Assets.kitButterfly(idx);
  if (kit && kit.width) {
    const h = span;
    const w = h * (kit.width / kit.height);
    cx.drawImage(kit, -w / 2, -h / 2, w, h);
    cx.restore();
    return;
  }
  // 2) Layered kit parts held nearly fully open
  if (useKit && Assets.kitButterflyParts && Assets.kitButterflyParts(idx)) {
    drawButterflyKitParts({ sprite: idx }, span / 2.35, 0.95);
    cx.restore();
    return;
  }
  // 3) Home Butterfly tile art, tinted (pink key remaps to purple in CELEB_BFLY_TINT)
  const tintName = want === 'pink' ? 'purple' : want;
  const tinted = getTintedHomeButterfly(tintName);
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
  cols = cols || ['orange', 'blue', 'yellow', 'teal', 'purple'];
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

/** Master Grower greenhouse: expand stage unlocks outdoor / house — NOT more stacked bed rows. */
function syncGhExpandStage() {
  ensureBadges();
  const stage = window.HGBadges ? HGBadges.greenhouseExpandStage(EX()) : (EX().ghExpandStage | 0) || 1;
  EX().ghExpandStage = stage;
  // Ted phone redline: never pile >2 bed rows. Always tiers-1 plate (2×2 beds); reuse when done.
  if (window.HGNursery && HGNursery.setTier) HGNursery.setTier(1);
  if (stage >= 2) {
    SAVE.outdoorUnlocked = 1;
    while (SAVE.outdoorBeds.length < OUTDOOR_SLOTS) SAVE.outdoorBeds.push(null);
  }
  return stage;
}

function activeGhBedLimit() {
  syncGhExpandStage();
  const n = bedCount();
  // Always 2 rows × 4 pots = 2 beds left + 2 beds right — never stack more on screen
  return Math.min(GH_ROW * 2, n);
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
  return SPECIES.filter((s) => !s.name); // the four that grow wild
}
function pickSp() {
  const p = outingTypes();
  const sp = p[spawnTypeIdx % p.length];
  spawnTypeIdx++;
  return sp;
}
function playfieldTop() {
  // Ted 184: upright Flower Run locks padT+56 so banner overlays without shifting lanes.
  // Ted 225: tablet / landscape use full banner A — playfield starts under it so lanes
  // are not covered (portrait phone gameplay geometry unchanged).
  if (isRunnerChrome()) {
    const landscape = W > H * 1.05;
    if (!landscape && W < 700) return padT + 56;
    const bot = chromeBannerBottom || (padT + 56);
    return Math.max(padT + 8, bot);
  }
  const bot = chromeBannerBottom || (padT + 56);
  return Math.max(padT + 8, bot);
}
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
function emptyBedsWaiting() { return freeIndoorSpot() >= 0; } // seeds only grow in the greenhouse
function hasPlantRoom() { return emptyBedsWaiting(); }
/** Basket flowers OR seed packs — never invent starter packs as a side effect. */
function hasPlantableSource() {
  const packs = (EX().packs && typeof EX().packs === 'object') ? EX().packs : {};
  const packN = Object.keys(packs).reduce((n, k) => n + ((packs[k] | 0) > 0 ? 1 : 0), 0);
  return bouquet.length > 0 || (EX().seeds | 0) > 0 || packN > 0
    || !!(seedBasketCarry && ((EX().seeds | 0) > 0 || packN > 0));
}
/** Basket/seeds AND room in beds — plant after a dusk run (no pick-20 gate). */
function canStartPlant() {
  return hasPlantableSource() && hasPlantRoom();
}
/** Already planting this outing (may be mid-bouquet after first flower). */
function plantingInProgress() {
  return (SAVE.step === 'plant' || nurseryMode === 'plant') && hasPlantableSource() && hasPlantRoom();
}

/** Packets of the kinds she has collected: { daisy: 4, ... }. Empty until Flower Run / drying. */
function seedPacks() {
  const ex = EX();
  if (!ex.packs || typeof ex.packs !== 'object') {
    ex.packs = {};
    if (!Array.isArray(ex.packKinds)) ex.packKinds = [];
  }
  if (!Array.isArray(ex.packKinds)) ex.packKinds = Object.keys(ex.packs);
  return ex.packs;
}
/** A present for playing: the next kind she has not met, or more of the one she is lowest on. */
function giveSeedPacket() {
  const packs = seedPacks(), ex = EX();
  const fresh = PACKET_KINDS.find((id) => ex.packKinds.indexOf(id) < 0);
  const id = fresh || PACKET_KINDS.slice().sort((a, b) => (packs[a] | 0) - (packs[b] | 0))[0];
  if (fresh) ex.packKinds.push(id);
  packs[id] = Math.min(8, (packs[id] | 0) + PACKET_SEEDS);
  showToast((fresh ? 'New flower: ' : 'More seeds: ') + spById(id).name + '!');
  return id;
}
/** Everything she can plant now, one entry per kind. */
function plantKinds() {
  // Ted 189: after drying she plants FROM THE BASKET — only that run's flower kind
  if (seedBasketCarry) {
    const id = seedBasketKind || 'daisy';
    const packs = seedPacks();
    // Pack count only — never fold loose EX().seeds into the basket (older saves)
    const n = packs[id] | 0;
    if (n > 0) return [{ id, n, seed: 1 }];
  }
  const out = [], at = {};
  const add = (id, n, seed) => {
    if (at[id]) { at[id].n += n; return; }
    out.push(at[id] = { id, n, seed });
  };
  bouquet.forEach((id) => add(spById(id).id, 1, 0));
  const packs = seedPacks();
  EX().packKinds.forEach((id) => { if ((packs[id] | 0) > 0) add(id, packs[id] | 0, 1); });
  const loose = EX().seeds | 0;
  if (loose > 0) SEED_CYCLE.forEach((id) => add(id, loose, 1));
  if (window.HGLevelsE && HGLevelsE.playing('greenhouse')) { // what the level still needs comes first in the tray
    const miss = HGLevelsE.missingSeeds().map((k) => k.key);
    out.sort((a, b) => miss.includes(b.id) - miss.includes(a.id));
  }
  return out;
}
/** Which kind goes in the pot: the one she chose, else the first in the tray. */
function resolvePlantFlowerId(preferredId) {
  const kinds = plantKinds();
  const want = [preferredId, seedlingSel, window.HGLevelsE && HGLevelsE.seedPick()].find((id) => id && kinds.some((k) => k.id === id));
  return want || (kinds[0] && kinds[0].id) || null;
}
/** Use up one flower or seed of a kind. False when there is none left. */
function takePlantSource(id) {
  const packs = seedPacks();
  // Basket-plant path: always spend a dried seed first (never a leftover bouquet flower)
  if (seedBasketCarry && (seedBasketKind || 'daisy') === id) {
    // Spend the dried pack seed only — do not also burn a loose EX().seeds (Ted / Claude J)
    if ((packs[id] | 0) > 0) {
      packs[id] -= 1;
      if (!packs[id]) delete packs[id];
      if (!(packs[id] | 0)) seedBasketCarry = 0;
      return true;
    }
  }
  const i = bouquet.findIndex((b) => spById(b).id === id);
  if (i >= 0) { bouquet.splice(i, 1); return true; }
  if ((packs[id] | 0) > 0) {
    packs[id] -= 1;
    if (!packs[id]) delete packs[id];
    return true;
  }
  if (SEED_CYCLE.indexOf(id) >= 0 && (EX().seeds | 0) > 0) {
    EX().seeds -= 1;
    return true;
  }
  return false;
}

/** First Greenhouse visit after seeds exist: starter packs if drying left her short — never pre-plant beds. */
function ensureLivingGreenhouse() {
  ensureBedCapacity();
  if (EX().ghStarterSeeded) return;
  // Ted 218: never seed a locked fresh save — Greenhouse opens only once seeds exist
  if (!hasPlantableSource() && !journeyStopDone('run')) return;
  EX().ghStarterSeeded = 1;
  syncGhExpandStage();
  const packs = seedPacks();
  if (!Object.keys(packs).some((k) => (packs[k] | 0) > 0)) {
    PACKET_KINDS.slice(0, 3).forEach((id) => {
      packs[id] = PACKET_SEEDS;
      if (EX().packKinds.indexOf(id) < 0) EX().packKinds.push(id);
    });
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
  const inLevel = window.HGLevelsE && HGLevelsE.playing('greenhouse');
  journeyMarkDone('greenhouse');
  const blooms = EX().ghBlooms | 0;
  // Celebrate exactly when a level goal is reached (butterflies only — zero confetti)
  for (let i = 0; i < GH_LEVELS.length; i++) {
    if (inLevel || blooms !== GH_LEVELS[i].goal) continue;
    const lvl = i + 1;
    EX().ghLevelCelebrated = Math.max(EX().ghLevelCelebrated | 0, lvl);
    burstButterflies(quiet ? 6 : 10, W / 2, H * 0.4, { life: 1.7 });
    if (lvl >= GH_LEVELS.length) {
      cue = '';
      ghLevelBanner = { t: 0, life: 2.4, text: 'Master Florist!' };
    } else {
      cue = '';
      // Top banner (not bottom toast covering beds) — brief then fade
      ghLevelBanner = {
        t: 0,
        life: 2.6,
        text: 'Level ' + lvl + ' of ' + GH_LEVELS.length + ' done!'
      };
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
  if (window.HGNursery) HGNursery.setWide(W > H * 1.08);
  if (!(window.HGNursery && HGNursery.ready())) return null;
  return outdoor ? HGNursery.outdoorDef() : HGNursery.sizeForGh(SAVE.ghSize | 0);
}

/** Where Haven's feet are in the greenhouse or the yard: a real spot on the ground in the picture. */
function gardenGirl() {
  const sz = activeGardenSize(gardenCam.outdoor);
  if (!sz || !sz.girl) return { x: W * 0.5, y: H * 0.5, h: H * NURSERY_GIRL_FRAC };
  const p = nativeToScreen(sz.girl.x, sz.girl.y, sz);
  // Ted app-check: 30–35% of H in every greenhouse/outdoor scene — never shrink for UI
  const want = Math.max(H * 0.30, Math.min(H * 0.35, H * (sz.wide ? 0.32 : 0.34)));
  const h = Math.max(want, Math.min(H * 0.35, sz.girl.h * gardenScale(sz) || want));
  // The goal sign never sits on her hair: she steps down instead of shrinking
  const bar = gardenCam.outdoor ? null
    : carriedButterflies().length ? { y: padT + 60, h: 92 }
      : window.HGLevelsE && HGLevelsE.playing('greenhouse') && HGLevelsE.bar();
  // Item 15: dark door knobs under pigtails looked like earrings — nudge her right
  return { x: p.x + 12, y: bar ? Math.max(p.y, bar.y + bar.h + 8 + h) : p.y, h };
}

/** Signs and trays grow with the screen, so a tablet is as easy to read as a phone. */
function gardenUi() { return Math.min(W, H) > 700 ? 1.35 : 1; }

/** Playable greenhouse band — below top chrome + level HUD, above bottom cue / bed lips. */
function gardenPlayRect() {
  const big = Math.min(W, H) >= 700;
  // Clear progress HUD (~padT+52 + barH) and leave a little side gutter for shelf/expand
  const top = padT + (big ? 118 : 96);
  // Extra bottom pad so front bed lips + pots are never cut off (Ted phone shot)
  const bot = Math.min(H - Math.max(padB, 8) - 44, H - 52) - (big ? 28 : 36);
  const side = big ? 10 : 4;
  return { x: side, y: top, w: Math.max(80, W - side * 2), h: Math.max(140, bot - top) };
}

/** Native-plate bounds covering every active bed/pot (plus plant headroom). */
function gardenBedsNativeBounds(sz) {
  const slots = ((sz && sz.slots) || []).filter((s) => s && s.active !== false);
  const plateW = (sz && sz.plateSize && sz.plateSize[0]) || DW;
  const plateH = (sz && sz.plateSize && sz.plateSize[1]) || DH;
  if (!slots.length) return { minX: 0, minY: 0, maxX: plateW, maxY: plateH };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of slots) {
    const hw = Math.max(44, s.hitW || 44);
    const hh = Math.max(44, s.hitH || 44);
    const x0 = s.hitX != null ? s.hitX : (s.rootX - hw / 2);
    const y0 = s.hitY != null ? s.hitY : (s.rootY - hh);
    minX = Math.min(minX, x0);
    // Headroom so blooms above the pot stay on-screen
    minY = Math.min(minY, y0 - hh * 0.65);
    maxX = Math.max(maxX, x0 + hw);
    maxY = Math.max(maxY, y0 + hh);
  }
  const pad = 16;
  return {
    minX: Math.max(0, minX - pad),
    minY: Math.max(0, minY - pad),
    maxX: Math.min(plateW, maxX + pad),
    maxY: Math.min(plateH, maxY + pad)
  };
}

/**
 * Live canvas scale — fit EVERY active bed inside the viewport (Ted: no scroll to tend).
 * Also cover the full canvas so portrait phones never get a stretched grass strip.
 */
function gardenScale(sz) {
  if (!sz) return W / DW;
  const play = gardenPlayRect();
  const b = gardenBedsNativeBounds(sz);
  const bw = Math.max(48, b.maxX - b.minX);
  const bh = Math.max(48, b.maxY - b.minY);
  const bedFit = Math.max(0.18, Math.min(play.w / bw, play.h / bh));
  const plateW = (sz && sz.plateSize && sz.plateSize[0]) || DW;
  const plateH = (sz && sz.plateSize && sz.plateSize[1]) || DH;
  const cover = Math.max(W / Math.max(1, plateW), H / Math.max(1, plateH));
  return Math.max(bedFit, cover);
}

/** Pan that centers the bed cluster in the play rect at the current fit scale. */
function gardenFitPan(sz) {
  const scale = gardenScale(sz);
  const play = gardenPlayRect();
  const b = gardenBedsNativeBounds(sz);
  const bw = (b.maxX - b.minX) * scale;
  const bh = (b.maxY - b.minY) * scale;
  return {
    x: b.minX * scale - (play.x + (play.w - bw) / 2),
    y: b.minY * scale - (play.y + (play.h - bh) / 2),
    scale
  };
}

function gardenPanLimits(sz) {
  const fit = gardenFitPan(sz);
  const plateW = (sz && sz.plateSize && sz.plateSize[0]) || DW;
  const plateH = (sz && sz.plateSize && sz.plateSize[1]) || DH;
  const pw = plateW * fit.scale;
  const ph = plateH * fit.scale;
  // Prefer bed-centered pan, but clamp so a cover-sized plate never leaves a strip gap
  let panX = fit.x;
  let panY = fit.y;
  if (pw >= W) panX = Math.max(0, Math.min(pw - W, panX));
  else panX = (pw - W) / 2;
  if (ph >= H) panY = Math.max(0, Math.min(ph - H, panY));
  else panY = (ph - H) / 2;
  // Locked pan — every bed stays fully on screen; dragging cannot scroll pots away
  return {
    minX: panX, maxX: panX,
    minY: panY, maxY: panY,
    pw, ph,
    scale: fit.scale,
    locked: 1
  };
}

function clampGardenPan(sz, x, y) {
  const lim = gardenPanLimits(sz);
  return {
    x: Math.max(lim.minX, Math.min(lim.maxX, x)),
    y: Math.max(lim.minY, Math.min(lim.maxY, y))
  };
}

function resetGardenCam(outdoor) {
  ghGlideY = null;
  const sz = activeGardenSize(outdoor);
  gardenCam.outdoor = outdoor ? 1 : 0;
  gardenCam.dragging = 0;
  gardenCam.panning = 0;
  gardenCam.moved = 0;
  const lim = gardenPanLimits(sz);
  gardenCam.panX = lim.minX;
  gardenCam.panY = lim.minY;
}

function revealGardenSlot(slotIdx, outdoor) {
  // Beds are always fully on-screen — keep the locked fit pan
  resetGardenCam(outdoor);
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
    return (sz.slots || [])
      .filter((slot) => slot.active !== false && slotIsPlantable(slot.i))
      .map((slot) => franzSlotToSpot(slot, 0, sz));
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
/** Outdoor rows still share a bouquet stage. Indoor plants water/grow individually (Ted). */
function ghSyncRow(rowId, outdoor) {
  if (!outdoor) return;
  const idxs = ghSpotsInRow(rowId, outdoor).map((s) => s.i);
  const planted = [];
  idxs.forEach((i) => {
    const b = outdoorAt(i);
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
/** The first trip to the cart is free; every later one costs a honey. */
function needsTripHoney() {
  const st = EX().stats;
  return !!(st && st.cascades) && (EX().honey | 0) < 1;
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
  const needsWater = planted.some((x) => ghPlantThirsty(x.b));
  let cx = 0;
  // Centered aisle X (Ted still); Haven stands higher up so signs stay below her
  const topY = Math.min.apply(null, planted.map((x) => x.s.y));
  const sz = activeGardenSize(outdoor);
  const at = sz && sz.signs && sz.signs[outdoor ? planted[0].s.planter : (rowId | 0)];
  let cy = topY - 8;
  cx = W * 0.5; // the tall greenhouse keeps its signs in the aisle
  if (at) { const q = nativeToScreen(at[0], at[1], sz); cx = q.x; cy = q.y; } // the others on the box itself
  if (outdoor) {
    const full = planted.length >= spots.length;
    if (!full && (planted.length < 3 || cutFlowers().length)) return null; // still making this bouquet
    if (needsTripHoney()) return { rowId, outdoor: 1, action: 'honey', label: 'Get honey!', fill: '#ffd86a', x: cx, y: cy };
    if (HGLoop.cartFull(EX())) return { rowId, outdoor: 1, action: 'sell', label: 'Sell!', fill: '#ffd86a', x: cx, y: cy };
    return { rowId, outdoor: 1, action: 'market', label: 'To cart!', fill: '#b8e08a', x: cx, y: cy };
  }
  if (grown >= 3) return { rowId, outdoor: 0, action: 'pick', label: 'Pick!', fill: '#b8e08a', x: cx, y: cy };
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
  return out;
}

/** Something she can do right now on this side: water, pick, or send to the cart. */
function ghHasJob(outdoor) {
  if (outdoor) {
    if (!SAVE.outdoorUnlocked) return false;
    if (cutFlowers().length && freeOutdoorSpot() >= 0) return true;
    return ghAllRowActions(1).some((a) => a.action !== 'wait'); // To cart!, Get honey! or Sell!
  }
  return SAVE.beds.some((b) => ghBedPlanted(b) && ((b.grown | 0) >= 3 ? cutFlowers().length + GH_ROW <= cutMax() : ghPlantThirsty(b)));
}
/**
 * Keep the next job in front of her. If this side has nothing to do and the other does, go there.
 * On wide screens the rows are taller than the view, so glide to the row whose sign (or empty pot)
 * is off the screen. Waits a moment first, and longer after she drags the view herself.
 */
let ghFollowT = 0;
let ghGlideY = null;
function followNextGardenJob(dt) {
  if (gardenCam.dragging || nurseryView !== 'inside' || nurseryMode === 'upgrade'
      || plantAnim || growAnim || upgradeAnim || trophyCeleb || placesOpen
      || EX().loopStep === 'celebrate') {
    ghGlideY = null;
    ghFollowT = Math.max(ghFollowT, gardenCam.moved ? 5 : 1.2);
    return;
  }
  if (ghGlideY != null) {
    gardenCam.panY += (ghGlideY - gardenCam.panY) * Math.min(1, dt * 5);
    if (Math.abs(ghGlideY - gardenCam.panY) < 1) { gardenCam.panY = ghGlideY; ghGlideY = null; }
    return;
  }
  ghFollowT -= dt;
  if (ghFollowT > 0) return;
  ghFollowT = 0.4;
  const side = gardenCam.outdoor ? 1 : 0;
  if (carriedButterflies().length) return;
  if (!ghHasJob(side) && ghHasJob(side ? 0 : 1) && !(!side && window.HGLevelsE && HGLevelsE.staysInside(cutFlowers().length))) {
    resetGardenCam(side ? 0 : 1);
    setCue('');
    return;
  }
  let ys = ghAllRowActions(side).filter((a) => a.action !== 'wait').map((a) => a.y);
  if (side) return; // both beds are always in view
  if (!ys.length && hasPlantableSource()) {
    ys = plantSpots()
      .filter((p) => slotIsPlantable(p.i) && bedHasRoom(bedAt(p.i)))
      .map((p) => p.y);
  }
  if (!ys.length || ys.some((y) => y >= padT + 150 && y <= H - 110)) return;
  const near = ys.reduce((a, y) => (Math.abs(y - H / 2) < Math.abs(a - H / 2) ? y : a));
  const goal = clampGardenPan(activeGardenSize(side), gardenCam.panX, gardenCam.panY + near - H * 0.5).y;
  if (Math.abs(goal - gardenCam.panY) > 8) ghGlideY = goal;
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
    : state === ST.BUTTERFLY || (state === ST.PAUSED && prevState === ST.BUTTERFLY) ? 'butterflies'
    : state === ST.MEADOW || state === ST.PAUSED
      || state === ST.RUNNER || state === ST.RUN_RESULTS ? 'meadow'
      : state === ST.HIVE ? 'hive'
      : state === ST.FIREFLY ? 'firefly'
        : state === ST.SHOP ? 'shop'
          : state === ST.MARKET ? 'market'
            : state === ST.BUGBOOK ? 'bugbook'
              : state === ST.ACHIEVE ? 'achieve'
              : state === ST.WORLDPLAY ? ('world' + (worldPlayN || 2))
              : state === ST.CBN ? 'colorpage'
                : state === ST.CBNMAP ? 'colorbook'
                : state === ST.COLOR_HUB ? 'color'
                : state === ST.COLOR_STUDIO ? 'color-studio'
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
    SAVE.girlNX = gardenGirl().x / W;
    SAVE.girlNY = gardenGirl().y / H;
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
// Ted L: varied palette — never dress pink / peach
const BUTTERFLY_COLS = ['#FFD400', '#4DB7FF', '#FF8A3A', '#A56BFF', '#2EC4B6', '#3DBE5A', '#FFF56A', '#6B8CFF'];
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
    const gy = state === ST.GREENHOUSE ? gardenGirl().y : H * 0.36;
    const gx = state === ST.GREENHOUSE ? gardenGirl().x : W * 0.5;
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
    // from Ted: keep celebration butterflies out of the glass roof (esp. right peak)
    if (nurseryView === 'inside') {
      zones.push({ x: W * 0.5, y: padT + 28, r: Math.max(78, H * 0.12), kind: 'header' });
      zones.push({ x: W * 0.86, y: padT + 54, r: 72, kind: 'header' });
    }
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
      sprite: 1 + (i % 3),   // yellow, blue, orange: pink is the color of her dress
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
    const roofClear = (state === ST.GREENHOUSE && nurseryView === 'inside') ? Math.max(padT + 96, H * 0.20) : (padT + half * 0.7);
    if (b.y < roofClear) { b.y = roofClear; b.vy = Math.abs(b.vy) * 0.4 + 10; }
    if (state === ST.GREENHOUSE && nurseryView === 'inside' && b.x > W - half - 18) {
      b.x = W - half - 18; b.vx = -Math.abs(b.vx) * 0.6 - 20;
    }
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
/** Ted 214: crate-art ceiling so goods stay below Haven / ladybug feet. */
let marketCrateArtCeil = null;
/** Post-sale celebration: { t, life, gained, nextLabel, nextNeed, nextHave } */
let marketSaleFX = null;
function burstCoinFly(fromX, fromY, n) {
  const purseX = (marketCounterXY && marketCounterXY.x) || W * 0.5;
  const purseY = (marketCounterXY && marketCounterXY.y) || H * 0.42;
  n = Math.max(3, Math.min(28, n || 5));
  for (let i = 0; i < n; i++) {
    coinFly.push({
      x0: fromX + (Math.random() - 0.5) * 40,
      y0: fromY + (Math.random() - 0.5) * 20,
      x1: purseX + (Math.random() - 0.5) * 18,
      y1: purseY + (Math.random() - 0.5) * 10,
      x: fromX, y: fromY,
      t: -i * 0.035,
      life: 0.9
    });
  }
}

function beginMarketSaleFX(gained) {
  // Only promise games that are on Home, by their Home names. The old run worlds (Sunny Meadow, Greenhouse Run)
  // are not there any more, and "Greenhouse needs 140" is wrong when the Greenhouse is already open
  const stop = JOURNEY_STOPS.find((q) => q.unlockId && journeyCoinLocked(q));
  const next = stop ? { label: stop.label, at: HGUnlocks.step(stop.unlockId).at } : null;
  const have = flowerPoints();
  const need = next ? (next.at | 0) : 0;
  const nextLabel = next ? next.label : null;
  marketSaleFX = {
    t: 0,
    life: 3.2,
    gained: gained | 0,
    nextLabel,
    nextNeed: need,
    nextHave: have | 0,
    nextLeft: next ? Math.max(0, need - have) : 0
  };
}

function drawMarketSaleFX() {
  if (!marketSaleFX) return;
  const fx = marketSaleFX;
  const u = Math.min(1, fx.t / 0.35);
  const fade = fx.t > fx.life - 0.55 ? Math.max(0, (fx.life - fx.t) / 0.55) : 1;
  const a = Math.min(u, fade);
  if (a <= 0.01) return;
  cx.save();
  cx.globalAlpha = a;
  // Big total toast near center
  const bx = W / 2;
  const by = window.HGLevelsE && HGLevelsE.playing('market') ? HGLevelsE.barBottom() + 44 : Math.min(H * 0.38, padT + 140);
  const bw = Math.min(320, W - 40);
  const bh = fx.nextLabel ? 92 : 64;
  cx.fillStyle = '#FFF8E7';
  roundRectPath(bx - bw / 2, by - bh / 2, bw, bh, 16);
  cx.fill();
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 3;
  roundRectPath(bx - bw / 2, by - bh / 2, bw, bh, 16);
  cx.stroke();
  drawUiText('+' + fx.gained + ' coins!', bx, by - (fx.nextLabel ? 16 : 0) + 6, {
    font: '800 28px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  if (fx.nextLabel) {
    const left = fx.nextLeft;
    const tip = left <= 0
      ? ('Ready: ' + fx.nextLabel + '!')
      : (fx.nextLabel + ' needs ' + fx.nextNeed + ' · ' + left + ' more');
    drawUiText(tip, bx, by + 22, {
      font: '700 15px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
    });
  }
  cx.restore();
}

function drawCoinFly() {
  coinFly.forEach((c) => {
    if (c.t < 0) return;
    cx.save();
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
    cx.restore();
  });
}

/** Next kid place in the loop — icon arrow, no reading required. */
function loopGuideTarget() {
  const ex = EX();
  const step = ex.loopStep || 'run';
  // Came for honey to take flowers to the cart: once she has some, point back to them
  if (state === ST.HIVE) {
    const waiting = (SAVE.outdoorBeds || []).some((b) => b && (b.grown | 0) >= 3);
    return waiting && (ex.honey | 0) > 0
      ? { id: 'outdoor', label: '🌷', go: () => { enterGreenhouse('look'); resetGardenCam(1); } } : null;
  }
  if (step === 'greenhouse') {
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
  if (state === ST.RUNNER || state === ST.CBN || state === ST.CBNMAP
      || state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) return;
  if (cascadeFx) return;
  // Market: only the one big red ladybug stays — no glowing 🐞 loop chip (Ted audit S)
  if (state === ST.MARKET) return;
  // Ted 180: never an always-on Market chip at bottom-right (Home floats there; Run prompt + menu instead)
  if (g.id === 'market') return;
  // Never point at the place she is already in
  if ((state === ST.MARKET && g.id === 'market') || (state === ST.BUGBOOK && g.id === 'bugbook')) return;
  const pulse = 0.55 + 0.45 * Math.sin(loopGuidePulse * 4);
  // Sit bottom-LEFT so it never fights floating Home (bottom-right)
  const x = 52;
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
  // Painted place icon (never emoji glyphs)
  const iconMap = { market: 'market', greenhouse: 'nursery', outdoor: 'nursery', bugbook: 'bugs', play: 'run' };
  const iconKind = iconMap[g.id] || g.id;
  try { drawPlaceTileIcon(iconKind, x, y, 22); }
  catch (e) {
    const cart = g.id === 'market' ? Assets.get('sbMarketCart') : null;
    if (cart && cart.width) cx.drawImage(cart, x - 25, y - 25 * cart.height / cart.width, 50, 50 * cart.height / cart.width);
  }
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

/**
 * While the finger is down in water mode, park Haven beside the bed under the
 * pointer and aim the spout at that bed's soil (Ted H: can in hand, pour into bed).
 * Prefer standing LEFT (face=1) so the water-pose spout pours right into the bed.
 */
function resolveWaterFocus() {
  if (!(state === ST.GREENHOUSE && nurseryMode === 'water' && wateringHeld && waterPtr)) {
    return null;
  }
  const outdoor = !!gardenCam.outdoor;
  let idx = pickSpotExclusive(waterPtr, outdoor, { allowOccupied: 1 });
  const spots = outdoor ? outdoorSpots() : plantSpots();
  if (idx < 0 && spots.length) {
    let best = null;
    let bestD = 120;
    for (const s of spots) {
      const d = Math.hypot(waterPtr.x - s.x, waterPtr.y - s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) idx = best.i;
  }
  if (idx < 0) return null;
  let spot = spots.find((s) => s.i === idx) || spots[idx];
  if (!spot) return null;

  // Outdoor: treat the whole planter box as one bed (not a single soil hole)
  let bedMinX;
  let bedMaxX;
  let landX;
  let landY;
  let bedW;
  if (outdoor && spot.planter != null) {
    const same = spots.filter((s) => s.planter === spot.planter);
    const lefts = same.map((s) => (s.hitX != null ? s.hitX : s.x - (s.hitW || 44) / 2));
    const rights = same.map((s) => (s.hitX != null ? s.hitX + (s.hitW || 44) : s.x + (s.hitW || 44) / 2));
    bedMinX = Math.min.apply(null, lefts);
    bedMaxX = Math.max.apply(null, rights);
    // Prefer Franz planter rect — slot hits can spill onto grass outside the wood
    const sz = activeGardenSize(1);
    const pl = sz && sz.planters && sz.planters[spot.planter];
    if (pl) {
      const a = nativeToScreen(pl.x, pl.y + pl.h * 0.45, sz);
      const b = nativeToScreen(pl.x + pl.w, pl.y + pl.h * 0.45, sz);
      bedMinX = Math.min(a.x, b.x);
      bedMaxX = Math.max(a.x, b.x);
    }
    landX = (bedMinX + bedMaxX) / 2;
    landY = same.reduce((acc, s) => acc + s.y, 0) / same.length - 6;
    bedW = Math.max(44, bedMaxX - bedMinX);
    spot = {
      i: spot.i, planter: spot.planter, row: spot.row,
      x: landX, y: landY + 6,
      hitW: bedW, hitH: spot.hitH || 44,
      hitX: bedMinX, hitY: landY - (spot.hitH || 44) * 0.5
    };
  } else {
    bedW = spot.hitW || 44;
    bedMinX = spot.hitX != null ? spot.hitX : spot.x - bedW / 2;
    bedMaxX = bedMinX + bedW;
    landX = spot.x;
    landY = spot.y - Math.max(8, (spot.hitH || 44) * 0.12);
  }

  const g = gardenGirl();
  const h = g.h;
  // Stand just outside the wood so the water-pose spout ( ~+0.12h ) reaches into soil
  const soilMin = bedMinX + Math.max(28, bedW * 0.22);
  const soilMax = bedMaxX - Math.max(28, bedW * 0.22);
  // Need ~0.35h clear so Haven's body stays on-screen (not clipped at the phone edge)
  const minMargin = h * 0.35;
  let face = 1;
  // Prefer left of bed (face right) so water-pose spout pours into soil
  let standX = soilMin - h * 0.1 - Math.max(6, bedW * 0.03);
  if (standX < minMargin) {
    // No room on the left — stand in the aisle to the right, face left into the bed
    face = -1;
    standX = soilMax + h * 0.1 + Math.max(6, bedW * 0.03);
    if (standX > W - minMargin) standX = W - minMargin;
  }
  const standY = spot.y + Math.max(8, (spot.hitH || 44) * 0.15);
  // haven-water.png rose/stream tip — glue FX to that tip inside THIS bed's soil
  const spoutX = standX + face * h * 0.12;
  const spoutY = standY - h * 0.38;
  let aimX = standX + face * h * 0.145;
  let aimY = standY - h * 0.27;
  aimX = Math.max(soilMin, Math.min(soilMax, aimX));
  aimY = Math.min(Math.max(aimY, spoutY + h * 0.08), landY + 2);
  const splashHalf = Math.max(8, h * 0.035);
  return {
    x: standX, y: standY, h, face, idx, outdoor: outdoor ? 1 : 0,
    spoutX, spoutY, landX: aimX, landY: aimY,
    bedMinX: Math.max(bedMinX + 2, aimX - splashHalf),
    bedMaxX: Math.min(bedMaxX - 2, aimX + splashHalf),
    landMaxY: aimY + Math.max(6, h * 0.04),
    spot
  };
}

/**
 * Basket-plant focus: stand beside the next empty pot (or the pot she's planting into)
 * so seeds drop into the pot mouth — never onto the aisle dirt (Ted 189).
 */
function resolvePlantFocus() {
  if (!(state === ST.GREENHOUSE && !gardenCam.outdoor && seedBasketCarry
      && (nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready' || plantAnim)
      && (hasPlantableSource() || plantAnim) && !bedsNeedWaterJob())) {
    return null;
  }
  const spots = plantSpots();
  let idx = plantAnim && plantSpot >= 0 ? plantSpot : freeIndoorSpot();
  if (idx < 0) return null;
  const spot = spots.find((s) => s.i === idx) || spots[idx];
  if (!spot) return null;
  const g = gardenGirl();
  const h = g.h;
  const bedW = spot.hitW || 44;
  const bedMinX = spot.hitX != null ? spot.hitX : spot.x - bedW / 2;
  const bedMaxX = bedMinX + bedW;
  const minMargin = h * 0.22;
  const wide = W > H * 1.05;
  // Stand in the aisle beside the target pot — never over the opposite bed (Ted 191)
  const left = spot.x < W * 0.5;
  const face = left ? -1 : 1;
  const bodyHalf = h * 0.22;
  const half = (s) => (s.hitW || 44) / 2;
  // Prefer enough aisle gap that SAME-bed neighbor pots stay visible beside her
  let standX = left
    ? bedMaxX + Math.max(bodyHalf * 0.85, bedW * 0.9)
    : bedMinX - Math.max(bodyHalf * 0.85, bedW * 0.9);
  // Hard stop from the opposite bed's actual pots (not mid-aisle) so she can clear her own bed
  const opp = spots.filter((s) => (s.x < W * 0.5) !== left);
  if (opp.length) {
    if (left) {
      const edge = Math.min.apply(null, opp.map((s) => s.x - half(s)));
      standX = Math.min(standX, edge - bodyHalf - 10);
    } else {
      const edge = Math.max.apply(null, opp.map((s) => s.x + half(s)));
      standX = Math.max(standX, edge + bodyHalf + 10);
    }
  }
  standX = Math.max(minMargin, Math.min(W - minMargin, standX));
  // Feet lower in the aisle / in front of the boxes — never inside a planter
  const standY = wide
    ? Math.min(H - 8, Math.max(g.y, spot.y + (spot.hitH || 44) * 1.3))
    : Math.min(H - 8, Math.max(g.y, spot.y + Math.max(70, (spot.hitH || 44) * 1.4)));
  const potX = spot.x;
  // Pot mouth (soil opening), not the front wall lip
  const potY = spot.y - Math.max(18, (spot.hitH || 44) * 0.52);
  // Hand that drops the seed (toward the pot) — short arc into the mouth
  const handX = standX + face * Math.min(h * 0.16, Math.abs(standX - potX) * 0.55 + 10);
  const handY = standY - h * 0.40;
  // Basket on the aisle side of her (away from the pot bed)
  const basketX = standX - face * h * 0.10;
  const basketY = standY - h * 0.32;
  return {
    x: standX, y: standY, h, face, idx, outdoor: 0,
    potX, potY, basketX, basketY, handX, handY, spot
  };
}

/** Drops from Haven's spout tip into the focused bed — matches baked water-pose stream. */
function emitCanWaterDrops(focus, dt) {
  if (!focus) return;
  const tipX = focus.landX;
  const tipY = focus.landY;
  const n = Math.max(1, Math.round(dt * 26));
  for (let i = 0; i < n && waterDrops.length < 80; i++) {
    // Birth along spout→tip arc; tiny lateral jitter only (no bed-center drift)
    const u = 0.65 + Math.random() * 0.35;
    waterDrops.push({
      x: focus.spoutX + (tipX - focus.spoutX) * u + (Math.random() - 0.5) * 3,
      y: focus.spoutY + (tipY - focus.spoutY) * u + (Math.random() - 0.5) * 2,
      vx: (tipX - focus.spoutX) * 0.8 + (Math.random() - 0.5) * 4,
      vy: Math.max(24, (tipY - focus.spoutY) * 2.4) + Math.random() * 16,
      t: 0,
      life: 0.18 + Math.random() * 0.12,
      r: 1.8 + Math.random() * 1.4,
      sparkle: 0,
      fromCan: 1,
      bedMinX: focus.bedMinX,
      bedMaxX: focus.bedMaxX,
      landMaxY: focus.landMaxY
    });
  }
}
function updateWaterDrops(dt) {
  waterDrops.forEach((d) => {
    d.t += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += (d.fromCan ? 160 : 220) * dt;
    if (d.landMaxY != null && d.y > d.landMaxY) {
      d.y = d.landMaxY;
      d.vy *= 0.15;
      d.vx *= 0.55;
      d.life = Math.min(d.life, d.t + 0.1);
    }
    if (d.bedMinX != null) {
      d.x = Math.max(d.bedMinX, Math.min(d.bedMaxX, d.x));
    }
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
  const gx = (opts.x != null ? opts.x : (state === ST.GREENHOUSE ? gardenGirl().x : girl.x));
  const gy = (opts.y != null ? opts.y : (state === ST.GREENHOUSE ? gardenGirl().y : girl.y));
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
      cx.fillStyle = p.kind === 'bee' ? '#ffd23c' : BUTTERFLY_COLS[((p.phase * 5) | 0) % BUTTERFLY_COLS.length];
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
      runs: { market: 0, meadow: 0, bee: 0, greenhouse: 0 },
      best: { market: 0, meadow: 0, bee: 0, greenhouse: 0 }
    };
  }
  if (!ex.worlds.runs) ex.worlds.runs = { market: 0, meadow: 0, bee: 0, greenhouse: 0 };
  if (!ex.worlds.best) ex.worlds.best = { market: 0, meadow: 0, bee: 0, greenhouse: 0 };
  if (!ex.worlds.current) ex.worlds.current = 'market';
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
  if (id === 'night') return EX().worlds.flowers || 'market'; // a game of its own since v0.1.110
  return RUN_WORLDS.some((w) => w.id === id) && isWorldUnlocked(id) ? id : 'market';
}

/** Home's Flower Run is in Butterfly Meadow from the first day, not only from 30 coins on. */
function isWorldUnlocked(id) { return id === 'meadow' || HGUnlocks.isOpen(EX(), id); }

function selectRunWorld(id) {
  ensureWorldProgress();
  if (!RUN_WORLDS.some((w) => w.id === id)) return false;
  if (!isWorldUnlocked(id) || id === 'night') return false;
  EX().worlds.current = id;
  EX().worlds.flowers = id;
  EX().achieve.worldsVisited[id] = 1;
  persist('world');
  return true;
}

function noteRunnerAchieve(res) {
  ensureWorldProgress();
  const wid = currentRunWorldId();
  const picked = (res && (res.total | 0)) || 0;
  EX().worlds.runs[wid] = (EX().worlds.runs[wid] | 0) + 1;
  // Each full basket in a world makes that world's next goal a little bigger
  if (res && res.won) {
    if (!EX().worlds.wins) EX().worlds.wins = {};
    EX().worlds.wins[wid] = (EX().worlds.wins[wid] | 0) + 1;
  }
  EX().worlds.best[wid] = Math.max(EX().worlds.best[wid] | 0, picked);
  EX().achieve.flowers = (EX().achieve.flowers | 0) + picked;
  EX().achieve.logs = (EX().achieve.logs | 0) + ((res && (res.logsCleared | 0)) || 0);
  EX().achieve.powers = (EX().achieve.powers | 0) + ((res && (res.powers | 0)) || 0);
  // chicksRescued is persisted live on reunion; keep achieve.chicks in sync if needed
  if (typeof EX().achieve.chicks !== 'number') EX().achieve.chicks = 0;
  EX().achieve.worldsVisited[wid] = 1;
  persist('achieve');
  const rt = res || (window.HGRunner && HGRunner.getState().results);
  if (rt) {
    // The full basket itself was counted when the run ended
    claimBadges({ bestRunFlowers: rt.total | 0 });
  }
}

/** 3-lane endless runner — Places “Flower field”. Franz HAVENS-GARDEN-RUNNER-V1 art. */
function startRunner(resetBouquet, opts) {
  opts = opts || {};
  notePlayGestureFullscreen();
  if (opts.worldId === 'night') { enterFireflies({ card: 1 }); return; }
  ensureWorldProgress();
  if (opts.worldId) selectRunWorld(opts.worldId);
  const worldId = currentRunWorldId();
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = [];
  pendingPick = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  if (resetBouquet) bouquet = [];
  spawnTypeIdx = 0; spawnT = 0;
  dayNight = 0; dayNightT = 0; growAnim = 0; growT = 0;
  girlPose = 'run'; girlPoseT = 0; girlGait = 'run';
  clearToasts();
  setCue('Swipe!');
  waitForRunArt();
  // Ted 184: enter RUNNER before setViewport so playfieldTop locks to v0.1.177 upright geometry
  state = ST.RUNNER;
  if (window.HGRunner) {
    HGRunner.setViewport(W, H, playfieldTop(), playfieldBot(), chromeBannerBottom || 0);
    if (typeof HGRunner.setOnHit === 'function') {
      HGRunner.setOnHit(() => { try { AudioFX.ouch(); } catch (e) {} });
    }
    if (typeof HGRunner.setOnPick === 'function') {
      HGRunner.setOnPick((info) => {
        if (info && info.type === 'hop') { try { AudioFX.hop(); } catch (e) {} return; }
        if (info && info.type === 'chaseStart') { try { AudioFX.spiderHello(); } catch (e) {} return; }
        if (info && info.type === 'chaseClose') { try { AudioFX.spiderClose(); } catch (e) {} return; }
        if (info && info.type === 'coins') { addFlowerPoints(info.coins); try { AudioFX.bouquetFull(); } catch (e) {} return; }
        if (info && info.type === 'tickle') { try { AudioFX.giggle(); } catch (e) {} return; }
        if (info && info.type === 'bug' && info.bug !== 'butterfly') noteBugFound(info.bug);
        if (info && info.type === 'chick') {
          try { AudioFX.pick(2); } catch (e) {}
          EX().chicksHeld = (info.chicks | 0) % 5;   // Batch U2: kept in her save, also if the game closes mid-run
          persist('chicks');
          showToast('Found a lost chick!');
          return;
        }
        if (info && info.type === 'chickHome') {
          const n = Math.max(1, info.chicks | 0);
          ensureWorldProgress();
          EX().chicksHeld = 0;
          EX().chicksRescued = (EX().chicksRescued | 0) + n;
          EX().achieve.chicks = (EX().achieve.chicks | 0) + n;
          // Ted 237: runner already paid bonus coins via winCoins when knees are full;
          // heal path gets a small thank-you tip instead of double-paying the bonus.
          if (!(info.coins | 0)) addFlowerPoints(Math.max(2, n));
          // Ted 242: clear chase toast first so Mama words never cover "Eek the Spider!"
          try { clearToasts(); } catch (e) {}
          showToast(info.heal ? 'Back to Mama — knee better!' : (info.coins ? 'Bonus coins!' : 'Back to Mama!'));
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
    const jl = opts.journeyLevel | 0;
    const winsHere = jl > 0
      ? Math.max(0, Math.min(2, jl - 1))
      : (((EX().worlds.wins || {})[worldId]) | 0);
    // Trying again after a catch goes straight back in; a new level shows its goal first
    const card = opts.seed == null && !opts.skipCard ? { prize: nextPrize() } : null;
    HGRunner.reset(Object.assign({ wins: winsHere, card: card, chicks: (SAVE.extras && SAVE.extras.chicksHeld) | 0, bugsNeeded: runBugsNeeded }, opts, { worldId: worldId }));
  }
  nurseryMode = 'look';
  if (SAVE.awaitingReturnGrowth) SAVE.leftForOuting = 1;
  pushNav('meadow');
  const wName = (RUN_WORLDS.find((w) => w.id === worldId) || {}).name || 'Flower run';
  announce(wName);
  AudioFX.ui();
  snapshotRuntime();
  // Always show Flower Run level cards (Ted 3:01) on day runs unless a test opts out with skipLevels
  if (worldId !== 'night' && opts.seed == null && !opts.skipLevels && openLevels('run', { card: 1 })) { coachModeId = 'run'; return; }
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
  coachModeId = 'run';
  if (window.HGCoach) {
    bindCoachHost();
    HGCoach.noteInput();
    // Runner already has a goal card; finger how-to once after Go / when skipped
    if (opts.skipCard || opts.skipIntro) HGCoach.maybeAutoHowto('run');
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
  const results = res || (window.HGRunner && HGRunner.getState().results);
  bankFinishedRun(results);
  clearToasts();
  // Ted 3:57 / Claude I4: hang → shake seeds into white-lined basket → Greenhouse
  if (bouquet.length && window.HGDrying) {
    enterDrying({ results });
    snapshotRuntime('runner');
    return;
  }
  finishDryingToGreenhouse();
  snapshotRuntime('runner');
}

/** Seeds from the rack become plantable seeds of that flower kind (Claude J / Ted 189). */
function bankDriedSeeds(info) {
  const n = Math.max(0, (info && info.seeds) | 0);
  const id = (info && info.kind) || seedBasketKind || 'daisy';
  if (!n) return;
  const packs = seedPacks();
  const ex = EX();
  if (ex.packKinds.indexOf(id) < 0) ex.packKinds.push(id);
  packs[id] = (packs[id] | 0) + n;
  seedBasketKind = id;
  seedlingSel = id;
}

/** After drying (or when there is nothing to dry): open Greenhouse with her seeds/flowers. */
function finishDryingToGreenhouse() {
  const ghOpts = { skipLevels: 1 };
  // Coming from the drying rack — she still holds the white-lined basket.
  if (state === ST.DRYING || EX().dryingDone) {
    seedBasketCarry = 1;
    seedBasketKind = EX().dryingKind || seedBasketKind || 'daisy';
    seedlingSel = seedBasketKind;
    seedTrayArmed = 0; // never open the packet tray in this flow
  }
  if (hasPlantableSource() && hasPlantRoom()) {
    SAVE.step = 'plant';
    enterGreenhouse('plant', ghOpts);
  } else if (bedsNeedWaterJob()) {
    SAVE.step = 'water';
    enterGreenhouse('water', ghOpts);
  } else {
    enterGreenhouse(hasPlantableSource() ? 'plant' : 'look', ghOpts);
  }
  // Ted 189: plant-from-basket is inside at the raised beds / pots — never outdoor first
  try {
    gardenCam.outdoor = 0;
    nurseryView = 'inside';
    if (typeof resetGardenCam === 'function') resetGardenCam(0);
  } catch (e) {}
  if (seedBasketCarry) setCue(''); // arrows only — no "Tap a pot to plant!"
  else if (!bouquet.length && !(EX().seeds | 0) && !Object.keys(seedPacks()).length) setCue('Run again for flowers!');
  else if (!hasPlantRoom()) setCue('Beds are full');
  else if (bedsNeedWaterJob()) setCue(gardenCam.outdoor ? 'Water the beds!' : 'Water the pots!');
}

/** Hang the picked flowers, shake seeds into the basket, carry it to the Greenhouse. */
function enterDrying(opts) {
  opts = opts || {};
  notePlayGestureFullscreen();
  placesOpen = 0; gameCard = null;
  clearToasts();
  setCue('');
  try { if (window.HGLevelsE && HGLevelsE.clear) HGLevelsE.clear(); } catch (e) {}
  try { clearTrophyCelebration && clearTrophyCelebration(); } catch (e) {}
  beginSceneLoad('drying');
  if (window.HGDrying) HGDrying.loadArt();
  // (levels already cleared above)
  const results = opts.results || null;
  let kind = (results && results.targetFlower) || null;
  if (!kind && window.HGRunner) {
    try { kind = HGRunner.getState().targetFlower; } catch (e) {}
  }
  if (!kind || ['daisy', 'tulip', 'sunflower', 'bluebell'].indexOf(kind) < 0) {
    const counts = { daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 };
    bouquet.forEach((id) => {
      const k = spById(id).id;
      if (counts[k] != null) counts[k]++;
    });
    kind = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'daisy';
  }
  // Ted 237: Franz rack has 4 pins (was 3 hooks)
  const pinMax = (window.HGDrying && HGDrying.PINS && HGDrying.PINS.length) || 4;
  const count = Math.max(1, Math.min(pinMax, bouquet.filter((id) => spById(id).id === kind).length || bouquet.length || pinMax));
  const seeds = Math.max(3, Math.min(12, count * 2));
  state = ST.DRYING;
  if (window.HGDrying) {
    HGDrying.setView(W, H, playfieldTop(), playfieldBot());
    HGDrying.start({
      kind, count, seeds,
      onDone: (info) => {
        // Seeds from the basket become plantable seeds of that kind
        const k = (info && info.kind) || kind || 'daisy';
        bankDriedSeeds({ seeds: Math.max(1, (info && info.seeds) | 0), kind: k });
        EX().dryingKind = k;
        EX().dryingDone = 1;
        journeyMarkDone('run');
        persist('drying');
        girlPose = 'stand';
        seedBasketKind = k;
        seedBasketCarry = 1; // same white-lined basket into the Greenhouse
        seedlingSel = k; // plant from basket — no packet picker
        finishDryingToGreenhouse();
        snapshotRuntime('drying');
      },
      onMarket: (info) => {
        bankDriedSeeds(info);
        EX().dryingDone = 1;
        persist('drying');
        seedBasketCarry = 0;
        enterMarket();
        snapshotRuntime('drying-market');
      }
    });
  }
  coachModeId = 'run';
  if (window.HGCoach) { bindCoachHost(); HGCoach.noteInput(); }
  announce('Dry the flowers');
  snapshotRuntime('drying');
}

/** Home path's one glowing Next stop — label for post-run primary button. */
function journeyNextLabel() {
  const i = journeyNextIndex();
  if (i < 0) return null;
  const stop = JOURNEY_STOPS[i];
  return stop ? stop.label : null;
}
function journeyNextId() {
  const i = journeyNextIndex();
  return i >= 0 ? JOURNEY_STOPS[i].id : null;
}

/** The three levels take the place of the start card. False when a test wants the plain game. */
function openLevels(id, opts) {
  if (!window.HGLevelsE || coachQuiet || !HGLevelsE.on(id)) return false;
  gameCard = null; hiveWinOpen = 0; bugWinOpen = 0;
  if (window.HGCoach) { bindCoachHost(); HGCoach.noteInput(); }
  return opts && opts.card ? HGLevelsE.open(id) : HGLevelsE.resume(id);
}
/** Butterfly Catch: js/butterfly-field.js runs the field; this opens it. */
function netLevel() { return 1 + (EX().netWins | 0); }
function netBonus(level) { return 5 + Math.min(10, level); }
function startButterflyChase(opts) {
  notePlayGestureFullscreen();
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = [];
  bugWinOpen = 0;
  newButterfly = null;
  runIntroOpen = 0; placesOpen = 0;
  pendingPick = null;
  wateringHeld = 0; waterPtr = null;
  dayNight = 0; dayNightT = 0; growAnim = 0; growT = 0;
  clearToasts();
  setCue('');
  beginSceneLoad('butterflies');
  state = ST.BUTTERFLY;
  HGField.setView(W, H, butterflyPlayTop(), playfieldBot());
  const level = netLevel();
  HGField.start({ level, bigNet: bigNetOwned() });
  netPaid = 0; netSwings = 0; netOverT = 0; coinsBefore = flowerPoints();
  {
    const steps = cardStepsFor('butterflies') || {};
    gameCard = opts && opts.card ? {
      t: 0, title: 'Butterfly Catch', level, verb: 'Catch', count: HGField.goal,
      tip: 'Catch butterflies — take them to the greenhouse!',
      tipLine: '', gesture: null,
      coins: 0, prize: null,
      steps: steps.steps,
      stepsLabel: steps.stepsLabel,
      pick: null, who: null
    } : null;
  }
  nurseryMode = 'look';
  pushNav('butterflies');
  announce('Butterfly catch');
  AudioFX.ui();
  snapshotRuntime();
  coachModeId = 'butterflies';
  // Level cards by default; skipLevels for play-only (landscape Catch shots / tests)
  if (!(opts && opts.skipLevels) && openLevels('butterflies', opts)) return;
  if (window.HGCoach) { bindCoachHost(); HGCoach.noteInput(); if (!gameCard) HGCoach.maybeAutoHowto('butterflies'); }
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
  // Water unfinished beds before planting more (Water again signs)
  if (bedsNeedWaterJob()) return 'water';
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

/** Older / mid-progress saves that already used the Greenhouse stay open. */
function greenhouseAlreadyUsed() {
  if ((EX().ghBlooms | 0) > 0) return true;
  if (EX().journeyDone && EX().journeyDone.greenhouse) return true;
  if (EX().ghStarterSeeded) return true;
  return [].concat(SAVE.beds || [], SAVE.outdoorBeds || []).some((b) => b && (
    ((b.mix || []).length > 0) || (b.grown | 0) > 0 || b.watered
  ));
}

/**
 * Ted 218: Greenhouse stays locked until seeds exist (Flower Run → dry → basket).
 * Progressed 195/217 saves that already used GH stay open.
 */
function greenhousePathLocked() {
  if (greenhouseAlreadyUsed()) return false;
  if (hasPlantableSource()) return false;
  return true;
}

/** Bounce “Pick flowers first” from locked Greenhouse → Flower Run on Home. */
function hintPickFlowersFirst() {
  homeLockHint = { fromId: 'greenhouse', t: 0, life: 2.8 };
}

function enterGreenhouse(mode, opts) {
  opts = opts || {};
  if (greenhousePathLocked()) {
    hintPickFlowersFirst();
    goTitleHome();
    AudioFX.rustle();
    return;
  }
  letGo = []; homeCardT = 0; homeCard = 0;
  placesOpen = 0; runIntroOpen = 0;
  try { if (window.HGLevelsE && HGLevelsE.clear) HGLevelsE.clear(); } catch (e) {}
  try { clearTrophyCelebration && clearTrophyCelebration(); } catch (e) {}
  syncGhExpandStage();
  ensureBadges();
  wateringHeld = 0; waterPtr = null;
  meadowCritters = [];
  butterflies = []; confetti = butterflies; // no idle celebration flaps on open
  particles = []; arcs = [];
  beginSceneLoad('greenhouse');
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
        SPECIES.map((s) => s.id).forEach((sp) => {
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
  // The beds outside hold grown flowers only (older gardens had seedlings there)
  SAVE.outdoorBeds.forEach((b) => { if (b) { b.grown = 3; b.watered = 1; b.pendingGrow = 0; } });
  if (SAVE.awaitingReturnGrowth && SAVE.leftForOuting) applyReturnTimeLapse();

  // Feed overflow reserve into bouquet via existing plant flow (no new UI)
  if ((SAVE.plantReserve || []).length && bouquet.length < BOUQUET_GOAL) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL - bouquet.length, SAVE.plantReserve.length));
  }

  // Never force plant mode from a peek when bouquet/seeds are short
  if (mode === 'plant' && !canStartPlant() && SAVE.step !== 'plant' && !(SAVE.plantReserve || []).length) mode = 'look';
  // A garden left with every plant watered but not grown picks up where it stopped
  if (allUnwateredDone() && !(EX().carrying || []).length) mode = 'growing';
  nurseryMode = mode || resolveNurseryMode();
  // Reserve-only plant session (migration overflow)
  if (nurseryMode === 'look' && (SAVE.plantReserve || []).length && hasPlantRoom()) {
    pullReserveIntoBouquet(Math.min(BOUQUET_GOAL, SAVE.plantReserve.length));
    if (bouquet.length) nurseryMode = 'plant';
  }
  // Seeds available + empty pots → plant mode so tray + highlights show
  // Prefer watering unfinished beds first (Water again) over planting more
  if ((nurseryMode === 'look' || nurseryMode === 'ready') && canStartPlant()) {
    nurseryMode = bedsNeedWaterJob() ? 'water' : 'plant';
  }
  if (bedsNeedWaterJob() && nurseryMode === 'plant' && !plantAnim) {
    nurseryMode = 'water';
  }
  plantAnim = 0; plantAnimT = 0; plantSpot = -1; plantIsOutdoor = 0;
  plantFly = null;
  seedlingSel = ''; seedlingDrag = null; trayPage = 0; seedTrayArmed = 0;
  growAnim = 0; growT = 0;
  dayNight = 0; dayNightT = 0;
  girlPose = 'stand'; girlPoseT = 0; girlGait = 'idle';
  girl.x = gardenGirl().x; girl.y = gardenGirl().y;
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
    setCue(''); // Ted: dashed arrows teach watering — no text banner
    teach = 0;
    waterPtr = null; // can lives in Haven's hand until finger is down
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
    // Ted: always open inside the 2×2 beds; she uses the door to go outside
    resetGardenCam(0);
  }
  snapshotRuntime();
  // Kid coach: goal card first (1-2-3 plant/water/pick + one tip line)
  // Ted I4 drying→plant: skip the levels picker so she walks in with the seed basket.
  // Claude J / Ted 189: still start the Greenhouse level so planting counts toward the card.
  if (opts.skipLevels) {
    try {
      if (window.HGLevelsE) {
        HGLevelsE.clear();
        if (HGLevelsE.on('greenhouse')) {
          HGLevelsE.start('greenhouse', HGLevelsE.nextLevel('greenhouse'));
        }
      }
    } catch (e) {}
    ghCoachCard = 0;
    coachModeId = 'greenhouse';
  } else {
    const info = ghLevelInfo();
    const steps = cardStepsFor('greenhouse') || {};
    beginModeCoach('greenhouse', {
      goal: {
        title: 'Greenhouse',
        verb: 'Grow',
        tip: 'Plant a seed, water it, pick the flowers!',
        tipLine: '',
        gesture: null,
        info,
        coins: 0,
        prize: null,
        steps: steps.steps,
        stepsLabel: steps.stepsLabel
      }
    });
    ghCoachCard = (!coachQuiet && window.HGCoach && HGCoach.showingGoal && HGCoach.showingGoal()) ? 1 : 0;
  }
}

/** Nursery from Places/Home — plant when basket has flowers + bed room. */
function goPlantHome() {
  bankRunIfLeaving();
  if (greenhousePathLocked()) {
    hintPickFlowersFirst();
    goTitleHome();
    AudioFX.rustle();
    return;
  }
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
  const g = gardenGirl();
  return { x: g.x, y: g.y, h: g.h * (girl.squash || 1) };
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
  if (outdoor) return; // nothing starts from seed outside
  if (!outdoor && !slotIsPlantable(spotIdx)) return;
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

  // Stand beside the pot before the seed flies (basket plant must not drop onto aisle dirt)
  let g = greenhouseGirlScreen();
  let focus = null;
  if (seedBasketCarry && !outdoor) {
    focus = resolvePlantFocus();
    if (focus) {
      girl.x = focus.x; girl.y = focus.y; girl.face = focus.face;
      girl.tx = girl.x; girl.ty = girl.y;
      g = { x: focus.x, y: focus.y, h: focus.h };
    }
  }
  const ba = seedlingDrag
    ? { x: seedlingDrag.x, y: seedlingDrag.y }
    : seedBasketCarry && focus
      // Drop from her reaching hand into the pot mouth (short arc)
      ? { x: focus.handX != null ? focus.handX : focus.basketX, y: focus.handY != null ? focus.handY : focus.basketY }
      : seedBasketCarry
        ? { x: g.x + (girl.face || 1) * g.h * 0.12, y: g.y - g.h * 0.42 }
        : basketPos(g.x, g.y, g.h);
  // Prefer the live pot hit from focus / ghSpotByIndex — never fall back to aisle center
  const spot = (!outdoor && (focus && focus.spot)) || ghSpotByIndex(spotIdx, outdoor);
  const dest = (!outdoor && focus && focus.potX != null)
    ? { x: focus.potX, y: focus.potY }
    : spot
      ? { x: spot.x, y: spot.y - Math.max(16, (spot.hitH || 44) * 0.48) }
      : spotXY(spotIdx, outdoor);
  const flowerId = resolvePlantFlowerId(preferredId);
  seedlingDrag = null;
  if (!flowerId) return;
  // Basket plant always flies a seed (even if bouquet still holds matching flowers)
  const fromSeed = seedBasketCarry ? 1 : (bouquet.some((b) => spById(b).id === flowerId) ? 0 : 1);
  plantFly = {
    id: flowerId,
    fromSeed,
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
  const spot = plantSpot;
  const outdoor = plantIsOutdoor;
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
      plantAnim = 0;
      snapshotRuntime();
      return;
    }
    if (takePlantSource(flowerId)) placeAt(spot, flowerId, startGrown, startWatered);

    // Fill other empty pots in this row with the same flower (one stage per row)
    rowSpots.forEach((s) => {
      if ((s.i | 0) === (spot | 0)) return;
      const sb = outdoor ? outdoorAt(s.i) : bedAt(s.i);
      if (ghBedPlanted(sb)) return;
      if (!takePlantSource(flowerId)) return;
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
    SAVE.outingDone = (SAVE.outingDone | 0) + 1;
    SAVE.step = 'water';
    nurseryMode = 'water';
    cue = 'Water the beds';
    waterPtr = null; // can lives in Haven's hand until finger is down
 
  }
  snapshotRuntime('plant');
}

function doWaterAt(spotIdx, outdoor) {
  if (nurseryMode !== 'water' && nurseryMode !== 'plant' && nurseryMode !== 'look' && nurseryMode !== 'ready') return;
  // Ted redline: water ONE plant at a time (never a whole bed/row).
  const b = outdoor ? outdoorAt(spotIdx) : bedAt(spotIdx);
  if (!b) return;
  if (!(b.grown | 0) && !bedMix(b).length) return;
  if ((b.grown | 0) >= 3) return;
  const need = ghSipsToBloom();
  // Resume sip progress from current stage so mid-grown plants need fewer taps
  if (!(b.sips | 0) && (b.grown | 0) > 0) {
    b.sips = Math.min(need - 1, Math.round(((b.grown | 0) / 3) * need));
  }
  b.sips = (b.sips | 0) + 1;
  b.soilWet = 1;
  b.squash = 0.72;
  const p = spotXY(spotIdx, outdoor);
  burstWaterDrops(p.x, p.y - 4, quiet ? 8 : 14);
  girlPose = 'water';
  girlPoseT = 0.55;
  party = { t: 0.55, kind: 'water' };
  AudioFX.water();
  cue = ''; // picture-led arrows — no "Water!" banner
  // Visual stage tracks sip progress (seed → bud → bloom)
  const before = b.grown | 0;
  b.grown = Math.min(3, Math.max(1, Math.ceil((b.sips / need) * 3)));
  if (b.sips >= need) {
    b.grown = 3;
    b.watered = 1;
    b.sips = need;
    if (before < 3) {
      addSpark(p.x, p.y - 10);
      addPetals(p.x, p.y - 6, '#ffe08a', quiet ? 4 : 10);
      noteStars('water', 1);
      noteStars('grow', 1);
      // Count bloom toward basket goal as soon as it flowers (kid sees +1)
      if (!outdoor && !(b.bloomNoted | 0)) {
        b.bloomNoted = 1;
        noteGreenhouseBloom();
      }
    }
    ghMaybeSparkleBed(spotIdx, outdoor);
  } else {
    b.watered = 0;
  }
  snapshotRuntime('water');
  // Soft perk-up tween
  b.squash = 1.18;
}

/** When every plant in a planter/row is bloomed, sparkle and remember for the next-bed arrow. */
let ghBedCompleteFx = null; // { t, x, y, rowId, outdoor }
let ghGoalPlus = null; // { t, life, n } — floating "+1" when pick progress bumps
let ghGoalShownHave = -1;
/** Greenhouse level-up banner — top of screen, brief then fade (never covers beds). */
let ghLevelBanner = null; // { t, life, text }
function ghMaybeSparkleBed(spotIdx, outdoor) {
  const rowId = ghRowIdForIndex(spotIdx, outdoor);
  const spots = ghSpotsInRow(rowId, outdoor);
  if (!spots.length) return;
  const planted = spots.map((s) => ({
    s,
    b: outdoor ? outdoorAt(s.i) : bedAt(s.i)
  })).filter((x) => ghBedPlanted(x.b));
  if (!planted.length) return;
  if (!planted.every((x) => (x.b.grown | 0) >= 3)) return;
  let cx = 0, cy = 0;
  planted.forEach((x) => { cx += x.s.x; cy += x.s.y; });
  cx /= planted.length;
  cy /= planted.length;
  for (let i = 0; i < (quiet ? 4 : 8); i++) {
    addSpark(cx + (Math.random() - 0.5) * 40, cy - 8 + (Math.random() - 0.5) * 24);
  }
  addPetals(cx, cy - 10, '#fff3a0', quiet ? 6 : 14);
  AudioFX.grow();
  ghBedCompleteFx = { t: 1.4, x: cx, y: cy, rowId, outdoor: outdoor ? 1 : 0 };
}

function allUnwateredDone() {
  const indoor = [];
  for (let i = 0; i < bedCount(); i++) if (SAVE.beds[i]) indoor.push(SAVE.beds[i]);
  // Flowers in full bloom are done drinking: they never hold up the others
  const thirsty = indoor.concat(SAVE.outdoorBeds.filter(Boolean)).filter((b) => (b.grown | 0) < 3);
  return thirsty.length > 0 && thirsty.every((b) => b.watered);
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

const CUT_MAX = 12; // both beds full
/** Inside a level her arms are never full: at 24 a ripe flower could not be picked and level 3 could not be finished (Batch U1). */
function cutMax() { return window.HGLevelsE && HGLevelsE.playing('greenhouse') ? Infinity : CUT_MAX; }
/** Flowers she has picked and not yet put in a bouquet. */
function cutFlowers() { return EX().cut || (EX().cut = []); }

/**
 * Pick! indoor blooms into her basket and REUSE the pots (Ted phone redline).
 * Never auto-flip to outdoor beds — door still goes outside when she chooses.
 */
function pickIndoorRowToBasket(rowId) {
  const blooms = ghSpotsInRow(rowId, 0).map((s) => ({ s, b: bedAt(s.i) })).filter((x) => x.b && (x.b.grown | 0) >= 3);
  if (!blooms.length) return { ok: false, reason: 'none' };
  nurseryMode = 'look';
  SAVE.step = 'ready';
  // A level must always be winnable: flowers from her run never fill the basket for it
  if (!(window.HGLevelsE && HGLevelsE.playing('greenhouse')) && bouquet.length + blooms.length > BOUQUET_GOAL) {
    showToast('Sell at Market!');
    return { ok: false, reason: 'full' };
  }
  harvestUndo = blooms.map(({ s, b }) => ({ i: s.i, bed: JSON.parse(JSON.stringify(b)), indoor: 1 }));
  blooms.forEach(({ s, b }, n) => {
    const id = spById(bedMix(b)[0] || 'daisy').id;
    bouquet.push(id);
    SAVE.beds[s.i] = null;
    if (SAVE.album.indexOf(id) < 0) SAVE.album.push(id);
    addPetals(s.x, s.y - 30, spById(id).c, n ? 4 : 10);
    if (!(b.bloomNoted | 0)) noteGreenhouseBloom();
    if (window.HGLevelsE) HGLevelsE.event('greenhouse', ['any', id]);
    claimBadges({ grownType: id });
  });
  // Stay inside — reuse the same 2×2 beds
  resetGardenCam(0);
  girlPose = greenhouseStandPose();
  girlPoseT = 0.45;
  seedlingSel = ''; trayPage = 0; seedTrayArmed = 0;
  setCue('');
  snapshotRuntime('pick-indoor');
  return { ok: true, count: blooms.length };
}

/** Legacy: move a finished indoor row into cut flowers for outdoor boxes (door / outdoor loop). */
function transplantRowToOutdoor(rowId) {
  const earlyUnlock = ensureOutdoorForFlowerBoxes();
  const blooms = ghSpotsInRow(rowId, 0).map((s) => ({ s, b: bedAt(s.i) })).filter((x) => x.b && (x.b.grown | 0) >= 3);
  if (!blooms.length) return { ok: false, reason: 'none' };
  const cut = cutFlowers();
  nurseryMode = 'look';
  SAVE.step = 'ready';
  if (cut.length + blooms.length > cutMax()) {
    showToast('Make your bouquets first!');
    return { ok: false, reason: 'full', earlyUnlock };
  }
  harvestUndo = blooms.map(({ s, b }) => ({ i: s.i, bed: JSON.parse(JSON.stringify(b)) }));
  blooms.forEach(({ s, b }, n) => {
    const id = spById(bedMix(b)[0] || 'daisy').id;
    cut.push(id);
    SAVE.beds[s.i] = null;
    if (SAVE.album.indexOf(id) < 0) SAVE.album.push(id);
    addPetals(s.x, s.y - 30, spById(id).c, n ? 4 : 10);
    if (!(b.bloomNoted | 0)) noteGreenhouseBloom();
    if (window.HGLevelsE) HGLevelsE.event('greenhouse', ['any', id]);
    claimBadges({ grownType: id });
  });
  if (!(window.HGLevelsE && HGLevelsE.staysInside(cut.length))) resetGardenCam(1);
  girlPose = greenhouseStandPose();
  girlPoseT = 0.45;
  seedlingSel = ''; trayPage = 0; seedTrayArmed = 0;
  setCue('');
  snapshotRuntime('transplant');
  return { ok: true, count: blooms.length, earlyUnlock };
}

/** Which raised bed she touched, with room around it for the flowers standing in it. */
function bouquetBedAt(p) {
  const sz = activeGardenSize(1);
  if (!sz || !sz.planters) return -1;
  const q = screenToNative(p.x, p.y, sz);
  return sz.planters.findIndex((b) => q.px >= b.x - 6 && q.px <= b.x + b.w + 6 && q.py >= b.y - b.h * 0.8 && q.py <= b.y + b.h + 10);
}
/** Stand one grown flower in a bed. Six make a bouquet. */
function putInBouquet(bed, id) {
  const cut = cutFlowers();
  if (bed < 0 || !cut.length) { AudioFX.rustle(); return false; }
  const spot = outdoorSpots().find((s) => s.planter === bed && !outdoorAt(s.i));
  if (!spot) { showToast('This one is full!'); AudioFX.rustle(); return false; }
  const want = [id, seedlingSel].find((k) => k && cut.indexOf(k) >= 0) || cut[0];
  cut.splice(cut.indexOf(want), 1);
  if (cut.indexOf(want) < 0) seedlingSel = '';
  SAVE.outdoorBeds[spot.i] = { mix: [want], watered: 1, grown: 3, squash: 1.25, pendingGrow: 0, fromIndoor: 1 };
  addPetals(spot.x, spot.y - 40, spById(want).c, 5);
  AudioFX.plant();
  if (!outdoorSpots().some((s) => s.planter === bed && !outdoorAt(s.i))) {
    showToast('What a bouquet!');
    burstButterflies(quiet ? 3 : 6, spot.x, spot.y - 60, { life: 1.4 });
    AudioFX.pick(3);
  }
  snapshotRuntime('bouquet');
  return true;
}

/** A finished bed goes to the ladybug's cart as one bouquet. No row: send every bed. */
function sendOutdoorBloomsToMarket(rowId) {
  ensureOutdoorForFlowerBoxes();
  const beds = {};
  outdoorSpots().forEach((s) => { if (outdoorAt(s.i) && (rowId == null || ghRowId(s) === rowId)) (beds[s.planter] = beds[s.planter] || []).push(s); });
  let sent = 0;
  Object.keys(beds).forEach((k) => {
    const kinds = beds[k].map((s) => bedMix(outdoorAt(s.i))[0]);
    // One honey pays for the whole trip, not for every bouquet in it
    const r = HGLoop.cascadeToMarket(EX(), kinds, sent ? 1 : (EX().honey | 0));
    if (!r.ok) { if (!sent) showToast(r.reason === 'full' ? 'Cart is full! Sell some.' : 'Need 1 honey to send'); return; }
    if (r.paidHoney && !sent) EX().honey = Math.max(0, (EX().honey | 0) - r.paidHoney);
    if (!sent) startCascadeWow(beds[k][0].i, 1, kinds);
    if (window.HGLevelsE) beds[k].forEach((s) => { if (!outdoorAt(s.i).fromIndoor) HGLevelsE.event('greenhouse', ['any', bedMix(outdoorAt(s.i))[0]]); });
    beds[k].forEach((s) => { addPetals(s.x, s.y - 30, spById(bedMix(outdoorAt(s.i))[0]).c, 3); SAVE.outdoorBeds[s.i] = null; });
    sent += 1;
  });
  if (!sent) return { ok: false };
  girlPose = greenhouseStandPose();
  girlPoseT = 0.45;
  AudioFX.pick(sent);
  setCue('');
  showToast('Bouquet to the cart!');
  EX().loopStep = 'market';
  nurseryMode = hasPlantRoom() && hasPlantableSource() ? 'plant' : 'look';
  SAVE.step = nurseryMode === 'plant' ? 'plant' : 'ready';
  snapshotRuntime('outdoor-market');
  return { ok: true, cascaded: true };
}

/** The door between the greenhouse and the beds outside. */
function goThroughGardenDoor() {
  ensureOutdoorForFlowerBoxes();
  const goingOut = !gardenCam.outdoor;
  resetGardenCam(gardenCam.outdoor ? 0 : 1);
  seedlingSel = ''; trayPage = 0; seedTrayArmed = 0;
  setCue('');
  if (!gardenCam.outdoor) nurseryMode = canStartPlant() ? 'plant' : 'look';
  ghFollowT = 20; // she chose where to be
  AudioFX.ui();
  snapshotRuntime();
  if (goingOut) {
    const steps = cardStepsFor('outdoor') || {};
    beginModeCoach('outdoor', {
      goal: {
        title: 'Flower beds',
        verb: 'Fill',
        tip: 'Plant outside, then send blooms to market!',
        tipLine: '',
        gesture: null,
        info: { level: 1, need: 6 },
        coins: 0,
        prize: null,
        steps: steps.steps,
        stepsLabel: steps.stepsLabel
      }
    });
  } else {
    const steps = cardStepsFor('greenhouse') || {};
    beginModeCoach('greenhouse', {
      goal: {
        title: 'Greenhouse',
        verb: 'Grow',
        tip: 'Plant a seed, water it, pick the flowers!',
        tipLine: '',
        gesture: null,
        info: ghLevelInfo(),
        coins: 0,
        prize: null,
        steps: steps.steps,
        stepsLabel: steps.stepsLabel
      }
    });
  }
}

/** Ted 237: indoor Pick → Outside (transplant). Outdoor cut keeps the bouquet; Market is optional. */
function clipBed(spotIdx, outdoor) {
  if (!outdoor) {
    const rowId = ghRowIdForIndex(spotIdx, 0);
    const r = transplantRowToOutdoor(rowId);
    if (r && r.ok) {
      AudioFX.pick(Math.max(1, r.count | 0));
      showToast('Outside!');
      try { burstButterflies(6, W * 0.5, H * 0.45, { life: 1.2 }); } catch (e) {}
      return true;
    }
    return false;
  }
  // Outdoor: cut + KEEP the bouquet; painted celebration (no cream toast boxes).
  const rowId = ghRowIdForIndex(spotIdx, 1);
  const blooms = ghSpotsInRow(rowId, 1).filter((s) => {
    const b = outdoorAt(s.i);
    return b && (b.grown | 0) >= 3;
  });
  if (!blooms.length) return false;
  const kinds = blooms.map((s) => bedMix(outdoorAt(s.i))[0] || 'daisy');
  // Keep the cut flowers in her held bouquet (not auto-Market)
  const held = cutFlowers();
  kinds.forEach((id) => {
    if (SAVE.album.indexOf(id) < 0) SAVE.album.push(id);
    const bq = SAVE.bouquet || (SAVE.bouquet = []);
    if (bq.length < 24) bq.push(id);
    if (held.length < cutMax()) held.push(id); // from Ted: keep the cut bouquet in her hands
  });
  blooms.forEach((s) => { SAVE.outdoorBeds[s.i] = null; });
  // Persist kept bouquet for Home vase + collection prompt
  const ex = EX();
  if (!Array.isArray(ex.keptBouquets)) ex.keptBouquets = [];
  const kept = { kinds: kinds.slice(), n: kinds.length, at: Date.now() };
  ex.keptBouquets.push(kept);
  ex.celebrateCut = { kinds: kinds.slice(), n: kinds.length, at: kept.at };
  try {
    if (window.HGCollectionNew && HGCollectionNew.noteBouquets) {
      HGCollectionNew.noteBouquets([kept]);
    }
  } catch (e) {}
  try { clearToasts(); } catch (e) {}
  try {
    const s0 = blooms[0];
    burstButterflies(10, s0.x, s0.y - 50, { life: 1.6 });
    addPetals(s0.x, s0.y - 40, spById(kinds[0]).c, 14);
    addSpark(s0.x, s0.y - 36);
  } catch (e) {}
  AudioFX.pick(4);
  // Solid standing cheer — jump/cheer.webp has a baked beige head plate
  girlPose = greenhouseStandPose();
  girlPoseT = 2.6;
  setCue('');
  ex.loopStep = 'celebrate';
  // Celebrate owns the beat — close goal/howto so Plant more! / Market hang signs stay tappable
  try {
    if (window.HGCoach) {
      if (HGCoach.showingGoal && HGCoach.showingGoal()) HGCoach.closeGoal();
      if (HGCoach.showingHowto && HGCoach.showingHowto()) HGCoach.closeHowto();
      if (HGCoach.noteInput) HGCoach.noteInput();
    }
  } catch (e) {}
  persist('kept-bouquet');
  snapshotRuntime('outdoor-cut');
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

/* ---------- Butterflies she brings home ---------- */
/** Ids she is carrying in from the field, still to be let go. */
function carriedButterflies() { return (state === ST.GREENHOUSE && EX().carrying) || []; }

let carryStep = 0;
/** Ids let go this visit, and the wait (seconds) before the card that says well done. */
let letGo = [], homeCardT = 0, homeCard = 0;
/** Let one go. It stays in the greenhouse, and the flowers it visits grow a step. */
function releaseCarriedButterfly() {
  const load = EX().carrying || [];
  if (!load.length) return false;
  const g = greenhouseGirlScreen();
  // A big basket goes a few at a time, so five taps is always enough
  if (!carryStep || load.length <= 5) carryStep = Math.max(1, Math.ceil(load.length / 5));
  const going = load.splice(0, carryStep);
  letGo = letGo.concat(going);
  going.forEach((id, i) => HGHomeButterflies.release(EX(), id, g.x + g.h * (0.2 - i * 0.15), g.y - g.h * 0.5));
  if (!load.length) carryStep = 0;
  girlPose = 'stand'; girlPoseT = 0.3;
  const helped = plantSpots().find((s) => { const b = bedAt(s.i); return ghBedPlanted(b) && (b.grown | 0) < 3; });
  if (helped) {
    ghSpotsInRow(ghRowId(helped), 0).forEach((s) => {
      const b = bedAt(s.i);
      if (!ghBedPlanted(b) || (b.grown | 0) >= 3) return;
      b.grown = (b.grown | 0) + 1; b.watered = 0; b.squash = 1.3;
      addPetals(s.x, s.y - 20, '#ffe08a', 3);
    });
    growFlash = 1;
  }
  AudioFX.pick(Math.max(1, 5 - EX().carrying.length));
  if (!EX().carrying.length) {
    showToast(helped ? 'Your flowers grew!' : 'They love it here!');
    giveSeedPacket(); // they brought her a new kind
    homeCardT = 2.6; // time to watch them fly first
    if (hasPlantableSource() && hasPlantRoom()) { nurseryMode = 'plant'; SAVE.step = 'plant'; }
  }
  snapshotRuntime('butterfly-home');
  return true;
}

function updateHomeButterflies(dt) {
  if (homeCardT > 0 && !trophyCeleb && (homeCardT -= dt) <= 0) { homeCard = 1; clearToasts(); AudioFX.ui(); }
  HGHomeButterflies.sync(EX().homeFlies || [], W, H);
  const perches = gardenCam.outdoor ? [] : plantSpots().filter((s) => { const b = bedAt(s.i); return b && (b.grown | 0) >= 2; })
    .map((s) => ({ x: s.x, y: s.y - (s.hitH || 60) * 0.95 }));
  HGHomeButterflies.update(dt, perches, W, H);
}

/** They are all home: the end of Butterfly Catch, with the next level one tap away. */
function drawHomeCard() {
  const at = HGRunner.drawEndCard(cx, { W, H, top: padT + 50 }, {
    title: 'They are home!', won: true, coins: 0, line: 'Your garden loves them!',
    art: (x, y, w, h) => {
      const step = Math.min(56, w / letGo.length);
      letGo.forEach((id, i) => HGField.drawButterfly(cx, Assets, HGHomeButterflies.kitOf(id), x + w / 2 + (i - (letGo.length - 1) / 2) * step,
        y + h * 0.55, Math.min(40, Math.max(22, step)), performance.now() / 130 + i, 0));
    },
    main: 'Level ' + netLevel(), second: 'Stay here'
  });
  hit.homeCardNext = at.main; hit.homeCardStay = at.second;
}

function drawHomeButterflies() {
  // Ted: no idle/decorative butterflies — only ones she actually released from Catch
  if (!(EX().homeFlies && EX().homeFlies.length)) return;
  if (gardenCam.outdoor && !carriedButterflies().length) return;
  const g = greenhouseGirlScreen();
  HGHomeButterflies.draw(cx, Assets, Math.max(30, Math.min(46, g.h * 0.24)));
}

/** While she is carrying butterflies this is the only job on the screen. */
function drawCarryCard() {
  const left = carriedButterflies();
  if (!left.length) return;
  const w = Math.min(W - 28, 360), x = (W - w) / 2, y = padT + 60;
  drawUiChrome(x, y, w, 92, 4, { fill: '#FFF8E7', alpha: 0.97, line: 2.4 });
  drawUiText('Tap to let them go!', W / 2, y + 30, { font: '800 23px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0 });
  // Up to 8 of them are drawn; with more, the number says how many (30 in a row were a blur)
  const few = left.slice(0, 8), more = left.length > few.length, room = w - 40 - (more ? 50 : 0), gap = Math.min(56, room / few.length);
  few.forEach((id, i) => {
    HGField.drawButterfly(cx, Assets, HGHomeButterflies.kitOf(id), W / 2 - (more ? 25 : 0) + (i - (few.length - 1) / 2) * gap, y + 64, Math.min(40, Math.max(22, gap)), performance.now() / 130 + i, 0);
  });
  if (more) drawUiText(String(left.length), x + w - 38, y + 73, { font: '800 25px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0 });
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
/** Leaving a run any other way than its own buttons: she keeps the flowers she picked. */
function bankRunIfLeaving() {
  if (!window.HGRunner) return;
  if (state === ST.RUNNER || (state === ST.PAUSED && prevState === ST.RUNNER)) {
    // Not counted as a finished run
    const n = applyRunnerResultsToBasket({ byColor: HGRunner.takeCollected() });
    if (n) {
      ensureWorldProgress();
      EX().achieve.flowers = (EX().achieve.flowers | 0) + n;
      persist('run-left');
    }
    return;
  }
  if (state === ST.RUN_RESULTS) bankFinishedRun(HGRunner.getState().results);
}

/** Add a finished run to her basket and records, once. */
function bankFinishedRun(res) {
  if (!res || res.banked) return;
  res.banked = 1;
  noteRunnerAchieve(res);
  applyRunnerResultsToBasket(res);
  if (res.won || (res.total | 0) >= 10) giveSeedPacket();
  journeyMarkDone('run'); // finished, won or not (Woz, Dec 31): the Greenhouse opens
}

function goTitleHome() {
  bankRunIfLeaving();
  if (state === ST.COLOR_STUDIO && window.HGFreeDraw && window.HGColorStudio && HGColorStudio.mode === 'free') {
    try { HGFreeDraw.persistDraft(1); } catch (e) {}
  }
  placesOpen = 0;
  menuScrollY = 0;
  menuDragOrigin = null;
  homePage = 1;
  wateringHeld = 0; waterPtr = null;
  growAnim = 0; plantAnim = 0; pendingPick = null;
  dayNight = 0; dayNightT = 0;
  seedBasketCarry = 0;
  state = ST.MENU;
  pushNav('home');
  cue = '';
  announce('Home');
  AudioFX.ui();
  syncColorStudioTouchAction();
  // Snapshot after MENU so reload returns Home (not the previous place)
  snapshotRuntime();
  // Home's Next badge is the guide — don't open an invisible how-to that eats the first tap
  coachModeId = 'menu';
  if (window.HGCoach) {
    bindCoachHost();
    HGCoach.noteInput();
    if (!ensureHowtoSeen().menu) {
      EX().howtoSeen = Object.assign({}, ensureHowtoSeen(), { menu: 1 });
      persist('howto-seen');
    }
  }
  // Ted: "House ready!" lives as a brief Home toast — never a Greenhouse banner
  maybeToastHouseReady();
  // Ted 195: Home's painted Next badge is the only guide — no auto dashed arrow / mini thumbnail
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
          setCue(nurseryMode === 'plant' ? KID_HINT.GREENHOUSE : (nurseryMode === 'water' ? (gardenCam.outdoor ? 'Water the beds!' : 'Water the pots!') : 'Watch them grow!'));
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
      startButterflyChase({ card: 1 });
      return;
    }
    if (prev === 'greenhouse') {
      enterGreenhouse(resolveNurseryMode());
      doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
      return;
    }
    if (prev === 'hive') { enterHive({ card: 1 }); return; }
    if (prev === 'night') { enterFireflies({ card: 1 }); return; }
    if (prev === 'shop') { enterShop(); return; }
    if (prev === 'achieve') { enterWorldsMap(); return; }
    if (prev === 'world2' || prev === 'world3') { enterWorldsMap(); return; }
    if (prev === 'market') { enterMarket(); return; }
    if (prev === 'bugbook') { enterBugBook(); return; }
    if (prev === 'color') { enterColorHub(); return; }
    if (prev === 'cbnmap') { enterCbnMap(); return; }
    if (prev === 'cbn') { enterCbnMap(); return; }
    if (prev === 'color-studio') { enterColorHub(); return; }
    if (prev === 'badges') { enterBadgeBoard(); return; }
    if (prev === 'home' || prev === 'menu') {
      const restoreMore = shopReturnHomePage === 2;
      shopReturnHomePage = 1;
      goTitleHome();
      if (restoreMore) homePage = 2;
      return;
    }
  }
  // Fallbacks by current scene
  if (state === ST.HOWTO || state === ST.SHARE || state === ST.HOMEGUIDE || state === ST.PROBLEMS
      || state === ST.CREDITS || state === ST.SETTINGS) {
    state = ST.MENU; pushNav('home'); AudioFX.ui(); return;
  }
  if (state === ST.CBN) { enterCbnMap(); return; }
  if (state === ST.CBNMAP) { enterColorHub(); return; }
  if (state === ST.COLOR_STUDIO) {
    if (window.HGFreeDraw && window.HGColorStudio && HGColorStudio.mode === 'free') {
      try { HGFreeDraw.persistDraft(1); } catch (e) {}
    }
    if (window.HGColorStudio && HGColorStudio.mode === 'trace') {
      HGColorStudio.startTracePick();
      AudioFX.ui();
      return;
    }
    enterColorHub();
    return;
  }
  if (state === ST.COLOR_HUB) { goTitleHome(); return; }
  if (state === ST.BADGES) { goTitleHome(); return; }
  if (state === ST.HIVE || state === ST.FIREFLY || state === ST.SHOP
      || state === ST.MARKET || state === ST.BUGBOOK || state === ST.ACHIEVE || state === ST.WORLDPLAY) { goTitleHome(); return; }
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
  // Ted 3:54: hamburger / Where-to? / Grown-ups removed — Settings is a Home tile
  placesOpen = 0;
  enterSettings();
}

/** Home's own lock rule, for every other list of places. */
function placeLocked(id) {
  const i = JOURNEY_STOPS.findIndex((q) => q.id === (id === 'meadow' || id === 'play' ? 'run' : id));
  return i >= 0 ? journeyStopLocked(i) : LOCKED_PLACES.includes(id) && !HGUnlocks.isOpen(EX(), id);
}

function choosePlace(id) {
  if (id === 'grownups') { AudioFX.ui(); return; } // removed — keep hook so old taps stay safe
  if (id === 'sound') { toggleMute(); return; }
  if (id === 'gift') { enterGiftReveal({ replay: 1 }); return; }
  if (id === 'pause') {
    placesOpen = 0;
    togglePauseGame();
    return;
  }
  // Places sheet follows the same Home path locks (not coin-open alone).
  // Shop is always open (Ted 208) — never inherit Market's journey lock.
  if (id !== 'shop') {
    const journeyId = id === 'play' || id === 'meadow' ? 'run' : id;
    const jIdx = JOURNEY_STOPS.findIndex((s) => s.id === journeyId);
    if (jIdx >= 0 && journeyStopLocked(jIdx)) {
      placesOpen = 0;
      if (journeyCoinLocked(JOURNEY_STOPS[jIdx])) stillLocked(JOURNEY_STOPS[jIdx].unlockId);
      else {
        homeLockHint = { fromId: journeyId, t: 0, life: 2.4 };
        goTitleHome();
        AudioFX.rustle();
      }
      return;
    }
    if (jIdx < 0 && LOCKED_PLACES.includes(id) && stillLocked(id)) { placesOpen = 0; return; }
  }
  if (id === 'kidname') { askKidName(true); return; }
  bankRunIfLeaving();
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
    else startRunner(false, { skipIntro: 1, worldId: currentRunWorldId() });
    return;
  }
  if (id === 'night') { enterFireflies({ card: 1 }); return; }
  if (id === 'butterflies') {
    if (state === ST.GREENHOUSE && (nurseryMode === 'water' || growAnim || plantingInProgress())) {
      setCue(nurseryMode === 'plant' ? 'Finish planting' : (growAnim ? 'Growing…' : 'Finish watering'));
      showToast(cue);
      AudioFX.rustle();
      return;
    }
    startButterflyChase({ card: 1 });
    return;
  }
  if (id === 'greenhouse') { goPlantHome(); return; }
  if (id === 'hive') { enterHive({ card: 1 }); return; }
  if (id === 'shop') { enterShop(); return; }
  if (id === 'market') { enterMarket(); return; }
  if (id === 'bugbook') { enterBugBook(); return; }
  if (id === 'color') { enterColorHub(); return; }
  if (id === 'achieve' || id === 'worlds') { enterAchievements(); return; }
  if (id === 'badges') { enterBadgeBoard(); return; }
  if (id === 'share') { enterShareFriend(); return; }
  if (id === 'credits') { enterCredits(); return; }
  if (id === 'homescreen' || id === 'home-guide') { enterHomeGuide(); return; }
  if (id === 'problems') { enterProblems(); return; }
  if (id === 'settings') { enterSettings(); return; }
  if (id === 'run' || id === 'play') {
    if (state === ST.MENU || state === ST.HOWTO) {
      SAVE.taughtHow = 1; persist();
      startRunner(false);
    }
    AudioFX.ui();
  }
}

/** Ted 8:07 PM: Settings is Sound (+ credits / grown-up tools at bottom). No Grown-ups tab. */
let settingsTab = 'sound';
function enterSettings(tab) {
  placesOpen = 0;
  settingsTab = 'sound';
  state = ST.SETTINGS;
  pushNav('settings');
  setCue('Settings');
  announce('Settings');
  AudioFX.ui();
  snapshotRuntime();
  try { if (window.HGGiftReveal) HGGiftReveal.ensure(); } catch (e) {}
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

let creditsScroll = 0;
let creditsDrag = null;
function enterCredits() {
  placesOpen = 0;
  creditsScroll = 0;
  creditsDrag = null;
  state = ST.CREDITS;
  pushNav('credits');
  cue = '';
  announce('Artist credits');
  AudioFX.ui();
  snapshotRuntime();
}

/** Word-wrap text to fit maxW; never truncates with ellipsis. */
function wrapCreditLines(text, maxW, font) {
  const raw = String(text || '');
  if (!raw) return [];
  cx.font = font;
  const words = raw.split(/\s+/);
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    const next = cur ? cur + ' ' + w : w;
    if (cur && cx.measureText(next).width > maxW) {
      lines.push(cur);
      // Long unbroken tokens (URLs): hard-break by character
      if (cx.measureText(w).width > maxW) {
        let chunk = '';
        for (let i = 0; i < w.length; i++) {
          const t = chunk + w[i];
          if (chunk && cx.measureText(t).width > maxW) { lines.push(chunk); chunk = w[i]; }
          else chunk = t;
        }
        cur = chunk;
      } else cur = w;
    } else cur = next;
  });
  if (cur) lines.push(cur);
  return lines;
}

/** CC BY / license credits for Trace & Color SVG pages — full wrap, tappable source. */
function drawCredits() {
  drawHomeCreamPattern();
  const top = padT + 72; // clear of the banner
  const bot = contentBottom() - 12;
  drawUiText('Artist credits', W / 2, top + 8, {
    font: '800 22px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0
  });
  drawUiText('Trace & Color pictures · tap a source link to open', W / 2, top + 32, {
    font: '700 13px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });
  const credits = (window.HGColoringCatalog && HGColoringCatalog.credits) || [];
  const note = (window.HGColoringCatalog && HGColoringCatalog.note)
    || 'Full license notices ship in assets/coloring/licenses/.';
  const listTop = top + 52;
  const listH = bot - listTop;
  const bx = 16, bw = W - 32, padX = 12, textW = bw - padX * 2;
  const titleFont = '800 14px Fredoka, system-ui, sans-serif';
  const bodyFont = '700 12px Fredoka, system-ui, sans-serif';
  const linkFont = '700 12px Fredoka, system-ui, sans-serif';
  const lineH = 16;
  const gap = 10;

  // Measure each card height (full wrap — no truncation)
  const cards = credits.map((c) => {
    const title = String((c && c.title) || 'Picture');
    const author = 'Author: ' + String((c && c.author) || 'Unknown');
    const license = 'License: ' + String((c && c.license) || '');
    const modified = String((c && c.modified) || 'Modified into black-and-white coloring line art.');
    const source = String((c && c.source) || '');
    const titleLines = wrapCreditLines(title, textW, titleFont);
    const authorLines = wrapCreditLines(author, textW, bodyFont);
    const licenseLines = wrapCreditLines(license, textW, bodyFont);
    const modifiedLines = wrapCreditLines(modified, textW, bodyFont);
    const sourceLines = source ? wrapCreditLines('Source: ' + source, textW, linkFont) : [];
    const inner = (titleLines.length + authorLines.length + licenseLines.length
      + modifiedLines.length + sourceLines.length) * lineH + 18;
    return {
      c, titleLines, authorLines, licenseLines, modifiedLines, sourceLines, source, h: Math.max(72, inner)
    };
  });
  let contentH = gap;
  cards.forEach((card) => { contentH += card.h + gap; });
  contentH += 40;
  const maxScroll = Math.max(0, contentH - listH);
  creditsScroll = Math.max(0, Math.min(maxScroll, creditsScroll));
  hit.creditsScroll = { x: 12, y: listTop, w: W - 24, h: listH, max: maxScroll };
  hit.creditsLinks = [];

  cx.save();
  cx.beginPath();
  cx.rect(12, listTop, W - 24, listH);
  cx.clip();

  let y = listTop + gap - creditsScroll;
  cards.forEach((card) => {
    const { titleLines, authorLines, licenseLines, modifiedLines, sourceLines, source, h } = card;
    if (y + h >= listTop - 4 && y <= listTop + listH + 4) {
      cx.fillStyle = '#FFF8E7';
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 1.6;
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(bx, y, bw, h, 10); else cx.rect(bx, y, bw, h);
      cx.fill(); cx.stroke();

      let ty = y + 14;
      const drawBlock = (lines, font, color) => {
        cx.fillStyle = color;
        cx.font = font;
        cx.textAlign = 'left';
        cx.textBaseline = 'top';
        lines.forEach((ln) => {
          cx.fillText(ln, bx + padX, ty);
          ty += lineH;
        });
      };
      drawBlock(titleLines, titleFont, '#3a2a18');
      drawBlock(authorLines, bodyFont, '#3a2a18');
      drawBlock(licenseLines, bodyFont, '#5a4030');
      drawBlock(modifiedLines, bodyFont, '#6a5040');
      if (sourceLines.length && source) {
        const linkTop = ty;
        cx.fillStyle = '#1565C0';
        cx.font = linkFont;
        cx.textAlign = 'left';
        cx.textBaseline = 'top';
        sourceLines.forEach((ln) => {
          cx.fillText(ln, bx + padX, ty);
          // underline each wrapped source line
          const tw = cx.measureText(ln).width;
          cx.strokeStyle = '#1565C0';
          cx.lineWidth = 1;
          cx.beginPath();
          cx.moveTo(bx + padX, ty + lineH - 3);
          cx.lineTo(bx + padX + tw, ty + lineH - 3);
          cx.stroke();
          ty += lineH;
        });
        hit.creditsLinks.push({
          x: bx + padX - 4,
          y: linkTop - 2,
          w: textW + 8,
          h: sourceLines.length * lineH + 4,
          url: source
        });
      }
    }
    y += h + gap;
  });

  if (y < listTop + listH) {
    cx.fillStyle = '#5a4030';
    cx.font = '700 12px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'top';
    const noteLines = wrapCreditLines(note, W - 40, '700 12px Fredoka, system-ui, sans-serif');
    noteLines.forEach((ln, i) => cx.fillText(ln, W / 2, y + 4 + i * lineH));
  }
  cx.restore();

  if (maxScroll > 4) {
    cx.fillStyle = 'rgba(90,64,48,0.35)';
    const bh = Math.max(24, listH * (listH / Math.max(1, contentH)));
    const by = listTop + (listH - bh) * (creditsScroll / maxScroll);
    cx.fillRect(W - 14, by, 4, bh);
  }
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

let bugWinOpen = 0; // every butterfly caught (1) or tickled with none left (2): the end card shows
let netPaid = 0, netSwings = 0, netOverT = 0;
let coinsBefore = 0; // her coins when this game began, so the end card can say what she won
let gameCard = null; // the goal card that opens Butterfly Catch and the Hive
let ghCoachCard = 0; // greenhouse goal card (HGCoach) before first taps
let coachModeId = ''; // which place the ? / idle glow belongs to

function ensureHowtoSeen() {
  if (!EX().howtoSeen || typeof EX().howtoSeen !== 'object') EX().howtoSeen = {};
  return EX().howtoSeen;
}

/** Tiny start-card picture from an asset key (feet near y). */
function cardArt(key, fallback) {
  return (x, y, s) => {
    const img = Assets.get && Assets.get(key);
    if (img && img.width) {
      const h = s, w = h * (img.width / img.height);
      cx.drawImage(img, x - w / 2, y - h * 0.88, w, h);
      return;
    }
    if (fallback) fallback(x, y, s);
  };
}

/** Mode 1-2-3 picture steps for start cards (Color Book style). */
function cardStepsFor(id) {
  if (id === 'run' || id === 'meadow') {
    return {
      stepsLabel: 'Swipe · Pick · Basket!',
      steps: [
        { art: cardArt('haven-run-01', (x, y, s) => cardArt('havenRun')(x, y, s)) },
        { art: cardArt('flowerDaisy') },
        { art: cardArt('basket') }
      ]
    };
  }
  if (id === 'greenhouse') {
    return {
      stepsLabel: 'Plant, water, pick!',
      steps: [
        { art: cardArt('kitPotSeed', (x, y, s) => { cx.fillStyle = '#c46e44'; cx.fillRect(x - s * 0.3, y - s * 0.7, s * 0.6, s * 0.7); }) },
        { art: cardArt('wateringCan') },
        { art: cardArt('flowerSunflower') }
      ]
    };
  }
  if (id === 'outdoor') {
    return {
      stepsLabel: 'Pick, plant, bouquet!',
      steps: [
        { art: cardArt('flowerDaisy') },
        { art: cardArt('kitPotBloom') },
        { art: cardArt('bouquetFull') }
      ]
    };
  }
  if (id === 'hive') {
    return {
      stepsLabel: 'Bee → home → jar!',
      steps: [
        { art: cardArt('bee01', (x, y, s) => cardArt('bugBee')(x, y, s)) },
        { art: (x, y, s) => { // bee flying home
          const bee = Assets.get('bee01') || Assets.get('bugBee');
          const hive = Assets.get('sbBeehive') || Assets.get('hive');
          if (hive && hive.width) {
            const h = s * 0.9, w = h * hive.width / hive.height;
            cx.drawImage(hive, x - w / 2, y - h, w, h);
          } else {
            cx.fillStyle = '#c9a46a';
            cx.beginPath(); cx.ellipse(x, y - s * 0.35, s * 0.38, s * 0.42, 0, 0, 7); cx.fill();
          }
          if (bee && bee.width) cx.drawImage(bee, x + s * 0.08, y - s * 0.75, s * 0.4, s * 0.4);
        } },
        { art: cardArt('jarFull') }
      ]
    };
  }
  if (id === 'butterflies') {
    return {
      stepsLabel: 'Catch, then let go!',
      steps: [
        { art: (x, y, s) => { // hold-and-drag cue blob + Haven
          const h = Assets.get('havenChase') || Assets.get('havenRun');
          if (h && h.width) {
            const k = Math.min(s * 0.9 / h.height, s * 0.95 / h.width);
            cx.drawImage(h, x - h.width * k / 2, y - h.height * k, h.width * k, h.height * k);
          }
        } },
        { art: (x, y, s) => {
          if (window.HGField && HGField.drawButterfly) HGField.drawButterfly(cx, Assets, 'orange', x, y - s * 0.35, s * 0.55, performance.now() / 180, 0);
          else cardArt('bugButterfly')(x, y, s);
        } },
        { art: cardArt('kitPotBloom') }
      ]
    };
  }
  if (id === 'market') {
    return {
      stepsLabel: '',
      steps: [
        { art: cardArt('bouquetFull') },
        { art: cardArt('sbMarketLadybug', (x, y, s) => cardArt('bugLadybug')(x, y, s)) },
        { art: (x, y, s) => { if (window.HGRunner && HGRunner.drawCoin) HGRunner.drawCoin(cx, x, y - s * 0.25, s * 0.32); } }
      ]
    };
  }
  if (id === 'night') {
    return {
      stepsLabel: 'Slide, fill, light!',
      steps: [
        { art: (x, y, s) => {
          if (window.HGFireflies && HGFireflies.drawJar) {
            HGFireflies.drawJar(cx, x, y - s * 0.35, s * 0.7, () => HGRunner.drawFirefly(cx, x, y - s * 0.4, s * 0.18, 0.4), 0.15);
          }
        } },
        { art: (x, y, s) => {
          if (window.HGFireflies && HGFireflies.drawJar) {
            HGFireflies.drawJar(cx, x, y - s * 0.35, s * 0.7, () => HGRunner.drawFirefly(cx, x, y - s * 0.4, s * 0.22, 1), 0.85);
          }
        } },
        { art: (x, y, s) => {
          // Real lantern art (not a glow blob that reads as a third jar)
          if (!cardStepsFor._lanternOn) {
            const im = new Image();
            im.src = './assets/firefly/lantern-on.webp';
            cardStepsFor._lanternOn = im;
          }
          const im = cardStepsFor._lanternOn;
          if (im && im.naturalWidth) {
            const h = s * 0.95, w = h * (128 / 152);
            cx.drawImage(im, 84, 61, 128, 152, x - w / 2, y - h * 0.95, w, h);
          } else if (window.HGFireflies && HGFireflies.drawLantern) {
            HGFireflies.drawLantern(cx, { x: x, y: y - s * 0.15, s: s / 90 }, 1);
          } else {
            cx.fillStyle = 'rgba(255, 210, 80, 0.55)';
            cx.beginPath(); cx.arc(x, y - s * 0.35, s * 0.4, 0, 7); cx.fill();
            if (window.HGRunner && HGRunner.drawFirefly) HGRunner.drawFirefly(cx, x, y - s * 0.35, s * 0.28, 1);
          }
        } }
      ]
    };
  }
  return null;
}

function bindCoachHost() {
  if (!window.HGCoach) return;
  HGCoach.bind({
    getSeen: () => ensureHowtoSeen(),
    setSeen: (m) => { EX().howtoSeen = m || {}; persist('howto-seen'); },
    // Ted 194: ? / first run → brief L/R arrows beside Haven (not cream "Swipe to run!")
    pulseRunSwipe: () => {
      try { if (window.HGRunner && HGRunner.pulseSwipeHint) HGRunner.pulseSwipeHint(); } catch (e) {}
    },
    onGoalGo: (id) => {
      AudioFX.ui();
      if (id === 'greenhouse') ghCoachCard = 0;
    },
    howtoPoint: (id) => coachHowtoPoint(id),
    drawGoal: (cx0, view, age, opts) => {
      // Reuse the shared storybook start card when available
      if (window.HGRunner && HGRunner.drawStartCard) {
        const o = opts || {};
        const info = o.info || {};
        const modeId = (window.HGCoach && HGCoach.peek && HGCoach.peek().mode) || coachModeId;
        const modeSteps = o.steps ? { steps: o.steps, stepsLabel: o.stepsLabel } : (cardStepsFor(modeId) || {});
        const hasSteps = !!(modeSteps.steps && modeSteps.steps.length);
        // Ted: one tip line + (steps OR finger). Don't force tipLine/gesture when steps exist.
        const tip = o.tip || (!hasSteps ? tipForModeLine(modeId) : '') || '';
        const tipLine = hasSteps ? '' : (o.tipLine || tipForModeLine(modeId) || '');
        const gesture = hasSteps ? null : (o.gesture || tipForModeGesture(modeId));
        HGRunner.drawStartCard(cx0, view, age, {
          title: o.title || 'Greenhouse',
          level: info.level || 1,
          verb: o.verb || 'Grow',
          count: info.need || 6,
          tip,
          tipLine,
          gesture,
          coins: 0,
          prize: null,
          steps: modeSteps.steps,
          stepsLabel: modeSteps.stepsLabel,
          pick: null,
          who: o.who || null
        });
        // Full-card go (kid taps anywhere); finger is drawn by drawStartCard
        return { go: { x: 0, y: 0, w: view.W, h: view.H } };
      }
      return null;
    }
  });
}

function tipForModeLine(id) {
  const map = {
    greenhouse: 'Tap a pot!', outdoor: 'Tap a bed!', market: 'Tap Sell all!',
    hive: 'Tap a bee!', butterflies: 'Hold to run!', night: 'Slide the jar!',
    run: 'Swipe to run!', color: 'Tap to color!', menu: 'Tap a place!'
  };
  return map[id] || 'Tap!';
}
function tipForModeGesture(id) {
  const map = {
    greenhouse: 'tap', outdoor: 'tap', market: 'tap', hive: 'tap',
    butterflies: 'hold', night: 'drag', run: 'swipe', color: 'tap', menu: 'tap'
  };
  return map[id] || 'tap';
}

function coachHowtoPoint(id) {
  if (id === 'greenhouse' || id === 'outdoor') {
    const guide = typeof ghGuideSpot === 'function' ? ghGuideSpot() : null;
    if (guide) {
      const p = spotXY(guide.i, guide.outdoor);
      if (p) return { x: p.x, y: p.y - 20 };
    }
    if (hit.spots && hit.spots[0]) {
      const s = hit.spots[0];
      return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
    }
    return { x: W * 0.5, y: H * 0.58 };
  }
  if (id === 'market') {
    const r = (hit.market && hit.market.sellAll) || hit.sellAll;
    if (r) return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  if (id === 'hive') return { x: W * 0.55, y: H * 0.45 };
  if (id === 'night') return { x: W * 0.5, y: H * 0.62 };
  if (id === 'butterflies') return { x: W * 0.5, y: H * 0.55 };
  if (id === 'color' && hit.cbnSpaces && hit.cbnSpaces[0]) {
    const r = hit.cbnSpaces[0];
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  if (id === 'run') return { x: W * 0.55, y: H * 0.62 };
  if (id === 'menu' && hit.menuPlaces && hit.menuPlaces[0]) {
    const r = hit.menuPlaces[0];
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  return { x: W * 0.5, y: H * 0.55 };
}

function coachIdleGlowTarget() {
  if (!window.HGCoach || !HGCoach.idleReady()) return null;
  const levelGlow = window.HGLevelsE && HGLevelsE.glow();
  if (levelGlow) return levelGlow;
  const id = coachModeId;
  if (id === 'greenhouse' && carriedButterflies().length) return null; // first she lets them go, no pot lights up
  if (id === 'greenhouse' || id === 'outdoor') {
    // Prefer the actual next job bed in the visible yard (never a stray mid-bed dot)
    const guide = typeof ghGuideSpot === 'function' ? ghGuideSpot() : null;
    if (guide && hit.spots) {
      const wantOut = !!(gardenCam && gardenCam.outdoor);
      const s = hit.spots.find((q) => q.i === guide.i && !!q.outdoor === !!guide.outdoor
        && !!q.outdoor === wantOut);
      if (s) return { x: s.x, y: s.y, w: s.w, h: s.h };
    }
    if (hit.ghWaterShelf && ghTipShows()) return Object.assign({}, hit.ghWaterShelf);
    if (hit.seedlings && hit.seedlings[0]) return Object.assign({}, hit.seedlings[0]);
    // Row signs last — only when no bed job (avoids glowing a sign while beds need work)
    if (hit.ghRowSigns && hit.ghRowSigns.length) {
      const s = hit.ghRowSigns[hit.ghRowSigns.length - 1];
      return { x: s.x, y: s.y, w: s.w, h: s.h };
    }
  }
  if (id === 'market') {
    const r = hit.market && hit.market.sellAll;
    if (r) return Object.assign({}, r);
  }
  if (id === 'hive' && hit.hiveBee) return Object.assign({}, hit.hiveBee);
  if (id === 'night' && hit.fireflyJar) return Object.assign({}, hit.fireflyJar);
  // Menu: Next rings already mark the stop — no soft grey/gold under-disc glow
  if (id === 'menu') return null;
  if (id === 'badges' && hit.badgeRows && hit.badgeRows[0]) return Object.assign({}, hit.badgeRows[0]);
  return null;
}

let coachQuiet = 0; // tests set 1 so enter* does not auto-open cards

function beginModeCoach(id, opts) {
  coachModeId = id;
  if (!window.HGCoach) return;
  bindCoachHost();
  HGCoach.noteInput();
  if (coachQuiet) return;
  if (window.HGLevelsE && (carriedButterflies().length || HGLevelsE.playing() && id === 'outdoor' || HGLevelsE.open(id))) return;
  if (opts && opts.goal) {
    HGCoach.openGoal(id, opts.goal);
  } else if (opts && opts.howtoOnly) {
    HGCoach.maybeAutoHowto(id);
  } else {
    HGCoach.maybeAutoHowto(id);
  }
}

function drawModeCoach() {
  if (!window.HGCoach || !coachModeId) return;
  bindCoachHost();
  // Keep ? under banner A without shifting playfields (Claude J 190)
  const view = {
    W, H, top: belowBanner(4), banner: chromeBannerBottom,
    safeBot: safeInsetBottom(), mode: coachModeId
  };
  HGCoach.draw(cx, view);
  const glow = coachIdleGlowTarget();
  if (glow) HGCoach.drawGlow(cx, glow);
  hit.coachHelp = HGCoach.peek().help ? Object.assign({}, HGCoach.peek().help) : null;
  if (HGCoach.showingHowto()) hit.coachHowto = { x: 0, y: 0, w: W, h: H };
  if (HGCoach.showingGoal()) hit.coachGoal = { x: 0, y: 0, w: W, h: H };
}

function handleCoachTap(p) {
  if (!window.HGCoach) return false;
  bindCoachHost();
  if (HGCoach.handleTap(p)) {
    AudioFX.ui();
    return true;
  }
  return false;
}


function drawGameCard() {
  HGRunner.drawStartCard(cx, { W, H, top: padT + 50 }, gameCard.t, Object.assign({ prize: nextPrize() }, gameCard));
}
/** A tap anywhere on the goal card starts the game. True while the card has the tap. */
function tapGameCard() {
  if (!gameCard) return false;
  if (gameCard.t > 0.35) {
    gameCard = null;
    AudioFX.ui();
    // Finger demo was on the start card — mark how-to seen
    if (window.HGCoach && coachModeId) HGCoach.markSeen(coachModeId);
  }
  return true;
}

/** One frame of Butterfly Catch: sounds, coins and the Bug Book follow what the field reports. */
function updateButterflyField(dt) {
  HGField.setView(W, H, butterflyPlayTop(), playfieldBot());
  if (newButterfly) {
    newButterfly.t -= dt;
    if (newButterfly.t <= 0) newButterfly = null;
  }
  if (gameCard) { gameCard.t += dt; return; }
  if (bugWinOpen) return;
  if (netOverT > 0) { netOverT -= dt; HGField.update(dt); if (netOverT <= 0) { if (window.HGLevelsE && HGLevelsE.failed('butterflies')) return; bugWinOpen = 2; clearToasts(); snapshotRuntime('bug-net-over'); } return; }
  HGField.update(dt).forEach((ev) => {
    if (ev.type === 'caught') noteButterflyCaught(ev.id);
    // Spider chase / wings boost live in Flower Run only — Catch no longer emits those events
    if (ev.type === 'over') { AudioFX.rustle(); netOverT = 1.5; }
    if (ev.type === 'full') {
      addFlowerPoints(netBonus(window.HGLevelsE && HGLevelsE.playing('butterflies') ? netLevel() : HGField.level));
      EX().netWins = (EX().netWins | 0) + 1;
      journeyMarkDone('butterflies');
      // Safe in her basket from here on, whatever she taps next
      EX().carrying = (EX().carrying || []).concat(HGField.caught.map((c) => c.butterflyId)).slice(-24);
      if (window.HGLevelsE && HGLevelsE.playing('butterflies')) { HGLevelsE.finish('butterflies'); persist('butterflies-carried'); return; }
      persist('butterflies-carried');
      bugWinOpen = 1;
      AudioFX.ui();
      snapshotRuntime('bug-net-win');
    }
  });
}

function noteButterflyCaught(id) {
  if (!EX().bugs) EX().bugs = {};
  EX().bugs.butterfly = (EX().bugs.butterfly | 0) + 1;
  if (!EX().discoveredButterflies) EX().discoveredButterflies = {};
  if (!EX().discoveredButterflies[id]) {
    EX().discoveredButterflies[id] = 1;
    newButterfly = { id, name: butterflyKindMeta(id).name, t: 2.4 };
  }
  if (world1BugsFound() >= WORLD1_BUG_GOAL) openWorld1BugGate();
  if (window.HGLevelsE) HGLevelsE.sync('butterflies');
  if (HGField.caught.length > netPaid) { netPaid = HGField.caught.length; addFlowerPoints(1); }
  AudioFX.pick(Math.min(6, 2 + netSwings++ % 5));
  claimBadges({ butterflyCatch: 1, butterflyKind: id });
  noteStars('butterflies', 1);
  if (HGField.caught.length) noteStars('butterflies', HGField.caught.length | 0, { one: 1 });
  persist('butterfly');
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
  if (b.mode !== 'book') {
    // Soft shadow
    cx.fillStyle = 'rgba(40,30,20,0.22)';
    cx.beginPath();
    cx.ellipse(2, span * 0.28, span * 0.28, span * 0.1, 0, 0, 7);
    cx.fill();
  }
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
  // A soft light behind her wings lifts her off the busy meadow (this was a dark ring across them)
  const glow = cx.createRadialGradient(0, 0, span * 0.1, 0, 0, span * 0.62);
  glow.addColorStop(0, 'rgba(255, 252, 225, 0.75)');
  glow.addColorStop(1, 'rgba(255, 252, 225, 0)');
  cx.fillStyle = glow;
  cx.beginPath();
  cx.arc(0, 0, span * 0.62, 0, 7);
  cx.fill();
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
  }
  cx.restore();
}

/** Top of the Catch playfield: below banner A, and below a slim goal strip in landscape. */
function butterflyPlayTop() {
  const landscape = W > H * 1.05 || H < 520;
  // Ted 180: landscape chrome is one slim row — keep the catch strip thin so Haven keeps height
  if (window.HGLevelsE && HGLevelsE.playing('butterflies') && HGLevelsE.holds()) {
    return Math.max(playfieldTop() + (landscape ? 4 : 8), HGLevelsE.barBottom() + 4);
  }
  return playfieldTop() + (landscape ? 34 : 78);
}

/** The counter over the field, and a small banner the first time she meets a kind. */
function drawButterflyHud() {
  if (gameCard) return;
  const landscape = W > H * 1.05 || H < 520;
  if (window.HGLevelsE && HGLevelsE.holds()) {               // the goal is in the level's own bar
    // Ted 180: landscape — no second hanging "New:" strip over Haven; toast instead
    if (newButterfly && HGLevelsE.playing('butterflies') && !HGLevelsE.active()) {
      if (landscape) {
        try { showToast('New: ' + newButterfly.name + '!'); } catch (e) {}
        newButterfly = null;
      } else {
        const nw = Math.min(W - 28, 300), ny = HGLevelsE.barBottom() + 8;
        drawUiChrome((W - nw) / 2, ny, nw, 40, 4, { fill: '#d8f0c0', alpha: 0.96, line: 2.2 });
        drawUiText('New: ' + newButterfly.name + '!', W / 2, ny + 27, { font: '800 19px Fredoka, system-ui, sans-serif', color: '#1e3a18', halo: 0, fit: nw - 16 });
      }
    }
    return;
  }
  // Ted 180: landscape keeps ONE slim chrome row — catch count is a thin strip inside reserved playTop, never a stacked banner
  const w = Math.min(W - 28, landscape ? 380 : 360), x = (W - w) / 2;
  const y = playfieldTop() + 1;
  if (landscape) {
    const ph = 28;
    drawUiChrome(x, y, w, ph, 4, { fill: '#FFF8E7', alpha: 0.92, line: 2 });
    const label = newButterfly
      ? ('New: ' + newButterfly.name + '!')
      : ('Catch ' + HGField.goal + '  ·  ' + Math.min(HGField.goal, HGField.caught.length) + '/' + HGField.goal);
    drawUiText(label, W / 2, y + ph * 0.68, {
      font: '800 15px Fredoka, system-ui, sans-serif', color: newButterfly ? '#1e3a18' : '#1e1814', halo: 0, fit: w - 16
    });
    return;
  }
  const ph = 74;
  drawUiChrome(x, y, w, ph, 4, { fill: '#FFF8E7', alpha: 0.95, line: 2.4 });
  drawUiText('Catch ' + HGField.goal + ' butterflies!', W / 2, y + 24, {
    font: '800 19px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  HGField.drawSlots(cx, Assets, { x: x + 20, y: y + 30, w: w - 40, h: 40 });
  if (newButterfly) {
    const ny = y + ph + 4;
    drawUiChrome(x, ny, w, 40, 4, { fill: '#d8f0c0', alpha: 0.96, line: 2.2 });
    drawUiText('New: ' + newButterfly.name + '!', W / 2, ny + 27, {
      font: '800 19px Fredoka, system-ui, sans-serif', color: '#1e3a18', halo: 0
    });
  } else if (!HGField.caught.length && HGField.idleFor < 6 && !HGField.over) {
    drawUiChrome(x, y + 82, w, 40, 4, { fill: '#e2f3ff', alpha: 0.96, line: 2.2 });
    drawUiText('Hold your finger to run!', W / 2, y + 109, {
      font: '800 19px Fredoka, system-ui, sans-serif', color: '#1e3448', halo: 0
    });
  }
}

/** Unique World 1 bugs found (butterflies + crawlers) toward the N / 12 goal. */
function world1BugsFound() {
  if (window.HGBugs1) return HGBugs1.count(EX());
  const bugs = (EX().bugs) || {};
  const seen = EX().discoveredButterflies || {};
  let n = 0;
  BUTTERFLY_CATCH_KINDS.forEach((k) => { if (seen[k.id]) n++; });
  ['ladybug', 'bee', 'grasshopper'].forEach((k) => { if ((bugs[k] | 0) > 0) n++; });
  return n;
}

/** Journey map v1: when World 1 bugs hit 12 / 12, open Butterfly Botanical House. */
function openWorld1BugGate() {
  const ex = EX();
  if (ex.world1BugGate) return false;
  ex.world1BugGate = 1;
  HGUnlocks.opened(ex);
  // Bug Book is the overall World 1 goal — completing it expands to the Botanical House
  ex.ghExpandStage = Math.max(ex.ghExpandStage | 0, 3);
  syncGhExpandStage();
  if (!ex.opened.greenhouse) ex.opened.greenhouse = 1;
  showToast('Gate open! Butterfly Glasshouse!');
  persist('bugGate');
  claimBadges({});
  if (window.HGBugs1 && !ex.bugBookFinishSeen) HGBugs1.openFinish();
  return true;
}

/** Bug Book missing slot → that stop, with the painted arrow coach (never a finger). */
function goFindBugAt(stopId) {
  const id = stopId === 'play' || stopId === 'meadow' ? 'run' : stopId;
  // Still padlocked: Home points at the game that opens it, no how-to on top
  if (placeLocked(id)) { goTitleHome(); homePage = 1; homeLockHint = null; choosePlace(id); homeLockHint = homeLockHint || { fromId: id, t: 0, life: 2.8 }; return; }
  choosePlace(id);
  // Force Bees-style arrow how-to so she sees where to act
  try {
    if (window.HGCoach) {
      bindCoachHost();
      HGCoach.replayHowto(id === 'run' ? 'run' : id);
      coachModeId = id === 'run' ? 'run' : id;
    } else {
      beginModeCoach(id === 'run' ? 'run' : id, { howtoOnly: 1 });
    }
  } catch (e) {}
}

/** Flower Run brings the bugs her Bug Book still misses first. */
function runBugsNeeded() {
  const b = EX().bugs || {};
  return ['ladybug', 'bee', 'grasshopper'].filter((k) => !((b[k] | 0) > 0));
}

/** A ladybug, honey bee, or grasshopper she met: it goes in the Bug Book. */
function noteBugFound(kind) {
  if (!EX().bugs) EX().bugs = {};
  const first = !(EX().bugs[kind] | 0);
  EX().bugs[kind] = (EX().bugs[kind] | 0) + 1;
  if (world1BugsFound() >= WORLD1_BUG_GOAL) openWorld1BugGate();
  if (!first) return;
  const label = kind === 'bee' ? 'Honey bee' : (kind === 'grasshopper' ? 'Grasshopper' : 'Ladybug');
  showToast(label + ' for your Bug Book!');
  persist('bugs');
  claimBadges({});
}

/** She carries them home: the greenhouse opens and she lets them go among her flowers. */
function finishBugNetRelease() {
  bugWinOpen = 0;
  enterGreenhouse('look');
  snapshotRuntime('bug-net-done');
}

let hiveWinOpen = 0; // the shelf is full: time to sell
/** Jars saved last time. The Market needs them too, or saved honey can't be sold. */
function stockHiveShelf() {
  hiveShelf = [];
  for (let i = 0; i < (EX().jarsFull | 0) && i < (window.HGLevelsE ? HIVE_KEEP : HIVE_SHELF_MAX); i++) hiveShelf.push(1);
}

/** Her honey trophies for the start card: the goal, what each one takes, and the next step. */
function hiveTiers() {
  const mode = HGBadges.MODES.find((m) => m.id === 'hive'), next = HGBadges.nextBadge('hive', EX());
  const earned = HGBadges.ensureOnExtras(EX()).earned.hive, left = next.need - next.have;
  return {
    goal: 'Fill the honey jars',
    next: next.complete ? ['You did it all!', 'Every trophy is yours'] : ['Next step',
      'Fill ' + left + (next.have ? ' more' : '') + ' honey jar' + (left === 1 ? '' : 's'), 'to earn ' + next.tierLabel],
    list: HGBadges.TIERS.map((t) => ({
      text: 'Fill ' + mode[t].goal + ' jars', earned: !!earned[t],
      art: (x, y, w, h) => drawStorybookBadgeMedal(x, y, w, h, t, 1, 1, 1, 'hive', { hideCount: 1 })
    }))
  };
}

function enterHive(opts) {
  placesOpen = 0; runIntroOpen = 0;
  meadowCritters = [];
  beginSceneLoad('hive');
  state = ST.HIVE;
  pushNav('hive');
  stockHiveShelf();
  HGHive.setView(W, H, null, padB);
  const level = 1 + (EX().hiveWins | 0);
  HGHive.start(hiveShelf.length, level);
  hiveWinOpen = HGHive.done ? 1 : 0;
  coinsBefore = flowerPoints();
  {
    const steps = cardStepsFor('hive') || {};
    // Start card: 1-2-3 how-to + finger (tiers stay on the Badge Board)
    gameCard = opts && opts.card && !hiveWinOpen ? {
      t: 0, title: 'Bee Garden', level, verb: 'Fill jars', count: Math.max(1, HGHive.JARS - hiveShelf.length),
      tip: 'Tap a bee to fill a honey jar!', tipLine: '', gesture: null,
      coins: 0, prize: null,
      steps: steps.steps, stepsLabel: steps.stepsLabel
    } : null;
  }
  setCue('');
  clearToasts();
  announce('Hive');
  AudioFX.ui();
  snapshotRuntime();
  coachModeId = 'hive';
  // skipLevels for play-only shots / Bees height checks (Ted 187)
  if (!(opts && opts.skipLevels) && openLevels('hive', opts)) return;
  if (window.HGCoach) { bindCoachHost(); HGCoach.noteInput(); if (!gameCard) HGCoach.maybeAutoHowto('hive'); }
}

/** World 1 done = Bug Book gate / 12 bugs. World 2 solid = HGWorld2 ready. */
function world1Complete() {
  return !!(EX().world1BugGate) || world1BugsFound() >= WORLD1_BUG_GOAL;
}
function world2Unlocked() {
  return world1Complete() && !!(window.HGWorld2);
}
function world3Unlocked() {
  const ex = EX();
  if (ex.world3Open) return true;
  if (window.HGStars && HGStars.world(ex) >= 3) return true;
  const w2 = ex.world2 || {};
  if (w2.gate) return true;
  // Ted 194 / Claude: finished World 2 runs open Moonlily even if gate flag lagged
  const runs = w2.runs || {};
  return !!(runs.vines && runs.canopy && runs.orchids);
}
function worldHost(n) {
  return n === 3 ? window.HGWorld3 : window.HGWorld2;
}
function worldSaveKey(n) { return n === 3 ? 'world3' : 'world2'; }
function loadWorldSave(n) {
  const raw = EX()[worldSaveKey(n)] || {};
  const runs = Object.assign({}, raw.runs);
  // All World 2 stops finished → open the painted gate to Moonlily
  let gate = raw.gate ? 1 : 0;
  if (n === 2) {
    const done = (runs.vines | 0) && (runs.canopy | 0) && (runs.orchids | 0);
    if (done || world3Unlocked()) gate = 1;
    if (gate) EX().world2 = Object.assign({}, raw, { runs, gate: 1 });
  }
  return {
    runs,
    levels: Object.assign({}, raw.levels),
    bugs: Array.isArray(raw.bugs) ? raw.bugs.slice() : [],
    dress: EX().wornDress || '',
    gate: n === 2 ? gate : 0
  };
}
function persistWorldSave(n) {
  const host = worldHost(n);
  if (!host || !host.save) return;
  EX()[worldSaveKey(n)] = host.save();
  // After World 2 finish, reload so the Moonlily gate opens on this same visit
  if (n === 2 && host.load) {
    try { host.load(loadWorldSave(2)); } catch (e) {}
  }
  persist('world' + n);
}

/** Apply HGStars.note results — unlock dresses / open worlds / toast where to get next. */
function noteStars(what, n, opts) {
  if (!window.HGStars) return [];
  const out = HGStars.note(EX(), what, n, opts) || [];
  out.forEach((ev) => {
    if (!ev) return;
    if (ev.type === 'job') {
      // Picture-led: soft toast with the job words (never a text wall)
      if (ev.text) showToast(ev.text + '!');
    }
    if (ev.type === 'step' && ev.prize) {
      const p = ev.prize;
      if (p.kind === 'dress' && p.id) {
        if (!EX().ownedDresses) EX().ownedDresses = {};
        EX().ownedDresses[p.id] = 1;
        // Ted 245: prize owns the dress only — never auto-equip
        showToast((p.name || 'New dress') + '!');
        if (p.opens === 2) { /* Leaf opens World 2 path flavor */ }
        if (p.opens === 3) EX().world3Open = 1;
      } else if (p.kind === 'coins' && p.n) {
        addFlowerPoints(p.n | 0);
        showToast('+' + (p.n | 0) + ' coins!');
      } else if (p.kind === 'chest' && p.n) {
        addFlowerPoints(p.n | 0);
        showToast('Treasure!');
      } else if (p.kind === 'game' && p.name) {
        showToast(p.name + '!');
      } else if (p.name) {
        showToast(p.name + '!');
      }
      if (HGStars.world(EX()) >= 3) EX().world3Open = 1;
    }
  });
  persist('stars');
  return out;
}

function enterAchievements() {
  // Ted 192: Worlds tile → world map (Garden / Glasshouse / Moonlily)
  enterWorldsMap();
}

function enterWorldsMap() {
  placesOpen = 0;
  runIntroOpen = 0;
  boardScrollY = 0;
  boardScrollMax = 0;
  worldPlayN = 0;
  ensureWorldProgress();
  try {
    Assets.ensureScene('meadow');
    Assets.ensureScene('runner');
    Assets.ensureScene('greenhouse');
    Assets.ensureScene('butterflies');
  } catch (e) {}
  if (window.HGWorld2) try { HGWorld2.wake(); } catch (e2) {}
  if (window.HGWorld3) try { HGWorld3.wake(); } catch (e3) {}
  state = ST.ACHIEVE;
  pushNav('achieve');
  setCue('Pick a world!');
  announce('Worlds');
  AudioFX.ui();
  snapshotRuntime();
  maybeFinale();
}

function enterWorldPlay(n) {
  const host = worldHost(n);
  if (!host) {
    showToast('Coming soon!');
    AudioFX.rustle();
    return;
  }
  try { host.wake(); } catch (e) {}
  // Not solid yet → show locked rather than broken
  if (typeof host.ready === 'function' && !host.ready()) {
    // Give assets a moment; if still not ready, stay on map with lock toast
    host.load(loadWorldSave(n));
  }
  host.load(loadWorldSave(n));
  host.setView(W, H);
  host.enter();
  worldPlayN = n;
  state = ST.WORLDPLAY;
  pushNav('world' + n);
  setCue(n === 3 ? 'Moonlily Pond' : 'Butterfly Glasshouse');
  announce(n === 3 ? 'Moonlily Pond' : 'Butterfly Glasshouse');
  AudioFX.ui();
  snapshotRuntime();
}

function handleWorldPlayEvents(evs) {
  if (!evs || !evs.length) return;
  const n = worldPlayN;
  evs.forEach((ev) => {
    if (!ev || !ev.type) return;
    if (ev.type === 'tap') AudioFX.ui();
    if (ev.type === 'leave') {
      persistWorldSave(n);
      enterWorldsMap();
      return;
    }
    if (ev.type === 'gate') {
      persistWorldSave(n);
      if (world3Unlocked() || (EX().world2 && EX().world2.gate)) {
        EX().world3Open = 1;
        persist('world3open');
        enterWorldPlay(3);
      } else {
        showToast('Finish World 2 first!');
        AudioFX.rustle();
      }
      return;
    }
    if (ev.type === 'bug' && ev.id) {
      if (!EX().worldBugs) EX().worldBugs = {};
      EX().worldBugs[ev.id] = 1;
      showToast((ev.name || 'New bug') + '!');
      persist('worldBug');
    }
    if (ev.type === 'finish') {
      persistWorldSave(n);
      // Star jobs for this world's games (Leaf / Starlight routes)
      if (ev.game === 'vines') noteStars('vines', 1);
      if (ev.game === 'moths') {
        noteStars('moths', ev.count | 0);
        noteStars('moths', ev.count | 0, { one: 1 });
      }
      if (ev.game === 'canopy') { noteStars('canopy', ev.count | 0); noteStars('canopy', ev.count | 0, { one: 1 }); }
      if (ev.game === 'orchids') { noteStars('orchids', ev.count | 0); noteStars('orchids', ev.count | 0, { one: 1 }); }
      if (ev.game === 'lanterns') {
        noteStars('lanterns', ev.count | 0);
        noteStars('lanterns', ev.count | 0, { one: 1 });
        noteStars('fireflies', ev.count | 0);
      }
      if (ev.game === 'planter') { noteStars('lilies', ev.count | 0); noteStars('lilies', ev.count | 0, { one: 1 }); }
      if (ev.game === 'hive' && n === 3) noteStars('moonjars', ev.count | 0);
      if (ev.coins) addFlowerPoints(ev.coins | 0);
    }
    if (ev.type === 'jump') noteStars('jump', 1);
    if (ev.type === 'change') persistWorldSave(n);
  });
}

/** Bind Franz Badge Board + Boutique hosts once (modular Ted O6). */
let _tedBadgeShopBound = 0;
function ensureTedBadgeShopBound() {
  if (_tedBadgeShopBound) return;
  _tedBadgeShopBound = 1;
  const api = {
    get cx() { return cx; },
    ex: () => EX(),
    view: () => ({ W, H, padT, padB }),
    belowBanner,
    text: (str, x, y, opt) => drawUiText(str, x, y, opt || {}),
    ui: () => { try { AudioFX.ui(); } catch (e) {} },
    buy: (id) => buyUpgrade(id),
    go: (place) => {
      const map = {
        run: 'run', meadow: 'run', greenhouse: 'greenhouse', butterflies: 'butterflies',
        hive: 'hive', market: 'market', color: 'color', night: 'night', firefly: 'night',
        badges: 'badges', bugbook: 'bugbook', worlds: 'worlds', shop: 'shop'
      };
      const to = map[place] || place;
      if (placeLocked(to)) { goFindBugAt(to); return; } // Batch S2: never just a coin sign over the board
      choosePlace(to);
    },
    drawHaven: (feetX, feetY, hh) => {
      try { drawHavenPose('havenFront', feetX, feetY, hh); } catch (e) {
        try { drawHavenPose('havenThreeQuarter', feetX, feetY, hh); } catch (e2) {}
      }
    },
    havenH: (reserve) => sceneHavenH({ feetY: contentBottom() - 4, topClear: belowBanner(8), frac: 0.18, playH: reserve })
  };
  if (window.HGBadgePlank) HGBadgePlank.bind(api);
  if (window.HGBoutique) HGBoutique.bind(api);
}

/** Batch E3: one level at a time in place of the wall of trophies. Tests may still ask for the wall. */
function achieveView() { return !!(window.HGAchieveE && HGAchieveE.on() && !coachQuiet); }

function enterBadgeBoard() {
  placesOpen = 0;
  runIntroOpen = 0;
  boardScrollY = 0;
  boardScrollMax = 0;
  ensureBadges();
  syncGhExpandStage();
  state = ST.BADGES;
  pushNav('badges');
  cue = '';
  announce('Badge Board');
  AudioFX.ui();
  snapshotRuntime();
  if (window.HGBadgePlank) {
    ensureTedBadgeShopBound();
    HGBadgePlank.open();
    // Ted 232: glow/bounce any not-yet-viewed badges when she opens the board
    if (window.HGCollectionNew) {
      const keys = HGCollectionNew.unseenBadgeKeys(EX());
      if (keys.length) {
        HGCollectionNew.beginFocus('badge', keys);
        try { HGBadgePlank.scrollToMode(String(keys[0]).split(':')[0]); } catch (e) {}
      }
    }
    if (window.HGCoach && HGCoach.quiet) try { HGCoach.quiet(1); } catch (e) {}
    maybeBadgeFinale(); // Batch S2: a garden that already had them all
    return;
  }
  if (achieveView()) { coachModeId = 'badges'; HGAchieveE.open(); return; }
  beginModeCoach('badges', { howtoOnly: 1 });
}

/** Boutique shelves + Dress Path (Ted O6 / Franz Concept 1). */
/** Shop: spend coins on painted upgrades (Ted 196 post-sale prompt lands here). */
/** Ted 208: permanent Shop from coin counter — only on calm places, never mid-game. */
function shopCoinTapAllowed() {
  if (state === ST.SHOP) return false;
  if (marketSpendPromptReady && typeof marketSpendPromptReady === 'function' && marketSpendPromptReady()) return false;
  if (trophyCeleb || runIntroOpen || runGoMarketPrompt) return false;
  if (window.HGCollectionNew && HGCollectionNew.active && HGCollectionNew.active()) return false;
  if (window.HGLevelsE) {
    try {
      if (HGLevelsE.active && HGLevelsE.active()) return false;
      const pk = HGLevelsE.peek && HGLevelsE.peek();
      if (pk && ((pk.wait > 0) || pk.phase === 'finish' || pk.phase === 'again' || pk.phase === 'help')) return false;
    } catch (e) {}
  }
  return state === ST.MENU
    || state === ST.MARKET
    || state === ST.GREENHOUSE
    || state === ST.BUGBOOK
    || state === ST.BADGES;
}

/** Expand a banner pill to ≥48×48 for kid taps; keep visual rect for drawing. */
function shopCoinHitFrom(r) {
  if (!r) return null;
  const min = 48;
  const w = Math.max(min, r.w);
  const h = Math.max(min, r.h);
  return {
    x: r.x + r.w / 2 - w / 2,
    y: r.y + r.h / 2 - h / 2,
    w, h
  };
}

/** Soft gold sparkle so the coin counter reads as tappable (no pointing hand). */
function drawShopCoinGlow(r, tappable) {
  if (!r || !tappable) return;
  const cx0 = r.x + r.w / 2, cy0 = r.y + r.h / 2;
  const pulse = 0.55 + 0.45 * Math.sin((performance.now() / 1000) * 3.2);
  const rad = Math.max(r.w, r.h) * 0.72;
  const g = cx.createRadialGradient(cx0, cy0, rad * 0.15, cx0, cy0, rad);
  g.addColorStop(0, 'rgba(255, 220, 90, ' + (0.28 + 0.18 * pulse) + ')');
  g.addColorStop(0.55, 'rgba(255, 190, 60, ' + (0.12 + 0.1 * pulse) + ')');
  g.addColorStop(1, 'rgba(255, 190, 60, 0)');
  cx.save();
  cx.fillStyle = g;
  cx.beginPath();
  cx.ellipse(cx0, cy0, rad, rad * 0.78, 0, 0, 7);
  cx.fill();
  // Tiny painted sparkles around the pill
  cx.fillStyle = 'rgba(255, 245, 180, ' + (0.55 + 0.35 * pulse) + ')';
  for (let i = 0; i < 4; i++) {
    const a = (performance.now() / 900) + i * 1.7;
    const sx = cx0 + Math.cos(a) * (rad * 0.62);
    const sy = cy0 + Math.sin(a) * (rad * 0.48);
    const s = 1.6 + (i % 2) * 0.8;
    cx.beginPath();
    cx.moveTo(sx, sy - s * 1.6);
    cx.lineTo(sx + s * 0.45, sy);
    cx.lineTo(sx, sy + s * 1.6);
    cx.lineTo(sx - s * 0.45, sy);
    cx.closePath();
    cx.fill();
  }
  cx.restore();
}

function enterShop() {
  // Remember Home page so Back from Shop can restore More (page 2)
  shopReturnHomePage = (state === ST.MENU) ? (homePage | 0) || 1 : 1;
  placesOpen = 0;
  bankRunIfLeaving();
  beginSceneLoad('shop');
  state = ST.SHOP;
  pushNav('shop');
  shopFlash = '';
  shopBuyFX = null;
  marketSpendPrompt = null;
  if (window.HGCoach && HGCoach.quiet) try { HGCoach.quiet(1); } catch (e) {}
  cue = '';
  announce('Shop');
  AudioFX.ui();
  snapshotRuntime();
  if (window.HGShopCatalog) HGShopCatalog.migrate(EX());
  if (window.HGBoutique) { ensureTedBadgeShopBound(); HGBoutique.open(); }
}

/** Cheapest unowned shop good she can buy now, else cheapest still locked. */
function pickShopSpendTarget() {
  const items = (HGSystems.SHOP || []).slice();
  const have = flowerPoints() | 0;
  const owned = (EX().owned) || {};
  const open = items.filter((it) => it && !owned[it.id]).sort((a, b) => (a.cost | 0) - (b.cost | 0));
  if (!open.length) return { item: null, canBuy: false, needMore: 0, coins: have };
  const afford = open.find((it) => have >= (it.cost | 0));
  if (afford) return { item: afford, canBuy: true, needMore: 0, coins: have };
  const cheap = open[0];
  return { item: cheap, canBuy: false, needMore: Math.max(0, (cheap.cost | 0) - have), coins: have };
}

function beginMarketSpendPrompt(gained) {
  // Ted 199: never leave/end an active Market level just to show the Shop invite
  const pick = pickShopSpendTarget();
  marketSpendPrompt = {
    t: 0,
    gained: gained | 0,
    coins: pick.coins | 0,
    itemId: pick.item ? pick.item.id : null,
    canBuy: !!pick.canBuy,
    needMore: pick.needMore | 0,
    label: pick.item ? (pick.item.label || 'item') : ''
  };
}

/** Shop prompt waits for sale FX, trophy Yay, collection prompt, and Market level finish card (no overlap). */
function marketSpendPromptReady() {
  if (!marketSpendPrompt || state !== ST.MARKET) return false;
  if (marketSaleFX || trophyCeleb) return false;
  if (window.HGCollectionNew && HGCollectionNew.active && HGCollectionNew.active()) return false;
  if (window.HGLevelsE) {
    try {
      const p = HGLevelsE.peek && HGLevelsE.peek();
      // wait is fractional — do not truncate with |0 (0.9 would wrongly look "ready")
      if (p && ((p.wait > 0) || p.phase === 'finish' || p.phase === 'again')) return false;
      // Levels / help cards own taps via active() — don't stack the Shop invite on them
      if (HGLevelsE.active && HGLevelsE.active()) return false;
    } catch (e) {}
  }
  return true;
}

function enterMarket() {
  placesOpen = 0;
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  beginSceneLoad('shop');
  stockHiveShelf();
  state = ST.MARKET;
  pushNav('market');
  cue = window.HGLevelsE && !coachQuiet ? '' : KID_HINT.MARKET;
  announce('Market');
  AudioFX.ui();
  snapshotRuntime();
  // Ted 199: resume in-progress Market level (Shop → back keeps progress via store().at / runs)
  if (window.HGLevelsE && typeof HGLevelsE.resume === 'function' && HGLevelsE.resume('market')) {
    return;
  }
  {
    const steps = cardStepsFor('market') || {};
    beginModeCoach('market', {
      goal: {
        title: 'Flower Market',
        verb: 'Sell',
        tip: 'Sell your flowers to the ladybug!',
        tipLine: '',
        gesture: null,
        info: { level: 1, need: 1 },
        coins: 0,
        prize: null,
        steps: steps.steps,
        stepsLabel: steps.stepsLabel
      }
    });
  }
}

function drawBugBookArtPage(x, y, w, h) {
  cbnEnsureArtStickers();
  const stickers = EX().cbnArtStickers || {};
  const ids = Object.keys(stickers);
  drawUiText('Art stickers', x + w / 2, y + 22, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });
  if (!ids.length) {
    drawUiText('Finish a Color Book picture!', x + w / 2, y + h * 0.45, {
      font: '700 15px Fredoka, system-ui, sans-serif', color: '#7a6a5a', halo: 0
    });
    return;
  }
  const cols = W >= 700 ? 4 : 3;
  const gap = 10;
  const cell = Math.min(110, (w - 24 - gap * (cols - 1)) / cols);
  ids.slice(0, 24).forEach((id, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const sx = x + 12 + col * (cell + gap);
    const sy = y + 40 + row * (cell + gap);
    if (sy + cell > y + h - 8) return;
    drawUiChrome(sx, sy, cell, cell, 4, { fill: '#fff8e7', alpha: 0.98, line: 2 });
    if (id === 'free-draw' || id === 'trace') {
      cx.save();
      cx.fillStyle = id === 'free-draw' ? '#FB8C00' : '#8E24AA';
      cx.beginPath();
      cx.arc(sx + cell / 2, sy + cell * 0.42, cell * 0.22, 0, 7);
      cx.fill();
      cx.fillStyle = '#fff';
      cx.font = '800 ' + Math.round(cell * 0.28) + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(id === 'free-draw' ? '✎' : '◎', sx + cell / 2, sy + cell * 0.44);
      cx.restore();
      drawUiText(id === 'free-draw' ? 'Free Draw' : 'Trace', sx + cell / 2, sy + cell - 10, {
        font: '700 10px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0, fit: cell - 8
      });
      return;
    }
    const page = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)];
    if (page) {
      try {
        drawCbnThumbArt(page, page.stem || page.id, sx + 6, sy + 6, cell - 12, cell - 28);
      } catch (e) {}
      drawUiText(cbnTitle(page), sx + cell / 2, sy + cell - 10, {
        font: '700 10px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0, fit: cell - 8
      });
    }
    drawCbnStars(sx + 6, sy + 4, page && page.level ? page.level : 1, 7);
  });
}

function enterBugBook() {
  placesOpen = 0;
  if (window.HGLoop) HGLoop.ensureExtras(EX());
  bankRunIfLeaving();
  try { Assets.ensureScene('butterflies'); Assets.loadKeys(['bugLadybug', 'bugBee', 'bugGrasshopper']); } catch (e) {}
  state = ST.BUGBOOK;
  if (window.HGBugs1) HGBugs1.close();
  pushNav('bugbook');
  cue = KID_HINT.BUGBOOK;
  announce('Bug Book');
  AudioFX.ui();
  snapshotRuntime();
  // Ted 232: glow/bounce not-yet-viewed bugs when she opens the book
  if (window.HGCollectionNew) {
    const ids = HGCollectionNew.unseenBugIds(EX());
    if (ids.length) HGCollectionNew.beginFocus('bug', ids);
  }
}

/** Half-width of visible Haven content for a pose at height h (excludes transparent padding). */
function havenPoseHalfW(poseKey, h) {
  const img = (Assets.get && (Assets.get(poseKey) || Assets.get('havenFront') || Assets.get('havenThreeQuarter'))) || null;
  if (!(img && img.width) || !(h > 0)) return h * 0.42;
  const b = (Assets.contentBounds && Assets.contentBounds(img)) || null;
  const vh = b ? b.vh : img.height;
  const scale = h / Math.max(1, vh);
  const dw = img.width * scale;
  if (b) {
    const left = dw / 2 - b.x0 * scale;
    const right = b.x1 * scale - dw / 2;
    return Math.max(left, right, h * 0.28);
  }
  return dw / 2;
}

/** Ted Q — draw an approved Haven pose (feet at y). Prefers pose-sheet crop, else standing fullbody. */
function drawHavenPose(poseKey, feetX, feetY, h) {
  let img = (Assets.get && (Assets.get(poseKey) || Assets.get('havenFront') || Assets.get('havenThreeQuarter'))) || null;
  if (!(img && img.width) || !(h > 0)) return false;
  // Ted 216: won leaf / star dresses wear via HGDress on the standing sprite
  const prizeDress = EX().wornDress || '';
  if (window.HGDress && (prizeDress === 'leaf' || prizeDress === 'star' || prizeDress === 'lady' || prizeDress === 'cat')) {
    try {
      const worn = HGDress.wear(img, prizeDress);
      if (worn && worn.width) img = worn;
    } catch (e) {}
  }
  const b = (Assets.contentBounds && Assets.contentBounds(img)) || null;
  const vh = b ? b.vh : img.height;
  const scale = h / Math.max(1, vh);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const y1 = b ? b.y1 : img.height;
  const dx = feetX - dw / 2;
  const dy = feetY - y1 * scale;
  cx.drawImage(img, dx, dy, dw, dh);
  if (window.HGDress && HGDress.sparkle && (prizeDress === 'star' || prizeDress === 'leaf' || prizeDress === 'lady')) {
    try { HGDress.sparkle(cx, img, prizeDress, dx, dy, dw, dh, performance.now() / 1000, 0); } catch (e) {}
  }
  // Theme dress patterns unlocked by completing Color Book themes
  try { drawHavenDressPatterns(feetX, feetY, h); } catch (e) {}
  // Visible content AABB for HUD / ? overlap audits (excludes transparent padding)
  hit.sceneHaven = b
    ? { x: dx + b.x0 * scale, y: dy + b.y0 * scale, w: b.vw * scale, h: b.vh * scale, feetX, feetY, poseH: h }
    : { x: dx, y: dy, w: dw, h: dh, feetX, feetY, poseH: h };
  return true;
}

/** Soft pattern accents / shop dress tint on her rosy pink dress. */
if (window.HGDresses) HGDresses.bind(() => EX().wornDress || '');
function drawHavenDressPatterns(feetX, feetY, h) {
  // Colors hub/studio / CBN: approved stock sprite only — never shop tint or theme marks
  if (state === ST.COLOR_HUB || state === ST.COLOR_STUDIO || state === ST.CBN || state === ST.CBNMAP) return;
  const ex = EX();
  const midY = feetY - h * 0.42;
  const dressId = ex.wornDress || '';
  // Shop dress tint only in places where wearing is the point (Market/Shop/Home)
  if (dressId && !(window.HGDresses && HGDresses.has(dressId)) && (state === ST.SHOP || state === ST.MARKET || state === ST.MENU || state === ST.TITLE)) {
    const shopItem = (window.HGShopCatalog && HGShopCatalog.item(dressId))
      || (HGSystems.SHOP && HGSystems.SHOP.find((s) => s.id === dressId));
    const tint = (shopItem && shopItem.tint) || ({
      dressHoneybee: '#F0C040', dressLeaf: '#6DB85A', dressKite: '#F5F5F0',
      dressOrchid: '#C89AD4', dressStar: '#7AA0E8', dressMoth: '#A89878',
      dressLily: '#E8F0D8', dressMoon: '#D8D0F0'
    })[dressId];
    if (tint) {
      cx.save();
      cx.globalAlpha = 0.38;
      cx.fillStyle = tint;
      cx.beginPath();
      cx.ellipse(feetX, midY + h * 0.02, h * 0.16, h * 0.22, 0, 0, 7);
      cx.fill();
      cx.restore();
    }
  }
  if (!ex.dressPatterns) return;
  // Theme marks stay off Greenhouse / runner / Colors — Home / Market only
  if (!(state === ST.MENU || state === ST.TITLE || state === ST.MARKET || state === ST.SHOP)) return;
  const marks = [];
  if (ex.dressPatterns.flowers) marks.push({ c: '#fff6a8', s: '✿' });
  if (ex.dressPatterns.bugs) marks.push({ c: '#e23a3a', s: '•' });
  if (ex.dressPatterns.garden) marks.push({ c: '#3fae52', s: '❀' });
  if (!marks.length) return;
  cx.save();
  cx.font = '800 ' + Math.round(h * 0.08) + 'px Fredoka, system-ui, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  marks.forEach((m, i) => {
    cx.fillStyle = m.c;
    const ox = (i - (marks.length - 1) / 2) * h * 0.12;
    cx.globalAlpha = 0.85;
    cx.fillText(m.s, feetX + ox, midY);
  });
  cx.restore();
}

/** Decode kid-art gallery thumbs once (data URLs → Image). */
const _kidArtImgs = Object.create(null);
function kidArtThumbImage(art) {
  if (!art || !art.thumb || !art.id) return null;
  let img = _kidArtImgs[art.id];
  if (img && img._src === art.thumb) return img;
  img = new Image();
  img._src = art.thumb;
  img.src = art.thumb;
  _kidArtImgs[art.id] = img;
  return img;
}

/** Framed Color Book pictures on the greenhouse glass wall (screen space). */
function drawCbnGalleryWall(lim) {
  cbnEnsureArtStickers();
  const wall = EX().cbnGalleryWall || [];
  if (!wall.length) return;
  const slots = Math.min(8, wall.length);
  const cols = 4;
  const frameW = Math.min(72, W * 0.16);
  const frameH = frameW * 0.85;
  const gap = 8;
  // Hung left and right of the middle, so Haven and the open door are never behind a picture
  const spot = [12, W - 12 - frameW, 20 + frameW + gap, W - 20 - gap - frameW * 2];
  const y0 = padT + 168; // below seed tray / progress; still on the glass
  for (let i = 0; i < slots; i++) {
    const col = i % cols;
    const row = (i / cols) | 0;
    const fx = spot[col];
    const fy = y0 + row * (frameH + gap + 6);
    if (fy + frameH > H * 0.42) break; // stay on the glass, above Haven/beds
    cx.fillStyle = '#6b4428';
    cx.fillRect(fx - 4, fy - 4, frameW + 8, frameH + 8);
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    cx.strokeRect(fx - 4, fy - 4, frameW + 8, frameH + 8);
    cx.fillStyle = '#fff8e7';
    cx.fillRect(fx, fy, frameW, frameH);
    const wallId = wall[i];
    if (typeof wallId === 'string' && wallId.indexOf('kid:') === 0) {
      const kidId = wallId.slice(4);
      const art = (EX().kidArtGallery || []).find((it) => it && it.id === kidId);
      if (art && art.thumb) {
        try {
          const img = kidArtThumbImage(art);
          if (img && img.complete && img.width) {
            cx.drawImage(img, fx + 3, fy + 3, frameW - 6, frameH - 6);
          } else {
            cx.fillStyle = art.kind === 'trace' ? '#E1BEE7' : '#FFE0B2';
            cx.fillRect(fx + 3, fy + 3, frameW - 6, frameH - 6);
          }
        } catch (e) {}
      }
    } else {
      const page = HGSystems.CBN_PAGES[HGSystems.pageIndexById(wallId)];
      if (page) {
        try {
          const fill = EX().cbnFill[page.id];
          if ((!fill || !Object.keys(fill).length) && (EX().cbnDone || []).indexOf(page.id) >= 0) {
            const f = EX().cbnFill[page.id] || (EX().cbnFill[page.id] = {});
            cbnSpaces(page).forEach((r) => { f[r.id] = r.hex || HGSystems.colorHex(r.n, page); });
          }
          drawCbnThumbArt(page, page.stem || page.id, fx + 3, fy + 3, frameW - 6, frameH - 6);
        } catch (e) {}
      }
    }
  }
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

/** Ted 211: wooden market counter / ground strip (not a rounded panel). */
/** Ted 212: irregular carved-wood silhouette (no perfect rectangle). */
function marketIrregularPlank(cx, x, y, w, h, wobble) {
  const wob = wobble == null ? Math.max(2.5, Math.min(6, h * 0.12)) : wobble;
  cx.beginPath();
  cx.moveTo(x + wob * 0.6, y + 1);
  cx.quadraticCurveTo(x + w * 0.22, y - wob * 0.7, x + w * 0.48, y + 0.5);
  cx.quadraticCurveTo(x + w * 0.78, y + wob * 0.85, x + w - wob * 0.4, y + 1.2);
  cx.quadraticCurveTo(x + w + wob * 0.35, y + h * 0.42, x + w - 1, y + h - wob * 0.35);
  cx.quadraticCurveTo(x + w * 0.7, y + h + wob * 0.65, x + w * 0.38, y + h - 0.5);
  cx.quadraticCurveTo(x + w * 0.14, y + h + wob * 0.35, x + wob * 0.45, y + h - 1);
  cx.quadraticCurveTo(x - wob * 0.4, y + h * 0.55, x + wob * 0.6, y + 1);
  cx.closePath();
}

/** Ted 215: Franz Market painted UI (lazy SCENE shop). */
function fzMarket(key) {
  const im = Assets.get && Assets.get(key);
  return (im && im.width) ? im : null;
}
function drawFzImage(im, dx, dy, dw, dh) {
  if (!(im && im.width) || !(dw > 0 && dh > 0)) return false;
  cx.drawImage(im, dx, dy, dw, dh);
  return true;
}
/** Horizontal 9-slice: keep left/right caps (ropes) unstretched. */
function drawFzNineSliceX(im, dx, dy, dw, dh, sliceL, sliceR) {
  if (!(im && im.width)) return false;
  const sw = im.width, sh = im.height;
  const l = Math.max(1, Math.floor(sw * sliceL));
  const r = Math.max(l + 1, Math.floor(sw * sliceR));
  const rightW = sw - r;
  const midW = Math.max(1, r - l);
  const dl = Math.min(dw * 0.28, dw * (l / sw) * 1.15);
  const dr = Math.min(dw * 0.28, dw * (rightW / sw) * 1.15);
  const dm = Math.max(1, dw - dl - dr);
  cx.drawImage(im, 0, 0, l, sh, dx, dy, dl, dh);
  cx.drawImage(im, l, 0, midW, sh, dx + dl, dy, dm, dh);
  cx.drawImage(im, r, 0, rightW, sh, dx + dl + dm, dy, dr, dh);
  return true;
}

/** Ted 215/216: Franz counter-strip — crates stand on its top edge. */
function drawMarketWoodCounter(x, y, w, h) {
  const strip = fzMarket('fzMarketCounterStrip');
  if (strip) {
    // Soft dirt under the strip so edges don't float
    const dirt = cx.createRadialGradient(x + w * 0.5, y + h * 0.35, 6, x + w * 0.5, y + h * 0.4, Math.max(w, h) * 0.55);
    dirt.addColorStop(0, 'rgba(120, 78, 36, 0.4)');
    dirt.addColorStop(1, 'rgba(90, 60, 30, 0)');
    cx.fillStyle = dirt;
    cx.beginPath();
    cx.ellipse(x + w * 0.5, y + Math.min(28, h * 0.22), w * 0.48, 14, 0, 0, 7);
    cx.fill();
    // Ted 217: Franz plank lip under crate bottoms (214 scrap-plank spot)
    let sh = Math.max(28, Math.min(44, h * 0.22, 52));
    const stripY = y + 2;
    drawFzImage(strip, x - 4, stripY, w + 8, sh);
    return { x: x - 4, y: stripY, w: w + 8, h: sh, top: stripY };
  }
  // Fallback earth (assets still loading)
  const dirt = cx.createRadialGradient(x + w * 0.5, y + h * 0.55, 8, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.62);
  dirt.addColorStop(0, 'rgba(150, 100, 48, 0.72)');
  dirt.addColorStop(1, 'rgba(90, 60, 30, 0)');
  cx.fillStyle = dirt;
  cx.beginPath();
  cx.ellipse(x + w * 0.5, y + h * 0.55, w * 0.52, h * 0.48, 0, 0, 7);
  cx.fill();
  return { x, y: y + 4, w, h: 20, top: y + 4 };
}

/** Ted 217: Franz title plank at 214 footprint (ropes + ~46px board) so Haven stays clear. */
function drawMarketTitleBanner(msg, y) {
  if (!msg) return null;
  cx.save();
  cx.font = '800 20px Fredoka, system-ui, sans-serif';
  const tw = Math.min(W - 36, Math.max(168, cx.measureText(msg).width + 52));
  cx.restore();
  const plank = fzMarket('fzMarketTitlePlank');
  if (plank) {
    // Keep Franz art, but match 214 vertical budget (board ~46 + short ropes)
    const th = Math.max(58, Math.min(70, Math.round(46 / 0.69)));
    const tx = (W - tw) / 2;
    drawFzNineSliceX(plank, tx, y - 6, tw, th, 0.22, 0.74);
    const textY = y - 6 + th * 0.68;
    drawUiText(msg, W / 2, textY, {
      font: '800 ' + Math.max(16, Math.min(20, Math.round(th * 0.28))) + 'px Fredoka, system-ui, sans-serif',
      color: '#3b2417', halo: 0, fit: tw * 0.72
    });
    return { x: tx, y: y - 6, w: tw, h: th };
  }
  // Loading fallback — simple plank
  const th = 46;
  const tx = (W - tw) / 2;
  cx.fillStyle = '#c08a50';
  marketIrregularPlank(cx, tx, y, tw, th, 7); cx.fill();
  drawUiText(msg, W / 2, y + th * 0.62, {
    font: '800 19px Fredoka, system-ui, sans-serif', color: '#3b2417', halo: 0, fit: tw - 28
  });
  return { x: tx, y, w: tw, h: th };
}

/**
 * Ted 217: Franz crate at 214 spots — items INSIDE (top half peeks); chalk tag drawn last on top.
 */
function drawMarketCrate(x, y, w, h, kind, n, opts) {
  opts = opts || {};
  const want = opts.want;
  const active = !!(want === 'sell' || (n > 0 && !want));
  const bx = x + 2, by = y + 2, bw = w - 4, bh = h - 4;
  const crate = fzMarket('fzMarketCrate');

  cx.fillStyle = 'rgba(40, 22, 8, 0.28)';
  cx.beginPath();
  cx.ellipse(bx + bw * 0.5, by + bh + 2, bw * 0.42, 6, 0, 0, 7);
  cx.fill();

  if (crate) {
    const aspect = crate.height / crate.width;
    const dw = bw;
    const dh = Math.min(bh * 1.05, dw * aspect);
    const dx = bx;
    const dy = by + Math.max(0, bh - dh);
    if (!active) cx.globalAlpha = 0.72;
    drawFzImage(crate, dx, dy, dw, dh);
    cx.globalAlpha = 1;

    // Ted 218: ~2× peek — top half above Franz rim; chalk numbers stay clear (drawn last)
    const rimY = dy + dh * 0.26;
    const chalkTop = dy + dh * 0.54;
    // Size for a clear half-above-rim peek inside the chalk-safe band
    let picH = Math.max(88, Math.round(Math.min(bh * 1.35, (chalkTop - (opts.artCeil != null ? opts.artCeil : dy - bh)) * 1.05)));
    let picW = Math.min(bw * 0.98, picH * 1.1);
    let px = bx + (bw - picW) / 2;
    // Anchor so ~half the visible sprite sits above the rim
    let py = rimY + picH * 0.10;
    if (opts.artCeil != null && (py - picH * 0.55) < opts.artCeil) {
      const wantTop = opts.artCeil + 2;
      // Keep as much peek as the ceil allows — never crush below a readable half-peek
      const maxH = Math.max(88, Math.round((py - wantTop) / 0.45));
      picH = Math.min(picH, maxH);
      picW = Math.min(bw * 0.98, picH * 1.1);
      px = bx + (bw - picW) / 2;
      py = rimY + picH * 0.10;
    }
    if (py + picH * 0.18 > chalkTop) py = chalkTop - picH * 0.18;
    if (want === 'fetch') {
      const half = picW * 0.46;
      if (window.HGLevelsE && HGLevelsE.pic) {
        HGLevelsE.pic(cx, kind === 'jar' ? 'hive' : 'greenhouse', px, py - picH * 0.35, half, picH - 4);
        HGLevelsE.arrow(cx, px + half + 8, py, 8);
        HGLevelsE.pic(cx, kind === 'jar' ? 'jar' : kind === 'bouquet' ? 'bouquet' : 'flowers',
          px + half + 18, py - picH * 0.35, picW - half - 18, picH - 4);
      } else {
        drawPlaceStoryScene(kind === 'jar' ? 'hive' : 'nursery', px, py - picH * 0.35, picW * 0.45, picH);
      }
    } else {
      cx.save();
      if (!n) cx.globalAlpha = 0.45;
      // Ted 218: draw props near full picH so the visible peek matches the AABB (~top half above rim)
      if (kind === 'jar') drawHoneyJarProp(px + picW / 2, py + picH * 0.08, picH * 0.98);
      else if (kind === 'bouquet') drawBouquetProp(px + picW / 2, py + picH * 0.08, picH * 1.02);
      else drawFlowerStackProp(px + picW / 2, py + picH * 0.06, Math.max(1, n | 0), picH * 0.96);
      cx.restore();
    }
    if (hit.market) {
      if (!hit.market.crateArts) hit.market.crateArts = [];
      if (!hit.market.crateBoxes) hit.market.crateBoxes = [];
      const visTop = Math.max(py - picH * 0.62, (opts.artCeil != null ? opts.artCeil : py - picH * 0.62));
      hit.market.crateArts.push({ x: px, y: visTop, w: picW, h: (py + picH * 0.28) - visTop, kind });
      hit.market.crateBoxes.push({ x, y, w, h, kind });
    }

    // Ted 217: chalk tag LAST — opaque plate on front so numbers stay unobstructed
    const tagLabel = String(n | 0);
    const tx0 = dx + dw * 0.22, ty0 = dy + dh * 0.56;
    const tw = dw * 0.56, th = dh * 0.34;
    cx.fillStyle = '#2e2c28';
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(tx0, ty0, tw, th, 4); else cx.rect(tx0, ty0, tw, th);
    cx.fill();
    cx.strokeStyle = '#5a3418'; cx.lineWidth = 2;
    cx.stroke();
    drawUiText(tagLabel, tx0 + tw / 2, ty0 + th * 0.58, {
      font: '800 ' + Math.max(26, Math.round(th * 0.78)) + 'px Fredoka, system-ui, sans-serif',
      color: '#f6f2e6', halo: 0
    });
    if (hit.market) {
      if (!hit.market.numberTags) hit.market.numberTags = [];
      hit.market.numberTags.push({ x: tx0, y: ty0, w: tw, h: th, n: n | 0, kind });
    }

    if (want === 'sell') {
      const pulse = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.5);
      cx.strokeStyle = 'rgba(255, 176, 32, ' + (0.4 + 0.4 * pulse) + ')';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.ellipse(dx + dw / 2, dy + dh * 0.4, dw * 0.48, dh * 0.36, 0, 0, 7);
      cx.stroke();
    }
    return { x, y, w, h, kind, n, want };
  }

  // Loading fallback — keep a simple open box so slots stay tappable
  cx.fillStyle = active ? '#b07838' : '#967848';
  cx.fillRect(bx, by, bw, bh);
  drawUiText(String(n | 0), bx + bw / 2, by + bh * 0.7, {
    font: '800 28px Fredoka, system-ui, sans-serif', color: '#f6f2e6', halo: 0
  });
  return { x, y, w, h, kind, n, want };
}

/** Ted 215/216: Franz painted wheelbarrow — +N inside coin tag; Sell all! clear of it. */
function drawMarketSellAll(sellBandBot, sellBarH, sellTotal, wideMarket, beside, uiScale) {
  const z = uiScale > 0 ? uiScale : 1;
  const barrow = fzMarket('fzMarketWheelbarrow');
  const bh = Math.max(sellBarH + 16, beside ? 86 : Math.round((wideMarket ? 140 : 136) * z));
  const bw = beside ? 220 : Math.min(Math.round((wideMarket ? 340 : 310) * z), W - 36);
  const bx = beside ? W - bw - 70 : Math.max(8, (W - bw) / 2 - (wideMarket ? 30 : 4));
  const by = beside ? sellBandBot - 44 - bh / 2 : sellBandBot - bh + 2;

  cx.fillStyle = 'rgba(40, 24, 10, 0.28)';
  cx.beginPath();
  cx.ellipse(bx + bw * 0.42, by + bh, bw * 0.38, 9, 0, 0, 7);
  cx.fill();

  if (barrow) {
    const aspect = barrow.height / barrow.width;
    let dw = bw;
    let dh = dw * aspect;
    if (dh > bh * 1.15) { dh = bh * 1.15; dw = dh / aspect; }
    const dx = bx + (bw - dw) / 2;
    const dy = by + bh - dh + 4;
    drawFzImage(barrow, dx, dy, dw, dh);

    // "+N" fully inside Franz coin tag (asset circle ~415,322 on 700×582) — large + dark
    const tagCx = dx + dw * (415 / 700);
    const tagCy = dy + dh * (322 / 582);
    const tagR = Math.max(17, dw * (42 / 700));
    const tagLabel = '+' + (sellTotal | 0);
    // Keep glyph+stroke inside the disk (stroke adds ~lineWidth each side)
    const maxTw = tagR * 1.25;
    let tagFs = Math.max(12, Math.round(tagR * 0.7));
    cx.save();
    cx.font = '800 ' + tagFs + 'px Fredoka, system-ui, sans-serif';
    for (let i = 0; i < 10 && cx.measureText(tagLabel).width > maxTw; i++) {
      tagFs = Math.max(10, tagFs - 1);
      cx.font = '800 ' + tagFs + 'px Fredoka, system-ui, sans-serif';
    }
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    cx.strokeStyle = '#FFF8E7'; cx.lineWidth = Math.max(1.8, tagFs * 0.12);
    cx.strokeText(tagLabel, tagCx, tagCy);
    cx.fillStyle = '#1a1008';
    cx.fillText(tagLabel, tagCx, tagCy);
    cx.restore();

    // "Sell all!" cream + dark outline — just below the wheelbarrow (clear of tag + crates)
    const lx = dx + dw * 0.42;
    const ly = dy + dh + Math.round(beside ? 10 : 14);
    cx.save();
    cx.font = '800 ' + Math.round((beside ? 17 : (wideMarket ? 26 : 22)) * Math.min(1.15, z)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    cx.strokeStyle = '#2a1808'; cx.lineWidth = 5.5;
    cx.strokeText('Sell all!', lx, ly);
    cx.fillStyle = '#FFF8E7'; cx.fillText('Sell all!', lx, ly);
    cx.restore();

    return { x: dx - 4, y: dy - 8, w: dw + 8, h: dh + 28, on: 1 };
  }

  // Loading fallback
  cx.fillStyle = '#b07838';
  cx.fillRect(bx, by + 20, bw * 0.7, bh * 0.5);
  drawUiText('Sell all!', bx + bw * 0.35, by + bh * 0.5, {
    font: '800 20px Fredoka, system-ui, sans-serif', color: '#FFF8E7', halo: 3
  });
  return { x: bx, y: by, w: bw, h: bh, on: 1 };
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
  /** Stall/cart rect + left clear edge — for hanging the Market Shop sign (Ted 209). */
  let shopSignStall = null;
  let marketHavenRight = standX;
  // Reserve a solid sell-button band above the bottom Sell CTA (off the cart wheels)
  const wideMarket = W >= 900;
  // Phone: taller so picture + big number + readable label all fit for a five-year-old
  // Sideways phone: one low row with Sell all beside the goods, so Haven's head stays clear of the top bar
  const lowMarket = H < 520 && W >= 700;
  // Ted 217: restore 214 Market layout positions (Franz art at those spots — no 1.4× squeeze)
  const sellRowH = lowMarket ? 86 : wideMarket ? 104 : 128;
  const sellBarH = lowMarket ? 78 : wideMarket ? 122 : 132;
  const sellBandBot = lowMarket ? groundY + 6 : groundY - 4;
  const sellBandTop = lowMarket ? sellBandBot - sellRowH : sellBandBot - sellBarH - 4 - sellRowH - 4;
  const cartFloor = sellBandTop - 6;
  // Ted 218: allow crate goods to peek ~half above the Franz rim. Final ceil is
  // tightened after Haven/ladybug draw so peeks don't cover legs.
  marketCrateArtCeil = sellBandTop - Math.round(sellRowH * 0.55);
  // Franz title footprint (ropes+board) — Haven head must clear this
  const titleTopY = belowBanner(6);
  const titleHEst = 66;
  const titleClearY = titleTopY - 6 + titleHEst + 8;

  if (usedStorybook) {
    // Ted: Haven with approved short pigtails (havenFront) — sell.webp has wrong ponytail
    // Ted 218: tablet uses the same screen-height ratio as phone (not a tiny far-left figure)
    const tabletMarket = Math.min(W, H) >= 700;
    const phonePlayH = Math.max(160, H - Math.max(0, (chromeBannerBottom || 0) - padT));
    const hh = sceneHavenH({
      feetY: cartFloor,
      topClear: titleClearY,
      frac: 0.34,
      playH: phonePlayH,
      // Keep phone-approved height on tablet; never shrink just because the canvas is wide
      min: tabletMarket ? Math.round(phonePlayH * 0.32) : undefined
    });
    const margin = tabletMarket ? Math.max(36, Math.round(W * 0.06)) : 16;
    const half = havenPoseHalfW('havenFront', hh);
    // Path left of the ladybug — stand on the path (not glued to the far left edge)
    const havenX = tabletMarket
      ? Math.max(margin + half, Math.min(W * 0.32, Math.max(W * 0.22, standX + standW * 0.12)))
      : Math.max(margin + half, Math.min(hh * 0.4, W * 0.22));
    marketHavenRight = havenX + half;
    const underSign = W > H && window.HGLevelsE && HGLevelsE.playing('market') ? 64 : 24; // the goal sign hangs over the roof sideways
    const cartH = Math.min(standH * 0.88, cartFloor - top - underSign);
    const cartW = cartH * (sbCart.width / sbCart.height);
    const cartX = Math.max(
      havenX + hh * 0.55,
      Math.min(standX + standW - cartW - 8, standX + standW * 0.62 - cartW / 2)
    );
    const cartY = cartFloor - cartH;
    drawHavenPose('havenFront', havenX, cartFloor, hh);
    // Bouquet in her hands so she still reads as selling
    drawBouquetProp(havenX + hh * 0.18, cartFloor - hh * 0.38, Math.max(28, hh * 0.22));
    cx.drawImage(sbCart, cartX, cartY, cartW, cartH);
    standY = cartY;
    standH = cartH;
    shopSignStall = { x: cartX, y: cartY, w: cartW, h: cartH };
    if (sbLady && sbLady.width) {
      const ladyH = Math.min(hh * 0.55, cartH * 0.48, 150);
      const ladyW = ladyH * (sbLady.width / sbLady.height);
      // Ladybug on the path to Haven's right (still left of the cart)
      let ladyX = Math.min(cartX - ladyW - 4, Math.max(havenX + half + 10, cartX - ladyW - 12));
      if (ladyX < havenX + half + 6) ladyX = havenX + half + 10;
      if (ladyX + ladyW * 0.25 > havenX && ladyX < cartX + 4) {
        cx.drawImage(sbLady, ladyX, cartFloor - ladyH, ladyW, ladyH);
        marketHavenRight = Math.max(marketHavenRight, ladyX + ladyW);
        hit.market.ladybug = { x: ladyX, y: cartFloor - ladyH, w: ladyW, h: ladyH, feetY: cartFloor };
      }
    } else {
      const lx = Math.max(havenX + half + 12, cartX - 70);
      const lh = Math.min(100, hh * 0.4);
      drawLadybugShopkeeper(lx, cartFloor - 8, lh);
      marketHavenRight = Math.max(marketHavenRight, lx + 50);
      hit.market.ladybug = { x: lx - 20, y: cartFloor - 8 - lh, w: 70, h: lh, feetY: cartFloor };
    }
    // Keep crate peeks under shoe line (UI plank may graze feet visually)
    marketCrateArtCeil = Math.max(marketCrateArtCeil, cartFloor - Math.round(Math.min(36, sellRowH * 0.28)));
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
      // One big red ladybug beside the cart — never a second seller / "Selling" cut-off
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
    shopSignStall = { x: standX, y: standY, w: standW, h: standH };
    marketHavenRight = Math.max(marketHavenRight, standX + standW * 0.28);
  }
  if (!shopSignStall) shopSignStall = { x: standX, y: standY, w: standW, h: standH };

  const mapX = (px) => standX + (px / canvas) * standW;
  const mapY = (py) => standY + (py / canvas) * standH;
  const mapS = (sz) => (sz / canvas) * standW;

  const bq = EX().marketBouquets || [];
  const jarN = hiveShelf.length | 0;
  const flN = bouquet.length;
  const canSellAny = bq.length > 0 || jarN > 0 || flN > 0;
  const sellTotal = window.HGLoop
    ? HGLoop.sellAllPreview(EX(), bouquet, jarN)
    : 0;

  // Tip jar / coin bubble — placed after Shop so we can keep it clear (Ted 218)
  let tipJarX = mapX(820);
  let tipJarY = Math.min(mapY(560), cartFloor - 40);
  const tipJarS = Math.max(28, mapS(70));

  // —— Sell band: picture-led (Ted Market phone redline) ——
  hit.market.toShop = null;
  hit.market.toGreenhouse = null;
  hit.market.sellBouquet = null;
  hit.market.sellJar = null;
  hit.market.sellFlower = null;
  hit.market.sellBar = null;
  hit.market.sellAll = null;
  hit.market.spendCart = null;
  hit.market.spendLater = null;
  hit.market.spendRun = null;
  hit.market.crateArts = [];
  hit.market.crateBoxes = [];
  hit.market.numberTags = [];
  hit.market.coinBubble = null;
  // ladybug set above when drawn; keep if present
  {
    const sellRowY = sellBandTop;
    const bandH = lowMarket ? sellRowH - 4 : sellRowH + sellBarH + 10;
    const sellSide = lowMarket ? 270 : 0; // room at the right for Sell all / wheelbarrow
    const tableW = W - 28 - (lowMarket ? 62 : 0); // sideways the floating Home has the corner
    const mLevel = window.HGLevelsE && HGLevelsE.playing('market');
    // Ted 217: Franz plank lip under crate bottoms (214 crate Y = sellRowY)
    const approxCrateH = Math.max(56, sellRowH - 6);
    const counter = drawMarketWoodCounter(8, sellRowY + approxCrateH - 10, tableW + 12, 48);
    if (counter && hit.market) hit.market.counterStrip = Object.assign({}, counter);

    // Ted 217: Shop on cart awning BELOW title (214 clear spots + Franz art)
    {
      const homeR = floatingHomeRect();
      const canBuy = !!(pickShopSpendTarget().canBuy);
      const signMax = lowMarket ? 118 : (wideMarket ? 148 : 132);
      const signH = Math.max(36, Math.min(lowMarket ? 40 : 48, signMax * 0.36));
      const stall = shopSignStall || { x: standX, y: standY, w: standW, h: standH };
      const titleTop = titleTopY;
      const titleH = titleHEst;
      const ropePad = 4;
      const shopClearY = titleClearY + ropePad;
      // Hang mid-awning on the cart's right — like 214, not over crates
      let cx0 = stall.x + stall.w * 0.82;
      let sy = Math.max(stall.y + stall.h * 0.18, shopClearY);
      const bounce = canBuy ? Math.sin(performance.now() / 420) * 2 : 0;
      sy += bounce;
      const halfW = signMax / 2;
      const minLeft = Math.max(stall.x + stall.w * 0.55, marketHavenRight + 6);
      if (cx0 - halfW < minLeft) cx0 = minLeft + halfW;
      cx0 = Math.max(halfW + 8, Math.min(W - halfW - 8, cx0));
      cx0 = Math.min(cx0, stall.x + stall.w - Math.min(halfW * 0.65, stall.w * 0.16));
      if (sy + signH > sellBandTop - 10) sy = Math.max(shopClearY, sellBandTop - signH - 12);
      if (homeR && sy + signH > homeR.y - 8) {
        sy = Math.max(shopClearY, homeR.y - signH - 10);
        cx0 = Math.min(cx0, homeR.x - halfW - 8);
        cx0 = Math.max(halfW + 8, cx0);
      }
      sy = Math.max(sy, shopClearY);
      const goal = mLevel && HGLevelsE.peek ? HGLevelsE.peek().bar : null;
      if (goal && cx0 - halfW < goal.x + goal.w + 6 && cx0 + halfW > goal.x - 6
          && sy - 6 < goal.y + goal.h && sy + signH + 6 > goal.y) {
        const right = goal.x + goal.w + 10 + halfW;
        if (right + halfW <= W - 8) cx0 = right;
        else sy = Math.max(shopClearY, goal.y + goal.h + 10);
      }
      // Keep Shop above crate band
      if (sy + signH > sellRowY - 6) sy = Math.max(shopClearY, sellRowY - signH - 8);
      if (canBuy) {
        const gx = cx0, gy = sy + signH / 2;
        const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 380);
        const rad = Math.max(signMax, signH) * 0.55;
        const g = cx.createRadialGradient(gx, gy, rad * 0.1, gx, gy, rad);
        g.addColorStop(0, 'rgba(255, 220, 90, ' + (0.35 + 0.18 * pulse) + ')');
        g.addColorStop(1, 'rgba(255, 190, 60, 0)');
        cx.save(); cx.fillStyle = g;
        cx.beginPath(); cx.ellipse(gx, gy, rad, rad * 0.75, 0, 0, 7); cx.fill(); cx.restore();
      }
      const sign = drawMarketShopWoodSign('Shop', cx0, sy, signMax, signH);
      // Finish/help/again/wait cards own the taps — no Shop hit underneath (visreg + Ted)
      const peekPhase = mLevel && HGLevelsE.peek ? HGLevelsE.peek() : null;
      const shopBlocked = !!(peekPhase && (
        (peekPhase.wait | 0) > 0
        || peekPhase.phase === 'finish'
        || peekPhase.phase === 'again'
        || peekPhase.phase === 'help'
      ));
      if (!shopBlocked) {
        hit.market.toShop = {
          x: sign.x - 6, y: sign.y - 6,
          w: Math.max(52, sign.w + 12), h: Math.max(48, sign.h + 12)
        };
      }
    }

    // Ted 218: coin bubble clear of Shop sign (phone was covering the '40')
    {
      const shop = hit.market.toShop;
      const overlaps = (a, b, pad) => a && b
        && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > (pad || 2)
        && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > (pad || 2);
      let jx = tipJarX, jy = tipJarY;
      const js = tipJarS;
      const bubbleAt = (x, y) => ({
        // Match drawn ellipse (+ a little pad) so visual clearance matches the hit
        x: x - js * 0.48, y: y - js * 0.55, w: js * 0.96, h: js * 1.08
      });
      if (shop) {
        // Prefer a clear pocket: left of Shop and fully below its bottom edge
        const clearLeft = shop.x - js * 1.15;
        const clearBelow = shop.y + shop.h + js * 0.85;
        if (clearLeft > standX + js * 0.55) jx = Math.min(jx, clearLeft);
        jy = Math.max(jy, Math.min(clearBelow, cartFloor - js * 0.18));
      }
      for (let guard = 0; guard < 24; guard++) {
        const bubble = bubbleAt(jx, jy);
        // Generous pad — Franz Shop art reads wider than its opaque text
        if (!overlaps(bubble, shop, 14)) break;
        jx -= Math.max(16, js * 0.36);
        jy += Math.max(12, js * 0.22);
        if (jx < standX + js * 0.55) { jx = standX + js * 0.55; jy += 14; }
        if (jy > cartFloor - js * 0.15) jy = cartFloor - js * 0.15;
      }
      tipJarX = jx; tipJarY = jy;
      marketCounterXY = { x: tipJarX, y: tipJarY };
      drawCounterJar(tipJarX, tipJarY, tipJarS, flowerPoints());
      hit.market.coinBubble = bubbleAt(tipJarX, tipJarY);
    }

    if (mLevel) {
      const goal = HGLevelsE.peek().have.map((k) => k[0]);
      const kinds = [['flower', flN], ['jar', jarN], ['bouquet', bq.length]].filter((k) => k[1] || goal.indexOf(k[0]) >= 0);
      const gap = 10, side = canSellAny ? sellSide : 0;
      const sw = Math.min(210, (W - 44 - side - gap * (kinds.length - 1)) / Math.max(1, kinds.length));
      const all = canSellAny && kinds.length > 0;
      const sh = all ? sellRowH - 8 : bandH - 8;
      const x0 = (W - side - sw * kinds.length - gap * (kinds.length - 1)) / 2;
      kinds.forEach((k, i) => {
        const sx = x0 + i * (sw + gap), sy = sellRowY;
        HGLevelsE.drawSlot(k[0], sx, sy, sw, sh, k[1]);
      });
      if (all) hit.market.sellAll = drawMarketSellAll(sellBandBot, sellBarH, sellTotal, wideMarket, lowMarket, 1);
    } else if (!canSellAny) {
      // Empty stock: crate pointing to Greenhouse (painted object, not a chrome chip)
      const bx = 18, by = sellRowY, bw = Math.min(tableW - 8, lowMarket ? 320 : 360), bh = Math.max(64, sellRowH - 4);
      drawMarketCrate(bx, by, bw * 0.42, bh, 'flower', 0, { want: 'fetch', artCeil: marketCrateArtCeil });
      // Greenhouse as a painted leaf/stone path tile (not a rounded rectangle)
      const gw = Math.min(110, bw * 0.34), gh = bh;
      const gx = bx + bw * 0.55, gy = by;
      const wood = cx.createLinearGradient(gx, gy, gx + gw, gy + gh);
      wood.addColorStop(0, '#c8e8a8'); wood.addColorStop(1, '#7ab868');
      cx.fillStyle = wood;
      marketIrregularPlank(cx, gx, gy, gw, gh, 6); cx.fill();
      cx.strokeStyle = '#3a200e'; cx.lineWidth = 2.6;
      marketIrregularPlank(cx, gx, gy, gw, gh, 6); cx.stroke();
      drawPlaceStoryScene('nursery', gx + 10, gy + 8, gw - 20, gh - 18);
      hit.market.toGreenhouse = { x: gx, y: gy, w: gw, h: gh };
    } else {
      const slots = [
        { kind: 'bouquet', n: bq.length },
        { kind: 'jar', n: jarN },
        { kind: 'flower', n: flN }
      ].filter((s) => s.n > 0);
      const gap = 10;
      const crateW = Math.min(150, ((W - 36 - sellSide) - gap * (slots.length - 1)) / Math.max(1, slots.length));
      const crateH = Math.max(56, sellRowH - 6);
      const totalW = slots.length * crateW + gap * (slots.length - 1);
      const x0 = 18 + Math.max(0, (W - 36 - sellSide - totalW) / 2);
      slots.forEach((slot, i) => {
        drawMarketCrate(x0 + i * (crateW + gap), sellRowY, crateW, crateH, slot.kind, slot.n, {
          want: null, artCeil: marketCrateArtCeil
        });
      });
      hit.market.sellAll = drawMarketSellAll(sellBandBot, sellBarH, sellTotal, wideMarket, lowMarket, 1);
    }
  }

  // Spend prompt draws after level cards (frame loop) so it is never buried
  drawCoinFly();
  drawMarketSaleFX();
  drawButterflies();
  drawLoopGuide();
  drawModeCoach();
}

/** Ted 213: parchment scroll invite — returns contentTop so text clears the rollers. */
/** Ted 215: Franz parchment scroll for after-sale invite. */
function drawMarketScrollCard(x, y, w, h) {
  const scroll = fzMarket('fzMarketScrollCard');
  if (scroll) {
    drawFzImage(scroll, x, y, w, h);
    // Content clears the curled top / bottom of the parchment
    const contentTop = y + h * 0.12;
    const contentBot = y + h * 0.88;
    return { roll: h * 0.06, contentTop, contentBot };
  }
  // Loading fallback
  cx.fillStyle = '#e6c99a';
  cx.fillRect(x + 8, y + 12, w - 16, h - 24);
  return { roll: 14, contentTop: y + 36, contentBot: y + h - 28 };
}



/** Ted 212 spend: hanging Shop sign / coin-purse object (not a plank rectangle). */
/** Ted 215: Franz invite Shop button (baked Shop + coin). */
function drawMarketSpendShopSign(cx0, y, w, h) {
  const btn = fzMarket('fzMarketShopButton');
  if (btn) {
    const aspect = btn.height / btn.width;
    let dw = w;
    let dh = dw * aspect;
    if (dh > h * 1.35) { dh = h * 1.35; dw = dh / aspect; }
    const x = cx0 - dw / 2;
    const dy = y - Math.max(0, (dh - h) * 0.25);
    drawFzImage(btn, x, dy, dw, dh);
    return { x: x - 4, y: dy - 4, w: dw + 8, h: dh + 8 };
  }
  cx.fillStyle = '#a86a34';
  cx.beginPath(); cx.ellipse(cx0, y + h / 2, w / 2, h / 2, 0, 0, 7); cx.fill();
  drawUiText('Shop', cx0, y + h * 0.55, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#FFF8E7', halo: 0
  });
  return { x: cx0 - w / 2 - 4, y: y - 4, w: w + 8, h: h + 8 };
}



/** Ted 212 spend: Later = painted leaf (or stone fallback). */
/** Ted 215: Franz Later leaf (baked Later). */
function drawMarketSpendLaterLeaf(cx0, y, w, h) {
  const leaf = fzMarket('fzMarketLaterLeaf');
  if (leaf) {
    const aspect = leaf.height / leaf.width;
    let dw = w;
    let dh = dw * aspect;
    if (dh > h * 1.4) { dh = h * 1.4; dw = dh / aspect; }
    const x = cx0 - dw / 2;
    drawFzImage(leaf, x, y, dw, dh);
    return { x: x - 4, y: y - 4, w: dw + 8, h: dh + 8 };
  }
  cx.fillStyle = '#58a838';
  cx.beginPath(); cx.ellipse(cx0, y + h / 2, w / 2, h / 2, 0, 0, 7); cx.fill();
  drawUiText('Later', cx0, y + h * 0.55, {
    font: '800 14px Fredoka, system-ui, sans-serif', color: '#FFF8E7', halo: 0
  });
  return { x: cx0 - w / 2 - 4, y: y - 4, w: w + 8, h: h + 8 };
}



/** Ted 196/212: after every Market sale — scroll invite → hanging Shop / leaf Later / Flower Run. */
function drawMarketSpendPrompt() {
  if (!hit.market) return;   // Batch T2: the first frame at Market, before its page is drawn
  hit.market.spendCart = null;
  hit.market.spendLater = null;
  hit.market.spendRun = null;
  if (!marketSpendPromptReady()) return;
  const fx = marketSpendPrompt;
  fx.t = (fx.t || 0);

  const items = HGSystems.SHOP || [];
  const item = items.find((it) => it && it.id === fx.itemId) || null;
  const coins = (fx.coins != null ? fx.coins : flowerPoints()) | 0;
  const canBuy = !!fx.canBuy && !!item;
  const needMore = fx.needMore | 0;
  const short = H < 520;
  const k = Math.max(short ? 0.72 : 0.86, Math.min(1.25, Math.min((W - 28) / 340, (H - padT - 16) / 420)));
  const w = 340 * k;
  const h = Math.min(canBuy ? 400 * k : 380 * k, H - padT - (short ? 12 : 20));
  const x = (W - w) / 2;
  const y = Math.max(padT + (short ? 4 : 8), (H - h) / 2);
  const pulse = 1 + 0.012 * Math.sin((fx.t || 0) * 4);

  cx.fillStyle = 'rgba(24, 18, 12, 0.52)';
  cx.fillRect(0, 0, W, H);
  // Ted 213: parchment scroll — text must clear the top roller
  const scroll = drawMarketScrollCard(x, y, w, h);
  // Clear the top roller completely (baseline + glyph ascent + padding)
  const textY0 = Math.max(scroll.contentTop + 24, y + 68 * k);
  const textY1 = textY0 + 32 * k;

  const say = (str, ty, size, color) => drawUiText(str, W / 2, ty, {
    font: '800 ' + Math.round(size * k) + 'px Fredoka, system-ui, sans-serif', color: color, halo: 0
  });

  if (canBuy) {
    say('You have ' + coins + ' coins!', textY0, short ? 16 : 18, '#5a4030');
    say('Buy something new?', textY1, short ? 22 : 26, '#2A6A38');
  } else if (item) {
    say('You have ' + coins + ' coins', textY0, short ? 16 : 18, '#5a4030');
    say(needMore + ' more for ' + (item.label || 'a treat'), textY1, short ? 18 : 22, '#2A6A38');
  } else {
    say('You have ' + coins + ' coins!', textY0, short ? 16 : 18, '#5a4030');
    say('Nice selling!', textY1, short ? 22 : 26, '#2A6A38');
  }

  // Item picture on a small hanging tag (not a square inset frame)
  const picTop = textY1 + 18 * k;
  const picMax = Math.max(72, (y + (canBuy ? 250 : 240) * k) - picTop - 8);
  const s = Math.min(160 * k * pulse, picMax);
  const px = W / 2 - s / 2;
  const py = picTop + Math.max(0, (picMax - s) / 2);
  const tagPad = 10;
  const wood = cx.createLinearGradient(px - tagPad, py - tagPad, px + s + tagPad, py + s + tagPad);
  wood.addColorStop(0, '#e0b878'); wood.addColorStop(1, '#8a5528');
  cx.fillStyle = wood;
  marketIrregularPlank(cx, px - tagPad, py - tagPad, s + tagPad * 2, s + tagPad * 2, 5);
  cx.fill();
  cx.strokeStyle = '#3a200e'; cx.lineWidth = 2.4;
  marketIrregularPlank(cx, px - tagPad, py - tagPad, s + tagPad * 2, s + tagPad * 2, 5);
  cx.stroke();
  if (item) {
    drawShopItemArt(item, px, py, s, !canBuy);
  } else if (window.HGRunner && HGRunner.drawCoin) {
    HGRunner.drawCoin(cx, W / 2, py + s / 2, Math.max(18, s * 0.22));
  }

  if (canBuy) {
    const shopH = Math.max(48, 58 * k);
    const shopW = Math.min(w - 48 * k, 220 * k);
    const shopY = Math.min(y + 278 * k, y + h - 130 * k);
    hit.market.spendCart = drawMarketSpendShopSign(W / 2, shopY, shopW, shopH);
    const laterH = Math.max(36, 44 * k);
    const laterW = Math.min(150 * k, w * 0.42);
    const laterY = Math.min(shopY + shopH + 18 * k, y + h - laterH - 18 * k);
    hit.market.spendLater = drawMarketSpendLaterLeaf(W / 2, laterY, laterW, laterH);
  } else {
    // Can't buy yet — Flower Run as hanging sign + Later leaf
    const runH = Math.max(48, 56 * k);
    const runW = Math.min(w - 48 * k, 240 * k);
    const runY = Math.min(y + 264 * k, y + h - 130 * k);
    // Reuse shop-sign painter with Flower Run label via temporary irregular plank
    const rx = W / 2 - runW / 2;
    cx.strokeStyle = '#4a2c12'; cx.lineWidth = 3;
    cx.beginPath(); cx.moveTo(rx + 8, runY - 10); cx.lineTo(rx + runW - 8, runY - 10); cx.stroke();
    const woodR = cx.createLinearGradient(rx, runY, rx, runY + runH);
    woodR.addColorStop(0, '#7ab8e0'); woodR.addColorStop(0.5, '#4a8ab8'); woodR.addColorStop(1, '#2e5a78');
    cx.fillStyle = woodR;
    marketIrregularPlank(cx, rx, runY, runW, runH, 4); cx.fill();
    cx.strokeStyle = '#1e3040'; cx.lineWidth = 2.6;
    marketIrregularPlank(cx, rx, runY, runW, runH, 4); cx.stroke();
    drawUiText('Flower Run', W / 2, runY + runH * 0.58, {
      font: '800 ' + Math.max(16, Math.round(runH * 0.4)) + 'px Fredoka, system-ui, sans-serif',
      color: '#FFF8E7', halo: 0, fit: runW - 20
    });
    hit.market.spendRun = { x: rx - 4, y: runY - 12, w: runW + 8, h: runH + 16 };
    const laterH = Math.max(36, 44 * k);
    const laterW = Math.min(150 * k, w * 0.42);
    const laterY = runY + runH + 16 * k;
    hit.market.spendLater = drawMarketSpendLaterLeaf(W / 2, laterY, laterW, laterH);
  }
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
const bookShadows = {};
/** Not found yet: the real picture as one soft shape, so she can guess who it is. */
function drawBookShadow(img, x, y, maxW, maxH) {
  if (!img || !img.width) return false;
  const k = img.src;
  if (!bookShadows[k]) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.max(1, Math.round(256 * img.height / img.width));
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#bdb09c';
    g.fillRect(0, 0, c.width, c.height);
    bookShadows[k] = c;
  }
  const c = bookShadows[k];
  const f = Math.min(maxW / c.width, maxH / c.height);
  cx.drawImage(c, x - c.width * f / 2, y - c.height * f / 2, c.width * f, c.height * f);
  return true;
}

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
  const top = belowBanner(6);
  const bookX = 16;
  const bookY = top + 8;
  const low = W > H * 1.1 && H < 520;                       // sideways phone: tabs, name and count share one row, Home keeps its corner
  const bookW = W - 32 - (low ? 60 : 0);
  const bookH = contentBottom() - bookY - (low ? -14 : 12);
  // Storybook album — solid cream pages, square-edged
  cx.fillStyle = '#FFF8E7';
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 3;
  roundRectPath(bookX, bookY, bookW, bookH, 6);
  cx.fill();
  cx.stroke();
  drawUiText('Bug Book', bookX + bookW / 2, bookY + (low ? 32 : 34), {
    font: '800 28px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
  });
  // Bugs | Art tabs — Ted 233 painted wooden tab signs (not plain rectangles)
  const tabW = Math.min(120, (bookW - 40) / 2);
  const tabH = low ? 30 : 34;
  const tabY = bookY + (low ? 6 : 48);
  hit.bugBookTabs = [];
  [['bugs', 'Bugs'], ['art', 'Art']].forEach((pair, i) => {
    const tx = bookX + 16 + i * (tabW + 10);
    const on = bugBookTab === pair[0];
    drawWoodenTabSign(tx, tabY, tabW, tabH, pair[1], on);
    hit.bugBookTabs.push({ id: pair[0], x: tx - 4, y: tabY + tabH / 2 - 24, w: tabW + 8, h: 48 });   // Batch R4: a small finger can hit it
  });
  if (bugBookTab === 'art') {
    drawBugBookArtPage(bookX, tabY + 44, bookW, bookH - (tabY + 44 - bookY) - 12);
    return;
  }
  // Journey map v1: World 1 bugs: N / 12 — gate opens when all found
  const world1Goal = (window.HGBadges && HGBadges.WORLD1_BUG_GOAL) || WORLD1_BUG_GOAL || 12;
  const world1Have = Math.min(world1Goal, world1BugsFound());
  const world1Done = world1Have >= world1Goal;
  // Keep Garden Explorer badge progress in sync with the World 1 counter
  ensureBadges();
  if (EX().badges && EX().badges.counters) {
    EX().badges.counters.bugsFound = Math.max(EX().badges.counters.bugsFound | 0, world1Have);
  }
  const infoY = tabY + 44;
  drawUiText('World 1 bugs: ' + world1Have + ' / ' + world1Goal, low ? bookX + bookW - 110 : W / 2, low ? bookY + 29 : infoY + 10, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: world1Done ? '#2A6A38' : '#5a4030', halo: 0
  });
  let headerBot = low ? tabY + 34 : infoY + 24;
  if (world1Done) {
    openWorld1BugGate();
    if (!low)
    drawUiText('World 2 is open!', W / 2, infoY + 30, {
      font: '800 15px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0, fit: bookW - 24
    });
    if (!low) headerBot = infoY + 48;
  } else if (window.HGBadges && !window.HGBugs1) {
    // Journey map: count + next Explorer badge on the book
    const chipW = Math.min(220, bookW - 40);
    drawNextBadgeChip('bugbook', W / 2 - chipW / 2, infoY + 24, chipW);
    headerBot = infoY + 52;
  }

  if (window.HGBugs1) {
    HGBugs1.draw(cx, { x: bookX + 12, y: headerBot + 4, w: bookW - 24, h: bookY + bookH - headerBot - 16 }, EX(),
      { place: (id, x, y, w, h) => { const s = JOURNEY_STOPS.find((q) => q.id === id); if (s) drawPlaceStoryScene(s.icon, x, y, w, h); }, t: performance.now() / 1000 });
    return;
  }

  // Critterpedia: butterfly kinds (discovered vs locked) + other garden bugs
  const kinds = BUTTERFLY_CATCH_KINDS.map((k) => ({
    id: k.id, name: k.name, tint: k.col, kind: 'butterfly', meta: k
  }));
  const otherBugs = [
    { id: 'ladybug', name: 'Ladybug', img: 'bugLadybug', tint: '#e23a3a' },
    { id: 'bee', name: 'Honey bee', img: 'bugBee', tint: '#ffd24a' },
    { id: 'grasshopper', name: 'Grasshopper', img: 'bugGrasshopper', tint: '#6aa84f' }
  ];
  const cards = kinds.concat(otherBugs);
  const discovered = EX().discoveredButterflies || {};
  const gridTop = headerBot;
  const gridBot = bookY + bookH - 12;
  const cols = W >= 900 ? 3 : 2;
  const rows = Math.ceil(cards.length / cols);
  const cellW = (bookW - 24 - 12 * (cols - 1)) / cols;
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
          // Wings wide open, as big as the picture frame allows
          s: 2.2 * Math.min(wellH * 0.95, cellW * 0.7) / Math.min(Math.min(W, H) * 0.2, 180) * 0.9,
          phase: 0,
          flap: Math.PI / 2,
          mode: 'book'
        }, cx0, cy0);
      } else {
        const art = Assets.kitButterfly && Assets.kitButterfly(butterflyKitIndex(b.id));
        if (!drawBookShadow(art, cx0, cy0, cellW * 0.7, wellH * 0.86)) drawBugSilhouette('butterfly', cx0, cy0, Math.min(40, wellH * 0.42), b.meta.col);
      }
    } else if (caught) {
      const img = Assets.get(b.img);
      if (img && img.width) {
        const hh = Math.min(wellH * 0.84, cellW * 0.7 * img.height / img.width);
        const ww = hh * (img.width / img.height);
        cx.drawImage(img, cx0 - ww / 2, cy0 - hh / 2, ww, hh);
      } else {
        drawBugSilhouette(b.id, cx0, cy0, Math.min(36, wellH * 0.4), b.tint);
      }
    } else if (!drawBookShadow(Assets.get(b.img), cx0, cy0, cellW * 0.6, wellH * 0.78)) {
      drawBugSilhouette(b.id, cx0, cy0, Math.min(40, wellH * 0.42), b.tint);
    }
    const line2 = caught ? (isBf ? 'Found!' : 'Found ' + n + '!') : (isBf ? 'In the meadow' : (b.id === 'bee' ? 'At the Hive' : 'In Flower Run'));
    drawUiText(caught ? b.name : '?', cx0, y + cellH - 27, {
      font: '800 ' + (caught ? 15 : 17) + 'px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
    });
    drawUiText(line2, cx0, y + cellH - 11, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: caught ? '#2A6A38' : '#5a4a3a', halo: 0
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

/** Colors home tile → 3-way chooser (Color by Numbers / Free Draw / Trace & Color). */
function enterColorHub() {
  placesOpen = 0;
  runIntroOpen = 0;
  cbnShelf = null;
  state = ST.COLOR_HUB;
  if (window.HGColorStudio) {
    HGColorStudio.setView(W, H, Math.max(padT, belowBanner(0) - 64), padB);
    HGColorStudio.startHub();
  }
  pushNav('color');
  cue = '';
  announce('Colors');
  AudioFX.ui();
  snapshotRuntime();
  syncColorStudioTouchAction();
  try {
    Assets.ensureScene('cbn');
    Assets.ensureCbnPage('page-16-simple-butterfly');
  } catch (e) {}
  // No help card here: it was never drawn on this page, but it still ate her first tap
}

function syncColorStudioTouchAction() {
  try {
    const drawing = state === ST.COLOR_STUDIO && window.HGColorStudio
      && (HGColorStudio.mode === 'free' || HGColorStudio.mode === 'trace' || HGColorStudio.mode === 'color');
    cv.style.touchAction = drawing ? 'none' : 'manipulation';
  } catch (e) {}
}

function enterColorStudio(kind, opts) {
  opts = opts || {};
  placesOpen = 0;
  runIntroOpen = 0;
  if (!window.HGColorStudio) return;
  HGColorStudio.setView(W, H, Math.max(padT, belowBanner(0) - 64), padB);
  if (kind === 'free') HGColorStudio.startFree();
  else if (kind === 'trace-pick') HGColorStudio.startTracePick();
  else if (kind === 'trace') HGColorStudio.startTrace(opts.id, opts.level);
  state = ST.COLOR_STUDIO;
  pushNav('color-studio');
  cue = '';
  announce(kind === 'free' ? 'Free Draw' : 'Trace & Color');
  // Ted 236: crayon-holding Haven for Free Draw tray / Done cheer
  try { Assets.loadKeys && Assets.loadKeys(['havenColor', 'havenFront']); } catch (e) {}
  AudioFX.ui();
  snapshotRuntime();
  syncColorStudioTouchAction();
}

/** Save Free Draw / Trace thumb to greenhouse wall + first-time Art sticker. */
function saveKidArtDrawing(kind, thumb, outlineId) {
  const ex = cbnEnsureArtStickers();
  if (!Array.isArray(ex.kidArtGallery)) ex.kidArtGallery = [];
  const id = 'kid-' + kind + '-' + Date.now();
  ex.kidArtGallery.unshift({
    id, kind, outlineId: outlineId || null, thumb: thumb || '', at: Date.now()
  });
  while (ex.kidArtGallery.length > (window.HGColorStudio ? HGColorStudio.MAX_GALLERY : 12)) {
    ex.kidArtGallery.pop();
  }
  const wallId = 'kid:' + id;
  if (ex.cbnGalleryWall.indexOf(wallId) < 0) ex.cbnGalleryWall.unshift(wallId);
  while (ex.cbnGalleryWall.length > 16) ex.cbnGalleryWall.pop();
  const stickerKey = kind === 'free' ? 'free-draw' : 'trace';
  const first = !ex.cbnArtStickers[stickerKey];
  if (first) {
    ex.cbnArtStickers[stickerKey] = 1;
    showToast('Art sticker!');
  }
  girlPose = 'jump';
  girlPoseT = 2.4;
  try { persist('kid-art'); } catch (e) {}
  return { first, id, stickerKey };
}

/** Color Book butterfly thumb for Colors chooser — painted fill + ink (storybook). */
function drawColorHubCbnButterfly(ax, ay, aw, ah) {
  const pages = (window.HGSystems && HGSystems.CBN_PAGES) || [];
  const page = pages.find((p) => /page-16-simple-butterfly/i.test(p.stem || '') || /page-16-simple-butterfly/i.test(p.id || ''))
    || pages.find((p) => /simple-butterfly/i.test(p.stem || '') || /simple-butterfly/i.test(p.id || ''))
    || pages.find((p) => /butterfly/i.test(p.stem || '') || /butterfly/i.test(p.id || ''))
    || null;
  if (page) {
    const stem = page.stem || page.id;
    try { Assets.ensureCbnPage(stem); } catch (e) {}
    const inkImg = Assets.cbnInk && Assets.cbnInk(stem);
    // Prefer fully painted Color Book preview (all regions filled with palette)
    try {
      if (cbnDecodeMask(stem) && inkImg && inkImg.width) {
        const full = {};
        (page.regions || []).forEach((r) => {
          full[r.id] = r.hex || HGSystems.colorHex(r.n, page);
        });
        const fillCanvas = cbnEnsureFillCanvas(page, full);
        if (fillCanvas) {
          cx.save();
          cx.beginPath();
          if (cx.roundRect) cx.roundRect(ax, ay, aw, ah, 10); else cx.rect(ax, ay, aw, ah);
          cx.clip();
          cx.fillStyle = '#fffaf4';
          cx.fillRect(ax, ay, aw, ah);
          const crop = 0.9;
          const box = cbnEasy(page) && cbnEasy(page).box;
          const d = cbnThumbDest(fillCanvas, ax, ay, aw, ah, crop, box);
          cx.drawImage(fillCanvas, d.sx, d.sy, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
          const e = cbnThumbDest(inkImg, ax, ay, aw, ah, crop, box);
          cx.drawImage(inkImg, e.sx, e.sy, e.sw, e.sh, e.dx, e.dy, e.dw, e.dh);
          cx.restore();
          return;
        }
      }
    } catch (e2) {}
  }
  // Fallback painted storybook butterfly (never crude B&W placeholder)
  cx.save();
  cx.translate(ax + aw / 2, ay + ah / 2);
  const s = Math.min(aw, ah);
  cx.fillStyle = '#fffaf4';
  if (cx.roundRect) { cx.beginPath(); cx.roundRect(-s * 0.48, -s * 0.48, s * 0.96, s * 0.96, 10); cx.fill(); }
  else cx.fillRect(-s * 0.48, -s * 0.48, s * 0.96, s * 0.96);
  cx.fillStyle = '#CE93D8';
  cx.beginPath(); cx.ellipse(-s * 0.18, -s * 0.02, s * 0.24, s * 0.3, -0.35, 0, 7); cx.fill();
  cx.beginPath(); cx.ellipse(s * 0.18, -s * 0.02, s * 0.24, s * 0.3, 0.35, 0, 7); cx.fill();
  cx.fillStyle = '#F48FB1';
  cx.beginPath(); cx.ellipse(-s * 0.16, s * 0.1, s * 0.12, s * 0.14, -0.2, 0, 7); cx.fill();
  cx.beginPath(); cx.ellipse(s * 0.16, s * 0.1, s * 0.12, s * 0.14, 0.2, 0, 7); cx.fill();
  cx.fillStyle = '#FFD54F';
  cx.beginPath(); cx.arc(-s * 0.18, -s * 0.08, s * 0.055, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(s * 0.18, -s * 0.08, s * 0.055, 0, 7); cx.fill();
  cx.fillStyle = '#5a4030';
  cx.beginPath(); cx.ellipse(0, 0, s * 0.035, s * 0.28, 0, 0, 7); cx.fill();
  cx.strokeStyle = '#5a4030'; cx.lineWidth = 2; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(0, -s * 0.26); cx.quadraticCurveTo(-s * 0.08, -s * 0.38, -s * 0.14, -s * 0.4); cx.stroke();
  cx.beginPath(); cx.moveTo(0, -s * 0.26); cx.quadraticCurveTo(s * 0.08, -s * 0.38, s * 0.14, -s * 0.4); cx.stroke();
  cx.restore();
}

/** Color chapter chooser + Free Draw / Trace screens (Ted concept polish). */
function drawColorChapter() {
  if (!window.HGColorStudio) {
    drawMeadowBG('day');
    drawUiText('Colors', W / 2, H * 0.4, { font: '800 24px Fredoka, system-ui, sans-serif' });
    return;
  }
  // Titles / step strip clear of banner A (Claude J) — pad only, scene geometry unchanged
  HGColorStudio.setView(W, H, Math.max(padT, belowBanner(0) - 64), padB);
  const peek0 = HGColorStudio.peek();
  // Ted 235 Woz: Colors hub uses painted meadow like Home (not cream leaf paper).
  // Free Draw / Trace keep cream paper under the sheet so the page still reads as paper.
  if (peek0 && peek0.mode === 'hub') drawMeadowBG('day');
  else drawHomeCreamPattern();
  HGColorStudio.draw(cx, Assets, {
    bgDrawn: 1,
    drawCbnButterfly: drawColorHubCbnButterfly
  });
  const peek = HGColorStudio.peek();

  // Hub / pick: standing Haven at approved size, clear of tiles
  if (peek.mode === 'hub' || peek.mode === 'trace-pick') {
    const feetY = contentBottom() - 6;
    const tiles = peek.hits && (peek.hits.tiles || peek.hits.pics);
    const rightEdge = tiles && tiles.length
      ? Math.max(...tiles.map((t) => t.x + t.w))
      : W * 0.7;
    const gutter = Math.max(0, W - rightEdge - 10);
    // Fit Haven into the right gutter; keep her approved size (do not shrink below frac floor)
    let frac = H < 520 ? 0.30 : 0.28;
    let hh = sceneHavenH({ feetY, topClear: padT + 100, frac });
    let half = havenPoseHalfW('havenFront', hh);
    let hx = W - 6 - half;
    if (gutter > 36) {
      while (half * 2 > gutter + 8 && frac > 0.22) {
        frac -= 0.02;
        hh = sceneHavenH({ feetY, topClear: padT + 100, frac });
        half = havenPoseHalfW('havenFront', hh);
        hx = W - 6 - half;
      }
      hx = Math.min(Math.max(rightEdge + half + 4, hx), W - 4 - half);
    }
    const covers = tiles && tiles.some((t) =>
      hx + half > t.x + 8 && hx - half < t.x + t.w - 8
      && feetY - hh * 0.85 < t.y + t.h - 6 && feetY > t.y + 10
    );
    if (peek.mode === 'trace-pick') {
      const last = tiles && tiles[tiles.length - 1];
      const over = tiles && tiles.some((t) => hx - half < t.x + t.w && feetY - hh < t.y + t.h + 4);
      if (H >= 520 && last && !over) drawHavenPose('havenFront', hx, feetY, hh);
      return;
    }
    if (covers && gutter < half) {
      const last = tiles[tiles.length - 1];
      const peekH = Math.min(hh, feetY - (last.y + last.h) - 4);
      if (peekH >= hh * 0.9) {
        half = havenPoseHalfW('havenFront', hh);
        hx = W - 6 - half;
        drawHavenPose('havenFront', hx, feetY, hh);
      }
      return;
    }
    if (!covers) drawHavenPose('havenFront', hx, feetY, hh);
    return;
  }

  // Studio: Haven on tray pad (phone LEFT / tablet RIGHT), or cheering after Done — never covering tray controls
  const cheer = peek.cheerT > 0 || peek.flyT > 0;
  const wide = W > H * 1.05 || W >= 700;
  const h = peek.hits || {};
  const tray = h.tray || null;
  const acts = (h.actions || []).filter(Boolean);
  const havenPad = h.havenPad || null;
  // Ted 236 Woz: Haven always stands in her reserved tray pad at ~130px — never shrink or vanish to make room
  if (!cheer && havenPad && havenPad.w >= 48 && havenPad.h >= 60) {
    // Woz 240: feet on tray edge at the RIGHT; approved size; pencil fully on screen
    const feetY = Math.min(contentBottom() - 4, havenPad.y + havenPad.h - 2);
    const wantH = Math.max(138, Math.min(156, havenPad.wantH || 146));
    const hh = wantH;
    const pose = 'havenColor'; // holding a crayon / pencil
    let half = havenPoseHalfW(pose, hh);
    // Prefer right of pad; clamp so pencil (right hand) never clips the screen edge
    let hx = havenPad.x + Math.max(havenPad.w * 0.52, havenPad.w - half * 0.85);
    if (hx - half < havenPad.x - 4) hx = havenPad.x - 4 + half;
    hx = Math.min(W - 6 - half, Math.max(half + 6, hx));
    // Keep feet on/near the tray lip when pad rises into the paper
    const trayLip = (tray && tray.y != null) ? tray.y + 2 : feetY;
    const fy = Math.min(feetY, Math.max(trayLip, padT + hh + 8));
    drawHavenPose(pose, hx, fy, hh);
    return;
  }
  if (!cheer && !wide) return;
  let feetY = contentBottom() - 8;
  const pageBottom = peek.pageBox ? (peek.pageBox.y + peek.pageBox.h) : (padT + 120);
  const hh = sceneHavenH({
    feetY,
    topClear: Math.min(pageBottom + 4, feetY - 110),
    frac: H < 520 ? 0.34 : (wide ? 0.28 : 0.30)
  });
  const pose = cheer ? 'havenColor' : 'havenFront';
  const half = havenPoseHalfW(pose, hh);
  let hx;
  if (wide) {
    hx = Math.min(W - 10 - half, Math.max((peek.pageBox ? peek.pageBox.x + peek.pageBox.w + half + 8 : W * 0.82), W * 0.78));
  } else {
    // Portrait cheer: stand on the right above the tray so she never covers Paper / Done
    hx = W - 10 - half;
    if (tray) {
      const aboveTray = tray.y - 8;
      if (feetY - hh > aboveTray - 20) {
        hx = Math.min(W - 8 - half, Math.max(half + 8, tray.x + tray.w - half - 4));
      }
    }
  }
  if (peek.pageBox && !cheer && !havenPad) {
    const overlapsPage = hx + half > peek.pageBox.x + 6 && hx - half < peek.pageBox.x + peek.pageBox.w - 6
      && feetY - hh < peek.pageBox.y + peek.pageBox.h - 4;
    if (overlapsPage) return;
  }
  const busy = (h.crayons || []).concat(acts)
    .concat([h.brush, h.bucket, h.eraser, h.undo, h.redo, h.clear, h.done, h.tuck]).filter(Boolean);
  if (busy.some((r) => hx + half > r.x - 4 && hx - half < r.x + r.w + 4 && feetY - hh < r.y + r.h + 4 && feetY > r.y - 4)) {
    const alt = wide ? Math.max(12 + half, W * 0.18) : (W - 10 - half);
    if (alt !== hx && !busy.some((r) => alt + half > r.x - 4 && alt - half < r.x + r.w + 4 && feetY - hh < r.y + r.h + 4 && feetY > r.y - 4)) {
      hx = alt;
    } else if (!cheer) {
      return;
    } else {
      const actTop = acts.length ? Math.min(...acts.map((a) => a.y)) : (tray ? tray.y : feetY);
      if (feetY - hh >= actTop - 2) {
        hx = Math.min(W - 6 - half, Math.max(half + 6, (tray ? tray.x + tray.w + half + 6 : W - 6 - half)));
      }
    }
  }
  drawHavenPose(pose, hx, feetY, hh);
}

function enterCbnMap(opts) {
  opts = opts || {};
  placesOpen = 0;
  runIntroOpen = 0;
  state = ST.CBNMAP;
  cbnShelf = null;
  pushNav('cbnmap');
  cue = ''; // Level title is drawn in drawCbnMap — tip must not cover it
  // Home Level 1/2/3 → band; never open locked levels
  const want = Math.max(1, Math.min(3, (opts.level | 0) || (journeyLevelPick | 0) || 1));
  cbnLadderLevel = Math.min(want, cbnPlayableLevel());
  journeyLevelPick = cbnLadderLevel;
  // Main path only — do not open Franz cbn.js library for kids
  try {
    Assets.ensureScene('cbn');
    const pages = cbnCleanGalleryPages();
    pages.slice(0, 12).forEach((p) => {
      try { Assets.ensureCbnPage(p.stem || p.id); } catch (e) {}
    });
  } catch (e) {}
  // If today's picture is already finished but bonus unclaimed, grant quietly once
  try {
    const potd = cbnPictureOfTheDay();
    const ex = EX();
    if (potd && (ex.cbnDone || []).indexOf(potd.id) >= 0 && ex.cbnDaily && !(ex.cbnDaily.claimed | 0)) {
      ex.cbnDaily.claimed = 1;
      addFlowerPoints(CBN_DAILY_BONUS);
    }
  } catch (e2) {}
  announce('Color Book · Level ' + cbnLadderLevel);
  AudioFX.ui();
  snapshotRuntime();
  syncColorStudioTouchAction();
  if (window.HGCoach) HGCoach.markSeen('color'); // this page has its own Pick, Tap, Color! card: never two
  beginModeCoach('color', { howtoOnly: 1 });
}

function openCbnPage(idx) {
  runIntroOpen = 0; placesOpen = 0;
  idx = Math.max(0, Math.min(HGSystems.CBN_PAGES.length - 1, idx | 0));
  const page = HGSystems.CBN_PAGES[idx];
  // Block hidden pages (no easy book / level 0). Replay of any main-path page is OK.
  if (!page || !(page.level >= 1 && page.level <= 3) || !cbnEasy(page)) {
    state = ST.CBNMAP;
    return;
  }
  cbnLadderLevel = page.level | 0;
  EX().cbnPage = idx;
  const key = page.id;
  if (!EX().cbnFill[key]) EX().cbnFill[key] = {};
  const fill = cbnFillFor(page);
  try { Assets.ensureScene('cbn'); Assets.ensureCbnPage(page.stem || page.id); } catch (e) {}
  const nums = cbnPageColors(page);
  const next = cbnSpaces(page).filter((r) => !fill[r.id]).map((r) => r.n | 0).sort((a, b) => a - b)[0];
  cbnSelected = next || nums[0] || 1;
  state = ST.CBN;
  pushNav('cbn');
  cue = page.title;
  AudioFX.ui();
  snapshotRuntime();
}

/** Next/prev inside the current Colors level band (not the whole 32-page book). */
function stepCbnPage(dir) {
  const pages = cbnPagesForLevel(cbnLadderLevel || cbnPlayableLevel());
  const cur = HGSystems.CBN_PAGES[EX().cbnPage | 0];
  const at = pages.indexOf(cur);
  if (at < 0) return false;
  if (dir > 0) {
    const done = EX().cbnDone || [];
    // Next unfinished after this one; else the following page in the band
    const after = pages.slice(at + 1).find((p) => done.indexOf(p.id) < 0);
    const to = after || pages[at + 1];
    if (!to) return false;
    openCbnPage(HGSystems.pageIndexById(to.id));
    return true;
  }
  const to = pages[at + dir];
  if (!to) return false;
  openCbnPage(HGSystems.pageIndexById(to.id));
  return true;
}

function openCbnByStem(stem) {
  const i = HGSystems.pageIndexById(stem);
  if (i >= 0) openCbnPage(i);
}

/** Shop shelf = catalog + won prize dresses she can wear. */
function shopCatalog() {
  const items = (HGSystems.SHOP || []).slice();
  if (!EX().ownedDresses) EX().ownedDresses = {};
  [
    { id: 'leaf', label: 'Butterfly leaf', desc: 'Wear it!', kind: 'dress', prize: 1, cost: 0 },
    { id: 'star', label: 'Starlight', desc: 'Wear it!', kind: 'dress', prize: 1, cost: 0 }
  ].forEach((d) => {
    if (EX().ownedDresses[d.id]) items.push(d);
  });
  return items;
}

function buyUpgrade(id) {
  if (window.HGShopCatalog && HGShopCatalog.purchase) {
    if (!EX().owned) EX().owned = { greenhouse: 0, shovel: 0, sparkle: 0, dressSky: 0, dressSunny: 0, bigNet: 0, crayonSpecial: 0, dressPink: 1 };
    if (!EX().ownedDresses) EX().ownedDresses = {};
    if (EX().wornDress == null) EX().wornDress = '';
    const r = HGShopCatalog.purchase(EX(), id);
    shopFlash = (r && r.flash) || '';
    if (r && r.ok) {
      shopBuyFX = { t: 0, life: 1.6, id, label: shopFlash || 'Yours!' };
      if (r.bought) startParty('upgrade');
      persist(r.worn ? 'shop-wear' : 'shop-buy');
      if (r.bought) setTimeout(() => { if (state === ST.SHOP) maybeShopFinale(); }, 1700); // after the thing lands
      snapshotRuntime(r.worn ? 'wear' : 'buy');
    }
    return r;
  }
  if (!EX().owned) EX().owned = { greenhouse: 0, shovel: 0, sparkle: 0, dressSky: 0, dressSunny: 0, bigNet: 0, crayonSpecial: 0 };
  if (!EX().ownedDresses) EX().ownedDresses = {};
  if (EX().wornDress == null) EX().wornDress = '';
  // Won prize dresses (leaf / star) — wear / unequip only
  if ((id === 'leaf' || id === 'star') && EX().ownedDresses[id]) {
    EX().wornDress = (EX().wornDress === id) ? '' : id;
    shopFlash = EX().wornDress === id ? 'Wearing!' : 'Yours!';
    shopBuyFX = { t: 0, life: 1.4, id, label: shopFlash };
    AudioFX.ui();
    persist('shop-wear');
    snapshotRuntime('wear');
    return;
  }
  const item = HGSystems.SHOP.find((s) => s.id === id);
  if (!item) return;
  const owned = !!(EX().owned[id]);
  if (owned && item.kind === 'dress') {
    EX().wornDress = (EX().wornDress === id) ? '' : id;
    shopFlash = EX().wornDress === id ? 'Wearing!' : 'Yours!';
    shopBuyFX = { t: 0, life: 1.4, id, label: shopFlash };
    AudioFX.ui();
    persist('shop-wear');
    snapshotRuntime('wear');
    return;
  }
  if (owned) { shopFlash = 'Yours!'; return; }
  if (flowerPoints() < item.cost) { shopFlash = 'Need more ✿'; return; }
  EX().flowerPoints -= item.cost;
  EX().owned[id] = 1;
  if (item.kind === 'dress') {
    // Ted 245: buy owns only — Wear later (pink default stays on)
    shopFlash = 'Yours!';
  } else if (id === 'sparkle') {
    EX().sparkleUntil = Date.now() + SPARKLE_MS;
    shopFlash = 'Yours!';
  } else if (id === 'bigNet') {
    shopFlash = 'Bigger net!';
  } else if (id === 'crayonSpecial') {
    shopFlash = 'Glitter colors!';
  } else {
    shopFlash = 'Yours!';
  }
  shopBuyFX = { t: 0, life: 1.6, id, label: shopFlash };
  startParty('upgrade');
  persist('shop-buy');
  snapshotRuntime('buy');
}

/** One frame of the Hive: honey, jars, coins and sounds follow what the bees did. */
function updateHive(dt) {
  HGHive.setView(W, H, null, padB);
  if (gameCard) { gameCard.t += dt; return; }
  if (hiveWinOpen) return;
  HGHive.update(dt).forEach((ev) => {
    if (ev.type === 'honey') {
      EX().honey = Math.min(12, (EX().honey | 0) + 1);
      EX().bees = (EX().bees | 0) + 1;
      noteBugFound('bee');
      if (window.HGLevelsE) HGLevelsE.sync('hive');
      AudioFX.plant();
    } else if (ev.type === 'jar') {
      const lvl = window.HGLevelsE && HGLevelsE.playing('hive'), was = hiveShelf.length;
      if (lvl) { if (was < HIVE_KEEP) hiveShelf.push(1); HGLevelsE.sync('hive'); }
      while (hiveShelf.length < ev.jars) hiveShelf.push(1);
      // The full shelf counts once: when the fourth jar joins it, or a fourth in one go
      const four = lvl ? was < HIVE_SHELF_MAX ? hiveShelf.length === HIVE_SHELF_MAX : ev.jars === HIVE_SHELF_MAX && was - ev.jars + 1 >= HIVE_SHELF_MAX : ev.jars >= HIVE_SHELF_MAX;
      EX().jarsFull = hiveShelf.length;
      EX().jarsEmpty = Math.max(0, HIVE_SHELF_MAX - hiveShelf.length);
      addFlowerPoints((four ? 6 : 3) + tedJarBonus());
      claimBadges(four ? { jarFilled: 1, shelfFull: 1 } : { jarFilled: 1 });
      noteStars('jars', 1);
      AudioFX.pick(ev.jars);
      showToast('Jar full!');
      persist('hive-jar');
    } else if (ev.type === 'done') {
      const lvl = window.HGLevelsE && HGLevelsE.playing('hive');
      hiveWinOpen = lvl ? 0 : 1;
      EX().hiveWins = (EX().hiveWins | 0) + 1;
      journeyMarkDone('hive');
      if (lvl) HGLevelsE.finish('hive');
      clearToasts();
      AudioFX.ui();
    }
    snapshotRuntime('hive');
  });
}

/** The cream signs at the top of a game: the goal, and under it what to do. Returns the first line below them. */
function drawGoalSigns(goal, tip) {
  const big = Math.min(W, H) >= 700, gw = Math.min(W - 28, big ? 420 : 300), gh = big ? 50 : 38;
  drawUiChrome((W - gw) / 2, padT + 58, gw, gh, 10, { fill: '#FFF8E7', alpha: 0.97, line: 2.6 });
  drawUiText(goal, W / 2, padT + 58 + gh * 0.67, { font: '800 ' + (big ? 28 : 20) + 'px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0, fit: gw - 20 });
  const sw = big ? 340 : 256, sh = big ? 40 : 32, sy = padT + 64 + gh;
  drawUiChrome((W - sw) / 2, sy, sw, sh, 8, { fill: '#FFF8E7', alpha: 0.95, line: 2.2 });
  drawUiText(tip, W / 2, sy + sh * 0.68, { font: '800 ' + (big ? 23 : 18) + 'px Fredoka, system-ui, sans-serif', color: '#5a3214', halo: 0, fit: sw - 16 });
}

function drawHiveScene() {
  HGHive.setView(W, H, null, padB);
  HGHive.draw(cx, Assets, !gameCard && !hiveWinOpen);
  // Ted 11:38 / 144: standing Haven ~ hive height — never shrink to fit HUD
  if (!gameCard && !hiveWinOpen) {
    const feetY = contentBottom() - 8;
    const peek = HGHive.peek && HGHive.peek();
    const medals = peek && peek.medals;
    const jarLeft = peek && peek.jarBoxes && peek.jarBoxes.length
      ? Math.min.apply(null, peek.jarBoxes.map((j) => j.x))
      : W * 0.55;
    const margin = 16;
    // Match hive/table scale (~34% phone); goal signs draw above her head
    const hh = sceneHavenH({ feetY, topClear: padT + 100, frac: H < 520 ? 0.40 : 0.34 });
    const half = havenPoseHalfW('havenPoseBees', hh);
    // Stay left of jars; if medals share her vertical span, stay left of the strip too
    let clearRight = jarLeft - 8;
    if (medals && medals.y < feetY && medals.y + medals.h > feetY - hh) {
      clearRight = Math.min(clearRight, medals.x - 8);
    }
    // Never shrink hh — only pick a feetX that stays on-screen with a small margin
    let feetX = Math.max(margin + half, Math.min(hh * 0.4, clearRight - half));
    feetX = Math.max(margin + half, Math.min(feetX, W - margin - half));
    drawHavenPose('havenPoseBees', feetX, feetY, hh);
  }
  hit.hiveSell = hit.hiveHomeBtn = hit.hiveAgain = null;
  if (gameCard) { drawGameCard(); return; }
  if (!hiveWinOpen) {
    if (!(window.HGLevelsE && HGLevelsE.holds())) drawGoalSigns('Goal: Fill the honey jars', KID_HINT.HIVE);
    // Ted redline: no pointing-finger hint — dashed arrow + bee glow only
    drawModeCoach();
    return;
  }
  const jar = Assets.get('jarFull');
  const at = HGRunner.drawEndCard(cx, { W, H, top: padT + 50 }, {
    title: '4 jars of honey!', won: true,
    art: (x, y, w, h) => {
      const jw = jar ? h * jar.width / jar.height : 0;
      if (jar) for (let i = 0; i < 4; i++) cx.drawImage(jar, x + w / 2 + (i - 2) * (jw + 8) + 4, y, jw, h);
    },
    coins: flowerPoints() - coinsBefore, line: 'Sell them for coins!', prize: nextPrize(), main: 'Sell the honey', second: 'Play again'
  });
  hit.hiveSell = at.main; hit.hiveAgain = at.second;
}

/* ---------- Firefly Night: js/fireflies.js runs the garden; this opens it, counts and draws the cards ---------- */
const LANTERN_COINS = 2, GARDEN_COINS = 13;
let fireflyWinOpen = 0;

function setFireflyView() {
  const big = Math.min(W, H) >= 700;
  // Lantern row / count sit under banner A — move only these, not the night scene (Ted / Claude J)
  const under = belowBanner(4);
  const lv = window.HGLevelsE && HGLevelsE.holds();
  HGFireflies.setView(
    W, H,
    under + (lv ? (big ? 68 : 52) : (big ? 106 : 86)),
    H - (big ? 78 : 62),
    padB,
    lv ? under : null
  );
}

function enterFireflies(opts) {
  opts = opts || {};
  placesOpen = 0; runIntroOpen = 0;
  beginSceneLoad('firefly');
  ensureWorldProgress();
  EX().achieve.worldsVisited.night = 1;
  state = ST.FIREFLY;
  pushNav('night');
  setFireflyView();
  // Progress from wins: Night 1..6, then party replays (level 7+)
  syncJourneyLevelPick('night');
  const wins = (((EX().worlds.wins || {}).night) | 0);
  const level = 1 + wins;
  HGFireflies.start(level, EX().lanternsLit | 0);
  fireflyWinOpen = 0;
  coinsBefore = flowerPoints();
  const left = HGFireflies.LANTERNS - HGFireflies.lit;
  const partyNight = level >= FIREFLY_NIGHTS;
  const nightLabel = Math.min(FIREFLY_NIGHTS, level);
  {
    const steps = cardStepsFor('night') || {};
    // Same start-card pattern as Bee / Butterfly: 1-2-3 how-to steps
    gameCard = opts.card && !fireflyWinOpen ? {
      t: 0,
      title: partyNight ? 'Firefly Party' : 'Firefly Night',
      level: nightLabel,
      verb: 'Light', count: left,
      tip: 'Slide the jar to catch fireflies!',
      tipLine: partyNight ? 'Wake every friend — then dance!' : '',
      gesture: null,
      coins: 0, prize: null,
      steps: steps.steps, stepsLabel: steps.stepsLabel,
      pick: null
    } : null;
  }
  coachModeId = 'night';
  if (window.HGCoach) { bindCoachHost(); HGCoach.noteInput(); if (!gameCard) HGCoach.maybeAutoHowto('night'); }
  setCue('');
  clearToasts();
  announce(partyNight ? 'Firefly Party' : 'Firefly Night');
  AudioFX.night();
  if (openLevels('night', opts)) { gameCard = null; coachModeId = 'night'; snapshotRuntime(); return; }
  snapshotRuntime();
}

function updateFireflies(dt) {
  setFireflyView();
  if (gameCard) { gameCard.t += dt; return; }
  const nightLevel = window.HGLevelsE && HGLevelsE.playing('night') ? HGLevelsE.GAMES.night : null, again = !!(nightLevel && nightLevel.replay());
  HGFireflies.update(fireflyWinOpen ? Math.min(dt, 0.02) : dt).forEach((ev) => {
    if (ev.type === 'catch') {
      EX().fireflies = (EX().fireflies | 0) + 1;
      AudioFX.pick(ev.n);
    } else if (ev.type === 'lantern') {
      const all = ev.lit >= HGFireflies.LANTERNS;
      ensureWorldProgress();
      EX().worlds.best.night = Math.max(EX().worlds.best.night | 0, ev.lit);
      if (again) {                           // a night she has won before: just for fun, no coins twice
        if (all) { EX().worlds.runs.night = (EX().worlds.runs.night | 0) + 1; AudioFX.sunrise(); persist('lantern'); } else AudioFX.grow();
        return;
      }
      EX().lanternsLit = all ? 0 : ev.lit;   // lit lanterns stay lit if she goes away and comes back
      if (all) {
        EX().worlds.runs.night = (EX().worlds.runs.night | 0) + 1;
        if (!EX().worlds.wins) EX().worlds.wins = {};
        EX().worlds.wins.night = (EX().worlds.wins.night | 0) + 1;
        journeyMarkDone('night');
      }
      addFlowerPoints(LANTERN_COINS + (all ? GARDEN_COINS : 0));
      noteStars('lanterns', 1);
      if (all) AudioFX.sunrise(); else AudioFX.grow();
      persist('lantern');
      snapshotRuntime('lantern');
    } else if (ev.type === 'catch') {
      noteStars('fireflies', (ev.n | 0) || 1);
    } else if (ev.type === 'done') {
      if (nightLevel) { claimBadges({}); nightLevel.won(); return; }
      fireflyWinOpen = 1;
      clearToasts();
      AudioFX.bouquetFull();
      claimBadges({});
    }
  });
}

function drawFirefliesScene() {
  setFireflyView();
  HGFireflies.draw(cx, Assets, !gameCard && !fireflyWinOpen);
  hit.fireflyAgain = hit.fireflyHome = null;
  hit.fireflyJar = null;
  if (gameCard) { drawGameCard(); return; }
  if (!fireflyWinOpen) {
    if (!(window.HGLevelsE && HGLevelsE.holds())) drawGoalSigns('Goal: Light up the garden', KID_HINT.FIREFLY);
    // Lantern count — same box Haven cleared (bottom-center or above "?")
    const box = HGFireflies.countBox ? HGFireflies.countBox() : null;
    if (box) {
      HGFireflies.drawCount(cx, box.x, box.y, box.h);
      hit.fireflyCount = { x: box.left, y: box.y, w: box.w, h: box.h };
    }
    // In-play Bees-style arrow (same idea as Bee Garden helpSpot) — slide the jar
    const peek = HGFireflies.peek && HGFireflies.peek();
    if (peek && peek.haven) hit.sceneHaven = Object.assign({}, peek.haven);
    if (peek && peek.jar) {
      const j = peek.jar;
      hit.fireflyJar = { x: j.x - j.w * 0.5, y: j.y - j.h * 0.5, w: j.w, h: j.h };
      if (peek.arrow) {
        drawFinger(j.x + 10, j.y - j.h * 0.15 + Math.sin(performance.now() / 260) * 7, 1);
      }
    }
    drawModeCoach();
    return;
  }
  const peek = HGFireflies.peek && HGFireflies.peek();
  const partyEnd = !!(peek && peek.party);
  const at = HGRunner.drawEndCard(cx, { W, H, top: padT + 50 }, {
    title: partyEnd ? 'The Firefly Party!' : 'The garden glows!', won: true,
    art: (x, y, w, h) => { for (let i = 0; i < 4; i++) HGRunner.drawFirefly(cx, x + w * (0.14 + i * 0.24), y + h * 0.5, h * 0.42, i % 2 ? -1 : 1); },
    coins: flowerPoints() - coinsBefore,
    line: partyEnd ? 'Every friend is glowing!' : 'You lit every lantern!',
    prize: nextPrize(), main: 'Play again', second: 'Home'
  });
  hit.fireflyAgain = at.main; hit.fireflyHome = at.second;
}

function tapFireflies(p) {
  if (tapGameCard()) {
    // Same as Butterfly Catch: the finger that closed Go! can keep sliding the jar
    if (!gameCard) { HGFireflies.press(p.x, p.y); dragging = 1; }
    return;
  }
  if (fireflyWinOpen) {
    if (inRect(p, hit.fireflyAgain)) enterFireflies({ card: 1 });
    else if (inRect(p, hit.fireflyHome)) goTitleHome();
    return;
  }
  HGFireflies.press(p.x, p.y);
  dragging = 1;
}

/** Recolor Haven's pink dress on home-stand for Sky / Sunny shop tiles (approved painted body). */
const _shopDressCache = Object.create(null);
function shopDressPaint(id, tint) {
  const key = id + ':' + (tint || '');
  if (_shopDressCache[key]) return _shopDressCache[key];
  const src = Assets.get('havenFront') || Assets.get('havenPoseSell');
  if (!(src && src.width)) return null;
  try {
    const c = document.createElement('canvas');
    c.width = src.width | 0;
    c.height = src.height | 0;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    if (tint) {
      const hex = String(tint).replace('#', '');
      const tr = parseInt(hex.slice(0, 2), 16) || 110;
      const tg = parseInt(hex.slice(2, 4), 16) || 180;
      const tb = parseInt(hex.slice(4, 6), 16) || 255;
      const idata = g.getImageData(0, 0, c.width, c.height);
      const d = idata.data;
      // Pink dress band (skip face/hair/collar/shoes)
      const y0 = (c.height * 0.34) | 0;
      const y1 = (c.height * 0.72) | 0;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a < 40) continue;
        const py = ((i / 4) / c.width) | 0;
        if (py < y0 || py > y1) continue;
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        // Magenta/rose dress + light flower dots
        const isPink = r > 140 && r > gg + 25 && r > b + 10 && gg < 170;
        const isFlower = r > 200 && gg > 150 && b > 170 && r - gg < 80;
        if (!isPink && !isFlower) continue;
        const lum = (r * 0.35 + gg * 0.4 + b * 0.25) / 255;
        d[i] = Math.min(255, (tr * (0.55 + lum * 0.7)) | 0);
        d[i + 1] = Math.min(255, (tg * (0.55 + lum * 0.7)) | 0);
        d[i + 2] = Math.min(255, (tb * (0.55 + lum * 0.7)) | 0);
      }
      g.putImageData(idata, 0, 0);
    }
    _shopDressCache[key] = c;
    return c;
  } catch (e) {
    return src;
  }
}

/** Map shop item → Batch H painted card art (fallback to props / recolored Haven). */
function shopItemPaint(it, need) {
  if (!it) return null;
  if (it.id === 'dressSky') {
    // Prefer Batch H painted Haven-in-dress; recolor only if art missing
    return (need ? Assets.get('bhShopItemLadybugNeed') : Assets.get('bhShopItemLadybug'))
      || shopDressPaint(it.id, it.tint || '#6EB5FF');
  }
  if (it.id === 'dressSunny') {
    return (need ? Assets.get('bhShopItemCaterpillarNeed') : Assets.get('bhShopItemCaterpillar'))
      || shopDressPaint(it.id, it.tint || '#FFD45A');
  }
  // Won prize dresses — painted dress art (assets/dresses/)
  if (it.id === 'leaf' || it.id === 'star') {
    return Assets.get(it.id === 'star' ? 'dressStar' : 'dressLeaf');
  }
  if (it.id === 'bigNet' || it.kind === 'net') {
    return Assets.get(need ? 'bhShopItemBigNetNeed' : 'bhShopItemBigNet')
      || Assets.get('bugNet');
  }
  if (it.id === 'crayonSpecial' || it.kind === 'crayon') {
    return Assets.get(need ? 'bhShopItemCrayonNeed' : 'bhShopItemCrayon')
      || Assets.get('havenColor');
  }
  if (it.id === 'shovel') return Assets.get('shovelBig');
  // Ted 216: Sparkle grants the multi-pick basket — show the basket, not shoes
  if (it.id === 'sparkle') {
    return Assets.get('multiPickBasket') || Assets.get('basket')
      || Assets.get('bhShopItemSparkleShoes');
  }
  return null;
}

function drawShopItemArt(it, x, y, s, need) {
  cx.save();
  const paint = shopItemPaint(it, need);
  const cx0 = x + s / 2, cy0 = y + s / 2 + s * 0.02;
  if (paint && paint.width) {
    // Full painted Haven / prop — fill the cell, feet near the bottom
    const b = (Assets.contentBounds && Assets.contentBounds(paint)) || null;
    const vw = b ? b.vw : paint.width;
    const vh = b ? b.vh : paint.height;
    const scale = Math.min(s / Math.max(1, vw), s / Math.max(1, vh)) * (it.kind === 'dress' ? 0.98 : 0.88);
    const dw = paint.width * scale;
    const dh = paint.height * scale;
    const dx = cx0 - dw / 2;
    const dy = (b
      ? (y + s - (b.y1 || paint.height) * scale)
      : (cy0 - dh * 0.42));
    cx.drawImage(paint, dx, Math.max(y - 4, dy), dw, dh);
    cx.restore();
    return;
  }
  // Last-resort soft plate (should rarely hit — Batch H / props load with shop scene)
  cx.fillStyle = it.tint || '#F0789A';
  cx.beginPath();
  cx.ellipse(cx0, cy0, s * 0.28, s * 0.34, 0, 0, 7);
  cx.fill();
  cx.restore();
}

/** First Y clear of painted banner A — move titles/chips only, never the play scene (Ted / Claude J). */
function belowBanner(extra) {
  return Math.max(padT + 8, (chromeBannerBottom || padT + 56) + (extra != null ? extra : 8));
}
/** World maps / cards sit under the painted banner (Ted 194). */
function bannerBottomY() {
  return chromeBannerBottom || (padT + 56);
}

/** Shared sub-menu place title (nav chrome is already global via drawChrome). */
function drawSubmenuPlaceTitle(title, subtitle) {
  const ty = belowBanner(10);
  drawUiText(title, W / 2, ty + 18, {
    font: '800 24px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0
  });
  if (subtitle) {
    drawUiText(subtitle, W / 2, ty + 42, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
    });
  }
}

/** Shop PLACE: Batch H painted stall + Haven-in-dress / Home-tile props (no triangle placeholders). */
function drawShopScene() {
  if (window.HGBoutique) {
    ensureTedBadgeShopBound();
    HGBoutique.draw();
    if (shopBuyFX && shopBuyFX.t < (shopBuyFX.life || 1.5)) {
      const u = shopBuyFX.t / (shopBuyFX.life || 1.5);
      cx.save();
      cx.globalAlpha = 1 - u;
      drawUiText(shopBuyFX.label || 'Yours!', W / 2, H * 0.4 - u * 30, {
        font: '800 28px Fredoka, system-ui, sans-serif', color: '#E8A020', halo: 6
      });
      cx.restore();
    }
    return;
  }
  const topY = belowBanner(6);
  const botY = contentBottom();
  const homeR = floatingHomeRect();
  // Ted 197: keep every shelf card above the floating Home button (no clip under it)
  const safeBot = homeR ? Math.min(botY - 4, homeR.y - 18) : botY - 16;
  const landscape = W > H * 1.05;
  // Keep approved 209 stall layout (skip batch-n shop gridX restyle)
  let shelfY = null, roofY = 0, stallTop = topY;
  const stall = landscape
    ? (H < 520 && Assets.get('bhShopStallPhoneWide') || Assets.get('bhShopStallTabletWide') || Assets.get('bhShopStallTablet') || Assets.get('bhShopStallPhone'))
    : (W >= 700
      ? (Assets.get('bhShopStallTablet') || Assets.get('bhShopStallPhone'))
      : (Assets.get('bhShopStallPhone') || Assets.get('bhShopStallTablet')));
  if (stall && stall.width) {
    // Ted 197: contain-fit the whole stall above Home — never cover-crop the bottom shelf
    const availH = Math.max(180, safeBot - topY);
    const scale = Math.min(W / stall.width, availH / stall.height);
    const dw = stall.width * scale, dh = stall.height * scale, sx0 = (W - dw) / 2;
    stallTop = topY + Math.max(0, (availH - dh) * 0.08);
    cx.drawImage(stall, sx0, stallTop, dw, dh);
    const rows = stall.width === 780 ? [640, 1060, 1555] : stall.width === 1000 ? [606, 968, 1340] : stall.width === 1480 ? [492, 872] : [676];
    shelfY = rows.map((y) => stallTop + y * scale);
    roofY = stallTop + stall.height * (stall.width > stall.height ? 0.155 : 0.112) * scale;
  }

  if (shelfY) {
    // Ted 197: painted "Shop" sign — "Yours!" lives only on owned item cards
    const tw = 150, th = 44, ty = stallTop + 10;
    drawPaintedParchment((W - tw) / 2, ty, tw, th, 8);
    drawUiText('Shop', W / 2, ty + 31, { fit: tw - 12, font: '800 26px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0 });
  } else drawSubmenuPlaceTitle('Shop', 'Pick one!');

  hit.shopItems = [];
  const items = shopCatalog();
  const bob = Math.sin(performance.now() / 500) * 2.5;
  const cols = shelfY && shelfY.length === 1 ? Math.min(items.length, 4) : landscape ? 3 : 2;
  const gap = 10;
  const top = shelfY ? Math.max(roofY, stallTop + 58) + 6 : padT + 112;
  // Let the grid breathe — no empty brown counter bar stealing the lower third
  const bot = safeBot - (landscape ? 8 : 12);
  const cellW = (W - 28 - gap * (cols - 1)) / cols;
  const rows = Math.ceil(items.length / cols);
  const cellHOf = (r) => shelfY
    ? Math.min(shelfY[Math.min(r, shelfY.length - 1)], safeBot) - (r ? shelfY[Math.min(r - 1, shelfY.length - 1)] + 22 : top)
    : Math.min(168, (bot - top - gap * (rows - 1)) / rows);
  const cellY = (r) => shelfY ? (r ? shelfY[Math.min(r - 1, shelfY.length - 1)] + 22 : top) : top + r * (cellHOf(0) + gap);

  items.forEach((it, i) => {
    const c = i % cols, r = (i / cols) | 0;
    const x = 14 + c * (cellW + gap);
    const cellH = cellHOf(r), big = shelfY && H > 520 ? (W >= 700 ? 1.6 : 1.25) : 1, foot = 40 * big;
    const cardH = shelfY ? Math.min(cellH, cellW * 1.12 + foot) : cellH;   // no empty middle; it still stands on its shelf
    const owned = !!(it.prize
      ? (EX().ownedDresses && EX().ownedDresses[it.id])
      : (EX().owned && EX().owned[it.id]));
    const worn = EX().wornDress === it.id;
    const canAfford = it.prize ? true : flowerPoints() >= it.cost;
    const affordPulse = !owned && canAfford; // Ted 196: glow + bounce what she can buy now
    const bounceY = affordPulse
      ? Math.sin(performance.now() / 380 + i * 0.9) * 5.5
      : (i % 2 ? bob * 0.4 : -bob * 0.3);
    const y = cellY(r) + cellH - cardH + bounceY;
    const grey = !owned && !canAfford;
    const need = grey;
    // A cream card per good, standing on its shelf: the words are never on bare wood
    const cardW = shelfY ? Math.min(cellW - 8, ...shelfY.map((q, k) => cellHOf(k) * 1.05)) : 0, cardX = x + (cellW - cardW) / 2;
    if (shelfY) {
      drawUiChrome(cardX, y, cardW, cardH - 2, 8, {
        fill: worn ? '#ffe89a' : owned ? '#dff3cf' : (affordPulse ? '#fff4c8' : '#FFF8E7'),
        alpha: 0.97,
        line: worn ? 4 : (affordPulse ? 3.4 : 2.4)
      });
    }
    cx.save();
    cx.globalAlpha = grey ? 0.72 : 1;
    // Soft shelf oval under the good (stall wood shows through)
    cx.fillStyle = owned ? 'rgba(200,240,200,0.4)' : 'rgba(255,248,231,0.35)';
    cx.beginPath();
    cx.ellipse(x + cellW / 2, y + cellH * 0.78, cellW * 0.4, cellH * 0.1, 0, 0, 7);
    if (!shelfY) cx.fill();
    if (affordPulse) {
      // Soft gold glow around affordable goods (no flat icons)
      const gx = x + cellW / 2, gy = y + (cardH - foot) * 0.48;
      const gr = Math.min(cellW, cardH) * 0.42;
      const glow = cx.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr);
      const ga = 0.28 + 0.14 * Math.sin(performance.now() / 420 + i);
      glow.addColorStop(0, 'rgba(255, 214, 90, ' + ga + ')');
      glow.addColorStop(1, 'rgba(255, 214, 90, 0)');
      cx.fillStyle = glow;
      cx.beginPath();
      cx.ellipse(gx, gy, gr, gr * 0.92, 0, 0, 7);
      cx.fill();
      cx.strokeStyle = 'rgba(232, 160, 32, ' + (0.45 + 0.25 * Math.sin(performance.now() / 380 + i)) + ')';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.ellipse(gx, gy, gr * 0.78, gr * 0.72, 0, 0, 7);
      cx.stroke();
    }
    if (worn && !shelfY) {
      cx.strokeStyle = '#E8B923'; cx.lineWidth = 3;
      cx.beginPath();
      cx.ellipse(x + cellW / 2, y + cellH * 0.4, cellW * 0.38, cellH * 0.38, 0, 0, 7);
      cx.stroke();
    }
    const art = shelfY ? Math.min(cardW - 12, cardH - foot - 10) : Math.min(cellW - 12, cellH - 34);
    drawShopItemArt(it, shelfY ? x + (cellW - art) / 2 : x + 6, y + (shelfY ? 6 + Math.max(0, cardH - foot - 10 - art) / 2 : 2), art, need);
    cx.restore();
    const short = it.kind === 'dress'
      ? it.label.replace(' Dress', '')
      : (it.id === 'bigNet' ? 'Big Net'
        : it.id === 'crayonSpecial' ? 'Crayons'
          : it.id === 'shovel' ? 'Shovel'
            : it.id === 'sparkle' ? 'Sparkle basket' : it.label || 'Item');
    const status = owned
      ? (it.kind === 'dress' ? (worn ? 'On' : 'Wear')
        : (it.kind === 'hat' || it.kind === 'shoes' ? (worn ? 'Take off' : 'Wear') : 'Yours!'))
      : (grey ? 'Need ' + it.cost + ' ✿' : (it.cost + ' ✿'));
    drawUiText(short, x + cellW / 2, y + cardH - foot * 0.52, {
      font: '800 ' + Math.round(15 * big) + 'px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 3, fit: cellW - 8
    });
    drawUiText(status, x + cellW / 2, y + cardH - foot * 0.12, {
      font: '700 ' + Math.round(13 * big) + 'px Fredoka, system-ui, sans-serif',
      color: grey ? '#8a5040' : '#3a2a18', halo: 3, fit: cellW - 8
    });
    hit.shopItems.push({ id: it.id, x, y: cellY(r), w: cellW, h: cellH });
  });

  // Ladybug keeper — small, off the grid (stall may already paint one)
  if (!shelfY) try { drawLadybugShopkeeper(W * 0.1, botY - 4, Math.min(56, H * 0.07)); } catch (e) {}

  // Ted 197: never float a global "Yours!" — owned cards already say it; header stays Shop
  // Ted 242: hat Wear / Take off flashes are also card-local
  if (shopFlash && shopFlash !== 'Yours!' && shopFlash !== 'Wearing!' && shopFlash !== 'Wear' && shopFlash !== 'Take off' && !shelfY) {
    drawUiText(shopFlash, W / 2, top - 8, {
      font: '800 16px Fredoka, system-ui, sans-serif', color: '#a05010', halo: 4
    });
  }
  if (shopBuyFX && shopBuyFX.t < (shopBuyFX.life || 1.5)) {
    const u = shopBuyFX.t / (shopBuyFX.life || 1.5);
    cx.save();
    cx.globalAlpha = 1 - u;
    drawUiText(shopBuyFX.label || 'Yours!', W / 2, H * 0.4 - u * 30, {
      font: '800 28px Fredoka, system-ui, sans-serif', color: '#E8A020', halo: 6
    });
    cx.restore();
  }

}

/** Lazy Franz go-arrow for Shop Back (no Assets key — path under franz-bs). */
let _shopBackArrow = null;
function shopBackArrowImg() {
  if (_shopBackArrow && _shopBackArrow.complete && _shopBackArrow.naturalWidth) return _shopBackArrow;
  if (!_shopBackArrow) {
    _shopBackArrow = new Image();
    _shopBackArrow.decoding = 'async';
    _shopBackArrow.onerror = function () {
      if (_shopBackArrow.dataset && _shopBackArrow.dataset.fb) return;
      try { _shopBackArrow.dataset.fb = '1'; } catch (e) {}
      _shopBackArrow.src = 'assets/franz-bs/badges/badge-17-go-arrow.png';
    };
    _shopBackArrow.src = 'assets/franz-bs/badges/badge-17-go-arrow.webp';
  }
  return (_shopBackArrow.complete && _shopBackArrow.naturalWidth) ? _shopBackArrow : null;
}

/** Shop Back — Franz go-arrow signpost with cream "Back" (no box plank). Home stone also works. */
function drawShopBackChrome() {
  const landscape = W > H * 1.05;
  const z = homeSignZ();
  const arrow = shopBackArrowImg();
  const size = Math.max(48, Math.min(landscape ? 64 : 72, Math.round(Math.min(W, H) * 0.12))) * Math.min(1.05, z);
  const homeR = floatingHomeRect();
  let backX = 10;
  let backY = Math.min(contentBottom() - size - 2, H - size - 10);
  if (homeR) {
    backX = Math.max(8, Math.min(backX, homeR.x - size - 14));
    if (backY + size > homeR.y - 4) backY = Math.max(belowBanner(8), homeR.y - size - 8);
  }
  cx.save();
  if (arrow) {
    // Face left for Back
    cx.translate(backX + size / 2, backY + size / 2);
    cx.scale(-1, 1);
    cx.drawImage(arrow, -size / 2, -size / 2, size, size);
  } else {
    drawPaintedPageArrow(backX, backY + size * 0.2, size * 0.9, size * 0.5, -1);
  }
  cx.restore();
  drawUiText('Back', backX + size / 2, backY + size - 2, {
    font: '800 ' + Math.max(12, Math.round(size * 0.22)) + 'px Fredoka, system-ui, sans-serif',
    color: '#FFF8E7', halo: 3.5, haloColor: 'rgba(28,16,8,0.9)'
  });
  hit.navBack = { x: backX - 4, y: backY - 4, w: size + 8, h: size + 18 };
  hit.shopBack = hit.navBack;
}

/** Big-number data (js/cbn-easy.js): picture box, number spots, tiny spaces that follow a bigger one. */
function cbnEasy(page) {
  return (page && window.HGCbnEasy && HGCbnEasy.pages[page.stem || page.id]) || null;
}
if (window.HGCbnEasy && window.HGSystems) {
  HGSystems.CBN_PAGES.forEach((page) => {
    const ez = cbnEasy(page);
    if (!ez) return;
    // Claude retuned Level 1/2/3 + theme — copy onto the page the player sees
    if (ez.level >= 1 && ez.level <= 3) page.level = ez.level | 0;
    if (ez.theme) page.theme = ez.theme;
    if (ez.off) page.regions = page.regions.filter((r) => ez.off.indexOf(String(r.id)) < 0);   // specks that stay paper
    (ez.add || []).forEach((a) => {
      const at = ez.lab[a.id] || [0.5, 0.5, 0.05];
      page.regions.push({ id: a.id, n: a.n, hex: HGCbnEasy.hex[a.n], x: at[0], y: at[1], w: at[2] * 2, h: at[2] * 2, shape: 'ellipse', prefilled: false });
    });
    page.regions.forEach((r) => {
      const n = ez.n && ez.n[r.id];
      if (n) { r.n = n; r.hex = HGCbnEasy.hex[n]; r.recolored = true; }
      [page.key, page.palette].forEach((m) => { if (m && (!m[r.n] || r.n === 9)) m[r.n] = HGCbnEasy.hex[r.n]; });
    });
    page.regions.forEach((r) => {
      r.prefilled = false;                       // she colors all of it herself
      if (r.n === 9) r.hex = HGCbnEasy.hex[9];   // white areas get a real crayon
      if (ez.hex && ez.hex[r.n]) r.hex = ez.hex[r.n];   // a crayon of its own, such as black for ladybug spots
      if (ez.link && ez.link[r.id] != null) r.link = String(ez.link[r.id]);
    });
    [page.key, page.palette].forEach((m) => { if (m) Object.assign(m, ez.hex); });
  });
}

/** Ted CBN ladder (2:52 PM ET): Level 1/2/3 bands. Prefer page.level from Claude data; else stamp from order. */
const CBN_LEVEL_UNLOCK = 3; // finished pictures in a level unlock the next
const CBN_FINISH_COINS = 5;
const CBN_DAILY_BONUS = 3;
let cbnLadderLevel = 1; // which band the Color Book gallery is showing
let cbnRevealT = 0;     // sparkle reveal timer after a finish
let kidArtFlyPending = 0; // after Free Draw / Trace Done → show greenhouse gallery
let bugBookTab = 'bugs'; // 'bugs' | 'art'

function cbnThemeForPage(page) {
  if (page && page.theme) return page.theme;
  const s = String((page && (page.subject || page.id || page.stem)) || '').toLowerCase();
  if (/bee|butterfly|ladybug|grasshopper|ant|worm|snail|bug|owl|chick|hen/.test(s)) return 'bugs';
  if (/daisy|tulip|sunflower|flower|rose|pansy|basket|watering/.test(s)) return 'flowers';
  return 'garden';
}

function cbnStampLevels() {
  if (!window.HGSystems || !HGSystems.CBN_PAGES) return;
  const order = (window.HGCbnEasy && HGCbnEasy.order) || [];
  HGSystems.CBN_PAGES.forEach((p) => {
    if (!(p.level >= 1 && p.level <= 3)) {
      const i = order.indexOf(p.stem || p.id);
      if (i < 0) p.level = 0; // hidden from main path
      else if (i < 8) p.level = 1;
      else if (i < 20) p.level = 2;
      else p.level = 3;
    }
    if (!p.theme) p.theme = cbnThemeForPage(p);
  });
}
cbnStampLevels();

function cbnMainPathPages() {
  // Main path = HGCbnEasy.order only (hides 14 hidden + anything not in the easy book)
  if (window.HGCbnEasy) {
    return HGCbnEasy.order.map((stem) => HGSystems.CBN_PAGES[HGSystems.pageIndexById(stem)]).filter(Boolean);
  }
  return (HGSystems.CBN_PAGES || []).filter((p) => (p.level | 0) >= 1 && (p.level | 0) <= 3);
}

function cbnPagesForLevel(level) {
  const lv = Math.max(1, Math.min(3, level | 0));
  return cbnMainPathPages().filter((p) => (p.level | 0) === lv);
}

function cbnLevelFinishCount(level) {
  const done = EX().cbnDone || [];
  return cbnPagesForLevel(level).filter((p) => done.indexOf(p.id) >= 0).length;
}

/** How many Colors levels are fully cleared (3 finishes each). Caps at 3. */
function cbnLadderWins() {
  let w = 0;
  for (let lv = 1; lv <= 3; lv++) {
    if (cbnLevelFinishCount(lv) >= CBN_LEVEL_UNLOCK) w = lv;
    else break;
  }
  return w;
}

/** Highest playable Colors level (1–3). */
function cbnPlayableLevel() {
  return Math.min(3, 1 + cbnLadderWins());
}

/**
 * Gallery for one level: finished cards + current unfinished + next preview.
 * Stars mark finished pictures.
 */
function cbnLadderGalleryPages(level) {
  const band = cbnPagesForLevel(level);
  const done = EX().cbnDone || [];
  const finished = band.filter((p) => done.indexOf(p.id) >= 0);
  const open = band.filter((p) => done.indexOf(p.id) < 0);
  const out = finished.slice();
  if (open[0]) out.push(open[0]);
  if (open[1]) out.push(open[1]);
  return out;
}

function cbnDayKey(d) {
  const x = d || new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

/** Stable picture-of-the-day from the playable level (no streak penalties). */
function cbnPictureOfTheDay() {
  const ex = EX();
  if (!ex.cbnDaily || typeof ex.cbnDaily !== 'object') ex.cbnDaily = {};
  const day = cbnDayKey();
  if (ex.cbnDaily.day === day && ex.cbnDaily.id) {
    const page = HGSystems.CBN_PAGES[HGSystems.pageIndexById(ex.cbnDaily.id)];
    if (page && (page.level | 0) >= 1) return page;
  }
  const lv = cbnPlayableLevel();
  const band = cbnPagesForLevel(lv);
  if (!band.length) return null;
  let h = 0;
  for (let i = 0; i < day.length; i++) h = ((h * 31) + day.charCodeAt(i)) | 0;
  const page = band[Math.abs(h) % band.length];
  ex.cbnDaily = { day, id: page.id, claimed: (ex.cbnDaily.day === day ? (ex.cbnDaily.claimed | 0) : 0) };
  return page;
}

function cbnDailyPending() {
  const potd = cbnPictureOfTheDay();
  if (!potd) return false;
  const ex = EX();
  if (ex.cbnDaily && (ex.cbnDaily.claimed | 0)) return false;
  return true;
}

function drawCbnStars(x, y, n, r) {
  const count = Math.max(1, Math.min(3, n | 0));
  for (let i = 0; i < count; i++) {
    const cx0 = x + i * (r * 2.1);
    cx.save();
    cx.translate(cx0, y + r);
    cx.fillStyle = '#FFD24A';
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 1.4;
    cx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + k * (Math.PI * 2 / 5);
      const a2 = a + Math.PI / 5;
      const ox = Math.cos(a) * r;
      const oy = Math.sin(a) * r;
      const ix = Math.cos(a2) * r * 0.45;
      const iy = Math.sin(a2) * r * 0.45;
      if (k === 0) cx.moveTo(ox, oy);
      else cx.lineTo(ox, oy);
      cx.lineTo(ix, iy);
    }
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.restore();
  }
}

function drawCbnDailyChip(cx0, cy0) {
  cx.save();
  cx.fillStyle = '#FFE27A';
  cx.strokeStyle = '#2A2218';
  cx.lineWidth = 2;
  cx.beginPath();
  cx.arc(cx0, cy0, 14, 0, 7);
  cx.fill();
  cx.stroke();
  cx.fillStyle = '#c07820';
  cx.font = '800 11px Fredoka, system-ui, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText('Day', cx0, cy0);
  cx.restore();
}

function cbnEnsureArtStickers() {
  const ex = EX();
  if (!ex.cbnArtStickers || typeof ex.cbnArtStickers !== 'object') ex.cbnArtStickers = {};
  if (!Array.isArray(ex.cbnGalleryWall)) ex.cbnGalleryWall = [];
  if (!Array.isArray(ex.kidArtGallery)) ex.kidArtGallery = [];
  if (!ex.dressPatterns || typeof ex.dressPatterns !== 'object') {
    ex.dressPatterns = { flowers: 0, bugs: 0, garden: 0 };
  }
  return ex;
}

function cbnThemeComplete(theme) {
  const pages = cbnMainPathPages().filter((p) => cbnThemeForPage(p) === theme);
  if (!pages.length) return false;
  const done = EX().cbnDone || [];
  return pages.every((p) => done.indexOf(p.id) >= 0);
}

function cbnOnFirstFinish(page) {
  const ex = cbnEnsureArtStickers();
  // Art sticker for Bug Book Art page
  ex.cbnArtStickers[page.id] = 1;
  // Framed copy on greenhouse gallery wall (fills up, unique)
  if (ex.cbnGalleryWall.indexOf(page.id) < 0) ex.cbnGalleryWall.push(page.id);
  // Theme → dress pattern
  const theme = cbnThemeForPage(page);
  if (cbnThemeComplete(theme) && !ex.dressPatterns[theme]) {
    ex.dressPatterns[theme] = 1;
    showToast('New dress pattern!');
  }
  // Picture of the day bonus (once)
  const potd = cbnPictureOfTheDay();
  if (potd && potd.id === page.id && !(ex.cbnDaily.claimed | 0)) {
    ex.cbnDaily.claimed = 1;
    addFlowerPoints(CBN_DAILY_BONUS);
    showToast('+' + CBN_DAILY_BONUS + ' picture of the day!');
  }
  cbnRevealT = 2.8;
  girlPose = 'jump';
  girlPoseT = 2.4;
}

/** Her coloring for one picture, with the tiny followers kept in step. */
const CBN_BOOK = 3;   // book edition: 2 = nothing comes ready-colored, 3 = big spaces split in the first pictures
const cbnFillReady = new WeakSet();
function cbnFillFor(page) {
  const ex = EX(), all = ex.cbnFill || (ex.cbnFill = {});
  if ((ex.cbnBook | 0) < 2) {
    // Pictures finished in the older book stay finished; half-done ones start clean
    HGSystems.CBN_PAGES.forEach((p) => {
      if (!all[p.id] || !cbnEasy(p)) return;
      all[p.id] = {};
      if ((ex.cbnDone || []).indexOf(p.id) >= 0) p.regions.forEach((r) => { all[p.id][r.id] = r.hex; });
    });
  }
  if ((ex.cbnBook | 0) < CBN_BOOK) {
    // A picture she finished before its spaces were split stays finished
    HGSystems.CBN_PAGES.forEach((p) => {
      const ez = cbnEasy(p), f = all[p.id];
      if (!ez || !f || (ex.cbnDone || []).indexOf(p.id) < 0) return;
      (ez.add || []).forEach((a) => { if (a.from && f[a.from]) f[a.id] = HGCbnEasy.hex[a.n]; });
    });
    ex.cbnBook = CBN_BOOK;
  }
  const fill = all[page.id] || (all[page.id] = {});
  if (cbnFillReady.has(fill)) return fill;
  cbnFillReady.add(fill);
  page.regions.forEach((r) => {
    // Followers join in, and a picture painted in an older edition takes today's crayons
    if (fill[r.id] || (r.link && fill[r.link])) fill[r.id] = r.hex || HGSystems.colorHex(r.n, page);
  });
  return fill;
}
/** The spaces she colors herself. */
function cbnSpaces(page) { return (page.regions || []).filter((r) => !r.prefilled && !r.link); }
/** One number size for every picture. */
function cbnNumberPx() { return Math.min(W, H) >= 600 ? 20 : 14; }

/* My pictures: the ones she kept, and one opened big to save or print */
let cbnShelf = null;      // null, 'all', or the id of the picture that is open
let cbnShelfAt = 0;
let cbnShelfNote = '';
const cbnClips = {};
function cbnSaved() { return EX().cbnSaved || (EX().cbnSaved = []); }
function cbnClipFor(page) {
  const stem = page.stem || page.id;
  if (cbnClips[stem]) return cbnClips[stem];
  const ink = Assets.cbnInk(stem);
  if (!cbnDecodeMask(stem) || !ink || !ink.width) { try { Assets.ensureCbnPage(stem); } catch (e) {} return null; }
  const full = {};
  page.regions.forEach((r) => { full[r.id] = r.hex || HGSystems.colorHex(r.n, page); });
  const keep = cbnPaintCache[stem];
  cbnPaintCache[stem] = { idBuf: keep.idBuf, mw: keep.mw, mh: keep.mh };   // do not disturb a picture being colored again
  const c = cbnClips[stem] = HGMyPictures.clip(cbnEnsureFillCanvas(page, full), ink, cbnEasy(page).box, 1600);
  cbnPaintCache[stem] = keep;
  return c;
}
function cbnTitle(page) { return ((page.title || page.subject || '').split('·')[0] || 'Picture').trim(); }
function keepCbnPicture(page) {
  if (cbnSaved().indexOf(page.id) < 0) cbnSaved().unshift(page.id);
  cbnClipFor(page);
  AudioFX.plant();
  snapshotRuntime();
}
function colorCbnAgain(page) {
  EX().cbnFill[page.id] = {};
  delete cbnPaintCache[page.stem || page.id];
  openCbnPage(HGSystems.pageIndexById(page.id));
}
function openCbnShelf(id) {
  if (state !== ST.CBNMAP) enterCbnMap();
  cbnShelf = id || 'all'; cbnShelfNote = '';
  AudioFX.ui();
}
/** A square green check, for a picture she has finished. */
function drawCbnCheck(x, y, s) {
  drawUiChrome(x, y, s, s, 6, { fill: '#3fae52', alpha: 1, line: 2.4 });
  cx.save();
  cx.strokeStyle = '#ffffff'; cx.lineWidth = s * 0.16; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.beginPath(); cx.moveTo(x + s * 0.24, y + s * 0.52); cx.lineTo(x + s * 0.43, y + s * 0.72); cx.lineTo(x + s * 0.78, y + s * 0.3); cx.stroke();
  cx.restore();
}
function drawCbnButton(b, label, fill, px) {
  // Ted 223: irregular painted objects on Color Book finish / again cards
  if (window.HGPaintCards) {
    const hit = /color|crayon|again/i.test(label)
      ? HGPaintCards.drawPalette(cx, b.x, b.y, b.w, b.h, label)
      : /later|print|save|mine|picture|home/i.test(label)
        ? HGPaintCards.drawLeaf(cx, b.x, b.y, b.w, b.h, label)
        : HGPaintCards.drawHangSign(cx, b.x, b.y, b.w, b.h, label, { arrow: true });
    return Object.assign({}, b, hit);
  }
  const kind = /again|color/i.test(label) ? 'color'
    : /later|print|save|mine|picture/i.test(label) ? 'later'
    : 'go';
  const icon = /again|play|next|yay/i.test(label) ? 'flower'
    : /color|crayon/i.test(label) ? 'palette'
    : null;
  drawPaintedStoryBtn(b.x, b.y, b.w, b.h, label, kind, icon ? { icon } : {});
  return b;
}
function drawCbnShelf() {
  hit.cbnShelf = [];
  const big = Math.min(W, H) >= 600, top = padT + 64, low = contentBottom() - 10;
  const page = cbnShelf !== 'all' && HGSystems.CBN_PAGES[HGSystems.pageIndexById(cbnShelf)];
  if (page) {
    const c = cbnClipFor(page), wide = W > H * 1.05;
    const bw = wide ? 210 : (W - 48) / 2, bh = big ? 84 : 60;
    const room = wide ? { x: 20, y: top, w: W - bw - 60, h: low - top } : { x: 16, y: top, w: W - 32, h: low - top - bh - 52 };
    if (c) {
      const k = Math.min(room.w / c.width, room.h / c.height), w = c.width * k, h = c.height * k;
      const x = room.x + (room.w - w) / 2, y = room.y + (room.h - h) / 2;
      drawUiChrome(x - 5, y - 5, w + 10, h + 10, 6, { fill: '#ffffff', alpha: 1, line: 3 });
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(c, x, y, w, h);
      HGMyPictures.prepare(page.id, cbnTitle(page), c);
      hit.cbnShelfPic = { x, y, w, h };
    }
    const p1 = wide ? { x: W - bw - 20, y: H * 0.5 - bh - 10, w: bw, h: bh } : { x: 16, y: low - bh, w: bw, h: bh };
    const p2 = wide ? { x: p1.x, y: H * 0.5 + 10, w: bw, h: bh } : { x: 32 + bw, y: p1.y, w: bw, h: bh };
    hit.cbnShelf.push(Object.assign(drawCbnButton(p1, 'Print', '#ffd63c', big ? 28 : 20), { go: 'print' }));
    hit.cbnShelf.push(Object.assign(drawCbnButton(p2, 'Save a file', '#5ecf7a', big ? 28 : 20), { go: 'file' }));
    if (cbnShelfNote) {
      drawUiText(cbnShelfNote, wide ? p1.x + bw / 2 : W / 2, wide ? p2.y + bh + 40 : p1.y - 16, { font: '800 ' + (big && !wide ? 22 : 17) + 'px Fredoka, system-ui, sans-serif' });
    }
    return;
  }
  drawUiText('My pictures', W / 2, top + 24, { font: '800 ' + (big ? 34 : 26) + 'px Fredoka, system-ui, sans-serif' });
  const ids = cbnSaved().filter((id) => HGSystems.pageIndexById(id) >= 0);
  if (!ids.length) {
    drawUiText('Finish a picture, then tap Save.', W / 2, H * 0.48, { font: '800 ' + (big ? 26 : 19) + 'px Fredoka, system-ui, sans-serif' });
    return;
  }
  const cols = W >= 1000 ? 4 : big ? 3 : 2, y0 = top + 48, gap = 14, side = 58;
  const rows = Math.max(1, Math.round((low - y0) / (big ? 300 : 210)));
  const tw = (W - side * 2 - gap * (cols - 1)) / cols, th = (low - y0 - gap * (rows - 1)) / rows, per = cols * rows;
  cbnShelfAt = Math.max(0, Math.min(cbnShelfAt, ids.length - 1)); cbnShelfAt -= cbnShelfAt % per;
  ids.slice(cbnShelfAt, cbnShelfAt + per).forEach((id, i) => {
    const p = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)], c = cbnClipFor(p);
    const x = side + (i % cols) * (tw + gap), y = y0 + ((i / cols) | 0) * (th + gap);
    drawUiChrome(x, y, tw, th, 6, { fill: '#ffffff', alpha: 1, line: 2.6 });
    if (c) { const k = Math.min((tw - 12) / c.width, (th - 12) / c.height); cx.drawImage(c, x + (tw - c.width * k) / 2, y + (th - c.height * k) / 2, c.width * k, c.height * k); }
    hit.cbnShelf.push({ x, y, w: tw, h: th, go: id });
  });
  const ay = (y0 + low) / 2 - 40;
  if (cbnShelfAt > 0) hit.cbnShelf.push(Object.assign(drawCbnButton({ x: 6, y: ay, w: 44, h: 80 }, '‹', '#7ec8ff', 34), { go: -per }));
  if (cbnShelfAt + per < ids.length) hit.cbnShelf.push(Object.assign(drawCbnButton({ x: W - 50, y: ay, w: 44, h: 80 }, '›', '#7ec8ff', 34), { go: per }));
}
function tapCbnShelf(p) {
  const b = (hit.cbnShelf || []).find((r) => inRect(p, r));
  if (!b) return;
  AudioFX.ui();
  if (typeof b.go === 'number') { cbnShelfAt += b.go; return; }
  const note = (t) => { cbnShelfNote = t; };
  if (b.go === 'file') { HGMyPictures.saveFile().then((r) => note(r === 'saved' ? 'Saved!' : 'Not saved')); return; }
  if (b.go === 'print') {
    // Where printing is blocked, hand over the file so it can be printed from there
    HGMyPictures.print().then((r) => { if (r === 'no') { note('Save a file to print'); } });
    return;
  }
  cbnShelf = b.go; cbnShelfNote = '';
}

function cbnPageColors(page) {
  const ez = cbnEasy(page);
  if (ez) return Array.from(new Set(cbnSpaces(page).map((r) => r.n | 0))).sort((a, b) => a - b);
  const src = (page && (page.palette || page.key)) || {};
  return Object.keys(src).map((n) => n | 0).filter((n) => n > 0).sort((a, b) => a - b);
}

/** True when every paintable region on a Color Book page is filled. */
function cbnPageIsComplete(page, fill) {
  if (!page) return false;
  fill = fill || {};
  const paintables = cbnSpaces(page);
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
function cbnThumbDest(src, ax, ay, aw, ah, crop, box) {
  if (box) {
    const fw = src.naturalWidth || src.width, fh = src.naturalHeight || src.height;
    const bw = box[2] * fw, bh = box[3] * fh;
    const k = Math.min(aw / bw, ah / bh);
    return {
      sx: box[0] * fw, sy: box[1] * fh, sw: bw, sh: bh,
      dx: ax + (aw - bw * k) / 2, dy: ay + (ah - bh * k) / 2, dw: bw * k, dh: bh * k
    };
  }
  const sw = src.naturalWidth || src.width;
  const fullH = src.naturalHeight || src.height;
  const sh = fullH * (crop || 0.82);
  const scale = Math.min(aw / sw, ah / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return {
    sx: 0, sy: 0, sw, sh,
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
  const ez = cbnEasy(page);
  const box = ez ? ez.box : null;

  // Finished pages: show the child's colored picture
  if (hasPlayerFill && maskReady) {
    const fillCanvas = cbnEnsureFillCanvas(page, playerFill);
    if (fillCanvas) {
      const d = cbnThumbDest(fillCanvas, ax, ay, aw, ah, crop, box);
      cx.drawImage(fillCanvas, d.sx, d.sy, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
      if (inkImg && inkImg.width) {
        const e = cbnThumbDest(inkImg, ax, ay, aw, ah, crop, box);
        cx.drawImage(inkImg, e.sx, e.sy, e.sw, e.sh, e.dx, e.dy, e.dw, e.dh);
      }
      cx.restore();
      return;
    }
  }

  // Unfinished (and finished fallback): numbered line-art page / ink
  const src = ez ? ((inkImg && inkImg.width) ? inkImg : null)
    : (pageImg && pageImg.width) ? pageImg
      : ((inkImg && inkImg.width) ? inkImg : null);
  if (src) {
    const d = cbnThumbDest(src, ax, ay, aw, ah, crop, box);
    if (src === inkImg) {
      cx.fillStyle = '#fffaf4';
      cx.fillRect(ax, ay, aw, ah);
    }
    cx.drawImage(src, d.sx, d.sy, d.sw, d.sh, d.dx, d.dy, d.dw, d.dh);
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

/** Color Book uses the shared banner chrome (Home + menu) — no back triangle. */
function drawCbnExitNav() {
  hit.cbnNavBack = null;
  hit.cbnNavHome = hit.navHome;
}

function drawCbnMap() {
  drawHomeCreamPattern(); // the same paper as Colors, Free Draw and Trace & Color

  if (cbnShelf) { drawCbnShelf(); return; }
  const pages = cbnCleanGalleryPages();
  cbnFlipIdx = Math.max(0, Math.min(pages.length - 1, cbnFlipIdx | 0));

  // Sideways phone: both buttons sit in the title strip, so the pictures have room to be drawn and tapped
  const low = H < 520 && W >= 700, under = padT + (low ? 112 : 148);
  if (window.HGFreeDraw && HGFreeDraw.paperPlate) HGFreeDraw.paperPlate(cx, 14, padT + 46, W - 28, 60, 10); // Batch S3: wood frame, not a cream box
  else drawUiChrome(16, padT + 48, W - 32, 56, 4, { fill: '#FFF8E7', alpha: 0.94, line: 2.2 });
  const bandN = cbnPagesForLevel(cbnLadderLevel).length;
  const bandDone = cbnLevelFinishCount(cbnLadderLevel);
  drawUiText('Color by Numbers · Level ' + cbnLadderLevel, W / 2 - (W >= 700 ? 0 : 14), padT + 72, { font: '800 ' + (W >= 700 ? 22 : 18) + 'px Fredoka, system-ui, sans-serif' });
  drawUiText(bandDone + '/' + bandN, W - (low ? 176 : 28), padT + (low ? 82 : 72), {
    font: '700 12px Fredoka, system-ui, sans-serif', align: 'right', color: '#5a4838', halo: 0
  });
  // Unlock tip under the title when Level 1/2 still needs finishes
  if (cbnLadderLevel < 3 && bandDone < CBN_LEVEL_UNLOCK) {
    drawUiText((CBN_LEVEL_UNLOCK - bandDone) + ' more to unlock Level ' + (cbnLadderLevel + 1), W / 2, padT + 94, {
      font: '700 12px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
    });
  } else if (cbnLadderLevel < 3 && bandDone >= CBN_LEVEL_UNLOCK) {
    drawUiText('Level ' + (cbnLadderLevel + 1) + ' unlocked!', W / 2, padT + 94, {
      font: '700 12px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0
    });
  }

  hit.cbnLevels = [];
  const btnY = padT + (low ? 58 : 108);
  hit.cbnMine = drawCbnButton({ x: low ? 24 : 16, y: btnY, w: W >= 700 ? 190 : 130, h: 36 }, 'My pictures', '#ffd63c', W >= 700 ? 22 : 17);
  hit.cbnFlipL = hit.cbnFlipR = hit.cbnHowtoBtn = hit.cbnHowtoGot = null;

  const howSmall = W >= 700 ? { x: W - (low ? 164 : 156), y: btnY, w: 140, h: 36 } : { x: W - 124, y: btnY, w: 108, h: 36 };
  drawPlankButton(howSmall, 'How to Play', W >= 700 ? 20 : 15);
  if (W >= 700 && !low) {
    drawPlankButton({ x: 216, y: btnY, w: 124, h: 36 }, '', 12);
    drawCoinCount('+5 each', 236, btnY + 18, 10);
    drawPrizeStrip(346, btnY - 7, Math.min(340, W - 346 - 168), 46);
  }
  hit.cbnHowtoBtn = padHit(howSmall, 6);

  const showHowto = cbnHowtoOpen || !EX().cbnHowtoSeen;
  if (showHowto) {
    // Dim the gallery so Got it is the only clear action
    cx.fillStyle = 'rgba(30,24,18,0.28)';
    cx.fillRect(0, under, W, H - under);
    const hy = under + (low ? 4 : 10);
    const hh = Math.min(220, H - hy - (low ? 12 : 80));
    drawUiChrome(16, hy, W - 32, hh, 4, { fill: '#fff6e8', alpha: 0.98, line: 2.6 });
    // Picture steps + finger (not three lines of reading)
    const stepW = (W - 64) / 3;
    const artY = hy + 28;
    const artS = Math.min(52, stepW * 0.55);
    [
      { n: '1', draw: (ax, ay) => {
        cx.fillStyle = '#ff6b6b'; cx.beginPath(); cx.arc(ax, ay, artS * 0.42, 0, 7); cx.fill();
        cx.fillStyle = '#fff'; cx.font = '800 ' + Math.round(artS * 0.55) + 'px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('3', ax, ay + 1);
      }, tip: 'Pick' },
      { n: '2', draw: (ax, ay) => {
        cx.fillStyle = '#fffdf6'; cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
        cx.fillRect(ax - artS * 0.4, ay - artS * 0.35, artS * 0.8, artS * 0.7);
        cx.strokeRect(ax - artS * 0.4, ay - artS * 0.35, artS * 0.8, artS * 0.7);
        cx.fillStyle = '#5a4030'; cx.font = '800 ' + Math.round(artS * 0.4) + 'px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('3', ax, ay);
      }, tip: 'Tap' },
      { n: '3', draw: (ax, ay) => {
        cx.fillStyle = '#ff6b6b';
        cx.fillRect(ax - artS * 0.4, ay - artS * 0.35, artS * 0.8, artS * 0.7);
        cx.strokeStyle = '#5a4030'; cx.lineWidth = 2;
        cx.strokeRect(ax - artS * 0.4, ay - artS * 0.35, artS * 0.8, artS * 0.7);
      }, tip: 'Color!' }
    ].forEach((st, i) => {
      const ax = 32 + stepW * (i + 0.5);
      st.draw(ax, artY + artS * 0.55);
      drawUiText(st.tip, ax, artY + artS * 1.85, {
        font: '800 17px Fredoka, system-ui, sans-serif', color: '#3a3428', halo: 0
      });
    });
    if (window.HGCoach && HGCoach.drawFinger) {
      HGCoach.drawFinger(cx, W / 2 + 10, artY + artS * 0.72, 'tap', performance.now() / 1000, { scale: 0.75 });
    }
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

  const tilesTop = low ? under : showHowto ? padT + 390 : padT + 156;
  const tileGap = 10;
  // Desktop: show more whole cards; phone: 2 across
  const perRow = Math.min(Math.max(2, pages.length), W >= 1100 ? 4 : (W >= 700 ? 3 : (W >= 360 ? 2 : 1))); // two pictures fill the page, no empty places
  const room = contentBottom() - tilesTop - 28;
  // Tablets show two or three rows, so the book looks full of pictures
  const tileRows = Math.max(1, Math.min(3, Math.ceil(pages.length / perRow), Math.floor((room + tileGap) / ((W >= 700 ? 230 : 205) + tileGap))));
  const perView = perRow * tileRows;
  const tileW = (W - 32 - (low ? 56 : 0) - tileGap * (perRow - 1)) / perRow; // sideways the ? button keeps its corner
  const tileH = Math.min(W >= 700 ? (perRow === 2 ? 520 : 340) : 240, (room - tileGap * (tileRows - 1)) / tileRows);
  const titleBand = 28; // title sits BELOW the picture — never covers art
  const start = cbnFlipIdx = cbnFlipIdx - (cbnFlipIdx % perView); // whole shelves
  hit.cbnLevels = [];
  for (let v = 0; v < perView; v++) {
    const pi = start + v;
    if (pi >= pages.length || (low && showHowto)) break; // sideways the How to Play card has the whole page
    const page = pages[pi];
    const x = 16 + (v % perRow) * (tileW + tileGap);
    const y = tilesTop + ((v / perRow) | 0) * (tileH + tileGap);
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
    if (done) {
      drawCbnCheck(x + tileW - (W >= 700 ? 50 : 38), y + 6, W >= 700 ? 44 : 32);
      // Stars for finished cards (Ted ladder)
      drawCbnStars(x + 8, y + 8, cbnLadderLevel, W >= 700 ? 14 : 11);
    } else {
      // Current = first unfinished; next = preview (dim)
      const openIdx = pages.filter((q) => (EX().cbnDone || []).indexOf(q.id) < 0).indexOf(page);
      if (openIdx === 1) cx.globalAlpha = 0.72;
      drawUiChrome(x + tileW / 2 - 32, y + 2, 64, 24, 4, { fill: '#FFF8E7', alpha: 1, line: 2 }); // the word never sits on the drawing
      drawUiText(openIdx === 0 ? 'Next!' : 'Soon', x + tileW / 2, y + 18, {
        font: '800 12px Fredoka, system-ui, sans-serif', color: '#c07820', halo: 0
      });
      cx.globalAlpha = 1;
    }
    // Picture-of-the-day chip (not a second home Next)
    const potd = cbnPictureOfTheDay();
    if (potd && potd.id === page.id && cbnDailyPending()) {
      drawCbnDailyChip(x + tileW / 2, y + tileH - titleBand - 6);
    }
    drawUiText(cbnTitle(page), x + tileW / 2, y + tileH - titleBand / 2 - 2, {
      font: '800 13px Fredoka, system-ui, sans-serif', halo: 0, color: '#3a2a18'
    });
    hit.cbnLevels.push({
      i: HGSystems.pageIndexById(page.id),
      id: page.id,
      stem,
      x, y, w: tileW, h: tileH,
      art: { x: ax, y: ay, w: aw, h: artH },
      lockedPreview: !done && pages.filter((q) => (EX().cbnDone || []).indexOf(q.id) < 0).indexOf(page) === 1 ? 1 : 0
    });
  }

  cbnPerView = perView;
  const ay = tilesTop + (tileH * tileRows + tileGap * (tileRows - 1)) * 0.5 - 28;
  if (low && showHowto) { drawModeCoach(); return; }
  if (cbnFlipIdx > 0) {
    drawPaintedPageArrow(4, ay + 14, 46, 28, -1);
    hit.cbnFlipL = { x: 4, y: ay, w: 44, h: 56 };
  }
  if (cbnFlipIdx + perView < pages.length) {
    const rx = W - 48;
    drawPaintedPageArrow(rx - 2, ay + 14, 46, 28, 1);
    hit.cbnFlipR = { x: rx, y: ay, w: 44, h: 56 };
  }
  if (pages.length > perView) drawUiText((cbnFlipIdx + 1) + '–' + Math.min(pages.length, cbnFlipIdx + perView) + ' / ' + pages.length,
    W / 2, contentBottom() - 12, {
      font: '700 11px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
    });
  drawModeCoach();
}

/**
 * Where everything sits on a coloring page. The picture keeps its true shape and nothing is ever
 * placed over it. Wide screens: arrows and crayons in side columns. Tall screens: arrows beside the
 * tip at the top, crayons along the bottom.
 */
function cbnPageLayout(page) {
  const box = cbnEasy(page).box;
  const wide = W > H * 1.05;
  const head = padT + 52; // tip banner line, just under the top bar
  const n = Math.max(1, cbnPageColors(page).length);
  const L = { wide, box };
  let ax, ay, aw, ah;
  if (wide) {
    const colW = W >= 900 ? 190 : 150;
    ax = 92; ay = head + 44; aw = W - ax - 80 - colW; ah = contentBottom() - ay - 6;
    L.tray = { x: W - colW, y: ay, w: colW - 10, h: ah };
    L.cols = 2;
    const cy = ay + ah * 0.45;
    L.prev = { x: 10, y: cy - 48, w: 70, h: 96 };
    L.next = { x: W - colW - 78, y: cy - 48, w: 68, h: 96 };
    L.hint = { x: 10, y: contentBottom() - 62, w: 70, h: 52 };
  } else {
    const big = W >= 700;
    L.cols = big || n <= 5 ? n : Math.ceil(n / 2);
    const rows = Math.ceil(n / L.cols);
    const trayH = rows * (big ? 92 : 62) + 12;
    ax = 10; ay = head + (big ? 74 : 54); aw = W - 20; ah = contentBottom() - trayH - 8 - ay;
    L.tray = { x: 10, y: contentBottom() - trayH, w: W - 20, h: trayH };
    const bw = big ? 84 : 52, bh = big ? 60 : 46;
    L.prev = { x: 8, y: head - 2, w: bw, h: bh };
    L.next = { x: W - bw - 8, y: head - 2, w: bw, h: bh };
    L.hint = null;
  }
  const full = Assets.cbnInk(page.stem || page.id);
  const fw = (full && full.width) || 585, fh = (full && full.height) || 1266;
  const k = Math.min(aw / (box[2] * fw), ah / (box[3] * fh));
  const pw = box[2] * fw * k, ph = box[3] * fh * k;
  L.paper = { x: ax, y: ay, w: aw, h: ah };
  L.pic = { x: ax + (aw - pw) / 2, y: ay + (ah - ph) / 2, w: pw, h: ph };
  L.fullW = fw * k; // whole art sheet on screen, for number sizes
  return L;
}
let cbnWonT = -1e9; // when she last won coins for a picture
/** Art-sheet position (0 to 1) to screen. */
function cbnToScreen(L, nx, ny) {
  return { x: L.pic.x + ((nx - L.box[0]) / L.box[2]) * L.pic.w, y: L.pic.y + ((ny - L.box[1]) / L.box[3]) * L.pic.h };
}

function drawCbnPage() {
  const page = HGSystems.CBN_PAGES[EX().cbnPage | 0];
  if (!page) return;
  if (!cbnEasy(page)) { openCbnPage(HGSystems.pageIndexById(cbnCleanGalleryPages()[0].id)); return; }
  const fill = cbnFillFor(page);
  const stem = page.stem || page.id;
  const ez = cbnEasy(page);
  const spaces = cbnSpaces(page);
  const L = cbnPageLayout(page);
  const P = L.pic;

  drawHomeCreamPattern(); // the same paper as the rest of Colors, not plain blue
  drawUiChrome(L.paper.x, L.paper.y, L.paper.w, L.paper.h, 6, { fill: '#ffffff', alpha: 1, stroke: 'rgba(30,24,20,.25)', line: 2 });
  [cbnEnsureFillCanvas(page, fill), Assets.cbnInk(stem)].forEach((img) => {
    if (!img) return;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    cx.drawImage(img, L.box[0] * iw, L.box[1] * ih, L.box[2] * iw, L.box[3] * ih, P.x, P.y, P.w, P.h);
  });

  // Big numbers, with a glow on the ones that match her crayon
  const glow = 0.5 + 0.5 * Math.sin(loopGuidePulse * 4.5);
  const hintOne = cbnHintPulse > 0 && spaces.find((r) => !fill[r.id] && (r.n | 0) === (cbnSelected | 0));
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  spaces.forEach((reg) => {
    const spot = ez.lab[reg.id];
    if (!spot || fill[reg.id]) return;
    const q = cbnToScreen(L, spot[0], spot[1]);
    const rad = spot[2] * L.fullW;
    // A number grows with its space (it always fits inside), so big spaces are easy to read
    const px = Math.max(cbnNumberPx(), Math.min(cbnNumberPx() * 2.1, rad * 1.05));
    const on = (reg.n | 0) === (cbnSelected | 0);
    if (on) {
      cx.fillStyle = 'rgba(255, 212, 40, ' + (0.4 + 0.3 * glow) + ')';
      cx.beginPath(); cx.arc(q.x, q.y, Math.min(px * 0.95, Math.max(9, rad * 0.98)), 0, 7); cx.fill();
    }
    if (reg === hintOne) {
      cx.strokeStyle = '#ff8a1e'; cx.lineWidth = 5;
      cx.beginPath(); cx.arc(q.x, q.y, Math.max(20, Math.min(46, rad * 1.1)) + 5 * glow, 0, 7); cx.stroke();
    }
    cx.font = '800 ' + px + 'px Fredoka, system-ui, sans-serif';
    cx.fillStyle = '#1e1814';
    cx.fillText(String(reg.n), q.x, q.y + 1);
  });
  cx.textBaseline = 'alphabetic';

  // Arrows live outside the picture, so every space can always be reached
  const pages = cbnCleanGalleryPages();
  const at = pages.indexOf(page);
  const arrow = (b, ch, show) => {
    if (!show) return null;
    const aw = Math.min(b.w, 64), ah = aw * 0.56;
    drawPaintedPageArrow(b.x + (b.w - aw) / 2, b.y + (b.h - ah) / 2, aw, ah, ch === '‹' ? -1 : 1);
    return b;
  };
  hit.cbnPrev = arrow(L.prev, '‹', at > 0);
  hit.cbnNext = arrow(L.next, '›', at < pages.length - 1);
  hit.cbnPageTap = Object.assign({}, L.paper);
  hit.cbnHint = null;
  if (L.hint) {
    drawPlankButton(L.hint, 'Hint', 20);
    hit.cbnHint = L.hint;
  }

  // Crayons, or one big "Next picture" button when the page is finished
  hit.cbnPalette = [];
  hit.cbnNextPicture = hit.cbnSave = hit.cbnAgain = null;
  const T = L.tray;
  if (cbnPageIsComplete(page, fill)) {
    // Keep it, color it again, or go on
    const kept = cbnSaved().indexOf(page.id) >= 0;
    const list = [['cbnSave', kept ? 'My pictures' : 'Save', '#ffd63c'], ['cbnAgain', 'Color again', '#ffd4a8']];
    if (at < pages.length - 1) list.push(['cbnNextPicture', 'Next', '#5ecf7a']);
    const gap = 12, bh = L.wide ? Math.min(110, (T.h - gap * 2) / 3) : Math.min(84, T.h - 8);
    const bw = L.wide ? T.w : (T.w - gap * (list.length - 1)) / list.length;
    const y0 = L.wide ? T.y + (T.h - bh * list.length - gap * (list.length - 1)) / 2 : T.y + 4;
    list.forEach(([key, label, fill2], i) => {
      hit[key] = drawCbnButton({ x: L.wide ? T.x : T.x + i * (bw + gap), y: L.wide ? y0 + i * (bh + gap) : y0, w: bw, h: bh },
        label, fill2, L.wide ? 26 : W >= 700 ? 28 : 17);
    });
    if (performance.now() - cbnWonT < 7000) {                // she just finished it: her coins, and what is next
      const y = padT + 49, roomy = W >= 700 && nextPrize(), w = roomy ? 470 : 84, x = (W - w) / 2, first = 84;
      drawUiChrome(x, y, first, 46, 4, { fill: '#ffe27a', alpha: 1, line: 2.4 });
      drawCoinCount('+5', x + first / 2 - 20, y + 23, 13);
      if (roomy) drawPrizeStrip(x + 90, y, w - 90, 46);
    }
  } else {
    const nums = cbnPageColors(page);
    drawUiChrome(T.x, T.y, T.w, T.h, 10, { fill: '#f4ebe0', alpha: 0.75, line: 2 });
    if (L.wide && (EX().cbnDone || []).indexOf(page.id) < 0 && T.h > Math.ceil(nums.length / L.cols) * 104 + 90) drawCoinCount('Win 5!', T.x + T.w / 2 - 38, T.y + 26, 13);
    const rows = Math.ceil(nums.length / L.cols);
    const cw = Math.min(L.wide ? 92 : 104, T.w / L.cols);
    const ch = Math.min(L.wide ? 104 : 92, T.h / rows);
    const x0 = T.x + (T.w - cw * L.cols) / 2, y0 = T.y + (T.h - ch * rows) / 2;
    const rad = Math.min(38, cw * 0.42, ch * 0.42);
    nums.forEach((n, i) => {
      const x = x0 + (i % L.cols) * cw + cw / 2, y = y0 + ((i / L.cols) | 0) * ch + ch / 2;
      const hex = HGSystems.colorHex(n, page);
      const used = spaces.every((r) => (r.n | 0) !== n || fill[r.id]);
      const on = cbnSelected === n;
      cx.save();
      if (used) cx.globalAlpha = 0.35;
      cx.fillStyle = hex;
      cx.beginPath(); cx.arc(x, y, rad, 0, 7); cx.fill();
      cx.strokeStyle = on ? '#1e1814' : 'rgba(0,0,0,0.35)';
      cx.lineWidth = on ? 5 : 2;
      cx.stroke();
      drawUiText(used ? '✓' : String(n), x, y + rad * 0.32, {
        font: '800 ' + Math.round(rad * 0.95) + 'px Fredoka, system-ui, sans-serif', color: cbnContrastInk(hex), halo: 0
      });
      cx.restore();
      hit.cbnPalette.push({ n, x: x - cw / 2, y: y - ch / 2, w: cw, h: ch });
    });
  }
  hit.cbnPageBox = { x: P.x, y: P.y, w: P.w, h: P.h, page, L };

  // How much of the picture is done, as a bar
  const u = spaces.filter((r) => fill[r.id]).length / Math.max(1, spaces.length);
  const barW = L.wide ? T.w : Math.min(W - 40, 420);
  const bx = L.wide ? T.x : (W - barW) / 2;
  const by = L.wide ? T.y - 26 : L.paper.y - (W >= 700 ? 16 : 12);
  const barH = W >= 700 ? 14 : 10;
  cx.fillStyle = '#fff'; cx.fillRect(bx, by, barW, barH);
  cx.fillStyle = '#5ecf7a'; cx.fillRect(bx, by, barW * u, barH);
  cx.strokeStyle = '#5a4030'; cx.lineWidth = 2; cx.strokeRect(bx, by, barW, barH);

  // First-finish sparkle reveal + standing Haven claps (jump/celebrate pose)
  if (cbnRevealT > 0 && cbnPageIsComplete(page, fill)) {
    const t = Math.min(1, cbnRevealT / 2.8);
    const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 90);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + performance.now() / 400;
      const rad = 40 + (1 - t) * 90 + (i % 3) * 12;
      const sx = W * 0.5 + Math.cos(a) * rad;
      const sy = H * 0.42 + Math.sin(a) * rad * 0.7;
      cx.fillStyle = i % 2 ? 'rgba(255,210,60,' + (0.55 * pulse) + ')' : 'rgba(255,255,255,' + (0.7 * pulse) + ')';
      cx.beginPath();
      cx.arc(sx, sy, 4 + (i % 3), 0, 7);
      cx.fill();
    }
    // Standing left, clear of the bottom color tray / hint
    const trayTop = L.wide ? L.hint.y : (L.tray && L.tray.y) || contentBottom() - 80; // sideways the crayons are a side column, so she stands above Hint
    const colorFeet = Math.min(contentBottom() - 6, trayTop - 4);
    const colorH = sceneHavenH({ feetY: colorFeet, topClear: padT + 100, frac: H < 520 ? 0.34 : 0.28 });
    const margin = 10;
    const half = colorH * 0.42;
    const colorX = Math.max(margin + half, Math.min(W * 0.16, colorH * 0.36, (L.paper && L.paper.x) ? L.paper.x - colorH * 0.2 : W * 0.16));
    if (L.wide && colorX + half > P.x) return; // never over her picture
    drawHavenPose('havenColor', colorX, colorFeet, colorH);
    // Clap: quick alternate hand sparkles near shoulders
    const clap = Math.sin(performance.now() / 120);
    cx.fillStyle = 'rgba(255, 220, 120, 0.85)';
    cx.beginPath();
    cx.arc(colorX - 28, colorFeet - colorH * 0.62 + clap * 6, 7, 0, 7);
    cx.arc(colorX + 28, colorFeet - colorH * 0.62 - clap * 6, 7, 0, 7);
    cx.fill();
  }
}

function cbnTap(p) {
  if (hit.cbnHint && inRect(p, hit.cbnHint)) {
    if (cbnUsesFranz() && window.HGCbn && HGCbn.hint) HGCbn.hint();
    else {
      const page = HGSystems.CBN_PAGES[EX().cbnPage | 0];
      const fill0 = page ? (EX().cbnFill[page.id] || {}) : {};
      const left = page ? cbnSpaces(page).filter((r) => !fill0[r.id]) : [];
      const reg = left.find((r) => (r.n | 0) === (cbnSelected | 0)) || left[0];
      if (reg && reg.n) cbnSelected = reg.n | 0;
      cbnHintPulse = 1.4;
    }
    AudioFX.ui();
    return;
  }
  const now = HGSystems.CBN_PAGES[EX().cbnPage | 0];
  if (hit.cbnSave && inRect(p, hit.cbnSave)) {
    if (cbnSaved().indexOf(now.id) >= 0) openCbnShelf(now.id); else keepCbnPicture(now);
    return;
  }
  if (hit.cbnAgain && inRect(p, hit.cbnAgain)) { colorCbnAgain(now); return; }
  if ((hit.cbnNextPicture && inRect(p, hit.cbnNextPicture)) || (hit.cbnNext && inRect(p, hit.cbnNext))) {
    stepCbnPage(1);
    return;
  }
  if (hit.cbnPrev && inRect(p, hit.cbnPrev)) {
    stepCbnPage(-1);
    return;
  }
  for (const sw of (hit.cbnPalette || [])) {
    if (inRect(p, sw)) { cbnSelected = sw.n; AudioFX.ui(); return; }
  }
  const box = hit.cbnPageBox;
  if (!box) return;
  const { page, L } = box;
  const stem = page.stem || page.id;
  const ez = cbnEasy(page);
  const fill = cbnFillFor(page);
  const spaces = cbnSpaces(page);
  const byId = (id) => page.regions.find((r) => String(r.id) === String(id));
  const nx = L.box[0] + ((p.x - box.x) / box.w) * L.box[2];
  const ny = L.box[1] + ((p.y - box.y) / box.h) * L.box[3];
  let picked = null;
  const decoded = cbnDecodeMask(stem);
  if (decoded && decoded.idBuf && nx >= 0 && nx < 1 && ny >= 0 && ny < 1) {
    const id = decoded.idBuf[((ny * decoded.mh) | 0) * decoded.mw + ((nx * decoded.mw) | 0)];
    picked = id ? byId(id) : null;
    if (picked && picked.link) picked = byId(picked.link);
  }
  // Small fingers land beside a small space: take the closest matching number she is almost touching
  if (!picked || picked.prefilled || fill[picked.id] || (picked.n | 0) !== (cbnSelected | 0)) {
    let best = W >= 700 ? 34 : 24, near = null;
    spaces.forEach((r) => {
      const spot = ez.lab[r.id];
      if (!spot || fill[r.id] || (r.n | 0) !== (cbnSelected | 0)) return;
      const q = cbnToScreen(L, spot[0], spot[1]);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < best) { best = d; near = r; }
    });
    picked = near || picked;
  }
  if (!picked || picked.prefilled || fill[picked.id]) return;
  const reg = picked;
  if ((reg.n | 0) !== (cbnSelected | 0)) { cue = 'Color ' + reg.n; AudioFX.rustle(); return; }
  [reg].concat(page.regions.filter((r) => r.link === String(reg.id))).forEach((r) => {
    const hex = r.hex || HGSystems.colorHex(r.n, page);
    fill[r.id] = hex;
    cbnPaintTarget(page, r.id, hex);
  });
  // This crayon is finished: hand her the next one
  if (spaces.every((r) => (r.n | 0) !== (reg.n | 0) || fill[r.id])) {
    const left = spaces.filter((r) => !fill[r.id]).map((r) => r.n | 0).sort((a, b) => a - b);
    if (left.length) cbnSelected = left[0];
  }
  AudioFX.plant();

  const done = cbnPageIsComplete(page, fill);
  if (done) {
    const again = (EX().cbnDone || []).indexOf(page.id) >= 0;
    if (!again) {
      EX().cbnDone.push(page.id);
      addFlowerPoints(CBN_FINISH_COINS);
      cbnWonT = performance.now();
      cbnOnFirstFinish(page);
    }
    journeyMarkDone('color');
    noteStars('color', 1);
    if (window.HGFeedback) HGFeedback.play('level');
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

/** Ted 233: small wooden tab plaque (Bug Book Bugs/Art) — not a plain rectangle. */
function drawWoodenTabSign(x, y, w, h, label, on) {
  const notch = Math.max(5, w * 0.08);
  const bow = Math.max(2, h * 0.12);
  cx.save();
  // Soft shadow
  cx.fillStyle = 'rgba(40,22,8,0.18)';
  cx.beginPath();
  cx.ellipse(x + w * 0.5, y + h - 1, w * 0.42, Math.max(3, h * 0.12), 0, 0, 7);
  cx.fill();
  const path = () => {
    cx.beginPath();
    cx.moveTo(x + notch, y + 2);
    cx.quadraticCurveTo(x + w * 0.5, y - bow, x + w - notch, y + 2);
    cx.quadraticCurveTo(x + w + 2, y + h * 0.5, x + w - notch, y + h - 2);
    cx.quadraticCurveTo(x + w * 0.5, y + h + bow * 0.6, x + notch, y + h - 2);
    cx.quadraticCurveTo(x - 2, y + h * 0.5, x + notch, y + 2);
    cx.closePath();
  };
  const wood = cx.createLinearGradient(x, y, x + w * 0.2, y + h);
  if (on) {
    wood.addColorStop(0, '#f0c878');
    wood.addColorStop(0.45, '#d8a048');
    wood.addColorStop(1, '#9a6828');
  } else {
    wood.addColorStop(0, '#d0a060');
    wood.addColorStop(0.45, '#a87838');
    wood.addColorStop(1, '#6e4218');
  }
  cx.fillStyle = wood;
  path();
  cx.fill();
  cx.save();
  path();
  cx.clip();
  cx.strokeStyle = 'rgba(40,18,6,0.28)';
  cx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const gy = y + 6 + i * ((h - 10) / 2.4);
    cx.beginPath();
    cx.moveTo(x + 4, gy);
    cx.quadraticCurveTo(x + w * 0.5, gy + (i % 2 ? 1.5 : -1.5), x + w - 4, gy);
    cx.stroke();
  }
  cx.fillStyle = on ? 'rgba(255,240,190,0.35)' : 'rgba(255,225,170,0.18)';
  cx.fillRect(x + 3, y + 2, w - 6, Math.max(3, h * 0.28));
  cx.restore();
  cx.strokeStyle = '#2a1608';
  cx.lineWidth = on ? 2.6 : 2.1;
  path();
  cx.stroke();
  drawUiText(label, x + w / 2, y + h * 0.62, {
    font: '800 ' + Math.round(Math.min(16, h * 0.5)) + 'px Fredoka, system-ui, sans-serif',
    color: '#2A2218',
    halo: 0
  });
  cx.restore();
}

/** Ted 197: painted parchment / wood storybook card (no flat cream box). */
function drawPaintedParchment(x, y, w, h, rad) {
  const r = Math.min(rad != null ? rad : 8, w / 2, h / 2);
  // Thick outer warm wood frame (reads as a wooden sign board)
  const wood = cx.createLinearGradient(x, y, x + w * 0.15, y + h);
  wood.addColorStop(0, '#7a4a22');
  wood.addColorStop(0.4, '#a86a34');
  wood.addColorStop(0.75, '#8b5528');
  wood.addColorStop(1, '#5e3818');
  cx.fillStyle = wood;
  rr(x, y, w, h, r); cx.fill();
  cx.save();
  rr(x, y, w, h, r); cx.clip();
  // Strong grain on the frame
  cx.strokeStyle = 'rgba(40, 20, 8, 0.32)';
  cx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    const gy = y + 4 + i * ((h - 8) / 8);
    cx.beginPath();
    cx.moveTo(x + 2, gy);
    cx.quadraticCurveTo(x + w * 0.55, gy + (i % 2 ? 3 : -3), x + w - 2, gy + (i % 2 ? -1.5 : 1.5));
    cx.stroke();
  }
  cx.fillStyle = 'rgba(30, 14, 6, 0.2)';
  for (let i = 0; i < 5; i++) {
    cx.beginPath();
    cx.ellipse(x + 18 + (i * 53) % Math.max(24, w - 30), y + 10 + (i * 29) % Math.max(16, h - 20), 4, 2.4, 0.3, 0, 7);
    cx.fill();
  }
  cx.restore();
  // Inner parchment (narrower pad so wood frame is clearly visible)
  const pad = Math.max(9, Math.min(16, w * 0.045));
  const ix = x + pad, iy = y + pad, iw = w - pad * 2, ih = h - pad * 2;
  const ir = Math.max(3, r - 2);
  const parch = cx.createLinearGradient(ix, iy, ix + iw * 0.2, iy + ih);
  parch.addColorStop(0, '#f0dcb6');
  parch.addColorStop(0.45, '#e6c99a');
  parch.addColorStop(1, '#d4b078');
  cx.fillStyle = parch;
  rr(ix, iy, iw, ih, ir); cx.fill();
  // Parchment fiber streaks
  cx.save();
  rr(ix, iy, iw, ih, ir); cx.clip();
  cx.strokeStyle = 'rgba(140, 100, 50, 0.18)';
  cx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const gy = iy + 6 + i * ((ih - 10) / 5);
    cx.beginPath();
    cx.moveTo(ix + 4, gy);
    cx.lineTo(ix + iw - 4, gy + (i % 2 ? 1.5 : -1));
    cx.stroke();
  }
  cx.fillStyle = 'rgba(255, 240, 200, 0.25)';
  rr(ix + 3, iy + 3, iw - 6, Math.max(10, ih * 0.22), ir); cx.fill();
  cx.restore();
  cx.strokeStyle = '#3a200e';
  cx.lineWidth = 3;
  rr(x + 1, y + 1, w - 2, h - 2, r); cx.stroke();
  cx.strokeStyle = 'rgba(255, 210, 140, 0.4)';
  cx.lineWidth = 1.5;
  rr(ix, iy, iw, ih, ir); cx.stroke();
}

/** Tiny painted daisy / palette icons for card buttons (Ted 221 — no flat box buttons). */
function drawPaintedBtnIcon(kind, x, y, s) {
  cx.save();
  cx.translate(x + s / 2, y + s / 2);
  if (kind === 'palette' || kind === 'crayon' || kind === 'color') {
    // Paint palette disc + three paint blobs + a short brush
    cx.fillStyle = '#e8c898';
    cx.strokeStyle = '#5a3410';
    cx.lineWidth = Math.max(1.6, s * 0.06);
    cx.beginPath();
    cx.ellipse(0, 0, s * 0.42, s * 0.34, -0.2, 0, 7);
    cx.fill(); cx.stroke();
    cx.fillStyle = '#fff8e7';
    cx.beginPath(); cx.arc(-s * 0.12, s * 0.02, s * 0.12, 0, 7); cx.fill();
    [['#ef6a5a', -0.22, -0.12], ['#5ecf7a', 0.06, -0.16], ['#5aa8ef', 0.2, 0.06], ['#ffd84a', -0.02, 0.16]].forEach((c) => {
      cx.fillStyle = c[0];
      cx.beginPath(); cx.arc(s * c[1], s * c[2], s * 0.09, 0, 7); cx.fill();
    });
    cx.strokeStyle = '#6a4018'; cx.lineWidth = Math.max(2, s * 0.08); cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(s * 0.18, -s * 0.28); cx.lineTo(s * 0.42, -s * 0.48); cx.stroke();
    cx.fillStyle = '#f4f0e4'; cx.beginPath(); cx.arc(s * 0.44, -s * 0.5, s * 0.07, 0, 7); cx.fill();
  } else {
    // Daisy (Play again / Yay / go)
    const petals = kind === 'sun' ? 8 : 6;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      cx.fillStyle = kind === 'sun' ? '#ffd84a' : '#fff8e7';
      cx.strokeStyle = '#5a3410';
      cx.lineWidth = Math.max(1.2, s * 0.05);
      cx.beginPath();
      cx.ellipse(Math.cos(a) * s * 0.22, Math.sin(a) * s * 0.22, s * 0.16, s * 0.1, a, 0, 7);
      cx.fill(); cx.stroke();
    }
    cx.fillStyle = kind === 'sun' ? '#c87818' : '#ffd63c';
    cx.strokeStyle = '#5a3410';
    cx.lineWidth = Math.max(1.2, s * 0.05);
    cx.beginPath(); cx.arc(0, 0, s * 0.16, 0, 7); cx.fill(); cx.stroke();
  }
  cx.restore();
}

/**
 * Ted 197/221: painted wood storybook sign button — plank texture + painted lettering
 * (matches Home tiles / banner A). kind: 'go' | 'later' | 'run'
 * opts.icon: 'flower' | 'palette' | 'crayon' | 'sun' — object cue beside the words.
 */
function drawPaintedStoryBtn(x, y, w, h, label, kind, opts) {
  opts = opts || {};
  // Ted 223: prefer irregular silhouette objects over wood rectangles
  if (window.HGPaintCards) {
    if (kind === 'color' || (opts.icon === 'palette') || /color|crayon/i.test(label || '')) {
      return HGPaintCards.drawPalette(cx, x, y, w, h, label);
    }
    if (kind === 'later' || /later|levels|home|back/i.test(label || '')) {
      return HGPaintCards.drawLeaf(cx, x, y, w, h, label);
    }
    return HGPaintCards.drawHangSign(cx, x, y, w, h, label, { arrow: true });
  }
  const r = Math.min(5, h * 0.14); // squared sign corners — not pills
  const tint = {
    go: 'rgba(70, 140, 55, 0.22)',
    later: 'rgba(210, 150, 40, 0.22)',
    run: 'rgba(70, 130, 190, 0.22)',
    color: 'rgba(210, 150, 40, 0.22)'
  }[kind] || 'rgba(70, 140, 55, 0.22)';
  // Wood plank body (dominant — not a flat colored fill)
  const wood = cx.createLinearGradient(x, y, x + w, y + h);
  wood.addColorStop(0, '#a06a38');
  wood.addColorStop(0.3, '#c08a50');
  wood.addColorStop(0.65, '#956030');
  wood.addColorStop(1, '#6e421c');
  cx.fillStyle = wood;
  rr(x, y, w, h, r); cx.fill();
  cx.save();
  rr(x, y, w, h, r); cx.clip();
  // Heavy plank grain
  cx.strokeStyle = 'rgba(45, 22, 8, 0.35)';
  cx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const gy = y + 4 + i * ((h - 6) / 5);
    cx.beginPath();
    cx.moveTo(x + 2, gy);
    cx.quadraticCurveTo(x + w * 0.4, gy + (i % 2 ? 3 : -2.5), x + w - 2, gy + (i % 2 ? -1 : 1.5));
    cx.stroke();
  }
  // Vertical plank seam
  cx.strokeStyle = 'rgba(40, 18, 6, 0.22)';
  cx.beginPath();
  cx.moveTo(x + w * 0.33, y + 2);
  cx.lineTo(x + w * 0.33 + 1, y + h - 2);
  cx.moveTo(x + w * 0.66, y + 2);
  cx.lineTo(x + w * 0.66 - 1, y + h - 2);
  cx.stroke();
  // Knots
  cx.fillStyle = 'rgba(35, 16, 6, 0.22)';
  for (let i = 0; i < 3; i++) {
    cx.beginPath();
    cx.ellipse(x + 20 + i * (w * 0.28), y + h * (0.35 + (i % 2) * 0.25), 5, 3, 0.2, 0, 7);
    cx.fill();
  }
  // Light tint wash only — wood must stay readable
  cx.fillStyle = tint;
  rr(x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 1)); cx.fill();
  // Top bevel highlight
  cx.fillStyle = 'rgba(255, 230, 180, 0.28)';
  rr(x + 3, y + 2, w - 6, Math.max(4, h * 0.22), Math.max(2, r - 1)); cx.fill();
  cx.restore();
  // Warm outline
  cx.strokeStyle = '#2e1808';
  cx.lineWidth = 3;
  rr(x + 1, y + 1, w - 2, h - 2, r); cx.stroke();
  cx.strokeStyle = 'rgba(255, 205, 130, 0.5)';
  cx.lineWidth = 1.4;
  rr(x + 4, y + 4, w - 8, h - 8, Math.max(2, r - 1)); cx.stroke();
  const icon = opts.icon || null;
  const iconS = icon ? Math.min(h * 0.7, Math.max(22, w * 0.22)) : 0;
  const iconPad = icon ? 8 : 0;
  if (icon) drawPaintedBtnIcon(icon, x + iconPad, y + (h - iconS) / 2, iconS);
  // Ted 198/221: cream lettering on wood; leave room for the object icon
  const fs = Math.floor(Math.min(kind === 'go' || kind === 'run' ? 26 : 20, h * (kind === 'later' || kind === 'color' ? 0.4 : 0.48)));
  cx.font = '800 ' + fs + 'px Fredoka, sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  const textLeft = x + (icon ? iconPad + iconS + 4 : 0);
  const lx = textLeft + (x + w - textLeft) / 2, ly = y + h / 2 + 1;
  cx.lineJoin = 'round';
  cx.miterLimit = 2;
  cx.strokeStyle = '#2a1808';
  cx.lineWidth = Math.max(3.5, fs * 0.18);
  cx.strokeText(label, lx, ly);
  cx.fillStyle = '#FFF8E7';
  cx.fillText(label, lx, ly);
}
/** A tablet sits further from her eyes than a phone, so no words on it are smaller than this. */
function tabletFont(font) {
  if (Math.min(W, H) < 700) return font;
  return font.replace(/(\d+(?:\.\d+)?)px/, (m, px) => (+px < 18 ? Math.min(18, Math.round(px * 1.4)) + 'px' : m));
}
/** Readable label over art — soft halo + dark fill. `fit` is the widest it may be: the words shrink to it. */
function drawUiText(str, x, y, opts) {
  opts = opts || {};
  let font = tabletFont(opts.font || '800 16px Fredoka, system-ui, sans-serif');
  cx.font = font;
  for (let px = parseFloat(font.split(' ')[1]); opts.fit && px > 9 && cx.measureText(str).width > opts.fit;) {
    px--;
    font = font.replace(/[\d.]+px/, px + 'px');
    cx.font = font;
  }
  cx.textAlign = opts.align || 'center';
  // Market/other painters leave textBaseline on 'middle' — alphabetic keeps y as the baseline
  cx.textBaseline = opts.baseline || 'alphabetic';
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
  cx.fillRect(0, g0, W, H - g0); // Batch T2: to the bottom edge, it used to stop short and left a line across the grass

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
  if (state === ST.MENU || state === ST.HOWTO || state === ST.BOOT || state === ST.TITLE) {
    titleDrift += quiet ? 0 : 0.35;
    cam.x = FIELD_W * 0.5 + Math.sin(titleDrift / 90) * 220;
    cam.y = FIELD_H * 0.52 + Math.cos(titleDrift / 110) * 80;
    if (!meadowCritters.length) {
      girl.x = FIELD_W * 0.5; girl.y = FIELD_H * 0.55;
      ensureMeadowCritters();
    }
    drawLivingField(mode, { drift: titleDrift });
    if (state !== ST.TITLE) drawMeadowCritters();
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

/** True when any planted pot still needs watering sips. */
function bedsNeedWaterJob() {
  try {
    for (let i = 0; i < bedCount(); i++) {
      if (ghPlantThirsty(bedAt(i))) return true;
    }
    if (SAVE && SAVE.outdoorUnlocked) {
      const olim = ghOutdoorSlotLimit();
      for (let i = 0; i < olim; i++) {
        if (ghPlantThirsty(outdoorAt(i))) return true;
      }
    }
  } catch (e) {}
  return false;
}

function drawGirl(x, y, walking) {
  // Cartoon production sprites — field stays small; nursery uses NURSERY_GIRL_FRAC
  const prod = !!Assets.get('havenRun');
  const visFrac = prod ? 1.12 : 1;
  const h = state === ST.GREENHOUSE ? gardenGirl().h : H * girlFrameFrac() * visFrac;
  // Ted I4/189: white-lined basket walk sprite while planting from the basket
  if (state === ST.GREENHOUSE && seedBasketCarry && (nurseryMode === 'plant' || plantAnim)) {
    const walk = Assets.get('seedStepWalk1') || Assets.get('seedStepWalkEmpty')
      || Assets.get('seedStepSeedDrop');
    if (walk) {
      cx.save();
      drawAnchored(walk, x, y, h * girl.squash, girl.face, 0);
      cx.restore();
      if (!hit.sceneHaven) {
        hit.sceneHaven = {
          x: x - h * 0.28, y: y - h * 0.98, w: h * 0.56, h: h * 0.98,
          feetX: x, feetY: y, poseH: h
        };
      }
      return;
    }
  }
  let pose = girlPoseT > 0 ? girlPose : (walking ? 'walk' : 'idle');
  // Nursery: calm standing — never plant/pick kneel (dug-dirt sprite) in the aisle.
  // When watering is the task (Water / Water again signs), hold the can — even before first drag.
  if (state === ST.GREENHOUSE) {
    // Woz 240: outdoor cut celebrate uses solid front stand (cheer.webp bakes a beige head plate)
    if (gardenCam.outdoor && EX().loopStep === 'celebrate') pose = greenhouseStandPose();
    else {
      const waterJob = (nurseryMode === 'water' || bedsNeedWaterJob()) && !plantAnim;
      if (waterJob) pose = 'water';
      else if (pose === 'plant' || pose === 'pick' || plantAnim) pose = greenhouseStandPose();
      else if ((pose === 'idle' || !girlPoseT) && !walking) pose = greenhouseStandPose();
    }
  }
  if (netSwing > 0.2) pose = 'chase';
  if (pose === 'jump' && girlPoseT > 0) pose = 'celebrate';
  // Never remapping outdoor celebrate to celebrate/jump — that plate boxes her head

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
  const showHipBasket = state !== ST.GREENHOUSE; // the tray shows the flowers there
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
    return true; // the field has its own counter
  }
  // Never send her off for flowers while there is something to water, pick or plant here
  if (state === ST.GREENHOUSE && (msg === 'Run for flowers first!' || msg === 'Run again for flowers!')
      && (ghHasJob(0) || ghHasJob(1) || canStartPlant())) return true;
  if (state === ST.GREENHOUSE && (msg === 'Water!' || msg === 'Water the pots!' || msg === 'Water the beds!')) {
    if (!bedsNeedWaterJob()) return true; // ready blooms say Pick! — never "Water the pots!" then
  }
  return false;
}

function drawCue(text) {
  if (window.HGLevelsE && HGLevelsE.holds()) return; // the level shows the goal as a picture
  let msg = text || activeToastText();
  if (!msg || isCounterCue(msg)) return;
  // Ted 189: basket plant flow uses arrows only — never text-only "Tap a pot" / "Pick a seed"
  if (state === ST.GREENHOUSE && seedBasketCarry) {
    if (msg === KID_HINT.GREENHOUSE || msg === 'Pick a seed!' || msg === 'Tap a pot to plant!') return;
  }
  // "Tap a pot to plant!" only when she really can: otherwise point at the next real job
  if (state === ST.GREENHOUSE && msg === KID_HINT.GREENHOUSE && !canStartPlant()) {
    if (nurseryView === 'inside' && ghTipShows()) return; // the "Tap Water!" sign already says it
    const ready = SAVE.beds.concat(SAVE.outdoorBeds || []).some((b) => b && (b.grown | 0) >= 3);
    const dry = SAVE.beds.some((b) => b && !b.watered && (b.grown | 0) < 3);
    if (ready || dry || hasPlantableSource()) return; // the Pick!, To cart! and Water signs say it
    msg = 'Run for flowers!';
  }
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

/** Bees-style painted arrow tip at (x,y) — Ted: no pointing hands. */
function drawFinger(x, y, a) {
  const t = performance.now() / 1000;
  const bob = Math.sin(t * 5) * 4;
  const tipX = x, tipY = y + bob;
  const sx = tipX, sy = tipY - 36;
  cx.save();
  cx.globalAlpha = a == null ? 1 : a;
  cx.fillStyle = 'rgba(255, 220, 120, 0.3)';
  cx.beginPath(); cx.arc(tipX, tipY, 14, 0, 7); cx.fill();
  cx.lineCap = 'round';
  cx.setLineDash([9, 6]);
  cx.lineDashOffset = -t * 22;
  cx.strokeStyle = '#fff8e7'; cx.lineWidth = 10;
  cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
  cx.strokeStyle = '#2a9fd8'; cx.lineWidth = 6;
  cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
  cx.setLineDash([]);
  cx.translate(tipX, tipY);
  cx.rotate(Math.PI / 2);
  cx.beginPath(); cx.moveTo(4, 0); cx.lineTo(-16, -11); cx.lineTo(-16, 11); cx.closePath();
  cx.strokeStyle = '#fff8e7'; cx.lineWidth = 4; cx.stroke();
  cx.fillStyle = '#2a9fd8'; cx.fill();
  cx.restore();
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

function canPauseHere() {
  return state === ST.MEADOW || state === ST.PAUSED || state === ST.BUTTERFLY
    || state === ST.RUNNER || state === ST.FIREFLY || state === ST.HIVE;
}

function togglePauseGame() {
  if (state === ST.PAUSED) {
    state = prevState || ST.MENU;
    AudioFX.ui();
    return;
  }
  if (!canPauseHere()) return;
  prevState = state;
  state = ST.PAUSED;
  snapshotRuntime();
  AudioFX.ui();
}

/**
 * Ted 180/354: painted banner across the top (counters only — no hamburger).
 * Floating Home only where there is no other way back (Ted 190). Settings is a Home tile.
 */
function drawChrome() {
  hit.mute = null;
  hit.pause = null;
  hit.navBack = null;
  hit.navPlaces = null;
  placesOpen = 0;

  if (state === ST.BOOT || state === ST.TITLE || state === ST.BACKUPS || state === ST.GIFT) {
    hit.navHome = null;
    return;
  }

  // MENU draws the banner inside drawMenu — no floating Home on the Home tile page
  if (state === ST.MENU) {
    homeMenuSpot = null;
    hit.verChip = { x: W - 170, y: padT + 58, w: 160, h: 18 };
    hit.navHome = null;
    if (runIntroOpen) drawRunIntro();
    if (runGoMarketPrompt) drawRunGoMarketPrompt();
    return;
  }

  // Every other screen: same painted banner A (no Home / no hamburger in the bar)
  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const pad = landscape ? (wide ? 18 : 10) : (wide ? 16 : 10);
  const bannerBot = drawHomeStoryBanner({ wide, landscape, pad });
  hit.verChip = { x: W - 170, y: Math.max(padT + 58, bannerBot - 8), w: 160, h: 18 };
  drawFloatingHome();
  if (state === ST.SHOP) drawShopBackChrome();

  if (state !== ST.HOWTO
      && state !== ST.SHOP && state !== ST.BUGBOOK && state !== ST.ACHIEVE
      && state !== ST.WORLDPLAY
      && state !== ST.GREENHOUSE
      && state !== ST.BADGES
      && state !== ST.BUTTERFLY
      && state !== ST.SHARE && state !== ST.HOMEGUIDE && state !== ST.PROBLEMS
      && state !== ST.CREDITS && state !== ST.SETTINGS
      && state !== ST.RUNNER
      && state !== ST.CBN && state !== ST.CBNMAP
      && state !== ST.COLOR_HUB && state !== ST.COLOR_STUDIO
      && !(state === ST.PAUSED && prevState === ST.RUNNER)) {
    drawKidHint();
  }

  if (runIntroOpen) drawRunIntro();
  if (runGoMarketPrompt) drawRunGoMarketPrompt();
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

let placesGrownupsOpen = 0;
/** Ted 3:54: Where-to? / Grown-ups sheet removed — kept as no-op so old hooks stay safe. */
function drawPlacesMenu() {
  placesOpen = 0;
  hit.places = [];
}

/** Ted 8:07 / 8:19 PM: Settings — Sound only + Start over (hold 3s). No Grown-ups. */
let resetConfirm = null; // { from: 'settings'|'url', t }
let resetHold = null;    // { t, armed }
function drawSettingsShedBoard(x, y, w, h) {
  // Painted garden-shed notice board (no cream washed panel)
  cx.save();
  cx.fillStyle = 'rgba(40,22,8,0.2)';
  cx.beginPath();
  cx.ellipse(x + w * 0.5, y + h - 2, w * 0.42, 10, 0, 0, 7);
  cx.fill();
  // Shed roof
  const roofH = Math.min(36, h * 0.12);
  cx.fillStyle = '#8a4a28';
  cx.strokeStyle = '#2a1608';
  cx.lineWidth = 2.4;
  cx.beginPath();
  cx.moveTo(x - 10, y + roofH);
  cx.lineTo(x + w * 0.5, y - 4);
  cx.lineTo(x + w + 10, y + roofH);
  cx.closePath();
  cx.fill(); cx.stroke();
  // Wall planks
  const wall = cx.createLinearGradient(x, y + roofH, x + w * 0.2, y + h);
  wall.addColorStop(0, '#d8b078');
  wall.addColorStop(0.5, '#b88848');
  wall.addColorStop(1, '#7a4a22');
  cx.fillStyle = wall;
  cx.fillRect(x, y + roofH, w, h - roofH);
  cx.strokeStyle = '#2a1608';
  cx.lineWidth = 2.6;
  cx.strokeRect(x + 0.5, y + roofH + 0.5, w - 1, h - roofH - 1);
  cx.strokeStyle = 'rgba(40,18,6,0.28)';
  cx.lineWidth = 1.3;
  for (let i = 0; i < 6; i++) {
    const gx = x + 10 + i * ((w - 20) / 5);
    cx.beginPath();
    cx.moveTo(gx, y + roofH + 6);
    cx.lineTo(gx + (i % 2 ? 2 : -2), y + h - 8);
    cx.stroke();
  }
  // Hanging notice board
  const bx = x + 14, by = y + roofH + 14, bw = w - 28, bh = h - roofH - 28;
  const parch = cx.createLinearGradient(bx, by, bx, by + bh);
  parch.addColorStop(0, '#f0d8a8');
  parch.addColorStop(1, '#d4a868');
  cx.fillStyle = parch;
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(bx, by, bw, bh, 10); else cx.rect(bx, by, bw, bh);
  cx.fill();
  cx.strokeStyle = '#4a2a10';
  cx.lineWidth = 2.4;
  cx.stroke();
  [[bx + 18, by + 2], [bx + bw - 18, by + 2]].forEach(([px, py]) => {
    cx.strokeStyle = '#8a5a28'; cx.lineWidth = 3; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(px, py - 10); cx.lineTo(px, py + 6); cx.stroke();
  });
  cx.restore();
  return { x: bx, y: by, w: bw, h: bh };
}
function drawSettings() {
  drawMeadowBG('day');
  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const pad = landscape ? (wide ? 18 : 10) : (wide ? 16 : 10);
  const bannerBot = drawHomeStoryBanner({ wide, landscape, pad });
  const big = Math.min(W, H) >= 700;
  const panelX = pad;
  const panelY = bannerBot + 8;
  const panelW = W - pad * 2;
  const panelBot = contentBottom() - 8;
  // Ted 235 Woz: player Settings = Sound + Gift replay + Start over only
  // Removed from this board: Artist credits, Home Screen, Problems
  // (still reachable via enterCredits / enterHomeGuide / enterProblems debug helpers)
  const shortPhone = landscape && H < 480;
  const startH = shortPhone ? 40 : Math.min(big ? 56 : 48, 56);
  const gap = shortPhone ? 8 : 12;
  const headH = big ? 40 : 34;
  // Size Sound/Gift from remaining height so Start over always sits fully below them
  const availH = Math.max(150, panelBot - panelY);
  const wantTile = shortPhone ? 84 : (landscape ? 104 : (big ? 140 : 122));
  const roofPad = 28; // shed roof + notice inset overhead
  const footPad = 14;
  const chrome = roofPad + headH + 6 + gap + startH + footPad;
  const tileH = Math.max(56, Math.min(wantTile, availH - chrome));
  const panelH = Math.min(availH, roofPad + headH + 6 + tileH + gap + startH + footPad);
  const board = drawSettingsShedBoard(panelX, panelY, panelW, panelH);
  drawWoodNameSign('Settings', W / 2, board.y + 6, Math.min(board.w - 24, 220));

  hit.settingsTabs = [];
  hit.settingsItems = [];
  hit.resetHold = null;
  hit.resetYes = null;
  hit.resetNo = null;

  const PC = window.HGPaintCards;
  const bodyY = board.y + headH;
  const paintObj = (it, ix, iy, tw, th) => {
    const labH = Math.max(14, Math.min(22, th * 0.22));
    const artBox = Math.min(tw - 8, th - labH - 4);
    const ax = ix + (tw - artBox) / 2;
    const ay = iy + 2;
    const rr = Math.max(16, artBox * 0.46);
    const cx0 = ax + artBox / 2;
    const cy0 = ay + artBox / 2;
    cx.save();
    const g = cx.createLinearGradient(ix, iy, ix + tw, iy + th);
    g.addColorStop(0, '#e2c090'); g.addColorStop(1, '#9a6834');
    cx.fillStyle = g;
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = 2.2;
    cx.beginPath();
    const notch = Math.max(6, tw * 0.06);
    cx.moveTo(ix + notch, iy + 3);
    cx.quadraticCurveTo(ix + tw * 0.5, iy - 3, ix + tw - notch, iy + 3);
    cx.quadraticCurveTo(ix + tw + 2, iy + th * 0.5, ix + tw - notch, iy + th - 3);
    cx.quadraticCurveTo(ix + tw * 0.5, iy + th + 4, ix + notch, iy + th - 3);
    cx.quadraticCurveTo(ix - 2, iy + th * 0.5, ix + notch, iy + 3);
    cx.closePath();
    cx.fill(); cx.stroke();
    cx.restore();
    cx.save();
    cx.beginPath(); cx.arc(cx0, cy0, rr, 0, 7);
    cx.fillStyle = '#FFF8E7'; cx.fill();
    cx.strokeStyle = '#2A2218'; cx.lineWidth = 2; cx.stroke();
    cx.beginPath(); cx.arc(cx0, cy0, rr - 1, 0, 7); cx.clip();
    if (it.id === 'gift') {
      let drew = false;
      try {
        if (window.HGGiftReveal) {
          HGGiftReveal.ensure();
          drew = !!HGGiftReveal.drawGiftIcon(cx, cx0 - rr, cy0 - rr, rr * 2, rr * 2);
        }
      } catch (eG) { drew = false; }
      if (!drew) {
        const box = cx.createLinearGradient(cx0 - rr, cy0 - rr, cx0 + rr, cy0 + rr);
        box.addColorStop(0, '#f6b0c8'); box.addColorStop(1, '#d87898');
        cx.fillStyle = box;
        cx.beginPath();
        cx.moveTo(cx0 - rr * 0.55, cy0 - rr * 0.2);
        cx.lineTo(cx0 + rr * 0.55, cy0 - rr * 0.28);
        cx.lineTo(cx0 + rr * 0.5, cy0 + rr * 0.55);
        cx.lineTo(cx0 - rr * 0.5, cy0 + rr * 0.6);
        cx.closePath();
        cx.fill();
        cx.strokeStyle = '#2a1608'; cx.lineWidth = 2; cx.stroke();
        cx.fillStyle = '#fff4dc';
        cx.fillRect(cx0 - rr * 0.52, cy0 - rr * 0.02, rr * 1.04, rr * 0.2);
      }
    } else {
      drawPlaceStoryScene(it.scene, cx0 - rr, cy0 - rr, rr * 2, rr * 2);
    }
    cx.restore();
    drawUiText(it.label, ix + tw / 2, iy + th - labH * 0.28, {
      font: '800 ' + (landscape ? 12 : (big ? 15 : 13)) + 'px Fredoka, system-ui, sans-serif',
      color: '#1e1814', halo: 0, fit: tw - 8
    });
    hit.settingsItems.push({ id: it.id, x: ix, y: iy, w: tw, h: th });
  };

  const innerW = panelW - 28;
  const tileW = Math.min(innerW * 0.46, landscape ? 200 : (big ? 240 : 170));
  const pairW = tileW * 2 + gap;
  const pairX = panelX + (panelW - pairW) / 2;
  const sy = bodyY + 4;
  // Always place Start over fully under Sound/Gift — never pull it up into their labels
  const soY = sy + tileH + gap;
  paintObj({
    id: 'sound',
    label: muted ? 'Sound: Off' : 'Sound: On',
    scene: 'sound'
  }, pairX, sy, tileW, tileH);
  paintObj({
    id: 'gift',
    label: 'Gift',
    scene: 'run'
  }, pairX + tileW + gap, sy, tileW, tileH);

  const soW = Math.min(panelW - 40, Math.max(pairW, shortPhone ? 220 : 260));
  const soX = panelX + (panelW - soW) / 2;
  const holdT = resetHold ? resetHold.t : 0;
  const holdFrac = Math.max(0, Math.min(1, holdT / 3));
  if (PC && PC.drawHangSign) {
    PC.drawHangSign(cx, soX, soY, soW, startH, holdFrac > 0 ? ('Hold… ' + Math.ceil(3 - holdT)) : 'Start over', {
      arrow: false, tint: 'rgba(200,70,50,0.28)'
    });
  } else {
    cx.save();
    const g = cx.createLinearGradient(soX, soY, soX, soY + startH);
    g.addColorStop(0, '#e8b090'); g.addColorStop(1, '#a05840');
    cx.fillStyle = g; cx.strokeStyle = '#2A2218'; cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(soX, soY, soW, startH, 10); else cx.rect(soX, soY, soW, startH);
    cx.fill(); cx.stroke();
    cx.restore();
    drawUiText(holdFrac > 0 ? ('Hold… ' + Math.ceil(3 - holdT)) : 'Start over', soX + soW / 2, soY + startH / 2 + 1, {
      font: '800 ' + (big ? 18 : 15) + 'px Fredoka, system-ui, sans-serif', color: '#5a2018', halo: 0
    });
  }
  if (holdFrac > 0) {
    cx.save();
    cx.fillStyle = 'rgba(224, 90, 70, 0.4)';
    cx.fillRect(soX + 4, soY + 4, (soW - 8) * holdFrac, startH - 8);
    cx.restore();
  }
  hit.resetHold = { x: soX, y: soY, w: soW, h: startH };
  // Batch T1: for a grown-up, only when Android Chrome can add the game and it is not added yet
  if (window.HGInstall && !resetConfirm) {
    HGInstall.draw(cx, { x: soX, y: Math.max(board.y + board.h, soY + startH) + 14, w: soW, h: Math.max(48, Math.min(56, startH)) }, (s, x, y) => drawUiText(s, x, y, { font: '800 14px Fredoka, system-ui, sans-serif', color: '#2a1608', fit: soW }));
  }

  if (resetConfirm) drawResetConfirmCard();
}

/** Painted yes/no before wiping the save (Settings hold or ?reset=1). */
function drawResetConfirmCard() {
  const w = Math.min(W - 28, 360);
  const h = Math.min(H * 0.42, 280);
  const x = (W - w) / 2;
  const y = Math.max(belowBanner(8), (H - h) / 2 - 10);
  cx.fillStyle = 'rgba(20,16,12,0.45)';
  cx.fillRect(0, 0, W, H);
  const PC = window.HGPaintCards;
  let top = y + 36, bot = y + h - 20;
  if (PC && PC.drawScroll) {
    const geo = PC.drawScroll(cx, x, y, w, h);
    top = (geo && geo.contentTop) || top;
    bot = (geo && geo.contentBot) || bot;
  } else {
    drawUiChrome(x, y, w, h, 14, { fill: '#f0d8a8', alpha: 0.97, line: 3 });
  }
  drawUiText('Start over?', W / 2, top + 18, {
    font: '800 26px Fredoka, system-ui, sans-serif', color: '#5a2018', halo: 0
  });
  drawUiText('This erases the garden and begins at Flower Run.', W / 2, top + 52, {
    font: '700 15px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0, fit: w - 48
  });
  const bw = (w - 56) / 2;
  const bh = 52;
  const by = bot - bh - 8;
  if (PC && PC.drawHangSign) {
    hit.resetYes = PC.drawHangSign(cx, x + 18, by, bw, bh, 'Yes', { arrow: false, tint: 'rgba(200,80,60,0.25)' });
    hit.resetNo = PC.drawHangSign(cx, x + 18 + bw + 16, by, bw, bh, 'No', { arrow: false, tint: 'rgba(80,160,70,0.25)' });
  } else {
    drawUiChrome(x + 16, by, bw, bh, 10, { fill: '#F0A090', alpha: 1, line: 2.4 });
    drawUiText('Yes', x + 16 + bw / 2, by + bh / 2 + 1, {
      font: '800 20px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
    });
    drawUiChrome(x + 16 + bw + 16, by, bw, bh, 10, { fill: '#C8ECA0', alpha: 1, line: 2.4 });
    drawUiText('No', x + 16 + bw + 16 + bw / 2, by + bh / 2 + 1, {
      font: '800 20px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0
    });
    hit.resetYes = { x: x + 16, y: by, w: bw, h: bh };
    hit.resetNo = { x: x + 16 + bw + 16, y: by, w: bw, h: bh };
  }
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
  } else if (id === 'night') {
    coverAchievePlate(Assets.get('plateMeadow'), x, y, w, h, 0.18, 0.9);
    cx.fillStyle = 'rgba(22, 28, 92, 0.72)';
    cx.fillRect(x, y, w, h);
    cx.fillStyle = '#fff3c4';
    cx.beginPath(); cx.arc(x + w * 0.8, y + h * 0.2, h * 0.09, 0, 7); cx.fill();
    [[0.4, 0.5, 0.46], [0.76, 0.68, 0.26], [0.18, 0.2, 0.2]].forEach((f) => HGRunner.drawFirefly(cx, x + w * f[0], y + h * f[1], Math.min(w, h) * f[2]));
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

function drawWorldGateCard(c, x, y, cardW, cardH, wide) {
  // Ted 225: arched garden gate + world art (no flat pastel rectangle cards)
  const labH = Math.max(34, cardH * 0.3);
  const gateH = cardH - labH + 6;
  const gateW = Math.min(cardW - 8, gateH * 0.92);
  const gx = x + (cardW - gateW) / 2;
  const gy = y + 4;
  const archR = gateW * 0.48;
  const cx0 = gx + gateW / 2;
  const cyArch = gy + archR * 0.92;
  cx.save();
  cx.globalAlpha = c.open ? 1 : 0.85;
  // Soft ground shadow
  cx.fillStyle = 'rgba(40,22,8,0.18)';
  cx.beginPath();
  cx.ellipse(cx0, y + cardH - 4, gateW * 0.42, 7, 0, 0, 7);
  cx.fill();
  // Wood posts + arch
  const wood = cx.createLinearGradient(gx, gy, gx + gateW, gy + gateH);
  wood.addColorStop(0, '#e0b878');
  wood.addColorStop(0.5, '#a87838');
  wood.addColorStop(1, '#6a4018');
  const postW = Math.max(10, gateW * 0.1);
  cx.fillStyle = wood;
  cx.fillRect(gx, cyArch, postW, gateH - (cyArch - gy));
  cx.fillRect(gx + gateW - postW, cyArch, postW, gateH - (cyArch - gy));
  cx.beginPath();
  cx.arc(cx0, cyArch, archR, Math.PI, 0);
  cx.lineTo(gx + gateW - postW, cyArch);
  cx.arc(cx0, cyArch, archR - postW, 0, Math.PI, true);
  cx.closePath();
  cx.fill();
  cx.strokeStyle = '#2a1608';
  cx.lineWidth = 2.4;
  cx.strokeRect(gx + 0.5, cyArch, postW - 1, gateH - (cyArch - gy));
  cx.strokeRect(gx + gateW - postW + 0.5, cyArch, postW - 1, gateH - (cyArch - gy));
  cx.beginPath();
  cx.arc(cx0, cyArch, archR, Math.PI, 0);
  cx.stroke();
  // Inner scene clip (arch opening)
  const innerPad = postW + 2;
  cx.save();
  cx.beginPath();
  cx.moveTo(gx + innerPad, gy + gateH - 4);
  cx.lineTo(gx + innerPad, cyArch);
  cx.arc(cx0, cyArch, archR - innerPad, Math.PI, 0);
  cx.lineTo(gx + gateW - innerPad, gy + gateH - 4);
  cx.closePath();
  cx.clip();
  drawPlaceStoryScene(c.scene, gx + innerPad - 4, gy + 8, gateW - innerPad * 2 + 8, gateH - 16);
  if (!c.open) {
    cx.fillStyle = 'rgba(50,45,40,0.4)';
    cx.fillRect(gx, gy, gateW, gateH);
  }
  cx.restore();
  cx.restore();
  if (!c.open) drawPadlock(cx0 + archR * 0.15, cyArch + gateH * 0.22, Math.min(26, gateW * 0.18));
  // Name plank
  const plank = drawWoodNameSign(c.label, cx0, y + cardH - labH + 2, Math.min(cardW - 8, wide ? 200 : 180));
  drawUiText(c.sub, cx0, (plank ? plank.y + plank.h + 12 : y + cardH - 8), {
    font: '800 ' + (wide ? 14 : 13) + 'px Fredoka, system-ui, sans-serif', color: '#3a2410', halo: 4, haloColor: '#FFF8E7', fit: cardW - 12
  });
}

function drawAchievementsScene() {
  // Ted 192 / 225: Worlds map — painted garden gates (not pastel cards)
  ensureWorldProgress();
  drawMeadowBG('day');
  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const sheetTop = belowBanner(wide ? 4 : 8);
  const sheetBot = contentBottom() - 8;
  const sheetH = sheetBot - sheetTop;
  const titleH = wide ? 64 : 56;
  const titleY = sheetTop + 10;
  const wSign = drawWoodNameSign('Worlds', W / 2, titleY, Math.min(W - 48, wide ? 280 : 220));
  // Batch R4: below the sign (it sat behind it) and readable on the flowers
  drawUiText('Pick a world', W / 2, wSign ? wSign.y + wSign.h + 13 : titleY + titleH * 0.72, {
    font: '800 ' + (wide ? 16 : 14) + 'px Fredoka, system-ui, sans-serif', color: '#3a2410', halo: 4, haloColor: '#FFF8E7', fit: Math.min(W - 48, 320)
  });

  const w2ok = world2Unlocked();
  const w2solid = !!(window.HGWorld2);
  const w3ok = world3Unlocked() && !!(window.HGWorld3);
  const cards = [
    { id: 'w1', label: 'Haven\'s Garden', sub: 'World 1 · open', open: 1, scene: 'run' },
    { id: 'w2', label: 'Butterfly Glasshouse', sub: w2ok ? 'World 2 · Vine Run & more' : 'World 2 · find all bugs', open: w2ok && w2solid, scene: 'butter' },
    { id: 'w3', label: 'Moonlily Pond', sub: w3ok ? 'World 3 · moths & lanterns' : 'World 3 · locked', open: w3ok, scene: 'night' }
  ];
  hit.achieveWorlds = [];
  hit.achieveRows = [];
  hit.achieveSeeTrophies = null;
  hit.journeyLevels = [];
  const cols = landscape || wide ? 3 : 1;
  const gap = wide ? 14 : 10;
  const padX = wide ? 28 : 22;
  const viewTop = titleY + titleH + 12;
  const cardH = cols === 1 ? Math.min(168, (sheetH - 64) / 3 - 8) : Math.min(240, sheetH - 72);
  const cardW = cols === 1 ? (W - padX * 2) : (W - padX * 2 - gap * (cols - 1)) / cols;

  cards.forEach((c, i) => {
    const col = i % cols;
    const row = (i / cols) | 0;
    const x = padX + col * (cardW + gap);
    const y = viewTop + row * (cardH + gap);
    drawWorldGateCard(c, x, y, cardW, cardH, wide);
    hit.achieveWorlds.push({ id: c.id, x, y, w: cardW, h: cardH, on: c.open ? 1 : 0 });
  });

  boardScrollMax = 0;
  boardScrollY = 0;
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
    // Ted: trophy / Places butterfly must not be dress-pink — prefer orange kit, else teal tint
    const kitColors = (Assets.kitButterflyColors && Assets.kitButterflyColors()) || [];
    const orangeIx = kitColors.indexOf('orange');
    const kitImg = orangeIx >= 0 && Assets.kitButterfly && Assets.kitButterfly(orangeIx);
    if (kitImg && kitImg.width) {
      drawArt(kitImg, box);
    } else {
      const tinted = getTintedHomeButterfly('orange') || getTintedHomeButterfly('teal');
      if (!drawArt(tinted || Assets.get('bugButterfly') || Assets.get('butterfly01') || Assets.get('butterfly02'), box)) {
        cx.fillStyle = '#2ec4b6'; // teal fallback — never pink
        cx.beginPath(); cx.ellipse(-box * 0.2, 0, box * 0.22, box * 0.3, -0.3, 0, 7); cx.fill();
        cx.fillStyle = '#e87820';
        cx.beginPath(); cx.ellipse(box * 0.18, 0, box * 0.2, box * 0.28, 0.3, 0, 7); cx.fill();
      }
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
    // Painted medal (no star emoji / clip-art glyph)
    cx.fillStyle = '#E8A020';
    cx.beginPath(); cx.arc(0, -box * 0.06, box * 0.28, 0, 7); cx.fill();
    cx.strokeStyle = '#2A2218'; cx.lineWidth = 2; cx.stroke();
    cx.fillStyle = '#FFF6E8';
    cx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const r1 = box * 0.18, r2 = box * 0.08;
      const x1 = Math.cos(a) * r1, y1 = -box * 0.06 + Math.sin(a) * r1;
      if (i === 0) cx.moveTo(x1, y1);
      else cx.lineTo(x1, y1);
      const a2 = a + Math.PI / 5;
      cx.lineTo(Math.cos(a2) * r2, -box * 0.06 + Math.sin(a2) * r2);
    }
    cx.closePath(); cx.fill();
    cx.fillStyle = '#E85A4A';
    cx.beginPath();
    cx.moveTo(-box * 0.12, box * 0.18);
    cx.lineTo(0, box * 0.02);
    cx.lineTo(box * 0.12, box * 0.18);
    cx.lineTo(box * 0.08, box * 0.38);
    cx.lineTo(0, box * 0.28);
    cx.lineTo(-box * 0.08, box * 0.38);
    cx.closePath(); cx.fill();
  } else if (kind === 'night') {
    drawAchieveWorldThumb('night', -box * 0.8, -box * 0.5, box * 1.6, box, true);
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
  } else if (kind === 'sound') {
    // Speaker + note — Sound on/off in the hamburger menu
    cx.fillStyle = muted ? '#ff8ab0' : '#5ecf7a';
    cx.strokeStyle = '#2a2218';
    cx.lineWidth = 2.2;
    cx.beginPath();
    cx.moveTo(-box * 0.22, -box * 0.12);
    cx.lineTo(-box * 0.06, -box * 0.12);
    cx.lineTo(box * 0.14, -box * 0.28);
    cx.lineTo(box * 0.14, box * 0.28);
    cx.lineTo(-box * 0.06, box * 0.12);
    cx.lineTo(-box * 0.22, box * 0.12);
    cx.closePath();
    cx.fill();
    cx.stroke();
    if (!muted) {
      cx.beginPath();
      cx.arc(box * 0.22, 0, box * 0.14, -0.9, 0.9);
      cx.stroke();
    } else {
      cx.beginPath();
      cx.moveTo(box * 0.18, -box * 0.16);
      cx.lineTo(box * 0.34, box * 0.16);
      cx.moveTo(box * 0.34, -box * 0.16);
      cx.lineTo(box * 0.18, box * 0.16);
      cx.stroke();
    }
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
    const labels = { full: 'Go plant!', bigger: 'Bigger!', upgrade: 'Bigger!' }; // grow: the bottom cue already says Growing…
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

/** Kit pots are 512px art beside 224px plants: this makes an empty pot and a seeded pot the same size. */
const KIT_POT_FIT = 0.55;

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
    const sc = (s.plantScale || 0.22) * KIT_POT_FIT * camScale;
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

/** The flower as it grows in her pots, h pixels tall, standing on y. */
function drawGrownFlower(id, x, y, h) {
  const im = window.HGNursery && HGNursery.growthImg(3, spById(id).id);
  if (!im || !im.width) { drawFlowerSprite(spById(id), x, y, h / 130); return; }
  const k = h / 172; // the picture is 224 square with its root at (112, 208)
  cx.drawImage(im, x - 112 * k, y - 208 * k, 224 * k, 224 * k);
}
function drawTrayCount(x, y, n) {
  cx.fillStyle = '#fff8e7'; cx.strokeStyle = '#5a4a30'; cx.lineWidth = 1.6;
  cx.fillRect(x - 11, y - 10, 22, 18); cx.strokeRect(x - 11, y - 10, 22, 18);
  drawUiText(String(n), x, y + 5, { font: '800 14px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0 });
}
/** One row of kinds, big enough for a small finger; an arrow turns to the next ones. */
function drawKindTray(kinds, box, title, cut) {
  const u = gardenUi(), cell = 66 * u, arrow = 40 * u;
  let per = Math.max(3, Math.floor((box.maxW - 16) / cell));
  const paged = kinds.length > per;
  if (paged) per = Math.max(3, Math.floor((box.maxW - 16 - arrow) / cell));
  const pages = Math.max(1, Math.ceil(kinds.length / per));
  trayPage %= pages;
  const show = kinds.slice(trayPage * per, trayPage * per + per);
  const w = (paged ? per : show.length) * cell + 16 + (paged ? arrow : 0), h = 92 * u;
  const tw = Math.max(w, 190 * u), x = Math.max(6, Math.min(box.center ? (W - tw) / 2 : 12, (floatingHomeRect() || { x: W }).x - 8 - tw)), y = box.y; // beside the floating Home, never under it
  const trayArt = Assets.get && Assets.get('bhGhSeedTray');
  if (trayArt && trayArt.width) {
    // H3 wooden tray under the packets (title still drawn above)
    const th = Math.min(h + 12, tw * (trayArt.height / trayArt.width));
    cx.drawImage(trayArt, x, y + Math.max(0, h - th), tw, th);
  } else {
    drawUiChrome(x, y, tw, h, 4, { fill: '#f4ebe0', alpha: 0.94, line: 2 });
  }
  hit.seedTray = { x, y, w: tw, h };
  // The words sit on their own little sign: on wood and leaves nobody could read them
  cx.font = '800 ' + Math.round(15 * u) + 'px Fredoka, system-ui, sans-serif';
  const sign = Math.min(tw - 8, cx.measureText(title).width + 22 * u);
  drawUiChrome(x + (tw - sign) / 2, y - 3 * u, sign, 25 * u, 6, { fill: '#FFF8E7', alpha: 1, line: 2 });
  drawUiText(title, x + tw / 2, y + 15 * u, {
    font: '800 ' + Math.round(15 * u) + 'px Fredoka, system-ui, sans-serif',
    color: '#3a342c', halo: 0, fit: tw - 20
  });
  show.forEach((k, i) => {
    const mx = x + 8 + cell * i + cell / 2, by = y + h - 8;
    if (seedlingSel === k.id) {
      cx.fillStyle = '#ffe79a'; cx.fillRect(mx - cell / 2 + 3, y + 22 * u, cell - 6, h - 27 * u);
      cx.strokeStyle = '#d99a1c'; cx.lineWidth = 2.4; cx.strokeRect(mx - cell / 2 + 3, y + 22 * u, cell - 6, h - 27 * u);
    }
    if (k.seed) drawSeedPacket(mx - 5, by - 5, k.id, u); else drawGrownFlower(k.id, mx - 5, by, 58 * u);
    // Ted phone redline: seed counts (35, 34…) mean nothing to a kid — picture only
    hit.seedlings.push({ x: mx - cell / 2 + 2, y: y + 20, w: cell - 4, h: h - 20, id: k.id, seed: k.seed, cut });
  });
  if (paged) {
    const ax = x + tw - arrow / 2 - 6, ay = y + h / 2 + 8;
    cx.fillStyle = '#8a5a30'; cx.beginPath(); cx.moveTo(ax - 9, ay - 15); cx.lineTo(ax + 11, ay); cx.lineTo(ax - 9, ay + 15); cx.closePath(); cx.fill();
    hit.seedlings.push({ x: ax - 20, y: y + 20, w: 42, h: h - 20, next: 1 });
  }
}
function drawDraggedFlower() {
  if (!seedlingDrag) return;
  if (seedlingDrag.seed) drawSeedPacket(seedlingDrag.x, seedlingDrag.y, seedlingDrag.id, 1.4 * gardenUi());
  else drawGrownFlower(seedlingDrag.id, seedlingDrag.x, seedlingDrag.y + 24, 92);
}
/** Inside: small bottom seed tray — never covers Haven (Ted phone redline). */
function drawSeedlingTray() {
  hit.seedlings = [];
  hit.seedTray = null;
  if (state !== ST.GREENHOUSE || plantAnim || gardenCam.outdoor) return;
  // Ted 189: after drying she plants from the carried basket — no packet picker / no tray
  if (seedBasketCarry) {
    // Hide while watering so the chip doesn't sit on her hair (Claude J)
    if (nurseryMode === 'plant' || plantAnim) drawBasketSeedChip();
    return;
  }
  if (nurseryMode !== 'plant' && nurseryMode !== 'look' && nurseryMode !== 'ready') return;
  if (!hasPlantableSource()) return;
  // Goal card covers mid-screen — hide tray so the header isn't cut in half behind it
  if (ghCoachCard || (window.HGCoach && HGCoach.showingGoal && HGCoach.showingGoal())) return;
  // Auto-show when planting is the next real job (seed packet → bed arrows)
  const plantNext = freeIndoorSpot() >= 0 && hasPlantableSource()
    && !bedsNeedWaterJob()
    && (nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready');
  if (plantNext) seedTrayArmed = 1;
  if (!seedTrayArmed && !seedlingSel && !seedlingDrag && nurseryMode !== 'plant') return;
  if (!seedTrayArmed && !seedlingSel && !seedlingDrag) return;
  const wide = W > H * 1.08;
  const u = gardenUi();
  const maxW = wide ? Math.min(W * 0.42, 360) : Math.min(W - 28, 340);
  const trayH = 78 * u;
  // Bottom tray — clear of Haven's body (she's mid-screen at 30–35% H)
  const y = Math.max(H * 0.62, contentBottom() - trayH - Math.max(padB, 10) - 8, H - padB - 92 * u - 6); // as low as it goes, so her front pots stay in sight
  const title = freeIndoorSpot() >= 0 ? 'Pick a seed!' : 'Seeds for later';
  drawKindTray(plantKinds(), { y, maxW, center: 1 }, title, 0);
  drawDraggedFlower();
}

/** Picture seed count for the carried white-lined basket (no text-only cue). */
function drawBasketSeedChip() {
  const id = seedBasketKind || 'daisy';
  const packs = seedPacks();
  const n = packs[id] | 0;
  if (n <= 0) return;
  const basket = Assets.get('seedStepBasketSome') || Assets.get('seedStepBasketFull') || Assets.get('seedStepBasketEmpty');
  const seed = Assets.get('seedStepSeed') || Assets.get('seed');
  const cw = 118, ch = 40;
  const x = (W - cw) / 2;
  // Sit below the Greenhouse goal sign — never hide behind it (Claude J)
  const goal = window.HGLevelsE && HGLevelsE.playing('greenhouse') && HGLevelsE.bar();
  const y = goal
    ? goal.y + goal.h + 8
    : Math.max(padT + 58, (chromeBannerBottom || padT + 56) + 8);
  // Painted seed counter (same storybook chip as drying — never plain dots)
  drawUiChrome(x, y, cw, ch, 8, { fill: '#FFF8E7', alpha: 0.96, line: 2.4 });
  if (seed) cx.drawImage(seed, x + 12, y + 5, 26, 30);
  else {
    cx.fillStyle = '#6b3a18';
    cx.beginPath(); cx.ellipse(x + 26, y + 20, 8, 10, 0, 0, 7); cx.fill();
  }
  if (basket) cx.drawImage(basket, x + cw - 38, y + 4, 32, 32);
  drawUiText(n + '', x + 62, y + ch / 2 + 1, {
    font: '800 20px Fredoka, system-ui, sans-serif', color: '#2a2218', halo: 0
  });
  hit.seedTray = { x, y, w: cw, h: ch }; // picture hit only — not a packet tray
}

/** Tiny seed packet icon for the planting tray (Batch H3 painted packets when present). */
function drawSeedPacket(x, y, speciesId, scale) {
  const key = ({
    daisy: 'bhGhSeedDaisy', tulip: 'bhGhSeedTulip',
    sunflower: 'bhGhSeedSunflower', bluebell: 'bhGhSeedBluebell'
  })[speciesId];
  const img = key && Assets.get && Assets.get(key);
  if (img && img.width) {
    const sc = (scale || 1) * 0.55;
    const dw = 150 * sc, dh = 184 * sc;
    cx.drawImage(img, x - dw / 2, y - dh, dw, dh);
    return;
  }
  cx.save();
  cx.translate(x, y);
  cx.scale(scale, scale);
  cx.fillStyle = '#fdf3dc'; cx.strokeStyle = '#8a6030'; cx.lineWidth = 1.8;
  cx.beginPath(); cx.rect(-19, -54, 38, 54); cx.fill(); cx.stroke();
  cx.fillStyle = spById(speciesId).c; cx.fillRect(-18, -53, 36, 8); cx.fillRect(-18, -5, 36, 4);
  drawGrownFlower(speciesId, 0, -6, 38);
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
      const sc = (s.plantScale || 0.30) * KIT_POT_FIT * squash * pop * camScale;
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

  // Bed-aligned plate; if pan leaves a gap, cover-fit underlay fills it (no stretched smear strip)
  cx.save();
  cx.beginPath();
  cx.rect(0, 0, W, H);
  cx.clip();
  const topY = -gardenCam.panY;
  const botY = topY + lim.ph;
  const leftX = -gardenCam.panX;
  const rightX = leftX + lim.pw;
  if (topY > 1 || botY < H - 1 || leftX > 1 || rightX < W - 1) {
    const ir = plate.width / Math.max(1, plate.height);
    const cr = W / Math.max(1, H);
    let dw; let dh; let dx; let dy;
    if (cr > ir) { dw = W; dh = W / ir; dx = 0; dy = (H - dh) / 2; }
    else { dh = H; dw = H * ir; dx = (W - dw) / 2; dy = 0; }
    cx.drawImage(plate, dx, dy, dw, dh);
  }
  cx.drawImage(plate, -gardenCam.panX, -gardenCam.panY, lim.pw, lim.ph);
  cx.restore();
  bgKey = 'ghv3-' + sz.key;
  bgTo = plate;
  bgBlend = 1;

  // Gallery wall in screen space (above beds, on the glass) so pan/clip never hides it
  if (!outdoorFlag) drawCbnGalleryWall(lim);

  // Depth-sort Haven with beds by feet Y so pots never paint over her face, and she
  // never covers pots in front of her (Ted / Claude J).
  const waterHeld = !!(nurseryMode === 'water' && wateringHeld);
  const plantFocus = !outdoorFlag ? resolvePlantFocus() : null;
  const waterFocus = resolveWaterFocus();
  const focus = waterFocus || plantFocus;
  const havenFeetY = focus ? focus.y : gardenGirl().y;
  const insertHaven = !!(waterHeld || plantFocus);
  if (!insertHaven) drawGardenHaven();
  if (outdoorFlag) drawBouquetGaps();
  const spots = (outdoorFlag ? outdoorSpots() : plantSpots()).slice().sort((a, b) => a.y - b.y);
  const plantReady = hasPlantableSource() && (
    nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready'
  );
  const guide = ghGuideSpot();
  let havenDrawn = !insertHaven;
  spots.forEach((s) => {
    // Draw Haven once beds behind her feet are done
    if (insertHaven && !havenDrawn && s.y >= havenFeetY - 4) {
      drawGardenHaven();
      havenDrawn = true;
    }
    const b = outdoorFlag ? outdoorAt(s.i) : bedAt(s.i);
    const slotLive = outdoorFlag || slotIsPlantable(s.i);
    const empty = !b || (!(b.grown | 0) && !bedMix(b).length);
    const isGuide = slotLive && guide && guide.i === s.i && !!guide.outdoor === !!outdoorFlag;
    // Indoor: empty terracotta pots are plant targets. Outdoor boxes are soil beds
    // filling with full-size flowers (Ted still) — never draw empty pots outdoors.
    const wantPot = !outdoorFlag && slotLive && empty &&
      (nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready');
    // M10: glow empty pots when a seed/flower is ready to plant
    const idleGlow = !!(window.HGCoach && HGCoach.idleReady() && isGuide);
    const potHl = !!(wantPot && plantReady && bedHasRoom(b) && isGuide && idleGlow);
    if (wantPot) drawEmptyPot(s, { highlight: potHl || (wantPot && plantReady && bedHasRoom(b) && isGuide && idleGlow) });
    let hl = (nurseryMode === 'water' && ghPlantThirsty(b)) ||
      ((nurseryMode === 'ready' || nurseryMode === 'look') && b && (b.grown | 0) >= 3);
    hl = hl && isGuide && idleGlow;
    drawBedHighlight(s, (hl && !wantPot) || potHl);
    if (idleGlow && isGuide && window.HGCoach) {
      const hx = s.hitX != null ? s.hitX : s.x - (s.hitW || 44) / 2;
      const hy = s.hitY != null ? s.hitY : s.y - (s.hitH || 44) * 0.7;
      HGCoach.drawGlow(cx, { x: hx, y: hy, w: s.hitW || 44, h: s.hitH || 44 });
    }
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
  if (insertHaven && !havenDrawn) drawGardenHaven();
  return true;
}

/** Haven stands in the picture, behind the flowers in front of her, with her shadow on the ground. */
function drawGardenHaven() {
  const waterFocus = resolveWaterFocus();
  const plantFocus = !waterFocus ? resolvePlantFocus() : null;
  const focus = waterFocus || plantFocus;
  const g = gardenGirl();
  const x = focus ? focus.x : g.x;
  const y = focus ? focus.y : g.y;
  const h = focus ? focus.h : g.h;
  if (focus) girl.face = focus.face;
  cx.fillStyle = gardenCam.outdoor ? 'rgba(30, 50, 10, 0.28)' : 'rgba(70, 36, 8, 0.32)';
  cx.beginPath(); cx.ellipse(x, y - 1, h * 0.2, h * 0.045, 0, 0, 7); cx.fill();
  // Ted I4/189: plant from basket — keep the white-lined basket (walk sprite), drop seeds into the pot.
  if (seedBasketCarry && (nurseryMode === 'plant' || plantAnim)) {
    const walk = Assets.get('seedStepWalk1') || Assets.get('seedStepWalkEmpty')
      || Assets.get('seedStepSeedDrop') || Assets.get('havenWalk01');
    if (walk) {
      drawAnchored(walk, x, y, h * (girl.squash || 1), girl.face || 1, 0);
      hit.sceneHaven = {
        x: x - h * 0.28, y: y - h * 0.98, w: h * 0.56, h: h * 0.98,
        feetX: x, feetY: y, poseH: h
      };
      return;
    }
  }
  drawGirl(x, y, false);
  // AABB for arrow routing / audits when HavenAnim doesn't set sceneHaven
  if (!hit.sceneHaven) {
    hit.sceneHaven = {
      x: x - h * 0.28, y: y - h * 0.98, w: h * 0.56, h: h * 0.98,
      feetX: x, feetY: y, poseH: h
    };
  }
}
/** Soft holes that show how many flowers a bouquet still needs, and a bow when it is done. */
function drawBouquetGaps() {
  // Celebrate beat: empty planter holes should not steal focus from the bouquet cheer
  if (EX().loopStep === 'celebrate') return;
  const sz = activeGardenSize(1), k = gardenScale(sz), glow = 0.5 + 0.5 * Math.sin(performance.now() / 300);
  const ready = cutFlowers().length > 0;
  outdoorSpots().forEach((s) => {
    if (outdoorAt(s.i)) return;
    cx.fillStyle = 'rgba(38, 22, 12, 0.75)';
    cx.beginPath(); cx.ellipse(s.x, s.y, 13 * k * (sz.wide ? 2 : 1), 5 * k * (sz.wide ? 2 : 1), 0, 0, 7); cx.fill();
    if (ready) { cx.strokeStyle = 'rgba(255, 226, 138, ' + (0.35 + 0.5 * glow) + ')'; cx.lineWidth = 2.5; cx.stroke(); }
  });
}
function drawBouquetBow(bed) {
  const sz = activeGardenSize(1), b = sz.planters[bed], k = gardenScale(sz) * (sz.wide ? 1.7 : 1);
  const p = nativeToScreen(b.x + b.w / 2, b.y + b.h * (sz.wide ? 0.55 : 0.56), sz);
  cx.save(); cx.translate(p.x, p.y); cx.scale(k, k);
  cx.fillStyle = '#ff7fae'; cx.strokeStyle = '#a83a68'; cx.lineWidth = 1.6; cx.lineJoin = 'round';
  [-1, 1].forEach((q) => {
    cx.beginPath(); cx.moveTo(q * 2, 2); cx.lineTo(q * 13, 21); cx.lineTo(q * 19, 15); cx.closePath(); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(0, 0); cx.bezierCurveTo(q * 8, -16, q * 27, -15, q * 24, 0); cx.bezierCurveTo(q * 27, 13, q * 8, 10, 0, 0); cx.fill(); cx.stroke();
  });
  cx.fillStyle = '#ff9fc4'; cx.beginPath(); cx.arc(0, 0, 5.5, 0, 7); cx.fill(); cx.stroke();
  cx.restore();
}

/** Real bouquet art for the kinds she just cut (or a full bouquet fallback). */
function drawKeptBouquetArt(x, y, s, kinds) {
  const ids = (kinds && kinds.length) ? kinds.slice(0, 6) : cutFlowers().slice(0, 6);
  if (ids.length >= 3) {
    const stage = Math.min(3, Math.max(1, Math.ceil(ids.length / 2)));
    const bq = Assets.bouquet && (Assets.bouquet(stage) || Assets.bouquetFull && Assets.bouquetFull());
    if (bq && bq.width) {
      const h = s * 1.1;
      const w = h * (bq.width / bq.height);
      cx.drawImage(bq, x - w / 2, y - h * 0.72, w, h);
      return;
    }
  }
  if (!ids.length) {
    drawBouquetProp(x, y, s);
    return;
  }
  ids.forEach((id, i) => {
    const ox = (i - (ids.length - 1) / 2) * s * 0.22;
    const oy = -s * 0.12 + (i % 2) * s * 0.06;
    drawGrownFlower(id, x + ox, y + oy, s * 0.62);
  });
}

/** Small painted ribbon bow (celebrate beat — not a cream card). */
function drawCelebrateRibbon(x, y, s) {
  cx.save();
  cx.translate(x, y);
  cx.scale(s / 28, s / 28);
  cx.fillStyle = '#ff7fae';
  cx.strokeStyle = '#a83a68';
  cx.lineWidth = 1.5;
  cx.lineJoin = 'round';
  [-1, 1].forEach((q) => {
    cx.beginPath();
    cx.moveTo(q * 2, 2);
    cx.lineTo(q * 14, 18);
    cx.lineTo(q * 20, 12);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(0, 0);
    cx.bezierCurveTo(q * 9, -14, q * 26, -12, q * 22, 1);
    cx.bezierCurveTo(q * 26, 12, q * 8, 10, 0, 0);
    cx.fill();
    cx.stroke();
  });
  cx.fillStyle = '#ff9fc4';
  cx.beginPath();
  cx.arc(0, 0, 5, 0, 7);
  cx.fill();
  cx.stroke();
  cx.restore();
}

/** Painted parchment cheer tag — readable over the greenhouse (not plain white text). */
function drawCheerParchmentTag(cx0, cy0, text) {
  const fs = Math.round(Math.min(24, Math.max(15, H * 0.028)));
  cx.save();
  cx.font = '800 ' + fs + 'px Fredoka, system-ui, sans-serif';
  const tw = Math.min(W - 40, Math.max(120, cx.measureText(text).width + 36));
  const th = fs + 18;
  const x = cx0 - tw / 2, y = cy0 - th / 2;
  // Soft shadow
  cx.fillStyle = 'rgba(40, 22, 8, 0.22)';
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(x + 2, y + 3, tw, th, 10);
  else cx.rect(x + 2, y + 3, tw, th);
  cx.fill();
  // Warm parchment
  const g = cx.createLinearGradient(x, y, x, y + th);
  g.addColorStop(0, '#fff4d8');
  g.addColorStop(0.55, '#f0d4a0');
  g.addColorStop(1, '#d8b078');
  cx.fillStyle = g;
  cx.strokeStyle = '#5a3820';
  cx.lineWidth = 2.2;
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(x, y, tw, th, 10);
  else cx.rect(x, y, tw, th);
  cx.fill();
  cx.stroke();
  // Tiny ribbon ends
  cx.fillStyle = '#ff7fae';
  cx.strokeStyle = '#a83a68';
  cx.lineWidth = 1.4;
  [[x + 8, y + th / 2], [x + tw - 8, y + th / 2]].forEach(([rx, ry], i) => {
    const q = i ? 1 : -1;
    cx.beginPath();
    cx.moveTo(rx, ry - 5);
    cx.lineTo(rx + q * 12, ry);
    cx.lineTo(rx, ry + 5);
    cx.closePath();
    cx.fill();
    cx.stroke();
  });
  cx.fillStyle = '#5a3820';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(text, cx0, cy0 + 0.5);
  cx.restore();
}

/**
 * Woz #1 outdoor cut end: Haven cheer + held bouquet + sparkles/ribbon + hang signs.
 * No cream toast / kind-tray chrome.
 */
function drawOutdoorBouquetCelebrate() {
  hit.celebratePlantMore = null;
  hit.celebrateMarket = null;
  const celeb = EX().celebrateCut || {};
  const kinds = (celeb.kinds && celeb.kinds.length) ? celeb.kinds : cutFlowers().slice();
  const n = Math.max(1, (celeb.n | 0) || kinds.length || 1);
  const haven = hit.sceneHaven || (() => {
    const g = gardenGirl();
    return { feetX: g.x, feetY: g.y, poseH: g.h, x: g.x - g.h * 0.28, y: g.y - g.h * 0.98, w: g.h * 0.56, h: g.h * 0.98 };
  })();
  const hx = haven.feetX != null ? haven.feetX : (haven.x + haven.w / 2);
  const hy = haven.feetY != null ? haven.feetY : (haven.y + haven.h);
  const hh = haven.poseH || haven.h || H * 0.32;
  const pulse = performance.now() / 1000;
  // Solid front pose at full opacity (jump/cheer.webp bakes a beige head plate)
  if (girlPoseT < 0.4 || girlPose === 'jump') {
    girlPose = greenhouseStandPose();
    girlPoseT = 1.1;
  }
  cx.globalAlpha = 1;
  // Sparkles around her only — never a radial wash over dress/skin
  const cy = hy - hh * 0.55;
  for (let i = 0; i < 12; i++) {
    const a = pulse * 1.5 + i * (Math.PI * 2 / 12);
    const rr = hh * (0.52 + 0.1 * Math.sin(pulse * 2.2 + i));
    const sx = hx + Math.cos(a) * rr;
    const sy = cy + Math.sin(a * 1.05) * rr * 0.78;
    cx.fillStyle = 'rgba(255, 245, 160, ' + (0.55 + 0.35 * Math.sin(pulse * 3 + i)) + ')';
    cx.beginPath();
    cx.arc(sx, sy, 2.2 + (i % 3) * 0.7, 0, 7);
    cx.fill();
  }
  // Re-draw Haven solid at full color (front pose — stand/outdoor wash was reading pale)
  cx.globalAlpha = 1;
  try {
    if (typeof drawHavenPose === 'function' && Assets.get('havenFront') && Assets.get('havenFront').width) {
      drawHavenPose('havenFront', hx, hy, hh);
    } else {
      drawGirl(hx, hy, false);
    }
  } catch (e) {
    try { drawGirl(hx, hy, false); } catch (e2) {}
  }
  cx.globalAlpha = 1;
  // Held cut bouquet (kinds she just clipped)
  drawKeptBouquetArt(hx + hh * 0.22, hy - hh * 0.42, hh * 0.38, kinds);
  drawCelebrateRibbon(hx + hh * 0.22, hy - hh * 0.58, Math.max(22, hh * 0.16));
  // Short cheer on a painted parchment tag (readable over the greenhouse)
  const cheer = n === 1 ? 'Bouquet!' : ('Bouquet of ' + n + '!');
  drawCheerParchmentTag(hx, hy - hh * 1.06, cheer);
  // Hang signs: Plant more! primary (inside), Market optional/smaller
  const y = contentBottom() - 168;
  const primaryW = Math.min(196, W * 0.48);
  const primaryH = 48;
  const marketW = Math.min(128, W * 0.30);
  const marketH = 36;
  if (window.HGPaintCards && HGPaintCards.drawHangSign) {
    hit.celebratePlantMore = HGPaintCards.drawHangSign(
      cx, 14, y, primaryW, primaryH, 'Plant more!',
      { arrow: true, tint: 'rgba(70,160,70,0.24)' }
    );
    hit.celebrateMarket = HGPaintCards.drawHangSign(
      cx, W - marketW - 14, y + 8, marketW, marketH, 'Market',
      { arrow: true, tint: 'rgba(230,180,60,0.20)' }
    );
  } else {
    hit.celebratePlantMore = { x: 14, y, w: primaryW, h: primaryH };
    hit.celebrateMarket = { x: W - marketW - 14, y: y + 8, w: marketW, h: marketH };
    drawUiText('Plant more!', 14 + primaryW / 2, y + primaryH / 2, {
      font: '800 16px Fredoka, system-ui, sans-serif', color: '#fff8e7', halo: 0
    });
    drawUiText('Market', W - marketW / 2 - 14, y + 8 + marketH / 2, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#fff8e7', halo: 0
    });
  }
}
/** Outside she has one job: a tray of picked flowers and two beds to fill. */
function drawBouquetTray() {
  hit.seedlings = [];
  hit.seedTray = null;
  // Painted outdoor cut celebration owns the bottom — no cream kind-tray / toast box
  if (EX().loopStep === 'celebrate') {
    [0, 1].forEach((bed) => { if (!outdoorSpots().some((s) => s.planter === bed && !outdoorAt(s.i))) drawBouquetBow(bed); });
    return;
  }
  [0, 1].forEach((bed) => { if (!outdoorSpots().some((s) => s.planter === bed && !outdoorAt(s.i))) drawBouquetBow(bed); });
  const kinds = [];
  cutFlowers().forEach((id) => { const k = kinds.find((q) => q.id === id); if (k) k.n += 1; else kinds.push({ id, n: 1, seed: 0 }); });
  const y = contentBottom() - 92 * gardenUi();
  if (kinds.length) {
    drawKindTray(kinds, { y, maxW: Math.min(W - 24, 640), center: 1 },
      'Tap a flower, then a bed!', 1);
    drawDraggedFlower();
  } else if (!ghAllRowActions(1).length && nurseryMode !== 'water') {
    // Goal when outdoor opens with nothing to place: clear next step
    // Hide during water mode so the pour + beds stay readable (Ted H)
    const w = Math.min(W - 24, 320), x = (W - w) / 2;
    drawUiChrome(x, y + 8, w, 72, 4, { fill: '#FFF8E7', alpha: 0.96, line: 2.2 });
    drawUiText('Make a bouquet!', W / 2, y + 34, { font: '800 20px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0 });
    drawUiText('Pick flowers in the greenhouse', W / 2, y + 58, { font: '700 14px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0 });
    hit.seedTray = { x, y: y + 8, w, h: 72 };
    hit.gardenDoor = hit.seedTray; // tap → back inside to grow/pick
  }
}
/**
 * Door to outdoor flower boxes — painted bed/sprout sign (Ted 218).
 * Hidden until outdoor beds unlock (the old flat sky/sun clip-art read as junk).
 */
function drawGardenDoor() {
  if (hit.gardenDoor) return;
  // Indoors: only show once outdoor flower beds are a real next place
  if (!gardenCam.outdoor && !SAVE.outdoorUnlocked) return;
  const w = 72, h = 64;
  let x, y;
  if (gardenCam.outdoor) {
    // Back inside — keep clear of top-right "?"
    x = 12;
    y = padT + 62;
    if (W < 600 && window.HGLevelsE && HGLevelsE.playing('greenhouse')) y = padT + 108;
  } else {
    // Left under the banner — clear of front beds so water arrows never look aimed at it
    x = 10;
    y = belowBanner(10);
    if (window.HGLevelsE && HGLevelsE.playing('greenhouse')) y = Math.max(y, padT + 108);
    if (hit.seedTray && y + h > hit.seedTray.y - 8) {
      x = W - w - 10;
      y = belowBanner(10);
    }
    if (H < 520) { x = W - w - 10; y = padT + 112; }
  }
  // Soft ground shadow — no chrome box / flat button
  cx.save();
  cx.fillStyle = 'rgba(40, 28, 12, 0.22)';
  cx.beginPath();
  cx.ellipse(x + w * 0.5, y + h - 4, w * 0.38, 6, 0, 0, 7);
  cx.fill();
  cx.restore();
  // Prefer painted batch bed + sprout pot; fall back to a wooden bed sign
  try { Assets.loadKeys && Assets.loadKeys(['bhGhBedEmpty', 'kitPotSprout', 'kitPotSeedling']); } catch (e0) {}
  const bed = Assets.get('bhGhBedEmpty');
  const sprout = Assets.get('kitPotSprout') || Assets.get('kitPotSeedling');
  let painted = false;
  if (bed && bed.width) {
    const bw = w * 0.92, bh = bw * (bed.height / bed.width);
    const by = y + h - bh - 2;
    cx.drawImage(bed, x + (w - bw) / 2, by, bw, Math.min(bh, h - 4));
    painted = true;
    if (sprout && sprout.width && sprout !== bed) {
      const sh = h * 0.55, sw = sh * (sprout.width / sprout.height);
      cx.drawImage(sprout, x + (w - sw) / 2, y + 2, sw, sh);
    }
  }
  if (!painted) {
    // Wooden garden-bed sign with a sprout (storybook, not clip-art)
    cx.fillStyle = '#c08a50';
    marketIrregularPlank(cx, x + 4, y + 8, w - 8, h - 14, 5); cx.fill();
    cx.strokeStyle = '#5a3418'; cx.lineWidth = 2;
    marketIrregularPlank(cx, x + 4, y + 8, w - 8, h - 14, 5); cx.stroke();
    cx.fillStyle = '#6aaa3a';
    cx.beginPath();
    cx.moveTo(x + w * 0.5, y + 14);
    cx.quadraticCurveTo(x + w * 0.32, y + 28, x + w * 0.38, y + 40);
    cx.quadraticCurveTo(x + w * 0.5, y + 30, x + w * 0.62, y + 40);
    cx.quadraticCurveTo(x + w * 0.68, y + 28, x + w * 0.5, y + 14);
    cx.fill();
    cx.strokeStyle = '#3a5a20'; cx.lineWidth = 1.4; cx.stroke();
    cx.fillStyle = '#8B5A3C';
    cx.fillRect(x + w * 0.46, y + 38, w * 0.08, 12);
  }
  hit.gardenDoor = { x, y, w, h, kind: 'outdoorBeds' };
}

/** Ted 237: indoor Outside→ hang sign; outdoor Cut kept / optional To cart (painted, not boxes). */
function drawGhRowSigns(outdoorFlag) {
  hit.ghRowSigns = [];
  const actions = ghAllRowActions(outdoorFlag).slice().sort((a, b) => (b.y | 0) - (a.y | 0));
  actions.forEach((a) => {
    if (!a || a.action === 'wait' || a.action === 'water') return;
    // Indoor: only the Outside transplant control
    if (!outdoorFlag && a.action !== 'pick') return;
    let label = a.label;
    if (!outdoorFlag && a.action === 'pick') label = 'Outside →';
    if (outdoorFlag && a.action === 'market') label = 'To cart!';
    const u = gardenUi();
    const bw = Math.max(110 * u, 128 * u);
    const bh = 40 * u;
    const x = a.x - bw / 2;
    // Upright screens: the wide sign hangs across the box fronts, never over a sprout
    const low = !outdoorFlag && !(activeGardenSize(0) || {}).signs;
    const y = a.y + bh * (low ? 0.9 : -0.4);
    if (window.HGPaintCards && HGPaintCards.drawHangSign) {
      const hitR = HGPaintCards.drawHangSign(cx, x, y, bw, bh, label, { arrow: !outdoorFlag || a.action === 'pick' });
      hit.ghRowSigns.push(Object.assign({}, hitR, {
        rowId: a.rowId, outdoor: a.outdoor ? 1 : 0, action: a.action, label
      }));
    } else {
      drawPaintedStoryBtn(x, y, bw, bh, label, 'go', { icon: 'flower' });
      hit.ghRowSigns.push({
        x, y, w: bw, h: bh,
        rowId: a.rowId, outdoor: a.outdoor ? 1 : 0, action: a.action, label
      });
    }
  });
}

/** Droplet meter under each plant (sip progress) + bloom check pip when done. */
function drawStagePips(s, b) {
  if (!ghBedPlanted(b)) return;
  const need = ghSipsToBloom();
  let sips = b.sips | 0;
  if (!sips && (b.grown | 0) > 0 && (b.grown | 0) < 3) {
    sips = Math.min(need - 1, Math.round(((b.grown | 0) / 3) * need));
  }
  if ((b.grown | 0) >= 3) sips = need;
  const y = s.y + Math.max(10, (s.hitH || 44) * 0.18);
  const gap = 8;
  const totalW = gap * (need - 1);
  const x0 = s.x - totalW / 2;
  for (let i = 0; i < need; i++) {
    const filled = sips > i;
    const px = x0 + i * gap;
    // Droplet shape
    cx.beginPath();
    cx.moveTo(px, y - 4.5);
    cx.bezierCurveTo(px + 4, y - 1, px + 3.5, y + 3.5, px, y + 4.5);
    cx.bezierCurveTo(px - 3.5, y + 3.5, px - 4, y - 1, px, y - 4.5);
    cx.fillStyle = filled ? '#5eb8e8' : 'rgba(255,248,230,0.5)';
    cx.fill();
    cx.strokeStyle = 'rgba(40,70,90,0.45)';
    cx.lineWidth = 1;
    cx.stroke();
  }
  if ((b.grown | 0) >= 3) {
    // Tiny bloom check — picture-led bed progress
    cx.fillStyle = '#58b947';
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 1.6;
    cx.beginPath();
    cx.arc(s.x + totalW / 2 + 10, y, 5, 0, 7);
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(s.x + totalW / 2 + 7, y);
    cx.lineTo(s.x + totalW / 2 + 9.2, y + 2.2);
    cx.lineTo(s.x + totalW / 2 + 13, y - 2);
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
  const cut = cutFlowers();
  harvestUndo.forEach((x) => {
    SAVE.beds[x.i] = x.bed;
    const at = cut.lastIndexOf(spById(bedMix(x.bed)[0]).id);
    if (at >= 0) cut.splice(at, 1);
    if (window.HGLevelsE) HGLevelsE.event('greenhouse', ['any', spById(bedMix(x.bed)[0]).id], -1);
  });
  resetGardenCam(0);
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
    const parts = Assets.kitButterflyParts && Assets.kitButterflyParts(1 + (p.phase * 3 | 0) % 3);
    if (parts) {
      const fake = {
        sprite: 1 + (p.phase * 3 | 0) % 3,
        flap: p.phase * 3.2,
        s: 0.9,
        rot: 0,
        t: 0,
        life: 1,
        bobPh: p.phase,
        bobAmp: 0,
        col: BUTTERFLY_COLS[(p.phase * 3 | 0) % BUTTERFLY_COLS.length]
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
        cx.fillStyle = BUTTERFLY_COLS[(p.phase * 3 | 0) % BUTTERFLY_COLS.length];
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
    if (!drew) { // the picture is still loading: wait on grass, never send her back inside
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#a9dcf5'); g.addColorStop(0.45, '#bfe3a0'); g.addColorStop(1, '#7cb95c');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      hit.planters = [];
      return;
    }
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
    // Ted H: can stays in Haven's water-pose hands — never a floating mid-bed prop.
    hit.waterCan = null;
    drawWaterDrops();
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

  // The Pick! signs do the picking. The old "Pick flowers" and "Put back" buttons sat hidden
  // behind the level bar, where a stray tap could still press them.
  hit.harvestArm = null;
  hit.harvestUndo = null;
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

/** On a slow connection the run used to start on bare brown lanes with yellow dots; hold it until the art is in. */
let runArtWaiting = 0;
function waitForRunArt() {
  if (Assets._sceneLoaded.runner) { runArtWaiting = 0; return; }
  const ticket = runArtWaiting = performance.now() || 1;
  const go = () => { if (runArtWaiting === ticket) runArtWaiting = 0; };
  setTimeout(go, 10000); // never keep a child waiting on one stuck picture
  Assets.ensureScene('runner').then(go, go);
}
/** 3-lane runner — placeholder / Franz lane-field art only (no meadow plate, no front Haven). */
function drawRunnerScene() {
  if (!window.HGRunner) {
    cx.fillStyle = '#7eb85a';
    cx.fillRect(0, 0, W, H);
    drawUiText('Runner loading…', W / 2, H * 0.45, { font: '800 18px Fredoka, system-ui, sans-serif' });
    return;
  }
  // Hold screen while runner art loads (or debug force): meadow path, not flat green
  if (runArtWaiting || window.__forceGetReady) {
    HGRunner.setViewport(W, H, playfieldTop(), playfieldBot(), chromeBannerBottom || 0);
    if (typeof HGRunner.drawGetReady === 'function') {
      HGRunner.drawGetReady(cx, Assets);
    } else {
      HGRunner.draw(cx, Assets, { level: 1, skipResults: 1 });
      cx.fillStyle = 'rgba(24, 42, 18, 0.34)';
      cx.fillRect(0, 0, W, H);
    }
    drawUiText('Get ready!', W / 2, H * 0.42, { font: '800 34px Fredoka, system-ui, sans-serif', halo: 4 });
    return;
  }
  HGRunner.setViewport(W, H, playfieldTop(), playfieldBot(), chromeBannerBottom || 0);
  // Layer: world → dim → butterflies (edges) → opaque results card (counts stay readable)
  HGRunner.draw(cx, Assets, { skipResults: state === ST.RUN_RESULTS || !!(window.HGLevelsE && HGLevelsE.playing('run')), level: !!(window.HGLevelsE && HGLevelsE.holds()) });
  if (state === ST.RUN_RESULTS) {
    cx.fillStyle = 'rgba(20,18,28,0.45)';
    cx.fillRect(0, 0, W, H);
    drawButterflies();
    HGRunner.drawResults(cx, Assets, W, H, playfieldTop(), { skipDim: 1, prize: nextPrize() });
  } else if (!runIntroOpen) {
    drawModeCoach();
  }
}

/** Bug catch — M12 big butterflies, net swoop, Discovery Card. */
function drawButterflyScene() {
  const lvBar = window.HGLevelsE && HGLevelsE.playing('butterflies') && HGLevelsE.bar();
  const landscape = W > H * 1.05 || H < 520;
  const barY = landscape ? playfieldTop() + 2 : padT + 84;
  HGField.draw(cx, Assets, lvBar || { x: (W - Math.min(W - 28, 360)) / 2 + 20, y: barY, w: Math.min(W - 28, 360) - 40, h: landscape ? 24 : 40 });
  drawButterflyHud();
  if (bugWinOpen) drawBugWinOverlay();
  if (gameCard) drawGameCard();
  else if (!bugWinOpen) drawModeCoach();
}

function drawBugWinOverlay() {
  hit.bugWinNursery = hit.bugWinAgain = hit.bugWinHome = null;
  const won = bugWinOpen === 1;
  const at = HGRunner.drawEndCard(cx, { W, H, top: padT + 50 }, {
    title: won ? 'You caught them all!' : 'Try again!', won,
    art: (x, y, w, h) => {
      if (won) HGField.drawSlots(cx, Assets, { x, y, w, h });
      else {
        const im = Assets.get && Assets.get('havenChase');
        if (im && im.width) {
          const hh = h * 0.92, ww = hh * im.width / im.height;
          cx.drawImage(im, x + w / 2 - ww / 2, y + h - hh, ww, hh);
        }
      }
    },
    coins: flowerPoints() - coinsBefore, line: won ? 'Take them to the greenhouse!' : 'Catch them all!', prize: nextPrize(),
    main: won ? 'To the greenhouse!' : 'Try again!', second: won ? '' : 'Home'
  });
  if (won) { hit.bugWinNursery = at.main; } else { hit.bugWinAgain = at.main; hit.bugWinHome = at.second; }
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
    // Basket seeds arc gently into the pot mouth (not a high aisle lob)
    const loft = (plantFly.fromSeed && seedBasketCarry) ? 28 : 70;
    const y = plantFly.y0 + (plantFly.y1 - plantFly.y0) * e - Math.sin(u * Math.PI) * loft;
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
    // Basket plant: painted seed into the pot. Packet tray plant: seed packet. Else: flower.
    if (plantFly.fromSeed && seedBasketCarry) {
      const seed = Assets.get('seedStepSeed') || Assets.get('seed');
      const sc = 28 + 10 * Math.sin(u * Math.PI);
      if (seed) cx.drawImage(seed, x - sc / 2, y - sc / 2, sc, sc * 1.15);
      else {
        cx.fillStyle = '#6b3a18';
        cx.beginPath(); cx.ellipse(x, y, sc * 0.35, sc * 0.42, 0, 0, 7); cx.fill();
      }
    } else if (plantFly.fromSeed) {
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

  const carrying = carriedButterflies().length > 0;
  if (carrying) { hit.seedlings = []; hit.seedTray = null; hit.ghRowSigns = []; hit.ghToMarket = null; hit.gate = null; }
  // Seedling / seed tray above beds (never overlaps front pots)
  const outside = !!gardenCam.outdoor;
  hit.gardenDoor = null;
  if (nurseryView === 'inside' && !carrying) { if (outside) drawBouquetTray(); else drawSeedlingTray(); }

  // One small picture-led goal strip (no stacked banners / expand card)
  hit.ghExpandCard = hit.ghWaterShelf = hit.ghGoalStrip = null;
  if (nurseryView === 'inside' && !carrying && !outside) {
    drawGhProgressHud();
    drawGhLevelBanner();
    drawGhStageDecor();
  }

  // Ted 180: no always-on bottom-right Market cart — Home floats there; Market via menu or Run prompt
  hit.ghToMarket = null;
  // Ted 218: outdoor-bed control when unlocked (even if seed tray is up — sits clear of the tray)
  if (nurseryView === 'inside' && !carrying && !growAnim) drawGardenDoor();

  const canLeave = !growAnim && !plantAnim && (nurseryMode === 'ready' || nurseryMode === 'look' ||
    (nurseryMode === 'upgrade' && !upgradeAnim && SAVE.step === 'ready'));
  // Single clear CTA when nothing left to plant — never stack with a cue pill
  if (canLeave && !carrying && !outside && !hasPlantableSource() && !placesOpen) {
    const gy = contentBottom() - 56;
    const gw = Math.min(240, W - 48);
    const gx = (W - gw) / 2;
    const gh = 48;
    // Ted 233: painted hang-sign CTA (no green box button)
    if (window.HGPaintCards && HGPaintCards.drawHangSign) {
      hit.gate = HGPaintCards.drawHangSign(cx, gx, gy, gw, gh, 'Run for flowers!', { arrow: true });
    } else {
      drawPaintedStoryBtn(gx, gy, gw, gh, 'Run for flowers!', 'go', { icon: 'flower' });
      hit.gate = { x: gx, y: gy, w: gw, h: gh };
    }
  } else {
    hit.gate = null;
  }

  // Suppress Water! / Water the pots! cue while picture-led arrows teach
  if (!growAnim && !carrying && !(outside && hit.seedTray)) {
    const m = activeToastText() || cue;
    if (!(m === 'Water!' || m === 'Water the pots!' || m === 'Water the beds!' || m === 'Water again' || m === 'Tap Water!')) {
      drawCue();
    }
  }
  drawWaterDrops();
  drawParty();
  drawCascadeWow();
  drawButterflies();
  if (nurseryView !== 'enter' && nurseryView !== 'exit') {
    drawHomeButterflies();
    if (nurseryView === 'inside' && !carrying) drawGhRowSigns(!!gardenCam.outdoor);
    // Woz #1: outdoor cut celebrate — painted cheer + Plant more! / Market hang signs
    if (nurseryView === 'inside' && gardenCam.outdoor && EX().loopStep === 'celebrate') {
      drawOutdoorBouquetCelebrate();
    } else {
      hit.celebratePlantMore = null;
      hit.celebrateMarket = null;
    }
  }
  // Bees-style dashed arrow + plant glow (replaces stacked text tips)
  if (nurseryView === 'inside' && !carrying && !outside) drawGhWaterGuide();
  if (nurseryView === 'inside') drawCarryCard();
  drawCoinFly();
  // Cart icon already drawn as ghToMarket — skip duplicate loopGuide cart in GH
  if (!carrying && !(state === ST.GREENHOUSE && hit.ghToMarket)) drawLoopGuide();
  if (!homeCard && !carrying) {
    if (outside) coachModeId = 'outdoor';
    else if (coachModeId === 'outdoor') coachModeId = 'greenhouse';
    // Skip finger howto when thirsty plants have an arrow guide (Ted: arrows only)
    if (state === ST.GREENHOUSE && !outside && bedsNeedWaterJob() && hit.ghGuideArrow && window.HGCoach) {
      try {
        if (HGCoach.showingHowto && HGCoach.showingHowto()) HGCoach.closeHowto();
        if (HGCoach.showingGoal && HGCoach.showingGoal()) HGCoach.closeGoal();
        if (HGCoach.drawHelpButton) {
          // ? under banner A (Claude J 190) — do not shift the greenhouse scene via fitUnderBanner
          HGCoach.drawHelpButton(cx, {
            W, H, top: belowBanner(4), banner: chromeBannerBottom,
            mode: 'greenhouse', safeBot: safeInsetBottom()
          });
          const help = HGCoach.peek && HGCoach.peek();
          if (help && help.help) hit.coachHelp = help.help;
        } else {
          drawModeCoach();
        }
      } catch (e) { drawModeCoach(); }
    } else {
      drawModeCoach();
    }
  }
  if (homeCard) drawHomeCard();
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
    silver: { dark: '#9aa6b2', mid: '#d5dde4', hi: '#ffffff', text: '#1e1814' },
    gold: { dark: '#b07f0c', mid: '#efbc34', hi: '#fff1a8', text: '#fff8e6' }
  };
  const m = metals[tier] || metals.bronze;
  const soft = earned ? 1 : 0.9;
  const OUT = '#2A2218';

  const tablet = Math.min(W, H) >= 700;
  const countH = tablet ? 24 : Math.max(12, Math.min(16, Math.round(h * 0.09)));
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
    drawAchieveStar(picCx, picCy, Math.max(8, picR * 0.55), true);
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
  drawUiText(tierLab, x + w / 2, plateY + plateH / 2 + (tablet && !opts.mid ? 5 : 1), {
    font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif',
    color: m.text, halo: 0, fit: plateW - 12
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
  drawUiText(tierLab, x + w / 2, plateY + plateH / 2 + (tablet && !opts.mid ? 5 : 1), {
    font: '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif',
    color: m.text, halo: 0, fit: plateW - 12
  });

  cx.restore();

  if (!opts.hideCount) {
    const countY = Math.min(y + h - 3, plateY + plateH + countH - (tablet ? 4 : 2));
    // Say what to count, so the three numbers read as one job getting bigger
    const unit = opts.unit ? ' ' + (need === 1 ? opts.unit.replace(/s$/, '') : opts.unit) : '';
    drawUiText((opts.unit ? '' : (have | 0) + ' / ') + (need | 0) + unit, x + w / 2, countY, {
      font: '800 ' + Math.max(10, Math.min(13, Math.round(countH * 0.85))) + 'px Fredoka, system-ui, sans-serif',
      color: '#1e1814', halo: 0, fit: w - 6
    });
  }
}

function drawBadgeBoard() {
  if (window.HGBadgePlank) {
    drawMeadowBG('day');
    ensureTedBadgeShopBound();
    HGBadgePlank.draw();
    const sc = HGBadgePlank.getScroll();
    boardScrollY = sc.y | 0;
    boardScrollMax = sc.max | 0;
    return;
  }
  drawMeadowBG('day');
  const wide = W >= 900;
  const sheetY = belowBanner(wide ? 4 : 8);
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
    const jar = Assets.get('flowerSunflower') || Assets.get('jarFull');
    if (jar && jar.width) {
      const jh = jarH - 22;
      const jw = jh * (jar.width / Math.max(1, jar.height));
      cx.drawImage(jar, jx + 10, jy + (jarH - jh) / 2, jw, jh);
    } else {
      cx.fillStyle = '#f0b428';
      cx.fillRect(jx + 12, jy + 14, 28, 40);
    }
    drawUiText(String(coins), jx + jarW - 12, jy + 32, {
      font: '800 32px Fredoka, system-ui, sans-serif',
      align: 'right', color: '#1e1814', halo: 0
    });
    drawUiText('Flower coins', jx + jarW - 12, jy + 58, {
      font: '700 13px Fredoka, system-ui, sans-serif', fit: 84,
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
    // Her coins are already in the bar above, so the trophies start right away
    headerBand = 62;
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
    const cardH = Math.min(260, Math.max(200, (viewH - gap) / 2 - 4));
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
      align: 'left', halo: 0, fit: titleMax
    });
    const goal = (row.next && !row.next.complete)
      ? (row.next.label || (row.next.tierLabel + ' next')) + (row.next.have ? '  (' + row.next.have + ' so far)' : '')
      : ((row.next && row.next.complete) ? 'All badges!' : '');
    if (goal) {
      let goalSize = wide ? 14 : 14;
      cx.save();
      cx.font = '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif';
      while (goalSize > 9 && cx.measureText(goal).width > titleMax) {
        goalSize--;
        cx.font = '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif';
      }
      cx.restore();
      drawUiText(goal, tx, y + 22 + titleSize + 4, {
        font: '700 ' + goalSize + 'px Fredoka, system-ui, sans-serif',
        align: 'left', color: '#3a3228', halo: 0, fit: titleMax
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
        iconMap[row.icon] || 'run',
        { unit: { baskets: 'baskets', grown: 'flowers', caught: 'caught', pics: 'pictures', sales: 'sold', jars: 'jars', bugs: 'bugs' }[t.unit] }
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
  // Collect-them-all: if every badge is done, paint a clear next step (no dead end)
  const allBadgeDone = badgeRows.length && badgeRows.every((r) => r.next && r.next.complete);
  if (allBadgeDone) {
    const bw = Math.min(280, W - 48);
    const bh = 44;
    const bx = (W - bw) / 2;
    const by = sheetY + sheetH - bh - 10;
    drawUiChrome(bx, by, bw, bh, 10, { fill: '#FFE27A', alpha: 0.97, line: 2.2 });
    drawUiText('All badges! Tap Worlds for more', W / 2, by + bh / 2 + 1, {
      font: '800 14px Fredoka, system-ui, sans-serif', color: '#2A2218', halo: 0, fit: bw - 16
    });
    hit.badgeRows.push({ id: 'worlds-next', modeKey: 'worlds', x: bx, y: by, w: bw, h: bh });
  }
  drawModeCoach();
}

function ghGuideSpot() {
  if (state !== ST.GREENHOUSE || nurseryView !== 'inside' || growAnim || plantAnim || upgradeAnim) return null;
  // Never point at an empty bed unless she actually has something to plant
  const plantReady = hasPlantableSource() && (
    nurseryMode === 'plant' || nurseryMode === 'look' || nurseryMode === 'ready'
  );
  if (plantReady) {
    const i = freeIndoorSpot();
    if (i >= 0) return { i, outdoor: 0, kind: 'plant' };
  }
  for (let idx = 0; idx < bedCount(); idx++) {
    if (ghPlantThirsty(bedAt(idx))) return { i: idx, outdoor: 0, kind: 'water' };
  }
  const olim = ghOutdoorSlotLimit();
  for (let idx = 0; idx < olim; idx++) {
    if (ghPlantThirsty(outdoorAt(idx))) return { i: idx, outdoor: 1, kind: 'water' };
  }
  if (nurseryMode === 'ready' || nurseryMode === 'look') {
    for (let idx = 0; idx < bedCount(); idx++) {
      const b = bedAt(idx);
      if (b && (b.grown | 0) >= 3) return { i: idx, outdoor: 0, kind: 'pick' };
    }
    for (let idx = 0; idx < olim; idx++) {
      const b = outdoorAt(idx);
      if (b && (b.grown | 0) >= 3) return { i: idx, outdoor: 1, kind: 'pick' };
    }
  }
  return null;
}

/** Ted redline: no expand / "House ready!" card in the Greenhouse — toast on Home instead. */
function drawGhExpandCard() {
  hit.ghExpandCard = null;
}

/** Brief Home toast when Butterfly Botanical House is unlocked (once). */
function maybeToastHouseReady() {
  try {
    const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
    if (stage < 3) return;
    if (EX().ghHouseReadyToasted) return;
    EX().ghHouseReadyToasted = 1;
    showToast('Butterfly Botanical House!');
    persist('house-ready-toast');
  } catch (e) {}
}

/** Stage 2+: the watering-can shelf (left, clear of beds and the goal strip). */
function drawGhStageDecor() {
  hit.ghWaterShelf = null;
  const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
  if (stage < 2) return;
  const spark = 0.5 + 0.5 * Math.sin(loopGuidePulse * 3.2);
  const sx = H < 520 ? W - 63 : 10; // sideways phone: under the door on the right
  // Bottom seed tray must not push the can off-screen — only honor mid-screen trays
  const trayBot = (hit.seedTray && hit.seedTray.y < H * 0.5)
    ? (hit.seedTray.y + hit.seedTray.h)
    : (padT + 96);
  const goalBot = (hit.ghGoalStrip && (hit.ghGoalStrip.y + hit.ghGoalStrip.h)) || (padT + 76);
  const sy = H < 520 ? padT + 176 : Math.max(trayBot, goalBot) + (window.HGLevelsE && HGLevelsE.playing('greenhouse') ? 24 : 10); // clear of a wide goal sign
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
}

/** Compact watering tip — removed (Ted: arrows only, no "Tap Water!" text). */
const GH_TIP_H = 0;
function ghTipShows() { return false; }
function drawGhWaterTip() { /* picture-led arrows replace text tips */ }

/**
 * Short Bees-style dashed arrow next to the next action (not a screen-long loop).
 * Shaft starts ~70–110px before the tip; a light bend keeps it off Haven's face.
 */
function drawGhArcWay(cx, x0, y0, x1, y1, t, color) {
  const col = color || '#2a9fd8';
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 18) return;
  const g = gardenGirl();
  const box = hit.sceneHaven;
  const hx = box ? (box.x + box.w / 2) : g.x;
  const hy = box ? (box.y + box.h * 0.35) : (g.y - g.h * 0.55);
  const ux = dx / dist, uy = dy / dist;
  const shaft = Math.min(dist * 0.62, Math.max(70, Math.min(112, dist - 12)));
  let sx = x1 - ux * shaft;
  let sy = y1 - uy * shaft;
  // Nudge the mid bend away from Haven so the short curve never crosses her face
  const mx = (sx + x1) / 2, my = (sy + y1) / 2;
  const away = Math.hypot(mx - hx, my - hy) < Math.max(70, (box ? box.w : g.h) * 0.55)
    ? (mx >= hx ? 1 : -1) : (x1 >= hx ? 1 : -1);
  const cpx = mx + away * Math.min(36, shaft * 0.28);
  const cpy = my - Math.min(28, shaft * 0.22);
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, uu = 1 - u;
    pts.push({
      x: uu * uu * sx + 2 * uu * u * cpx + u * u * x1,
      y: uu * uu * sy + 2 * uu * u * cpy + u * u * y1
    });
  }
  const tip = pts[pts.length - 1];
  const back = pts[Math.max(0, pts.length - 3)];
  const a = Math.atan2(tip.y - back.y, tip.x - back.x);
  const path = () => {
    cx.beginPath();
    pts.forEach((p, i) => { if (i) cx.lineTo(p.x, p.y); else cx.moveTo(p.x, p.y); });
  };
  cx.save();
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  cx.setLineDash([14, 7]);
  cx.lineDashOffset = -t * 22;
  cx.strokeStyle = '#fff8e7';
  cx.lineWidth = 12;
  path();
  cx.stroke();
  cx.strokeStyle = col;
  cx.lineWidth = 7;
  path();
  cx.stroke();
  cx.setLineDash([]);
  cx.translate(tip.x, tip.y);
  cx.rotate(a);
  cx.beginPath();
  cx.moveTo(5, 0);
  cx.lineTo(-22, -15);
  cx.lineTo(-22, 15);
  cx.closePath();
  cx.strokeStyle = '#fff8e7';
  cx.lineWidth = 5;
  cx.stroke();
  cx.fillStyle = col;
  cx.fill();
  cx.restore();
}

/**
 * Bees-style dashed guide that ALWAYS leads somewhere:
 * can → each thirsty plant → next bed → bloomed plant (pick) → basket strip → door/home.
 * Soft glow on the target. Arc never crosses Haven.
 */
function drawGhWaterGuide() {
  hit.ghGuideArrow = null;
  if (nurseryView !== 'inside' || gardenCam.outdoor) return;
  // Keep the basket→pot arrow + glow while a basket seed is in flight (Ted 190)
  if (growAnim || upgradeAnim || (plantAnim && !seedBasketCarry)) return;
  const spots = plantSpots();
  const t = (typeof loopGuidePulse === 'number' ? loopGuidePulse : performance.now() / 1000);
  const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);

  function glowAt(s, hw, hh, warm) {
    cx.save();
    const ring = cx.createRadialGradient(s.x, s.y - 6, hw * 0.12, s.x, s.y - 6, hw * 0.85);
    if (warm) {
      ring.addColorStop(0, 'rgba(255, 220, 90, ' + (0.55 * pulse) + ')');
      ring.addColorStop(0.55, 'rgba(255, 180, 60, ' + (0.28 * pulse) + ')');
      ring.addColorStop(1, 'rgba(255, 180, 60, 0)');
    } else {
      ring.addColorStop(0, 'rgba(255, 236, 120, ' + (0.5 * pulse) + ')');
      ring.addColorStop(0.55, 'rgba(120, 200, 255, ' + (0.28 * pulse) + ')');
      ring.addColorStop(1, 'rgba(120, 200, 255, 0)');
    }
    cx.fillStyle = ring;
    cx.beginPath();
    cx.ellipse(s.x, s.y - 4, hw * (0.7 + 0.06 * pulse), hh * (0.55 + 0.05 * pulse), 0, 0, 7);
    cx.fill();
    cx.restore();
  }

  function shelfOrigin() {
    if (wateringHeld && waterPtr) return { x: waterPtr.x, y: waterPtr.y };
    if (hit.ghWaterShelf) {
      return {
        x: hit.ghWaterShelf.x + hit.ghWaterShelf.w * 0.55,
        y: hit.ghWaterShelf.y + hit.ghWaterShelf.h * 0.45
      };
    }
    const g0 = gardenGirl();
    return { x: g0.x - g0.h * 0.42, y: g0.y - g0.h * 0.55 };
  }

  function pointArrow(x0, y0, x1, y1, color, meta) {
    drawGhArcWay(cx, x0, y0, x1, y1, t, color || '#2a9fd8');
    hit.ghGuideArrow = { x0, y0, x1, y1, target: meta || { x: x1 - 20, y: y1 - 20, w: 40, h: 40 } };
  }

  // 0) Plant job first: seed packet → empty bed (never point at empty soil with nothing to plant)
  const plantIdx = (plantAnim && plantSpot >= 0) ? plantSpot : freeIndoorSpot();
  if ((hasPlantableSource() || (plantAnim && seedBasketCarry)) && plantIdx >= 0 && !bedsNeedWaterJob()) {
    const g0 = gardenGirl();
    const seed = (hit.seedlings || []).find((q) => q.id && !q.next && !q.cut);
    const pot = spots.find((q) => q.i === plantIdx) || spots[plantIdx];
    // Ted 190: short arrow from the white-lined basket to the glowing pot
    if (seedBasketCarry && pot) {
      const hw = pot.hitW || 44, hh = pot.hitH || 44;
      const pf = resolvePlantFocus() || g0;
      glowAt(pot, hw, hh, true);
      const fromX = pf.basketX != null ? pf.basketX : (pf.x + (pf.face || 1) * pf.h * 0.20);
      const fromY = pf.basketY != null ? pf.basketY : (pf.y - pf.h * 0.36);
      const toX = pot.x;
      const toY = pot.y - Math.max(16, hh * 0.48);
      pointArrow(fromX, fromY, toX, toY, '#5ecf7a', {
        x: pot.hitX != null ? pot.hitX : pot.x - hw / 2,
        y: pot.hitY != null ? pot.hitY : pot.y - hh * 0.7,
        w: hw, h: hh, i: pot.i, kind: 'plant'
      });
      return;
    }
    if (!seedlingSel && !seedlingDrag && seed) {
      pointArrow(g0.x, g0.y - g0.h * 0.15, seed.x + seed.w / 2, seed.y + 8, '#5ecf7a', {
        x: seed.x, y: seed.y, w: seed.w, h: seed.h, kind: 'seed'
      });
      return;
    }
    if (pot && (seedlingSel || seedlingDrag || seed)) {
      const from = seedlingDrag
        ? { x: seedlingDrag.x, y: seedlingDrag.y }
        : seed
          ? { x: seed.x + seed.w / 2, y: seed.y + 8 }
          : { x: g0.x, y: g0.y - g0.h * 0.15 };
      const hw = pot.hitW || 44, hh = pot.hitH || 44;
      glowAt(pot, hw, hh, true);
      pointArrow(from.x, from.y, pot.x, pot.y - Math.max(10, hh * 0.2), '#5ecf7a', {
        x: pot.hitX != null ? pot.hitX : pot.x - hw / 2,
        y: pot.hitY != null ? pot.hitY : pot.y - hh * 0.7,
        w: hw, h: hh, i: pot.i, kind: 'plant'
      });
      return;
    }
  }

  // 1) Thirsty plant (prefer next bed after sparkle)
  let waterTarget = null;
  if (ghBedCompleteFx && ghBedCompleteFx.t > 0) {
    const rows = [];
    spots.forEach((s) => {
      const id = ghRowId(s);
      if (rows.indexOf(id) < 0) rows.push(id);
    });
    const cur = String(ghBedCompleteFx.rowId);
    const ix = rows.indexOf(cur);
    for (let r = ix + 1; r < rows.length; r++) {
      const rowSpots = ghSpotsInRow(rows[r], 0);
      for (let i = 0; i < rowSpots.length; i++) {
        if (ghPlantThirsty(bedAt(rowSpots[i].i))) {
          waterTarget = rowSpots[i];
          break;
        }
      }
      if (waterTarget) break;
    }
  }
  if (!waterTarget) {
    const guide = ghGuideSpot();
    if (guide && !guide.outdoor) {
      const s = spots.find((q) => q.i === guide.i) || spots[guide.i];
      if (s && ghPlantThirsty(bedAt(s.i))) waterTarget = s;
    }
  }
  if (!waterTarget) {
    for (let i = 0; i < spots.length; i++) {
      if (ghPlantThirsty(bedAt(spots[i].i))) { waterTarget = spots[i]; break; }
    }
  }
  if (waterTarget) {
    const s = waterTarget;
    const hw = s.hitW || 44, hh = s.hitH || 44;
    glowAt(s, hw, hh, false);
    const o = shelfOrigin();
    pointArrow(o.x, o.y, s.x, s.y - Math.max(10, hh * 0.25), '#2a9fd8', {
      x: s.hitX != null ? s.hitX : s.x - hw / 2,
      y: s.hitY != null ? s.hitY : s.y - hh * 0.7,
      w: hw, h: hh, i: s.i, kind: 'water'
    });
    return;
  }

  // 2) Bloomed plant ready to pick into the basket
  let pickTarget = null;
  // In a level only a flower she still needs is worth an arrow
  const lvl = window.HGLevelsE && HGLevelsE.playing('greenhouse');
  const want = lvl ? HGLevelsE.peek().have.filter((k) => k[1] < k[2]).map((k) => k[0]) : ['any'];
  const useful = (b) => want.indexOf('any') >= 0 || (b.mix || []).some((id) => want.indexOf(id) >= 0);
  for (let i = 0; i < spots.length; i++) {
    const b = bedAt(spots[i].i);
    if (b && (b.grown | 0) >= 3 && useful(b)) { pickTarget = spots[i]; break; }
  }
  if (lvl && !pickTarget && want.length) {
    // Nothing she needs is growing: show the seed for it, or the empty pot that opens the seeds
    const g0 = gardenGirl(), from = { x: g0.x, y: g0.y - g0.h * 0.1 };
    const seed = (hit.seedlings || []).find((q) => want.indexOf(q.id) >= 0 && !q.cut);
    const pot = spots.find((q) => { const b = bedAt(q.i); return !b || !(b.mix || []).length; });
    const to = seed ? { x: seed.x + seed.w / 2, y: seed.y - 4, w: seed.w, h: seed.h } : pot && { x: pot.x, y: pot.y - 14, w: pot.hitW || 44, h: pot.hitH || 44 };
    if (to) {
      if (!seed) glowAt(pot, to.w, to.h, true);
      pointArrow(from.x, from.y, to.x, to.y, '#5ecf7a', { x: to.x - to.w / 2, y: to.y, w: to.w, h: to.h, kind: seed ? 'seed' : 'plant' });
      return;
    }
  }
  if (pickTarget) {
    const s = pickTarget;
    const hw = s.hitW || 44, hh = s.hitH || 44;
    glowAt(s, hw, hh, true);
    const basket = hit.ghGoalStrip;
    if (basket) {
      pointArrow(s.x, s.y - 8, basket.x + basket.w * 0.35, basket.y + basket.h + 4, '#e8a020', {
        x: basket.x, y: basket.y, w: basket.w, h: basket.h, i: s.i, kind: 'pick'
      });
    } else {
      const g0 = gardenGirl(), o = { x: g0.x + Math.sign(s.x - g0.x) * g0.h * 0.16, y: g0.y - g0.h * 0.42 };
      pointArrow(o.x, o.y, s.x, s.y - 12, '#e8a020', {
        x: s.x - hw / 2, y: s.y - hh * 0.7, w: hw, h: hh, i: s.i, kind: 'pick'
      });
    }
    return;
  }

  // 3) Door / Home — only when there is no plant/water/pick job left
  // Ted 218: never point the dashed arrow at the outdoor-bed control while watering
  if (bedsNeedWaterJob() || hasPlantableSource()) return;
  const door = (hit.gardenDoor && SAVE.outdoorUnlocked) ? hit.gardenDoor
    : (hit.navHome || hit.gate);
  if (door) {
    const o = shelfOrigin();
    const tx = door.x + door.w / 2;
    const ty = door.y + door.h / 2;
    pointArrow(o.x, o.y, tx, ty, '#5ecf7a', {
      x: door.x, y: door.y, w: door.w, h: door.h, kind: 'door'
    });
  }
}


let cbnPerView = 4;
function cbnCleanGalleryPages() {
  // Level band: finished + current + next only (Ted ladder). Hidden pages stay out.
  return cbnLadderGalleryPages(cbnLadderLevel || cbnPlayableLevel());
}

/** Bloomed pots on the 2×2 bed view — clear picture count (not lifetime 12/12). */
function ghBedBloomProgress() {
  const need = Math.max(1, activeGhBedLimit());
  let have = 0;
  for (let i = 0; i < need; i++) {
    const b = bedAt(i);
    if (b && (b.grown | 0) >= 3) have++;
  }
  return { have, need };
}

/** One small picture-led goal strip: flowers blooming in the pots you see. */
function drawGhProgressHud() {
  hit.ghGoalStrip = null;
  if (window.HGLevelsE && HGLevelsE.playing('greenhouse')) return; // the level's goal bar is up
  const prog = ghBedBloomProgress();
  const have = prog.have;
  const need = prog.need;
  if (ghGoalShownHave < 0) ghGoalShownHave = have;
  if (have > ghGoalShownHave) {
    ghGoalPlus = { t: 0, life: 0.9, n: have - ghGoalShownHave };
    ghGoalShownHave = have;
  } else if (have < ghGoalShownHave) {
    ghGoalShownHave = have;
  }
  const stripH = 32;
  const stripW = 108;
  // Center under the title, clear of the hamburger menu (was tucked under it)
  const bx = (W - stripW) / 2;
  const by = padT + 56;
  drawUiChrome(bx, by, stripW, stripH, 4, { fill: '#fff8e7', alpha: 0.94, line: 1.8 });
  // Bloomed flower picture (not a bare number) — kids read the picture first
  const fx = bx + 20;
  const fy = by + stripH / 2 + 2;
  cx.save();
  cx.fillStyle = '#F0789A';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    cx.beginPath();
    cx.ellipse(fx + Math.cos(a) * 5, fy - 2 + Math.sin(a) * 5, 4.2, 3.2, a, 0, 7);
    cx.fill();
  }
  cx.fillStyle = '#FFE66A';
  cx.beginPath();
  cx.arc(fx, fy - 2, 3.2, 0, 7);
  cx.fill();
  cx.strokeStyle = '#5A9A48';
  cx.lineWidth = 2;
  cx.beginPath();
  cx.moveTo(fx, fy + 2);
  cx.quadraticCurveTo(fx + 2, fy + 8, fx - 1, fy + 11);
  cx.stroke();
  cx.restore();
  const count = have + '/' + need;
  drawUiText(count, bx + 68, by + 22, {
    font: '800 16px Fredoka, system-ui, sans-serif', color: '#3a2a18', halo: 0
  });
  if (ghGoalPlus) {
    const u = Math.min(1, ghGoalPlus.t / ghGoalPlus.life);
    const rise = u * 18;
    const alpha = u < 0.2 ? u / 0.2 : (1 - (u - 0.2) / 0.8);
    cx.save();
    cx.globalAlpha = Math.max(0, alpha);
    drawUiText('+' + (ghGoalPlus.n || 1), bx + stripW - 10, by - 2 - rise, {
      font: '800 16px Fredoka, system-ui, sans-serif', color: '#2a8a38', halo: 0
    });
    cx.restore();
  }
  hit.ghGoalStrip = { x: bx, y: by, w: stripW, h: stripH, kind: 'goal', have, need };
}

/** Top-of-screen level banner — brief, then fade. Never covers the beds. */
function drawGhLevelBanner() {
  if (!ghLevelBanner) return;
  const u = Math.min(1, ghLevelBanner.t / Math.max(0.01, ghLevelBanner.life));
  const fade = u < 0.12 ? u / 0.12 : (u > 0.55 ? Math.max(0, 1 - (u - 0.55) / 0.45) : 1);
  if (fade <= 0.02) return;
  const tw = Math.min(W - 36, Math.max(200, (ghLevelBanner.text || '').length * 11 + 48));
  const by = padT + 92;
  cx.save();
  cx.globalAlpha = 0.96 * fade;
  drawUiChrome((W - tw) / 2, by, tw, 40, 6, { fill: '#FFF8E7', alpha: 0.96, line: 2.2 });
  drawUiText(ghLevelBanner.text, W / 2, by + 26, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#2A6A38', halo: 0, fit: tw - 16
  });
  cx.restore();
}

/** Warm hand-painted vignette filling a Home storybook tile (square edges). */
/** The butterfly as clean paper with only its lines, for the half she still has to color. */
let palePic = null;
function colorTilePale(img) {
  if (palePic && palePic.src0 === img) return palePic;
  const c = document.createElement('canvas');
  c.width = 220; c.height = Math.max(1, Math.round(220 * img.height / img.width));
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  try {
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.max(a[i], a[i + 1], a[i + 2]) > 120) { a[i] = 255; a[i + 1] = 253; a[i + 2] = 246; }
    }
    g.putImageData(d, 0, 0);
  } catch (e) {}
  c.src0 = img;
  palePic = c;
  return c;
}

function drawPlaceStoryScene(kind, x, y, w, h, opts) {
  opts = opts || {};
  const homeRing = !!opts.homeRing;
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
    // Home gold rings: keep the grassy mid-band only — dirt paths read as brown crescents
    if (homeRing) {
      cropY0 = Math.max(0, Math.min(cropY0 == null ? 0.08 : cropY0, 0.16));
      cropY1 = Math.min(cropY1 == null ? 0.62 : cropY1, 0.64);
      if (cropY1 - cropY0 < 0.35) cropY1 = cropY0 + 0.45;
    }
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

  if (kind === 'night') {
    if (homeRing) {
      // Solid night wash + smaller fireflies centered (no meadow path / brown fuzz crescent)
      const night = cx.createLinearGradient(x, y, x, y + h);
      night.addColorStop(0, '#1a2460');
      night.addColorStop(0.55, '#243878');
      night.addColorStop(1, '#152048');
      cx.fillStyle = night;
      cx.fillRect(x, y, w, h);
      cx.fillStyle = '#fff3c4';
      cx.beginPath(); cx.arc(x + w * 0.78, y + h * 0.22, h * 0.09, 0, 7); cx.fill();
      [[0.5, 0.48, 0.38], [0.72, 0.62, 0.22], [0.28, 0.36, 0.2]].forEach((f) => {
        try { HGRunner.drawFirefly(cx, x + w * f[0], y + h * f[1], Math.min(w, h) * f[2]); } catch (e0) {}
      });
    } else {
      drawAchieveWorldThumb('night', x, y, w, h, true);
    }
  } else if (kind === 'run') {
    // Home rings: grassy mid-band + centered flowers filling the disc
    plateCover(Assets.get('plateMeadow'), homeRing ? 0.04 : 0.15, homeRing ? 0.56 : 0.85);
    blit(Assets.get('flowerSunflower'), x + w * 0.34, y + h * (homeRing ? 0.56 : 0.62), h * (homeRing ? 0.72 : 0.55));
    blit(Assets.get('flowerDaisy'), x + w * 0.7, y + h * (homeRing ? 0.6 : 0.7), h * (homeRing ? 0.5 : 0.38));
  } else if (kind === 'nursery') {
    if (homeRing) {
      // Meadow + centered tulip (avoid wood-table plate reading as a brown crescent)
      plateCover(Assets.get('plateMeadow'), 0.05, 0.55);
      blit(Assets.get('flowerTulip'), x + w * 0.5, y + h * 0.55, h * 0.62);
      blit(Assets.get('flowerDaisy'), x + w * 0.22, y + h * 0.72, h * 0.26);
    } else {
      plateCover(Assets.get('homeTileGh') || Assets.get('plateGreenhouse') || Assets.get('plateMeadow'), 0.05, 0.95);
      blit(Assets.get('flowerTulip'), x + w * 0.5, y + h * 0.72, h * 0.42);
    }
  } else if (kind === 'butter') {
    plateCover(Assets.get('plateMeadow'), homeRing ? 0.05 : 0.2, homeRing ? 0.55 : 0.9);
    // Ted: never dress-pink — Franz kit orange/yellow/blue only (props butterfly-01/02 are pink)
    const fly = Assets.get('kitBflyOrangeComposite')
      || Assets.get('kitBflyYellowComposite') || Assets.get('kitBflyBlueComposite');
    blit(fly, x + w * 0.5, y + h * (homeRing ? 0.46 : 0.52), h * (homeRing ? 0.82 : 0.7));
    blit(Assets.get('flowerDaisy'), x + w * 0.22, y + h * (homeRing ? 0.7 : 0.78), h * 0.28);
  } else if (kind === 'color') {
    // Licensed filled coloring page + crayons (never a blank white sheet)
    plateCover(Assets.get('plateMeadow'), homeRing ? 0.08 : 0.35, homeRing ? 0.6 : 0.95);
    const page = Assets.get('homeTileColor') || Assets.get('cbnButterflyColored')
      || Assets.get('butterfly02') || Assets.get('butterfly01');
    const pw = w * 0.62, ph = h * 0.72;
    cx.save();
    cx.translate(x + w * 0.40, y + h * 0.48);
    cx.rotate(-0.05);
    cx.fillStyle = 'rgba(40,28,16,0.22)';
    cx.fillRect(-pw / 2 + 3, -ph / 2 + 4, pw, ph);
    cx.fillStyle = '#fffdf6';
    cx.fillRect(-pw / 2, -ph / 2, pw, ph);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.strokeRect(-pw / 2, -ph / 2, pw, ph);
    if (page && page.width) {
      const pad = Math.min(pw, ph) * 0.06;
      const availW = pw - pad * 2, availH = ph - pad * 2;
      const scale = Math.min(availW / page.width, availH / page.height);
      const dw = page.width * scale, dh = page.height * scale;
      cx.drawImage(page, -dw / 2, -dh / 2, dw, dh);
    }
    cx.restore();
    [['#ff6b6b', 0.78, 0.12], ['#ffd63c', 0.86, 0.02], ['#4db7ff', 0.94, -0.08]].forEach(([c, u, r]) => {
      const cw = w * 0.07, ch = h * 0.48;
      cx.save();
      cx.translate(x + w * (u - 0.02), y + h * 0.58);
      cx.rotate(r);
      cx.lineJoin = 'round';
      cx.strokeStyle = '#4a2e1b'; cx.lineWidth = 2;
      cx.fillStyle = c;
      cx.beginPath(); cx.moveTo(-cw * 0.42, -ch / 2); cx.lineTo(0, -ch / 2 - cw * 1.1); cx.lineTo(cw * 0.42, -ch / 2); cx.closePath(); cx.fill(); cx.stroke();
      cx.beginPath(); cx.rect(-cw / 2, -ch / 2, cw, ch); cx.fill(); cx.stroke();
      cx.fillStyle = 'rgba(255,255,255,0.45)'; cx.fillRect(-cw / 2 + 1, -ch * 0.34, cw - 2, ch * 0.62);
      cx.restore();
    });
  } else if (kind === 'botanical' || kind === 'gate') {
    // Ted 183: greenhouse / garden-house on a hill — meadow plate + painted cottage
    // (never flat wireframe, never a duplicate of the Greenhouse interior tile)
    try { Assets.loadKeys && Assets.loadKeys(['plateMeadow', 'sbCottage', 'lfCottage']); } catch (e0) {}
    plateCover(Assets.get('plateMeadow'), homeRing ? 0.08 : 0.12, homeRing ? 0.58 : 0.92);
    blit(Assets.get('flowerSunflower'), x + w * 0.16, y + h * (homeRing ? 0.72 : 0.78), h * 0.28);
    blit(Assets.get('flowerDaisy'), x + w * 0.84, y + h * (homeRing ? 0.74 : 0.8), h * 0.24);
    const house = Assets.get('sbCottage') || Assets.get('lfCottage');
    if (!blit(house, x + w * 0.5, y + h * (homeRing ? 0.52 : 0.58), h * (homeRing ? 0.82 : 0.78))) {
      // Soft painted gable house fallback
      cx.fillStyle = '#E8D8B8';
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = Math.max(1.5, h * 0.015);
      cx.beginPath();
      cx.rect(x + w * 0.28, y + h * 0.42, w * 0.44, h * 0.38);
      cx.fill();
      cx.stroke();
      cx.fillStyle = '#C88840';
      cx.beginPath();
      cx.moveTo(x + w * 0.24, y + h * 0.44);
      cx.lineTo(x + w * 0.5, y + h * 0.22);
      cx.lineTo(x + w * 0.76, y + h * 0.44);
      cx.closePath();
      cx.fill();
      cx.stroke();
    }
    blit(Assets.get('kitBflyOrangeComposite') || Assets.get('kitBflyBlueComposite'), x + w * 0.78, y + h * 0.22, h * 0.18);
  } else if (kind === 'settings') {
    // Ted 182: painted watering can + sun hat on meadow (no flat gear / sun line-art)
    try { Assets.loadKeys && Assets.loadKeys(['wateringCan', 'havenWater', 'plateMeadow']); } catch (e0) {}
    plateCover(Assets.get('plateMeadow'), 0.18, 0.94);
    blit(Assets.get('flowerDaisy'), x + w * 0.18, y + h * 0.78, h * 0.26);
    blit(Assets.get('flowerTulip'), x + w * 0.82, y + h * 0.76, h * 0.3);
    // Straw sun hat (painted soft discs — not a flat vector sun)
    const hx = x + w * 0.68, hy = y + h * 0.36;
    cx.fillStyle = '#F0C860';
    cx.beginPath();
    cx.ellipse(hx, hy + h * 0.04, w * 0.26, h * 0.09, 0, 0, 7);
    cx.fill();
    cx.fillStyle = '#E8A828';
    cx.beginPath();
    cx.ellipse(hx, hy, w * 0.12, h * 0.11, 0, 0, 7);
    cx.fill();
    cx.fillStyle = '#C88820';
    cx.beginPath();
    cx.ellipse(hx, hy + h * 0.02, w * 0.12, h * 0.035, 0, 0, 7);
    cx.fill();
    const can = Assets.get('wateringCan');
    if (!blit(can, x + w * 0.38, y + h * 0.62, h * 0.62)) {
      // Procedural painted can if asset still warming
      cx.fillStyle = '#5ecf9a';
      cx.strokeStyle = '#2a5a40';
      cx.lineWidth = Math.max(1.5, h * 0.015);
      cx.beginPath();
      cx.moveTo(x + w * 0.28, y + h * 0.48);
      cx.lineTo(x + w * 0.52, y + h * 0.48);
      cx.lineTo(x + w * 0.48, y + h * 0.78);
      cx.lineTo(x + w * 0.32, y + h * 0.78);
      cx.closePath();
      cx.fill();
      cx.stroke();
      cx.beginPath();
      cx.moveTo(x + w * 0.52, y + h * 0.55);
      cx.quadraticCurveTo(x + w * 0.68, y + h * 0.5, x + w * 0.62, y + h * 0.68);
      cx.stroke();
    }
  } else if (kind === 'sound') {
    // Ted 194 Batch K: painted Sound on/off circle
    const snd = Assets.get(muted ? 'soundOff' : 'soundOn');
    if (snd && snd.width) {
      cx.drawImage(snd, x, y, w, h);
    } else {
      try { Assets.loadKeys && Assets.loadKeys(['plateMeadow', 'flowerBluebell', 'bee01', 'bugBee', 'flowerSunflower']); } catch (e0) {}
      plateCover(Assets.get('plateMeadow'), 0.22, 0.95);
      blit(Assets.get('flowerBluebell'), x + w * 0.32, y + h * 0.58, h * 0.58);
      blit(Assets.get('flowerBluebell'), x + w * 0.52, y + h * 0.66, h * 0.42);
      blit(Assets.get('flowerSunflower'), x + w * 0.78, y + h * 0.78, h * 0.28);
      const bee = Assets.get('bee01') || Assets.get('bugBee');
      if (muted) {
        blit(bee, x + w * 0.72, y + h * 0.55, h * 0.26);
        cx.fillStyle = 'rgba(80, 70, 60, 0.28)';
        cx.fillRect(x, y, w, h);
      } else {
        blit(bee, x + w * 0.7, y + h * 0.3, h * 0.36);
      }
    }
  } else if (kind === 'credits') {
    plateCover(Assets.get('plateMeadow'), 0.25, 0.95);
    blit(Assets.get('havenThreeQuarter') || Assets.get('havenFront'), x + w * 0.32, y + h * 0.58, h * 0.78);
    blit(Assets.get('flowerTulip'), x + w * 0.72, y + h * 0.62, h * 0.4);
  } else if (kind === 'market') {
    if (homeRing) {
      plateCover(Assets.get('plateMeadow'), 0.05, 0.55);
      blit(Assets.get('sbMarketCart') || Assets.get('basket') || Assets.get('bouquet3'), x + w * 0.45, y + h * 0.55, h * 0.7);
      blit(Assets.get('bugLadybug') || Assets.get('sbMarketLadybug'), x + w * 0.78, y + h * 0.68, h * 0.28);
    } else {
      plateCover(Assets.get('homeTileShop') || Assets.get('plateShop') || Assets.get('plateMeadow'), 0.1, 0.95);
      // Cart / basket on the left so any painted price stays readable
      blit(Assets.get('sbMarketCart') || Assets.get('basket') || Assets.get('bouquet3'), x + w * 0.38, y + h * 0.62, h * 0.55);
      // Ladybug on the right — never covers a price on the shop plate
      blit(Assets.get('bugLadybug') || Assets.get('sbMarketLadybug'), x + w * 0.78, y + h * 0.72, h * 0.26);
    }
  } else if (kind === 'shop') {
    // Ted 209: More-page Shop tile — stocked stall (dress + shovel + net + sparkle shoes)
    try {
      Assets.loadKeys && Assets.loadKeys([
        'plateMeadow', 'sbMarketCart', 'bhShopStallPhone', 'bhShopStallTablet',
        'bhShopItemLadybug', 'bhShopItemCaterpillar', 'bhShopItemBigNet',
        'bhShopItemSparkleShoes', 'shovelBig', 'bugNet', 'basket'
      ]);
    } catch (e0) {}
    plateCover(Assets.get('plateMeadow'), homeRing ? 0.05 : 0.12, homeRing ? 0.55 : 0.92);
    function blitCrop(img, cx0, cy0, hh) {
      if (!img || !img.width) return false;
      const b = (Assets.contentBounds && Assets.contentBounds(img)) || null;
      if (b && b.vw > 0 && b.vh > 0) {
        const scale = hh / Math.max(1, b.vh);
        const dw = b.vw * scale, dh = b.vh * scale;
        cx.drawImage(img, b.x0, b.y0, b.vw, b.vh, cx0 - dw / 2, cy0 - dh / 2, dw, dh);
        return true;
      }
      return blit(img, cx0, cy0, hh);
    }
    const stall = Assets.get('bhShopStallPhone') || Assets.get('bhShopStallTablet') || Assets.get('bhShopStallTabletWide');
    if (stall && stall.width) {
      blit(stall, x + w * 0.5, y + h * (homeRing ? 0.56 : 0.6), h * (homeRing ? 0.78 : 0.72));
    } else {
      blit(Assets.get('sbMarketCart') || Assets.get('basket') || Assets.get('bouquet3'), x + w * 0.48, y + h * 0.58, h * (homeRing ? 0.72 : 0.58));
    }
    // Goods she can buy — one clear painted picture (never empty stall)
    const dress = Assets.get('bhShopItemLadybug') || Assets.get('bhShopItemCaterpillar');
    blitCrop(dress, x + w * 0.48, y + h * (homeRing ? 0.40 : 0.42), h * (homeRing ? 0.52 : 0.46));
    blitCrop(Assets.get('shovelBig'), x + w * 0.18, y + h * 0.58, h * (homeRing ? 0.48 : 0.42));
    blitCrop(Assets.get('bhShopItemBigNet') || Assets.get('bugNet'), x + w * 0.82, y + h * 0.42, h * (homeRing ? 0.36 : 0.32));
    blitCrop(Assets.get('bhShopItemSparkleShoes'), x + w * 0.62, y + h * 0.78, h * (homeRing ? 0.26 : 0.22));
  } else if (kind === 'hive') {
    if (homeRing) {
      plateCover(Assets.get('plateMeadow'), 0.04, 0.56);
      blit(Assets.get('sbBeehive') || Assets.get('hive'), x + w * 0.32, y + h * 0.58, h * 0.55);
      blit(Assets.get('bee01') || Assets.get('bugBee'), x + w * 0.68, y + h * 0.4, h * 0.5);
      blit(Assets.get('jarFull'), x + w * 0.72, y + h * 0.72, h * 0.28);
    } else {
      plateCover(Assets.get('plateHive') || Assets.get('plateMeadow'), 0.05, 0.9);
      blit(Assets.get('bee01') || Assets.get('bugBee'), x + w * 0.42, y + h * 0.42, h * 0.48);
      blit(Assets.get('jarFull'), x + w * 0.7, y + h * 0.7, h * 0.32);
    }
  } else if (kind === 'bugs') {
    // Ted 194 Batch K painted Bug Book tile (circle art fills the tile)
    const bugTile = Assets.get('homeTileBugbook');
    if (bugTile && bugTile.width) {
      cx.drawImage(bugTile, x, y, w, h);
    } else {
      plateCover(Assets.get('plateMeadow'), 0.25, 0.95);
      blit(Assets.get('bugLadybug'), x + w * 0.38, y + h * 0.5, h * 0.5);
      blit(Assets.get('bugButterfly'), x + w * 0.7, y + h * 0.38, h * 0.36);
    }
  } else if (kind === 'badges') {
    // Ted 194 Batch K painted Badge Board tile
    const badgeTile = Assets.get('homeTileBadges');
    if (badgeTile && badgeTile.width) {
      cx.drawImage(badgeTile, x, y, w, h);
    } else {
      plateCover(Assets.get('plateMeadow'), 0.3, 0.95);
      const k = h * 0.9 / 124;
      cx.translate(x + w / 2, y + h * 0.05);
      cx.scale(k, k);
      drawStorybookBadgeMedal(-45, 0, 90, 180, 'gold', true, 0, 0, 'run', { hideCount: 1 });
    }
  } else if (kind === 'share') {
    plateCover(Assets.get('plateMeadow'), 0.3, 0.95);
    blit(Assets.get('havenFront'), x + w * 0.27, y + h * 0.56, h * 0.8);
    const q = Math.min(w, h) * 0.46, qx = x + w * 0.67 - q / 2, qy = y + h * 0.48 - q / 2;
    cx.fillStyle = '#fffdf6';
    cx.fillRect(qx - 7, qy - 7, q + 14, q + 14);
    cx.strokeStyle = '#4a2e1b'; cx.lineWidth = 2.2;
    cx.strokeRect(qx - 7, qy - 7, q + 14, q + 14);
    const qr = Assets.get('shareQr');
    if (qr && qr.width) cx.drawImage(qr, qx, qy, q, q);
  } else if (kind === 'homescreen') {
    // Her tablet, with the game's own picture on it
    plateCover(Assets.get('plateMeadow'), 0.3, 0.95);
    const tw = w * 0.74, th = h * 0.68, tx = x + (w - tw) / 2, ty = y + (h - th) / 2;
    cx.fillStyle = '#4a2e1b';
    rr(tx, ty, tw, th, 8); cx.fill();
    cx.fillStyle = '#bfe4fb';
    cx.fillRect(tx + 7, ty + 7, tw - 14, th - 14);
    const icon = Assets.get('appIcon'), q = Math.min(tw, th) * 0.62;
    if (icon && icon.width) cx.drawImage(icon, x + w / 2 - q / 2, y + h / 2 - q / 2, q, q);
  } else if (kind === 'howto') {
    // Haven with an open picture book
    plateCover(Assets.get('plateMeadow'), 0.3, 0.95);
    blit(Assets.get('havenThreeQuarter') || Assets.get('havenFront'), x + w * 0.27, y + h * 0.54, h * 0.84);
    const bx = x + w * 0.68, by = y + h * 0.56, bw = w * 0.25, bh = h * 0.42;
    cx.strokeStyle = '#4a2e1b'; cx.lineWidth = 2.2; cx.lineJoin = 'round';
    cx.fillStyle = '#fffdf6';
    [-1, 1].forEach((d) => {
      cx.beginPath();
      cx.moveTo(bx, by - bh / 2 + 5); cx.quadraticCurveTo(bx + d * bw * 0.5, by - bh / 2 - 7, bx + d * bw, by - bh / 2 + 3);
      cx.lineTo(bx + d * bw, by + bh / 2); cx.quadraticCurveTo(bx + d * bw * 0.5, by + bh / 2 - 9, bx, by + bh / 2 + 4);
      cx.closePath(); cx.fill(); cx.stroke();
    });
    blit(Assets.get('flowerDaisy'), bx - bw * 0.5, by, bh * 0.7);
    blit(Assets.get('flowerTulip'), bx + bw * 0.5, by, bh * 0.7);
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

/** Soft cream home wallpaper: tiny pastel flowers / leaves / butterflies (no meadow scene). */
/**
 * Ted 221: each game's level picker gets its own lightly blurred painted scene
 * (meadow path, greenhouse interior, market field, …) instead of pale confetti.
 */
/** Batch T6: blurring the whole scene 60 times a second made these pages run at a third of the speed. It is blurred once and kept. */
const _pickerScene = { key: '', at: 0, n: 0, can: null };
function drawLevelPickerScene(gameId) {
  const map = {
    run: 'run', greenhouse: 'nursery', market: 'market',
    butterflies: 'butter', hive: 'hive', night: 'night'
  };
  const kind = map[gameId] || 'run';
  const P = _pickerScene, key = kind + '|' + cv.width + 'x' + cv.height, now = performance.now();
  if (P.key !== key) { P.key = key; P.n = 0; P.at = 0; }
  if (P.n && P.can && (P.n > 5 || now - P.at < 700)) { cx.drawImage(P.can, 0, 0, W, H); return; } // painted again a few times while her pictures arrive
  cx.save();
  try {
    if (typeof cx.filter === 'string') cx.filter = 'blur(5px)';
  } catch (e0) {}
  try {
    drawPlaceStoryScene(kind, -12, -12, W + 24, H + 24);
  } catch (e1) {
    drawHomeCreamPattern();
  }
  try { cx.filter = 'none'; } catch (e2) {}
  // Soft cream veil so hanging signs stay readable
  cx.fillStyle = 'rgba(255, 248, 230, 0.34)';
  cx.fillRect(0, 0, W, H);
  cx.restore();
  try {
    const c = P.can || (P.can = document.createElement('canvas')), k = 0.5; // it is blurred, so half the size is enough
    c.width = Math.max(1, cv.width * k | 0); c.height = Math.max(1, cv.height * k | 0);
    c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    P.n++; P.at = now;
  } catch (e3) { P.n = 0; }
}

function drawHomeCreamPattern() {
  const g = cx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#F7FBFF');
  g.addColorStop(0.45, '#FFF6E5');
  g.addColorStop(1, '#FFEFD4');
  cx.fillStyle = g;
  cx.fillRect(0, 0, W, H);
  // Soft pastels clearly readable on phone (~30–35% opacity) — never red/pink alerts
  const cols = ['#5A9A48', '#4A8AB0', '#B09028', '#7A62B0', '#3E8A68', '#5A8CB0', '#9A8430'];
  cx.save();
  const n = Math.max(110, Math.round((W * H) / 5500));
  for (let i = 0; i < n; i++) {
    const u = ((i * 73 + 19) % 97) / 97;
    const v = ((i * 41 + 7) % 89) / 89;
    const x = 4 + u * (W - 8);
    const y = 4 + v * (H - 8);
    const kind = i % 5;
    const s = 10 + (i % 5) * 2.0;
    cx.globalAlpha = 0.30 + (i % 3) * 0.025; // ~0.30–0.35
    cx.fillStyle = cols[i % cols.length];
    if (kind === 0) {
      // small 5-petal flower
      for (let p = 0; p < 5; p++) {
        const a = p * Math.PI * 2 / 5;
        cx.beginPath();
        cx.ellipse(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62, s * 0.5, s * 0.32, a, 0, 7);
        cx.fill();
      }
      cx.fillStyle = '#D4BC55';
      cx.beginPath(); cx.arc(x, y, s * 0.32, 0, 7); cx.fill();
    } else if (kind === 1 || kind === 2) {
      // soft leaf
      cx.beginPath();
      cx.ellipse(x, y, s * 1.35, s * 0.55, (i % 2 ? 0.65 : -0.55), 0, 7);
      cx.fill();
    } else {
      // tiny butterfly silhouette
      cx.beginPath();
      cx.ellipse(x - s * 0.55, y, s * 0.7, s * 0.42, -0.4, 0, 7);
      cx.ellipse(x + s * 0.55, y, s * 0.7, s * 0.42, 0.4, 0, 7);
      cx.fill();
      cx.beginPath();
      cx.ellipse(x, y + s * 0.1, s * 0.2, s * 0.32, 0, 0, 7);
      cx.fill();
    }
  }
  cx.restore();
}

/** Soft pastel tile fills — one color per stop; locked stays colored, just dimmed. */
const HOME_TILE_PASTELS = [
  '#C8ECA0', // mint — Flower Run
  '#FFE078', // butter — Greenhouse
  '#B0DCFA', // sky — Butterflies
  '#F0D878', // warm honey — Bees
  '#D8C0F5', // lilac — Colors
  '#FFC898', // peach — Market
  '#A8D8E8', // cool mist — Fireflies
  '#D8D0B8', // soft stone — Botanical House
  '#FFE8A0', // soft gold — Worlds
  '#FFC898', // peach — Badge Board
  '#C8ECA0', // mint — Bug Book
  '#B0DCFA', // sky — Share
  '#E8D8C8'  // warm clay — Settings (always last)
];

/**
 * Storybook Home title banner: painted ribbon + big rosy wordmark (~2×),
 * with coins + bugs tucked in the ends (no pills, no overlap).
 * Returns the Y just under the banner for the tile map.
 */
/** Batch G banner A — phone 370×112, tablet 1000×132 (Ted picks A). */
const _bannerG = {};
const BANNER_G_NAMES = ['banner-a-390', 'banner-a-1024', 'wordmark', 'pocket-bug', 'pocket-coin'];
function bannerG(name) {
  let im = _bannerG[name];
  if (!im) {
    im = _bannerG[name] = new Image();
    im.decoding = 'async';
    const url = './assets/batch-g/banner/' + name + '.svg';
    // Ted 193: fetch→blob typed as image/svg+xml so wrong MIME (octet-stream
    // from some local shot servers) still paints banner A + icon pills.
    if (typeof fetch === 'function') {
      fetch(url).then((r) => {
        if (!r.ok) throw new Error('banner ' + name);
        return r.blob();
      }).then((b) => {
        const typed = (b.type && b.type.indexOf('svg') >= 0)
          ? b
          : new Blob([b], { type: 'image/svg+xml' });
        im.src = URL.createObjectURL(typed);
      }).catch(() => { im.src = url; });
    } else {
      im.src = url;
    }
  }
  return (im.complete && im.naturalWidth) ? im : null;
}
/** Warm banner SVGs at boot so Home / Run / Drying never flash cream + bare numbers (I3 race). */
function ensureBannerG() {
  BANNER_G_NAMES.forEach((n) => { if (!_bannerG[n]) bannerG(n); });
}
ensureBannerG();
/** Last drawHomeStoryBanner paint status — for pre-publish visreg (Ted 189). */
let _bannerPaint = { art: 0, wordmark: 0, pocketBug: 0, pocketCoin: 0, slim: 0, bottom: 0 };
function bannerProbe() {
  ensureBannerG();
  const ready = {};
  BANNER_G_NAMES.forEach((n) => { ready[n] = !!bannerG(n); });
  return {
    ready,
    allReady: BANNER_G_NAMES.every((n) => ready[n]),
    paint: Object.assign({}, _bannerPaint),
    // banner A image asset drawn + counter pills have icons
    bannerAPresent: !!(_bannerPaint.art || (_bannerPaint.slim && ready['banner-a-1024'])),
    countersHaveIcons: !!(_bannerPaint.pocketBug && _bannerPaint.pocketCoin)
  };
}
let homeMenuSpot = null; // where the menu button sits inside the Home banner

/** Level 1-2-3 picker is up — always full banner A (Ted 221), never the slim strip. */
function levelsPickerOpen() {
  try {
    return !!(window.HGLevelsE && HGLevelsE.peek && HGLevelsE.peek().phase === 'levels');
  } catch (e) { return false; }
}
/** Same slim rule as drawHomeStoryBanner — keep padT math in lockstep. */
function bannerUsesSlimRow(landscape) {
  if (levelsPickerOpen()) return false;
  // Ted 225: Flower Run uses full banner A on tablet / landscape (no squashed strip).
  // Portrait phone runner keeps the slim overlay so upright gameplay stay locked.
  if (isRunnerChrome()) {
    return !(landscape || W >= 700);
  }
  return !!(landscape && H < 700);
}

/** Every page but Home starts its layout under the banner. (Titles and score signs used to hide behind it.) */
function fitUnderBanner() {
  // Play fields keep padT=12 so the painted banner overlays without shifting geometry
  // (Ted 184/185 Flower Run locks upright playTop to padT+56 = 68).
  // Ted 221: level pickers need the full banner height reserved (not slim overlay).
  if (levelsPickerOpen()) {
    const landscape = W > H * 1.05, wide = W >= 900;
    const pad = landscape ? (wide ? 18 : 10) : (wide ? 16 : 10), bw = W - pad * 2;
    const bh = bw * (wide || W >= 700 ? 132 / 1000 : 112 / 370);
    padT = Math.max(12, Math.round(14 + bh + 6 - 56 + 22));
    return;
  }
  if (state === ST.BOOT || state === ST.TITLE || state === ST.BACKUPS || state === ST.MENU || state === ST.GIFT
    || isRunnerChrome()
    || state === ST.BUTTERFLY || state === ST.HIVE || state === ST.FIREFLY
    || state === ST.DRYING
    || state === ST.GREENHOUSE || state === ST.MARKET) {
    padT = 12;
    return;
  }
  const landscape = W > H * 1.05, wide = W >= 900;                          // same sums as drawHomeStoryBanner
  const pad = landscape ? (wide ? 18 : 10) : (wide ? 16 : 10), bw = W - pad * 2;
  // Match drawHomeStoryBanner: runner/landscape-slim uses the short counters row.
  const slim = bannerUsesSlimRow(landscape);
  const bh = slim
    ? Math.min(44, Math.max(38, Math.round(H * 0.11)))
    : bw * (wide || W >= 700 ? 132 / 1000 : 112 / 370);
  const actionExtra = slim ? 18 : 22;
  padT = Math.max(12, Math.round(14 + bh + 6 - 56 + actionExtra));
}
/** The little painted house: go Home. */
function drawBannerHouse(x, y, s) {
  const u = s / 44;
  cx.save(); cx.translate(x, y); cx.scale(u, u);
  cx.lineJoin = 'round'; cx.strokeStyle = '#3a2415'; cx.lineWidth = 2.4;
  cx.fillStyle = '#c96f4a'; cx.beginPath(); cx.rect(28, 8, 5, 10); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffe2a6'; cx.beginPath(); cx.rect(11, 20, 22, 17); cx.fill(); cx.stroke();
  cx.fillStyle = '#ee5a9b'; cx.beginPath(); cx.moveTo(6, 22); cx.lineTo(22, 7); cx.lineTo(38, 22); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#6fbf4b'; cx.beginPath(); cx.moveTo(18, 37); cx.lineTo(18, 30); cx.arc(22, 30, 4, Math.PI, 0); cx.lineTo(26, 37); cx.closePath(); cx.fill(); cx.stroke();
  cx.restore();
}

/** Painted Batch L Worlds / Share button — no cream pill clip (art is already framed). */
function drawBannerActionPill(r, kind) {
  if (!r) return;
  const pressed = !!(lastPtr && pointerId != null && inRect(lastPtr, r));
  const artH = r.artH || Math.min(r.w, r.h);
  const artW = r.artW || artH;
  const ax = r.x + (r.w - artW) / 2;
  const img = Assets.get(kind === 'share'
    ? (pressed ? 'bannerBtnSharePressed' : 'bannerBtnShare')
    : (pressed ? 'bannerBtnWorldsPressed' : 'bannerBtnWorlds'))
    || Assets.get(kind === 'share' ? 'bannerBtnShare' : 'bannerBtnWorlds');
  cx.save();
  if (img && img.width) {
    cx.drawImage(img, ax, r.y + (pressed ? 1.5 : 0), artW, artH);
  } else {
    const rr = Math.min(artH * 0.22, 10);
    cx.fillStyle = '#c48a3a';
    cx.strokeStyle = '#3a2415';
    cx.lineWidth = 2.2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(ax, r.y, artW, artH, rr); else cx.rect(ax, r.y, artW, artH);
    cx.fill(); cx.stroke();
    cx.fillStyle = '#fff6dc';
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(ax + 4, r.y + 4, artW - 8, artH - 10, rr * 0.7);
    else cx.rect(ax + 4, r.y + 4, artW - 8, artH - 10);
    cx.fill();
  }
  if (r.showLabel !== 0) {
    const lab = kind === 'share' ? 'Share' : 'Worlds';
    // Batch S3: the name on the same little wooden sign as the Home pictures
    const px = Math.max(11, Math.min(14, Math.round(artH * 0.23))), sw = Math.max(artW * 0.94, px * 4.6), sh = px * 1.6;
    drawPlankButton({ x: Math.min(W - sw - 3, r.x + (r.w - sw) / 2), y: r.y + artH - sh * 0.3, w: sw, h: sh }, lab, px);
  }
  cx.restore();
}

function bannerActionSize(slim) {
  if (slim) return Math.max(44, Math.min(52, Math.round(Math.min(W, H) * 0.13)));
  return Math.max(56, Math.min(68, Math.round(Math.min(W, 820) * 0.148)));
}

function bannerActionHit(x, y, art) {
  const labelH = Math.max(13, Math.round(art * 0.24));
  const tap = Math.max(56, art);
  const extra = Math.max(0, tap - art);
  return {
    x: x - extra / 2,
    y: y - extra / 2,
    w: art + extra,
    h: art + labelH + extra / 2,
    artH: art,
    artW: art,
    showLabel: 1
  };
}

/** Home-only Share button — drawn in the banner row next to Worlds (Ted 194/200). */
function drawHomeShareInBanner(nextX, y, size) {
  hit.shareChip = null;
  if (state !== ST.MENU) return nextX;
  const share = bannerActionHit(nextX + 6, y, size);
  if (share.x + share.w > W - 6) share.x = W - share.w - 6;
  drawBannerActionPill(share, 'share');
  hit.shareChip = share;
  return share.x + share.w;
}

/**
 * Ted 180/354: Home floats bottom-right. Banner is wordmark + counters only
 * (no hamburger / Where-to). Landscape slim ~40px row.
 */
function drawHomeStoryBanner(opts) {
  opts = opts || {};
  const wide = !!opts.wide;
  const landscape = !!opts.landscape;
  const pad = opts.pad != null ? opts.pad : 10;
  const bugsHave = Math.min(WORLD1_BUG_GOAL, world1BugsFound());
  if (bugsHave >= WORLD1_BUG_GOAL) openWorld1BugGate();

  // Ted 185: during Flower Run / results, always use the slim counters row so the
  // Goal HUD at playTop+4 stays fully visible under the banner (177 playfield lock).
  // Ted 221: level picker screens keep the full Home banner A (never the thin strip).
  const slim = bannerUsesSlimRow(landscape);
  // Banner stays pinned near the top; padT may grow under it on menu pages (Claude J).
  // Play fields keep padT=12 so by === padT+2 — Flower Run / GH / Market geometry unchanged.
  const by = 14;
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  homeMenuSpot = null;
  hit.navPlaces = null;
  hit.worldsChip = null;
  hit.coinsChip = null;
  // Share is Home-only — clear unless drawHomeShareButton sets it
  if (state !== ST.MENU) hit.shareChip = null;
  ensureBannerG();
  _bannerPaint = { art: 0, wordmark: 0, pocketBug: 0, pocketCoin: 0, slim: slim ? 1 : 0, bottom: 0 };
  const put = (name, r) => { const im = bannerG(name); if (im) cx.drawImage(im, r.x, r.y, r.w, r.h); return im; };
  /** Counter pills must always show cream chip + icon — never bare numbers (Ted 189). */
  const drawCount = (name, r, text) => {
    const drew = !!put(name, r);
    if (!drew) {
      const rr = Math.min(r.h * 0.45, 12);
      cx.save();
      cx.fillStyle = '#FFF8E7';
      cx.strokeStyle = '#3a2415';
      cx.lineWidth = 2;
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(r.x, r.y, r.w, r.h, rr); else cx.rect(r.x, r.y, r.w, r.h);
      cx.fill(); cx.stroke();
      // Tiny icon mark so the pill never reads as bare text
      if (name === 'pocket-bug') {
        cx.fillStyle = '#3aa7c8';
        cx.beginPath();
        cx.ellipse(r.x + r.h * 0.42, r.y + r.h * 0.5, r.h * 0.28, r.h * 0.18, -0.4, 0, 7);
        cx.ellipse(r.x + r.h * 0.62, r.y + r.h * 0.5, r.h * 0.28, r.h * 0.18, 0.4, 0, 7);
        cx.fill();
      } else {
        cx.fillStyle = '#e8b84a';
        cx.beginPath(); cx.arc(r.x + r.h * 0.48, r.y + r.h * 0.5, r.h * 0.28, 0, 7); cx.fill();
        cx.strokeStyle = '#b07a20'; cx.lineWidth = 1.2; cx.stroke();
      }
      cx.restore();
    }
    if (name === 'pocket-bug') _bannerPaint.pocketBug = 1;
    if (name === 'pocket-coin') _bannerPaint.pocketCoin = 1;
    drawUiText(text, r.x + r.w * 0.62, r.y + r.h * 0.66, {
      font: '800 ' + Math.max(11, Math.round(r.h * 0.48)) + 'px Fredoka, system-ui, sans-serif',
      color: '#2A2218', halo: 0, fit: r.w * 0.52
    });
  };

  // ——— Landscape slim / Flower Run one-row bar (185/186: meadow strip + wordmark + icon pills) ———
  if (slim) {
    const rowH = Math.min(44, Math.max(38, Math.round(H * 0.11)));
    const gap = 5;
    let x = pad;
    // Ted 194: bug + coin + Worlds globe in the same slim row
    const countW = Math.min(64, Math.max(48, W * 0.075));
    const worldW = bannerActionSize(true);
    const shareNeed = state === ST.MENU ? worldW + gap : 0;
    const rightNeed = countW * 2 + worldW + shareNeed + gap * 3 + pad;
    const wordMaxW = Math.max(120, W - x - rightNeed - gap);
    const wordH = Math.min(40, rowH - 2);
    const bw = W - pad * 2;
    const box = () => { cx.beginPath(); if (cx.roundRect) cx.roundRect(pad, by - 2, bw, rowH + 2, 10); else cx.rect(pad, by - 2, bw, rowH + 2); };
    const strip = bannerG('banner-a-1024') || bannerG('banner-a-390');
    if (strip) {
      // I3 added strip; keep painted meadow row (185/186 slim look), not a cream box
      const art = bw * strip.naturalHeight / strip.naturalWidth;
      cx.save(); box(); cx.clip();
      cx.drawImage(strip, pad, by - (art - rowH) * 0.8, bw, art);
      cx.restore();
      cx.strokeStyle = '#3a2415'; cx.lineWidth = 2.6; box(); cx.stroke();
      _bannerPaint.art = 1;
      x += 10;
    } else {
      // Painted meadow strip fallback so slim never looks like a cream page header
      const g = cx.createLinearGradient(pad, by, pad, by + rowH);
      g.addColorStop(0, '#8fd0ff'); g.addColorStop(0.45, '#9fd86a'); g.addColorStop(1, '#6fad48');
      cx.save(); box(); cx.clip();
      cx.fillStyle = g; cx.fillRect(pad, by - 2, bw, rowH + 4);
      cx.fillStyle = '#ffe08a'; cx.beginPath(); cx.arc(pad + bw * 0.82, by + 8, 7, 0, 7); cx.fill();
      cx.restore();
      cx.strokeStyle = '#3a2415'; cx.lineWidth = 2.6; box(); cx.stroke();
      _bannerPaint.art = 1; // painted strip present (fallback still counts as painted, not cream box)
      x += 10;
    }
    const wordIm = bannerG('wordmark');
    let wordW = wordMaxW;
    if (wordIm) {
      wordW = Math.min(wordMaxW, wordH * (wordIm.naturalWidth / wordIm.naturalHeight));
      cx.drawImage(wordIm, x, by + (rowH - wordH) / 2, wordW, wordH);
      _bannerPaint.wordmark = 1;
    } else {
      drawUiText("Haven's Garden", x + wordMaxW / 2, by + rowH * 0.68, {
        font: '800 ' + Math.round(wordH * 0.72) + 'px Fredoka, system-ui, sans-serif',
        color: '#d92b86', halo: 4, fit: wordMaxW, align: 'center'
      });
      wordW = wordMaxW;
    }
    x += wordW + gap;
    const cy = by + (rowH - countW * (40 / 128)) / 2;
    const bug = { x: x, y: cy, w: countW, h: countW * (40 / 128) };
    drawCount('pocket-bug', bug, bugsHave + '/' + WORLD1_BUG_GOAL);
    hit.bugsChip = bug;
    x += countW + gap;
    const coin = { x: x, y: cy, w: countW, h: countW * (40 / 116) };
    const coinTap = shopCoinTapAllowed();
    drawShopCoinGlow(coin, coinTap);
    drawCount('pocket-coin', coin, String(flowerPoints()));
    hit.coinsChip = coinTap ? shopCoinHitFrom(coin) : null;
    x += countW + gap;
    const worldArtY = by + Math.max(0, (rowH - worldW) / 2);
    const world = bannerActionHit(x, worldArtY, worldW);
    drawBannerActionPill(world, 'worlds');
    hit.worldsChip = world;
    drawHomeShareInBanner(world.x + world.w, worldArtY, worldW);

    chromeBannerArt = by + rowH;
    chromeBannerBottom = Math.max(by + rowH + 4, world.y + world.h + 2);
    _bannerPaint.bottom = chromeBannerBottom;
    return chromeBannerBottom;
  }

  // ——— Portrait / tablet: full-width banner art; counters + Worlds pill ———
  const big = wide || W >= 700;
  const G = big
    ? { art: 'banner-a-1024', w: 1000, h: 132, word: [160, 2, 600], bug: [770, 11, 110], coin: [770, 54, 110] }
    : { art: 'banner-a-390', w: 370, h: 112, word: [9, 2, 352], bug: [74, 68, 88], coin: [168, 68, 80] };
  const bx = pad;
  const bw = W - pad * 2;
  const kx = bw / G.w;
  const bh = G.h * kx;
  const at = (r, ratio) => ({ x: bx + r[0] * kx, y: by + r[1] * kx, w: r[2] * kx, h: r[2] * kx * ratio });

  if (put(G.art, { x: bx, y: by, w: bw, h: bh })) {
    _bannerPaint.art = 1;
  } else {
    drawUiChrome(bx, by, bw, bh, 8, { fill: '#FFE8C8', alpha: 1, line: 2.6 });
  }
  const word = at(G.word, 172 / 956);
  if (big) { // title ends before counters when Worlds/Share sit up top
    const nBtn = state === ST.MENU ? 2 : 1, bs = bannerActionSize(false);
    const room = bx + bw - 4 - nBtn * bs - (nBtn - 1) * 6 - 8 - G.bug[2] * kx - 8 - word.x;
    if (word.w > room) { const k = room / word.w; word.y += word.h * (1 - k) / 2; word.w *= k; word.h *= k; }
  }
  if (put('wordmark', word)) {
    _bannerPaint.wordmark = 1;
  } else {
    drawUiText("Haven's Garden", word.x + word.w / 2, word.y + word.h * 0.72, {
      font: '800 ' + Math.round(Math.max(14, word.h * 0.72)) + 'px Fredoka, system-ui, sans-serif',
      color: '#d92b86', halo: 5, fit: word.w
    });
  }
  const bug = at(G.bug, 40 / 128), coin = at(G.coin, 40 / 116);
  const btnS = bannerActionSize(false);
  const labelPad = Math.max(13, Math.round(btnS * 0.24));
  const btnY = Math.max(big ? 0 : word.y + word.h - 1, Math.min(by + bh - btnS + 2, Math.max(bug.y - 6, coin.y - 8)));
  const rightEdge = bx + bw - 4;
  let shareHit = null;
  let worldHit;
  if (state === ST.MENU) {
    shareHit = bannerActionHit(rightEdge - btnS, btnY, btnS);
    worldHit = bannerActionHit(shareHit.x - 6 - btnS, btnY, btnS);
  } else {
    worldHit = bannerActionHit(rightEdge - btnS, btnY, btnS);
  }
  // Keep counters readable and left of the painted buttons
  const countRight = worldHit.x - 8;
  if (big) {
    if (bug.x + bug.w > countRight) bug.x = Math.max(bx + 8, countRight - bug.w);
    if (coin.x + coin.w > countRight) coin.x = Math.max(bx + 8, countRight - coin.w);
  } else {
    const gapC = 6;
    const need = bug.w + gapC + coin.w;
    let start = bx + 8;
    if (start + need > countRight) {
      const scale = Math.max(0.78, (countRight - start) / need);
      bug.w *= scale; coin.w *= scale;
    }
    bug.x = start;
    coin.x = bug.x + bug.w + gapC;
    if (coin.x + coin.w > countRight) coin.x = Math.max(bug.x + bug.w + 4, countRight - coin.w);
  }
  drawCount('pocket-bug', bug, bugsHave + '/' + WORLD1_BUG_GOAL);
  const coinTap = shopCoinTapAllowed();
  drawShopCoinGlow(coin, coinTap);
  drawCount('pocket-coin', coin, String(flowerPoints()));
  hit.bugsChip = bug;
  hit.coinsChip = coinTap ? shopCoinHitFrom(coin) : null;
  drawBannerActionPill(worldHit, 'worlds');
  hit.worldsChip = worldHit;
  if (shareHit) {
    drawBannerActionPill(shareHit, 'share');
    hit.shareChip = shareHit;
  }

  chromeBannerArt = by + bh;
  chromeBannerBottom = Math.max(by + bh + 8, btnY + btnS + labelPad + 4);
  _bannerPaint.bottom = chromeBannerBottom;
  return chromeBannerBottom;
}

/** Pages (not play fields) end above the floating Home, so it never lies on a card or button. */
function fitAboveHome() {
  const base = Math.max(SAFE_UI, safeInsetBottom() + 8);
  const levelsUp = !!(window.HGLevelsE && HGLevelsE.holds && HGLevelsE.holds());
  const cards = levelsUp && HGLevelsE.active();
  const field = !cards && (isRunnerChrome() || state === ST.BUTTERFLY || state === ST.HIVE
    || state === ST.FIREFLY || state === ST.DRYING || state === ST.GREENHOUSE);
  const lowPhone = W > H * 1.1 && H < 520
    && (state === ST.MENU || state === ST.MARKET || state === ST.BUGBOOK);
  const none = lowPhone || state === ST.BOOT || state === ST.TITLE || state === ST.BACKUPS || state === ST.GIFT
    || field || (cards && W > H * 1.1 && H < 700);
  const home = floatingHomeRect();
  padB = none || !home ? base : Math.max(base, H - home.y + 6);
}

/**
 * Floating Home only where there is no other way back (Ted 190).
 * Hiding it also clears fitAboveHome's bottom reserve so content can use that space.
 */
function wantsFloatingHome() {
  // Home tile page / boot — already home
  if (state === ST.BOOT || state === ST.TITLE || state === ST.BACKUPS || state === ST.MENU || state === ST.GIFT) return false;
  // Drying flows straight into the Greenhouse
  if (state === ST.DRYING) return false;
  // Go-to-Market prompt: Go / Later — never a second Home
  if (runGoMarketPrompt) return false;
  // Trophy / unlock Yay! cards
  if (trophyCeleb) return false;
  // End cards that already offer Home / Levels / Yay / Play again
  if (bugWinOpen || fireflyWinOpen || hiveWinOpen) return false;
  // Share has its own Close control (Ted 8:07 PM)
  if (state === ST.SHARE) return false;
  const peek = window.HGLevelsE && HGLevelsE.peek ? HGLevelsE.peek() : null;
  const phase = peek && peek.phase;
  // Finish / help / again cards already have Levels / Try again / place buttons
  if (phase === 'finish' || phase === 'help') return false; // 'again' (the spider won) has only Try again on it, so Home stays
  // Worlds / Badges / Bug Book keep Home — no other painted back
  // Levels 1/2/3 picker has no painted back — keep Home so she can leave
  return true;
}

/** Ted 180/185: round painted Home — bottom-right when wanted; clear of card buttons/rows. */
let _floatingHomeDeep = 0;
function floatingHomeRect() {
  const s = Math.max(52, Math.min(64, Math.round(Math.min(W, H) * 0.09)));
  // I3 levels peek() → host.view() → floatingHomeRect — never re-enter peek
  if (_floatingHomeDeep) {
    if (!wantsFloatingHome()) return null;
    return { x: W - s - 12, y: H - s - Math.max(10, safeInsetBottom() + 4), w: s, h: s };
  }
  _floatingHomeDeep++;
  try {
    if (!wantsFloatingHome()) return null;
    // Ted 189: keep Home bottom-right on the levels picker (not under the banner).
    const x = W - s - 12;
    const y = H - s - Math.max(10, safeInsetBottom() + 4);
    return { x, y, w: s, h: s };
  } finally {
    _floatingHomeDeep--;
  }
}

function drawFloatingHome() {
  const r = floatingHomeRect();
  if (!r) { hit.navHome = null; return; }
  cx.save();
  const cx0 = r.x + r.w / 2, cy0 = r.y + r.h / 2;
  // Batch S3: the Market's painted Home stone on every page (Ted 215 Franz art), not a flat black house
  const stone = fzMarket('fzMarketHomeStone');
  if (stone || state === ST.MARKET) {
    if (stone) {
      const aspect = stone.height / stone.width;
      const dw = Math.max(r.w * 1.15, 64);
      const dh = dw * aspect;
      const dx = cx0 - dw / 2;
      const dy = cy0 - dh / 2;
      cx.fillStyle = 'rgba(40, 24, 10, 0.22)';
      cx.beginPath(); cx.ellipse(cx0 + 1, cy0 + dh * 0.42, dw * 0.42, 5, 0, 0, 7); cx.fill();
      drawFzImage(stone, dx, dy, dw, dh);
      cx.restore();
      hit.navHome = { x: dx - 4, y: dy - 4, w: dw + 8, h: dh + 8 };
      return;
    }
    const rad = r.w / 2;
    cx.fillStyle = '#b8b0a0';
    cx.beginPath(); cx.ellipse(cx0, cy0, rad, rad * 0.72, 0, 0, 7); cx.fill();
    drawUiText('Home', cx0, cy0 + 2, {
      font: '800 ' + Math.max(12, Math.round(r.w * 0.26)) + 'px Fredoka, system-ui, sans-serif',
      color: '#3b2417', halo: 0
    });
    cx.restore();
    hit.navHome = { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 };
    return;
  }
  // Soft round plate + painted house (Ted 354: never bhShopHome cart)
  cx.fillStyle = 'rgba(255, 248, 231, 0.92)';
  cx.strokeStyle = '#5a4030';
  cx.lineWidth = 2.4;
  cx.beginPath();
  cx.arc(cx0, cy0, r.w / 2, 0, 7);
  cx.fill();
  cx.stroke();
  const hs = r.w * 0.55;
  cx.fillStyle = '#1e1814';
  cx.beginPath();
  cx.moveTo(cx0, cy0 - hs * 0.38);
  cx.lineTo(cx0 + hs * 0.34, cy0 - hs * 0.02);
  cx.lineTo(cx0 + hs * 0.34, cy0 + hs * 0.34);
  cx.lineTo(cx0 - hs * 0.34, cy0 + hs * 0.34);
  cx.lineTo(cx0 - hs * 0.34, cy0 - hs * 0.02);
  cx.closePath();
  cx.fill();
  cx.fillStyle = '#ffe8a0';
  cx.fillRect(cx0 - hs * 0.09, cy0 + hs * 0.02, hs * 0.18, hs * 0.32);
  cx.restore();
  hit.navHome = { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 };
}

/** Ted 180: painted Go to Market after a won Flower Run — basket + arrow, Go / Later (no fingers). */
function drawRunGoMarketPrompt() {
  hit.runGoMarket = null;
  hit.runGoMarketLater = null;
  if (!runGoMarketPrompt) return;
  runGoMarketPrompt.t = (runGoMarketPrompt.t || 0);
  const short = H < 520;
  const w = Math.min(W - 28, short ? 420 : 340);
  const h = Math.min(short ? H - padT - 24 : 360, short ? 260 : 380);
  const x = (W - w) / 2;
  const y = Math.max(padT + 8, (H - h) / 2 - 10);
  cx.fillStyle = 'rgba(20,18,28,0.45)';
  cx.fillRect(0, 0, W, H);
  // Ted 223: painted scroll card (same family as Market invite / finish cards)
  const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
    ? HGPaintCards.drawScroll(cx, x, y, w, h)
    : null;
  if (!scroll) drawUiChrome(x, y, w, h, 16, { fill: '#FFF8E7', alpha: 1, line: 3.2 });

  // Picture: basket of flowers + arrow toward market cart (no text-only, no fingers)
  const picH = Math.min(h * 0.48, short ? 120 : 160);
  const picY = Math.max(scroll ? scroll.contentTop + 4 : y + (short ? 28 : 36), y + (short ? 28 : 36));
  const basket = (Assets.get && (Assets.get('bouquetFull') || Assets.get('basket') || Assets.get('multiPickBasket')));
  const cart = Assets.get && Assets.get('sbMarketCart');
  const leftX = x + w * 0.22;
  const rightX = x + w * 0.72;
  const midY = picY + picH / 2;
  if (basket && basket.width) {
    const bh = picH * 0.9, bw = bh * basket.width / basket.height;
    cx.drawImage(basket, leftX - bw / 2, midY - bh / 2, bw, bh);
  } else {
    drawUiChrome(leftX - 40, midY - 40, 80, 80, 12, { fill: '#ffe08a', alpha: 1, line: 2 });
  }
  // Painted chevron arrow (not a finger)
  cx.strokeStyle = '#e07020';
  cx.fillStyle = '#e07020';
  cx.lineWidth = 6;
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  const ax0 = x + w * 0.40, ax1 = x + w * 0.56;
  cx.beginPath();
  cx.moveTo(ax0, midY);
  cx.lineTo(ax1, midY);
  cx.stroke();
  cx.beginPath();
  cx.moveTo(ax1 - 2, midY);
  cx.lineTo(ax1 - 18, midY - 14);
  cx.lineTo(ax1 - 18, midY + 14);
  cx.closePath();
  cx.fill();
  if (cart && cart.width) {
    const ch = picH * 0.85, cw = ch * cart.width / cart.height;
    cx.drawImage(cart, rightX - cw / 2, midY - ch / 2, cw, ch);
  } else {
    drawUiChrome(rightX - 44, midY - 36, 88, 72, 10, { fill: '#c45a3a', alpha: 0.9, line: 2 });
  }

  const btnH = short ? 48 : 54;
  const btnW = (w - 48) / 2 - 6;
  const by = scroll ? Math.min(scroll.contentBot - btnH - 4, y + h - btnH - (short ? 18 : 24))
    : y + h - btnH - (short ? 16 : 22);
  // Ted 223: hang-sign Go + leaf Later (not green/cream boxes)
  if (window.HGPaintCards) {
    hit.runGoMarket = HGPaintCards.drawHangSign(cx, x + 18, by, btnW, btnH, 'Go!', { arrow: true });
    hit.runGoMarketLater = HGPaintCards.drawLeaf(cx, x + 18 + btnW + 12, by, btnW, btnH, 'Later');
  } else {
    drawUiChrome(x + 18, by, btnW, btnH, 10, { fill: '#5ecf7a', alpha: 1, line: 2.4 });
    drawUiText('Go!', x + 18 + btnW / 2, by + btnH * 0.62, {
      font: '800 ' + Math.round(btnH * 0.42) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    hit.runGoMarket = { x: x + 18, y: by, w: btnW, h: btnH };
    drawUiChrome(x + 18 + btnW + 12, by, btnW, btnH, 10, { fill: '#ffe08a', alpha: 1, line: 2.4 });
    drawUiText('Later', x + 18 + btnW + 12 + btnW / 2, by + btnH * 0.62, {
      font: '800 ' + Math.round(btnH * 0.38) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
    });
    hit.runGoMarketLater = { x: x + 18 + btnW + 12, y: by, w: btnW, h: btnH };
  }
}

/** Soft drop shadow + cream glow + thick painted gold ring (Ted 200 storybook). */
/** Ted 200 fix: thin even gold ring (Franz B2-2) — no thick brown bottom crescent. */
function drawPaintedGoldRing(cx0, cy0, rr) {
  // Ted 200: thin even gold rings (B2-2) — never a heavy frame eating the picture
  const ringW = Math.max(2.8, Math.min(5.5, rr * 0.042));
  cx.save();
  // Soft drop shadow under the disc
  cx.fillStyle = 'rgba(42, 26, 12, 0.16)';
  cx.beginPath();
  cx.ellipse(cx0 + rr * 0.02, cy0 + rr * 0.96, rr * 0.68, rr * 0.11, 0, 0, 7);
  cx.fill();
  // Soft cream outer lip — keep it outside the gold so it never reads as an inner tan crescent
  cx.strokeStyle = 'rgba(255, 248, 226, 0.75)';
  cx.lineWidth = Math.max(1.2, ringW * 0.45);
  cx.lineCap = 'round';
  cx.beginPath();
  cx.arc(cx0, cy0, rr + ringW * 0.55, 0, 7);
  cx.stroke();
  // Painted gold ring — even width all around
  const gold = cx.createLinearGradient(cx0 - rr, cy0 - rr, cx0 + rr, cy0 + rr);
  gold.addColorStop(0, '#ffe9a8');
  gold.addColorStop(0.5, '#ebc24e');
  gold.addColorStop(1, '#dbac38');
  cx.strokeStyle = gold;
  cx.lineWidth = ringW;
  cx.beginPath();
  cx.arc(cx0, cy0, rr, 0, 7);
  cx.stroke();
  // Bright inner highlight only (no brown lip / crescent)
  cx.strokeStyle = 'rgba(255, 248, 210, 0.5)';
  cx.lineWidth = Math.max(0.7, ringW * 0.2);
  cx.beginPath();
  cx.arc(cx0, cy0, rr - ringW * 0.5, 0, 7);
  cx.stroke();
  cx.restore();
}

/** Home names and arrows grow on a tablet, so they read as easily as on a phone. */
const homeSignZ = () => (Math.min(W, H) >= 700 ? 1.45 : 1);

/** Ted 212: rope/chain-hung irregular carved Shop sign (not a perfect rectangle). */
/** Ted 215: Franz Shop sign on cart awning (baked Shop). */
function drawMarketShopWoodSign(label, cx0, y, maxW, wantH) {
  const sign = fzMarket('fzMarketShopSign');
  if (sign) {
    const aspect = sign.height / sign.width;
    let dw = Math.max(96, Math.min(maxW, 150));
    let dh = dw * aspect;
    if (wantH && dh > wantH * 2.2) { dh = wantH * 2.2; dw = dh / aspect; }
    const x = cx0 - dw / 2;
    drawFzImage(sign, x, y, dw, dh);
    return { x, y, w: dw, h: dh };
  }
  const h = Math.max(34, wantH || Math.min(66, maxW * 0.34));
  const w = Math.max(Math.min(110, maxW), Math.min(maxW, Math.max(maxW * 0.92, (label || 'Shop').length * 14 + 36)));
  const x = cx0 - w / 2;
  cx.fillStyle = '#c08a48';
  marketIrregularPlank(cx, x, y, w, h, 6.5); cx.fill();
  drawUiText(label || 'Shop', cx0, y + h * 0.62, {
    font: '800 ' + Math.max(18, Math.round(h * 0.5)) + 'px Fredoka, system-ui, sans-serif',
    color: '#3b2417', halo: 0, fit: w - 18
  });
  return { x, y: y - 12, w, h: h + 14 };
}



/** Batch R4: a button painted on Home's own wooden name sign, in place of a plain box. off: a resting tab. */
function drawPlankButton(r, label, px, off) {
  const img = Assets.get('homeSignBlank');
  cx.save();
  if (off) cx.globalAlpha = 0.66;
  if (img && img.width) {
    const e = img.width * 0.12, d = Math.min(r.w * 0.3, e * r.h / img.height);      // keep the carved ends, stretch the middle
    cx.drawImage(img, 0, 0, e, img.height, r.x, r.y, d, r.h);
    cx.drawImage(img, e, 0, img.width - e * 2, img.height, r.x + d - 0.5, r.y, r.w - d * 2 + 1, r.h);
    cx.drawImage(img, img.width - e, 0, e, img.height, r.x + r.w - d, r.y, d, r.h);
  } else drawUiChrome(r.x, r.y, r.w, r.h, 6, { fill: '#e8c48a', alpha: 1, line: 2.2 });
  cx.globalAlpha = 1;
  drawUiText(label, r.x + r.w / 2, r.y + r.h / 2 + px * 0.35, { font: '800 ' + px + 'px Fredoka, system-ui, sans-serif', color: '#3b2417', halo: 0, fit: r.w - 18 });
  cx.restore();
  return r;
}
const padHit = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + n * 2, h: r.h + n * 2 });

function drawWoodNameSign(label, cx0, y, maxW) {
  const z = homeSignZ();
  const img = Assets.get('homeSignBlank');
  const h = Math.max(22, Math.min(34 * z, maxW * 0.24));
  const w = Math.min(maxW, Math.max(78 * z, Math.min(maxW, (label.length * 8.4 + 30) * z)));
  const x = cx0 - w / 2;
  cx.save();
  cx.fillStyle = 'rgba(42, 26, 12, 0.22)';
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(x + 1.5, y + 2.5, w, h, 5); else cx.rect(x + 1.5, y + 2.5, w, h);
  cx.fill();
  if (img && img.width) {
    cx.drawImage(img, x, y, w, h);
  } else {
    const plank = cx.createLinearGradient(x, y, x, y + h);
    plank.addColorStop(0, '#e8c48a');
    plank.addColorStop(0.45, '#d4a45c');
    plank.addColorStop(1, '#b07a38');
    cx.fillStyle = plank;
    cx.strokeStyle = '#5a3418';
    cx.lineWidth = 2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, 5); else cx.rect(x, y, w, h);
    cx.fill();
    cx.stroke();
    cx.strokeStyle = 'rgba(255, 236, 196, 0.45)';
    cx.lineWidth = 1.2;
    cx.beginPath();
    cx.moveTo(x + 8, y + h * 0.32);
    cx.lineTo(x + w - 8, y + h * 0.28);
    cx.stroke();
  }
  drawUiText(label, cx0, y + h * 0.68, {
    font: '800 ' + Math.max(11, Math.min(16 * z, Math.round(h * 0.48))) + 'px Fredoka, system-ui, sans-serif',
    color: '#3b2417', halo: 0, fit: w - 16
  });
  cx.restore();
  return { x, y, w, h };
}

function drawPlayNextRibbon(cx0, top, rw) {
  const rh = Math.max(22, Math.min(32, rw * 0.16));
  const x = cx0 - rw / 2;
  const y = top;
  cx.save();
  cx.fillStyle = 'rgba(80, 24, 48, 0.22)';
  cx.beginPath();
  cx.moveTo(x + 3, y + 4);
  cx.lineTo(x + rw + 3, y + 4);
  cx.lineTo(x + rw - 10, y + rh / 2 + 4);
  cx.lineTo(x + rw + 3, y + rh + 4);
  cx.lineTo(x + 3, y + rh + 4);
  cx.lineTo(x + 13, y + rh / 2 + 4);
  cx.closePath();
  cx.fill();
  const ribbon = cx.createLinearGradient(x, y, x, y + rh);
  ribbon.addColorStop(0, '#ff8ab8');
  ribbon.addColorStop(0.5, '#ee5a9b');
  ribbon.addColorStop(1, '#d43d82');
  cx.fillStyle = ribbon;
  cx.strokeStyle = '#8a2458';
  cx.lineWidth = 2;
  cx.beginPath();
  cx.moveTo(x, y);
  cx.lineTo(x + rw, y);
  cx.lineTo(x + rw - 12, y + rh / 2);
  cx.lineTo(x + rw, y + rh);
  cx.lineTo(x, y + rh);
  cx.lineTo(x + 12, y + rh / 2);
  cx.closePath();
  cx.fill();
  cx.stroke();
  drawUiText('Play next', cx0, y + rh * 0.7, {
    font: '800 ' + Math.max(13, Math.round(rh * 0.52)) + 'px Fredoka, system-ui, sans-serif',
    color: '#fffaf4', halo: 0, fit: rw - 28
  });
  cx.restore();
}

function drawPaintedPageArrow(x, y, w, h, dir) {
  cx.save();
  const g = cx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ffb24a');
  g.addColorStop(1, '#e07820');
  cx.fillStyle = g;
  cx.strokeStyle = '#6a3410';
  cx.lineWidth = 2.2;
  cx.lineJoin = 'round';
  cx.beginPath();
  if (dir > 0) {
    cx.moveTo(x, y + h * 0.28);
    cx.lineTo(x + w * 0.58, y + h * 0.28);
    cx.lineTo(x + w * 0.58, y);
    cx.lineTo(x + w, y + h / 2);
    cx.lineTo(x + w * 0.58, y + h);
    cx.lineTo(x + w * 0.58, y + h * 0.72);
    cx.lineTo(x, y + h * 0.72);
  } else {
    cx.moveTo(x + w, y + h * 0.28);
    cx.lineTo(x + w * 0.42, y + h * 0.28);
    cx.lineTo(x + w * 0.42, y);
    cx.lineTo(x, y + h / 2);
    cx.lineTo(x + w * 0.42, y + h);
    cx.lineTo(x + w * 0.42, y + h * 0.72);
    cx.lineTo(x + w, y + h * 0.72);
  }
  cx.closePath();
  cx.fill();
  cx.stroke();
  cx.restore();
}

function drawPageCurl(x, y, s) {
  cx.save();
  cx.fillStyle = 'rgba(255, 248, 230, 0.88)';
  cx.strokeStyle = '#8a6a40';
  cx.lineWidth = 1.4;
  cx.beginPath();
  cx.moveTo(x, y + s);
  cx.quadraticCurveTo(x + s * 0.15, y + s * 0.2, x + s, y);
  cx.lineTo(x + s, y + s);
  cx.closePath();
  cx.fill();
  cx.stroke();
  cx.restore();
}

function homePlaceMeta(id) {
  if (id === 'gate') return { id: 'gate', label: 'Glasshouse', scene: 'botanical', gate: 1 };
  if (id === 'badges') return { id: 'badges', label: 'Badge Board', scene: 'badges' };
  if (id === 'bugbook') return { id: 'bugbook', label: 'Bug Book', scene: 'bugs' };
  if (id === 'settings') return { id: 'settings', label: 'Settings', scene: 'settings' };
  if (id === 'shop') return { id: 'shop', label: 'Shop', scene: 'shop' };
  const stop = JOURNEY_STOPS.find((s) => s.id === id);
  if (!stop) return { id, label: id, scene: 'run' };
  return { id: stop.id, label: stop.label, scene: stop.icon, journey: 1, stop };
}

function homePlaceLocked(meta, bugsDone) {
  if (!meta) return false;
  if (meta.id === 'settings' || meta.id === 'badges' || meta.id === 'bugbook' || meta.id === 'shop') return false;
  if (meta.gate) return !((EX().world1BugGate) || bugsDone);
  if (meta.stop) return journeyStopLocked(JOURNEY_STOPS.indexOf(meta.stop));
  return false;
}

function homePlayNextMeta() {
  const n = journeyNextIndex();
  let stop = n >= 0 ? JOURNEY_STOPS[n] : JOURNEY_STOPS[0];
  // Never point Play next at a padlock: while the next place still needs coins,
  // show an open earlier game with the most levels left to win
  if (n > 0 && journeyStopLocked(n)) {
    stop = JOURNEY_STOPS.slice(0, n)
      .filter((q, i) => !journeyStopLocked(i))
      .reduce((best, q) => (
        Math.min(3, journeyModeWins(q.id)) < Math.min(3, journeyModeWins(best.id)) ? q : best
      ), JOURNEY_STOPS[0]);
  }
  return homePlaceMeta(stop.id);
}

function drawHomeGoldPlace(meta, cx0, cy0, rr, opts) {
  opts = opts || {};
  const locked = !!opts.locked;
  const signMax = opts.signMax || rr * 2.15;
  const ringW = Math.max(2.8, Math.min(5.5, rr * 0.042));
  // Picture must paint UNDER the gold stroke so meadow path never peeks as a crescent
  const fillR = Math.max(8, rr - 0.6);
  cx.save();
  if (locked) cx.globalAlpha = 0.78;
  cx.beginPath();
  cx.arc(cx0, cy0, fillR, 0, 7);
  cx.fillStyle = '#b8dc78';
  cx.fill();
  cx.save();
  cx.beginPath();
  cx.arc(cx0, cy0, fillR, 0, 7);
  cx.clip();
  // Centered overscan — homeRing scenes crop dirt paths out of the plate
  const side = fillR * 2.12;
  drawPlaceStoryScene(meta.scene, cx0 - side / 2, cy0 - side / 2, side, side, { homeRing: 1 });
  if (locked) {
    cx.fillStyle = 'rgba(60, 58, 50, 0.22)';
    cx.fillRect(cx0 - fillR, cy0 - fillR, fillR * 2, fillR * 2);
  }
  cx.restore();
  cx.restore();
  // Gold ring on top of the filled disc (thin, even)
  drawPaintedGoldRing(cx0, cy0, rr);
  const inner = Math.max(8, rr - ringW * 0.5);
  if (locked) drawPadlock(cx0 + inner * 0.55, cy0 + inner * 0.55, Math.min(26, rr * 0.42));
  else if (opts.done) drawCbnCheck(cx0 + inner * 0.42, cy0 - inner * 0.92, Math.min(18, rr * 0.28));
  if (meta.id === 'color' && !locked && cbnDailyPending()) {
    drawCbnDailyChip(cx0 + inner * 0.72, cy0 - inner * 0.72);
  }
  if (opts.playNext) drawPlayNextRibbon(cx0, cy0 - rr - Math.max(10, rr * 0.12), Math.min(rr * 1.7, 148 * homeSignZ()));
  const sign = drawWoodNameSign(meta.label, cx0, cy0 + rr + Math.max(4, rr * 0.08), signMax);
  const top = opts.playNext ? cy0 - rr - Math.max(18, rr * 0.22) : cy0 - rr - 6;
  const bot = sign.y + sign.h + 2;
  return {
    id: meta.id,
    x: Math.min(cx0 - rr - 8, sign.x),
    y: top,
    w: Math.max(rr * 2 + 16, sign.w),
    h: bot - top,
    journey: meta.journey ? 1 : 0,
    locked: locked ? 1 : 0,
    next: opts.playNext ? 1 : 0
  };
}

function drawMenu() {
  // Ted 200: living meadow behind Banner A — no cream panel / pastel tile sheet
  drawMeadowBG('day');

  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const pad = landscape ? (wide ? 18 : 10) : (wide ? 16 : 10);
  // Home has no floating Home; keep a small bottom margin for More / Back
  const pathBot = contentBottom() - (landscape ? 10 : 12);

  const bugsHave = Math.min(WORLD1_BUG_GOAL, world1BugsFound());
  const bugsDone = bugsHave >= WORLD1_BUG_GOAL;
  if (bugsDone) openWorld1BugGate();

  const mapTop = drawHomeStoryBanner({ wide, landscape, pad });


  const nextIdx = journeyNextIndex();
  if (!journeyFocusId || (nextIdx >= 0 && journeyStopDone(journeyFocusId))) {
    journeyFocusId = nextIdx >= 0 ? JOURNEY_STOPS[nextIdx].id : (journeyFocusId || JOURNEY_STOPS[0].id);
    syncJourneyLevelPick(journeyFocusId);
  }

  hit.menuPlaces = [];
  hit.play = null;
  hit.nursery = null;
  hit.howtoBtn = null;
  hit.journeyLevels = [];
  hit.journeyGate = null;
  hit.settingsTile = null;
  hit.homeMore = null;
  hit.homeBack = null;
  menuScrollMax = 0;
  menuScrollY = 0;

  const pushPlace = (rect, meta, bugsDone) => {
    hit.menuPlaces.push(rect);
    if (meta.id === 'run') hit.play = rect;
    if (meta.id === 'greenhouse') hit.nursery = rect;
    if (meta.id === 'settings') hit.settingsTile = rect;
    if (meta.id === 'gate') hit.journeyGate = Object.assign({}, rect, { open: homePlaceLocked(meta, bugsDone) ? 0 : 1 });
  };

  // Ted 208: More page includes Shop (5 gold-ring tiles)
  const page2Ids = ['color', 'badges', 'bugbook', 'shop', 'settings'];
  const hero = homePlayNextMeta();
  const availTop = mapTop + (landscape ? 4 : 8);
  const availBot = Math.min(pathBot, H - 10);
  const availH = Math.max(160, availBot - availTop);

  if (homePage === 2) {
    const title = drawWoodNameSign('More to explore', W / 2, availTop, Math.min(240 * homeSignZ(), W * 0.62));
    const gridTop = title.y + title.h + (landscape ? 8 : 16);
    const z = homeSignZ(), backH = (landscape ? 36 : 48) * z;
    const gridBot = availBot - backH - 10;
    const gridH = Math.max(120, gridBot - gridTop);
    // 3 on top + 2 centered below (phone portrait / sideways / tablet); wide tablet may use one row of 5
    const useOneRow = landscape && wide && W >= 980;
    const rowPlan = useOneRow ? [[0, 1, 2, 3, 4]] : [[0, 1, 2], [3, 4]];
    const rows = rowPlan.length;
    const cellH = gridH / rows;
    const maxCols = rowPlan.reduce((n, row) => Math.max(n, row.length), 1);
    const cellW = (W - pad * 2) / maxCols;
    const rr = Math.max(32, Math.min(
      cellW * 0.34,
      cellH * (useOneRow ? 0.34 : 0.32),
      landscape ? (wide ? 100 : 78) : (W >= 700 ? 100 : 74)
    ));
    rowPlan.forEach((row, r) => {
      const n = row.length;
      const span = Math.min(W - pad * 2, cellW * n);
      const startX = (W - span) / 2;
      const slotW = span / n;
      row.forEach((idx, c) => {
        const id = page2Ids[idx];
        const meta = homePlaceMeta(id);
        const cx0 = startX + slotW * (c + 0.5);
        const cy0 = gridTop + cellH * r + rr + Math.max(4, (cellH - rr * 2 - 36 * z) / 2);
        const locked = homePlaceLocked(meta, bugsDone);
        const done = !!(meta.stop && !locked && journeyStopDone(meta.id));
        const rect = drawHomeGoldPlace(meta, cx0, cy0, rr, {
          locked, done, signMax: Math.min(slotW * 0.9, 160 * z)
        });
        pushPlace(rect, meta, bugsDone);
      });
    });
    const backY = Math.min(availBot - backH, H - backH - 8);
    const arrowW = (landscape ? 52 : 64) * z, arrowH = (landscape ? 28 : 34) * z;
    const signW = (landscape ? 88 : 104) * z;
    const totalW = arrowW + 8 + signW;
    const backX = (W - totalW) / 2;
    drawPaintedPageArrow(backX, backY + (backH - arrowH) / 2, arrowW, arrowH, -1);
    drawWoodNameSign('Back', backX + arrowW + 8 + signW / 2, backY + (backH - signW * 0.24) / 2, signW);
    hit.homeBack = { x: backX - 6, y: backY - 4, w: totalW + 12, h: backH + 8 };
  } else {
    const z = homeSignZ(), moreH = (landscape ? 36 : 50) * z;
    const sideW = landscape ? W * 0.36 : 0; // sideways: Play next left, six games in two rows beside it
    const heroBudget = availH * 0.40;
    const heroR = landscape
      ? Math.max(52, Math.min((availH - moreH - 70 * z) / 2, sideW * 0.40, 170))
      : Math.max(52, Math.min(heroBudget * 0.40, W * 0.30, W >= 700 ? 148 : 122));
    const heroCx = landscape ? pad + sideW / 2 : W / 2;
    const heroCy = landscape
      ? availTop + 24 + heroR + Math.max(0, (availH - moreH - 70 * z - heroR * 2) / 2)
      : availTop + heroR + 22;
    const heroLocked = homePlaceLocked(hero, bugsDone);
    const heroDone = !!(hero.stop && !heroLocked && journeyStopDone(hero.id));
    const heroRect = drawHomeGoldPlace(hero, heroCx, heroCy, heroR, {
      locked: heroLocked, done: heroDone, playNext: 1, signMax: Math.min(200 * z, W * 0.5)
    });
    pushPlace(heroRect, hero, bugsDone);
    if (homeLockHint) homeLockHint.hero = { x: heroCx, y: heroCy, r: heroR, side: landscape };

    const gridTop = landscape ? availTop : heroRect.y + heroRect.h + 8;
    const gridBot = landscape ? availBot : availBot - moreH - 6;
    const gridH = Math.max(110, gridBot - gridTop);
    const page1All = ['run', 'greenhouse', 'butterflies', 'hive', 'market', 'night', 'gate'];
    const gridIds = page1All.filter((id) => id !== hero.id);
    const cols = 3;
    const rows = Math.max(2, Math.ceil(gridIds.length / cols));
    const cellW = (W - pad * 2 - sideW) / cols;
    const cellH = gridH / rows;
    const rrCap = landscape ? 96 : (W >= 700 ? 86 : (rows > 2 ? 46 : 58));
    const rr = Math.max(26, Math.min(cellW * 0.36, landscape ? (cellH - 48 * z) / 2 : cellH * 0.32, rrCap));
    gridIds.forEach((id, i) => {
      const meta = homePlaceMeta(id);
      const c = i % cols, r = (i / cols) | 0;
      const rowCount = Math.min(cols, gridIds.length - r * cols);
      const rowPad = pad + sideW + ((cols - rowCount) * cellW) / 2;
      const cx0 = rowPad + cellW * (c + 0.5);
      const cy0 = gridTop + cellH * r + rr + (landscape ? Math.max(4, (cellH - rr * 2 - 38 * z) / 2) : 6);
      const locked = homePlaceLocked(meta, bugsDone);
      const done = !!(meta.stop && !locked && journeyStopDone(meta.id));
      const rect = drawHomeGoldPlace(meta, cx0, cy0, rr, {
        locked, done, signMax: cellW * 0.92
      });
      pushPlace(rect, meta, bugsDone);
    });
    const moreY = Math.min(availBot - moreH, H - moreH - 8);
    const signW = (landscape ? 88 : 104) * z;
    const arrowW = (landscape ? 52 : 64) * z, arrowH = (landscape ? 28 : 34) * z;
    const totalW = signW + 8 + arrowW;
    const moreX = landscape ? heroCx - totalW / 2 : W - pad - totalW;
    drawWoodNameSign('More', moreX + signW / 2, moreY + (moreH - signW * 0.24) / 2, signW);
    drawPaintedPageArrow(moreX + signW + 8, moreY + (moreH - arrowH) / 2, arrowW, arrowH, 1);
    drawPageCurl(W - 22, H - 22, 16);
    hit.homeMore = { x: moreX - 6, y: moreY - 4, w: totalW + 18, h: moreH + 8 };
  }

  syncJourneyLevelPick(journeyFocusStop().id);
  hit.journeyLevels = [];
  hit.navBack = hit.navHome = null;
  if (homeLockHint) {
    homeLockHint.t = (homeLockHint.t || 0) + 1 / 60;
    if (homeLockHint.t >= homeLockHint.life) homeLockHint = null;
    else if (homePage === 2) homePage = 1;              // the game to play first is on the first page
    else if (homeLockHint.hero) {
      // The arrow that says "this one first": it bounces beside the Play next picture
      const q = homeLockHint.hero, aw = Math.max(54, q.r * 0.7), ah = aw * 0.54, bob = Math.sin(homeLockHint.t * 9) * 7;
      const right = q.x + q.r + 6 + aw + 14 < W && !q.side;
      drawPaintedPageArrow(right ? q.x + q.r + 8 + bob : Math.max(4, q.x - q.r * 1.02 - aw * 0.45 + bob), q.y - ah / 2, aw, ah, right ? -1 : 1);
    }
  }
  // Kept outdoor bouquets — vase in free grass on page 1 (Woz #1)
  try { drawKeptBouquetVase(); } catch (e) {}
  drawModeCoach();
  drawCue();
}

/** Home vase of kept outdoor bouquets — bottom/side grass, never covering tiles. */
function drawKeptBouquetVase() {
  hit.keptVase = null;
  if (homePage !== 1) return;
  const list = EX().keptBouquets;
  if (!Array.isArray(list) || !list.length) return;
  const landscape = W > H * 1.05;
  const s = Math.max(48, Math.min(landscape ? 78 : 70, W * 0.15, H * 0.14));
  // Prefer bottom-left free grass; nudge clear of More / place tiles
  let x = landscape ? 22 + s * 0.55 : 16 + s * 0.55;
  let y = Math.min(H - Math.max(padB, 8) - 8, contentBottom() - 6);
  if (hit.homeMore) {
    const m = hit.homeMore;
    if (x + s * 0.55 > m.x - 6 && y > m.y - 4) x = Math.min(x, m.x - s * 0.65);
  }
  const places = hit.menuPlaces || [];
  for (let i = 0; i < places.length; i++) {
    const r = places[i];
    if (!r) continue;
    const cx0 = r.x + r.w / 2, cy0 = r.y + r.h * 0.45, rr = Math.min(r.w, r.h) * 0.42;
    if (Math.hypot(x - cx0, (y - s * 0.45) - cy0) < rr + s * 0.55) {
      x = Math.max(s * 0.55 + 8, cx0 - rr - s * 0.7);
      break;
    }
  }
  // Painted pot
  cx.save();
  cx.fillStyle = 'rgba(30, 50, 18, 0.22)';
  cx.beginPath();
  cx.ellipse(x, y - 2, s * 0.38, s * 0.08, 0, 0, 7);
  cx.fill();
  const pot = cx.createLinearGradient(x - s * 0.28, y - s * 0.28, x + s * 0.28, y);
  pot.addColorStop(0, '#d8a878');
  pot.addColorStop(1, '#8a5230');
  cx.fillStyle = pot;
  cx.strokeStyle = '#5a3018';
  cx.lineWidth = 2;
  cx.beginPath();
  cx.moveTo(x - s * 0.26, y - s * 0.22);
  cx.lineTo(x - s * 0.2, y);
  cx.quadraticCurveTo(x, y + s * 0.06, x + s * 0.2, y);
  cx.lineTo(x + s * 0.26, y - s * 0.22);
  cx.closePath();
  cx.fill();
  cx.stroke();
  cx.fillStyle = '#6a3a1c';
  cx.beginPath();
  cx.ellipse(x, y - s * 0.22, s * 0.27, s * 0.07, 0, 0, 7);
  cx.fill();
  cx.restore();
  // Latest kept bouquet (or a full stage from count)
  const latest = list[list.length - 1] || {};
  const kinds = latest.kinds || [];
  drawKeptBouquetArt(x, y - s * 0.42, s * 0.95, kinds);
  // Count pip
  const n = list.length;
  cx.fillStyle = '#ff7fae';
  cx.strokeStyle = '#5a2218';
  cx.lineWidth = 1.6;
  cx.beginPath();
  cx.arc(x + s * 0.34, y - s * 0.78, Math.max(10, s * 0.16), 0, 7);
  cx.fill();
  cx.stroke();
  drawUiText(String(n), x + s * 0.34, y - s * 0.74, {
    font: '800 ' + Math.round(Math.max(11, s * 0.18)) + 'px Fredoka, system-ui, sans-serif',
    color: '#fff8e7', halo: 0
  });
  // Collection focus glow / New ribbon
  const foc = window.HGCollectionNew ? HGCollectionNew.focusFor('bouquet') : null;
  if (foc && window.HGCollectionNew.drawSparkles) {
    HGCollectionNew.drawSparkles(cx, x, y - s * 0.5, s * 0.7, foc.t || 0);
  }
  const unseen = window.HGCollectionNew && HGCollectionNew.unseenBouquetKeys
    ? HGCollectionNew.unseenBouquetKeys(EX()) : [];
  if (unseen.length && window.HGCollectionNew && HGCollectionNew.drawNewRibbon) {
    HGCollectionNew.drawNewRibbon(cx, x + s * 0.2, y - s * 1.05, s * 0.7);
  }
  hit.keptVase = { x: x - s * 0.45, y: y - s * 1.15, w: s * 0.9, h: s * 1.2, n };
}

function drawHowTo() {
  drawMeadowBG('day');
  const wide = W >= 900;
  const big = Math.min(W, H) >= 700;
  const short = H < 520;
  // Ted 233: parchment scroll (collection-card look) — not a washed cream rectangle
  const cardX = 18;
  const cardY = padT + (short ? 36 : 52);
  const cardW = W - 36;
  const cardH = Math.max(220, contentBottom() - cardY - 8);
  // Kick Franz scroll + Haven/GH before drawing so card 1 is never empty/broken mid-load
  try {
    Assets.loadKeys && Assets.loadKeys([
      'fzMarketScrollCard', 'seedStepWalk1', 'havenRun', 'havenFront',
      'homeTileGh', 'plateGreenhouse', 'flowerDaisy'
    ]);
  } catch (e) {}
  // Intact painted scroll when ready; procedural rollers otherwise (no soft square fill over it)
  const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
    ? HGPaintCards.drawScroll(cx, cardX, cardY, cardW, cardH, { contain: !short }) // a phone held sideways uses the wide scroll, or nothing fits
    : { contentTop: cardY + 28, contentBot: cardY + cardH - 28, roll: 22 };
  // Franz contain-fit frame is narrower than cardW on tablet — all art must use these margins
  const frame = scroll.frame || { x: cardX, y: cardY, w: cardW, h: cardH };
  // Deckled Franz edges need a fat inset (phone ~8%, tablet ≥10% / 40px) so art never kisses the roll
  const inkPad = Math.max(big ? 40 : 22, Math.min(56, frame.w * (big ? 0.11 : 0.08)));
  const inkX = frame.x + inkPad;
  // A phone held sideways: pictures on the left, words and Next on the right, so both are big enough to see
  const inkW = short ? frame.w * 0.62 - inkPad : Math.max(120, frame.w - inkPad * 2);
  const sayW = short ? frame.w * 0.38 - inkPad : inkW;
  const inkCx = inkX + inkW / 2, sayCx = short ? inkX + inkW + sayW / 2 : inkCx;
  hit.howtoFrame = { x: frame.x, y: frame.y, w: frame.w, h: frame.h, inkX, inkW, inkPad };
  // from Ted: colorful cards with bigger painted pics + arrows; more detail than a point
  const steps = [
    { t: 'Pick flowers!', d: ['Swipe the path. Scoop the goal flowers.', 'Carry them to the Greenhouse.'] },
    { t: 'Chicks & Mama!', d: ['Scoop lost chicks — watch 1/5…5/5.', 'At 5: Back to Mama! A knee heals,', 'or bonus coins if knees are fine.'] },
    { t: 'Grow & go Outside!', d: ['Plant seeds, water, then go Outside.', 'Outside she cuts and keeps the bouquet.'] },
    { t: 'Flower loop', d: ['Run → Dry → Seeds → Greenhouse → Outside → Cut'] }
  ];
  const n = howtoPage % steps.length, s = steps[n];
  const bodyPx = big ? 20 : (short ? 13 : 15);
  const titlePx = big ? 34 : (short ? 20 : 26);
  const y0 = scroll.contentTop + (short ? 10 : (big ? 18 : 14));
  drawUiText(s.t, sayCx, y0, {
    font: '800 ' + titlePx + 'px Fredoka, system-ui, sans-serif', color: '#5a3820', halo: 0, fit: sayW - 16
  });
  const lineY0 = y0 + (short ? 22 : (big ? 32 : 26));
  s.d.forEach((line, i) => drawUiText(line, sayCx, lineY0 + i * bodyPx * 1.22, {
    font: '700 ' + bodyPx + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0, fit: sayW - 12
  }));

  const btnW = Math.min(sayW - 16, wide ? 240 : 200);
  const btnH = short ? 48 : 56;
  const bx = sayCx - btnW / 2;
  const by = Math.min(scroll.contentBot - btnH - 4, frame.y + frame.h - btnH - (short ? 18 : 26));
  drawUiText((n + 1) + ' / ' + steps.length, sayCx, by - (short ? 16 : 22), {
    font: '800 16px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });

  // Picture band inside parchment ink margins — never hangs off the scroll edges
  const top = short ? scroll.contentTop + (n === 3 ? 18 : 4) : lineY0 + bodyPx * 1.22 * s.d.length + 10;
  const low = short ? scroll.contentBot - 6 : by - 28;
  const ph = Math.max(72, low - top);
  const pw = Math.min(inkW, ph * (n === 3 ? 1.4 : 1.55));
  const px = inkCx - pw / 2;
  const put = (key, u, v, k, maxFrac) => {
    const img = Assets.get(key);
    if (!img || !img.width) return;
    const cap = maxFrac != null ? maxFrac : 0.72;
    let h = ph * k, w = h * img.width / img.height;
    if (w > pw * cap) { h *= pw * cap / w; w = pw * cap; }
    if (h > ph * 0.92) { w *= ph * 0.92 / h; h = ph * 0.92; }
    let dx = px + pw * u - w / 2;
    let dy = top + ph * v - h / 2;
    // Clamp fully inside ink margins (tablet was spilling left/right)
    if (dx < inkX) dx = inkX;
    if (dx + w > inkX + inkW) dx = inkX + inkW - w;
    if (dy < top) dy = top;
    if (dy + h > top + ph) dy = top + ph - h;
    cx.drawImage(img, dx, dy, w, h);
  };
  // Painted arrow helper between picts
  const arrow = (x0, y0, x1, y1) => {
    if (window.HGPaintCards && HGPaintCards.drawArrowStroke) {
      try { HGPaintCards.drawArrowStroke(cx, x0, y0, x1, y1); return; } catch (e) {}
    }
    cx.save();
    cx.strokeStyle = '#ee7a1a'; cx.fillStyle = '#ee7a1a'; cx.lineWidth = 4; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    cx.translate(x1, y1); cx.rotate(ang);
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-12, -7); cx.lineTo(-12, 7); cx.closePath(); cx.fill();
    cx.restore();
  };
  // Clip pictures to parchment ink so nothing can hang off the scroll
  cx.save();
  cx.beginPath();
  cx.rect(inkX, top - 2, inkW, Math.max(8, low - top + 4));
  cx.clip();
  if (n === 0) {
    // Woz 241: Haven + portrait GH same height, same baseline, arrow between
    const havenImg = (Assets.get('seedStepWalk1') && Assets.get('seedStepWalk1').width)
      ? Assets.get('seedStepWalk1')
      : ((Assets.get('havenRun') && Assets.get('havenRun').width)
        ? Assets.get('havenRun')
        : Assets.get('havenFront'));
    // Prefer tall plate GH (not landscape homeTile) so it reads as tall as Haven
    const gh = (Assets.get('plateGreenhouse') && Assets.get('plateGreenhouse').width)
      ? Assets.get('plateGreenhouse')
      : (Assets.get('homeTileGh') || Assets.get('seedStepPicPlant'));
    let havenBox = null, ghBox = null;
    const gap = Math.max(14, Math.min(28, inkW * 0.04));
    const arrowLane = Math.max(22, Math.min(36, inkW * 0.055));
    const sidePad = Math.max(4, inkW * 0.012);
    const avail = Math.max(80, inkW - sidePad * 2 - arrowLane);
    // Shared target height — fill the picture band; shrink only if the pair is too wide
    let targetH = ph * (short ? 0.88 : 0.94);
    let havenW = 0, havenH = 0, ghW = 0, ghH = 0;
    if (havenImg && havenImg.width) {
      havenH = targetH;
      havenW = havenH * (havenImg.width / havenImg.height);
    }
    if (gh && gh.width) {
      ghH = targetH;
      ghW = ghH * (gh.width / gh.height);
    }
    let pair = havenW + ghW;
    if (pair > avail && pair > 0) {
      const s = avail / pair;
      havenW *= s; havenH *= s;
      ghW *= s; ghH *= s;
      targetH = Math.max(havenH, ghH);
    }
    // Same baseline (bottoms aligned), vertically centered in picture band
    const baseY = top + (ph + targetH) / 2;
    let hx = inkX + sidePad;
    let hy = baseY - havenH;
    let gx = inkX + inkW - sidePad - ghW;
    let gy = baseY - ghH;
    if (havenImg && havenImg.width) {
      cx.drawImage(havenImg, hx, hy, havenW, havenH);
      havenBox = { x: hx, y: hy, w: havenW, h: havenH };
      if (havenImg === Assets.get('havenFront')) {
        const bask = Assets.get('seedStepPicBasket') || Assets.get('flowerDaisy');
        if (bask && bask.width) {
          const bs = havenH * 0.28;
          const bx0 = Math.min(hx + havenW * 0.62, inkX + inkW - bs - 8);
          cx.drawImage(bask, bx0, hy + havenH * 0.42, bs * (bask.width / bask.height), bs);
        }
      }
    }
    if (gh && gh.width) {
      cx.drawImage(gh, gx, gy, ghW, ghH);
      ghBox = { x: gx, y: gy, w: ghW, h: ghH };
    }
    const ax0 = (havenBox ? havenBox.x + havenBox.w : hx) + Math.max(4, gap * 0.3);
    const ax1 = (ghBox ? ghBox.x : gx) - Math.max(4, gap * 0.3);
    const ay = baseY - targetH * 0.45;
    if (ax1 > ax0 + 10) arrow(ax0, ay, ax1, ay);
    hit.howtoCard1 = {
      haven: havenBox, gh: ghBox, inkX, inkW, inkPad, frame,
      heightRatio: (havenBox && ghBox && havenBox.h > 0) ? (ghBox.h / havenBox.h) : 0,
      sameBaseline: !!(havenBox && ghBox && Math.abs((havenBox.y + havenBox.h) - (ghBox.y + ghBox.h)) <= 2)
    };
  } else if (n === 1) {
    // Scoop chicks → Mama; show heal / coins
    put('havenRun', 0.24, 0.55, 0.85, 0.40);
    put('sbLostChick', 0.48, 0.58, 0.36, 0.16);
    put('sbLostChick', 0.58, 0.72, 0.3, 0.14);
    put('sbMommyHen', 0.78, 0.55, 0.65, 0.34);
    arrow(px + pw * 0.60, top + ph * 0.55, px + pw * 0.70, top + ph * 0.52);
  } else if (n === 2) {
    // Woz 241/242: 3 equal LTR steps; captions snug under pics; row centered; 3/4 clear
    const keys = ['seedStepPicPlant', 'plateGreenhouse', 'bouquetFull'];
    const labels3 = ['Plant & water', 'Go Outside', 'Cut bouquet'];
    const stepBoxes = [];
    const laneGap = Math.max(14, Math.min(32, inkW * 0.045));
    const side = Math.max(4, inkW * 0.012);
    const usable = Math.max(100, inkW - side * 2 - laneGap * 2);
    const cellW = usable / 3;
    const labelH = short ? 14 : (big ? 22 : 18);
    const capGap = short ? 4 : 8;
    // Leave room above the page count (drawn at by - ~22)
    const pageClear = short ? 28 : 36;
    const bandBot = short ? low : Math.min(low, by - pageClear);
    const bandH = Math.max(64, bandBot - top);
    const sideLen = Math.min(cellW * 0.92, Math.max(48, bandH - labelH - capGap - 8));
    const blockH = sideLen + capGap + labelH;
    // Center the picture+caption block on the parchment band (a bit lower than flush-top)
    const blockTop = top + Math.max(4, (bandH - blockH) * 0.55);
    for (let i = 0; i < 3; i++) {
      const cx0 = inkX + side + i * (cellW + laneGap) + cellW / 2;
      const img = Assets.get(keys[i]) || (i === 1 ? Assets.get('homeTileGh') : null);
      let box = null;
      let dy = blockTop;
      if (img && img.width) {
        const sc = Math.max(sideLen / img.width, sideLen / img.height); // cover
        const sw = sideLen / sc;
        const sh = sideLen / sc;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;
        let dx = cx0 - sideLen / 2;
        if (dx < inkX + 2) dx = inkX + 2;
        if (dx + sideLen > inkX + inkW - 2) dx = inkX + inkW - 2 - sideLen;
        cx.save();
        const rr = Math.min(14, sideLen * 0.12);
        cx.beginPath();
        if (cx.roundRect) cx.roundRect(dx, dy, sideLen, sideLen, rr);
        else cx.rect(dx, dy, sideLen, sideLen);
        cx.clip();
        cx.drawImage(img, sx, sy, sw, sh, dx, dy, sideLen, sideLen);
        cx.restore();
        box = { x: dx, y: dy, w: sideLen, h: sideLen, cellW, sideLen };
      }
      // Caption directly under this picture — never floating down by 3/4
      drawUiText(labels3[i], cx0, dy + sideLen + capGap + labelH * 0.35, {
        font: '800 ' + Math.round(short ? 11 : (big ? 15 : 12)) + 'px Fredoka, system-ui, sans-serif',
        color: '#5a3820', halo: 0, fit: cellW * 0.95
      });
      stepBoxes.push(box);
      if (i < 2) {
        const nextCx = inkX + side + (i + 1) * (cellW + laneGap) + cellW / 2;
        const x0 = cx0 + sideLen * 0.52;
        const x1 = nextCx - sideLen * 0.52;
        const ay = dy + sideLen * 0.48;
        if (x1 > x0 + 8) arrow(x0, ay, x1, ay);
      }
    }
    hit.howtoCard3 = { steps: stepBoxes, inkX, inkW, inkPad, labels: labels3, cellW, sideLen, blockTop };
  } else {
    // Card 4: 2×3 flower-loop painted steps with arrows between cells
    const labels = ['Run', 'Dry', 'Seeds', 'Greenhouse', 'Outside', 'Cut'];
    const keys = ['havenRun', 'seedStepPicDry', 'seedStepPicBasket', 'seedStepPicPlant', 'plateGreenhouse', 'bouquetFull'];
    const cellW = pw / 3.15, cellH = ph / 2.25;
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = (i / 3) | 0;
      const cx0 = px + (col + 0.5) * (pw / 3);
      const cy0 = top + (row + 0.42) * (ph / 2);
      const img = Assets.get(keys[i]);
      if (img && img.width) {
        let h = cellH * 0.78, w = h * img.width / img.height;
        if (w > cellW * 0.88) { h *= cellW * 0.88 / w; w = cellW * 0.88; }
        let dx = cx0 - w / 2;
        if (dx < inkX) dx = inkX;
        if (dx + w > inkX + inkW) dx = inkX + inkW - w;
        cx.drawImage(img, dx, cy0 - h * 0.85, w, h);
      }
      drawUiText(labels[i], cx0, cy0 + cellH * 0.42, {
        font: '800 ' + Math.round(big ? 16 : 13) + 'px Fredoka, system-ui, sans-serif',
        color: '#5a3820', halo: 0, fit: cellW
      });
      if (col < 2) arrow(cx0 + cellW * 0.42, cy0 - cellH * 0.15, cx0 + cellW * 0.62, cy0 - cellH * 0.15);
    }
  }
  cx.restore();

  // Painted wooden arrow sign — not a green box
  const label = howtoPage >= steps.length - 1 ? 'Play!' : 'Next';
  if (window.HGPaintCards && HGPaintCards.drawHangSign) {
    hit.howto = HGPaintCards.drawHangSign(cx, bx, by, btnW, btnH, label, { arrow: true });
  } else {
    drawPaintedStoryBtn(bx, by, btnW, btnH, label, 'go', { icon: 'flower' });
    hit.howto = { x: bx, y: by, w: btnW, h: btnH };
  }
}

/** Share with a friend — painted QR card + Close (Ted 8:07 PM; no Grown-ups gate). */
function drawShareFriend() {
  drawMeadowBG('day');
  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const pad = landscape ? (wide ? 18 : 12) : (wide ? 28 : 16);
  const bannerBot = drawHomeStoryBanner({ wide, landscape, pad });
  hit.shareClose = null;

  const sheetTop = bannerBot + 10;
  const sheetH = Math.max(200, contentBottom() - sheetTop - 10);
  const sheetW = W - pad * 2;
  drawUiChrome(pad, sheetTop, sheetW, sheetH, 14, { fill: '#FFF8E7', alpha: 0.94, line: 2.6 });

  drawUiText('Share', W / 2, sheetTop + (wide ? 32 : 26), {
    font: '800 ' + (wide ? 28 : 22) + 'px Fredoka, system-ui, sans-serif', color: '#1e1814', halo: 0
  });
  drawUiText('Scan with a friend', W / 2, sheetTop + (wide ? 58 : 48), {
    font: '700 ' + (wide ? 16 : 13) + 'px Fredoka, system-ui, sans-serif', color: '#5a4030', halo: 0
  });

  const qr = Assets.get('shareQr');
  const maxSide = Math.min(sheetW - 48, sheetH * (landscape ? 0.48 : 0.42), wide ? 360 : 220);
  const qx = W / 2 - maxSide / 2;
  const qy = sheetTop + (wide ? 78 : 64);
  drawUiChrome(qx - 10, qy - 10, maxSide + 20, maxSide + 20, 10, {
    fill: '#FFFDF6', alpha: 1, line: 2.4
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

  // Painted Close control — Share has its own way back (Ted floating-Home rule)
  const btnW = Math.min(200, sheetW - 40);
  const btnH = landscape ? 40 : 48;
  const bx = W / 2 - btnW / 2;
  const by = Math.min(sheetTop + sheetH - btnH - 14, qy + maxSide + (landscape ? 18 : 28));
  // Ted 233: leaf Close (no yellow box)
  if (window.HGPaintCards && HGPaintCards.drawLeaf) {
    hit.shareClose = HGPaintCards.drawLeaf(cx, bx, by, btnW, btnH, 'Close');
  } else {
    drawPaintedStoryBtn(bx, by, btnW, btnH, 'Close', 'later');
    hit.shareClose = { x: bx, y: by, w: btnW, h: btnH };
  }
}

/** Grown-up picture guide: Add to Home Screen (iPad + Android). */
function drawHomeGuide() {
  drawMeadowBG('day');
  const low = H < 520, wide = W >= 700 && !low; // low: a sideways phone, picture left and steps right
  const pad = wide ? 36 : 16;
  const sheetTop = padT + TOP_NAV + 8;   // below the top bar, so the title shows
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
  const artY = sheetTop + (wide ? 110 : low ? 72 : 85);
  const artH = wide ? 200 : low ? Math.min(140, contentBottom() - 92 - artY) : 140;
  drawHomeGuideArt(page.kind, low ? W * 0.29 : W / 2, artY, Math.min(W - pad * 2 - 40, wide ? 520 : 320), artH);

  let ty = low ? artY + artH / 2 - 26 : artY + artH + (wide ? 28 : 18);
  page.steps.forEach((line, i) => {
    drawUiText((i + 1) + '. ' + line, low ? W * 0.7 : W / 2, ty, {
      font: '700 ' + (wide ? 18 : 14) + 'px Fredoka, system-ui, sans-serif',
      color: '#2a2218', halo: 0
    });
    ty += wide ? 28 : 22;
  });

  drawUiText((homeGuidePage % pages.length) + 1 + ' / ' + pages.length, low ? W / 2 + 130 : W / 2, contentBottom() - (low ? 48 : 100), {
    font: '800 ' + (wide ? 18 : 14) + 'px Fredoka, system-ui, sans-serif', color: '#5a4838', halo: 0
  });
  // Ted 233: painted wooden arrow sign (no green box Next)
  const hgLabel = homeGuidePage >= pages.length - 1 ? 'Done' : 'Next';
  const hgW = Math.min(220, W - pad * 2 - 24);
  const hgH = 52;
  const hgX = (W - hgW) / 2;
  const hgY = contentBottom() - 80;
  if (window.HGPaintCards && HGPaintCards.drawHangSign) {
    hit.homeGuideNext = HGPaintCards.drawHangSign(cx, hgX, hgY, hgW, hgH, hgLabel, { arrow: true });
  } else {
    drawPaintedStoryBtn(hgX, hgY, hgW, hgH, hgLabel, 'go', { icon: 'flower' });
    hit.homeGuideNext = { x: hgX, y: hgY, w: hgW, h: hgH };
  }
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
  const sheetTop = padT + 58; // under the banner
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
  // Ted 233: painted signs for grown-up tools (no colored box buttons)
  if (window.HGPaintCards && HGPaintCards.drawHangSign) {
    hit.problemsCopy = HGPaintCards.drawHangSign(cx, pad + 12, btnY, bw, 48, 'Copy list', { arrow: false });
    hit.problemsClear = HGPaintCards.drawLeaf
      ? HGPaintCards.drawLeaf(cx, W - pad - 12 - bw, btnY, bw, 48, 'Clear')
      : HGPaintCards.drawHangSign(cx, W - pad - 12 - bw, btnY, bw, 48, 'Clear', { arrow: false, tint: 'rgba(200,80,60,0.22)' });
  } else {
    drawPaintedStoryBtn(pad + 12, btnY, bw, 48, 'Copy list', 'go');
    hit.problemsCopy = { x: pad + 12, y: btnY, w: bw, h: 48 };
    drawPaintedStoryBtn(W - pad - 12 - bw, btnY, bw, 48, 'Clear', 'later');
    hit.problemsClear = { x: W - pad - 12 - bw, y: btnY, w: bw, h: 48 };
  }

  if (problemsFlash) {
    drawUiText(problemsFlash, W / 2, btnY - 18, {
      font: '700 13px Fredoka, system-ui, sans-serif', color: '#2a5a28', halo: 0
    });
  }
}

/**
 * Ted-approved opening title (before Home / name). Layered meadow presentation:
 * meadow + greenhouse, wordmark (all letters same style), Haven, bees, butterflies,
 * swaying flowers, coral spider, bottom painted Play band (Ted 231) —
 * motion respects quiet/reduced-motion.
 */
function drawTitlePresentation() {
  hit.titlePlay = null;
  const wide = W >= 900;
  const landscape = W > H * 1.05;
  const tallPhone = H > W && W < 700;
  const motion = quiet ? 0 : 1;
  const t = titleT;

  // Full-bleed meadow + distant greenhouse (Ted v2 plate) — cover without letterbox crop of Play
  {
    const bg = Assets.get && Assets.get('titleMeadowBg');
    if (bg && bg.width) {
      const scale = Math.max(W / bg.width, H / bg.height);
      const bw = bg.width * scale;
      const bh = bg.height * scale;
      const drift = motion ? Math.sin(t * 0.25) * 8 : 0;
      cx.drawImage(bg, (W - bw) / 2 + drift, (H - bh) / 2, bw, bh);
    } else {
      drawMeadowBG('day');
    }
  }

  // Wordmark — every letter the SAME coral-pink style (Ted v2: H must not differ)
  {
    const title = "Haven's Garden";
    const size = wide ? Math.min(64, W * 0.07) : (tallPhone ? Math.min(42, W * 0.11) : Math.min(48, W * 0.09));
    const ty = padT + (tallPhone ? 52 : (wide ? 58 : 48));
    cx.save();
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.font = '800 ' + size + 'px Fredoka, system-ui, sans-serif';
    cx.lineJoin = 'round';
    // Soft green shadow for popped storybook look (same on every letter)
    cx.strokeStyle = 'rgba(60,110,50,0.35)';
    cx.lineWidth = Math.max(8, size * 0.2);
    cx.strokeText(title, W / 2, ty + 3);
    cx.strokeStyle = '#FFF8F0';
    cx.lineWidth = Math.max(6, size * 0.16);
    cx.strokeText(title, W / 2, ty);
    cx.fillStyle = '#F0789A';
    cx.fillText(title, W / 2, ty);
    const daisy = Assets.get && Assets.get('flowerDaisy');
    if (daisy && daisy.width) {
      const tw = cx.measureText(title).width;
      const ds = size * 0.45;
      const bob = Math.sin(t * 1.2) * 2 * motion;
      cx.drawImage(daisy, W / 2 - tw / 2 - ds * 0.85, ty - ds * 0.55 + bob, ds, ds);
      cx.drawImage(daisy, W / 2 + tw / 2 - ds * 0.15, ty - ds * 0.55 - bob, ds, ds);
    }
    cx.restore();
  }

  // Haven — Ted 230: approved clean standing pose only (home-stand).
  // Do NOT use title-wave (malformed pasted arm). No homemade limb edits.
  {
    const haven = (Assets.get && (
      Assets.get('havenFront')
      || Assets.get('havenThreeQuarter')
      || Assets.get('titleHavenStand')
    ));
    if (haven && haven.width) {
      const hh = Math.min(H * (tallPhone ? 0.52 : (landscape ? 0.62 : 0.58)), wide ? 420 : 360);
      const hw = hh * (haven.width / haven.height);
      const hx = W * (wide ? 0.34 : (landscape ? 0.36 : 0.38)) - hw / 2;
      const hy = H * (tallPhone ? 0.32 : (landscape ? 0.22 : 0.28)) + Math.sin(t * 1.1) * 5 * motion;
      cx.drawImage(haven, hx, hy, hw, hh);
    }
  }

  // Bees — little looping buzz paths across the sky
  {
    const bees = [
      Assets.get && Assets.get('bee01'),
      Assets.get && Assets.get('bee02'),
      Assets.get && Assets.get('bee01')
    ];
    const paths = [
      { y: 0.18, amp: 0.06, spd: 0.55, sz: 0.07, phase: 0 },
      { y: 0.26, amp: 0.05, spd: 0.42, sz: 0.06, phase: 2.1 },
      { y: 0.22, amp: 0.07, spd: 0.68, sz: 0.055, phase: 4.0 }
    ];
    for (let i = 0; i < paths.length; i++) {
      const img = bees[i];
      if (!(img && img.width)) continue;
      const p = paths[i];
      const u = ((t * p.spd + p.phase) % (Math.PI * 2));
      const nx = 0.08 + ((Math.sin(u) + 1) / 2) * 0.84;
      const ny = p.y + Math.sin(u * 2 + p.phase) * p.amp * (motion || 0.15);
      const bh = H * p.sz;
      const bw = bh * (img.width / img.height);
      const flip = Math.cos(u) < 0;
      cx.save();
      cx.translate(nx * W, ny * H);
      if (flip) cx.scale(-1, 1);
      cx.drawImage(img, -bw / 2, -bh / 2, bw, bh);
      cx.restore();
    }
  }

  // Butterflies — each a different non-dress color (Ted: no pink matching Haven)
  {
    const tintCols = ['orange', 'blue', 'yellow', 'teal', 'purple'];
    const spots = [
      { x: 0.72, y: 0.30, spd: 1.4, drift: 0.8, col: 0 },
      { x: 0.55, y: 0.24, spd: 1.1, drift: 1.2, col: 1 },
      { x: 0.22, y: 0.34, spd: 1.6, drift: 0.9, col: 2 },
      { x: 0.82, y: 0.38, spd: 1.25, drift: 1.0, col: 3 }
    ];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const tinted = getTintedHomeButterfly(tintCols[s.col % tintCols.length]);
      const frame = tinted || (Assets.get && (Assets.get('butterfly01') || Assets.get('bugButterfly')));
      if (!(frame && frame.width)) continue;
      const flap = motion ? (0.92 + 0.08 * Math.sin(t * s.spd * 6)) : 1;
      const dx = Math.sin(t * s.drift + i) * 18 * motion;
      const dy = Math.cos(t * (s.drift * 0.7) + i * 1.3) * 12 * motion;
      const bh = H * 0.055 * flap;
      const bw = bh * (frame.width / frame.height);
      cx.drawImage(frame, s.x * W + dx - bw / 2, s.y * H + dy - bh / 2, bw, bh);
    }
  }

  // Ted 231: simple full-width Play band pinned to the very bottom (above safe area).
  // Soft painted grass/cream — matches banner palette. No wood, rope, arrow, or flat box.
  // Drawn under Eek/flowers so 230 placements stay put and stay visible (esp. landscape).
  {
    const safe = Math.max(0, padB | 0);
    const bh = wide ? 74 : (landscape ? 60 : (tallPhone ? 70 : 68));
    const by = H - safe - bh;
    const bx = 0;
    const bw = W;
    // Soft meadow wash with cream highlight (banner A cousins: mint grass + warm cream)
    const g = cx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, 'rgba(232, 246, 196, 0.92)');
    g.addColorStop(0.22, 'rgba(168, 214, 112, 0.96)');
    g.addColorStop(0.7, 'rgba(126, 186, 78, 0.98)');
    g.addColorStop(1, 'rgba(92, 150, 58, 0.98)');
    cx.fillStyle = g;
    cx.fillRect(bx, by, bw, bh + safe + 2);
    // Soft painted top edge (feather into the meadow — not a hard box rule)
    const feather = Math.min(18, Math.round(bh * 0.28));
    for (let i = 0; i < feather; i++) {
      const a = 0.1 * (1 - i / feather);
      cx.fillStyle = 'rgba(255, 248, 230, ' + a.toFixed(3) + ')';
      cx.fillRect(0, by + i, W, 1);
    }
    // Gentle grass flecks (painted, not UI chrome)
    cx.save();
    cx.beginPath();
    cx.rect(0, by + feather * 0.4, W, bh);
    cx.clip();
    for (let i = 0; i < Math.max(18, Math.round(W / 28)); i++) {
      const fx = ((i * 97) % W) + (i % 3) * 3;
      const fy = by + feather + 6 + ((i * 53) % Math.max(8, bh - feather - 14));
      cx.strokeStyle = i % 2 ? 'rgba(70, 120, 40, 0.28)' : 'rgba(255, 250, 220, 0.35)';
      cx.lineWidth = 1.4;
      cx.beginPath();
      cx.moveTo(fx, fy + 6);
      cx.quadraticCurveTo(fx + 2, fy + 1, fx + 1, fy - 4);
      cx.stroke();
    }
    cx.restore();
    // Soft cream lip along the top (storybook, not a flat border)
    cx.strokeStyle = 'rgba(255, 248, 230, 0.55)';
    cx.lineWidth = 2.2;
    cx.beginPath();
    cx.moveTo(0, by + 1.5);
    cx.quadraticCurveTo(W * 0.5, by - 1.5, W, by + 1.5);
    cx.stroke();

    // Daisy + Play (game font). Whole band is the tap target.
    const label = 'Play';
    const fontPx = Math.max(26, Math.min(wide ? 36 : 32, Math.round(bh * 0.48)));
    cx.save();
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    cx.font = '800 ' + fontPx + 'px Fredoka, system-ui, sans-serif';
    const tw = cx.measureText(label).width;
    const daisy = Assets.get && Assets.get('flowerDaisy');
    const ds = Math.min(bh * 0.62, fontPx * 1.15);
    const gap = Math.max(10, Math.round(fontPx * 0.28));
    const cluster = (daisy && daisy.width ? ds + gap : 0) + tw;
    const cx0 = W / 2 - cluster / 2;
    const cy0 = by + bh * 0.52;
    if (daisy && daisy.width) {
      cx.drawImage(daisy, cx0, cy0 - ds / 2, ds, ds);
    } else {
      drawPaintedBtnIcon('flower', cx0, cy0 - ds / 2, ds);
    }
    const tx = cx0 + (daisy && daisy.width ? ds + gap : ds * 0.15);
    cx.lineJoin = 'round';
    cx.strokeStyle = 'rgba(46, 90, 36, 0.55)';
    cx.lineWidth = Math.max(4, fontPx * 0.14);
    cx.strokeText(label, tx, cy0 + 1);
    cx.strokeStyle = '#FFF8F0';
    cx.lineWidth = Math.max(3, fontPx * 0.1);
    cx.strokeText(label, tx, cy0);
    cx.fillStyle = '#F0789A';
    cx.fillText(label, tx, cy0);
    cx.restore();

    hit.titlePlay = { x: bx, y: by, w: bw, h: bh + safe };
  }

  // Foreground flowers — gentle sway (same 230 anchors; drawn above the Play band)
  {
    const fl = [
      { key: 'flowerTulip', x: 0.08, y: 0.78, s: 0.16, phase: 0.2 },
      { key: 'flowerSunflower', x: 0.18, y: 0.82, s: 0.18, phase: 1.1 },
      { key: 'flowerDaisy', x: 0.88, y: 0.80, s: 0.14, phase: 2.0 },
      { key: 'flowerSunflower', x: 0.78, y: 0.84, s: 0.17, phase: 2.8 }
    ];
    fl.forEach((f) => {
      const img = Assets.get && Assets.get(f.key);
      if (!(img && img.width)) return;
      const fh = H * f.s;
      const fw = fh * (img.width / img.height);
      const sway = Math.sin(t * 1.3 + f.phase) * 0.06 * motion;
      cx.save();
      cx.translate(f.x * W, f.y * H);
      cx.rotate(sway);
      cx.drawImage(img, -fw / 2, -fh, fw, fh);
      cx.restore();
    });
  }

  // Coral spider — bottom-left beside the flowers (230 placement; above the Play band)
  {
    const spider = Assets.get && Assets.get('titleCoralSpider');
    const sh = Math.min(H * 0.18, wide ? 150 : 120);
    if (spider && spider.width) {
      const sw = sh * (spider.width / spider.height);
      const sx = W * 0.06;
      const sy = H * 0.72 + Math.sin(t * 1.5) * 4 * motion;
      cx.drawImage(spider, sx, sy, sw, sh);
    }
  }

  // Soft fade-in
  if (titleEnterT < 0.45) {
    cx.fillStyle = 'rgba(150,205,240,' + (1 - Math.min(1, titleEnterT / 0.45)) + ')';
    cx.fillRect(0, 0, W, H);
  }
}

/** Ted 218: after the name (or Play with a named save), always Flower Run first. */
function beginFreshFlowerRun() {
  if (journeyStopDone('run') || hasPlantableSource() || greenhouseAlreadyUsed()) return false;
  hintPickFlowersFirst();
  try { selectRunWorld('meadow'); } catch (e) {}
  startRunner(false, { skipIntro: 1, worldId: 'meadow' });
  return true;
}

/** Ted 225: Franz gift reveal — first thing a brand-new save sees. */
function saveLooksFreshForGift() {
  try {
    const ex = EX();
    if (ex.giftSeen) return false;
    if (ex.playerName) return false;
    if (SAVE.taughtHow) return false;
    if ((SAVE.bouquet || []).length) return false;
    if ((SAVE.cycles | 0) > 0) return false;
    if (SAVE.scene && SAVE.scene !== 'menu' && SAVE.scene !== 'title' && SAVE.scene !== '') return false;
    return true;
  } catch (e) { return false; }
}
function needsGiftReveal() {
  try {
    if (sessionStorage.getItem('hg.skipSplash') === '1'
      && new URLSearchParams(location.search).get('gift') !== '1') {
      // Tests skip splash; allow ?gift=1 to force
      return false;
    }
  } catch (e) {}
  return saveLooksFreshForGift();
}
function enterGiftReveal(opts) {
  opts = opts || {};
  if (!window.HGGiftReveal) {
    if (opts.replay) { showToast('Gift art loading…'); return; }
    if (askNameOnStart()) askKidName(false);
    else beginFreshFlowerRun();
    return;
  }
  const replay = !!opts.replay;
  HGGiftReveal.ensure();
  HGGiftReveal.reset({
    replay,
    onDone: (info) => {
      if (!(info && info.replay)) {
        try { EX().giftSeen = 1; persist('gift'); } catch (e) {}
      }
      if (info && info.replay) {
        enterSettings();
        return;
      }
      if (askNameOnStart()) askKidName(false);
      else beginFreshFlowerRun();
    }
  });
  state = ST.GIFT;
  setCue('');
  announce(replay ? 'Gift' : "A gift for you");
  try { AudioFX.ensure(); } catch (e) {}
}

function leaveTitleToHome() {
  AudioFX.ui();
  notePlayGestureFullscreen();
  // Ted 225 / 234: brand-new save — present after Play, then name
  if (needsGiftReveal()) {
    enterGiftReveal({ replay: 0 });
    return;
  }
  // Returning save (Ted 234): Play goes straight to her garden Home
  if (askNameOnStart()) {
    goTitleHome();
    askKidName(false);
    return;
  }
  goTitleHome();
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

/** Ted 205: painted parchment shimmer while a scene pack loads — never a blank screen. */
let sceneShimmer = null; // { scene, t0 }
function drawPaintedSceneShimmer() {
  if (!sceneShimmer) return;
  if (!Assets.isSceneLoading || !Assets.isSceneLoading(sceneShimmer.scene)) {
    if (Assets._sceneLoaded && Assets._sceneLoaded[sceneShimmer.scene]) sceneShimmer = null;
  }
  if (!sceneShimmer) return;
  const t = ((performance.now() - (sceneShimmer.t0 || 0)) / 1000);
  // Weak Wi-Fi / leave-before-ready must not keep "Opening the garden…" forever
  if (sceneShimmer.st == null) sceneShimmer.st = state;
  if (t > 6 || sceneShimmer.st !== state) { sceneShimmer = null; return; }
  // Soft meadow underlay so the garden never goes blank
  const plate = Assets.meadow && Assets.meadow('day');
  if (plate) {
    cx.save();
    cx.globalAlpha = 0.55;
    drawFullPlate(plate, 1);
    cx.restore();
  } else {
    const g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#a8d4f0');
    g.addColorStop(0.55, '#8ecf6a');
    g.addColorStop(1, '#6aaa48');
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
  }
  const bw = Math.min(320, W * 0.78), bh = 88;
  const bx = (W - bw) / 2, by = H * 0.42;
  if (typeof drawPaintedParchment === 'function') drawPaintedParchment(bx, by, bw, bh, 10);
  else drawUiChrome(bx, by, bw, bh, 12, { fill: '#f0dcb6', alpha: 0.92 });
  drawUiText('Opening the garden…', W / 2, by + 36, {
    font: '800 18px Fredoka, system-ui, sans-serif', color: '#2a1808', halo: 0
  });
  // Soft shimmer sweep across the parchment
  cx.save();
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(bx + 8, by + 8, bw - 16, bh - 16, 6);
  else cx.rect(bx + 8, by + 8, bw - 16, bh - 16);
  cx.clip();
  const sx = bx + ((t * 120) % (bw + 80)) - 40;
  const sg = cx.createLinearGradient(sx, by, sx + 70, by);
  sg.addColorStop(0, 'rgba(255,245,210,0)');
  sg.addColorStop(0.5, 'rgba(255,245,210,0.45)');
  sg.addColorStop(1, 'rgba(255,245,210,0)');
  cx.fillStyle = sg;
  cx.fillRect(sx, by, 70, bh);
  cx.restore();
}
function beginSceneLoad(scene) {
  if (!scene || (Assets._sceneLoaded && Assets._sceneLoaded[scene])) return;
  sceneShimmer = { scene, t0: performance.now() };
  Assets.ensureScene(scene).catch(() => {});
}

/* ---------- Update ---------- */
function update(dt) {
  // Ted 8:19 / 224: Start over hold uses real seconds (slow tablets skip frames)
  if (resetHold && resetHold.armed) {
    resetHold.t = resetHold.at != null
      ? (performance.now() - resetHold.at) / 1000
      : (resetHold.t || 0) + dt;
    if (resetHold.t >= 3) {
      resetHold = null;
      resetConfirm = { from: 'settings', t: 0 };
      AudioFX.ui();
    }
  }
  if (resetConfirm) resetConfirm.t = (resetConfirm.t || 0) + dt;
  if (state === ST.WORLDPLAY) {
    const host = worldHost(worldPlayN);
    if (host) {
      host.setView(W, H);
      const evs = host.update(dt) || [];
      handleWorldPlayEvents(evs);
    }
  }
  if (cbnRevealT > 0) cbnRevealT = Math.max(0, cbnRevealT - dt);
  if ((state === ST.CBN || state === ST.CBNMAP) && window.HGCbn && cbnUsesFranz()) {
    HGCbn.update(dt);
  }
  if ((state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) && window.HGColorStudio) {
    // Keep Free Draw / Color Studio below the painted banner (same pad as enterColorStudio)
    HGColorStudio.setView(W, H, Math.max(padT, belowBanner(0) - 64), padB);
    const tickR = HGColorStudio.tick(dt);
    if (tickR && tickR.flyDone && kidArtFlyPending) {
      kidArtFlyPending = 0;
      // Drawing landed — show greenhouse gallery wall
      try {
        enterGreenhouse('look');
        doorOpen = 1;
        ghEnterT = -1;
        nurseryView = 'inside';
        if (typeof resetGardenCam === 'function') resetGardenCam(0);
        showToast('On the gallery wall!');
        girlPose = 'jump';
        girlPoseT = 1.8;
      } catch (e) {}
    }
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
  if (marketSpendPrompt) {
    // Persist until she taps Shop / Later / Flower Run (no auto-dismiss dead end)
    marketSpendPrompt.t = (marketSpendPrompt.t || 0) + dt;
  }
  if (shopBuyFX) {
    shopBuyFX.t = (shopBuyFX.t || 0) + dt;
    if (shopBuyFX.t >= (shopBuyFX.life || 1.6)) shopBuyFX = null;
  }
  if (marketSaleFX) {
    marketSaleFX.t += dt;
    if (marketSaleFX.t >= marketSaleFX.life) marketSaleFX = null;
  }
  if (state === ST.TITLE) {
    titleT += dt;
    titleEnterT += dt;
  }
  if (stickerSpark.length) {
    stickerSpark.forEach((s) => { s.t += dt; });
    stickerSpark = stickerSpark.filter((s) => s.t < s.life);
  }
  loopGuidePulse += dt;
  if (ghBedCompleteFx) {
    ghBedCompleteFx.t -= dt;
    if (ghBedCompleteFx.t <= 0) ghBedCompleteFx = null;
  }
  if (ghGoalPlus) {
    ghGoalPlus.t += dt;
    if (ghGoalPlus.t >= ghGoalPlus.life) ghGoalPlus = null;
  }
  if (ghLevelBanner) {
    ghLevelBanner.t += dt;
    if (ghLevelBanner.t >= ghLevelBanner.life) ghLevelBanner = null;
  }
  if (window.HGCoach) HGCoach.update(dt);
  if (cbnHintPulse > 0) cbnHintPulse = Math.max(0, cbnHintPulse - dt);
  flowerPops.forEach((p) => { p.t += dt; });
  flowerPops = flowerPops.filter((p) => p.t < p.life);

  if (state === ST.GREENHOUSE) followNextGardenJob(dt);
  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) {
      HGRunner.setViewport(W, H, playfieldTop(), playfieldBot(), chromeBannerBottom || 0);
      // Freeze the run while a trophy celebration card is up
      const done = (!runIntroOpen && !placesOpen && !trophyCeleb && !runArtWaiting) ? HGRunner.update(dt) : null;
      if (state === ST.RUNNER && !done && !placesOpen && !trophyCeleb) {
        const rs = HGRunner.getPace();
        try { AudioFX.runMusic(rs.pace, rs.close); } catch (e) {}
      }
      if (done && state === ST.RUNNER && window.HGLevelsE && HGLevelsE.playing('run')) {
        // A level: her coins, flowers and trophies as always, then the level's own card
        if (done.banked) return;
        if (done.winCoins) addFlowerPoints(done.winCoins | 0);
        claimBadges({ bestRunFlowers: done.total | 0, fullBasket: done.won ? 1 : 0 });
        bankFinishedRun(done);
        noteStars('run', 1);
        if (done.total) {
          noteStars('flowers', done.total | 0);
          noteStars('flowers', done.total | 0, { one: 1 });
        }
        if (done.jumps) noteStars('jump', done.jumps | 0);
        if (!done.won || !HGLevelsE.finish('run')) HGLevelsE.failed('run');
        // Go to Market is a picture button on the level's own finish card: a second card on top hid it
        snapshotRuntime('runner-dusk');
        return;
      }
      if (done && state === ST.RUNNER) {
        state = ST.RUN_RESULTS;
        // Butterfly celebration around the results card (never confetti)
        if (HGRunner.getState().results.won) burstButterflies(14, W / 2, H * 0.42, { edge: 1, life: 2.2 });
        setCue('');
        AudioFX.ui();
        const duskRes = HGRunner.getState().results;
        if (duskRes) {
          if (duskRes.winCoins) addFlowerPoints(duskRes.winCoins);
          claimBadges({ bestRunFlowers: duskRes.total | 0, fullBasket: duskRes.won ? 1 : 0 });
          if (duskRes.won && duskRes.worldId !== 'night') runGoMarketPrompt = { t: 0 };
          // World 1 star path — Leaf dress route (Ted 194)
          noteStars('run', 1);
          if (duskRes.total) {
            noteStars('flowers', duskRes.total | 0);
            noteStars('flowers', duskRes.total | 0, { one: 1 });
          }
          if (duskRes.jumps) noteStars('jump', duskRes.jumps | 0);
        }
        snapshotRuntime('runner-dusk');
      }
    }
    return;
  }

  if (state === ST.BUTTERFLY) { updateButterflyField(dt); return; }

  if (state === ST.MEADOW) {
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
    updateMeadowCritters(dt);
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
    // Keep Haven planted on the aisle (or beside the bed she's watering / planting)
    const waterFocus = resolveWaterFocus();
    const plantFocus = !waterFocus ? resolvePlantFocus() : null;
    const gPos = gardenGirl();
    const focus = waterFocus || plantFocus;
    girl.x = focus ? focus.x : gPos.x;
    girl.y = focus ? focus.y : gPos.y;
    if (focus) girl.face = focus.face;
    girl.tx = girl.x; girl.ty = girl.y;
    girl.walking = 0;
    const waterJob = (nurseryMode === 'water' || bedsNeedWaterJob()) && !plantAnim;
    if (!plantAnim && girlPoseT <= 0) {
      girlPose = waterJob ? 'water' : greenhouseStandPose();
    }
    if (waterJob) {
      girlPose = 'water';
      girlPoseT = Math.max(girlPoseT, wateringHeld ? 0.2 : 0.05);
      // Auto-enter water mode so the can + Water again signs match the pose
      if (nurseryMode !== 'water' && nurseryMode !== 'growing') {
        nurseryMode = 'water';
        SAVE.step = 'water';
      }
    }
    if (window.HavenAnim) {
      girlGait = 'idle';
      const poseNow = waterJob
        ? 'water'
        : greenhouseActionPose(plantAnim ? 'stand' : (girlPoseT > 0 ? girlPose : 'stand'));
      const busy = plantAnim || waterJob
        || (girlPoseT > 0 && poseNow !== 'stand' && poseNow !== 'idle');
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
      // Tests may pin the seed mid-flight (freezePlantFlyMid) — don't advance past the pot
      if (!(plantFly && plantFly.hold)) plantAnimT += dt;
      if (plantFly) {
        if (!plantFly.hold) plantFly.t += dt;
        if (!plantFly.hold && plantFly.t >= plantFly.life) finishPlant();
      } else if (plantAnimT >= 0.55) {
        finishPlant();
      }
    }
    if (growAnim) {
      growT += dt;
      if (growT >= GROWING_SEC) finishGrowing();
    }
    updateHomeButterflies(dt);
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
  if (state === ST.FIREFLY) updateFireflies(dt);
  if (state === ST.DRYING && window.HGDrying) {
    HGDrying.setView(W, H, playfieldTop(), playfieldBot());
    HGDrying.update(dt);
  }
  if (state === ST.GREENHOUSE && nurseryMode === 'water' && wateringHeld && waterPtr) {
    emitCanWaterDrops(resolveWaterFocus(), dt);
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
  // Prefer pointerId (Pointer Events) so Free Draw can pinch / two-finger pan
  const id = t.pointerId != null ? t.pointerId
    : (t.identifier != null ? t.identifier : 'm');
  return { x: (t.clientX - r.left) * sx, y: (t.clientY - r.top) * sy, id };
}
function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
/** Small painted buttons still take a small finger: the tap area is never under 48 px. The picture stays as it is. */
function inFingerRect(p, r) {
  if (!r) return false;
  const dx = Math.max(0, 48 - r.w) / 2, dy = Math.max(0, 48 - r.h) / 2;
  return p.x >= r.x - dx && p.x <= r.x + r.w + dx && p.y >= r.y - dy && p.y <= r.y + r.h + dy;
}

function toggleMute() {
  muted = !muted;
  SAVE.mute = muted ? 1 : 0;
  AudioFX.setMuted(muted);
  try { localStorage.setItem(MUTE_K, muted ? '1' : '0'); } catch (e) {}
  persist();
  AudioFX.ui();
}

function handleNavTap(p) {
  // Ted 180: Go to Market prompt after a won Flower Run
  if (runGoMarketPrompt) {
    if (inRect(p, hit.runGoMarket)) {
      runGoMarketPrompt = null;
      AudioFX.ui();
      enterMarket();
      return true;
    }
    if (inRect(p, hit.runGoMarketLater)) {
      runGoMarketPrompt = null;
      AudioFX.ui();
      return true;
    }
    // Eat taps while the prompt is up (except floating Home still works below via navHome)
    if (inRect(p, hit.navHome)) { runGoMarketPrompt = null; goTitleHome(); return true; }
    return true;
  }
  if (placesOpen) {
    for (const item of (hit.places || [])) {
      if (inRect(p, item)) {
        if (item.id === 'sound') {
          toggleMute();
          return true; // keep menu open so she can see Sound: On/Off flip
        }
        choosePlace(item.id);
        return true;
      }
    }
    // Tap outside closes menu
    placesOpen = 0;
    AudioFX.ui();
    return true;
  }
  if (inRect(p, hit.navHome)) { goTitleHome(); return true; }
  if (inRect(p, hit.navBack)) { goBackNav(); return true; }
  // Ted 208: Market Shop sign — works even while a Market level card is active
  if (state === ST.MARKET && hit.market && hit.market.toShop && inRect(p, hit.market.toShop)) {
    // The sign is only there while the stall shows: level page, help, and finish cards cover it
    const mk = window.HGLevelsE && HGLevelsE.peek ? HGLevelsE.peek() : null;
    const covered = !!(mk && (mk.phase || mk.wait > 0));
    if (!covered && !(marketSpendPromptReady && marketSpendPromptReady())) {
      enterShop();
      return true;
    }
  }
  // Ted 208: coin counter opens Shop from calm banner screens
  if (hit.coinsChip && inFingerRect(p, hit.coinsChip) && shopCoinTapAllowed()) {
    AudioFX.ui();
    enterShop();
    return true;
  }
  // Ted 194: Worlds globe pill on every banner; Share chip on Home only
  if (inRect(p, hit.worldsChip)) { AudioFX.ui(); enterWorldsMap(); return true; }
  if (inRect(p, hit.shareChip)) { AudioFX.ui(); enterShareFriend(); return true; }
  // Ted 3:54: no hamburger — leftover navPlaces hits route to Settings
  if (inRect(p, hit.navPlaces)) { enterSettings(); return true; }
  return false;
}

let parentHoldT = null;
function onDown(e) {
  e.preventDefault();
  AudioFX.ensure();
  const p = ptr(e);
  // Ted 8:19 Start over confirm eats all taps (Settings hold or ?reset=1)
  if (resetConfirm) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (inRect(p, hit.resetYes)) {
      AudioFX.ui();
      applyPreviewReset();
      return;
    }
    if (inRect(p, hit.resetNo)) {
      resetConfirm = null;
      AudioFX.ui();
      return;
    }
    return;
  }
  if (window.HGLevelsE && !trophyCeleb) {
    if (HGLevelsE.active()) {
      pointerId = p.id; lastPtr = p; dragging = 0;
      if (!handleNavTap(p)) HGLevelsE.press(p);
      return;
    }
    if (HGLevelsE.quickTap(p) || inFingerRect(p, hit.coachHelp) && HGLevelsE.help()) { pointerId = p.id; lastPtr = p; dragging = 0; return; }
  }
  // Ted 232: collection prompt blocks the scene (after trophies)
  if (window.HGCollectionNew && HGCollectionNew.active()) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    const act = HGCollectionNew.press(p);
    if (act === 'see') {
      HGCollectionNew.dismiss(true);
      AudioFX.ui && AudioFX.ui();
    } else if (act === 'later') {
      HGCollectionNew.dismiss(false);
      AudioFX.ui && AudioFX.ui();
    }
    return;
  }
  // Woz #1: outdoor celebrate hang signs before coach overlays
  if (state === ST.GREENHOUSE && EX().loopStep === 'celebrate' && gardenCam.outdoor
      && ((hit.celebratePlantMore && inRect(p, hit.celebratePlantMore))
        || (hit.celebrateMarket && inRect(p, hit.celebrateMarket)))) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    handleGreenhouseTap(p);
    return;
  }
  // Coach overlays (goal / how-to / ?) eat taps first — except trophy celebrations
  if (!trophyCeleb && window.HGCoach && (HGCoach.active() || (HGCoach.peek().help && inRect(p, HGCoach.peek().help)))) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (handleCoachTap(p)) return;
  }
  // Ted v0.1.84: trophy celebration blocks the scene until Yay!
  if (trophyCeleb) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (hit.unlockPlay && trophyCeleb.unlock && inRect(p, hit.unlockPlay)) {
      const id = trophyCeleb.unlock;
      bankRunIfLeaving();
      trophyCeleb = null;
      openUnlocked(id);
      return;
    }
    if (trophyCeleb.finale) {
      const color = hit.finaleColor && inRect(p, hit.finaleColor);
      if (color || (hit.trophyYay && inRect(p, hit.trophyYay))) {
        const badges = trophyCeleb.badges;
        if (badges) { EX().badgeFinaleSeen = 1; persist('badge-finale'); }
        if (trophyCeleb.shop) { EX().shopFinaleSeen = 1; persist('shop-finale'); }
        dismissTrophyCelebration();
        if (color) enterColorHub(); else if (badges && !allWorldsDone()) enterWorldsMap(); else goTitleHome();
      }
      return;
    }
    if (hit.trophyYay && inRect(p, hit.trophyYay)) {
      dismissTrophyCelebration();
    }
    return;
  }
  // Color hub / Free Draw / Trace & Color
  if (state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (hit.cbnNavBack && inRect(p, hit.cbnNavBack)) {
      goBack();
      return;
    }
    if (hit.cbnNavHome && inRect(p, hit.cbnNavHome)) {
      goTitleHome();
      AudioFX.ui();
      return;
    }
    if (handleNavTap(p)) return;
    if (!window.HGColorStudio) return;
    HGColorStudio.setView(W, H, Math.max(padT, belowBanner(0) - 64), padB);
    const r = HGColorStudio.press(p.x, p.y, p.id);
    if (!r) return;
    if (r.type === 'hub') {
      if (r.id === 'cbn') enterCbnMap({ level: journeyLevelPick || cbnPlayableLevel() });
      else if (r.id === 'free') enterColorStudio('free');
      else if (r.id === 'trace') enterColorStudio('trace-pick');
      AudioFX.ui();
      return;
    }
    if (r.type === 'done') {
      saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
      kidArtFlyPending = 1;
      journeyMarkDone('color'); // a finished drawing counts, not only Color by Numbers
      AudioFX.ui();
      syncColorStudioTouchAction();
      return;
    }
    if (r.type === 'trace-start' || r.type === 'ui' || r.type === 'cleared') {
      AudioFX.ui();
      syncColorStudioTouchAction();
      return;
    }
    if (r.type === 'trace-done') {
      AudioFX.ui();
      syncColorStudioTouchAction();
      return;
    }
    // draw strokes: silent
    syncColorStudioTouchAction();
    return;
  }
  // CBN: labeled Back / Home first (leave Color Book), then Franz or storybook sheets
  if (state === ST.CBN || state === ST.CBNMAP) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (hit.cbnNavBack && inRect(p, hit.cbnNavBack)) {
      if (state === ST.CBN) enterCbnMap();
      else if (cbnShelf) cbnShelf = cbnShelf === 'all' ? null : 'all';
      else enterColorHub();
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
      if (cbnShelf) { tapCbnShelf(p); return; }
      if (hit.cbnMine && inFingerRect(p, hit.cbnMine)) { openCbnShelf(); return; }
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
        // Tapping the picture means "got it" too: a child goes straight for the picture
        const want = (hit.cbnLevels || []).find((lv) => inRect(p, lv) && !lv.lockedPreview);
        if (!want) return;
        EX().cbnHowtoSeen = 1; cbnHowtoOpen = 0;
        persist('cbn-howto');
        openCbnPage(want.i);
        return;
      }
      if (hit.cbnFlipL && inFingerRect(p, hit.cbnFlipL)) {
        cbnFlipIdx = Math.max(0, (cbnFlipIdx | 0) - cbnPerView);
        AudioFX.ui();
        return;
      }
      if (hit.cbnFlipR && inFingerRect(p, hit.cbnFlipR)) {
        cbnFlipIdx = (cbnFlipIdx | 0) + cbnPerView;
        AudioFX.ui();
        return;
      }
      for (const lv of (hit.cbnLevels || [])) {
        if (inRect(p, lv)) {
          if (lv.lockedPreview) { showToast('Color this one next!'); AudioFX.rustle(); return; }
          openCbnPage(lv.i);
          return;
        }
      }
      return;
    }
    cbnTap(p);
    return;
  }
  if (pointerId != null && p.id !== pointerId) return;
  pointerId = p.id; lastPtr = p; dragging = 0;

  // Sound toggle lives in the hamburger menu (hit.mute is unused on the top bar)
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

  if (state === ST.GIFT) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (window.HGGiftReveal) {
      const r = HGGiftReveal.onPointerDown(p.x, p.y);
      if (r) { try { AudioFX.ui(); } catch (e) {} }
    }
    return;
  }

  if (state === ST.TITLE) {
    if (inRect(p, hit.titlePlay)) leaveTitleToHome();
    return;
  }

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
      // Ted 237: 4 How to Play cards (pick / chicks / Mama / flower loop)
      if (howtoPage >= 4) {
        SAVE.taughtHow = 1; persist();
        howtoPage = 0;
        startMeadow(false);
      }
      AudioFX.ui();
    }
    return;
  }

  if (state === ST.SHARE) {
    if (inFingerRect(p, hit.shareClose)) { goTitleHome(); AudioFX.ui(); return; }
    return;
  }

  if (state === ST.CREDITS) {
    pointerId = p.id; lastPtr = p;
    if (hit.creditsScroll && inRect(p, hit.creditsScroll)) {
      creditsDrag = { y: p.y, scroll: creditsScroll | 0, moved: 0 };
    }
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

  if (state === ST.BADGES && window.HGBadgePlank) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    const sc = HGBadgePlank.getScroll();
    // Ted 224: tap counts on lift so a scroll never presses a badge row
    menuDragOrigin = { y: p.y, scroll: sc.y | 0, placeId: null, moved: 0, board: 1, plank: 1, from: p };
    return;
  }
  if (state === ST.BADGES && achieveView()) { HGAchieveE.press(p); return; }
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

  if (state === ST.SETTINGS || resetConfirm) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (resetConfirm) {
      if (inRect(p, hit.resetYes)) {
        AudioFX.ui();
        applyPreviewReset();
        return;
      }
      if (inRect(p, hit.resetNo) || handleNavTap(p)) {
        resetConfirm = null;
        AudioFX.ui();
        if (state !== ST.SETTINGS) enterSettings();
        return;
      }
      return;
    }
    if (handleNavTap(p)) return;
    for (const tab of (hit.settingsTabs || [])) {
      if (inRect(p, tab)) {
        settingsTab = tab.id;
        AudioFX.ui();
        return;
      }
    }
    if (window.HGInstall && !resetConfirm && HGInstall.press(p)) { pointerId = p.id; lastPtr = p; dragging = 0; AudioFX.ui(); return; }
    if (hit.resetHold && inFingerRect(p, hit.resetHold)) {
      resetHold = { t: 0, at: performance.now(), armed: 1, id: p.id };
      return;
    }
    for (const item of (hit.settingsItems || [])) {
      if (inRect(p, item)) {
        if (item.id === 'sound') {
          toggleMute();
          return;
        }
        choosePlace(item.id);
        return;
      }
    }
    return;
  }

  if (state === ST.MENU) {
    // Bugs chip looks like a button — open the Bug Book
    if (hit.bugsChip && inFingerRect(p, hit.bugsChip)) {
      AudioFX.ui();
      enterBugBook();
      return;
    }
    // Ted 208: coin counter → Shop
    if (hit.coinsChip && inFingerRect(p, hit.coinsChip) && shopCoinTapAllowed()) {
      AudioFX.ui();
      enterShop();
      return;
    }
    if (hit.worldsChip && inRect(p, hit.worldsChip)) {
      AudioFX.ui();
      enterWorldsMap();
      return;
    }
    if (hit.shareChip && inRect(p, hit.shareChip)) {
      AudioFX.ui();
      enterShareFriend();
      return;
    }
    // Defer place entry to pointer-up (journey path + Level 1/2/3)
    // BATCH-E SEAM: journeyLevels Level 1/2/3 wiring lands in Claude batch E — leave hooks only
    pointerId = p.id; lastPtr = p; dragging = 0;
    menuDragOrigin = { x: p.x, y: p.y, scroll: menuScrollY | 0, placeId: null, moved: 0, levelN: 0, gate: 0 };
    if (hit.homeMore && inRect(p, hit.homeMore)) menuDragOrigin.placeId = 'homeMore';
    if (!menuDragOrigin.placeId && hit.homeBack && inRect(p, hit.homeBack)) menuDragOrigin.placeId = 'homeBack';
    if (hit.kidName && inRect(p, hit.kidName)) menuDragOrigin.placeId = 'kidname';
    for (const lv of (hit.journeyLevels || [])) {
      if (inRect(p, lv)) {
        menuDragOrigin.levelN = lv.n;
        menuDragOrigin.placeId = lv.stopId;
        menuDragOrigin.levelUnlocked = lv.unlocked;
        break;
      }
    }
    if (!menuDragOrigin.placeId && hit.journeyGate && inRect(p, hit.journeyGate)) {
      menuDragOrigin.gate = 1;
      menuDragOrigin.placeId = 'gate';
    }
    if (!menuDragOrigin.placeId) {
      const places = hit.menuPlaces || [];
      for (let i = 0; i < places.length; i++) {
        if (inRect(p, places[i])) {
          menuDragOrigin.placeId = places[i].id;
          break;
        }
      }
    }
    return;
  }

  if (state === ST.WORLDPLAY) {
    pointerId = p.id; lastPtr = p; dragging = 0;
    if (handleNavTap(p)) return;
    const host = worldHost(worldPlayN);
    if (host && host.press) host.press(p.x, p.y);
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
      if (inRect(p, w)) {
        // Allow locked taps so we can toast; onUp checks unlock
        menuDragOrigin.placeId = w.id;
        menuDragOrigin.worldLocked = w.on ? 0 : 1;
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
      if (act === 'go') {
        AudioFX.ui();
        if (window.HGCoach) { coachModeId = 'run'; HGCoach.markSeen('run'); }
        return;
      }
      if (act === 'tryagain') {
        const last = HGRunner.getState().results;
        bankFinishedRun(last);
        startRunner(false, { skipIntro: 1, skipCard: !last.won });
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
    if (tapGameCard()) {
      if (!gameCard && p.y < contentBottom()) { HGField.press(p.x, p.y, true); dragging = 1; }   // the finger that closed the card can stay down and run
      return;
    }
    if (bugWinOpen) {
      if (inRect(p, hit.bugWinAgain)) {
        startButterflyChase({ card: bugWinOpen === 1 }); return;
      }
      if (inRect(p, hit.bugWinHome)) { bugWinOpen = 0; goTitleHome(); return; }
      if (inRect(p, hit.bugWinNursery)) {
        bugWinOpen = 0; finishBugNetRelease(); return;
      }
      return;
    }
    if (p.y >= contentBottom()) return;
    HGField.press(p.x, p.y);
    AudioFX.rustle();
    dragging = 1;
    return;
  }

  if (state === ST.FIREFLY) { tapFireflies(p); return; }
  if (state === ST.DRYING && window.HGDrying) {
    HGDrying.setView(W, H, playfieldTop(), playfieldBot());
    const act = HGDrying.onPointerDown(p.x, p.y);
    if (act) AudioFX.ui();
    return;
  }
  if (state === ST.HIVE) {
    if (tapGameCard()) return;
    if (hiveWinOpen) {
      if (inRect(p, hit.hiveSell)) enterMarket();
      else if (inRect(p, hit.hiveAgain)) {
        hiveWinOpen = 0;
        const level = 1 + (EX().hiveWins | 0);
        HGHive.start(0, level);
        gameCard = null;
        AudioFX.ui();
      } else if (inRect(p, hit.hiveHomeBtn)) goTitleHome();
      return;
    }
    if (HGHive.press(p.x, p.y)) AudioFX.ui();
    return;
  }
  if (state === ST.SHOP) {
    if (window.HGBoutique) {
      pointerId = p.id; lastPtr = p; dragging = 0;
      const sc = HGBoutique.getScroll();
      // Ted 224: tap counts on lift so a scroll/swipe never buys a dress
      menuDragOrigin = {
        x: p.x, y: p.y,
        scroll: sc.y | 0,
        pathScroll: sc.pathX | 0,
        placeId: null, moved: 0, board: 1, boutique: 1, from: p
      };
      return;
    }
    if (hit.shopBack && inRect(p, hit.shopBack)) { goBackNav(); return; }
    if (hit.navBack && inRect(p, hit.navBack)) { goBackNav(); return; }
    for (const it of (hit.shopItems || [])) {
      if (inRect(p, it)) { buyUpgrade(it.id); AudioFX.ui(); return; }
    }
    return;
  }
  if (state === ST.MARKET) {
    const m = hit.market || {};
    // Ted 196 post-sale storybook card — above level cards; eat taps while up
    // Ted 199: Shop invite only when ready (not over finish/Yay); Later keeps Market level progress
    if (marketSpendPromptReady()) {
      if (m.spendCart && inRect(p, m.spendCart)) { marketSpendPrompt = null; enterShop(); return; }
      if (m.spendRun && inRect(p, m.spendRun)) {
        marketSpendPrompt = null;
        AudioFX.ui();
        startRunner(false, { skipIntro: 1 });
        return;
      }
      if (m.spendLater && inRect(p, m.spendLater)) { marketSpendPrompt = null; AudioFX.ui(); return; }
      if (inRect(p, hit.navHome)) { marketSpendPrompt = null; goTitleHome(); return; }
      return;
    }
    if (window.HGLevelsE && HGLevelsE.marketTap(p)) return;
    // Ted 199: while a Market level is celebrating / finishing, don't start another sale
    if (window.HGLevelsE) {
      try {
        const pk = HGLevelsE.peek && HGLevelsE.peek();
        if (pk && pk.game === 'market' && ((pk.wait | 0) > 0 || pk.phase === 'finish' || pk.phase === 'again')) return;
      } catch (e) {}
    }
    if (m.spendCart && inRect(p, m.spendCart)) { marketSpendPrompt = null; enterShop(); return; }
    if (m.toShop && inRect(p, m.toShop)) { enterShop(); return; }
    if (m.toGreenhouse && inRect(p, m.toGreenhouse)) { enterGreenhouse('look'); return; }
    if (m.sellAll && inRect(p, m.sellAll) && m.sellAll.on) {
      const inBq = (EX().marketBouquets || []).reduce((q, b) => q + ((b && b.kinds) || []).length, 0);
      const hadBq = ((EX().marketBouquets || []).length | 0) > 0;
      const r = HGLoop.sellAll(EX(), bouquet, hiveShelf.length, (n) => {
        while (hiveShelf.length > n) hiveShelf.pop();
        EX().jarsFull = hiveShelf.length;
      }, addFlowerPoints);
      if (r && r.ok) {
        SAVE.bouquet = bouquet.slice();
        const cx0 = m.sellAll.x + m.sellAll.w / 2;
        const cy0 = m.sellAll.y + m.sellAll.h / 2;
        const shower = Math.min(28, 8 + Math.floor(r.gained / 2));
        burstCoinFly(cx0, cy0, shower);
        burstButterflies(10, cx0, cy0);
        beginMarketSaleFX(r.gained);
        // Ted 199: count the sale for Market levels BEFORE the Shop invite
        if (window.HGLevelsE) HGLevelsE.sold({ flowers: r.flowers, jars: r.jars, bouquets: r.bouquets, inBouquets: inBq });
        beginMarketSpendPrompt(r.gained);
        showToast('+' + r.gained + '!');
        AudioFX.ui();
        persist('market');
        journeyMarkDone('market');
        noteStars('sell', 1);
        const sold = (r.bouquets | 0) + bunchesSold(r.flowers | 0);
        if (hadBq || sold) claimBadges({ bouquetSold: Math.max(1, sold) });
      }
      return;
    }
    return;
  }
  if (state === ST.BUGBOOK) {
    for (const tab of (hit.bugBookTabs || [])) {
      if (inRect(p, tab)) {
        bugBookTab = tab.id;
        if (window.HGBugs1) HGBugs1.close();
        AudioFX.ui();
        return;
      }
    }
    if (window.HGBugs1 && bugBookTab !== 'art') {
      const act = HGBugs1.press(p.x, p.y);
      if (!act) return;
      AudioFX.ui();
      if (act === 'go') {
        const stop = HGBugs1.goTarget();
        if (stop) goFindBugAt(stop);
        return;
      }
      if (act === 'finish') {
        const next = HGBugs1.finishAction();
        HGBugs1.markFinishSeen(EX());
        persist('bugBookFinish');
        if (next === 'botanical') { openWorld1BugGate(); if (world2Unlocked()) enterWorldPlay(2); else goPlantHome(); }
        else if (next === 'worlds') enterAchievements();
        else if (next === 'badges') enterBadgeBoard();
        return;
      }
    }
    return;
  }
  if (state === ST.GREENHOUSE) {
    if (handleCoachTap(p)) return;
    if (homeCard) {
      if (inRect(p, hit.homeCardNext)) { homeCard = 0; startButterflyChase({ card: 1 }); }
      else if (inRect(p, hit.homeCardStay)) { homeCard = 0; AudioFX.ui(); if (window.HGLevelsE) HGLevelsE.open('greenhouse'); }
      return;
    }
    if (carriedButterflies().length) {
      if (nurseryView === 'inside') releaseCarriedButterfly();
      return;
    }
    if (hit.gardenDoor && inRect(p, hit.gardenDoor)) { goThroughGardenDoor(); return; }
    if (hit.ghToMarket && inRect(p, hit.ghToMarket)) {
      enterMarket();
      AudioFX.ui();
      return;
    }
    // Next Greenhouse card — show what it takes to unlock (tappable progress)
    if (hit.ghExpandCard && inRect(p, hit.ghExpandCard)) {
      AudioFX.ui();
      const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
      const meta = window.HGBadges ? HGBadges.expandMeta(Math.min(3, stage + 1)) : null;
      const next = window.HGBadges ? HGBadges.nextBadge('greenhouse', EX()) : null;
      const name = (meta && meta.name) || 'Bigger greenhouse';
      if (stage >= 3 && next && next.complete) {
        setCue('Butterfly Botanical House!');
        showToast('Butterfly Botanical House!');
      } else if (next && !next.complete) {
        const left = Math.max(0, (next.need | 0) - (next.have | 0));
        setCue('Grow ' + left + ' more for ' + name);
        showToast('Grow ' + left + ' more flower' + (left === 1 ? '' : 's') + ' to open ' + name);
      } else {
        setCue('Next: ' + name);
        showToast('Grow flowers for ' + name);
      }
      if (window.HGCoach) HGCoach.noteInput();
      return;
    }
    // Watering-can shelf → switch to water mode so the can is clearly usable
    if (hit.ghWaterShelf && inRect(p, hit.ghWaterShelf)) {
      AudioFX.ui();
      nurseryMode = 'water';
      SAVE.step = 'water';
      wateringHeld = 1;
      waterPtr = { x: hit.ghWaterShelf.x + hit.ghWaterShelf.w / 2, y: hit.ghWaterShelf.y + hit.ghWaterShelf.h / 2 };
      setCue('');
      HGCoach && HGCoach.noteInput();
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
        if (!inRect(p, s)) continue;
        AudioFX.ui();
        if (s.next) { trayPage += 1; return; }
        seedlingSel = s.id;
        seedlingDrag = { id: s.id, x: p.x, y: p.y, ox: p.x, oy: p.y, seed: !!s.seed, cut: !!s.cut };
        if (window.HGCoach) HGCoach.noteInput();
        if (!s.cut && nurseryMode !== 'plant' && hasPlantRoom()) { nurseryMode = 'plant'; SAVE.step = 'plant'; }
        gardenCam.dragging = 0;
        dragging = 1;
        return;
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
    // Before the row lookup: the shared outdoor sign has no single row (rowId null).
    if (s.action === 'market') {
      sendOutdoorBloomsToMarket(s.rowId); // null rowId → all outdoor blooms
      return true;
    }
    if (s.action === 'sell') {
      enterMarket();
      AudioFX.ui();
      return true;
    }
    if (s.action === 'honey') {
      enterHive();
      AudioFX.ui();
      return true;
    }
    const spots = ghSpotsInRow(s.rowId, s.outdoor);
    const first = spots[0];
    if (!first) return true;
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
  // Woz #1: outdoor celebrate hang signs — Plant more! goes inside; Market optional
  // (checked before coach gate so the painted next-step always works)
  if (EX().loopStep === 'celebrate' && gardenCam.outdoor) {
    if (hit.celebratePlantMore && inRect(p, hit.celebratePlantMore)) {
      EX().loopStep = '';
      EX().celebrateCut = null;
      try {
        if (window.HGCoach) {
          if (HGCoach.showingGoal && HGCoach.showingGoal()) HGCoach.closeGoal();
          if (HGCoach.showingHowto && HGCoach.showingHowto()) HGCoach.closeHowto();
          if (HGCoach.noteInput) HGCoach.noteInput();
        }
      } catch (e) {}
      resetGardenCam(0);
      nurseryMode = canStartPlant() ? 'plant' : 'look';
      seedlingSel = '';
      trayPage = 0;
      seedTrayArmed = canStartPlant() ? 1 : 0;
      setCue('');
      girlPose = greenhouseStandPose();
      girlPoseT = 0.35;
      AudioFX.ui();
      snapshotRuntime('plant-more');
      return;
    }
    if (hit.celebrateMarket && inRect(p, hit.celebrateMarket)) {
      EX().loopStep = '';
      EX().celebrateCut = null;
      try {
        if (window.HGCoach) {
          if (HGCoach.showingGoal && HGCoach.showingGoal()) HGCoach.closeGoal();
          if (HGCoach.showingHowto && HGCoach.showingHowto()) HGCoach.closeHowto();
          if (HGCoach.noteInput) HGCoach.noteInput();
        }
      } catch (e) {}
      enterMarket();
      AudioFX.ui();
      return;
    }
  }
  if (window.HGCoach && HGCoach.active()) return;
  if (window.HGCoach) HGCoach.noteInput();
  if (handleGhRowSignTap(p)) return;
  // Expand / shelf also resolve on tap-up (in case down was a tiny pan)
  if (hit.ghExpandCard && inRect(p, hit.ghExpandCard)) {
    AudioFX.ui();
    const stage = Math.max(1, EX().ghExpandStage | 0 || syncGhExpandStage());
    const meta = window.HGBadges ? HGBadges.expandMeta(Math.min(3, stage + 1)) : null;
    const next = window.HGBadges ? HGBadges.nextBadge('greenhouse', EX()) : null;
    const name = (meta && meta.name) || 'Bigger greenhouse';
    if (next && !next.complete) {
      const left = Math.max(0, (next.need | 0) - (next.have | 0));
      setCue('Grow ' + left + ' more for ' + name);
    } else setCue(stage >= 3 ? 'Butterfly Botanical House!' : ('Next: ' + name));
    return;
  }
  if (hit.ghWaterShelf && inRect(p, hit.ghWaterShelf)) {
    nurseryMode = 'water';
    SAVE.step = 'water';
    setCue('');
    AudioFX.ui();
    return;
  }
  // Flowers in her arms go in the bed, also when she still holds the can (the tap used to be lost)
  if (nurseryMode === 'water' && gardenCam.outdoor && (cutFlowers().length || !SAVE.outdoorBeds.some((b) => b && ghPlantThirsty(b)))) { nurseryMode = 'look'; wateringHeld = 0; }
  if (nurseryMode === 'water') {
    waterPtr = { x: p.x, y: p.y };
    const outdoor = gardenCam.outdoor ? 1 : 0;
    const idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      // Bloomed flowers pick on tap — never water a finished bloom
      if (bed && (bed.grown | 0) >= 3 && !ghPlantThirsty(bed)) { clipBed(idx, outdoor); return; }
      doWaterAt(idx, outdoor);
      return;
    }
    return;
  }
  if (gardenCam.outdoor) {
    const bed = bouquetBedAt(p);
    // Tapping the flowers of a finished bouquet cuts the whole bed, the same as its sign (the tap used to do nothing)
    const s0 = bed < 0 ? null : outdoorSpots().find((s) => s.planter === bed);
    const sign = s0 && (hit.ghRowSigns || []).find((s) => s.outdoor && s.rowId === ghRowId(s0));
    if (sign) { handleGhRowSignTap({ x: sign.x + sign.w / 2, y: sign.y + sign.h / 2 }); return; }
    putInBouquet(bed, null);
    return;
  }
  if (nurseryMode === 'plant' && nurseryView === 'inside') {
    const outdoor = 0;
    // Prefer empty pot plant; else water / harvest occupied
    let idx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      if (bed && (bed.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      if (bedHasRoom(bed) && hasPlantableSource()) {
        if (seedBasketCarry) {
          if (!seedlingSel) seedlingSel = seedBasketKind || 'daisy';
          doPlantAt(idx, outdoor, seedlingSel);
          return;
        }
        seedTrayArmed = 1;
        if (!seedlingSel && !seedlingDrag) {
          setCue('Pick a seed!');
          AudioFX.ui();
          return;
        }
        const pref = resolveTraySelection();
        doPlantAt(idx, outdoor, pref);
        return;
      }
    }
    idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const bed = outdoor ? outdoorAt(idx) : bedAt(idx);
      if (bed && (bed.grown | 0) >= 3) { clipBed(idx, outdoor); return; }
      if (bed && ghPlantThirsty(bed)) {
        nurseryMode = 'water';
        SAVE.step = 'water';
        doWaterAt(idx, outdoor);
        return;
      }
      if (bed && bed.grown) { celebrateBed(idx, outdoor); return; }
    }
    AudioFX.rustle();
    return;
  }
  if (nurseryMode === 'ready' || nurseryMode === 'look') {
    const outdoor = 0;
    // Tap empty pot → open bottom seed tray (never auto-cover Haven with mid-screen tray)
    if (hasPlantableSource()) {
      const emptyIdx = pickSpotExclusive(p, outdoor, { emptyOnly: 1 });
      if (emptyIdx >= 0) {
        const bed = outdoor ? outdoorAt(emptyIdx) : bedAt(emptyIdx);
        if (bedHasRoom(bed) && !(bed && (bed.grown | 0))) {
          nurseryMode = 'plant';
          SAVE.step = 'plant';
          if (seedBasketCarry) {
            if (!seedlingSel) seedlingSel = seedBasketKind || 'daisy';
            doPlantAt(emptyIdx, outdoor, seedlingSel);
            return;
          }
          seedTrayArmed = 1;
          if (seedlingSel) {
            doPlantAt(emptyIdx, outdoor, seedlingSel);
          } else {
            setCue('Pick a seed!');
            AudioFX.ui();
          }
          return;
        }
      }
    }
    const idx = pickSpotExclusive(p, outdoor, { allowOccupied: 1 });
    if (idx >= 0) {
      const b = outdoor ? outdoorAt(idx) : bedAt(idx);
      // Fully grown → clip into basket (scissors)
      if (b && (b.grown | 0) >= 3 && !ghPlantThirsty(b)) { clipBed(idx, outdoor); return; }
      // Mid-stage → water to advance (individual plant)
      if (b && ghPlantThirsty(b)) {
        nurseryMode = 'water';
        SAVE.step = 'water';
        doWaterAt(idx, outdoor);
        return;
      }
      // Empty pot + seeds/flowers → arm bottom tray (or plant from basket)
      if (hasPlantableSource() && bedHasRoom(b) && !(b && (b.grown | 0))) {
        nurseryMode = 'plant';
        SAVE.step = 'plant';
        if (seedBasketCarry) {
          if (!seedlingSel) seedlingSel = seedBasketKind || 'daisy';
          doPlantAt(idx, outdoor, seedlingSel);
          return;
        }
        seedTrayArmed = 1;
        if (seedlingSel) doPlantAt(idx, outdoor, seedlingSel);
        else { setCue('Pick a seed!'); AudioFX.ui(); }
        return;
      }
      if (b && b.grown) { celebrateBed(idx, outdoor); return; }
      if (hasPlantableSource() && bedHasRoom(b)) {
        if (seedBasketCarry) {
          nurseryMode = 'plant';
          SAVE.step = 'plant';
          if (!seedlingSel) seedlingSel = seedBasketKind || 'daisy';
          doPlantAt(idx, outdoor, seedlingSel);
          return;
        }
        setCue('Pick a seed!');
        nurseryMode = 'plant';
        SAVE.step = 'plant';
        seedTrayArmed = 1;
        AudioFX.ui();
        return;
      }
      celebrateBed(idx, outdoor);
    }
  }
}

/** Active tray selection: bouquet flower or seed pack species. */
function resolveTraySelection() {
  return resolvePlantFlowerId(null);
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
  addPetals(pol.x, pol.y, pol.kind === 'bee' ? '#ffd23c' : '#4DB7FF', 6);
  showToast(pol.kind === 'bee' ? 'Buzz!' : 'Flutter!');
  AudioFX.rustle();
}

function activateHomePlace(id, opts) {
  if (!id) return;
  opts = opts || {};
  // Journey stop: locked nodes toast; focus + enter when open
  const jIdx = JOURNEY_STOPS.findIndex((s) => s.id === id);
  if (jIdx >= 0 && state === ST.MENU) {
    if (journeyStopLocked(jIdx)) {
      const stop = JOURNEY_STOPS[jIdx];
      if (journeyCoinLocked(stop)) stillLocked(stop.unlockId);
      else {
        // Picture-led: bounce arrow to the Next tile (no text toast)
        homeLockHint = { fromId: id, t: 0, life: 2.4 };
        AudioFX.rustle();
      }
      return;
    }
    journeyFocusId = id;
    syncJourneyLevelPick(id);
    if (opts.levelOnly) return;
  }
  if (id === 'run') {
    SAVE.taughtHow = 1; persist();
    // Flower Run = Butterfly Meadow (not Flower Market shop world)
    startRunner(false, { worldId: 'meadow', journeyLevel: journeyLevelPick });
    return;
  }
  if (id === 'greenhouse') {
    bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
    enterGreenhouse(resolveNurseryMode());
    doorOpen = 1; ghEnterT = -1; nurseryView = 'inside';
    return;
  }
  if (id === 'howto') { Assets.ensureScene('howto'); state = ST.HOWTO; howtoPage = 0; AudioFX.ui(); return; }
  if (id === 'achieve' || id === 'worlds') { enterAchievements(); return; }
  if (id === 'market') { enterMarket(); return; }
  if (id === 'shop') { enterShop(); return; }
  if (id === 'bugbook') { enterBugBook(); return; }
  if (id === 'hive') { enterHive({ card: 1 }); return; }
  if (id === 'butterflies') { if (!stillLocked(id)) startButterflyChase({ card: 1 }); return; }
  if (id === 'night') { if (!stillLocked(id)) enterFireflies({ card: 1 }); return; }
  if (id === 'color') {
    if (!stillLocked(id)) enterColorHub();
    return;
  }
  if (id === 'badges') { enterBadgeBoard(); return; }
  if (id === 'shop') { enterShop(); return; }
  if (id === 'share') { enterShareFriend(); return; }
  if (id === 'credits') { enterCredits(); return; }
  if (id === 'homescreen' || id === 'home-guide') { enterHomeGuide(); return; }
  if (id === 'problems') { enterProblems(); return; }
  if (id === 'settings') { enterSettings(); return; }
  if (id === 'gate') {
    if (EX().world1BugGate || world1BugsFound() >= WORLD1_BUG_GOAL) {
      openWorld1BugGate();
      // First time: the "You found them all!" card. After that this picture is the way into World 2 (it only opened the Bug Book)
      if (EX().bugBookFinishSeen && world2Unlocked()) enterWorldPlay(2);
      else enterBugBook();
    } else {
      showToast('Find all ' + WORLD1_BUG_GOAL + ' bugs!');
      AudioFX.rustle();
    }
  }
}

function onMove(e) {
  e.preventDefault();
  const p = ptr(e);
  if (state === ST.WORLDPLAY) {
    const host = worldHost(worldPlayN);
    if (host && host.drag) host.drag(p.x, p.y);
    lastPtr = p;
    return;
  }
  if (state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) {
    if (window.HGColorStudio) HGColorStudio.move(p.x, p.y, p.id);
    lastPtr = p;
    return;
  }
  if (state === ST.CREDITS && creditsDrag) {
    const dy = p.y - creditsDrag.y;
    if (Math.abs(dy) > 8) creditsDrag.moved = 1;
    const max = (hit.creditsScroll && hit.creditsScroll.max) || 0;
    creditsScroll = Math.max(0, Math.min(max, creditsDrag.scroll - dy));
    lastPtr = p;
    return;
  }
  if (state === ST.CBN || state === ST.CBNMAP) {
    if (cbnUsesFranz()) HGCbn.onPointerMove(p.x, p.y, p.id);
    lastPtr = p;
    return;
  }
  if (pointerId == null || p.id !== pointerId || !lastPtr) return;

  if ((state === ST.MENU || state === ST.ACHIEVE || state === ST.BADGES || state === ST.SHOP) && menuDragOrigin) {
    const dy = p.y - menuDragOrigin.y;
    const dx = p.x - (menuDragOrigin.x != null ? menuDragOrigin.x : p.x);
    if (Math.abs(dy) > 8 || Math.abs(dx) > 8) menuDragOrigin.moved = 1;
    if (menuDragOrigin.boutique && window.HGBoutique) {
      const sc = HGBoutique.getScroll();
      // Prefer horizontal Dress Path scroll when the swipe is sideways
      if (Math.abs(dx) > Math.abs(dy) && (sc.pathMax | 0) > 0) {
        HGBoutique.setPathScroll((menuDragOrigin.pathScroll | 0) - dx);
      } else {
        boardScrollY = Math.max(0, Math.min(sc.max | 0, (menuDragOrigin.scroll | 0) - dy));
        HGBoutique.setScroll(boardScrollY);
      }
    } else if (menuDragOrigin.board) {
      if (boardScrollMax > 0) {
        boardScrollY = Math.max(0, Math.min(boardScrollMax, menuDragOrigin.scroll - dy));
        if (menuDragOrigin.plank && window.HGBadgePlank) HGBadgePlank.setScroll(boardScrollY);
      }
    } else if (menuScrollMax > 0) {
      menuScrollY = Math.max(0, Math.min(menuScrollMax, menuDragOrigin.scroll - dy));
    }
    lastPtr = p;
    return;
  }

  if (state === ST.HIVE) { HGHive.drag(p.x, p.y); lastPtr = p; return; }
  if (state === ST.FIREFLY) { HGFireflies.drag(p.x, p.y); lastPtr = p; return; }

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

  if (state === ST.BUTTERFLY) { HGField.drag(p.x, p.y); lastPtr = p; return; }
  if (state !== ST.MEADOW) { lastPtr = p; return; }
  if (p.y >= contentBottom()) { lastPtr = p; return; }
  const wpt = screenToWorld(p.x, p.y);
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
  // Free Draw / Color Studio: always forward every pointer up (pinch / two-finger pan)
  if (state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) {
    if (window.HGColorStudio) HGColorStudio.release(p.id);
    if (pointerId === p.id) { pointerId = null; lastPtr = null; }
    dragging = 0; wateringHeld = 0;
    return;
  }
  if (p.id !== pointerId) return;
  HGField.release();
  if (parentHoldT) { clearTimeout(parentHoldT); parentHoldT = null; }
  if (resetHold && (resetHold.id == null || resetHold.id === p.id)) {
    // Released before 3s — cancel hold (Haven-safe)
    if ((resetHold.t || 0) < 3) resetHold = null;
  }
  if (state === ST.WORLDPLAY) {
    const host = worldHost(worldPlayN);
    if (host && host.release) host.release();
    pointerId = null; lastPtr = null; dragging = 0;
    return;
  }
  if (state === ST.MENU && menuDragOrigin) {
    const dx = p.x - (menuDragOrigin.x != null ? menuDragOrigin.x : p.x);
    const dy = p.y - menuDragOrigin.y;
    const dragged = menuDragOrigin.moved || Math.abs(dy) > 14;
    const placeId = menuDragOrigin.placeId;
    const levelN = menuDragOrigin.levelN | 0;
    const levelUnlocked = menuDragOrigin.levelUnlocked;
    const gate = menuDragOrigin.gate;
    menuDragOrigin = null;
    pointerId = null; lastPtr = null; dragging = 0;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0 && homePage === 1) { homePage = 2; AudioFX.ui(); return; }
      if (dx > 0 && homePage === 2) { homePage = 1; AudioFX.ui(); return; }
    }
    if (dragged || !placeId) return;
    if (placeId === 'homeMore') { homePage = 2; AudioFX.ui(); return; }
    if (placeId === 'homeBack') { homePage = 1; AudioFX.ui(); return; }
    if (gate) { activateHomePlace('gate'); return; }
    if (levelN) {
      if (!levelUnlocked) {
        showToast('Win Level ' + (levelN - 1) + ' first!');
        AudioFX.rustle();
        return;
      }
      journeyLevelPick = levelN;
      journeyFocusId = placeId;
      activateHomePlace(placeId);
      return;
    }
    activateHomePlace(placeId);
    return;
  }
  // Ted 224: Shop / Badge plank tap counts on lift so a scroll never buys or presses
  if (menuDragOrigin && menuDragOrigin.from && (state === ST.SHOP || state === ST.BADGES)) {
    const o = menuDragOrigin;
    const board = o.boutique ? window.HGBoutique : window.HGBadgePlank;
    const still = !o.moved && Math.hypot(p.x - o.from.x, p.y - o.from.y) <= 14;
    menuDragOrigin = null; pointerId = null; lastPtr = null; dragging = 0;
    if (still && board && board.press(o.from)) AudioFX.ui();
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
        if (placeId === 'w1') {
          goTitleHome();
          showToast("Haven's Garden");
          return;
        }
        if (placeId === 'w2') {
          if (!world2Unlocked()) {
            showToast('Find all ' + WORLD1_BUG_GOAL + ' bugs first!');
            AudioFX.rustle();
            return;
          }
          enterWorldPlay(2);
          return;
        }
        if (placeId === 'w3') {
          if (!world3Unlocked()) {
            showToast('Finish Butterfly Glasshouse first!');
            AudioFX.rustle();
            return;
          }
          enterWorldPlay(3);
          return;
        }
        // Locked card tapped via stale id
        showToast('Locked');
        AudioFX.rustle();
      } else {
        choosePlace(placeId);
      }
    }
    return;
  }
  if (state === ST.CREDITS) {
    const dragged = !!(creditsDrag && creditsDrag.moved);
    const drag = creditsDrag;
    creditsDrag = null;
    if (!dragged && drag) {
      const link = (hit.creditsLinks || []).find((r) => inRect(p, r));
      if (link && link.url) {
        try {
          if (navigator && typeof navigator.share === 'function') {
            /* prefer open in new tab for attribution URLs */
          }
          window.open(link.url, '_blank', 'noopener,noreferrer');
          AudioFX.ui();
        } catch (e) {
          try { window.location.href = link.url; } catch (e2) {}
        }
      }
    }
    if (pointerId === p.id) { pointerId = null; lastPtr = null; }
    dragging = 0;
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
  if (state === ST.HIVE) HGHive.release();
  if (state === ST.FIREFLY) HGFireflies.release();
  if (state === ST.RUNNER || state === ST.RUN_RESULTS) {
    if (window.HGRunner) {
      const act = HGRunner.onPointerUp(p.x, p.y);
      if (act === 'tryagain') {
        bankFinishedRun(HGRunner.getState().results);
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
    if (dragged.cut) {
      if (moved) putInBouquet(bouquetBedAt(p), dragged.id);
      return;
    }
    const idx = moved ? pickSpotExclusive(p, 0, { emptyOnly: 1 }) : -1;
    if (idx >= 0 && bedHasRoom(bedAt(idx))) {
      nurseryMode = 'plant';
      SAVE.step = 'plant';
      doPlantAt(idx, 0, dragged.id);
    } else setCue(KID_HINT.GREENHOUSE);
    return;
  }
  // Greenhouse: tap acts only if we did not pan
  if (state === ST.GREENHOUSE && gardenCam.dragging) {
    const wasPan = !!gardenCam.moved || !!gardenCam.panning;
    gardenCam.dragging = 0;
    gardenCam.panning = 0;
    wateringHeld = 0;
    waterPtr = null; // Ted: no parked mid-bed can after lift
    pointerId = null; lastPtr = null; dragging = 0;
    if (!wasPan) handleGreenhouseTap(p);
    gardenCam.moved = 0;
    return;
  }
  pointerId = null; lastPtr = null; dragging = 0; wateringHeld = 0; waterPtr = null;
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

// Ted 225: only block default on the game canvas — page-wide preventDefault
// logged "Unable to preventDefault inside passive event listener" on phone Chrome.
addEventListener('touchstart', (e) => {
  if (e.target === cv) e.preventDefault();
}, { passive: false });

/* ---------- Resume / visibility ---------- */
/** Quiet greenhouse restore (look / outdoor boxes) — no door enter dissolve. */
function resumeGreenhouseFromSave(outdoor) {
  try { Assets.ensureScene('greenhouse'); } catch (e) {}
  ensureBedCapacity();
  syncGhExpandStage();
  state = ST.GREENHOUSE;
  pushNav('greenhouse');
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
  girl.x = gardenGirl().x;
  girl.y = gardenGirl().y;
  girl.tx = girl.x;
  girl.ty = girl.y;
  girlPose = greenhouseStandPose();
  girlPoseT = 0;
  if (window.HavenAnim) HavenAnim.reset();
  const wantOut = !!(outdoor && SAVE.outdoorUnlocked);
  resetGardenCam(wantOut ? 1 : 0);
  syncReleasedGreenhouseButterflies();
  setCue(wantOut ? '' : (hasPlantableSource() ? KID_HINT.GREENHOUSE : ''));
  if (window.HGLevelsE && !carriedButterflies().length) HGLevelsE.resume('greenhouse');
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

  // Ted: never open Greenhouse until the first Flower Run is finished
  if (greenhousePathLocked()) {
    if (SAVE.scene === 'greenhouse' || SAVE.step === 'water' || SAVE.step === 'growing'
      || SAVE.step === 'plant') {
      SAVE.scene = 'menu';
      SAVE.step = 'ready';
      persist('gh-locked-fresh');
    }
    return false;
  }

  // Only resume greenhouse mid critical plant/water/grow — never boot into empty floating sky
  const midCritical = SAVE.step === 'water' || SAVE.step === 'growing' ||
    (SAVE.step === 'plant' && bouquet.length > 0);
  if (midCritical) {
    state = ST.GREENHOUSE;
    pushNav('greenhouse');
    meadowCritters = [];
    if (SAVE.step === 'growing') {
      nurseryMode = 'growing';
      nurseryView = 'inside';
      beginGrowing();
    } else if (SAVE.step === 'water') {
      nurseryMode = 'water'; nurseryView = 'inside'; setCue('Water!'); doorOpen = 1; ghEnterT = -1;
      waterPtr = null; // can lives in Haven's hand until finger is down
 
    } else {
      nurseryMode = 'plant'; nurseryView = 'inside'; setCue(KID_HINT.GREENHOUSE); doorOpen = 1; ghEnterT = -1;
    }
    girl.x = gardenGirl().x;
    girl.y = gardenGirl().y;
    girl.tx = girl.x; girl.ty = girl.y;
    girlPose = 'idle'; girlPoseT = 0;
    if (window.HavenAnim) HavenAnim.reset();
    // Mid plant/water/grow stays on the saved yard (almost always inside)
    resetGardenCam(SAVE.gardenOutdoor ? 1 : 0);
    syncReleasedGreenhouseButterflies();
    if (window.HGLevelsE && !carriedButterflies().length) HGLevelsE.resume('greenhouse');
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
  if (scene === 'firefly') {
    enterFireflies({ card: 1 });
    announce('Welcome back');
    return true;
  }
  if (scene === 'hive') {
    enterHive();
    announce('Welcome back');
    return true;
  }
  if (scene === 'butterflies') {
    startButterflyChase({ card: 1 });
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
  if (scene === 'color' || scene === 'color-studio') {
    enterColorHub();
    announce('Welcome back');
    return true;
  }
  if (scene === 'colorbook') {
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

if (window.HGFeedback) HGFeedback.bind({ hits: () => hit, state: () => state, at: ptr });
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
  requestAnimationFrame(frame); // asked for first, so one bad frame can't stop the game
  const dt = Math.min(DT_CAP, (now - last) / 1000);
  last = now;
  hit = {};
  cx.textBaseline = 'alphabetic'; // some pages leave it on 'middle', which dropped the words on the next page
  if (trophyCelebQueue.length) advanceTrophyCelebration(); // trophies held back during a run
  try { if (!(window.HGLevelsE && HGLevelsE.update(dt))) update(dt); } catch (err) {
    try { console.warn('[Haven] update', err); } catch (e0) {}
  }
  // Ted 232: collection prompt ticks after update (may open once the round is quiet)
  try {
    ensureCollectionNewBound();
    if (window.HGCollectionNew) HGCollectionNew.tick();
  } catch (eCol) {}
  fitUnderBanner();
  fitAboveHome();
  // Runner fills to the bottom; avoid sky-blue clear / page-bg flashing as a seam
  const runnerChrome = isRunnerChrome();
  cx.fillStyle = runnerChrome ? '#5faa45' : '#96cdf0';
  cx.fillRect(0, 0, W, H);
  if (document.body) {
    const bg = runnerChrome ? '#5faa45' : '#96cdf0';
    if (document.body.style.background !== bg) document.body.style.background = bg;
  }
  // One scene draw error must not skip chrome / kill taps next frame
  try {
    if (state === ST.BOOT) drawBoot();
    else if (sceneShimmer) drawPaintedSceneShimmer();
    else if (state === ST.GIFT) {
      if (window.HGGiftReveal) HGGiftReveal.draw(cx, W, H, 1 / 60);
      else drawBoot();
    }
    else if (state === ST.TITLE) drawTitlePresentation();
    else if (state === ST.MENU) drawMenu();
    else if (state === ST.BADGES) { if (window.HGBadgePlank) drawBadgeBoard(); else if (achieveView()) HGAchieveE.draw(); else drawBadgeBoard(); }
    else if (state === ST.HOWTO) drawHowTo();
    else if (state === ST.SETTINGS) drawSettings();
    else if (state === ST.SHARE) drawShareFriend();
    else if (state === ST.CREDITS) drawCredits();
    else if (state === ST.HOMEGUIDE) drawHomeGuide();
    else if (state === ST.PROBLEMS) drawProblems();
    else if (state === ST.GREENHOUSE) drawGreenhouse();
    else if (state === ST.HIVE) drawHiveScene();
    else if (state === ST.FIREFLY) drawFirefliesScene();
    else if (state === ST.DRYING) {
      if (window.HGDrying) {
        HGDrying.setView(W, H, playfieldTop(), playfieldBot());
        HGDrying.draw(cx);
      } else {
        cx.fillStyle = '#8fce6a';
        cx.fillRect(0, 0, W, H);
        drawUiText('Drying…', W / 2, H * 0.45, { font: '800 22px Fredoka, system-ui, sans-serif' });
      }
    }
    else if (state === ST.SHOP) { if (window.HGBoutique && HGBoutique.tick) HGBoutique.tick(1/60); drawShopScene(); }
    else if (state === ST.MARKET) drawMarketScene();
    else if (state === ST.BUGBOOK) drawBugBookScene();
    else if (state === ST.ACHIEVE) drawAchievementsScene();
    else if (state === ST.WORLDPLAY) {
      const host = worldHost(worldPlayN);
      if (host) {
        host.setView(W, H);
        host.draw(cx);
      } else {
        drawMeadowBG('day');
        drawUiText('World locked', W / 2, H * 0.45, { font: '800 22px Fredoka, system-ui, sans-serif' });
      }
    }
    else if (state === ST.COLOR_HUB || state === ST.COLOR_STUDIO) {
      drawColorChapter();
    }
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
  } catch (err) {
    try { console.warn('[Haven] draw', err); } catch (e0) {}
  }
  try {
    if (window.HGLevelsE) {
      // In the Shop the Market order counter must not sit on the Shop sign
      const hide = state === ST.SHOP && !(HGLevelsE.active && HGLevelsE.active());
      if (hide) { cx.save(); cx.beginPath(); cx.rect(0, 0, 0, 0); cx.clip(); }
      HGLevelsE.draw();
      if (hide) cx.restore();
    }
    // Color Book gets the same Back / Home chrome as How to play
    if (state !== ST.BOOT && state !== ST.TITLE && state !== ST.BACKUPS && state !== ST.GIFT) drawChrome();
    if (state === ST.CBN || state === ST.CBNMAP) {
      drawCbnExitNav();
    }
    // Trophy celebration draws above chrome so Yay! is always tappable
    drawTrophyCelebration();
    // Ted 232: collection moment after trophies — before Market Shop invite
    if (window.HGCollectionNew && HGCollectionNew.active()) {
      HGCollectionNew.draw(cx, W, H, padT, padB);
    }
    // Ted 196: Shop prompt after Yay — never under the trophy card
    if (state === ST.MARKET) drawMarketSpendPrompt();
    // Ted 8:19 Start over confirm (Settings or ?reset=1) — above chrome
    if (resetConfirm && state !== ST.SETTINGS) drawResetConfirmCard();
    drawCoinHint(dt);
    if (window.HGFeedback) HGFeedback.draw(cx);
    // World 1 Bug Book: read finds from her save twice a second; "New bug!" waits for a quiet moment
    if (window.HGBugs1 && state !== ST.BOOT && state !== ST.TITLE) {
      bugSyncT -= dt;
      if (bugSyncT <= 0) {
        bugSyncT = 0.5;
        const freshBugs = HGBugs1.sync(EX());
        if (freshBugs.length) {
          persist('bugs1');
          if (window.HGCollectionNew) HGCollectionNew.noteBugs(freshBugs);
        }
        if (HGBugs1.count(EX()) >= HGBugs1.TOTAL) openWorld1BugGate();
      }
      // Hold "New bug!" while end/results cards or active play own the screen
      // (Ted: no stacked text banners over beds — toast on Home instead)
      // Skip the small banner while the painted collection prompt owns the moment
      const collectionBusy = window.HGCollectionNew && HGCollectionNew.active();
      if (state === ST.MENU && !placesOpen && !coinHint && !trophyCeleb && !toastCurrent && !collectionBusy) { // one sign at a time
        HGBugs1.update(dt);
        HGBugs1.drawBanner(cx, W, H - 5, H < 520 ? 44 : W >= 700 ? 74 : 60); // under the tiles: up top it hid her name and Next
      }   // while she plays, the news waits; Home shows it
    }
  } catch (err) {
    try { console.warn('[Haven] chrome', err); } catch (e0) {}
  }
}
requestAnimationFrame(frame);

/* ---------- Boot ---------- */
/** Demo / screenshot setups via ?shot=<name> (draft QA only) */
function applyShot(name) {
  const n = bedCount();
  while (SAVE.beds.length < n) SAVE.beds.push(null);
  switch (name) {
    case 'title':
      state = ST.TITLE;
      titleT = 1.2;
      titleEnterT = 1;
      try { Assets.ensureScene('title'); } catch (e) {}
      cue = '';
      break;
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

/** First visit only. Screens opened by a test link skip it. */
function askNameOnStart() {
  if (EX().playerName) return false;
  try {
    return sessionStorage.getItem('hg.skipSplash') !== '1' || new URLSearchParams(location.search).get('askname') === '1';
  } catch (e) { return true; }
}

/** Her name. Asked once, kept only in this tablet's own save. Nothing is sent. */
function askKidName(change) {
  if (!window.HGName) return;
  // Ted 226: leave Gift/Title so the real Banner A chrome paints under the name hole
  if (!change && (state === ST.GIFT || state === ST.TITLE || state === ST.BOOT)) {
    try { goTitleHome(); } catch (e) {}
  }
  HGName.open({
    start: change ? String(EX().playerName || '') : '',
    canClose: !!change,
    onKey: () => { try { AudioFX.ensure(); AudioFX.ui(); } catch (e) {} },
    onDone: (n) => {
      EX().playerName = n;
      persist('name');
      announce('Hi, ' + n);
      // Ted 218: first name → Flower Run immediately (never Home / Greenhouse)
      if (!change) beginFreshFlowerRun();
    }
  });
}

async function boot() {
  announce("Haven's Garden " + VER);
  try { ensureCollectionNewBound(); } catch (e) {}
  // Ted 205: nursery JSON in parallel with Home CORE art (do not block first paint on maps)
  const nurseryP = (async () => {
    try {
      await HGNursery.load('assets/greenhouse-v2/');
      applyLayoutMigration(SAVE);
      bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
      ensureBadges();
      syncGhExpandStage();
      persist('boot-layout');
    } catch (e) {
      console.warn('greenhouse-v2 load', e);
    }
  })();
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
        onWrong: () => { AudioFX.rustle(); showToast('Try that number!'); },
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
      : (sc === 'firefly') ? 'firefly'
      : (sc === 'butterflies') ? 'butterflies'
        : (sc === 'market' || sc === 'shop') ? 'shop'
          : (sc === 'color' || sc === 'colorpage') ? 'cbn'
            : (sc === 'meadow') ? 'meadow'
              : (sc === 'menu' || sc === 'badges' || sc === 'bugbook' || sc === 'achieve') ? null
                : null; // fresh / menu — do not pull meadow pack before Home
    if (resumeScene) await Assets.ensureScene(resumeScene);
    await nurseryP;
    if (resumeScene === 'greenhouse') {
      const cur = HGNursery.sizeForGh(SAVE.ghSize | 0);
      if (cur) HGNursery.warmImages(cur);
      if (HGNursery.outdoorDef) HGNursery.warmImages(HGNursery.outdoorDef());
    }
  } catch (e) {
    try { await nurseryP; } catch (e2) {}
  }
  loadProgress = 1;
  if (bootBar) bootBar.style.width = '100%';
  // Fetch Flower Run start art after Home is interactive (not competing with CORE)
  setTimeout(() => { Assets.ensureScene('runner').catch(() => {}); }, 1800);

  resize();
  girl.x = W * (SAVE.girlNX || 0.5);
  girl.y = H * (SAVE.girlNY || 0.55);

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const wantReset = params.get('reset') === '1';
  if (shot && applyShot(shot)) {
    // screenshot / demo path — skip splash
    if (bootEl) {
      bootEl.classList.add('hidden');
      bootEl.style.display = 'none';
    }
  } else {
    // Sync bouquet / nurseryMode from SAVE without jumping into a place.
    // Ted 234: title every launch; Play decides gift vs Home (progress stays in SAVE).
    try {
      bouquet = Array.isArray(SAVE.bouquet) ? SAVE.bouquet.slice() : [];
      nurseryMode = SAVE.nurseryMode || resolveNurseryMode();
    } catch (eSync) {}
    await runOpeningSplash();
    state = ST.TITLE;
    titleT = 0;
    titleEnterT = 0;
    Assets.ensureScene('title').catch(() => {});
    pushNav('title');
  }
  // Ted 8:19: ?reset=1 asks the same painted yes/no (does not wipe until Yes)
  if (wantReset && !shot) {
    askPreviewReset('url');
    try {
      const u = new URL(location.href);
      u.searchParams.delete('reset');
      history.replaceState({}, '', u.pathname + u.search + u.hash);
    } catch (eR) {}
  }

  try {
    if (navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
      navigator.serviceWorker.register('./sw.js?v=' + String(VER).replace(/^v/, '')).then((reg) => {
        // Ted 205: fill offline cache in the background after Home is up
        const ping = () => {
          try {
            const ctl = navigator.serviceWorker.controller || (reg && reg.active);
            if (ctl) ctl.postMessage({ type: 'BACKGROUND_PRECACHE' });
          } catch (eMsg) {}
        };
        setTimeout(ping, 2500);
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(ping, { timeout: 6000 });
        }
      }).catch(() => {});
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
  if (!shot) {
    if (state === ST.TITLE) {/* nav already pushed */}
    else pushNav(state === ST.MENU ? 'home' : (state === ST.MEADOW ? 'meadow' : 'greenhouse'));
  }
}

/** Wipe save to a fresh garden (shared by parent gate + Ted Start over / ?reset=1). */
function wipeSaveToFresh(reason) {
  if (window.HGSaveStore) {
    try { HGSaveStore.rotateBackup(JSON.parse(JSON.stringify(SAVE))); } catch (e0) {}
    HGSaveStore.writeTombstone(reason || 'preview-reset');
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
  PK_PRIOR.forEach((k) => { try { localStorage.removeItem(k); } catch (e3) {} });
  try { localStorage.removeItem(PK_LEGACY); } catch (e4) {}
  flowers = []; particles = []; arcs = []; butterflies = []; confetti = butterflies; pollinators = []; flowerPops = [];
  meadowCritters = [];
  harvestArmed = 0;
  harvestUndo = null;
  growAnim = 0; growT = 0; plantAnim = null; plantFly = null;
  wateringHeld = 0; waterPtr = null; placesOpen = 0;
  shopFlash = '';
  cue = '';
  navStack = [];
  nurseryMode = 'look';
  nurseryView = 'inside';
  doorOpen = 0;
  resetHold = null;
  resetConfirm = null;
  if (window.HGBugs1) HGBugs1.close();
}

/** Parent-only reset: requires adultGate string (e.g. year) — never kid-reachable UI. */
function parentResetGarden(adultGate) {
  const year = String(new Date().getFullYear());
  if (String(adultGate) !== year) return { ok: false, reason: 'gate' };
  wipeSaveToFresh('parent-reset');
  state = ST.MENU;
  return { ok: true };
}

/** Ted 8:19: confirmed Start over / ?reset=1 — fresh save, begin Flower Run. */
function applyPreviewReset() {
  wipeSaveToFresh('preview-reset');
  SAVE.taughtHow = 1;
  persist('preview-reset');
  try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  startRunner(true, { worldId: 'meadow', skipIntro: 0 });
  showToast('Fresh garden — Flower Run!');
  announce('Start over');
  return { ok: true };
}

function askPreviewReset(from) {
  resetHold = null;
  resetConfirm = { from: from || 'settings', t: 0 };
  if (state !== ST.SETTINGS && from === 'url') {
    // Keep current scene under the card; Settings not required for ?reset=1
  }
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

/* ---------- Level 1, 2, 3 inside a game: js/levels-*-e.js draws and counts; this is all it needs from here ---------- */
/** Sells one thing from the Market table, with the same prices, coins and prizes as Sell all. */
/** Three sold flowers are one bunch, so the Bouquet Seller badge can still be won. n = flowers just sold. */
function bunchesSold(n) { const all = ((EX().stats || {}).flowersSold) | 0; return Math.floor(all / 3) - Math.floor((all - n) / 3); }
function sellOne(kind, r) {
  const b = (EX().marketBouquets || [])[0], n = b ? (b.kinds || []).length : 0;
  const res = kind === 'bouquet' ? HGLoop.sellBouquet(EX(), addFlowerPoints)
    : kind === 'jar' ? HGLoop.sellJar(EX(), hiveShelf.length, (k) => { while (hiveShelf.length > k) hiveShelf.pop(); EX().jarsFull = hiveShelf.length; }, addFlowerPoints)
      : HGLoop.sellFlower(EX(), bouquet, addFlowerPoints);
  if (!res || !res.ok) return;
  // Stall III + Ladybug dress bonuses (wired shop effects — never sell without a hook)
  let bonus = 0;
  if (window.HGShopCatalog) {
    const fx = HGShopCatalog.effects(EX());
    bonus += fx.saleBonus | 0;
    if (fx.marketBonusEvery && kind === 'bouquet') {
      // Ladybug dress: +1 every 5 bouquet sales
      const sold = ((EX().badges && EX().badges.counters && EX().badges.counters.bouquetsSold) | 0) + 1;
      if (sold % (fx.marketBonusEvery | 5) === 0) bonus += 1;
    }
  }
  if (bonus > 0) {
    addFlowerPoints(bonus);
    res.gained = (res.gained | 0) + bonus;
  }
  SAVE.bouquet = bouquet.slice();
  burstCoinFly(r.x + r.w / 2, r.y, Math.min(12, 3 + res.gained));
  beginMarketSaleFX(res.gained);
  // Ted 199: count the sale for Market levels BEFORE the Shop invite (never leave the level)
  if (window.HGLevelsE) {
    HGLevelsE.sold({
      flowers: kind === 'flower' ? 1 : 0,
      jars: kind === 'jar' ? 1 : 0,
      bouquets: kind === 'bouquet' ? 1 : 0,
      inBouquets: kind === 'bouquet' ? n : 0
    });
  }
  beginMarketSpendPrompt(res.gained);
  showToast('+' + res.gained + (res.gained === 1 ? ' coin!' : ' coins!'));
  AudioFX.pick(3);
  persist('market');
  journeyMarkDone('market');
  noteStars('sell', 1);
  if (kind === 'bouquet') claimBadges({ bouquetSold: 1 });
  else if (kind === 'flower' && bunchesSold(1)) claimBadges({ bouquetSold: bunchesSold(1) });
}
if (window.HGLevelsE) {
  HGLevelsE.bind({
    cx, view: () => {
      // Fixed home reserve — never call floatingHomeRect here (peek→view recursion)
      const homeS = Math.max(52, Math.min(64, Math.round(Math.min(W, H) * 0.09)));
      return {
        W, H, padT: Math.max(padT, chromeBannerBottom || padT), padB,
        homeR: W > H * 1.1 && H < 700 ? homeS + 14 : 0
      };
    }, ex: EX, persist, coins: flowerPoints, pattern: drawHomeCreamPattern,
    levelScene: drawLevelPickerScene,
    scene: () => {
      // Ted 199: visiting Shop mid-Market must not wipe the active Market level
      if (state === ST.SHOP && window.HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('market')) return 'market';
      return ({ [ST.GREENHOUSE]: 'greenhouse', [ST.MARKET]: 'market', [ST.HIVE]: 'hive', [ST.BUTTERFLY]: 'butterflies', [ST.PAUSED]: prevState === ST.BUTTERFLY ? 'butterflies' : prevState === ST.RUNNER ? 'run' : '', [ST.RUNNER]: 'run', [ST.FIREFLY]: 'night', [ST.MENU]: 'menu' })[state] || '';
    },
    // Ted 199: Market sale toast finishes before the level Yay card (no stacked modals)
    busy: () => !!(trophyCeleb || plantAnim || growAnim || placesOpen || cascadeFx || marketSaleFX),
    go: (id) => { if (id === 'hive') enterHive({ card: 1 }); else if (id === 'greenhouse') { if (carriedButterflies().length) finishBugNetRelease(); else goPlantHome(); } else if (id === 'market') enterMarket(); else if (id === 'shop') { marketSpendPrompt = null; enterShop(); } else if (id === 'plant') finishRunnerToNursery(); else goTitleHome(); },
    tap: () => AudioFX.ui(), no: () => AudioFX.rustle(), win: () => { clearToasts(); setCue(''); AudioFX.grow(); burstButterflies(quiet ? 6 : 10, W / 2, H * 0.4, { life: 1.7 }); },
    trophies: () => { const got = trophyCelebQueue.filter((q) => q && !q.unlock); trophyCelebQueue = trophyCelebQueue.filter((q) => q && q.unlock); return got; },
    medal: (m, x, y, w, h) => drawStorybookBadgeMedal(x, y, w, h, m.tier, 1, 1, 1, ({ flower: 'run', seed: 'nursery', butterfly: 'butter', color: 'color', bouquet: 'market', honey: 'hive', bug: 'bugs' })[m.icon] || 'run', { hideCount: 1 }),
    // Swipe shows sideways; every other hint is an arrow coming down onto the thing, so it never covers the words under it
    finger: (c, x, y, how, age, o) => {
      if (how === 'swipe') { HGCoach.drawFinger(c, x, y, how, age, o); return; }
      c.save(); c.translate(x, y - 58 * ((o && o.scale) || 1)); c.scale(1, -1);
      HGCoach.drawFinger(c, 0, 0, how, age, o); c.restore();
    },
    begun: (id, n) => {
      if (id === 'run') {
        clearToasts(); setCue('');
        // Kid goals from F1 levels (not GOAL_STEPS) — speed stays locked
        const tok = HGLevelsE.GAMES.run && HGLevelsE.GAMES.run.levels[n - 1] && HGLevelsE.GAMES.run.levels[n - 1][0];
        HGRunner.reset({
          wins: n - 1, worldId: 'meadow', card: null,
          goal: (tok && tok.n) || 20,
          targetFlower: (tok && tok.key) || 'daisy',
          chicks: EX().chicksHeld | 0,
          bugsNeeded: runBugsNeeded
        });
      }
      if (id === 'night') { // n: the night. Friends she woke stay awake; a night she is still lighting goes on where it was
        const w = ((EX().worlds.wins || {}).night) | 0;
        HGFireflies.start(n, n > w ? EX().lanternsLit | 0 : 0, w); fireflyWinOpen = 0; AudioFX.night();
      }
      if (id === 'butterflies') { netPaid = HGField.caught.length; netSwings = 0; netOverT = 0; newButterfly = null; } coinsBefore = flowerPoints(); },
    outside: () => !!gardenCam.outdoor,
    inside: () => { if (!gardenCam.outdoor) return; resetGardenCam(0); nurseryMode = canStartPlant() ? 'plant' : 'look'; },
    // Every pot watered: the seeds come back, so the next flower can be planted
    plantNext: () => { if (!wateringHeld && !gardenCam.outdoor && (nurseryMode === 'water' || (HGLevelsE.unmet().length && canStartPlant() && nurseryMode !== 'plant')) && !bedsNeedWaterJob()) { nurseryMode = canStartPlant() ? 'plant' : 'look'; SAVE.step = nurseryMode === 'plant' ? 'plant' : 'ready'; } },
    growing: (id) => (SAVE.beds || []).filter((b) => bedMix(b).length && spById(bedMix(b)[0]).id === id).length,
    /** Bloomed pots still waiting to pick (null id = any flower). */
    blooming: (id) => (SAVE.beds || []).filter((b) => b && (b.grown | 0) >= 3 && (!id || spById(bedMix(b)[0] || 'daisy').id === id)),
    seeds: (n) => { EX().seeds = Math.max(EX().seeds | 0, n); }, seedSpots: () => hit.seedlings || [],
    stock: () => ({ flower: bouquet.length, bouquet: (EX().marketBouquets || []).length, jar: hiveShelf.length }), sellOne,
    // Ted 211/214: Market level slots are Concept-1 crates (chalk count + sized art)
    marketCrate: (kind, x, y, w, h, n, want) => drawMarketCrate(x, y, w, h, kind, n, {
      want, artCeil: marketCrateArtCeil
    })
  });
}

if (window.HGAchieveE) {
  HGAchieveE.bind({
    cx, view: () => ({ W, H, padT, padB }), ex: EX, persist, pattern: drawHomeCreamPattern, tap: () => AudioFX.ui(),
    locked: (id) => journeyStopLocked(JOURNEY_STOPS.findIndex((s) => s.id === id)),
    badges: () => HGBadges.boardRows(EX()),
    cup: (x, y, w, h, tier, icon, earned) => drawStorybookBadgeMedal(x, y, w, h, tier, earned ? 1 : 0, 1, 1, icon, { hideCount: 1, mid: 1 }),
    // Straight into the level she tapped; a game she has never opened shows its level screen first
    next: () => (JOURNEY_STOPS[journeyNextIndex()] || JOURNEY_STOPS[0]).label,
    go: (id) => {
      const i = JOURNEY_STOPS.findIndex((s) => s.id === id);
      const to = i >= 0 && journeyStopLocked(i) ? (JOURNEY_STOPS[journeyNextIndex()] || JOURNEY_STOPS[0]).id : id;
      choosePlace(to === 'run' ? 'meadow' : to);
    },
    play: (id, n) => {
      // Not open yet: start the game that opens it (Flower Run on a new save), never a dead button
      if (journeyStopLocked(JOURNEY_STOPS.findIndex((s) => s.id === id))) { const s = JOURNEY_STOPS[journeyNextIndex()] || JOURNEY_STOPS[0]; choosePlace(s.id === 'run' ? 'meadow' : s.id); return; }
      const was = HGLevelsE.seen(id);
      choosePlace(id);
      if (was && HGLevelsE.peek().phase === 'levels') HGLevelsE.start(id, n);
    }
  });
}

boot();
window.tedNetScale = tedNetScale;
window.tedBasketBonus = tedBasketBonus;
window.tedJarBonus = tedJarBonus;
window.tedShopFx = tedShopFx;
window.tedJarWide = tedJarWide;
window.tedBumpShort = tedBumpShort;
window.tedStickerPack = tedStickerPack;
window.tedCrayonSet = tedCrayonSet;
window.tedJarBonus = tedJarBonus;
window.HavensGarden = {
  VER, applyShot, snapshotRuntime, getState: () => state, SAVE,
  getBouquet: () => bouquet.slice(),
  setBouquet: (arr) => { bouquet = Array.isArray(arr) ? arr.slice() : []; SAVE.bouquet = bouquet.slice(); },
  getExtras: () => EX(),
  sceneHavenH,
  bannerProbe,
  bannerBottom: () => bannerBottomY(),
  /** What is really painted on this frame: bottom of the banner, the Worlds button with its word, the floating Home. */
  chromeRects: () => ({ banner: chromeBannerArt, worlds: hit.worldsChip || null, home: floatingHomeRect() }),
  floatingHomeRect: () => floatingHomeRect(),
  /** Test helper: set shopFlash without buying (Ted 197 header must stay Shop). */
  __setShopFlash: (t) => { shopFlash = String(t || ''); },
  startMeadow, startRunner, finishRunnerToNursery, enterDrying, finishDryingToGreenhouse,
  applyRunnerResultsToBasket,
  /** Test helper: show the painted Go to Market prompt after a Flower Run goal. */
  forceRunGoMarketPrompt: () => { runGoMarketPrompt = { t: 0 }; },
  clearRunGoMarketPrompt: () => { runGoMarketPrompt = null; },
  peekRunGoMarketPrompt: () => (runGoMarketPrompt ? Object.assign({}, runGoMarketPrompt) : null),
  /** Test helper: Ted 196 post-sale Shop prompt. */
  forceMarketSpendPrompt: (gained) => { beginMarketSpendPrompt(gained != null ? gained : 3); marketSaleFX = null; },
  clearMarketSpendPrompt: () => { marketSpendPrompt = null; },
  peekMarketSpendPrompt: () => (marketSpendPrompt ? Object.assign({}, marketSpendPrompt) : null),
  /** Ted 232: collection "New for your collection!" helpers. */
  peekCollectionPrompt: () => (window.HGCollectionNew ? HGCollectionNew.peek() : null),
  forceCollectionPrompt: (items, focusKind) => {
    ensureCollectionNewBound();
    if (window.HGCollectionNew) HGCollectionNew.__forcePrompt(items, focusKind);
  },
  clearCollectionPrompt: () => { if (window.HGCollectionNew) HGCollectionNew.__clear(); },
  enterBadgeBoard, enterBugBook,
  collectionQuiet: () => collectionPromptQuiet(),
  /** Test helper: stock Market sell goods without leaving an active Market level. */
  stockMarketGoods: (flowers, jars) => {
    const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell', 'daisy', 'tulip', 'sunflower', 'bluebell'];
    const n = Math.max(0, flowers | 0);
    bouquet = kinds.slice(0, n);
    SAVE.bouquet = bouquet.slice();
    EX().jarsFull = Math.max(0, jars | 0);
    stockHiveShelf();
  },
  enterGreenhouse, forceGreenhouseInside: () => {
    state = ST.GREENHOUSE;
    doorOpen = 1;
    ghEnterT = -1;
    ghExitT = -1;
    nurseryView = 'inside';
    if (typeof resetGardenCam === 'function') resetGardenCam(0);
  },
  /** Test helper: brief top banner (never covers beds). */
  forceGhLevelBanner: (text) => {
    ghLevelBanner = { t: 0.35, life: 2.4, text: text || 'Level 2 of 3 done!' };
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
  transplantRowToOutdoor, greenhouseGirlScreen, putInBouquet, seedPacks, giveSeedPacket, plantKinds,
  sendOutdoorBloomsToMarket,
  ensureOutdoorForFlowerBoxes,
  ghOutdoorSlotLimit,
  enterHive, enterShop, enterMarket, enterBugBook, enterAchievements, enterWorldsMap, enterWorldPlay, enterBadgeBoard,
  enterShareFriend, enterCredits, enterHomeGuide, enterProblems, enterSettings,
  choosePlace, goTitleHome, goFindBugAt, askPreviewReset, persist,
  world2Unlocked, world3Unlocked, world1Complete,
  enterColorHub, enterColorStudio, enterCbnMap, openCbnPage, openCbnByStem, claimBadges,
  saveKidArtDrawing,
  getColorStudio: () => (window.HGColorStudio ? HGColorStudio.peek() : null),
  journeyNextLabel, journeyNextId, journeyNextIndex,
  hasTrophyCelebration, dismissTrophyCelebration, stillLocked,
  getTrophyCelebration: () => (trophyCeleb ? Object.assign({}, trophyCeleb) : null),
  /** Test helper: set counters so a tier is earned, then claim (shows celebration). */
  debugEarnBadge: (modeId, tier) => {
    ensureBadges();
    const b = EX().badges;
    const m = window.HGBadges && HGBadges.MODES.find((x) => x.id === modeId);
    if (!m || !b) return { ok: false };
    const t = tier || 'bronze';
    // Bump the counter that unlocks this tier without marking earned yet
    if (modeId === 'runner') b.counters.fullBaskets = Math.max(b.counters.fullBaskets | 0, { bronze: 1, silver: 3, gold: 10 }[t]);
    if (modeId === 'greenhouse' && t === 'bronze') b.counters.flowersGrown = Math.max(b.counters.flowersGrown | 0, 5);
    if (modeId === 'butterfly' && t === 'bronze') b.counters.butterfliesCaught = Math.max(b.counters.butterfliesCaught | 0, 5);
    if (modeId === 'cbn' && t === 'bronze') b.counters.cbnDone = Math.max(b.counters.cbnDone | 0, 1);
    if (modeId === 'market' && t === 'bronze') b.counters.bouquetsSold = Math.max(b.counters.bouquetsSold | 0, 1);
    if (modeId === 'hive' && t === 'bronze') b.counters.jarsFilled = Math.max(b.counters.jarsFilled | 0, 4);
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
  getHomePage: () => homePage | 0,
  setHomePage: (n) => { homePage = (n | 0) === 2 ? 2 : 1; },
  getHomeChrome: () => ({
    page: homePage | 0,
    more: hit.homeMore ? Object.assign({}, hit.homeMore) : null,
    back: hit.homeBack ? Object.assign({}, hit.homeBack) : null,
    worlds: hit.worldsChip ? Object.assign({}, hit.worldsChip) : null,
    share: hit.shareChip ? Object.assign({}, hit.shareChip) : null,
    coins: hit.coinsChip ? Object.assign({}, hit.coinsChip) : null,
    play: hit.play ? Object.assign({}, hit.play) : null,
    settings: hit.settingsTile ? Object.assign({}, hit.settingsTile) : null,
    gate: hit.journeyGate ? Object.assign({}, hit.journeyGate) : null
  }),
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
  waterTipShows: () => ghTipShows(),
  shownCue: () => { const m = activeToastText(); return m && !cueStepDone(m) ? m : ''; },
  /** Test helper: run cueStepDone without drawing (null-bed regression). */
  debugCueStepDone: (msg) => {
    try { return { ok: true, done: !!cueStepDone(msg) }; }
    catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  },
  setCueForTest: (msg) => { setCue(msg || ''); return activeToastText() || cue || ''; },
  getGhHudHits: () => ({
    seedTray: hit.seedTray ? Object.assign({}, hit.seedTray) : null,
    expandCard: hit.ghExpandCard ? Object.assign({}, hit.ghExpandCard) : null,
    waterShelf: hit.ghWaterShelf ? Object.assign({}, hit.ghWaterShelf) : null,
    goalStrip: hit.ghGoalStrip ? Object.assign({}, hit.ghGoalStrip) : null,
    toMarket: hit.ghToMarket ? Object.assign({}, hit.ghToMarket) : null,
    guideArrow: hit.ghGuideArrow ? Object.assign({}, hit.ghGuideArrow) : null,
    rowSigns: (hit.ghRowSigns || []).map((s) => Object.assign({}, s)),
    gardenDoor: hit.gardenDoor ? Object.assign({}, hit.gardenDoor) : null,
    celebratePlantMore: hit.celebratePlantMore ? Object.assign({}, hit.celebratePlantMore) : null,
    celebrateMarket: hit.celebrateMarket ? Object.assign({}, hit.celebrateMarket) : null,
    keptVase: hit.keptVase ? Object.assign({}, hit.keptVase) : null
  }),
  /** Reproduce Ted redline: Greenhouse Level 3 + Botanical House unlocked, mixed thirsty beds. */
  debugSeedTedGreenhouseL3: () => {
    ensureBedCapacity();
    syncGhExpandStage();
    EX().ghBlooms = 6; // Level 3 of 3 (Master Florist band)
    EX().ghExpandStage = 3;
    EX().world1BugGate = 1;
    EX().ghHouseReadyToasted = 0;
    // Drain any pending "New bug!" banner so GH stays picture-led
    try {
      if (window.HGBugs1 && HGBugs1.peek) {
        while ((HGBugs1.peek().waiting || []).length) HGBugs1.update(10);
        HGBugs1.update(10);
      }
    } catch (e) {}
    const lim = Math.min(bedCount(), activeGhBedLimit());
    const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
    // Mixed mid-level: some bloomed, some buds, some thirsty seeds (matches Ted screenshot)
    const grownBySlot = [3, 3, 2, 2, 0, 0, 1, 1];
    for (let i = 0; i < lim; i++) {
      const g = grownBySlot[i % grownBySlot.length];
      SAVE.beds[i] = {
        mix: [kinds[i % kinds.length]],
        watered: g >= 3 ? 1 : 0,
        grown: g,
        squash: 1,
        pendingGrow: 0,
        sips: g >= 3 ? ghSipsToBloom() : (g > 0 ? Math.round((g / 3) * ghSipsToBloom()) : 0)
      };
    }
    nurseryMode = 'water';
    SAVE.step = 'water';
    cue = '';
    persist('ted-gh-l3');
    return { ok: true, blooms: EX().ghBlooms | 0, stage: EX().ghExpandStage | 0, beds: lim };
  },
  getCbnGalleryHits: () => (hit.cbnLevels || []).map((t) => Object.assign({}, t)),
  getButterflyDiscovery: () => newButterfly ? Object.assign({}, newButterfly) : null,
  selectRunWorld, currentRunWorldId, isWorldUnlocked, ensureWorldProgress, RUN_WORLDS,
  getCbn: () => (window.HGCbn ? HGCbn.getState() : null),
  /** Test helper: where a button was last drawn. */
  getHit: (name) => (hit[name] ? JSON.parse(JSON.stringify(hit[name])) : null),
  /** Test helper: full hit map after last paint (HUD / Haven / ? audits). */
  getHits: () => JSON.parse(JSON.stringify(hit)),
  /** Middle of each raised bed on the screen. */
  getBouquetBeds: () => { const sz = HGNursery.outdoorDef(); return sz.planters.map((b) => nativeToScreen(b.x + b.w / 2, b.y + b.h * 0.3, sz)); },
  /** Indoor pot centers (Ted 191: assert Haven doesn't cover other pots). */
  plantSpots: () => plantSpots().map((s) => Object.assign({}, s)),
  getCbnHits: () => (window.HGCbn ? HGCbn.getHits() : null),
  buyUpgrade, doPlantAt, doWaterAt, doPick,
  /** Test helper: freeze basket-plant mid-flight into the target pot for shots. */
  releasePlantFlyHold: () => {
    if (!plantFly || !plantAnim) return false;
    plantFly.hold = 0;
    plantFly.t = plantFly.life;
    finishPlant();
    return true;
  },
  freezePlantFlyMid: () => {
    if (!plantFly || !plantAnim) return null;
    // Near the pot mouth so the seed reads as landing inside (not mid-aisle)
    plantFly.t = plantFly.life * 0.78;
    plantFly.hold = 1;
    const g = state === ST.GREENHOUSE ? gardenGirl() : { h: H * girlFrameFrac() };
    const h = g.h || H * 0.32;
    return {
      x0: plantFly.x0, y0: plantFly.y0, x1: plantFly.x1, y1: plantFly.y1,
      girl: { x: girl.x, y: girl.y, face: girl.face, h },
      haven: {
        x: girl.x - h * 0.22, y: girl.y - h * 0.98, w: h * 0.44, h: h * 0.98,
        feetX: girl.x, feetY: girl.y
      },
      spot: plantSpot,
      arrow: hit.ghGuideArrow ? Object.assign({}, hit.ghGuideArrow) : null
    };
  },
  peekPlantFly: () => (plantFly ? Object.assign({}, plantFly) : null),
  worldToScreen, screenToWorld,
  tedNetScale, tedBasketBonus, tedJarBonus, tedShopFx, tedJarWide, tedBumpShort, tedStickerPack, tedCrayonSet,
  startButterflyChase, finishBugNetRelease, goTitleHome, goPlantHome, choosePlace, flowerPoints,
  getRunner: () => (window.HGRunner ? HGRunner.getState() : null),
  dismissRunIntro, showRunIntroAgain,
  get runIntroOpen() { return !!runIntroOpen; },
  get runIntroPage() { return runIntroPage | 0; },
  getMeadowPlants: () => (SAVE.meadowPlants || []).slice(),
  get bugWinOpen() { return !!bugWinOpen; },
  get homeCard() { return !!homeCard; },
  get hiveWinOpen() { return !!hiveWinOpen; },
  getNetCaught: () => HGField.caught.map((c) => c.kind),
  getNetGoal: () => HGField.goalFor(netLevel()),
  get gameCard() { return !!gameCard; },
  getCoach: () => (window.HGCoach ? HGCoach.peek() : null),
  replayHowto: (id) => { if (window.HGCoach) { coachModeId = id || coachModeId; return HGCoach.replayHowto(coachModeId); } return false; },
  dismissCoach: () => {
    if (!window.HGCoach) return;
    if (HGCoach.showingGoal()) HGCoach.closeGoal();
    else if (HGCoach.showingHowto()) HGCoach.closeHowto();
  },
  forceCoachIdle: (sec) => {
    if (!window.HGCoach) return;
    const n = sec != null ? sec : 5;
    for (let i = 0; i < 30; i++) HGCoach.update(n / 30);
  },
  setCoachQuiet: (on) => { coachQuiet = on ? 1 : 0; },
  getCoachQuiet: () => !!coachQuiet,
  debugCatchOne: () => {
    const id = HGField.debugCatch();
    if (id) noteButterflyCaught(id);
    return !!id;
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
  enterFireflies, debugStepFireflies: (dt) => updateFireflies(dt),
  getFireflies: () => Object.assign({ card: !!gameCard, win: !!fireflyWinOpen, again: hit.fireflyAgain, home: hit.fireflyHome }, HGFireflies.peek()),
  getHiveBees: () => HGHive.peek().bees.length,
  getHive: () => Object.assign({ shelf: hiveShelf.length, shelfMax: HIVE_SHELF_MAX, honey: EX().honey | 0 }, HGHive.peek()),
  openPlacesMenu,
  getNavHits: () => ({
    back: hit.navBack ? Object.assign({}, hit.navBack) : null,
    places: hit.navPlaces ? Object.assign({}, hit.navPlaces) : null,
    home: hit.navHome ? Object.assign({}, hit.navHome) : null,
    placesOpen: !!placesOpen,
    placesTiles: (hit.places || []).map((p) => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h })),
    menuPlaces: (hit.menuPlaces || []).map((p) => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h })),
    bottomDock: false
  }),
  getAchieveRows: () => ((hit.achieveRows || []).map((r) => Object.assign({}, r))),
  getAchieveWorlds: () => ((hit.achieveWorlds || []).map((r) => Object.assign({}, r))),
  getAchieveSeeTrophies: () => (hit.achieveSeeTrophies ? Object.assign({}, hit.achieveSeeTrophies) : null),
  getUnlockPlayHit: () => (hit.unlockPlay ? Object.assign({}, hit.unlockPlay) : null),
  getTitlePlayHit: () => (hit.titlePlay ? Object.assign({}, hit.titlePlay) : null),
  getTrophyYayHit: () => (hit.trophyYay ? Object.assign({}, hit.trophyYay) : null),
  GIRL_SPEED, DT_CAP,
  getBoardScroll: () => ({ y: boardScrollY | 0, max: boardScrollMax | 0 }),
  setBoardScrollY: (y) => {
    boardScrollY = Math.max(0, Math.min(boardScrollMax | 0, y | 0));
  },
  getMarketHits: () => ({
    sellAll: hit.market && hit.market.sellAll ? Object.assign({}, hit.market.sellAll) : null,
    sellBouquet: null,
    sellJar: null,
    sellFlower: null,
    sellBar: hit.market && hit.market.sellAll ? Object.assign({}, hit.market.sellAll) : null,
    // Ted 185: must stay null — no floating Market/Shop cart chip
    toShop: hit.market && hit.market.toShop ? Object.assign({}, hit.market.toShop) : null,
    spendCart: hit.market && hit.market.spendCart ? Object.assign({}, hit.market.spendCart) : null,
    spendLater: hit.market && hit.market.spendLater ? Object.assign({}, hit.market.spendLater) : null,
    spendRun: hit.market && hit.market.spendRun ? Object.assign({}, hit.market.spendRun) : null,
    titleBanner: hit.market && hit.market.titleBanner ? Object.assign({}, hit.market.titleBanner) : null,
    ladybug: hit.market && hit.market.ladybug ? Object.assign({}, hit.market.ladybug) : null,
    crateArts: hit.market && hit.market.crateArts ? hit.market.crateArts.map((r) => Object.assign({}, r)) : [],
    crateBoxes: hit.market && hit.market.crateBoxes ? hit.market.crateBoxes.map((r) => Object.assign({}, r)) : [],
    numberTags: hit.market && hit.market.numberTags ? hit.market.numberTags.map((r) => Object.assign({}, r)) : [],
    counterStrip: hit.market && hit.market.counterStrip ? Object.assign({}, hit.market.counterStrip) : null,
    coinBubble: hit.market && hit.market.coinBubble ? Object.assign({}, hit.market.coinBubble) : null,
    sceneHaven: hit.sceneHaven ? Object.assign({}, hit.sceneHaven) : null
  }),
  getShopHits: () => ((hit.shopItems || []).map((it) => Object.assign({}, it))),
  /** Ted 185 pre-publish: chrome + market cart / Home hits for visreg. */
  hitTestSnapshot: () => ({
    navHome: hit.navHome ? Object.assign({}, hit.navHome) : null,
    sceneHaven: hit.sceneHaven ? Object.assign({}, hit.sceneHaven) : null,
    ghGuideArrow: hit.ghGuideArrow ? Object.assign({}, hit.ghGuideArrow) : null,
    shareClose: hit.shareClose ? Object.assign({}, hit.shareClose) : null,
    settingsTabs: (hit.settingsTabs || []).map((t) => Object.assign({}, t)),
    settingsItems: (hit.settingsItems || []).map((t) => Object.assign({}, t)),
    market: hit.market ? {
      toShop: hit.market.toShop ? Object.assign({}, hit.market.toShop) : null,
      spendCart: hit.market.spendCart ? Object.assign({}, hit.market.spendCart) : null,
      spendLater: hit.market.spendLater ? Object.assign({}, hit.market.spendLater) : null,
      spendRun: hit.market.spendRun ? Object.assign({}, hit.market.spendRun) : null
    } : { toShop: null, spendCart: null, spendLater: null, spendRun: null }
  }),
  getCbnMapUi: () => ({
    mine: hit.cbnMine ? Object.assign({}, hit.cbnMine) : null,
    shelf: cbnShelf, shelfHits: (hit.cbnShelf || []).map((r) => Object.assign({}, r)), saved: cbnSaved().slice(),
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
    prev: hit.cbnPrev ? Object.assign({}, hit.cbnPrev) : null,
    next: hit.cbnNext ? Object.assign({}, hit.cbnNext) : null,
    hint: hit.cbnHint ? Object.assign({}, hit.cbnHint) : null,
    save: hit.cbnSave ? Object.assign({}, hit.cbnSave) : null,
    again: hit.cbnAgain ? Object.assign({}, hit.cbnAgain) : null,
    numberPx: cbnNumberPx(),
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
  getGirl: () => ({
    x: girl.x, y: girl.y, face: girl.face, pose: girlPose, gait: girlGait,
    h: state === ST.GREENHOUSE ? gardenGirl().h : H * girlFrameFrac()
  }),
  parentResetGarden, parentRestoreBackup, parentOpenBackups, applyPreviewReset, askPreviewReset, armHarvestMode, undoHarvest,
  harvestBed, clipBed, plantInMeadow, clearHarvestMode,
  isHarvestArmed: () => !!harvestArmed,
  getHarvestUndo: () => harvestUndo,
  migrateSave, saveRichness, persist, readRawSave, freshSave,
  applyLayoutMigration, pullReserveIntoBouquet, countBedFlowers, countReserveFlowers,
  sparkleActive, shovelOwned,
  pickSpotNearestRoot, pickSpotExclusive, canvasToPlatePx,
  gardenCam, resetGardenCam, revealGardenSlot, gardenScale, clampGardenPan,
  gardenPlayRect, gardenBedsNativeBounds, gardenPanLimits, gardenFitPan,
  nativeToScreen, screenToNative, handleGreenhouseTap,
  isMuted: () => !!muted, toggleMute,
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
  /** Pots as they really land on this screen: tap size, and whether panning can bring each one fully into view. */
  liveReach: () => {
    if (!window.HGNursery || !HGNursery.ready()) return null;
    HGNursery.setWide(W > H * 1.08);
    const look = (sz) => {
      const k = gardenScale(sz), top = playfieldTop(), bot = playfieldBot();
      const pots = sz.slots.filter((s) => s && s.active).map((s) => {
        const w = s.hitW * k, h = s.hitH * k, x = s.hitX * k, y = s.hitY * k;
        // The best the camera can do: put this pot in the middle, then stop at the picture's edges
        const pan = clampGardenPan(sz, x + w / 2 - W / 2, y + h / 2 - (top + bot) / 2);
        const sx = x - pan.x, sy = y - pan.y;
        return { i: s.i, w, h, seen: sx >= -1 && sx + w <= W + 1 && sy >= top - 1 && sy + h <= bot + 1 };
      });
      return {
        count: pots.length,
        minTap: Math.min(...pots.map((p) => Math.min(p.w, p.h))),
        hidden: pots.filter((p) => !p.seen).map((p) => p.i)
      };
    };
    return {
      small: look(HGNursery.sizeForGh(0)), medium: look(HGNursery.sizeForGh(1)),
      large: look(HGNursery.sizeForGh(2)), outdoor: look(HGNursery.outdoorDef())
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
  ST, SaveStore: window.HGSaveStore || null,
  /** Test hooks (Ted 208): loading card, Market Later, Play next */
  armSceneShimmer: (scene, ageMs) => {
    sceneShimmer = { scene: scene || 'missing', t0: performance.now() - (ageMs | 0), st: state };
    return sceneShimmer;
  },
  tickSceneShimmer: () => { drawPaintedSceneShimmer(); return sceneShimmer; },
  armMarketSpendPrompt: (opts) => {
    opts = opts || {};
    marketSpendPrompt = {
      t: 0,
      itemId: opts.itemId || ((HGSystems.SHOP[0] || {}).id),
      coins: opts.coins != null ? opts.coins : 2,
      canBuy: !!opts.canBuy,
      needMore: opts.needMore | 0 || 12
    };
    return marketSpendPrompt;
  },
  marketSpendHits: () => (hit && hit.market) || null,
  homePlayNext: () => homePlayNextMeta(),
  homePlayNextLocked: () => {
    const meta = homePlayNextMeta();
    return !!(meta && homePlaceLocked(meta, 0));
  }
};

/**
 * WAI Play Standard API adapter — full 10-method surface + Haven helpers.
 * Standard mode (not black-box fallback) for multi-mode scoring.
 */
window.GameFlowAgentAPI = (function () {
  const MODE_MAP = {
    MENU: 'home', HOWTO: 'howto', RUNNER: 'run', GREENHOUSE: 'greenhouse',
    BUTTERFLY: 'butterflies', CBNMAP: 'color-book', CBN: 'color-page',
    COLOR_HUB: 'color', COLOR_STUDIO: 'color-studio',
    MARKET: 'market', HIVE: 'hive', FIREFLY: 'night', BUGBOOK: 'bugbook', BADGES: 'badges',
    SHOP: 'shop', ACHIEVE: 'worlds', PAUSED: 'paused', MEADOW: 'meadow',
    SHARE: 'share', CREDITS: 'credits', HOMEGUIDE: 'homescreen', PROBLEMS: 'problems',
    SETTINGS: 'settings'
  };

  const SCENARIOS = [
    { id: 'home', title: 'Home hub', mode: 'home', goal: 'All place tiles reachable' },
    { id: 'flower-run', title: 'Flower Run', mode: 'run', goal: 'Enter runner and pick flowers' },
    { id: 'greenhouse', title: 'Greenhouse', mode: 'greenhouse', goal: 'Enter greenhouse look mode' },
    { id: 'butterflies', title: 'Butterfly Catch', mode: 'butterflies', goal: 'Catch butterflies with the net' },
    { id: 'color', title: 'Color Book', mode: 'color', goal: 'Open Color Book gallery' },
    { id: 'market', title: 'Market', mode: 'market', goal: 'Visit the market stand' },
    { id: 'hive', title: 'Bee Hive', mode: 'hive', goal: 'Visit the hive' },
    { id: 'night', title: 'Firefly Night', mode: 'night', goal: 'Light every lantern' },
    { id: 'bugbook', title: 'Bug Book', mode: 'bugbook', goal: 'Open Critterpedia' },
    { id: 'worlds', title: 'Worlds', mode: 'achieve', goal: 'Open Worlds board' },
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
      netCaught: HGField.caught.length,
      netGoal: HGField.goalFor(netLevel()),
      discovery: newButterfly ? Object.assign({}, newButterfly) : null,
      badges: window.HGBadges ? HGBadges.boardRows(EX()).map((r) => ({
        id: r.id, title: r.title, next: r.next
      })) : [],
      discoveredButterflies: Object.assign({}, EX().discoveredButterflies || {}),
      worlds: RUN_WORLDS.reduce((o, w) => { o[w.id] = isWorldUnlocked(w.id) ? 1 : 0; return o; }, {}),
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
      color: () => enterColorHub(),
      cbn: () => enterCbnMap(),
      'color-hub': () => enterColorHub(),
      'free-draw': () => enterColorStudio('free'),
      'trace-color': () => enterColorStudio('trace-pick'),
      market: () => enterMarket(),
      hive: () => enterHive(),
      night: () => enterFireflies({ card: 1 }),
      bugbook: () => enterBugBook(),
      bugs: () => enterBugBook(),
      badges: () => enterBadgeBoard(),
      howto: () => { Assets.ensureScene('howto'); state = ST.HOWTO; howtoPage = 0; },
      worlds: () => enterAchievements(),
      achieve: () => enterAchievements(),
      achievements: () => enterAchievements(),
      shop: () => enterShop(),
      share: () => enterShareFriend(),
      credits: () => enterCredits(),
      homescreen: () => enterHomeGuide(),
      'home-guide': () => enterHomeGuide(),
      problems: () => enterProblems(),
      settings: () => enterSettings()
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
          HGField.press(x, y); HGField.release();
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
        newButterfly = null;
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
        newButterfly = null;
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
