'use strict';
/* Haven's Garden — original 3-lane flower-field run.
   Subway Surfers FEEL only (lanes / hop / duck / collect). No copied IP.
   Franz HAVENS-GARDEN-RUNNER-V1 art: projected flat textures, independent
   obstacles/flowers, 6-frame rear gait. Phone reference plate is LOOK ONLY —
   never scrolled or drawn as the world. */

const HGRunner = (() => {
  const LANES = 3;
  /** ~60–90s toddler run — dusk ends the outing; flower win gated until mid-run. */
  const RUN_SEC = 80;
  /** Scraped-knee cry hold — short so toddlers keep moving. */
  const SCRAPE_DUR = 0.55;
  /** Long blink after bump so a 5yo can recover. */
  const INVULN_DUR = 3.3;
  const STUMBLE_LOCK = SCRAPE_DUR;
  /** Slightly floaty jump — readable arc for little fingers. */
  const JUMP_DUR = 0.62;
  const DUCK_DUR = 0.48;
  /** Late-jump grace after landing (coyote) — still clears jump obstacles. */
  const JUMP_COYOTE = 0.16;
  /** Landing squash juice (seconds). */
  const LAND_SQUASH_DUR = 0.2;
  /** Snappy lane settle — Subway Surfers-like latch onto lane center. */
  const LANE_LERP = 32;
  /** Toddler swipe: commit early (px), slightly favor axis once past min. */
  const SWIPE_MIN = 12;
  const SWIPE_RATIO = 0.8;
  /**
   * M7: one lane hop per gesture — never chain mid-drag.
   * Short post-up debounce so a single drag release cannot double-fire.
   */
  const SWIPE_LANE_DEBOUNCE_MS = 110;
  /** Spaced beats — dodgeable logs/fences, not mid-run packing. */
  const SPAWN_EVERY = 1.55;
  const FLOWER_CHANCE = 0.78; // kept for debug/tests; pattern spawn prefers flowers
  const OBS_CHANCE = 0.22;
  /** Chance a clear-lane pickup is a bug/seed instead of a flower. */
  const BUG_SEED_CHANCE = 0.22;
  /** Toddler pace — ~17% calmer scroll; item flow stays readable for a 5yo. */
  const SCROLL0 = 68;
  const SCROLL_MAX = 94;
  const SCROLL_RAMP = 0.26;
  const MAX_LIVES = 5;
  /** Soft-fail: bump drops this many flowers before touching a life. */
  const BUMP_DROP = 2;
  /** Per-run flower goal — clear, achievable target for a 5yo outing. */
  const WIN_FLOWERS = 20;
  /** Goal can complete as soon as the basket fills (celebration plays first). */
  const WIN_MIN_SEC = 0;
  /** Combo window (seconds) between picks. */
  const COMBO_WINDOW = 1.6;
  /** Goal-complete celebration hold (butterflies, not confetti). */
  const GOAL_CELEBRATE_SEC = 2.6;
  /**
   * Sideline farm props — sparse on purpose (Ted: ZERO overlap).
   * Fence is drawn continuously separately; these are buildings/animals only.
   */
  /** Sideline props — denser on wide desktop so fence sides are not empty pale grass. */
  function clumpMax() {
    return W >= 1000 ? 8 : (W >= 700 ? 6 : 5);
  }
  const CLUMP_MAX = 5; // legacy export floor; runtime uses clumpMax()
  /** Generous min |Δz| on the SAME side — props never stack/overlap on screen. */
  const SIDE_Z_SEP = 1.45;
  /** Cottages are rare — long gap so only one shows every once in a while. */
  const COTTAGE_Z_SEP = 5.5;
  /**
   * Legacy name kept for exports. M9 no longer clamps props inward to the
   * screen edge (that forced cottages over the fence). Kept as a soft
   * far-field sizing hint only.
   */
  const SIDE_EDGE_MARGIN = 34;
  /** Hard green-grass gap between every sideline prop and the rail fence. */
  const FENCE_PROP_GAP = 12;
  /** Raised bank width as fraction of track — Franz hedgerow ridges. */
  const HEDGE_FRAC = 0.11;

  /** Storybook sideline sprites — aspect matches shipped PNGs. */
  const SIDE_PROP_META = {
    barn: { key: 'sbBarnRed', hMul: 1.15, aspect: 1.215, cap: 128, building: 1 },
    honeybarn: { key: 'sbBarnHoney', hMul: 1.12, aspect: 1.146, cap: 128, building: 1 },
    cottage: { key: 'sbCottage', hMul: 1.05, aspect: 1.084, cap: 112, building: 1 },
    shed: { key: 'sbCottage', hMul: 0.95, aspect: 1.084, cap: 100, building: 1 },
    beehive: { key: 'sbBeehive', hMul: 0.88, aspect: 0.919, cap: 96, building: 1 },
    cow: { key: 'sbCow', hMul: 0.72, aspect: 1.078, cap: 92, building: 0 },
    horse: { key: 'sbHorse', hMul: 0.78, aspect: 0.845, cap: 96, building: 0 },
    sheep: { key: 'sbSheep', hMul: 0.58, aspect: 0.960, cap: 78, building: 0 },
    bunny: { key: 'sbBunny', hMul: 0.48, aspect: 0.594, cap: 70, building: 0 },
    chicken: { key: 'sbChicken', hMul: 0.52, aspect: 0.950, cap: 72, building: 0 },
    duck: { key: 'sbChicken', hMul: 0.5, aspect: 0.950, cap: 70, building: 0 }
  };

  /** Haven body ≈ 230px on 1266px-tall Franz reference screen. */
  const HAVEN_H_RATIO = 230 / 1266;
  /** Shared Franz frame 256×320; draw by content body height, keep aspect. */
  const FRAME_W = 256;
  const FRAME_H = 320;
  const BODY_IN_FRAME = 230 / 320; // content fills most of the frame height

  /** Run cadence — match calmer scroll (~18% slower stride, smoother bob). */
  const RUN_FRAME_DT = 0.095; // ~10.5 fps across 6 frames ≈ 1.75 strides/sec
  const RUN_BOB_PX = 4.5;

  const SPECIES = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const BUG_KINDS = ['ladybug', 'bee', 'butterfly'];
  const OB_KINDS = ['hay', 'puddle', 'fence', 'rock', 'wheelbarrow', 'sprinkler', 'log'];

  const ART = {
    sky: (p) => 'sky-' + p,
    horizon: (p) => 'horizon-' + p,
    dirt: 'tex-dirt',
    grass: 'tex-grass',
    hedge: 'tex-hedgerow',
    roadside: 'tex-roadside',
    run: (i) => 'haven-run-0' + (((i | 0) % 6) + 1),
    jump: 'haven-jump',
    duck: 'haven-duck',
    leanL: 'haven-lean-left',
    leanR: 'haven-lean-right',
    stumble: 'haven-stumble',
    pick: 'haven-pick',
    flower: (sp) => 'flower-' + sp,
    bug: (k) => 'bug' + (k === 'ladybug' ? 'Ladybug' : (k === 'bee' ? 'Bee' : 'Butterfly')),
    seed: 'flower-daisy',
    obs: (k) => 'obs-' + k,
    water: 'obs-sprinkler-water'
  };

  let active = false;
  let t = 0;
  let duskT = 0;
  let scroll = SCROLL0;
  let dist = 0;
  let lane = 1;
  let laneX = 0;
  let laneAnim = 0; // -1 left lean, +1 right lean residual
  let jumpT = 0;
  let duckT = 0;
  let jumpCoyoteT = 0;
  let jumpBufferT = 0;
  let landSquashT = 0;
  let stumbleT = 0;
  let scrapeKneeT = 0;
  let invulnT = 0;
  let pickFlash = 0;
  let runPhase = 0;
  let spawnAcc = 0;
  let seed = 1;
  let entities = [];
  let collected = {};
  let totalPicked = 0;
  let stumbles = 0;
  let lives = MAX_LIVES;
  let ended = false;
  let results = null;
  let ptr = null;
  /** Until this time (ms), ignore further lane changes (post-gesture debounce). */
  let laneDebounceUntil = 0;
  let W = 390, H = 844;
  let playTop = 80, playBot = 760;
  let continueHit = null;
  let tryAgainHit = null;
  let goNurseryHit = null;
  let lastHitType = null;
  let onHitCb = null;
  let onPickCb = null;
  let combo = 0;
  let comboT = 0;
  let comboFlash = 0;
  let sparks = [];
  let runBestCombo = 0;
  let patterns = { dirt: null, grass: null, dirtKey: null, grassKey: null };
  /** Decorative off-lane fence / flower clumps (not collectible). */
  let scenery = [];
  /** Min |Δz| between any two props in the same lane (blocks flower-on-rock). */
  const LANE_Z_SEP = 0.78;
  /**
   * M7: min |Δz| between ANY obstacle and ANY flower/pickup across ALL lanes
   * so a log and a flower never share a depth band or visually overlap.
   */
  const OB_PICKUP_Z_SEP = 0.95;
  /** Flowers start this far ahead of a beat's obstacle z (breathing room). */
  const FLOWER_AFTER_OB = 1.05;
  /** Gap between flowers in a clear-lane line. */
  const FLOWER_LINE_GAP = 0.34;
  /** Collectible / obstacle height scale vs prior tiny props (~2× reads as ~1.5× vs Haven). */
  const PROP_SCALE = 2.0;

  /** Active runner world theme id. */
  let worldId = 'market';
  let magnetT = 0;
  let flightT = 0;
  let powersGrabbed = 0;
  /** First-run-only "Butterfly wings!" label timer (Ted v0.1.84 Option B). */
  let wingsIntroLabelT = 0;
  let logsCleared = 0;
  let flowerTrails = [];
  let celeButterflies = [];
  /** Lost-chick rescue — carry up to 3; reunite at Mommy Hen nest. */
  const CHICK_CARRY_MAX = 3;
  let chicksCarried = 0;
  let chickFollowers = [];
  let mommyHen = null; // { side, z, reunited }
  let chicksRescuedRun = 0;
  let goalCelebrateT = 0;
  let goalReached = false;
  let goalPromptT = 3.2;
  let cottageCooldownZ = 0;

  const WORLD_THEMES = {
    market: {
      name: 'Flower Market',
      accent: 'classic',
      banner: 'pennants',
      // Storybook: barns + animals; cottage is rare (spawned sparsely, not both sides)
      farm: [
        { kind: 'barn', side: -1 }, { kind: 'cow', side: -1 }, { kind: 'sheep', side: -1 },
        { kind: 'horse', side: 1 }, { kind: 'barn', side: 1 }, { kind: 'horse', side: 1 }
      ],
      cottageSide: 1,
      skyTop: '#FFD4A8',
      skyBot: '#FFF1DC',
      grass: '#7BC45A',
      grassDark: '#5AA040',
      hill: '#6FB84A',
      hillDark: '#4F9A38',
      dirt: '#D4A574',
      horizon: 'market'
    },
    meadow: {
      name: 'Butterfly Meadow',
      accent: 'butterfly',
      banner: 'garland',
      // Storybook: sheep/bunnies; one sparse cottage on the right
      farm: [
        { kind: 'sheep', side: -1 }, { kind: 'bunny', side: -1 }, { kind: 'sheep', side: -1 },
        { kind: 'bunny', side: 1 }, { kind: 'sheep', side: 1 }, { kind: 'bunny', side: 1 }
      ],
      cottageSide: 1,
      skyTop: '#7EC8F8',
      skyBot: '#D6F0FF',
      grass: '#6ED05A',
      grassDark: '#48B040',
      hill: '#7EC85A',
      hillDark: '#52A838',
      dirt: '#C8B080',
      horizon: 'meadow'
    },
    bee: {
      name: 'Bee Garden',
      accent: 'bee',
      banner: 'honey',
      // Storybook: honey barn + beehives + horses
      farm: [
        { kind: 'honeybarn', side: -1 }, { kind: 'beehive', side: -1 }, { kind: 'horse', side: -1 },
        { kind: 'horse', side: 1 }, { kind: 'beehive', side: 1 }, { kind: 'honeybarn', side: 1 }
      ],
      skyTop: '#FFB04A',
      skyBot: '#FFE8A0',
      grass: '#A8C048',
      grassDark: '#889838',
      hill: '#C0A038',
      hillDark: '#8A7828',
      dirt: '#D4B068',
      horizon: 'bee'
    },
    greenhouse: {
      name: 'Greenhouse',
      accent: 'daisy',
      banner: 'glass',
      // Storybook: chicks + tidy potted plants outside glasshouse
      farm: [
        { kind: 'chicken', side: -1 }, { kind: 'pot', side: -1 }, { kind: 'raised', side: -1 },
        { kind: 'chicken', side: 1 }, { kind: 'pot', side: 1 }, { kind: 'raised', side: 1 }
      ],
      skyTop: '#B8E0F0',
      skyBot: '#E8F6FA',
      grass: '#5FAA70',
      grassDark: '#3F8A50',
      hill: '#6AB080',
      hillDark: '#4A8860',
      dirt: '#B89868',
      horizon: 'glass'
    }
  };

  function theme() {
    return WORLD_THEMES[worldId] || WORLD_THEMES.market;
  }

  function rng() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed & 0xffff) / 0xffff;
  }

  /** Sideline-only RNG — never steals rolls from flower/obstacle spawn (bot-play seed stability). */
  let scenerySeed = 1;
  function sceneryRng() {
    scenerySeed = (scenerySeed * 1664525 + 1013904223) >>> 0;
    // Can return 1.0 when low 16 bits are 0xffff — callers must clamp array indexes.
    return (scenerySeed & 0xffff) / 0xffff;
  }
  /** Pick from list with one sceneryRng roll. Clamps when rng === 1 so index never equals length. */
  function sceneryPick(list) {
    if (!list || !list.length) return null;
    let i = (sceneryRng() * list.length) | 0;
    if (i >= list.length) i = list.length - 1;
    return list[i];
  }

  function laneXs() {
    // Haven's lane centers at her feet (near field)
    return laneCentersAt(havenFootY());
  }

  /** Dirt-lane centers at a given screen Y — use this for entities at that depth. */
  function laneCentersAt(y) {
    const lay = layoutAt(y);
    return lay.dirt.map((d) => (d[0] + d[1]) * 0.5);
  }

  /**
   * Franz map_lanes_585x1266.json — 3 lanes fill ~81% at the field bottom
   * (boundaries [55,200,385,530] / 585) with only a slim grass strip each side.
   */
  function trackBoundsAt(y) {
    const horizon = horizonY();
    const foot = footY();
    const u = Math.max(0, Math.min(1, (y - horizon) / Math.max(1, foot - horizon)));
    // Franz map ~81%; nudge outer edges slightly wider so the bottom reads ~84%
    // with only a slim grass strip each side (Ted mid-run / dusk review).
    const bot = [0.08, 0.335, 0.665, 0.92]; // ~84% span
    const hor = [0.4359, 0.4786, 0.5214, 0.5641];
    const out = [];
    for (let i = 0; i < 4; i++) out.push(W * (hor[i] + (bot[i] - hor[i]) * u));
    return out;
  }

  /** Hedge thickness at depth y — continuous raised bank, never a square stamp. */
  function hedgeWidthAt(y) {
    const horizon = horizonY();
    const foot = footY();
    const u = Math.max(0, Math.min(1, (y - horizon) / Math.max(1, foot - horizon)));
    const track = trackBoundsAt(y);
    const trackW = Math.max(8, track[3] - track[0]);
    return Math.max(4, trackW * HEDGE_FRAC * (0.35 + 0.65 * u));
  }

  /**
   * Three dirt lanes + two continuous hedge banks between them.
   * dirt[i] = [left,right], hedges[j] = [left,right] for banks between lanes.
   */
  function layoutAt(y) {
    const t = trackBoundsAt(y);
    const hw = hedgeWidthAt(y);
    const mid1 = t[1], mid2 = t[2];
    return {
      track: t,
      dirt: [
        [t[0], mid1 - hw * 0.5],
        [mid1 + hw * 0.5, mid2 - hw * 0.5],
        [mid2 + hw * 0.5, t[3]]
      ],
      hedges: [
        [mid1 - hw * 0.5, mid1 + hw * 0.5],
        [mid2 - hw * 0.5, mid2 + hw * 0.5]
      ]
    };
  }

  function horizonY() {
    // Franz horizon_y 340/1266 ≈ 0.269 of full screen
    return Math.max(playTop + 8, H * 0.268);
  }
  /**
   * Haven's feet — raised so whole body + a little ground show above the
   * bottom chrome. Franz composite feet_y=1080/1266≈0.853; sit a touch
   * higher so shoes clear the dock while lanes still read wide at her depth.
   */
  function havenFootY() {
    return H * 0.83;
  }
  /**
   * Track foot near the bottom of the screen (Franz bottom_y≈0.948) so the
   * 3 lanes read ~75–85% wide at the bottom edge — not pinched above a
   * full-width meadow apron.
   */
  function footY() {
    return Math.min(H - 2, Math.max(havenFootY() + 36, H * 0.96));
  }

  function reset(opts) {
    opts = opts || {};
    active = true;
    ended = false;
    results = null;
    continueHit = null;
    tryAgainHit = null;
    goNurseryHit = null;
    t = 0;
    duskT = 0;
    scroll = SCROLL0;
    dist = 0;
    lane = 1;
    laneAnim = 0;
    jumpT = 0;
    duckT = 0;
    jumpCoyoteT = 0;
    jumpBufferT = 0;
    landSquashT = 0;
    stumbleT = 0;
    scrapeKneeT = 0;
    invulnT = 0;
    pickFlash = 0;
    runPhase = 0;
    spawnAcc = 0.2;
    seed = (opts.seed != null ? opts.seed : ((Date.now() & 0xffff) ^ 0x9e37)) >>> 0;
    // Sideline decor RNG is independent so farm props never skew flower/obstacle rolls
    scenerySeed = (seed ^ 0xa5a5a5a5) >>> 0;
    entities = [];
    scenery = [];
    collected = { daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 };
    totalPicked = 0;
    stumbles = 0;
    lives = opts.lives != null ? (opts.lives | 0) : MAX_LIVES;
    combo = 0;
    comboT = 0;
    comboFlash = 0;
    sparks = [];
    runBestCombo = 0;
    magnetT = 0;
    flightT = 0;
    powersGrabbed = 0;
    wingsIntroLabelT = 0;
    logsCleared = 0;
    flowerTrails = [];
    celeButterflies = [];
    chicksCarried = 0;
    chickFollowers = [];
    mommyHen = null;
    chicksRescuedRun = 0;
    goalCelebrateT = 0;
    goalReached = false;
    goalPromptT = 3.2;
    cottageCooldownZ = 0;
    worldId = (opts.worldId && WORLD_THEMES[opts.worldId]) ? opts.worldId : 'market';
    ptr = null;
    laneDebounceUntil = 0;
    const xs = laneXs();
    laneX = xs[1];
    patternStep = 0;
    // Seed beats via farthest-entity placement so logs aren't starved by flower bands
    for (let i = 0; i < 5; i++) spawnPatternBeat(null);
    seedScenery();
  }

  function burstSparks(x, y, n, color) {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 120;
      sparks.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.35 + Math.random() * 0.35,
        max: 0.7,
        r: 2 + Math.random() * 3.5,
        color: color || '#ffe066'
      });
    }
  }

  /** Celebration butterflies (never confetti). */
  function spawnCeleButterflies(x, y, n) {
    for (let i = 0; i < (n || 4); i++) {
      celeButterflies.push({
        x: x + (rng() - 0.5) * 40,
        y: y + (rng() - 0.5) * 20,
        phase: rng() * 6,
        t: 0,
        life: 0.9 + rng() * 0.6,
        color: ['#FF6BA8', '#FFD400', '#4DB7FF', '#A56BFF'][(rng() * 4) | 0]
      });
    }
  }

  function dropFlowers(n) {
    let left = Math.min(n | 0, totalPicked);
    if (left <= 0) return 0;
    const order = SPECIES.slice().sort((a, b) => (collected[b] | 0) - (collected[a] | 0));
    let dropped = 0;
    for (let i = 0; i < order.length && left > 0; i++) {
      const id = order[i];
      const have = collected[id] | 0;
      if (!have) continue;
      const take = Math.min(have, left);
      collected[id] = have - take;
      left -= take;
      dropped += take;
    }
    totalPicked = Math.max(0, totalPicked - dropped);
    return dropped;
  }

  function notePick(type, worldX, worldY) {
    if (comboT > 0) combo++;
    else combo = 1;
    comboT = COMBO_WINDOW;
    comboFlash = 0.55;
    if (combo > runBestCombo) runBestCombo = combo;
    pickFlash = 0.32;
    burstSparks(worldX != null ? worldX : laneX, worldY != null ? worldY : havenFootY() - H * 0.2, 8 + Math.min(10, combo), '#fff3a0');
    if (typeof onPickCb === 'function') {
      try { onPickCb({ type: type, total: totalPicked, combo: combo }); } catch (e) {}
    }
  }

  /** True if another sideline prop already sits on this side near z. */
  function sideBlocked(side, z, sep) {
    const s = sep == null ? SIDE_Z_SEP : sep;
    for (let i = 0; i < scenery.length; i++) {
      const p = scenery[i];
      if (p.side !== side) continue;
      if (Math.abs(p.z - z) < s) return true;
    }
    if (mommyHen && mommyHen.side === side && !mommyHen.reunited) {
      if (Math.abs(mommyHen.z - z) < s) return true;
    }
    return false;
  }

  /** Drop any same-side scenery within SIDE_Z_SEP of Mommy Hen (ZERO overlap). */
  function clearSceneryNearMommy() {
    if (!mommyHen || mommyHen.reunited) return;
    scenery = scenery.filter((p) => {
      if (p.side !== mommyHen.side) return true;
      return Math.abs(p.z - mommyHen.z) >= SIDE_Z_SEP;
    });
  }

  /** Find a clear z on `side` (optional preferred). Returns null if none. */
  function findClearSideZ(side, preferredZ) {
    const cands = [];
    if (preferredZ != null) cands.push(preferredZ);
    for (let t = 0; t < 18; t++) cands.push(0.85 + t * 0.15);
    cands.push(nextSideZ(side));
    for (let i = 0; i < cands.length; i++) {
      const z = cands[i];
      if (z < 0.75 || z > 3.15) continue;
      if (!sideBlocked(side, z)) return z;
    }
    return null;
  }

  /** Place Mommy Hen nest beside the path with SIDE_Z_SEP clearance. */
  function spawnMommyHen() {
    if (mommyHen || chicksCarried < 1) return false;
    const order = sceneryRng() < 0.5 ? [1, -1] : [-1, 1];
    for (let i = 0; i < order.length; i++) {
      const side = order[i];
      const z = findClearSideZ(side, 2.2);
      if (z == null) continue;
      mommyHen = { side: side, z: z, reunited: 0 };
      clearSceneryNearMommy();
      return true;
    }
    // Last resort: park past the farthest prop on a side and clear neighbors
    const side = order[0];
    const z = Math.min(3.1, nextSideZ(side));
    mommyHen = { side: side, z: z, reunited: 0 };
    clearSceneryNearMommy();
    return true;
  }

  /** Next clear z slot on a side, past the farthest existing prop (incl. Mommy). */
  function nextSideZ(side) {
    let far = 0.7;
    for (let i = 0; i < scenery.length; i++) {
      if (scenery[i].side === side && scenery[i].z > far) far = scenery[i].z;
    }
    if (mommyHen && mommyHen.side === side && !mommyHen.reunited && mommyHen.z > far) {
      far = mommyHen.z;
    }
    return far + SIDE_Z_SEP + sceneryRng() * 0.25;
  }

  function countSceneryKind(kind) {
    let n = 0;
    for (let i = 0; i < scenery.length; i++) {
      if (scenery[i].kind === kind) n++;
    }
    return n;
  }

  function countBarns() {
    return countSceneryKind('barn') + countSceneryKind('honeybarn');
  }

  function seedScenery() {
    scenery = [];
    cottageCooldownZ = 0;
    const th = theme();
    const farm = th.farm || [];
    // Fixed staggered z slots per side — never random-clustered
    const slotsL = [0.95, 0.95 + SIDE_Z_SEP, 0.95 + SIDE_Z_SEP * 2];
    const slotsR = [1.25, 1.25 + SIDE_Z_SEP, 1.25 + SIDE_Z_SEP * 2];
    let li = 0, ri = 0;
    farm.forEach((f) => {
      const side = f.side < 0 ? -1 : 1;
      let z;
      if (side < 0) {
        z = slotsL[Math.min(li, slotsL.length - 1)];
        li++;
      } else {
        z = slotsR[Math.min(ri, slotsR.length - 1)];
        ri++;
      }
      if (sideBlocked(side, z)) z = nextSideZ(side);
      if (z == null || z > 3.15) return;
      scenery.push({
        kind: f.kind,
        type: sceneryPick(SPECIES) || SPECIES[0],
        side: side,
        z: z,
        jitter: (sceneryRng() - 0.5) * 0.08,
        scale: 1.0 + sceneryRng() * 0.12
      });
    });
    // Exactly one sparse cottage at boot (if the world allows it)
    maybeSpawnCottage(true);
  }

  /** Place at most one cottage, far from other buildings and the screen edge. */
  function maybeSpawnCottage(force) {
    if (countSceneryKind('cottage') > 0) return false;
    const th = theme();
    if (th.cottageSide == null && !force) return false;
    // Rare during refill — about one every long stretch
    if (!force && sceneryRng() > 0.18) return false;
    const prefer = th.cottageSide != null ? th.cottageSide : 1;
    const sides = force ? [prefer, -prefer] : [prefer];
    for (let si = 0; si < sides.length; si++) {
      const side = sides[si];
      let z = findVisibleSideZ(side);
      if (z == null) z = nextSideZ(side);
      if (z == null || z > 3.15) continue;
      if (!force && cottageCooldownZ > 0 && Math.abs(z - cottageCooldownZ) < COTTAGE_Z_SEP) {
        z = Math.min(3.1, Math.max(z, cottageCooldownZ + COTTAGE_Z_SEP));
      }
      if (z > 3.15 || sideBlocked(side, z, SIDE_Z_SEP)) continue;
      scenery.push({
        kind: 'cottage',
        type: 'daisy',
        side: side,
        z: z,
        jitter: 0,
        scale: 1.05
      });
      cottageCooldownZ = z;
      return true;
    }
    return false;
  }

  /** Find a clear z in the visible sideline band (used when far slots overflow). */
  function findVisibleSideZ(side) {
    for (let z = 2.95; z >= 1.15; z -= SIDE_Z_SEP * 0.55) {
      if (!sideBlocked(side, z, SIDE_Z_SEP)) return z;
    }
    return null;
  }

  function setViewport(w, h, top, bot) {
    _havenRefScale = 0; _havenRefH = 0;
    W = w; H = h;
    playTop = top; playBot = bot;
    if (!laneX) laneX = laneXs()[lane];
  }

  /** True if another live prop already sits in this lane near z. */
  function laneBlocked(L, z, sep) {
    const s = sep == null ? LANE_Z_SEP : sep;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.taken || e.hit) continue;
      if (e.lane !== L) continue;
      if (Math.abs(e.z - z) < s) return true;
    }
    return false;
  }

  function isPickupKind(kind) {
    return kind === 'flower' || kind === 'bug' || kind === 'seed' || kind === 'power' || kind === 'chick';
  }

  /** True if any obstacle sits within OB_PICKUP_Z_SEP of z (any lane). */
  function pickupBlockedByObstacle(z, sep) {
    const s = sep == null ? OB_PICKUP_Z_SEP : sep;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.hit || e.kind !== 'ob') continue;
      if (Math.abs(e.z - z) < s) return true;
    }
    return false;
  }

  /** True if any flower/pickup sits within OB_PICKUP_Z_SEP of z (any lane). */
  function obstacleBlockedByPickup(z, sep) {
    const s = sep == null ? OB_PICKUP_Z_SEP : sep;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.taken || !isPickupKind(e.kind)) continue;
      if (Math.abs(e.z - z) < s) return true;
    }
    return false;
  }

  /** Min |Δz| between every live obstacle and every live flower/pickup. */
  function minObPickupZGap() {
    let min = Infinity;
    for (let i = 0; i < entities.length; i++) {
      const a = entities[i];
      if (a.hit || a.kind !== 'ob') continue;
      for (let j = 0; j < entities.length; j++) {
        const b = entities[j];
        if (b.taken || !isPickupKind(b.kind)) continue;
        const d = Math.abs(a.z - b.z);
        if (d < min) min = d;
      }
    }
    return min === Infinity ? OB_PICKUP_Z_SEP : min;
  }

  /** Pick a lane that is clear at z; falls back to null if none. */
  function pickClearLane(z) {
    const order = [0, 1, 2];
    // shuffle
    for (let i = order.length - 1; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    for (let i = 0; i < order.length; i++) {
      if (!laneBlocked(order[i], z)) return order[i];
    }
    return null;
  }

  let patternStep = 0;

  /** Farthest live entity z — used so new beats never land inside existing flower bands. */
  function farthestEntityZ() {
    let far = 0;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.taken || e.hit) continue;
      if (e.z > far) far = e.z;
    }
    return far;
  }

  /**
   * Toddler pattern: ONE log/obstacle + flowers well ahead on the clear lane.
   * M8: place beat ahead of all live entities so OB_PICKUP_Z_SEP never starves logs.
   */
  function spawnPatternBeat(preferredZ) {
    patternStep++;
    const clearLane = patternStep % 3;
    const obsLanes = [0, 1, 2].filter((L) => L !== clearLane);
    const early = patternStep < 8;
    const mid = patternStep < 20;
    // Reliable logs: every other beat from the start (was 1-in-5 early → starved)
    const wantObs = (patternStep % 2 === 0) || (!early && patternStep % 3 === 0);
    let z0 = preferredZ != null ? preferredZ : 3.15;
    const far = farthestEntityZ();
    if (z0 < far + OB_PICKUP_Z_SEP + 0.12) z0 = far + OB_PICKUP_Z_SEP + 0.18;
    // Nudge forward until the obstacle band is clear of pickups
    let guard = 0;
    while (obstacleBlockedByPickup(z0) && guard < 12) {
      z0 += 0.28;
      guard++;
    }
    let placedObs = 0;
    if (wantObs) {
      for (let i = 0; i < obsLanes.length; i++) {
        const L = obsLanes[i];
        if (laneBlocked(L, z0, 0.55)) continue;
        // Strongly prefer readable logs (Ted: logs must return)
        const ob = (rng() < 0.82) ? 'log' : ((rng() < 0.55) ? 'fence' : (rng() < 0.5 ? 'puddle' : 'sprinkler'));
        let mode = 'jump';
        if (ob === 'puddle' || ob === 'sprinkler') mode = 'duck';
        entities.push({ kind: 'ob', type: ob, mode: mode, lane: L, z: z0, hit: 0 });
        placedObs++;
        break; // one obstacle per beat — fair lane always open
      }
    }
    // Flowers well ahead of the log — never in the same depth band
    const lineLen = early ? 3 : 2;
    const flowerBase = placedObs > 0 ? (z0 + FLOWER_AFTER_OB) : (z0 + 0.4);
    for (let i = 0; i < lineLen; i++) {
      const zf = flowerBase + i * FLOWER_LINE_GAP;
      if (laneBlocked(clearLane, zf, 0.28)) continue;
      if (pickupBlockedByObstacle(zf)) continue;
      pushPickup(clearLane, zf, patternStep + i);
    }
    if (patternStep % 3 === 0) {
      const side = (clearLane + 1) % 3;
      const zf = flowerBase + lineLen * FLOWER_LINE_GAP + 0.28;
      if (!laneBlocked(side, zf, 0.3) && !pickupBlockedByObstacle(zf)) {
        pushPickup(side, zf, patternStep + side);
      }
    }
    // Lost chick appears during play — earlier & a bit more often (Gold Runner path)
    if (patternStep > 3 && patternStep % 5 === 0 && chicksCarried < CHICK_CARRY_MAX) {
      const zc = flowerBase + 0.18;
      if (!laneBlocked(clearLane, zc, 0.45) && !pickupBlockedByObstacle(zc)) {
        entities.push({ kind: 'chick', type: 'lost', lane: clearLane, z: zc, high: 0, taken: 0 });
      }
    }
  }

  function pushPickup(laneIdx, z, salt) {
    const roll = rng();
    // Kid-friendly power-ups: watering-can magnet + butterfly flight
    if (roll < 0.07 && patternStep > 2) {
      const ptype = (salt + patternStep) % 2 === 0 ? 'magnet' : 'flight';
      entities.push({ kind: 'power', type: ptype, lane: laneIdx, z: z, high: 0, taken: 0 });
      return;
    }
    if (roll < BUG_SEED_CHANCE * 0.55) {
      const bk = BUG_KINDS[(salt + (rng() * 3) | 0) % BUG_KINDS.length];
      entities.push({ kind: 'bug', type: bk, lane: laneIdx, z: z, high: 0, taken: 0 });
    } else if (roll < BUG_SEED_CHANCE) {
      entities.push({ kind: 'seed', type: 'seed', lane: laneIdx, z: z, high: 0, taken: 0 });
    } else {
      const sp = SPECIES[(salt) % SPECIES.length];
      entities.push({ kind: 'flower', type: sp, lane: laneIdx, z: z, high: 0, taken: 0 });
    }
  }

  function spawnOne(z) {
    // Legacy single-roll spawn kept for tests; prefer pattern beat in update()
    const L = pickClearLane(z);
    if (L == null) return;
    const roll = rng();
    if (roll < FLOWER_CHANCE) {
      if (pickupBlockedByObstacle(z)) return;
      const sp = SPECIES[(rng() * SPECIES.length) | 0];
      entities.push({ kind: 'flower', type: sp, lane: L, z: z, high: 0, taken: 0 });
    } else if (roll < FLOWER_CHANCE + OBS_CHANCE) {
      if (obstacleBlockedByPickup(z)) return;
      const ob = (rng() < 0.65) ? (rng() < 0.5 ? 'log' : 'fence') : OB_KINDS[(rng() * OB_KINDS.length) | 0];
      let mode = 'block';
      if (ob === 'fence' || ob === 'log') mode = 'jump';
      else if (ob === 'puddle' || ob === 'sprinkler') mode = 'duck';
      entities.push({ kind: 'ob', type: ob, mode: mode, lane: L, z: z, hit: 0 });
    }
  }

  function changeLane(dir) {
    if (stumbleT > 0.15) return false;
    const next = Math.max(0, Math.min(LANES - 1, lane + dir));
    if (next !== lane) {
      lane = next;
      laneAnim = dir < 0 ? -1.15 : 1.15;
      // Juice: quick spark burst at feet when the lane latch fires
      burstSparks(laneXs()[lane], havenFootY() - H * 0.08, 5, '#fff8d0');
      return true;
    }
    return false;
  }

  function tryJump() {
    if (stumbleT > 0.2) return;
    if (jumpT > 0) { jumpBufferT = 0.18; return; }
    if (duckT > 0.1) { jumpBufferT = 0.18; return; }
    jumpT = JUMP_DUR;
    jumpCoyoteT = 0;
    duckT = 0;
    laneX = laneXs()[lane]; // lock to lane center for the whole arc
  }

  function tryDuck() {
    if (stumbleT > 0.2 || duckT > 0 || jumpT > 0.12) return;
    duckT = DUCK_DUR;
    jumpT = 0;
    laneX = laneXs()[lane];
  }

  function commitSwipeFrom(ptrState, x, y, opts) {
    // Mid-gesture commit: fire as soon as threshold clears — at most ONE lane hop.
    const originX = ptrState.commitX != null ? ptrState.commitX : ptrState.x0;
    const originY = ptrState.commitY != null ? ptrState.commitY : ptrState.y0;
    const dx = x - originX;
    const dy = y - originY;
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (adx < SWIPE_MIN && ady < SWIPE_MIN) return false;
    if (adx > ady * SWIPE_RATIO && adx >= SWIPE_MIN) {
      // M7: strictly ±1 lane, once per gesture (no mid-drag chain).
      if (ptrState.laneFired) return false;
      if (performance.now() < laneDebounceUntil) return false;
      if (changeLane(dx < 0 ? -1 : 1)) {
        ptrState.fired = 1;
        ptrState.laneFired = 1;
        ptrState.commitX = x;
        ptrState.commitY = y;
        return true;
      }
      return false;
    }
    if (ady >= SWIPE_MIN) {
      if (ptrState.vertFired) return false;
      if (dy < 0) tryJump();
      else tryDuck();
      ptrState.fired = 1;
      ptrState.vertFired = 1;
      ptrState.commitX = x;
      ptrState.commitY = y;
      return true;
    }
    return false;
  }

  function onPointerDown(x, y) {
    if (ended) {
      if (tryAgainHit
          && x >= tryAgainHit.x && x <= tryAgainHit.x + tryAgainHit.w
          && y >= tryAgainHit.y && y <= tryAgainHit.y + tryAgainHit.h) {
        return 'tryagain';
      }
      if (goNurseryHit
          && x >= goNurseryHit.x && x <= goNurseryHit.x + goNurseryHit.w
          && y >= goNurseryHit.y && y <= goNurseryHit.y + goNurseryHit.h) {
        return 'continue';
      }
      if (continueHit
          && x >= continueHit.x && x <= continueHit.x + continueHit.w
          && y >= continueHit.y && y <= continueHit.y + continueHit.h) {
        return 'continue';
      }
      return null;
    }
    ptr = {
      x0: x, y0: y, x: x, y: y, t0: performance.now(),
      fired: 0, vertFired: 0, laneFired: 0, commitX: null, commitY: null
    };
    // Swipe wins for lanes — no edge-tap lane hop (avoids tap-vs-swipe fights).
    return null;
  }

  function onPointerMove(x, y) {
    if (!ptr || ended) return;
    ptr.x = x; ptr.y = y;
    // Commit once the finger clears the swipe threshold — never chain a 2nd hop.
    commitSwipeFrom(ptr, x, y);
  }

  function onPointerUp(x, y) {
    if (!ptr) return null;
    if (!ended && !ptr.fired) {
      const dx = x - ptr.x0;
      const dy = y - ptr.y0;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      if (adx < SWIPE_MIN && ady < SWIPE_MIN) {
        // Pure tap (no swipe) → jump only
        tryJump();
      } else {
        commitSwipeFrom(ptr, x, y);
      }
    }
    if (ptr.laneFired) {
      laneDebounceUntil = performance.now() + SWIPE_LANE_DEBOUNCE_MS;
    }
    ptr = null;
    return null;
  }

  function stumble(hitType) {
    if (stumbleT > 0 || scrapeKneeT > 0 || invulnT > 0 || ended) return false;
    stumbleT = STUMBLE_LOCK;
    scrapeKneeT = SCRAPE_DUR;
    invulnT = INVULN_DUR;
    jumpT = 0;
    duckT = 0;
    jumpCoyoteT = 0;
    stumbles++;
    combo = 0;
    comboT = 0;
    // Soft-fail: drop flowers first; only spend a life when basket is empty
    const dropped = dropFlowers(BUMP_DROP);
    if (dropped <= 0) lives = Math.max(0, lives - 1);
    lastHitType = hitType || lastHitType || 'ob';
    burstSparks(laneX, havenFootY() - H * 0.15, 6, '#ffb0c0');
    if (typeof onHitCb === 'function') {
      try { onHitCb({ type: lastHitType, lives: lives, stumbles: stumbles, dropped: dropped }); } catch (e) {}
    }
    return true;
  }

  function finish(opts) {
    if (ended) return results;
    ended = true;
    active = false;
    const gameOver = !!(opts && opts.gameOver);
    const won = !!(opts && opts.won) || (!gameOver && totalPicked >= WIN_FLOWERS);
    results = {
      total: totalPicked,
      byColor: Object.assign({}, collected),
      stumbles: stumbles,
      dist: Math.round(dist),
      dusk: gameOver ? duskFactor() : 1,
      gameOver: gameOver ? 1 : 0,
      won: won ? 1 : 0,
      lives: lives,
      winFlowers: WIN_FLOWERS,
      bestCombo: runBestCombo,
      powers: powersGrabbed,
      logsCleared: logsCleared,
      worldId: worldId,
      chicksRescued: chicksRescuedRun,
      chicksCarried: chicksCarried
    };
    return results;
  }

  function update(dt) {
    if (ended) return results;
    if (!active) return null;
    t += dt;

    const jumpWas = jumpT;
    if (jumpT > 0) jumpT = Math.max(0, jumpT - dt);
    if (jumpWas > 0 && jumpT <= 0) {
      jumpCoyoteT = JUMP_COYOTE;
      landSquashT = LAND_SQUASH_DUR;
      burstSparks(laneX, havenFootY() - 6, 4, '#fff8d0');
    }
    if (landSquashT > 0) landSquashT = Math.max(0, landSquashT - dt);
    if (duckT > 0) duckT = Math.max(0, duckT - dt);
    if (jumpCoyoteT > 0) jumpCoyoteT = Math.max(0, jumpCoyoteT - dt);
    if (jumpBufferT > 0) jumpBufferT = Math.max(0, jumpBufferT - dt);
    if (jumpBufferT > 0 && jumpT <= 0 && duckT <= 0.05 && stumbleT <= 0) {
      jumpBufferT = 0;
      tryJump();
    }
    if (stumbleT > 0) stumbleT = Math.max(0, stumbleT - dt);
    if (scrapeKneeT > 0) scrapeKneeT = Math.max(0, scrapeKneeT - dt);
    if (invulnT > 0) invulnT = Math.max(0, invulnT - dt);
    if (pickFlash > 0) pickFlash = Math.max(0, pickFlash - dt);
    if (comboT > 0) {
      comboT = Math.max(0, comboT - dt);
      if (comboT <= 0) combo = 0;
    }
    if (comboFlash > 0) comboFlash = Math.max(0, comboFlash - dt);
    if (magnetT > 0) magnetT = Math.max(0, magnetT - dt);
    if (flightT > 0) flightT = Math.max(0, flightT - dt);
    if (sparks.length) {
      sparks.forEach((s) => {
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 220 * dt;
      });
      sparks = sparks.filter((s) => s.life > 0);
    }
    if (flowerTrails.length) {
      flowerTrails.forEach((f) => {
        f.life -= dt;
        f.y += 18 * dt;
        f.x += f.vx * dt;
      });
      flowerTrails = flowerTrails.filter((f) => f.life > 0);
    }
    if (celeButterflies.length) {
      celeButterflies.forEach((b) => {
        b.t += dt;
        b.x += Math.cos(b.t * 3 + b.phase) * 28 * dt;
        b.y -= 22 * dt;
        b.life -= dt;
      });
      celeButterflies = celeButterflies.filter((b) => b.life > 0);
    }
    if (laneAnim !== 0) {
      const s = Math.sign(laneAnim);
      laneAnim -= s * dt * 4.8;
      if (Math.sign(laneAnim) !== s) laneAnim = 0;
    }

    // Scraped-knee beat: freeze scroll; end run after cry if out of lives
    if (scrapeKneeT > 0) {
      if (lives <= 0 && scrapeKneeT <= 0.02) return finish({ gameOver: 1 });
      return null;
    }
    if (lives <= 0) return finish({ gameOver: 1 });

    // Goal celebrate: freeze the path, keep butterflies flying
    if (goalCelebrateT > 0) {
      if (goalPromptT > 0) goalPromptT = Math.max(0, goalPromptT - dt);
      goalCelebrateT = Math.max(0, goalCelebrateT - dt);
      if (goalCelebrateT <= 0) return finish({ won: 1 });
      return null;
    }
    if (goalPromptT > 0) goalPromptT = Math.max(0, goalPromptT - dt);

    duskT += dt;
    scroll = SCROLL0 + Math.min(SCROLL_MAX - SCROLL0, duskT * SCROLL_RAMP);
    dist += scroll * dt;

    if (jumpT <= 0 && duckT <= 0 && stumbleT <= 0) {
      runPhase += dt / RUN_FRAME_DT;
    }

    const xs = laneXs();
    const target = xs[lane]; // exact dirt-lane center at Haven's feet
    if (jumpT > 0 || duckT > 0 || scrapeKneeT > 0) {
      // Hold X on lane center for the whole jump/duck/scrape arc — no lerp drift
      laneX = target;
    } else {
      laneX += (target - laneX) * Math.min(1, LANE_LERP * dt);
    }

    const speed = scroll;
    entities.forEach((e) => { e.z -= speed * dt * 0.01; });
    scenery.forEach((s) => { s.z -= speed * dt * 0.01; });
    if (mommyHen) {
      mommyHen.z -= speed * dt * 0.01;
      if (!mommyHen.reunited) clearSceneryNearMommy();
      if (mommyHen.z < -1.1) mommyHen = null;
    }
    // Drop decor that scrolled past camera or drifted into the far/horizon band
    scenery = scenery.filter((s) => s.z > -0.8 && s.z < 3.4);
    // Respawn into clear visible slots — prefer barns; cottages stay sparse
    let refillGuard = 0;
    while (scenery.length < clumpMax() && refillGuard < 10) {
      refillGuard++;
      const th = theme();
      const farm = th.farm || [];
      if (!farm.length) break;
      // Prefer a barn if none are on screen (Ted: barns must appear)
      let pick = null;
      if (countBarns() < 1) {
        const barns = farm.filter((f) => f.kind === 'barn' || f.kind === 'honeybarn');
        if (barns.length) pick = sceneryPick(barns);
      }
      if (!pick) {
        // Never refill with cottage here — maybeSpawnCottage handles rarity
        const nonCottage = farm.filter((f) => f.kind !== 'cottage');
        const pool = nonCottage.length ? nonCottage : farm;
        pick = sceneryPick(pool);
      }
      // sceneryRng can be 1.0 → old `| 0` index equaled length and left pick undefined
      if (!pick || pick.side == null) break;
      const side = pick.side < 0 ? -1 : 1;
      let z = nextSideZ(side);
      if (z == null || z > 3.15 || sideBlocked(side, z)) {
        z = findVisibleSideZ(side);
      }
      if (z == null || z > 3.15 || sideBlocked(side, z)) break;
      const flower = sceneryPick(SPECIES) || SPECIES[0];
      scenery.push({
        kind: pick.kind,
        type: flower,
        side: side,
        z: z,
        jitter: (sceneryRng() - 0.5) * 0.08,
        scale: 1.0 + sceneryRng() * 0.12
      });
    }
    maybeSpawnCottage(false);

    const jumping = jumpT > 0 || jumpCoyoteT > 0 || flightT > 0;
    entities.forEach((e) => {
      if ((e.kind === 'flower' || e.kind === 'bug' || e.kind === 'seed' || e.kind === 'power' || e.kind === 'chick') && !e.taken) {
        // Extra-generous pickup window for 5–7yos
        if (e.z > 0.92 || e.z < -0.55) return;
        // Lane magnet: same lane, or visual X still sliding onto that lane
        // Watering-can power pulls nearby-lane pickups
        const xsNow = laneXs();
        const magnetR = magnetT > 0 ? Math.max(70, W * 0.22) : Math.max(28, W * 0.09);
        const nearLane = Math.abs(laneX - xsNow[e.lane]) < magnetR;
        const magnetLane = magnetT > 0 && Math.abs(e.lane - lane) <= 1;
        if (e.lane !== lane && !nearLane && !magnetLane) return;
        const needJump = !!e.high;
        if (needJump && !jumping) return;
        if (!needJump && duckT > 0.28) return;
        if (e.kind === 'chick') {
          if (chicksCarried >= CHICK_CARRY_MAX) return;
          e.taken = 1;
          chicksCarried++;
          chickFollowers.push({ phase: rng() * 6.28 });
          pickFlash = Math.max(pickFlash, 0.4);
          burstSparks(laneX, havenFootY() - H * 0.18, 9, '#FFD76A');
          if (!mommyHen) spawnMommyHen();
          if (typeof onPickCb === 'function') {
            try {
              onPickCb({
                type: 'chick',
                chicks: chicksCarried,
                total: totalPicked,
                combo: combo
              });
            } catch (err) {}
          }
          return;
        }
        e.taken = 1;
        if (e.kind === 'power') {
          powersGrabbed++;
          if (e.type === 'magnet') magnetT = Math.max(magnetT, 6.5);
          else flightT = Math.max(flightT, 5.5);
          pickFlash = Math.max(pickFlash, 0.5);
          burstSparks(laneX, havenFootY() - H * 0.2, 12, e.type === 'magnet' ? '#7ec8ff' : '#f078be');
          spawnCeleButterflies(laneX, havenFootY() - H * 0.25, 5);
          if (typeof onPickCb === 'function') {
            try { onPickCb({ type: 'power', power: e.type, total: totalPicked, combo: combo }); } catch (err) {}
          }
        } else if (e.kind === 'flower') {
          collected[e.type] = (collected[e.type] | 0) + 1;
          totalPicked++;
          notePick(e.type);
          // Flower trail behind Haven
          flowerTrails.push({
            type: e.type,
            x: laneX + (rng() - 0.5) * 18,
            y: havenFootY() - 20,
            vx: (rng() - 0.5) * 20,
            life: 0.7 + rng() * 0.4
          });
        } else {
          // Bugs & seeds: juice + outing count, never enter flower basket byColor
          totalPicked++;
          notePick(e.kind === 'bug' ? 'daisy' : 'sunflower');
          pickFlash = Math.max(pickFlash, 0.45);
          burstSparks(laneX, havenFootY() - H * 0.18, 7, e.kind === 'bug' ? '#FF6BA8' : '#FFD400');
          if (e.kind === 'bug') spawnCeleButterflies(laneX, havenFootY() - H * 0.22, 3);
        }
      } else if (e.kind === 'ob' && !e.hit) {
        // Tighter obstacle hit window (more forgiving)
        if (e.z > 0.32 || e.z < -0.08) return;
        if (e.lane !== lane) return;
        if (invulnT > 0 || scrapeKneeT > 0) return;
        let clear = false;
        if (e.mode === 'jump' && jumping) clear = true;
        if (e.mode === 'duck' && duckT > 0) clear = true;
        if (flightT > 0) clear = true;
        // Near-miss while sliding into another lane — forgive
        if (!clear && Math.abs(laneX - laneXs()[e.lane]) > W * 0.06) clear = true;
        if (clear && e.mode === 'jump' && (e.type === 'log' || e.type === 'fence')) {
          logsCleared++;
        }
        if (!clear) {
          e.hit = 1;
          stumble(e.type);
        }
      }
    });

    entities = entities.filter((e) => e.z > -1.2 && !(e.taken || (e.hit && e.z < -0.2)));

    // Mommy Hen reunion — all carried chicks hop home with butterfly burst
    if (mommyHen && !mommyHen.reunited && chicksCarried > 0
        && mommyHen.z < 0.58 && mommyHen.z > -0.22) {
      const n = chicksCarried;
      chicksCarried = 0;
      chickFollowers = [];
      mommyHen.reunited = 1;
      chicksRescuedRun += n;
      const hx = mommyHenScreenX();
      const hy = zToY(Math.max(0.05, mommyHen.z));
      spawnCeleButterflies(hx || laneX, hy - H * 0.12, 10 + n * 3);
      burstSparks(hx || laneX, hy - 20, 14, '#FFD76A');
      if (typeof onPickCb === 'function') {
        try {
          onPickCb({
            type: 'chickHome',
            chicks: n,
            rescued: chicksRescuedRun,
            total: totalPicked,
            combo: combo
          });
        } catch (err) {}
      }
    }
    if (mommyHen && mommyHen.reunited && mommyHen.z < -0.4) mommyHen = null;

    spawnAcc -= dt;
    if (spawnAcc <= 0) {
      spawnAcc = SPAWN_EVERY;
      spawnPatternBeat(null);
    }

    if (!goalReached && totalPicked >= WIN_FLOWERS && duskT >= WIN_MIN_SEC) {
      triggerGoalCelebrate();
      return null;
    }
    if (duskT >= RUN_SEC) return finish({ won: totalPicked >= Math.max(8, (WIN_FLOWERS * 0.4) | 0) });
    return null;
  }

  function triggerGoalCelebrate() {
    if (goalReached) return;
    goalReached = true;
    goalCelebrateT = GOAL_CELEBRATE_SEC;
    spawnCeleButterflies(laneX, havenFootY() - H * 0.28, 14);
    burstSparks(laneX, havenFootY() - H * 0.2, 16, '#FFD76A');
    burstSparks(W * 0.3, havenFootY() - H * 0.35, 8, '#fff8d0');
    burstSparks(W * 0.7, havenFootY() - H * 0.35, 8, '#fff8d0');
  }

  function mommyHenScreenX() {
    if (!mommyHen) return null;
    // Same fence-gap invariant as barns/cottages — never clamp into the path.
    const lay = sidePropLayout({
      kind: 'cottage',
      side: mommyHen.side,
      z: mommyHen.z,
      scale: 0.9
    }, null);
    if (lay) return lay.x;
    const y = zToY(mommyHen.z);
    const fenceX = fenceOuterXAtY(y, mommyHen.side);
    return mommyHen.side < 0
      ? fenceX - FENCE_PROP_GAP - 28
      : fenceX + FENCE_PROP_GAP + 28;
  }

  function duskFactor() {
    return Math.max(0, Math.min(1, duskT / RUN_SEC));
  }

  /** Day (0–0.42) → sunset (0.42–0.72) → dusk (0.72–1). Returns blend weights. */
  function phaseWeights() {
    const d = duskFactor();
    if (d < 0.42) {
      const u = d / 0.42;
      return { day: 1 - u * 0.35, sunset: u * 0.35, dusk: 0 };
    }
    if (d < 0.72) {
      const u = (d - 0.42) / 0.3;
      return { day: Math.max(0, 0.65 - u), sunset: 0.35 + u * 0.55, dusk: u * 0.45 };
    }
    const u = (d - 0.72) / 0.28;
    return { day: 0, sunset: Math.max(0, 1 - u), dusk: Math.min(1, u) };
  }

  function zToY(z) {
    const foot = footY();
    const horizon = horizonY();
    const u = Math.max(0, Math.min(1, (z + 0.4) / 4.2));
    return foot + (horizon - foot) * u;
  }

  function zScale(z) {
    return 0.42 + 0.58 * Math.max(0.15, 1 - Math.max(0, z) / 4.5);
  }

  /** Screen-depth fraction 0 (near foot) → 1 (horizon). Matches rail fence posts. */
  function depthFracAtY(y) {
    const horY = horizonY();
    const foot = footY();
    return Math.max(0, Math.min(1, (y - horY) / Math.max(1, foot - horY)));
  }

  /**
   * Exact outer rail X at screen Y (same math as drawRailFences).
   * side < 0 = left fence, side > 0 = right fence.
   */
  function fenceOuterXAtY(y, side) {
    const lay = layoutAt(y);
    const sc = 0.4 + depthFracAtY(y) * 1.05;
    const off = Math.max(7, 11 * sc);
    return side < 0 ? (lay.track[0] - off) : (lay.track[3] + off);
  }
  function fenceOuterLeftX(z) { return fenceOuterXAtY(zToY(z), -1); }
  function fenceOuterRightX(z) { return fenceOuterXAtY(zToY(z), 1); }

  /** Mid-depth grass strip width outside the rail (natural building scale reference). */
  function midDepthGrassWidth(side) {
    const midY = horizonY() + (footY() - horizonY()) * 0.42;
    const fenceX = fenceOuterXAtY(midY, side);
    return Math.max(24, side < 0 ? fenceX : (W - fenceX));
  }

  /**
   * Hard zero-fence-overlap placement for EVERY sideline prop.
   * Inner edge stays ≥ FENCE_PROP_GAP outside the rail; near camera props
   * glide off the outer screen edge — NEVER clamp inward across the fence.
   */
  function sidePropLayout(s, Assets) {
    if (!s || s.z < 0.5) return null;
    const y = zToY(s.z);
    const horY = horizonY();
    const foot = footY();
    if (y <= horY + 18) return null;
    const depthU = (foot - y) / Math.max(1, foot - horY);
    // Cull only far-horizon stamps; keep near props so they can glide off-screen.
    if (depthU > 0.96) return null;

    const fenceX = fenceOuterXAtY(y, s.side);
    const sc = zScale(s.z) * (s.scale || 1);
    const meta = SIDE_PROP_META[s.kind] || {
      key: null, hMul: 0.7, aspect: 1, cap: 88, building: 0
    };
    let aspect = meta.aspect;
    if (Assets && meta.key) {
      const img = kitImg(Assets, [meta.key]);
      if (img && img.width && img.height) aspect = img.width / img.height;
    }

    const midGrass = midDepthGrassWidth(s.side);
    // Size from mid-depth grass so barns/cottages look natural while scrolling;
    // near the camera they keep that roadside scale and spill off-screen.
    // Wide desktop: grow caps so sideline scenery fills the grass behind fences.
    const wideBoost = W >= 1000 ? 1.55 : (W >= 700 ? 1.25 : 1);
    const grassFrac = meta.building ? 0.98 : 0.78;
    const cap = meta.cap * wideBoost;
    let w = Math.min(cap * sc * aspect * meta.hMul * 0.92, midGrass * grassFrac);
    w = Math.max(28 * sc, w);
    let h = w / Math.max(0.35, aspect);
    const capH = cap * sc * meta.hMul;
    if (h > capH) {
      h = capH;
      w = h * aspect;
    }

    // Inner edge locked to fence ± gap; outer edge may leave the viewport.
    const x = s.side < 0
      ? (fenceX - FENCE_PROP_GAP - w * 0.5)
      : (fenceX + FENCE_PROP_GAP + w * 0.5);
    const left = x - w * 0.5;
    const right = x + w * 0.5;

    // Fully past the outer edge — skip draw (smooth glide-off complete).
    if (s.side < 0 && right < -6) return null;
    if (s.side > 0 && left > W + 6) return null;

    return {
      kind: s.kind,
      side: s.side,
      z: s.z,
      x: x,
      y: y,
      w: w,
      h: h,
      left: left,
      right: right,
      fenceX: fenceX,
      sc: sc,
      horY: horY
    };
  }

  /** Count props whose AABB crosses the fence outer edge (must stay 0). */
  function countFenceOverlaps() {
    const boxes = sceneryScreenBoxes();
    let n = 0;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const fenceX = b.side < 0 ? fenceOuterLeftX(b.z) : fenceOuterRightX(b.z);
      if (b.side < 0) {
        if ((b.x + b.w) > fenceX - FENCE_PROP_GAP + 0.75) n++;
      } else if (b.x < fenceX + FENCE_PROP_GAP - 0.75) {
        n++;
      }
    }
    return n;
  }

  /** Single depth formula for flowers/logs/fences — same at every z including pickup. */
  function propHeight(kind, type, sc) {
    if (kind === 'flower') return 52 * PROP_SCALE * sc;
    if (type === 'puddle') return 34 * PROP_SCALE * sc;
    if (type === 'sprinkler-water') return 44 * PROP_SCALE * sc;
    return 56 * PROP_SCALE * sc;
  }

  function roundRect(cx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    cx.beginPath();
    cx.moveTo(x + rr, y);
    cx.arcTo(x + w, y, x + w, y + h, rr);
    cx.arcTo(x + w, y + h, x, y + h, rr);
    cx.arcTo(x, y + h, x, y, rr);
    cx.arcTo(x, y, x + w, y, rr);
    cx.closePath();
  }

  function imgFor(Assets, key) {
    if (!Assets) return null;
    if (Assets.runner) {
      const im = Assets.runner(key);
      if (im) return im;
    }
    return (Assets.get && (Assets.get('runner_' + key.replace(/-/g, '_')) || Assets.get(key))) || null;
  }

  function ensurePattern(cx, Assets, kind) {
    const key = kind === 'dirt' ? ART.dirt : ART.grass;
    const img = imgFor(Assets, key);
    if (!img || !img.width) return null;
    if (patterns[kind] && patterns[kind + 'Key'] === img) return patterns[kind];
    try {
      patterns[kind] = cx.createPattern(img, 'repeat');
      patterns[kind + 'Key'] = img;
    } catch (e) {
      patterns[kind] = null;
    }
    return patterns[kind];
  }

  /** Draw sprite preserving native aspect; feet at (x,y); h = on-screen height. */
  function drawSprite(cx, img, x, y, h) {
    if (!img || !img.width) return false;
    const fw = h * (img.width / img.height);
    cx.drawImage(img, x - fw / 2, y - h, fw, h);
    return true;
  }

  /** Visible alpha bounds (cached). */
  function havenContentBounds(img) {
    if (!img || !img.width) return { vh: img ? img.height * BODY_IN_FRAME : 1, y1: img ? img.height : 1, x0: 0, x1: img ? img.width : 0 };
    try {
      if (window.Assets && Assets.contentBounds) {
        const b = Assets.contentBounds(img);
        if (b && b.vh) return b;
      }
    } catch (e) {}
    return { vh: img.height * BODY_IN_FRAME, y1: img.height, x0: 0, x1: img.width, y0: 0 };
  }

  /** Locked world scale from the run pose — every other pose uses this exact scale. */
  let _havenRefScale = 0;
  let _havenRefH = 0;
  function havenWorldScale(havenH) {
    if (_havenRefScale > 0 && Math.abs(_havenRefH - havenH) < 0.01) return _havenRefScale;
    const ref = imgFor(Assets, ART.run(0));
    const b = havenContentBounds(ref);
    const vh = Math.max(1, (b && b.vh) || (ref ? ref.height * BODY_IN_FRAME : 1));
    _havenRefScale = havenH / vh;
    _havenRefH = havenH;
    return _havenRefScale;
  }

  /**
   * Same world scale for every pose (locked to run). Feet on bottom-center pivot.
   * Never shrink pick/duck/stumble/jump — identical px scale as run.
   */
  function drawHavenFrame(cx, img, x, y, havenH) {
    if (!img || !img.width) return false;
    const b = havenContentBounds(img);
    const scale = havenWorldScale(havenH);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const y1 = b.y1 != null ? b.y1 : img.height;
    cx.drawImage(img, x - dw / 2, y - y1 * scale, dw, dh);
    return true;
  }

  /**
   * Drawn on-screen content height for a pose.
   * Fits visible content to havenH, then measures alpha bbox on an offscreen
   * canvas so pick/jump/duck/slide/stumble/idle cannot silently shrink.
   */
  function measurePoseDrawnHeight(poseKey) {
    const havenH = H * HAVEN_H_RATIO;
    const key = poseKey || ART.run(0);
    const img = imgFor(Assets, key);
    if (!img || !img.width) return { havenH, drawnH: 0, ok: false, pose: key };
    const b = havenContentBounds(img);
    const vh = Math.max(1, b.vh || img.height);
    // Locked to run-pose world scale (same as drawHavenFrame)
    const scale = havenWorldScale(havenH);
    const drawnHFormula = vh * scale; // ≈ havenH for run; within 5% for others
    // Also rasterize and measure opaque bbox (catches draw-path regressions)
    let bboxH = drawnHFormula;
    let rasterOk = false;
    try {
      const pad = 8;
      const cw = Math.ceil((b.vw || img.width) * scale) + pad * 2;
      const ch = Math.ceil(vh * scale) + pad * 2;
      const c = document.createElement('canvas');
      c.width = Math.max(8, cw);
      c.height = Math.max(8, ch);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.clearRect(0, 0, c.width, c.height);
      const footX = c.width / 2;
      const footY = c.height - pad;
      drawHavenFrame(x, img, footX, footY, havenH);
      const data = x.getImageData(0, 0, c.width, c.height).data;
      let top = c.height, bot = -1;
      for (let y = 0; y < c.height; y++) {
        for (let px = 0; px < c.width; px++) {
          if (data[(y * c.width + px) * 4 + 3] > 8) {
            if (y < top) top = y;
            if (y > bot) bot = y;
          }
        }
      }
      if (bot >= top) {
        bboxH = bot - top + 1;
        rasterOk = true;
      }
    } catch (e) { /* keep formula */ }
    // Prefer formula (exact world scale) when raster fails or is wildly off
    // (e.g. empty alpha decode). Tests assert formulaH ≈ havenH across poses
    // and that raster bbox stays within 5% when available.
    const drawnH = rasterOk ? bboxH : drawnHFormula;
    return {
      havenH, drawnH, formulaH: drawnHFormula, bboxH, rasterOk,
      vh: b.vh, scale, ok: true, pose: key
    };
  }

  /** Prop drawn height at a given depth z (for depth-consistency tests). */
  function measurePropDrawnHeight(kind, type, z) {
    z = z != null ? z : 0.2;
    const sc = zScale(z);
    const h = propHeight(kind, type, sc);
    return { h, sc, z, formula: 'propHeight*zScale' };
  }

  function drawObstacleFallback(cx, e, x, y, sc) {
    cx.save();
    cx.translate(x, y);
    cx.scale(sc, sc);
    const k = e.type;
    if (k === 'hay') {
      cx.fillStyle = '#d4a84b';
      roundRect(cx, -28, -36, 56, 36, 8); cx.fill();
    } else if (k === 'puddle' || k === 'sprinkler') {
      cx.fillStyle = 'rgba(80,160,220,0.55)';
      cx.beginPath(); cx.ellipse(0, -6, 34, 12, 0, 0, 7); cx.fill();
    } else if (k === 'fence') {
      cx.fillStyle = '#c4a07a';
      cx.fillRect(-40, -44, 8, 44);
      cx.fillRect(32, -44, 8, 44);
      cx.fillRect(-40, -36, 80, 7);
      cx.fillRect(-40, -18, 80, 7);
    } else if (k === 'rock') {
      cx.fillStyle = '#8a8e96';
      cx.beginPath();
      cx.moveTo(-22, -4); cx.lineTo(-10, -28); cx.lineTo(14, -30); cx.lineTo(26, -8); cx.lineTo(8, 0); cx.closePath();
      cx.fill();
    } else if (k === 'wheelbarrow') {
      cx.fillStyle = '#c45a3a';
      cx.beginPath(); cx.moveTo(-30, -8); cx.lineTo(18, -20); cx.lineTo(22, -6); cx.lineTo(-26, 4); cx.closePath(); cx.fill();
    } else if (k === 'log') {
      // Clean wooden log silhouette — crisp against dirt, distinct from flowers
      cx.fillStyle = 'rgba(35, 24, 10, 0.4)';
      cx.beginPath();
      cx.ellipse(0, 4, 40, 9, 0, 0, 7);
      cx.fill();
      cx.fillStyle = '#7a4a22';
      roundRect(cx, -38, -20, 76, 22, 10); cx.fill();
      cx.fillStyle = '#5c3516';
      roundRect(cx, -34, -16, 68, 8, 5); cx.fill();
      cx.fillStyle = '#9a6a3a';
      cx.beginPath();
      cx.ellipse(-38, -9, 8, 11, 0, 0, 7);
      cx.fill();
      cx.beginPath();
      cx.ellipse(38, -9, 8, 11, 0, 0, 7);
      cx.fill();
      cx.strokeStyle = 'rgba(40, 24, 10, 0.45)';
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(-28, -12); cx.quadraticCurveTo(0, -18, 28, -10);
      cx.stroke();
    } else {
      cx.fillStyle = '#8a5a32';
      roundRect(cx, -36, -18, 72, 18, 9); cx.fill();
    }
    cx.restore();
  }

  function drawCrossfadeLayer(cx, Assets, kind, weights) {
    const keys = ['day', 'sunset', 'dusk'];
    const wts = [weights.day, weights.sunset, weights.dusk];
    let sum = wts[0] + wts[1] + wts[2];
    if (sum <= 0.001) { wts[0] = 1; sum = 1; }
    const horizon = horizonY();
    const hillTop = horizon - 18;
    keys.forEach((p, i) => {
      const a = wts[i] / sum;
      if (a < 0.01) return;
      const img = imgFor(Assets, kind === 'sky' ? ART.sky(p) : ART.horizon(p));
      if (!img || !img.width) return;
      cx.globalAlpha = a;
      if (kind === 'sky') {
        // Sky strictly ABOVE the hill crest. Sample only the upper sky plate
        // (skip pale/white bottom) so no jagged white fringe appears.
        const skyBot = hillTop;
        const skyH = Math.max(8, skyBot - playTop);
        cx.drawImage(img, 0, 0, img.width, img.height * 0.18, 0, playTop, W, skyH);
      }
      // Horizon plates bake hay/rock/fence/flowers — never drawn as scenery.
      // Hills are painted procedurally in drawCleanHills().
    });
    cx.globalAlpha = 1;
  }

  /** Soft rolling hills — world-tinted, no baked props. */
  function drawCleanHills(cx, weights) {
    const th = theme();
    const horizon = horizonY();
    const hillTop = horizon - 18;
    const hillBot = horizon + (playBot - playTop) * 0.14;
    const base = th.hill || '#6db84a';
    const dark = th.hillDark || '#4f9a38';
    cx.fillStyle = base;
    cx.fillRect(0, hillTop - 2, W, hillBot - hillTop + 4);
    cx.beginPath();
    cx.moveTo(0, hillBot);
    cx.lineTo(0, hillTop + 10);
    const bumps = [
      [0.08, 18], [0.18, 5], [0.30, 16], [0.42, 3],
      [0.55, 14], [0.68, 7], [0.80, 20], [0.92, 9], [1.0, 12]
    ];
    bumps.forEach((b) => cx.lineTo(W * b[0], hillTop + b[1]));
    cx.lineTo(W, hillBot);
    cx.closePath();
    cx.fill();
    cx.fillStyle = dark;
    cx.beginPath();
    cx.moveTo(0, hillBot);
    cx.lineTo(0, hillTop + 22);
    [[0.12, 10], [0.28, 22], [0.45, 8], [0.62, 18], [0.78, 6], [1.0, 16]].forEach((b) => {
      cx.lineTo(W * b[0], hillTop + b[1]);
    });
    cx.lineTo(W, hillBot);
    cx.closePath();
    cx.fill();
    // World-specific horizon props (large recognizable silhouettes)
    drawHorizonProps(cx, Assets_ref, hillTop, hillBot);
  }

  // Stash Assets for hill helpers called without Assets arg
  let Assets_ref = null;

  function drawHorizonProps(cx, Assets, hillTop, hillBot) {
    const th = theme();
    const midY = (hillTop + hillBot) * 0.55;
    if (th.horizon === 'market') {
      // Market stalls silhouette on horizon
      for (let i = 0; i < 5; i++) {
        const x = W * (0.12 + i * 0.18);
        cx.fillStyle = i % 2 ? '#E23A3A' : '#fffaf0';
        cx.fillRect(x - 14, midY - 22, 28, 22);
        cx.fillStyle = '#8B5A3C';
        cx.fillRect(x - 16, midY - 26, 32, 6);
      }
    } else if (th.horizon === 'meadow') {
      // Wildflower treeline
      for (let i = 0; i < 10; i++) {
        const x = W * (0.05 + i * 0.1);
        cx.fillStyle = ['#FFD400', '#f078be', '#fffaf0', '#4DB7FF'][i % 4];
        cx.beginPath();
        cx.arc(x, midY - 8 - (i % 3) * 4, 5 + (i % 3), 0, 7);
        cx.fill();
      }
    } else if (th.horizon === 'bee') {
      // Distant hive mounds + sunflowers
      [[0.2, 28], [0.5, 34], [0.78, 26]].forEach((p) => {
        cx.fillStyle = '#f0b428';
        cx.beginPath();
        cx.ellipse(W * p[0], midY - 4, p[1] * 0.45, p[1] * 0.55, 0, 0, 7);
        cx.fill();
      });
      for (let i = 0; i < 6; i++) {
        const x = W * (0.1 + i * 0.15);
        cx.fillStyle = '#FFD400';
        cx.beginPath(); cx.arc(x, midY - 18, 7, 0, 7); cx.fill();
        cx.fillStyle = '#8a5a18';
        cx.beginPath(); cx.arc(x, midY - 18, 3, 0, 7); cx.fill();
      }
    } else if (th.horizon === 'glass') {
      // Glasshouse ridge line
      cx.strokeStyle = 'rgba(255,255,255,0.85)';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(W * 0.08, midY + 8);
      cx.quadraticCurveTo(W * 0.5, hillTop - 8, W * 0.92, midY + 8);
      cx.stroke();
      cx.strokeStyle = 'rgba(80,110,130,0.5)';
      cx.lineWidth = 1.5;
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const x = W * (0.08 + t * 0.84);
        cx.beginPath();
        cx.moveTo(x, midY + 8);
        cx.lineTo(W * 0.5 + (x - W * 0.5) * 0.2, hillTop);
        cx.stroke();
      }
    }
  }

  /**
   * Project flat top-down dirt/grass into perspective strips.
   * THREE dirt lanes separated by TWO continuous raised hedgerow banks.
   * Never scrolls a baked phone plate; never stamps hedgerow as squares.
   */
  function drawProjectedGround(cx, Assets) {
    const th = theme();
    const horizon = horizonY();
    const foot = footY();
    const strips = 44;
    const scrollUv = (dist * 0.045) % 256;
    const dirtPat = ensurePattern(cx, Assets, 'dirt');
    const grassPat = ensurePattern(cx, Assets, 'grass');
    const hedge = imgFor(Assets, ART.hedge);
    const grassFill = grassPat || th.grass || '#6db84a';
    const dirtFill = dirtPat || th.dirt || '#c4a06a';

    for (let i = 0; i < strips; i++) {
      const u0 = i / strips;
      const u1 = (i + 1) / strips;
      const z0 = u0 * u0;
      const z1 = u1 * u1;
      const y0 = horizon + (foot - horizon) * z0;
      const y1 = horizon + (foot - horizon) * z1;
      if (y1 - y0 < 0.35) continue;
      const L0 = layoutAt(y0);
      const L1 = layoutAt(y1);

      // Outer meadow grass — slim side strips only (Franz ~9% each side)
      fillTrap(cx, grassFill,
        0, y0, L0.track[0], y0, L1.track[0], y1, 0, y1, scrollUv, z0);
      fillTrap(cx, grassFill,
        L0.track[3], y0, W, y0, W, y1, L1.track[3], y1, scrollUv, z0);

      // Three separate dirt lanes (gaps between them reserved for hedges)
      for (let L = 0; L < 3; L++) {
        fillTrap(cx, dirtFill,
          L0.dirt[L][0], y0, L0.dirt[L][1], y0,
          L1.dirt[L][1], y1, L1.dirt[L][0], y1, scrollUv, z0);
      }
    }

    // Raised matte hedgerows — Franz 512×96 strip, projected per depth strip
    drawTexturedHedgeBank(cx, hedge, 0, scrollUv);
    drawTexturedHedgeBank(cx, hedge, 1, scrollUv);

    // Tiny side-grass tip below foot only — never a full-width meadow apron
    // that would hide the wide lane field or cut dark wedges into ridges.
    if (foot < H - 1) {
      const lay = layoutAt(foot);
      cx.fillStyle = th.grassDark || th.grass || '#5faa45';
      cx.fillRect(0, foot, lay.track[0], H - foot + 1);
      cx.fillRect(lay.track[3], foot, W - lay.track[3], H - foot + 1);
    }
  }

  /**
   * Raised grass/hedgerow bank using Franz's 512×96 strip.
   * Drawn as stacked matte textured traps (not one glossy stretched polygon).
   * Leafy crop only — skips the tan dirt foot at the bottom of the strip.
   */
  function drawTexturedHedgeBank(cx, hedge, side, scrollUv) {
    const horizon = horizonY();
    const foot = footY();
    const N = 36;
    const tw = hedge && hedge.width ? hedge.width : 0;
    const th = hedge && hedge.height ? hedge.height : 0;
    // Leafy body (~top 78%); skip tan soil foot of Franz 512×96 strip
    const srcY = 0;
    const srcH = th ? Math.floor(th * 0.78) : 0;

    // Build continuous ridge polyline once (avoids glass-trench / segment look)
    const baseL = [], baseR = [], topL = [], topR = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const z = u * u;
      const y = horizon + (foot - horizon) * z;
      const h = layoutAt(y).hedges[side];
      const lift = 7 + z * 28;
      baseL.push([h[0], y]);
      baseR.push([h[1], y]);
      topL.push([h[0] - 0.5, y - lift]);
      topR.push([h[1] + 0.5, y - lift]);
    }
    if (baseL.length < 2) return;

    // Matte mound body
    cx.beginPath();
    cx.moveTo(baseL[0][0], baseL[0][1]);
    for (let i = 1; i < baseL.length; i++) cx.lineTo(baseL[i][0], baseL[i][1]);
    for (let i = baseR.length - 1; i >= 0; i--) cx.lineTo(baseR[i][0], baseR[i][1]);
    cx.closePath();
    cx.fillStyle = '#3f7e30';
    cx.fill();

    // Raised top face
    cx.beginPath();
    cx.moveTo(topL[0][0], topL[0][1]);
    for (let i = 1; i < topL.length; i++) cx.lineTo(topL[i][0], topL[i][1]);
    for (let i = topR.length - 1; i >= 0; i--) cx.lineTo(topR[i][0], topR[i][1]);
    cx.closePath();
    cx.fillStyle = '#4e8f38';
    cx.fill();

    // No dark side-wall wedges at the foot — Franz concept ridges meet dirt cleanly.
    // Far-field only: a soft matte sidewall so the bank still reads raised.
    const sideStart = Math.floor(N * 0.15);
    if (sideStart < N - 2) {
      cx.fillStyle = '#458634';
      cx.beginPath();
      cx.moveTo(topL[sideStart][0], topL[sideStart][1]);
      for (let i = sideStart + 1; i < topL.length; i++) cx.lineTo(topL[i][0], topL[i][1]);
      for (let i = baseL.length - 1; i >= sideStart; i--) cx.lineTo(baseL[i][0], baseL[i][1]);
      cx.closePath();
      cx.fill();
      cx.beginPath();
      cx.moveTo(topR[sideStart][0], topR[sideStart][1]);
      for (let i = sideStart + 1; i < topR.length; i++) cx.lineTo(topR[i][0], topR[i][1]);
      for (let i = baseR.length - 1; i >= sideStart; i--) cx.lineTo(baseR[i][0], baseR[i][1]);
      cx.closePath();
      cx.fill();
    }

    if (!tw || !srcH) return;

    // Stamp Franz hedgerow along the ridge in overlapping depth bands
    for (let i = 0; i < N; i++) {
      const p0 = i;
      const p1 = Math.min(N, i + 2); // overlap neighbors to hide seams
      const y0 = baseL[p0][1];
      const y1 = baseL[p1][1];
      if (y1 - y0 < 0.5) continue;
      cx.save();
      cx.beginPath();
      cx.moveTo(topL[p0][0], topL[p0][1]);
      cx.lineTo(topR[p0][0], topR[p0][1]);
      cx.lineTo(topR[p1][0], topR[p1][1]);
      cx.lineTo(baseR[p1][0], baseR[p1][1]);
      cx.lineTo(baseL[p1][0], baseL[p1][1]);
      cx.lineTo(topL[p1][0], topL[p1][1]);
      cx.closePath();
      cx.clip();

      const top = Math.min(topL[p0][1], topL[p1][1], topR[p0][1], topR[p1][1]);
      const bot = Math.max(baseL[p0][1], baseL[p1][1]);
      const bandH = Math.max(6, bot - top);
      const left = Math.min(baseL[p0][0], baseL[p1][0], topL[p0][0], topL[p1][0]);
      const right = Math.max(baseR[p0][0], baseR[p1][0], topR[p0][0], topR[p1][0]);
      const bandW = Math.max(12, right - left);
      const tileW = Math.max(bandW * 1.1, 64);
      const uv = ((scrollUv * 2.0 + side * 110 + i * 5) % tw + tw) % tw;
      let x = left - (uv % 40);
      cx.globalAlpha = 0.92; // matte — never full-bright gloss
      while (x < right + 8) {
        cx.drawImage(hedge, 0, srcY, tw, srcH, x, top, tileW, bandH);
        x += tileW * 0.88;
      }
      cx.globalAlpha = 1;
      cx.restore();
    }
  }

  function fillTrap(cx, fill, x0, y0, x1, y1a, x2, y2, x3, y3, scrollUv, z) {
    cx.save();
    cx.beginPath();
    cx.moveTo(x0, y0);
    cx.lineTo(x1, y1a);
    cx.lineTo(x2, y2);
    cx.lineTo(x3, y3);
    cx.closePath();
    cx.clip();
    if (fill && typeof fill !== 'string') {
      const sc = 0.45 + z * 1.25;
      cx.save();
      cx.translate(0, -scrollUv * sc);
      cx.scale(sc, sc);
      cx.fillStyle = fill;
      cx.fillRect(-W, -H, W * 4 / sc, H * 4 / sc);
      cx.restore();
    } else {
      cx.fillStyle = fill || '#c4a06a';
      cx.fill();
    }
    cx.restore();
  }

  function drawWorld(cx, Assets) {
    Assets_ref = Assets;
    const wts = phaseWeights();
    const th = theme();
    // World-tinted ground fill — richer meadow green (never pale empty sides)
    cx.fillStyle = th.grass || '#5faa45';
    cx.fillRect(0, playTop, W, Math.max(0, H - playTop));
    // World-unique sky gradient (overrides shared Franz sky for unmistakable tint)
    const grd = cx.createLinearGradient(0, playTop, 0, horizonY());
    grd.addColorStop(0, th.skyTop || '#8ec8f0');
    grd.addColorStop(1, th.skyBot || '#c8e8f8');
    cx.fillStyle = grd;
    cx.fillRect(0, playTop, W, Math.max(8, horizonY() - playTop));
    // Soft cloud wisps
    cx.fillStyle = 'rgba(255,255,255,0.45)';
    [[0.15, 18, 28], [0.45, 12, 36], [0.78, 20, 24]].forEach((c) => {
      cx.beginPath();
      cx.ellipse(W * c[0], playTop + c[1] + 38, c[2], c[2] * 0.45, 0, 0, 7);
      cx.fill();
    });
    drawCleanHills(cx, wts);
    drawProjectedGround(cx, Assets);
    // Desktop: flower speckles in grass strips behind fences (fills pale empty sides)
    if (W >= 700) drawSidelineMeadowFill(cx);
    // Rails drawn later (after sideline props) so fences always sit IN FRONT
    // Greenhouse: glass wall framing on both sides
    if (th.banner === 'glass') drawGlassSideFrames(cx);
    drawWorldBanner(cx, Assets);
  }

  /** Soft meadow flowers in the grass outside both fences — desktop only. */
  function drawSidelineMeadowFill(cx) {
    const horY = horizonY();
    const foot = footY();
    const cols = ['#f6e08a', '#f078be', '#fff8f0', '#7ec8f8', '#ff9a4a'];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 14; i++) {
        const u = 0.12 + (i / 14) * 0.78;
        const y = horY + (foot - horY) * u;
        const fenceX = fenceOuterXAtY(y, side);
        const edge = side < 0 ? 0 : W;
        const grassW = Math.abs(fenceX - edge) - FENCE_PROP_GAP - 4;
        if (grassW < 18) continue;
        const t = (i * 0.37 + (side < 0 ? 0.2 : 0.55)) % 1;
        const x = side < 0
          ? (fenceX - FENCE_PROP_GAP - 8 - t * Math.max(10, grassW - 16))
          : (fenceX + FENCE_PROP_GAP + 8 + t * Math.max(10, grassW - 16));
        const r = 2.2 + (1 - u) * 3.5;
        cx.fillStyle = cols[i % cols.length];
        cx.beginPath();
        cx.ellipse(x, y - r * 0.4, r, r * 0.7, 0, 0, 7);
        cx.fill();
      }
    }
  }

  /** Wooden rail fence — bold posts + three rails, clearly readable on phone. */
  function drawRailFences(cx) {
    const horY = horizonY();
    const foot = footY();
    const N = 24;
    for (let side = 0; side < 2; side++) {
      const posts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const z = u * u; // denser near camera
        const y = horY + (foot - horY) * z;
        if (y <= horY + 8) continue;
        const lay = layoutAt(y);
        const sc = 0.4 + z * 1.05;
        const postH = 24 + 36 * sc;
        // Sit just outside the dirt track edge — always on-screen
        const x = side === 0
          ? lay.track[0] - Math.max(7, 11 * sc)
          : lay.track[3] + Math.max(7, 11 * sc);
        posts.push({ x, y, h: postH, sc });
      }
      if (posts.length < 2) continue;
      // Soft contact shadow under the fence line
      cx.strokeStyle = 'rgba(40, 28, 14, 0.22)';
      cx.lineWidth = 5;
      cx.beginPath();
      posts.forEach((p, i) => {
        if (i === 0) cx.moveTo(p.x, p.y + 2);
        else cx.lineTo(p.x, p.y + 2);
      });
      cx.stroke();
      // Three horizontal rails — high contrast wood
      cx.strokeStyle = '#5C3A22';
      cx.lineJoin = 'round';
      cx.lineCap = 'round';
      [[0.22, 3.2], [0.48, 3.6], [0.74, 3.2]].forEach((rail) => {
        cx.beginPath();
        posts.forEach((p, i) => {
          const yy = p.y - p.h * rail[0];
          if (i === 0) cx.moveTo(p.x, yy);
          else cx.lineTo(p.x, yy);
        });
        cx.lineWidth = rail[1];
        cx.stroke();
      });
      // Posts
      posts.forEach((p) => {
        const pw = Math.max(4.5, 6.2 * p.sc);
        cx.fillStyle = '#8B5A32';
        cx.fillRect(p.x - pw / 2, p.y - p.h, pw, p.h);
        cx.fillStyle = '#4A2E18';
        cx.fillRect(p.x - pw / 2, p.y - p.h, pw, 4);
        cx.fillStyle = '#C08A55';
        cx.fillRect(p.x - pw / 2 + 1, p.y - p.h + 4, Math.max(1.5, pw * 0.28), p.h - 6);
      });
    }
  }

  function drawGlassSideFrames(cx) {
    const top = playTop + 48;
    const bot = havenFootY() + 20;
    // Bold white glasshouse wall ribs on both sides
    [[0, 1], [W, -1]].forEach((side) => {
      const x0 = side[0];
      const dir = side[1];
      cx.fillStyle = 'rgba(235,248,255,0.72)';
      cx.fillRect(dir > 0 ? 0 : W - 36, top, 36, bot - top);
      cx.strokeStyle = 'rgba(255,255,255,0.98)';
      cx.lineWidth = 3.5;
      for (let i = 0; i < 6; i++) {
        const y = top + i * ((bot - top) / 5);
        cx.beginPath();
        cx.moveTo(x0, y);
        cx.lineTo(x0 + dir * 34, y);
        cx.stroke();
      }
      cx.strokeStyle = 'rgba(70,100,120,0.65)';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(x0 + dir * 6, top);
      cx.lineTo(x0 + dir * 6, bot);
      cx.moveTo(x0 + dir * 20, top);
      cx.lineTo(x0 + dir * 20, bot);
      cx.stroke();
    });
  }

  /** Bold overhead banner unique per world — pennants / garland / honey / glass roof. */
  function drawWorldBanner(cx, Assets) {
    const th = theme();
    // Sit BELOW the Goal HUD panel (panel ends ~playTop+54)
    const y0 = playTop + 54;
    const y1 = playTop + 96;
    if (th.banner === 'pennants') {
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(4, y0);
      cx.lineTo(W - 4, y0);
      cx.stroke();
      const cols = ['#E23A3A', '#FFD400', '#4DB7FF', '#3DBE5A', '#FF8A3A', '#f078be'];
      for (let i = 0; i < 11; i++) {
        const x = 8 + i * ((W - 16) / 10);
        cx.fillStyle = cols[i % cols.length];
        cx.beginPath();
        cx.moveTo(x - 16, y0);
        cx.lineTo(x + 16, y0);
        cx.lineTo(x, y1);
        cx.closePath();
        cx.fill();
        cx.strokeStyle = '#2A2218';
        cx.lineWidth = 1.5;
        cx.stroke();
      }
    } else if (th.banner === 'garland') {
      cx.strokeStyle = '#2A6A38';
      cx.lineWidth = 4;
      cx.beginPath();
      cx.moveTo(6, y0 + 10);
      for (let i = 0; i <= 12; i++) {
        const x = 6 + i * ((W - 12) / 12);
        cx.lineTo(x, y0 + 10 + Math.sin(i * 0.9) * 8);
      }
      cx.stroke();
      const blooms = ['#FFD400', '#fffaf0', '#f078be', '#4DB7FF', '#FF8A3A'];
      for (let i = 0; i < 10; i++) {
        const x = 20 + i * ((W - 40) / 9);
        const yy = y0 + 16 + (i % 2) * 8;
        // Petal bloom
        cx.fillStyle = blooms[i % blooms.length];
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5;
          cx.beginPath();
          cx.ellipse(x + Math.cos(a) * 7, yy + Math.sin(a) * 7, 6, 4, a, 0, 7);
          cx.fill();
        }
        cx.fillStyle = '#FFD400';
        cx.beginPath(); cx.arc(x, yy, 4, 0, 7); cx.fill();
      }
    } else if (th.banner === 'honey') {
      cx.strokeStyle = '#8a5a18';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(8, y0);
      cx.lineTo(W - 8, y0);
      cx.stroke();
      for (let i = 0; i < 7; i++) {
        const x = 22 + i * ((W - 44) / 6);
        // String
        cx.strokeStyle = '#5a4030';
        cx.lineWidth = 1.5;
        cx.beginPath();
        cx.moveTo(x, y0);
        cx.lineTo(x, y0 + 8);
        cx.stroke();
        // Large hanging honey jar — prefer kit art
        const jar = Assets && Assets.get && (Assets.get('jarFull') || Assets.get('jarEmpty'));
        if (jar && jar.width) {
          const jh = 36;
          const jw = jh * (jar.width / jar.height);
          cx.drawImage(jar, x - jw / 2, y0 + 6, jw, jh);
        } else {
          cx.fillStyle = '#f0b428';
          roundRect(cx, x - 11, y0 + 8, 22, 30, 4); cx.fill();
          cx.fillStyle = '#c87820';
          cx.fillRect(x - 13, y0 + 4, 26, 8);
          cx.strokeStyle = '#5a4030';
          cx.lineWidth = 2;
          roundRect(cx, x - 11, y0 + 8, 22, 30, 4); cx.stroke();
        }
        // Flying bee
        if (i % 2 === 0) {
          const bee = Assets && Assets.get && (Assets.get('bee01') || Assets.get('bugBee'));
          if (bee && bee.width) {
            cx.drawImage(bee, x + 10, y0 + 4, 22, 22);
          } else {
            cx.fillStyle = '#ffd24a';
            cx.beginPath();
            cx.ellipse(x + 16, y0 + 14, 8, 5, 0, 0, 7);
            cx.fill();
          }
        }
      }
    } else if (th.banner === 'glass') {
      // Bold arched greenhouse roof ribs spanning the top
      cx.fillStyle = 'rgba(210,236,248,0.7)';
      cx.beginPath();
      cx.moveTo(2, y1 + 14);
      cx.quadraticCurveTo(W / 2, playTop + 24, W - 2, y1 + 14);
      cx.lineTo(W - 2, y1 + 28);
      cx.quadraticCurveTo(W / 2, playTop + 44, 2, y1 + 28);
      cx.closePath();
      cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,1)';
      cx.lineWidth = 5;
      cx.beginPath();
      cx.moveTo(2, y1 + 14);
      cx.quadraticCurveTo(W / 2, playTop + 24, W - 2, y1 + 14);
      cx.stroke();
      cx.strokeStyle = 'rgba(70,100,120,0.7)';
      cx.lineWidth = 2.5;
      for (let i = 1; i < 7; i++) {
        const t = i / 7;
        const x = 2 + t * (W - 4);
        cx.beginPath();
        cx.moveTo(x, y1 + 16);
        cx.lineTo(W / 2 + (x - W / 2) * 0.1, playTop + 32);
        cx.stroke();
      }
      // Cross beam
      cx.strokeStyle = 'rgba(255,255,255,0.9)';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(W * 0.18, y1 - 10);
      cx.lineTo(W * 0.82, y1 - 10);
      cx.stroke();
    }
  }

  function draw(cx, Assets, opts) {
    opts = opts || {};
    const dusk = duskFactor();
    const xs = laneXs();

    drawWorld(cx, Assets);

    // Farm buildings + animals BEHIND the rail fence — hard fence-gap invariant
    const horY = horizonY();
    // Far → near so nearer props paint on top cleanly
    const sideSorted = scenery.slice().sort((a, b) => b.z - a.z);
    sideSorted.forEach((s) => {
      const lay = sidePropLayout(s, Assets);
      if (!lay) return;
      drawSideProp(cx, Assets, s, lay);
    });

    // Mommy Hen nest beside the path (glowing invite when chicks are carried)
    if (mommyHen && mommyHen.z >= 0.45 && !mommyHen.reunited) {
      const henLay = sidePropLayout({
        kind: 'cottage',
        side: mommyHen.side,
        z: mommyHen.z,
        scale: 0.9
      }, Assets);
      if (henLay) {
        const mx = henLay.x;
        const my = henLay.y;
        const sc = henLay.sc;
        const img = kitImg(Assets, ['sbMommyHen']);
        const h = Math.min(henLay.h * 0.95, 120 * sc);
        const pulse = 0.35 + 0.2 * Math.sin(performance.now() / 380);
        cx.save();
        cx.globalAlpha = pulse;
        cx.fillStyle = 'rgba(255, 210, 90, 0.55)';
        cx.beginPath();
        cx.ellipse(mx, my - h * 0.35, h * 0.55, h * 0.28, 0, 0, 7);
        cx.fill();
        cx.restore();
        if (img && img.width) {
          const w = h * (img.width / img.height);
          // Re-lock inner edge to fence gap after aspect adjust
          const fenceX = henLay.fenceX;
          const drawX = mommyHen.side < 0
            ? (fenceX - FENCE_PROP_GAP - w * 0.5)
            : (fenceX + FENCE_PROP_GAP + w * 0.5);
          cx.drawImage(img, drawX - w / 2, my - h, w, h);
        } else {
          cx.fillStyle = '#C4683A';
          cx.beginPath();
          cx.ellipse(mx, my - 10, 28 * sc, 14 * sc, 0, 0, 7);
          cx.fill();
          cx.fillStyle = '#E8A838';
          cx.beginPath();
          cx.ellipse(mx, my - 28 * sc, 16 * sc, 18 * sc, 0, 0, 7);
          cx.fill();
        }
      }
    }

    // Rails AFTER sideline props so wooden fences always read in front
    drawRailFences(cx);

    // Far entities (behind Haven), then Haven, then near obstacles (in front of Haven)
    const sorted = entities.slice().sort((a, b) => b.z - a.z);
    const farEnts = sorted.filter((e) => e.z > 0.42 || e.kind !== 'ob');
    const nearObs = sorted.filter((e) => e.kind === 'ob' && !e.hit && e.z <= 0.42);

    function drawEntity(e) {
      const yGround = zToY(e.z);
      const lay = layoutAt(yGround);
      const d = lay.dirt[e.lane];
      const x = (d[0] + d[1]) * 0.5;
      const y = yGround - (e.high ? 36 * zScale(e.z) : 0);
      const sc = zScale(e.z);
      if (e.kind === 'flower' && !e.taken) {
        const img = imgFor(Assets, ART.flower(e.type));
        const fh = propHeight('flower', e.type, sc);
        if (!drawSprite(cx, img, x, y, fh)) {
          cx.fillStyle = '#ffd23c';
          cx.beginPath(); cx.arc(x, y - fh * 0.55, fh * 0.28, 0, 7); cx.fill();
        }
      } else if ((e.kind === 'bug' || e.kind === 'seed') && !e.taken) {
        const fh = propHeight('flower', e.type, sc) * (e.kind === 'seed' ? 0.62 : 0.78);
        const bob = Math.sin(performance.now() / 180 + e.z * 3) * 4 * sc;
        const key = e.kind === 'bug' ? ART.bug(e.type) : ART.seed;
        const img = imgFor(Assets, key);
        if (!drawSprite(cx, img, x, y - bob, fh)) {
          if (e.kind === 'seed') {
            cx.fillStyle = '#c8a050';
            cx.beginPath(); cx.ellipse(x, y - fh * 0.35 - bob, fh * 0.22, fh * 0.3, 0.3, 0, 7); cx.fill();
          } else {
            const cols = { ladybug: '#e23a3a', bee: '#ffd24a', butterfly: '#f078be' };
            cx.fillStyle = cols[e.type] || '#ff6ba8';
            cx.beginPath(); cx.ellipse(x, y - fh * 0.4 - bob, fh * 0.32, fh * 0.22, 0, 0, 7); cx.fill();
          }
        }
      } else if (e.kind === 'chick' && !e.taken) {
        const bob = Math.sin(performance.now() / 160 + e.z * 4) * 5 * sc;
        const img = kitImg(Assets, ['sbLostChick']);
        // Read big for little eyes — larger than a flower, with a warm halo
        const ch = Math.max(44, 62 * sc * PROP_SCALE * 0.72);
        // Warm golden halo so a 5yo spots it right away
        cx.save();
        cx.globalAlpha = 0.55 + 0.25 * Math.sin(performance.now() / 280 + e.z);
        cx.fillStyle = 'rgba(255, 215, 80, 0.75)';
        cx.beginPath();
        cx.ellipse(x, y - ch * 0.45 - bob, ch * 0.7, ch * 0.48, 0, 0, 7);
        cx.fill();
        cx.restore();
        if (!drawSprite(cx, img, x, y - bob, ch)) {
          cx.fillStyle = '#FFD76A';
          cx.beginPath();
          cx.ellipse(x, y - ch * 0.4 - bob, ch * 0.28, ch * 0.32, 0, 0, 7);
          cx.fill();
          cx.fillStyle = '#E89A28';
          cx.beginPath();
          cx.moveTo(x + ch * 0.2, y - ch * 0.45 - bob);
          cx.lineTo(x + ch * 0.38, y - ch * 0.4 - bob);
          cx.lineTo(x + ch * 0.2, y - ch * 0.35 - bob);
          cx.fill();
        }
      } else if (e.kind === 'power' && !e.taken) {
        drawPowerIcon(cx, e, x, y, sc);
      } else if (e.kind === 'ob' && !e.hit) {
        if (e.type === 'sprinkler') {
          const water = imgFor(Assets, ART.water);
          const wh = propHeight('ob', 'sprinkler-water', sc) * 0.75;
          drawSprite(cx, water, x, y - 8 * sc, wh);
        }
        // Soft ground shadow under logs — reads as wood on dirt, not a flower clump
        if (e.type === 'log') {
          cx.save();
          cx.fillStyle = 'rgba(40, 28, 12, 0.38)';
          cx.beginPath();
          cx.ellipse(x, y + 3, Math.max(20, 40 * sc), Math.max(7, 11 * sc), 0, 0, 7);
          cx.fill();
          cx.restore();
        }
        const img = imgFor(Assets, ART.obs(e.type));
        const oh = propHeight('ob', e.type, sc);
        if (!drawSprite(cx, img, x, y, oh)) drawObstacleFallback(cx, e, x, y, sc * PROP_SCALE);
      }
    }

    farEnts.forEach(drawEntity);

    // Flower trails (behind Haven)
    flowerTrails.forEach((f) => {
      cx.globalAlpha = Math.max(0, f.life / 1.1);
      const img = imgFor(Assets, ART.flower(f.type || 'daisy'));
      if (!drawSprite(cx, img, f.x, f.y, 22)) {
        cx.fillStyle = '#ffd24a';
        cx.beginPath(); cx.arc(f.x, f.y - 10, 6, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
    });

    // Haven — rear view; drawn BEFORE near-field logs so obstacles sit in front
    const havenH = H * HAVEN_H_RATIO;
    let bob = 0;
    if (jumpT > 0) {
      const u = 1 - jumpT / JUMP_DUR;
      bob = -Math.sin(Math.min(1, u) * Math.PI) * (havenH * 0.42);
    } else if (duckT <= 0 && scrapeKneeT <= 0 && stumbleT <= 0) {
      bob = -Math.abs(Math.sin(runPhase * Math.PI / 3)) * RUN_BOB_PX;
    }
    // Exact lane-center X for the whole jump/duck/scrape arc (and while running, lerped laneX)
    const laneMid = xs[lane];
    const scraping = scrapeKneeT > 0;
    const gx = (jumpT > 0 || duckT > 0 || scraping || stumbleT > 0) ? laneMid : laneX;
    if (jumpT > 0 || duckT > 0 || scraping || stumbleT > 0) laneX = laneMid;

    let poseKey = ART.run(runPhase | 0);
    // ONE world scale for every pose — never shrink pick/duck/stumble
    const drawH = havenH;
    let gy = havenFootY() + bob;
    let cryShake = 0;
    let leanTilt = 0; // code tilt — lean sprites barely differ from neutral
    const laneDx = xs[lane] - laneX;
    if (jumpT > 0) poseKey = ART.jump;
    else if (scraping) {
      poseKey = ART.stumble;
      gy = havenFootY() + havenH * 0.02;
      cryShake = Math.sin(performance.now() / 90) * 1.2;
    } else if (duckT > 0) poseKey = ART.duck;
    else if (stumbleT > 0) poseKey = ART.stumble;
    else if (pickFlash > 0) poseKey = ART.pick;
    else {
      if (Math.abs(laneDx) > 12) {
        poseKey = laneDx > 0 ? ART.leanR : ART.leanL;
        leanTilt = Math.max(-1, Math.min(1, laneDx / 70)) * 0.22;
      } else if (laneAnim < -0.08) {
        poseKey = ART.leanL;
        leanTilt = -0.14 * Math.min(1, Math.abs(laneAnim) * 4);
      } else if (laneAnim > 0.08) {
        poseKey = ART.leanR;
        leanTilt = 0.14 * Math.min(1, Math.abs(laneAnim) * 4);
      }
    }

    if (invulnT > 0 && scrapeKneeT <= 0 && ((invulnT * 12) | 0) % 2 === 0) {
      cx.globalAlpha = 0.45;
    }
    const himg = imgFor(Assets, poseKey);
    const squash = landSquashT > 0 ? (landSquashT / LAND_SQUASH_DUR) : 0;
    const squashY = 1 - squash * 0.28;
    const squashX = 1 + squash * 0.18;
    // Ted Option B: Flower Runner trophy → large monarch wings BEHIND Haven (same speed)
    const showWings = !!(window.HavensGarden && HavensGarden.hasRunnerTrophyWings
      && HavensGarden.hasRunnerTrophyWings());
    if (showWings) {
      drawMonarchRunnerWings(cx, gx + cryShake, gy, drawH, leanTilt);
    }
    if (leanTilt || squash > 0.01) {
      cx.save();
      cx.translate(gx + cryShake, gy);
      if (leanTilt) cx.rotate(leanTilt);
      if (squash > 0.01) cx.scale(squashX, squashY);
      if (!drawHavenFrame(cx, himg, 0, 0, drawH)) {
        cx.fillStyle = 'rgba(45,36,28,0.9)';
        cx.beginPath();
        cx.ellipse(0, -drawH * 0.82, drawH * 0.16, drawH * 0.14, 0, 0, 7);
        cx.fill();
      }
      cx.restore();
    } else if (!drawHavenFrame(cx, himg, gx + cryShake, gy, drawH)) {
      cx.fillStyle = 'rgba(45,36,28,0.9)';
      cx.beginPath();
      cx.ellipse(gx + cryShake, gy - drawH * 0.82, drawH * 0.16, drawH * 0.14, 0, 0, 7);
      cx.fill();
    }
    cx.globalAlpha = 1;

    // Scraped-knee: tears while clutching (hands are in the stumble art)
    if (scrapeKneeT > 0) {
      drawScrapeTears(cx, gx + cryShake, gy, drawH);
    }
    // World hair / outfit accent on Haven
    drawHavenAccent(cx, gx + cryShake, gy, drawH, theme().accent);
    if (flightT > 0) {
      // Existing butterfly-flight power-up glow (unchanged; not from trophy wings)
      cx.globalAlpha = 0.35 + 0.2 * Math.sin(performance.now() / 120);
      cx.strokeStyle = '#f078be';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.ellipse(gx, gy - drawH * 0.55, drawH * 0.28, drawH * 0.4, 0, 0, 7);
      cx.stroke();
      cx.globalAlpha = 1;
    }
    // One-time wings label AFTER Haven so legs never cover it; skip on results
    if (showWings) maybeShowWingsIntroLabel(cx);

    // Rescued chicks hop happily right behind Haven
    if (chickFollowers.length) {
      const cimg = kitImg(Assets, ['sbLostChick']);
      chickFollowers.forEach((f, i) => {
        const hop = Math.sin(performance.now() / 130 + f.phase + i) * 7;
        const behind = 26 + i * 20;
        const cxChick = gx - behind * 0.15;
        const cyChick = havenFootY() - 6 + hop + i * 2;
        const ch = 34 - i * 2;
        cx.save();
        cx.globalAlpha = 0.35;
        cx.fillStyle = 'rgba(255, 210, 70, 0.65)';
        cx.beginPath();
        cx.ellipse(cxChick, cyChick - ch * 0.4, ch * 0.42, ch * 0.28, 0, 0, 7);
        cx.fill();
        cx.restore();
        if (!drawSprite(cx, cimg, cxChick, cyChick, ch)) {
          cx.fillStyle = '#FFD76A';
          cx.beginPath();
          cx.ellipse(cxChick, cyChick - ch * 0.35, ch * 0.26, ch * 0.3, 0, 0, 7);
          cx.fill();
        }
      });
    }

    // Near obstacles AFTER Haven — fixes visual overlap on logs in her lane
    nearObs.forEach(drawEntity);

    // Collect sparkles + celebration butterflies (never confetti)
    sparks.forEach((s) => {
      const a = Math.max(0, s.life / (s.max || 0.7));
      cx.globalAlpha = a;
      cx.fillStyle = s.color || '#ffe066';
      cx.beginPath();
      cx.arc(s.x, s.y, s.r * (0.6 + 0.4 * a), 0, 7);
      cx.fill();
    });
    cx.globalAlpha = 1;
    celeButterflies.forEach((b, i) => {
      cx.globalAlpha = Math.max(0, b.life);
      const flap = ((b.t * 10) | 0) % 2;
      const img = Assets && Assets.get && (
        Assets.get(flap ? 'butterfly02' : 'butterfly01')
        || Assets.get('bugButterfly')
      );
      if (img && img.width) {
        const bob = Math.sin(b.t * 8) * 3;
        const h = 22;
        const w = h * (img.width / img.height);
        cx.drawImage(img, b.x - w / 2, b.y - h / 2 + bob, w, h);
      } else {
        cx.fillStyle = b.color;
        cx.beginPath();
        cx.ellipse(b.x, b.y, 8, 5, Math.sin(b.t * 8) * 0.4, 0, 7);
        cx.fill();
      }
    });
    cx.globalAlpha = 1;

    // M9: removed legacy slim sun timer bar (duplicate under Goal HUD / pennants)
    drawFlowerGoalHud(cx);
    drawWorldNameHud(cx);
    drawKidSwipeHint(cx);
    drawLivesHud(cx);
    drawComboHud(cx);
    drawPowerHud(cx);
    drawChickHud(cx);
    if (goalCelebrateT > 0) drawGoalCelebrate(cx);

    // Results panel can be deferred so host can paint butterflies behind the card
    if (ended && !(opts && opts.skipResults)) drawResults(cx, Assets, W, H, playTop);
  }

  function kitImg(Assets, keys) {
    if (!Assets || !Assets.get) return null;
    for (let i = 0; i < keys.length; i++) {
      const im = Assets.get(keys[i]);
      if (im && im.width) return im;
    }
    return null;
  }

  function drawSideProp(cx, Assets, s, lay) {
    const kind = s.kind || 'clump';
    const x = lay.x;
    const y = lay.y;
    const sc = lay.sc;
    const horY = lay.horY;
    const meta = SIDE_PROP_META[kind];
    if (meta) {
      const img = kitImg(Assets, [meta.key]);
      if (img && img.width) {
        // Use precomputed fence-safe size; re-lock inner edge after real aspect
        let h = lay.h;
        let w = h * (img.width / img.height);
        const fenceX = lay.fenceX;
        const drawX = s.side < 0
          ? (fenceX - FENCE_PROP_GAP - w * 0.5)
          : (fenceX + FENCE_PROP_GAP + w * 0.5);
        if (y - h < horY + 4) return;
        // Soft ground contact shadow
        cx.save();
        cx.fillStyle = 'rgba(40, 28, 14, 0.28)';
        cx.beginPath();
        cx.ellipse(drawX, y + 2, w * 0.42, Math.max(5, 8 * sc), 0, 0, 7);
        cx.fill();
        cx.restore();
        cx.drawImage(img, drawX - w / 2, y - h, w, h);
        return;
      }
    }
    if (kind === 'raised' || kind === 'pot') {
      const h = Math.min(78 * sc, lay.h);
      if (kind === 'raised') {
        cx.fillStyle = '#8B5A3C';
        cx.fillRect(x - 32 * sc, y - h * 0.3, 64 * sc, h * 0.3);
        cx.fillStyle = '#5a3a22';
        cx.fillRect(x - 34 * sc, y - h * 0.36, 68 * sc, 7 * sc);
        const pot = kitImg(Assets, ['kitPotBloom', 'kitPotLeafy']);
        if (pot) {
          const ph = h * 0.7;
          const pw = ph * (pot.width / pot.height);
          cx.drawImage(pot, x - pw / 2, y - h * 0.28 - ph * 0.8, pw, ph);
        } else {
          const img = imgFor(Assets, ART.flower(s.type || 'daisy'));
          drawSprite(cx, img, x, y - h * 0.15, h * 0.55);
        }
      } else {
        const pot = kitImg(Assets, ['kitPotBloom', 'kitPotEmpty', 'kitPotLeafy']);
        if (pot) {
          const ph = h;
          const pw = ph * (pot.width / pot.height);
          cx.drawImage(pot, x - pw / 2, y - ph, pw, ph);
        } else {
          cx.fillStyle = '#C4683A';
          cx.beginPath();
          cx.moveTo(x - 18 * sc, y - h * 0.5);
          cx.lineTo(x + 18 * sc, y - h * 0.5);
          cx.lineTo(x + 14 * sc, y);
          cx.lineTo(x - 14 * sc, y);
          cx.closePath();
          cx.fill();
        }
      }
      return;
    }
    // Fallback: single flower (never crude animal ovals when sprites missing)
    const img = imgFor(Assets, ART.flower(s.type || 'daisy'));
    const fh = Math.min(48 * sc, lay.h * 0.55);
    if (y - fh < horY + 12) return;
    drawSprite(cx, img, x, y, fh);
  }

  function drawPowerIcon(cx, e, x, y, sc) {
    const bob = Math.sin(performance.now() / 160 + e.z) * 5 * sc;
    const r = 18 * sc;
    cx.fillStyle = e.type === 'magnet' ? 'rgba(255,180,60,0.9)' : 'rgba(240,120,190,0.9)';
    cx.beginPath();
    cx.arc(x, y - r - bob, r, 0, 7);
    cx.fill();
    cx.strokeStyle = '#1e1814';
    cx.lineWidth = 2;
    cx.stroke();
    if (e.type === 'magnet') {
      // Watering can silhouette
      cx.fillStyle = '#4a90d9';
      cx.fillRect(x - 8 * sc, y - r - bob - 4 * sc, 12 * sc, 10 * sc);
      cx.fillRect(x + 2 * sc, y - r - bob - 8 * sc, 10 * sc, 4 * sc);
    } else {
      cx.fillStyle = '#f078be';
      cx.beginPath();
      cx.ellipse(x - 5 * sc, y - r - bob, 7 * sc, 5 * sc, -0.4, 0, 7);
      cx.ellipse(x + 5 * sc, y - r - bob, 7 * sc, 5 * sc, 0.4, 0, 7);
      cx.fill();
    }
  }

  /**
   * Realistic orange monarch wings BEHIND Haven (Ted Option B / v0.1.90).
   * Franz kit left/right sprites upright like a jetpack. Goldilocks size:
   * tops at mid-hair / just below pigtails (below crown; above shoulders),
   * span well past arms/basket, large lower wings to shoes with pattern visible.
   * Drawn before Haven so body, arms, basket and hair stay in front.
   * No procedural ovals — if kit art is missing, draw nothing.
   */
  function drawMonarchRunnerWings(cx, gx, gy, drawH, leanTilt) {
    const left = Assets && Assets.get && Assets.get('kitBflyOrangeLeft');
    const right = Assets && Assets.get && Assets.get('kitBflyOrangeRight');
    if (!(left && left.width && right && right.width)) {
      // Eager-load kit wings for the next frame; never fall back to oval art
      try {
        if (Assets && Assets.ensureScene) Assets.ensureScene('runner');
        if (Assets && Assets.loadKeys) {
          Assets.loadKeys(['kitBflyOrangeLeft', 'kitBflyOrangeRight']);
        }
      } catch (e) {}
      return;
    }
    const hinge = (Assets.kitButterflyHinge && Assets.kitButterflyHinge())
      || (window.KIT_BFLY_HINGE) || { x: 256, y: 246, canvas: 512 };
    const canvas = hinge.canvas || 512;
    const hx = hinge.x;
    const hy = hinge.y;
    // Kit content y≈40..386 (346px). Goldilocks between 088 (sc≈1.02) and 089 (sc≈0.58).
    // Match approved ratios: wingH/char≈1.21, wingW/char≈1.05; tops ~45px below pigtail ties.
    const contentH = 346;
    // Approved left panel: tops mid-hair / just below pigtails; span past arms; tips ≈ shoes.
    const scY = (drawH * 1.05) / contentH;
    const scX = (drawH * 1.06) / contentH;
    const wingTopY = gy - drawH * 0.86;
    const hingeY = wingTopY - (40 - hy) * scY;
    // Soft breathe — keep wings readable as open monarchs, not flapping closed
    const flap = 0.97 + 0.03 * Math.sin(performance.now() / 220);
    cx.save();
    cx.translate(gx, hingeY);
    if (leanTilt) cx.rotate(leanTilt * 0.28);
    cx.scale(scX * flap, scY);
    cx.translate(-hx, -hy);
    cx.drawImage(left, 0, 0, canvas, canvas);
    cx.drawImage(right, 0, 0, canvas, canvas);
    cx.restore();
  }

  /**
   * One-time "Butterfly wings!" label — fully below Haven's feet, never on results.
   * Drawn after Haven so her legs cannot cover the text.
   */
  function maybeShowWingsIntroLabel(cx) {
    if (ended) return; // do not show behind Basket Full! / results card
    let ex = null;
    try { ex = window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras(); } catch (e) {}
    if (!ex) return;
    if (ex.seenRunnerWingsIntro) {
      if (wingsIntroLabelT > 0) wingsIntroLabelT = Math.max(0, wingsIntroLabelT - 1 / 60);
      else return;
    } else {
      ex.seenRunnerWingsIntro = 1;
      wingsIntroLabelT = 3.2;
      try {
        if (window.HavensGarden && HavensGarden.SAVE && HavensGarden.persist) {
          HavensGarden.persist('wings-intro');
        }
      } catch (e2) {}
    }
    if (wingsIntroLabelT <= 0) return;
    const a = Math.min(1, wingsIntroLabelT / 0.4);
    const label = 'Butterfly wings!';
    cx.save();
    cx.globalAlpha = a;
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    const tw = Math.max(128, cx.measureText(label).width + 28);
    const lx = (W - tw) / 2;
    // Concept B: fixed band below Haven's feet (havenFootY ≈ 0.83H)
    const ly = Math.min(H - 36, havenFootY() + 18);
    cx.fillStyle = '#FFF8E7';
    cx.strokeStyle = '#e87820';
    cx.lineWidth = 2.4;
    const rr = 10;
    const lh = 28;
    cx.beginPath();
    cx.moveTo(lx + rr, ly);
    cx.arcTo(lx + tw, ly, lx + tw, ly + lh, rr);
    cx.arcTo(lx + tw, ly + lh, lx, ly + lh, rr);
    cx.arcTo(lx, ly + lh, lx, ly, rr);
    cx.arcTo(lx, ly, lx + tw, ly, rr);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#5a3820';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(label, W / 2, ly + lh / 2 + 1);
    cx.restore();
  }

  function drawHavenAccent(cx, x, y, h, accent) {
    // Clear kid-readable hairpiece above Haven's head
    const hx = x;
    const hy = y - h * 0.92;
    if (accent === 'butterfly') {
      // Butterfly hairpiece — pink wings on a headband
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 2.5;
      cx.beginPath();
      cx.arc(hx, hy + h * 0.04, h * 0.12, Math.PI * 1.1, Math.PI * 1.9);
      cx.stroke();
      cx.fillStyle = '#f078be';
      cx.beginPath();
      cx.ellipse(hx - h * 0.06, hy - h * 0.02, h * 0.09, h * 0.06, -0.5, 0, 7);
      cx.ellipse(hx + h * 0.06, hy - h * 0.02, h * 0.09, h * 0.06, 0.5, 0, 7);
      cx.fill();
      cx.fillStyle = '#fffaf0';
      cx.beginPath();
      cx.ellipse(hx - h * 0.06, hy - h * 0.02, h * 0.04, h * 0.028, -0.5, 0, 7);
      cx.ellipse(hx + h * 0.06, hy - h * 0.02, h * 0.04, h * 0.028, 0.5, 0, 7);
      cx.fill();
      cx.fillStyle = '#2A2218';
      cx.beginPath(); cx.arc(hx, hy + h * 0.01, h * 0.018, 0, 7); cx.fill();
    } else if (accent === 'bee') {
      // Bee headband with antennae + striped bee
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 2.5;
      cx.beginPath();
      cx.arc(hx, hy + h * 0.04, h * 0.12, Math.PI * 1.1, Math.PI * 1.9);
      cx.stroke();
      cx.fillStyle = '#ffd24a';
      cx.beginPath();
      cx.ellipse(hx, hy - h * 0.02, h * 0.08, h * 0.055, 0, 0, 7);
      cx.fill();
      cx.strokeStyle = '#1e1814';
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(hx - h * 0.05, hy - h * 0.02);
      cx.lineTo(hx + h * 0.05, hy - h * 0.02);
      cx.moveTo(hx - h * 0.05, hy + h * 0.01);
      cx.lineTo(hx + h * 0.05, hy + h * 0.01);
      cx.stroke();
      // Antennae
      cx.beginPath();
      cx.moveTo(hx - h * 0.03, hy - h * 0.06);
      cx.quadraticCurveTo(hx - h * 0.08, hy - h * 0.14, hx - h * 0.05, hy - h * 0.16);
      cx.moveTo(hx + h * 0.03, hy - h * 0.06);
      cx.quadraticCurveTo(hx + h * 0.08, hy - h * 0.14, hx + h * 0.05, hy - h * 0.16);
      cx.stroke();
      cx.fillStyle = '#1e1814';
      cx.beginPath(); cx.arc(hx - h * 0.05, hy - h * 0.16, 2.5, 0, 7); cx.fill();
      cx.beginPath(); cx.arc(hx + h * 0.05, hy - h * 0.16, 2.5, 0, 7); cx.fill();
    } else if (accent === 'daisy') {
      // Daisy hairpiece — large white petals + yellow center
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 2.5;
      cx.beginPath();
      cx.arc(hx, hy + h * 0.04, h * 0.12, Math.PI * 1.1, Math.PI * 1.9);
      cx.stroke();
      cx.fillStyle = '#fffaf0';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        cx.beginPath();
        cx.ellipse(
          hx + Math.cos(a) * h * 0.07,
          hy - h * 0.02 + Math.sin(a) * h * 0.07,
          h * 0.045, h * 0.025, a, 0, 7
        );
        cx.fill();
      }
      cx.fillStyle = '#FFD400';
      cx.beginPath();
      cx.arc(hx, hy - h * 0.02, h * 0.035, 0, 7);
      cx.fill();
      cx.strokeStyle = '#2A2218';
      cx.lineWidth = 1.5;
      cx.stroke();
    }
  }

  function drawChickHud(cx) {
    if (chicksCarried <= 0 && chicksRescuedRun <= 0) return;
    const y = playTop + 236;
    cx.save();
    cx.font = '800 13px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'left';
    const label = chicksCarried > 0
      ? ('Chicks ' + chicksCarried)
      : ('Home ' + chicksRescuedRun);
    const tw = Math.max(72, cx.measureText(label).width + 16);
    cx.fillStyle = 'rgba(255,250,240,0.92)';
    cx.fillRect(12, y, tw, 22);
    cx.strokeStyle = '#1e1814';
    cx.lineWidth = 2;
    cx.strokeRect(12, y, tw, 22);
    cx.fillStyle = '#1e1814';
    cx.fillText(label, 18, y + 16);
    cx.restore();
  }

  function drawPowerHud(cx) {
    if (magnetT <= 0 && flightT <= 0) return;
    // Below kid swipe tip + lives row
    const y = playTop + 208;
    cx.save();
    cx.font = '800 13px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'left';
    if (magnetT > 0) {
      cx.fillStyle = 'rgba(255,250,240,0.92)';
      cx.fillRect(12, y, 118, 22);
      cx.strokeStyle = '#1e1814';
      cx.strokeRect(12, y, 118, 22);
      cx.fillStyle = '#1e1814';
      cx.fillText('Can magnet ' + Math.ceil(magnetT) + 's', 18, y + 16);
    }
    if (flightT > 0) {
      const yy = magnetT > 0 ? y + 26 : y;
      cx.fillStyle = 'rgba(255,250,240,0.92)';
      cx.fillRect(12, yy, 118, 22);
      cx.strokeStyle = '#1e1814';
      cx.strokeRect(12, yy, 118, 22);
      cx.fillStyle = '#1e1814';
      cx.fillText('Flight ' + Math.ceil(flightT) + 's', 18, yy + 16);
    }
    cx.restore();
  }

  function drawWorldNameHud(cx) {
    const name = theme().name;
    cx.save();
    cx.font = '800 14px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const tw = Math.max(80, cx.measureText(name).width + 16);
    const x = W / 2 - tw / 2;
    // Below bold overhead banner (banner ends ~playTop+100)
    const y = playTop + 108;
    cx.fillStyle = 'rgba(255,248,231,0.92)';
    cx.fillRect(x, y, tw, 22);
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2;
    cx.strokeRect(x, y, tw, 22);
    cx.fillStyle = '#1e1814';
    cx.fillText(name, W / 2, y + 16);
    cx.restore();
  }

  /** Big kid tip — BELOW world title; never on the Goal HUD or pennant banner. */
  function drawKidSwipeHint(cx) {
    const msg = 'Swipe! Pick flowers!';
    cx.save();
    cx.font = '800 17px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const tw = Math.min(W - 48, Math.max(150, cx.measureText(msg).width + 24));
    const th = 28;
    const x = (W - tw) / 2;
    // Sun bar ~playTop+8; pennants ~+54–100; world title ~+108–130
    const y = playTop + 140;
    cx.fillStyle = 'rgba(255,248,231,0.96)';
    cx.fillRect(x, y, tw, th);
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.2;
    cx.strokeRect(x, y, tw, th);
    cx.fillStyle = '#1e1814';
    cx.fillText(msg, W / 2, y + 19);
    cx.restore();
  }

  function drawComboHud(cx) {
    if (combo < 2 && comboFlash <= 0) return;
    const n = Math.max(combo, 2);
    const pulse = 1 + 0.08 * Math.sin(performance.now() / 80);
    const y = playTop + 204;
    cx.save();
    cx.globalAlpha = comboFlash > 0 ? Math.min(1, 0.55 + comboFlash) : 0.9;
    cx.fillStyle = '#fffaf0';
    cx.strokeStyle = '#5a4838';
    cx.lineWidth = 3;
    cx.font = '800 ' + Math.round(22 * pulse) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.strokeText('×' + n, W / 2, y);
    cx.fillText('×' + n, W / 2, y);
    cx.restore();
  }

  /** Hands holding the scraped knee while crouched. */
  function drawScrapeKneeHold(cx, gx, gy, havenH) {
    const kneeY = gy - havenH * 0.22;
    const kneeX = gx + havenH * 0.06;
    cx.save();
    // Pink scrape mark on knee
    cx.globalAlpha = 0.7;
    cx.fillStyle = '#ff8a9a';
    cx.beginPath();
    cx.ellipse(kneeX, kneeY, 8, 6, 0.15, 0, 7);
    cx.fill();
    // Both hands on the knee
    cx.globalAlpha = 0.95;
    cx.fillStyle = '#f0c8a8';
    cx.beginPath(); cx.ellipse(kneeX - 10, kneeY - 4, 7, 5.5, -0.4, 0, 7); cx.fill();
    cx.beginPath(); cx.ellipse(kneeX + 9, kneeY - 2, 7, 5.5, 0.35, 0, 7); cx.fill();
    cx.restore();
  }

  /** Tears during the scraped-knee crouch beat. */
  function drawScrapeTears(cx, gx, gy, havenH) {
    const faceY = gy - havenH * 0.72;
    const tearPulse = 0.7 + 0.3 * Math.sin(performance.now() / 90);
    cx.save();
    cx.globalAlpha = 0.9 * tearPulse;
    cx.fillStyle = '#7ec8ff';
    [[-9, 0], [9, 2]].forEach(([ox, oy], i) => {
      const drop = ((performance.now() / 200 + i) % 1) * 12;
      cx.beginPath();
      cx.ellipse(gx + ox, faceY + oy + drop, 3.4, 6, 0, 0, 7);
      cx.fill();
    });
    cx.restore();
  }

  /** Five sunflower life icons — filled while remaining, faded when lost. */
  function drawLivesHud(cx) {
    const size = 22;
    const gap = 6;
    const totalW = MAX_LIVES * size + (MAX_LIVES - 1) * gap;
    const x0 = (W - totalW) / 2;
    // Below world title + kid swipe tip
    const y = playTop + 174;
    const sunImg = imgFor(Assets, ART.flower('sunflower'));
    for (let i = 0; i < MAX_LIVES; i++) {
      const x = x0 + i * (size + gap) + size / 2;
      const alive = i < lives;
      cx.globalAlpha = alive ? 1 : 0.28;
      if (sunImg && sunImg.width) {
        drawSprite(cx, sunImg, x, y + size * 0.85, size);
      } else {
        cx.fillStyle = alive ? '#ffd24a' : '#c8b090';
        cx.beginPath(); cx.arc(x, y + size * 0.4, size * 0.38, 0, 7); cx.fill();
        cx.fillStyle = alive ? '#6aa84f' : '#9a9078';
        cx.fillRect(x - 2, y + size * 0.55, 4, size * 0.35);
      }
      cx.globalAlpha = 1;
    }
  }

  /**
   * Large square-edged flower goal HUD (NO pills).
   * Kid-clear: "Goal: 8 / 20 Flowers" + chunky fill bar + start prompt.
   */
  function drawFlowerGoalHud(cx) {
    const panelW = Math.min(W - 28, 340);
    const px = (W - panelW) / 2;
    const py = playTop + 4;
    const ph = 50;
    // Warm storybook panel — square corners (NO-PILLS)
    cx.fillStyle = 'rgba(244, 235, 224, 0.94)';
    cx.fillRect(px, py, panelW, ph);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.5;
    cx.strokeRect(px + 1, py + 1, panelW - 2, ph - 2);
    // Inner warm rule
    cx.strokeStyle = 'rgba(196, 150, 90, 0.55)';
    cx.lineWidth = 1.5;
    cx.strokeRect(px + 5, py + 5, panelW - 10, ph - 10);

    const have = Math.min(WIN_FLOWERS, totalPicked | 0);
    cx.fillStyle = '#1e1814';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Goal: ' + have + ' / ' + WIN_FLOWERS + ' Flowers', W / 2, py + 18);

    // Chunky progress bar
    const barX = px + 14;
    const barY = py + 26;
    const barW = panelW - 28;
    const barH = 10;
    cx.fillStyle = 'rgba(90, 64, 48, 0.22)';
    cx.fillRect(barX, barY, barW, barH);
    const fill = Math.max(0, Math.min(1, have / WIN_FLOWERS));
    cx.fillStyle = fill >= 1 ? '#3DBE5A' : '#F0A020';
    cx.fillRect(barX, barY, Math.max(fill > 0 ? 6 : 0, barW * fill), barH);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 1.5;
    cx.strokeRect(barX, barY, barW, barH);
    // Ted v0.1.83: no Bronze Runner x/y chip under Goal HUD (Badge Board keeps trophies)

    // Brief start prompt
    if (goalPromptT > 0 && !goalReached && !ended) {
      const a = Math.min(1, goalPromptT / 0.6);
      cx.globalAlpha = a;
      cx.fillStyle = 'rgba(30, 24, 20, 0.72)';
      const tipW = Math.min(W - 40, 300);
      const tipH = 34;
      const tipX = (W - tipW) / 2;
      const tipY = py + ph + 8;
      cx.fillRect(tipX, tipY, tipW, tipH);
      cx.strokeStyle = '#fffaf0';
      cx.lineWidth = 2;
      cx.strokeRect(tipX + 1, tipY + 1, tipW - 2, tipH - 2);
      cx.fillStyle = '#fffaf0';
      cx.font = '700 14px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Pick ' + WIN_FLOWERS + ' flowers to fill your basket!', W / 2, tipY + 22);
      cx.globalAlpha = 1;
    }
  }

  /** Basket-full celebration overlay — butterflies only (never confetti). */
  function drawGoalCelebrate(cx) {
    const pulse = 0.55 + 0.2 * Math.sin(performance.now() / 180);
    cx.fillStyle = 'rgba(20, 18, 28, ' + (0.28 + pulse * 0.12) + ')';
    cx.fillRect(0, 0, W, H);
    const cardW = Math.min(W - 36, 320);
    const cardH = 128;
    const cx0 = (W - cardW) / 2;
    const cy0 = Math.max(playTop + 110, H * 0.28);
    cx.fillStyle = '#f4ebe0';
    cx.fillRect(cx0, cy0, cardW, cardH);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 3;
    cx.strokeRect(cx0 + 1, cy0 + 1, cardW - 2, cardH - 2);
    cx.fillStyle = '#2A6A38';
    cx.font = '800 26px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText('Basket Full!', W / 2, cy0 + 42);
    cx.fillStyle = '#1e1814';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    cx.fillText(WIN_FLOWERS + ' / ' + WIN_FLOWERS + ' Flowers!', W / 2, cy0 + 74);
    cx.font = '700 14px Fredoka, system-ui, sans-serif';
    cx.fillStyle = '#5a5248';
    cx.fillText('You did it — butterflies cheer!', W / 2, cy0 + 102);
  }

  function drawResults(cx, Assets, W0, H0, padT, opts) {
    opts = opts || {};
    if (!results) return null;
    const gameOver = !!(results.gameOver);
    const total = results.total | 0;
    const rows = SPECIES.filter((id) => (results.byColor[id] | 0) > 0);
    const wide = W0 >= 900;
    const panelW = Math.min(W0 - 28, wide ? 420 : 340);
    const flowerBlock = Math.max(56, 28 + rows.length * 48);
    const badgeBlock = 52;
    const btnBlock = gameOver ? 132 : 78;
    const panelH = 108 + flowerBlock + badgeBlock + btnBlock + 18;
    const px = (W0 - panelW) / 2;
    const py = Math.max(padT + 36, Math.min((H0 - panelH) * 0.18, H0 * 0.22));
    continueHit = null;
    tryAgainHit = null;
    goNurseryHit = null;
    // Dim can be painted earlier so butterflies sit between dim and card
    if (!opts.skipDim) {
      cx.fillStyle = 'rgba(20,18,28,0.45)';
      cx.fillRect(0, 0, W0, H0);
    }
    // Square storybook card (no pills)
    cx.fillStyle = '#FFF8E7';
    cx.fillRect(px, py, panelW, panelH);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 3;
    cx.strokeRect(px + 1, py + 1, panelW - 2, panelH - 2);
    cx.strokeStyle = 'rgba(196,150,90,0.55)';
    cx.lineWidth = 1.5;
    cx.strokeRect(px + 6, py + 6, panelW - 12, panelH - 12);

    cx.fillStyle = '#1e1814';
    cx.font = '800 ' + (wide ? 28 : 24) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const title = gameOver
      ? 'Ouch — try again!'
      : (results.won ? 'Basket Full!' : 'Lovely run!');
    cx.fillText(title, W0 / 2, py + 36);
    cx.font = '700 ' + (wide ? 16 : 14) + 'px Fredoka, system-ui, sans-serif';
    cx.fillStyle = '#3a342c';
    cx.fillText(
      gameOver
        ? 'Bumps emptied your cheer'
        : ('You picked ' + total + ' flower' + (total === 1 ? '' : 's') + '!'),
      W0 / 2, py + 60
    );

    // Flowers collected
    let iy = py + 78;
    cx.fillStyle = '#5a4030';
    cx.font = '800 12px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'left';
    cx.fillText('Flowers collected', px + 18, iy);
    iy += 10;
    if (!rows.length) {
      cx.fillStyle = '#5a5248';
      cx.font = '700 15px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText(gameOver ? 'No flowers yet' : 'No flowers this run', W0 / 2, iy + 28);
      iy += 48;
    } else {
      rows.forEach((id) => {
        const n = results.byColor[id] | 0;
        const img = imgFor(Assets, ART.flower(id));
        const fh = 40;
        if (img && img.width) {
          drawSprite(cx, img, px + 48, iy + fh - 2, fh);
        } else {
          cx.fillStyle = '#ffd24a';
          cx.beginPath(); cx.arc(px + 48, iy + 22, 14, 0, 7); cx.fill();
        }
        cx.fillStyle = '#1e1814';
        cx.font = '800 28px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'right';
        cx.fillText('×' + n, px + panelW - 28, iy + 30);
        iy += 48;
      });
    }

    // Kid result note — no Bronze/Silver/Gold next-badge counters (Ted v0.1.83)
    const badgeY = py + 108 + flowerBlock;
    let badgeLine = 'Keep picking flowers!';
    if (results.won) badgeLine = 'Full basket — great run!';
    if ((results.chicksRescued | 0) > 0) {
      badgeLine = 'Chick home! Nice work!';
    }
    cx.fillStyle = '#2a6a38';
    cx.font = '700 13px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText(badgeLine, W0 / 2, badgeY + 22);

    // Big square Greenhouse button (+ try again on game over)
    if (gameOver) {
      const btnY = py + panelH - 124;
      const bw = panelW - 48;
      const bx = px + 24;
      cx.fillStyle = '#ffe08a';
      cx.fillRect(bx, btnY, bw, 48);
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 2.5;
      cx.strokeRect(bx + 1, btnY + 1, bw - 2, 46);
      cx.fillStyle = '#1e1814';
      cx.font = '800 20px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Try again', W0 / 2, btnY + 32);
      tryAgainHit = { x: bx, y: btnY, w: bw, h: 48 };

      const nY = btnY + 58;
      const nh = 56;
      cx.fillStyle = '#5ecf7a';
      cx.fillRect(bx, nY, bw, nh);
      cx.strokeStyle = '#2a6a38';
      cx.lineWidth = 2.5;
      cx.strokeRect(bx + 1, nY + 1, bw - 2, nh - 2);
      cx.fillStyle = '#1e1814';
      cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.fillText('Take flowers to Greenhouse', W0 / 2, nY + 34);
      goNurseryHit = { x: bx, y: nY, w: bw, h: nh };
      continueHit = goNurseryHit;
    } else {
      const btnY = py + panelH - 72;
      const bw = panelW - 40;
      const bh = 56;
      const bx = px + 20;
      cx.fillStyle = '#5ecf7a';
      cx.fillRect(bx, btnY, bw, bh);
      cx.strokeStyle = '#2a6a38';
      cx.lineWidth = 2.8;
      cx.strokeRect(bx + 1, btnY + 1, bw - 2, bh - 2);
      cx.fillStyle = '#1e1814';
      cx.font = '800 ' + (wide ? 18 : 16) + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.fillText('Take flowers to Greenhouse', W0 / 2, btnY + 36);
      continueHit = { x: bx, y: btnY, w: bw, h: bh };
      goNurseryHit = continueHit;
    }
    return continueHit;
  }

  function getState() {
    return {
      active: active,
      ended: ended,
      lane: lane,
      dusk: duskFactor(),
      duskT: duskT,
      runSec: RUN_SEC,
      total: totalPicked,
      collected: Object.assign({}, collected),
      stumbles: stumbles,
      lives: lives,
      maxLives: MAX_LIVES,
      scrapeKneeT: scrapeKneeT,
      invulnT: invulnT,
      results: results,
      jumpT: jumpT,
      duckT: duckT,
      stumbleT: stumbleT,
      runPhase: runPhase,
      entityCount: entities.length,
      flowerCount: entities.filter((e) => e.kind === 'flower' && !e.taken).length,
      totalPicked: totalPicked,
      entities: entities.map((e) => Object.assign({}, e)),
      continueHit: continueHit,
      tryAgainHit: tryAgainHit,
      goNurseryHit: goNurseryHit,
      havenHRatio: HAVEN_H_RATIO,
      usingProjectedWorld: true,
      phonePlateForbidden: true,
      continuousHedges: true,
      hideTapZones: true,
      sunTimerHud: false,
      fenceOverlapCount: countFenceOverlaps(),
      fencePropGap: FENCE_PROP_GAP,
      sunflowerLives: true,
      winFlowers: WIN_FLOWERS,
      pickFlash: pickFlash,
      combo: combo,
      bestCombo: runBestCombo,
      scroll0: SCROLL0,
      scrollMax: SCROLL_MAX,
      spawnEvery: SPAWN_EVERY,
      bumpDrop: BUMP_DROP,
      obPickupZSep: OB_PICKUP_Z_SEP,
      minObPickupZGap: minObPickupZGap(),
      goalReached: goalReached,
      goalCelebrateT: goalCelebrateT,
      barnCount: countBarns(),
      cottageCount: countSceneryKind('cottage'),
      logCount: entities.filter((e) => e.kind === 'ob' && e.type === 'log' && !e.hit).length,
      lastHitType: lastHitType,
      clumpMax: CLUMP_MAX,
      sideZSep: SIDE_Z_SEP,
      sceneryCount: scenery.length,
      sceneryFences: 1, // continuous rail fence always drawn
      sceneryKinds: scenery.map((s) => s.kind),
      softFail: true,
      toddler: true,
      worldId: worldId,
      worldName: theme().name,
      magnetT: magnetT,
      flightT: flightT,
      powersGrabbed: powersGrabbed,
      logsCleared: logsCleared,
      chicksCarried: chicksCarried,
      chicksRescuedRun: chicksRescuedRun,
      mommyHen: mommyHen ? Object.assign({}, mommyHen) : null,
      mommyHenMinGap: mommyHenMinGap(),
      chickCount: entities.filter((e) => e.kind === 'chick' && !e.taken).length
    };
  }

  /**
   * Screen-space AABB for each visible sideline prop (overlap tests).
   * Uses the same fence-gap layout as drawing — never the old inward clamp.
   */
  function sceneryScreenBoxes() {
    if (!active) return [];
    const out = [];
    scenery.forEach((s) => {
      const lay = sidePropLayout(s, null);
      if (!lay) return;
      out.push({
        kind: s.kind,
        side: s.side,
        z: s.z,
        x: lay.left,
        y: lay.y - lay.h,
        w: lay.w,
        h: lay.h,
        fenceX: lay.fenceX,
        right: lay.right,
        left: lay.left
      });
    });
    return out;
  }

  /** Count AABB overlaps among sideline props (0 = Ted's ZERO-overlap rule). */
  function countSceneryOverlaps() {
    const boxes = sceneryScreenBoxes();
    let n = 0;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        // Same-side overlaps are the real clutter problem; cross-side can share Y
        if (a.side !== b.side) continue;
        if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) n++;
      }
    }
    return n;
  }

  /** Min |Δz| among same-side pairs — should be ≥ SIDE_Z_SEP. */
  function minSideZGap() {
    let min = Infinity;
    for (let i = 0; i < scenery.length; i++) {
      for (let j = i + 1; j < scenery.length; j++) {
        if (scenery[i].side !== scenery[j].side) continue;
        const d = Math.abs(scenery[i].z - scenery[j].z);
        if (d < min) min = d;
      }
    }
    return min === Infinity ? SIDE_Z_SEP : min;
  }

  /** Min |Δz| between Mommy Hen nest and same-side scenery (≥ SIDE_Z_SEP). */
  function mommyHenMinGap() {
    if (!mommyHen || mommyHen.reunited) return SIDE_Z_SEP;
    let min = Infinity;
    for (let i = 0; i < scenery.length; i++) {
      if (scenery[i].side !== mommyHen.side) continue;
      const d = Math.abs(scenery[i].z - mommyHen.z);
      if (d < min) min = d;
    }
    return min === Infinity ? SIDE_Z_SEP : min;
  }

  function getContinueHit() { return continueHit; }

  /** Test helper — force an obstacle hit / scrape without waiting for collision. */
  function debugForceHit() {
    // Clear i-frames so the hit always lands in tests
    invulnT = 0;
    scrapeKneeT = 0;
    stumbleT = 0;
    stumble('debug');
  }
  function debugSetLives(n) {
    lives = Math.max(0, Math.min(MAX_LIVES, n | 0));
  }
  /** Advance scrape/invuln timers without scrolling (for tests).
   *  Clears i-frames so a follow-up forced collision can land immediately. */
  function debugClearScrape() {
    scrapeKneeT = 0;
    stumbleT = 0;
    invulnT = 0;
  }
  /** Hold the scrape beat at a fixed remaining time (evidence / tests). */
  function debugHoldScrape(sec) {
    jumpT = 0;
    duckT = 0;
    scrapeKneeT = sec != null ? Math.max(0.2, sec) : SCRAPE_DUR;
    stumbleT = scrapeKneeT;
    invulnT = INVULN_DUR;
  }
  function setOnHit(fn) { onHitCb = fn; }
  function setOnPick(fn) { onPickCb = fn; }

  /**
   * Test helper — place one obstacle of `type` in Haven's lane and step until
   * collision registers (life −1 + scrape). Clears i-frames first.
   */
  function debugCollideObstacle(type) {
    type = type || 'hay';
    debugClearScrape();
    invulnT = 0;
    jumpT = 0;
    duckT = 0;
    let mode = 'block';
    if (type === 'fence' || type === 'log') mode = 'jump';
    else if (type === 'puddle' || type === 'sprinkler') mode = 'duck';
    entities = [{ kind: 'ob', type: type, mode: mode, lane: lane, z: 0.18, hit: 0 }];
    const before = lives;
    // One collision step (scroll frozen after hit)
    update(1 / 60);
    return {
      type: type,
      hit: !!(entities[0] && entities[0].hit),
      livesBefore: before,
      livesAfter: lives,
      scrape: scrapeKneeT,
      lastHitType: lastHitType
    };
  }

  /** Test helpers — force dusk phase / pose without waiting full run.
   *  Pass 0–1 for a fraction of RUN_SEC, or >1 for absolute seconds. */
  function debugSetDusk(u) {
    const sec = (u >= 0 && u <= 1) ? u * RUN_SEC : u;
    duskT = Math.max(0, Math.min(RUN_SEC, sec));
  }
  function debugForceJump() {
    jumpT = JUMP_DUR;
    duckT = 0;
    stumbleT = 0;
    laneX = laneXs()[lane];
  }
  function debugForceDuck() {
    duckT = DUCK_DUR;
    jumpT = 0;
    stumbleT = 0;
    laneX = laneXs()[lane];
  }
  /** Test helper — lane change ignores stumble lock; snaps X to lane center. */
  function debugForceLane(dir) {
    lane = Math.max(0, Math.min(LANES - 1, lane + dir));
    laneAnim = dir < 0 ? -1 : 1;
    laneX = laneXs()[lane];
  }
  /** Test helper — replace near-field entities for screenshot evidence. */
  function debugSetEntities(list) {
    entities = (list || []).map((e) => Object.assign({}, e));
    // Keep sparse side decor for evidence (track stays clear)
    if (!scenery.length) seedScenery();
  }
  /** Advance runner sim by dt seconds (multi-frame overlap tests). */
  function debugAdvance(dt) {
    if (!active) return;
    update(Math.max(0.016, dt || 0.2));
  }
  /** Clear magnet/flight/invuln so evidence shots aren't faded by power-up or hit-blink. */
  function debugClearPowers() {
    magnetT = 0;
    flightT = 0;
    invulnT = 0;
  }
  function debugSetCollected(byColor) {
    collected = Object.assign({ daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 }, byColor || {});
    totalPicked = SPECIES.reduce((n, id) => n + (collected[id] | 0), 0);
    if (results) {
      results.byColor = Object.assign({}, collected);
      results.total = totalPicked;
    }
  }
  function debugSpawnChick(laneIdx, z) {
    entities.push({
      kind: 'chick', type: 'lost',
      lane: laneIdx != null ? (laneIdx | 0) : lane,
      z: z != null ? z : 0.55,
      high: 0, taken: 0
    });
  }
  function debugSetCarriedChicks(n) {
    chicksCarried = Math.max(0, Math.min(CHICK_CARRY_MAX, n | 0));
    chickFollowers = [];
    for (let i = 0; i < chicksCarried; i++) chickFollowers.push({ phase: i * 1.7 });
    if (chicksCarried > 0 && !mommyHen) spawnMommyHen();
  }
  /**
   * Place Mommy Hen for tests/shots. Always enforces SIDE_Z_SEP by clearing
   * same-side scenery near the nest. When `z` is provided, prefer that slot
   * (so reunion windows / proof framing stay predictable).
   */
  function debugSpawnMommyHen(side, z) {
    const prefer = side != null ? (side < 0 ? -1 : 1) : 1;
    if (z != null) {
      mommyHen = { side: prefer, z: z, reunited: 0 };
      clearSceneryNearMommy();
      return mommyHen;
    }
    const order = [prefer, -prefer];
    for (let i = 0; i < order.length; i++) {
      const s = order[i];
      const zz = findClearSideZ(s, 1.6);
      if (zz == null) continue;
      mommyHen = { side: s, z: zz, reunited: 0 };
      clearSceneryNearMommy();
      return mommyHen;
    }
    mommyHen = { side: prefer, z: 1.6, reunited: 0 };
    clearSceneryNearMommy();
    return mommyHen;
  }
  function debugForceChickHome() {
    if (chicksCarried < 1) debugSetCarriedChicks(1);
    // Nest in reunion window on clean grass (neighbors cleared)
    debugSpawnMommyHen(1, 0.4);
    update(1 / 60);
  }

  return {
    reset, setViewport, update, draw, drawResults, finish, getState, getContinueHit,
    onPointerDown, onPointerMove, onPointerUp,
    changeLane, tryJump, tryDuck,
    debugSetDusk, debugForceJump, debugForceDuck, debugForceLane, debugSetEntities, debugSetCollected,
    debugAdvance, debugClearPowers, debugForceHit, debugSetLives, debugClearScrape, debugHoldScrape,
    debugCollideObstacle, setOnHit, setOnPick,
    debugSpawnChick, debugSetCarriedChicks, debugSpawnMommyHen, debugForceChickHome, spawnMommyHen,
    sceneryScreenBoxes, countSceneryOverlaps, countFenceOverlaps,
    fenceOuterLeftX, fenceOuterRightX, fenceOuterXAtY, sidePropLayout,
    minSideZGap, mommyHenMinGap, clearSceneryNearMommy, seedScenery,
    debugSetScenery: function (list) {
      scenery = (list || []).map((s) => Object.assign({}, s));
    },
    debugPushScenery: function (item) {
      if (!item) return;
      scenery.push(Object.assign({}, item));
    },
    minObPickupZGap, pickupBlockedByObstacle, obstacleBlockedByPickup,
    measurePoseDrawnHeight, measurePropDrawnHeight, propHeight, zScale, drawHavenFrame, havenContentBounds, havenWorldScale,
    debugForcePick: function () { pickFlash = 0.6; jumpT = 0; duckT = 0; scrapeKneeT = 0; },
    SPECIES, OB_KINDS, RUN_SEC, ART, FLOWER_CHANCE, SPAWN_EVERY, HAVEN_H_RATIO, RUN_FRAME_DT,
    MAX_LIVES, WIN_FLOWERS, SCROLL0, SCROLL_MAX, SCROLL_RAMP, SCRAPE_DUR, INVULN_DUR, CLUMP_MAX, SIDE_Z_SEP,
    OB_PICKUP_Z_SEP, FLOWER_AFTER_OB, FLOWER_LINE_GAP, COTTAGE_Z_SEP, SIDE_EDGE_MARGIN, FENCE_PROP_GAP, GOAL_CELEBRATE_SEC,
    BUMP_DROP, JUMP_COYOTE, COMBO_WINDOW, WORLD_THEMES, CHICK_CARRY_MAX,
    triggerGoalCelebrate, maybeSpawnCottage, countBarns
  };
})();

window.HGRunner = HGRunner;
