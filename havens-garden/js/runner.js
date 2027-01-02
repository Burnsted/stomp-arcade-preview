'use strict';
/* Haven's Garden — original 3-lane flower-field run.
   Subway Surfers FEEL only (lanes / hop / duck / collect). No copied IP.
   Franz HAVENS-GARDEN-RUNNER-V1 art: projected flat textures, independent
   obstacles/flowers, 6-frame rear gait. Phone reference plate is LOOK ONLY —
   never scrolled or drawn as the world. */

const HGRunner = (() => {
  const LANES = 3;
  /** ~60–90s toddler run — dusk ends the outing; flower win gated until mid-run. */
  const RUN_SEC = 100;
  /** Scraped-knee cry hold — short so toddlers keep moving. */
  const SCRAPE_DUR = 0.4;
  /** Short blink after a bump: long enough to recover, not long enough to coast. */
  const INVULN_DUR = 1.6;
  const STUMBLE_LOCK = SCRAPE_DUR;
  /** Vine Gloves (Shop): bump recovery is half as long. */
  const bumpScale = () => (typeof window.tedBumpShort === 'function' ? Math.max(0.35, Math.min(1, window.tedBumpShort() || 1)) : 1);
  /** Ted U: 5 skinned knees — each spider tickle / obstacle hit costs one. */
  const KNEES_MAX = 5;
  const OH_NO_SEC = 0.55;
  /** Lost-knee pop (scale + spark) so the row change is obvious. */
  const KNEE_POP_SEC = 0.55;
  /** Bandage icon size — Ted: ≥28px, clear under the goal bar. */
  const KNEE_ICON = 30;
  /**
   * Jump arc tied to world scroll (Ted 7:58 PM / 191).
   * A jump started at JUMP_REACT_Z clears the obstacle and lands just past it
   * at base SCROLL0 — rocks/fences must not crawl under a finished float.
   */
  const JUMP_REACT_Z = 0.95;
  const JUMP_LAND_PAST = 0.08;
  // SCROLL0 is 125 — keep JUMP_DUR numeric here so pace dials stay readable.
  const JUMP_DUR = (JUMP_REACT_Z + JUMP_LAND_PAST) / (125 * 0.01); // ≈ 0.824s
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
  /**
   * Things to jump or dodge come in rows. ROW_Z is the closest two rows get.
   * EASE tables (Ted Dec 30: Flower Run a bit busier; Firefly Night keeps the gentler table).
   * Running speed (SCROLL0/SCROLL_MAX) is NOT changed here — only obstacle density/ramp.
   *   rowSec: seconds between rows        gate: chance of a fence right across the path
   *   busy: chance a side lane is filled  restEvery: every so many rows is just flowers
   *   creep: chaser's gain per second     bump: chaser's gain for each bump
   */
  /** Closest two rows get — slightly tighter so late levels can still densify (Ted 191). */
  const ROW_Z = 1.0;
  /** Firefly Night — prior shared gentle table (unchanged). */
  const EASE_NIGHT = [
    { rowSec: 2.8, gate: 0, busy: 0.12, restEvery: 3, creep: 0.02, bump: 0.1 },
    { rowSec: 2.4, gate: 0.04, busy: 0.24, restEvery: 4, creep: 0.03, bump: 0.125 },
    { rowSec: 2.1, gate: 0.07, busy: 0.34, restEvery: 5, creep: 0.036, bump: 0.145 },
    { rowSec: 1.85, gate: 0.1, busy: 0.42, restEvery: 5, creep: 0.041, bump: 0.16 },
    { rowSec: 1.6, gate: 0.13, busy: 0.5, restEvery: 6, creep: 0.045, bump: 0.17 },
    { rowSec: 1.4, gate: 0.15, busy: 0.57, restEvery: 7, creep: 0.047, bump: 0.18 }
  ];
  /**
   * Flower Run only — Ted 7:58 PM denser path (~30–40% more rows) while keeping
   * restEvery fair so 20/30/40 goals stay reachable. Creep/bump (spider) unchanged.
   */
  const EASE_FLOWER = [
    { rowSec: 1.7, gate: 0.05, busy: 0.34, restEvery: 3, creep: 0.028, bump: 0.12 },
    { rowSec: 1.45, gate: 0.10, busy: 0.44, restEvery: 3, creep: 0.03, bump: 0.125 },
    { rowSec: 1.2, gate: 0.14, busy: 0.56, restEvery: 4, creep: 0.036, bump: 0.145 },
    { rowSec: 1.05, gate: 0.18, busy: 0.64, restEvery: 4, creep: 0.041, bump: 0.16 },
    { rowSec: 0.9, gate: 0.22, busy: 0.72, restEvery: 5, creep: 0.045, bump: 0.17 },
    { rowSec: 0.8, gate: 0.26, busy: 0.78, restEvery: 5, creep: 0.047, bump: 0.18 }
  ];
  /** Legacy export alias — Flower Run table (tests / debug). */
  const EASE = EASE_FLOWER;
  const ROW_SEC = EASE_FLOWER[EASE_FLOWER.length - 1].rowSec;
  function ease() {
    const table = isNight() ? EASE_NIGHT : EASE_FLOWER;
    return table[Math.min(table.length, level) - 1];
  }
  /** Chance a pickup is a ladybug, bee or butterfly instead of a flower. */
  const BUG_CHANCE = 0.1;
  let sinceBug = 0;
  let bugsNeeded = null;            // () => the bug kinds not in her Bug Book yet
  /**
   * Run pace. Starts lively, holds for a short warm-up, then builds to full speed.
   * These four numbers are the easy dials if the run should be quicker or calmer.
   */
  const SCROLL0 = 125;
  const SCROLL_MAX = 185;
  const WARMUP_SEC = 4;
  const RAMP_SEC = 22;
  /** Average speed gain per second across the ramp (kept for debug/tests). */
  const SCROLL_RAMP = (SCROLL_MAX - SCROLL0) / RAMP_SEC;
  /** After a bump she builds back up to speed instead of snapping to it. */
  const BUMP_EASE_SEC = 1.8;
  /** Dress-up flight: how long one costume lasts, and how much faster she goes. */
  const COSTUME_SEC = 9;
  const FLIGHT_BOOST = 1.3;
  /** Each full basket makes that world a touch quicker, up to TOP_LEVEL. */
  const TOP_LEVEL = 6;
  const LEVEL_SPEED = 6;
  /**
   * Perspective strength: 0 = everything slides down at one flat rate,
   * higher = things far away drift and things close by rush past.
   */
  const PERSP = 0.7;
  /** Depth at the bottom edge of the screen, and depth range up to the horizon. */
  const NEAR_Z = -0.4;
  const DEPTH_Z = 4.2;
  /** A bump drops this many flowers and lets the chaser gain. */
  const BUMP_DROP = 2;
  /** Per-run flower goal — clear, achievable target for a 5yo outing. */
  // Ted 3:01: level goals are 20/30/40 from levels-run-fireflies-f.js; these are open-run fallbacks
  const GOAL_STEPS = [20, 30, 40, 50, 70, 90];
  /** Every so many flowers she wins coins and a burst of speed; a full basket wins more. */
  const BOOST_EVERY = 10;
  const BOOST_SEC = 2.4;
  const BOOST_SPEED = 1.2;
  const BOOST_COINS = 3;
  const WIN_COINS = 10;
  let winFlowers = GOAL_STEPS[0];
  /** When set (daisy/tulip/sunflower), only that kind counts toward the level goal. */
  let targetFlower = null;
  /** Combo window (seconds) between picks. */
  const COMBO_WINDOW = 1.6;
  /** Goal-complete celebration hold (butterflies, not confetti). */
  const GOAL_CELEBRATE_SEC = 1.8;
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

  /**
   * Ted 194: ~15% smaller than the 177/186 0.32 ratio (feet stay on the path).
   * Wings / boost art scale with havenH — path, fences, lanes unchanged.
   */
  const HAVEN_H_RATIO = 0.272;
  /** Shared Franz frame 256×320; draw by content body height, keep aspect. */
  const FRAME_W = 256;
  const FRAME_H = 320;
  const BODY_IN_FRAME = 230 / 320; // content fills most of the frame height

  /** Run cadence — match calmer scroll (~18% slower stride, smoother bob). */
  const RUN_FRAME_DT = 0.095; // ~10.5 fps across 6 frames ≈ 1.75 strides/sec
  const RUN_BOB_PX = 4.5;

  const SPECIES = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const BUG_KINDS = ['ladybug', 'bee', 'butterfly', 'grasshopper'];
  /** Low things she hops, tall things she steps around, and the branch she ducks under. */
  const HOPS = ['log', 'fence', 'puddle', 'log', 'puddle'];
  const TALLS = ['hay', 'rock', 'wheelbarrow'];
  const OB_KINDS = ['hay', 'puddle', 'fence', 'rock', 'wheelbarrow', 'branch', 'log'];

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
    bug: (k) => 'bug' + (k === 'ladybug' ? 'Ladybug' : (k === 'bee' ? 'Bee' : (k === 'grasshopper' ? 'Grasshopper' : 'Butterfly'))),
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
  let kneesLeft = KNEES_MAX;
  let ohNoT = 0;
  let kneePopT = 0;
  let kneePopSlot = -1;
  let goalHudBottom = 0;
  /** Bottom of the "Butterfly Meadow · Level N" chip — Oh no! draws below this. */
  let worldLabelBottom = 0;
  let pickFlash = 0;
  let runPhase = 0;
  let seed = 1;
  let entities = [];
  let collected = {};
  let totalPicked = 0;
  let stumbles = 0;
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
  /** Haven's own depth on the path: logs nearer than this draw in front of her. */
  const FEET_Z = 0.12;
  const FADE_IN_Z = NEAR_Z + DEPTH_Z;
  /** Pickups are gathered as they reach her hands, not while still up the path. */
  const PICK_FAR_Z = 0.46;
  /**
   * Min |Δz| between an obstacle and a ground flower, so they never overlap.
   * (A flower floating high over a log is a prize for jumping it.)
   */
  const OB_PICKUP_Z_SEP = 0.4;
  /** Collectible / obstacle height scale vs prior tiny props (~2× reads as ~1.5× vs Haven). */
  const PROP_SCALE = 2.0;

  /** Active runner world theme id. */
  let worldId = 'market';
  let magnetT = 0;
  let flightT = 0;
  /** Garden dress-up: every world has its own wings. They fly her over the path. */
  const COSTUMES = {
    market: { kit: 'Orange', say: 'Monarch wings!', dot: '#ff9a3a' },
    meadow: { kit: 'Blue', say: 'Sky wings!', dot: '#4db7ff' },
    bee: { kit: 'Yellow', say: 'Sunny wings!', dot: '#ffd24a' },
    greenhouse: { kit: 'Blue', say: 'Sky fairy wings!', dot: '#4db7ff' },
    night: { kit: 'Yellow', say: 'Glow wings!', dot: '#ffe66a' }
  };
  let costumesWorn = 0;
  let costumeNextBeat = 0;
  let level = 1;
  const DAY_SPEED = 12;   // Firefly Night runs at 22, one step faster
  function levelSpeed() { return (Math.min(TOP_LEVEL, level) - 1) * LEVEL_SPEED + (theme().speed || DAY_SPEED); }
  function isNight() { return worldId === 'night'; }
  let powersGrabbed = 0;
  let boostT = 0;
  let boostsWon = 0;
  let jumpCount = 0;
  let coinsWon = 0;
  let landSafeT = 0;
  /** The goal card before a run: { prize } while it is showing, else null. */
  let goalCard = null;
  let goalCardT = 0;
  let logsCleared = 0;
  let celeButterflies = [];
  /** Lost-chick rescue — scoop 5, then Back to Mama (Ted 237). */
  const CHICK_CARRY_MAX = 5;
  const CHICK_H_RATIO = 0.45; // path chick ≤ 45% of Haven height
  let chicksCarried = 0;
  let chickFollowers = [];
  let mommyHen = null; // { side, z, reunited }
  let chicksRescuedRun = 0;
  /** Ted 237: "Back to Mama!" / bonus-coins pop under the HUD (~1.5s). */
  let mamaPopT = 0;
  let mamaPopKind = ''; // 'heal' | 'coins'
  let mamaPopCoins = 0;
  /** Slots that healed into hearts (index into the 5 knee icons). */
  let kneeHearts = [0, 0, 0, 0, 0];
  let goalCelebrateT = 0;
  let goalReached = false;
  let goalPromptT = 3.2;
  /** Ted 194: small painted L/R arrows beside Haven — Level 1 only, first ~3s. */
  let swipeArrowT = 0;
  const SWIPE_ARROW_SEC = 3;
  let cottageCooldownZ = 0;
  /** Flowers flying into the basket (picked) or tumbling away (bumped). */
  let flyPicks = [];
  /** Flower peeking from the basket — level target so kids see what counts. */
  let handFlower = null;
  let shakeT = 0;
  let bumpEaseT = 0;
  let jumpHintT = 0;
  let calloutT = 0;
  let calloutText = '';
  let speedStage = 0;

  /**
   * The friendly chasers. They want to tickle Haven, never to hurt her.
   * gap: 1 = far behind, 0 = right at Haven's heels. Flowers and jumps push the
   * chaser back; standing still, missing flowers and bumps let the chaser gain.
   * At 0 Haven is caught, giggling, and the run is over.
   */
  const CHASERS = {
    spider: {
      id: 'tickle-spider', draw: drawTickleSpider, air: 0,
      lines: { start: 'Eek the Spider! Run!', close: 'Get flowers! Go!', caught: 'Tickle tickle!' }
    },
    mosquito: {
      id: 'tickle-mosquito', draw: drawTickleMosquito, air: 0.42,
      lines: { start: 'Buzzy is coming! Run!', close: 'Get fireflies! Go!', caught: 'Bzz! Tickle!' }
    }
  };
  function chaser() { return CHASERS[theme().chaser || 'spider']; }
  const CHASE_START_SEC = 3;
  const CHASE_GAP0 = 0.62;
  /** However well she runs, the chaser's face stays in view. */
  const CHASE_GAP_MAX = 0.78;
  /** Every flower, and everything she jumps or ducks, pushes the chaser back. Gains are in EASE. */
  const CHASE_PICK = 0.05;
  const CHASE_JUMP = 0.08;
  const TICKLE_SEC = 1.25;
  let chase = newChase();
  function newChase() {
    return { on: 0, gap: CHASE_GAP0, show: 1.7, x: 0, phase: 0, hopT: 0, tickleT: 0, caught: 0, warned: 0 };
  }

  const WORLD_THEMES = {
    market: {
      name: 'Flower Market',
      accent: 'classic',
      light: ['#fff0cf', '#f9d2b8', '#ffe6a8'],   // sun pool, edge of the light, drifting motes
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
      // Ted: Haven's look is short pigtails + red ties only — no butterfly hair clip
      accent: 'none',
      light: ['#fff6d8', '#9fbfe6', '#ffffff'],   // sun pool, edge of the light, drifting motes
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
      accent: 'none',
      light: ['#fff3c8', '#eebf80', '#ffd75e'],   // sun pool, edge of the light, drifting motes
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
      accent: 'none',
      light: ['#fffbe6', '#93c4b4', '#ffffff'],   // sun pool, edge of the light, drifting motes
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
    },
    /** Night: fireflies to catch, a mosquito behind her, and everything a step faster. */
    night: {
      name: 'Firefly Night',
      accent: 'none',
      banner: 'lanterns',
      chaser: 'mosquito',
      speed: 22,
      winCoins: 25,
      farm: [
        { kind: 'barn', side: -1 }, { kind: 'bunny', side: -1 }, { kind: 'sheep', side: -1 },
        { kind: 'bunny', side: 1 }, { kind: 'cottage', side: 1 }, { kind: 'sheep', side: 1 }
      ],
      cottageSide: 1,
      skyTop: '#1b2358',
      skyBot: '#5a5fa8',
      grass: '#6ED05A',
      grassDark: '#48B040',
      hill: '#4d7f8c',
      hillDark: '#2f5c70',
      dirt: '#C8B080',
      horizon: 'meadow'
    }
  };

  function theme() {
    return WORLD_THEMES[worldId] || WORLD_THEMES.market;
  }

  function rng() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed & 0xffff) / 0x10000; // never exactly 1, or a list lookup finds nothing and the run freezes
  }

  /** Sideline-only RNG — never steals rolls from flower/obstacle spawn (bot-play seed stability). */
  let scenerySeed = 1;
  function sceneryRng() {
    scenerySeed = (scenerySeed * 1664525 + 1013904223) >>> 0;
    return (scenerySeed & 0xffff) / 0x10000;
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
    return Math.max(havenFootY() + 36, H);
  }

  function reset(opts) {
    opts = opts || {};
    active = true;
    ended = false;
    worldId = (opts.worldId && WORLD_THEMES[opts.worldId]) ? opts.worldId : 'market';
    results = null;
    continueHit = null;
    tryAgainHit = null;
    goNurseryHit = null;
    t = 0;
    duskT = 0;
    const wins = Math.max(0, opts.wins | 0);
    level = Math.min(TOP_LEVEL, wins + 1);
    scroll = SCROLL0 + levelSpeed();
    winFlowers = opts.goal ? Math.max(1, opts.goal | 0) : GOAL_STEPS[Math.min(GOAL_STEPS.length - 1, wins)];
    // Ted 195 / 186: day runs always name a target flower (Daisies / Tulips / Sunflowers)
    if (opts.targetFlower && SPECIES.indexOf(opts.targetFlower) >= 0) targetFlower = opts.targetFlower;
    else if ((opts.worldId || 'meadow') === 'night') targetFlower = null;
    else targetFlower = SPECIES[Math.min(2, wins)] || 'daisy';
    flyPicks = [];
    handFlower = null;
    shakeT = 0;
    bumpEaseT = 0;
    jumpHintT = 0;
    calloutT = 0;
    calloutText = '';
    speedStage = 0;
    chase = newChase();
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
    kneesLeft = KNEES_MAX;
    kneePopT = 0;
    kneePopSlot = -1;
    goalHudBottom = 0;
    worldLabelBottom = 0;
    ohNoT = 0;
    pickFlash = 0;
    runPhase = 0;
    seed = (opts.seed != null ? opts.seed : ((Date.now() & 0xffff) ^ 0x9e37)) >>> 0;
    // Sideline decor RNG is independent so farm props never skew flower/obstacle rolls
    scenerySeed = (seed ^ 0xa5a5a5a5) >>> 0;
    entities = [];
    scenery = [];
    collected = freshBasket();
    totalPicked = 0;
    stumbles = 0;
    combo = 0;
    comboT = 0;
    comboFlash = 0;
    sparks = [];
    runBestCombo = 0;
    magnetT = 0;
    flightT = 0;
    costumesWorn = 0;
    costumeNextBeat = 0;
    powersGrabbed = 0;
    boostT = 0;
    boostsWon = 0;
    jumpCount = 0;
    coinsWon = 0;
    landSafeT = 0;
    goalCard = opts.card || null;
    sinceBug = 0;
    bugsNeeded = typeof opts.bugsNeeded === 'function' ? opts.bugsNeeded : null;
    goalCardT = 0;
    logsCleared = 0;
    celeButterflies = [];
    // Batch U2: the chicks still with her come along into the next run, so 5 always arrives
    chicksCarried = Math.max(0, Math.min(CHICK_CARRY_MAX - 1, opts.chicks | 0));
    chickFollowers = [];
    while (chickFollowers.length < chicksCarried) chickFollowers.push({ phase: chickFollowers.length * 1.3 });
    mommyHen = null;
    chicksRescuedRun = 0;
    mamaPopT = 0;
    mamaPopKind = '';
    mamaPopCoins = 0;
    kneeHearts = [0, 0, 0, 0, 0];
    goalCelebrateT = 0;
    goalReached = false;
    goalPromptT = 3.2;
    // Fresh Level 1 day run: brief side arrows (never a text card over Goal)
    swipeArrowT = (level === 1 && worldId !== 'night' && !opts.card) ? SWIPE_ARROW_SEC : 0;
    cottageCooldownZ = 0;
    ptr = null;
    laneDebounceUntil = 0;
    const xs = laneXs();
    laneX = xs[1];
    chase.x = laneX;
    patternStep = 0;
    pathLane = 1;
    nextRowZ = 1.9;
    stockPath();
    seedScenery();
    // Preload every wing kit color so Orange/Blue/Yellow/Pink flight all work
    try {
      if (Assets && Assets.ensureScene) Assets.ensureScene('runner');
      if (Assets && Assets.loadKeys) {
        const keys = [];
        ['Orange', 'Blue', 'Yellow', 'Pink'].forEach((c) => {
          keys.push('kitBfly' + c + 'Left', 'kitBfly' + c + 'Right', 'kitBfly' + c + 'Composite');
        });
        Assets.loadKeys(keys);
      }
    } catch (e) {}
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

  /** Bumped flowers visibly tumble out behind her. */
  function tumbleFlowers(n) {
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1;
      flyPicks.push({
        type: pickType(i + stumbles),
        x: laneX, y: havenFootY() - H * 0.07, t: 0, life: 0.75,
        vx: dir * (70 + i * 25), vy: -230
      });
    }
  }

  function tickledNow() { return chase.tickleT > 0 || goalCelebrateT > 0; }

  function callout(text) {
    // Ted 242: never stack chase words over Mama pop (or the other way round)
    if (mamaPopT > 0) return;
    calloutText = text;
    calloutT = 1.5;
  }

  /* ---------- The friendly chaser ---------- */
  /** Good running pushes her back. */
  function chaseBack(by) { chase.gap = Math.min(CHASE_GAP_MAX, chase.gap + by); }

  /** Where she is on screen; also runs during a bump, so she visibly gains. */
  function moveChaser(dt) {
    if (!chase.on) return;
    chase.phase += dt * (7 + scroll / 16);
    const want = chase.tickleT > 0 ? 0 : chase.gap;
    // Lunges forward fast, drops back gently
    chase.show += (want - chase.show) * Math.min(1, dt * (want < chase.show ? 5 : 1.8));
    chase.x += (laneX - chase.x) * Math.min(1, dt * 4.5);
    if (chase.hopT > 0) chase.hopT = Math.max(0, chase.hopT - dt);
  }

  function updateChase(dt) {
    if (chase.off) return;
    if (!chase.on) {
      if (duskT < CHASE_START_SEC) return;
      chase.on = 1;
      chase.x = laneX;
      callout(chaser().lines.start);
      chaseEvent('chaseStart');
    }
    moveChaser(dt);
    if (chase.tickleT > 0) { chase.tickleT = Math.max(0, chase.tickleT - dt); return; }
    if (flightT > 0 || boostT > 0) chaseBack(0.2 * dt);
    else chase.gap -= ease().creep * dt;
    if (chase.gap <= 0) { startTickle(); return; }
    if (chase.gap <= 0.32 && !chase.warned) {
      chase.warned = 1;
      callout(chaser().lines.close);
      chaseEvent('chaseClose');
    } else if (chase.gap > 0.55) chase.warned = 0;
    // She hops the logs too
    if (chase.hopT <= 0 && !chaser().air && entities.some((e) => e.kind === 'ob' && e.z < 0.02 && e.z > -0.2
      && Math.abs(laneXs()[e.lane] - chase.x) < W * 0.12)) chase.hopT = 0.42;
  }

  /**
   * Ted U: spider/mosquito catch costs one skinned knee + short "Oh no!" bounce.
   * At 0 knees she gets a gentle Try again card (keeps flowers she picked).
   */
  function loseKnee(reason) {
    if (ended || kneesLeft <= 0) return false;
    if (invulnT > 0.35 && reason === 'ob') return false;
    kneePopSlot = Math.max(0, kneesLeft - 1); // the bandage that just went empty
    kneesLeft = Math.max(0, kneesLeft - 1);
    kneePopT = KNEE_POP_SEC;
    ohNoT = OH_NO_SEC;
    const bs = bumpScale();
    scrapeKneeT = Math.max(scrapeKneeT, SCRAPE_DUR * bs);
    invulnT = Math.max(invulnT, INVULN_DUR * bs);
    jumpT = 0; duckT = 0; jumpCoyoteT = 0;
    stumbleT = Math.max(stumbleT, STUMBLE_LOCK * bs);
    // Oh no! is drawn under the world-name chip in drawKneesHud (not callout — avoids overlap)
    burstSparks(laneX, havenFootY() - H * 0.15, 8, '#ffb0c0');
    chaseEvent(reason === 'tickle' ? 'tickle' : 'knee');
    if (kneesLeft <= 0) {
      chase.caught = 1;
      chase.tickleT = Math.max(chase.tickleT, 0.45);
      chase.gap = 0;
      return false;
    }
    return true;
  }

  /** Spider catch: lose a knee and bounce free — not an instant game-over. */
  function startTickle() {
    if (chase.tickleT > 0 || invulnT > 0.2) return;
    const ok = loseKnee('tickle');
    chase.tickleT = ok ? OH_NO_SEC : Math.max(0.45, chase.tickleT);
    if (ok) {
      // Give her space again after the bounce
      chase.caught = 0;
      chase.gap = Math.min(CHASE_GAP_MAX, Math.max(CHASE_GAP0 * 0.72, chase.gap + 0.28));
      chase.show = chase.gap;
      chase.warned = 0;
    }
    spawnCeleButterflies(laneX, havenFootY() - H * 0.2, 4);
  }

  function chaseEvent(type) {
    if (typeof onPickCb !== 'function') return;
    try { onPickCb({ type: type, total: totalPicked }); } catch (e) {}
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
        color: ['#FFD400', '#4DB7FF', '#FF8A3A', '#A56BFF', '#2EC4B6'][(rng() * 5) | 0]
      });
    }
  }

  function dropFlowers(n) {
    let left = Math.min(n | 0, totalPicked);
    if (left <= 0) return 0;
    const order = Object.keys(collected).sort((a, b) => (collected[b] | 0) - (collected[a] | 0));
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
    chaseBack(CHASE_PICK);
    if (totalPicked < winFlowers && totalPicked >= (boostsWon + 1) * BOOST_EVERY) startBoost();
    if (combo > runBestCombo) runBestCombo = combo;
    pickFlash = 0.32;
    burstSparks(worldX != null ? worldX : laneX, worldY != null ? worldY : havenFootY() - H * 0.2, 8 + Math.min(10, combo), '#fff3a0');
    if (typeof onPickCb === 'function') {
      try { onPickCb({ type: type, total: totalPicked, combo: combo }); } catch (e) {}
    }
  }

  /** Ten more flowers: coins, a burst of speed, and the chaser falls back. */
  function startBoost() {
    boostsWon++;
    boostT = BOOST_SEC;
    winCoins(BOOST_COINS);
    chaseBack(0.12);
    burstSparks(laneX, havenFootY() - H * 0.12, 14, '#ffd24a');
    callout('Speed boost!');
  }

  /** Fireflies cannot be sold at the Market, so a full jar pays more. */
  function winCoinsHere() { return theme().winCoins || WIN_COINS; }

  function winCoins(n) {
    coinsWon += n;
    flyPicks.push({ coin: 1, x: laneX, y: havenFootY() - H * 0.2, t: 0, life: 0.9, n: n });
    if (typeof onPickCb !== 'function') return;
    try { onPickCb({ type: 'coins', coins: n, total: totalPicked }); } catch (e) {}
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

  /** Ted 237: scooping 5 chicks → Back to Mama pop; heal a knee or bonus coins. */
  function deliverChicksToMama() {
    const n = Math.max(1, chicksCarried | 0);
    if (!mommyHen) {
      // Temporarily keep carry count so spawnMommyHen accepts the call
      const keep = chicksCarried;
      spawnMommyHen();
      chicksCarried = keep;
    }
    chicksCarried = 0;
    chickFollowers = [];
    chicksRescuedRun += n;
    if (mommyHen) mommyHen.reunited = 1;
    const hx = (typeof mommyHenScreenX === 'function' && mommyHen) ? mommyHenScreenX() : laneX;
    const hy = mommyHen ? zToY(Math.max(0.05, mommyHen.z)) : havenFootY();
    spawnCeleButterflies(hx || laneX, hy - H * 0.12, 10 + n * 2);
    burstSparks(hx || laneX, hy - 20, 14, '#FFD76A');
    mamaPopT = 1.5;
    ohNoT = 0; // from Ted: Mama pop wins — no Oh no! overlap
    calloutT = 0; // Ted 242: clear "Eek the Spider!" so it never covers Mama
    calloutText = '';
    scrapeKneeT = 0;
    stumbleT = 0; // from Ted/Woz 240: no ghosted oops arms during Mama pop
    invulnT = 0; // solid Haven during the pop — no hurt-flash fade
    if (kneesLeft < KNEES_MAX) {
      mamaPopKind = 'heal';
      mamaPopCoins = 0;
      kneePopSlot = kneesLeft; // the empty bandage that lights into a heart
      kneesLeft = Math.min(KNEES_MAX, kneesLeft + 1);
      kneeHearts[kneePopSlot] = 1;
      kneePopT = KNEE_POP_SEC;
    } else {
      mamaPopKind = 'coins';
      mamaPopCoins = 5;
      winCoins(5);
    }
    if (typeof onPickCb === 'function') {
      try {
        onPickCb({
          type: 'chickHome',
          chicks: n,
          rescued: chicksRescuedRun,
          heal: mamaPopKind === 'heal' ? 1 : 0,
          coins: mamaPopKind === 'coins' ? mamaPopCoins : 0,
          total: totalPicked,
          combo: combo
        });
      } catch (err) {}
    }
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

  function setViewport(w, h, top, bot, clearY) {
    _havenRefScale = 0; _havenRefH = 0;
    W = w; H = h;
    playTop = top; playBot = bot;
    hudClearY = (clearY != null && clearY > 0) ? clearY : 0;
    if (!laneX) laneX = laneXs()[lane];
  }

  function isPickupKind(kind) {
    return kind === 'flower' || kind === 'bug' || kind === 'seed' || kind === 'power' || kind === 'chick';
  }

  /** Min |Δz| between every live obstacle and every live flower/pickup. */
  function minObPickupZGap() {
    let min = Infinity;
    for (let i = 0; i < entities.length; i++) {
      const a = entities[i];
      if (a.hit || a.kind !== 'ob') continue;
      for (let j = 0; j < entities.length; j++) {
        const b = entities[j];
        if (b.taken || b.high || !isPickupKind(b.kind)) continue;
        const d = Math.abs(a.z - b.z);
        if (d < min) min = d;
      }
    }
    return min === Infinity ? OB_PICKUP_Z_SEP : min;
  }

  let patternStep = 0;
  /** Where the next row goes, and the lane that is always passable there. */
  let nextRowZ = 0;
  let pathLane = 1;

  /** Keep the path stocked by distance, not by a timer, so it never runs empty at speed. */
  const STOCK_Z = 7;
  function stockPath() {
    let guard = 0;
    while (nextRowZ < STOCK_Z && guard++ < 12) {
      const step = Math.max(ROW_Z, scroll * 0.01 * ease().rowSec);
      spawnRow(nextRowZ, step);
      nextRowZ += step;
    }
  }

  function oneOf(list) { return list[(rng() * list.length) | 0]; }

  function putObstacle(laneIdx, z, type) {
    const mode = type === 'branch' ? 'duck' : (TALLS.indexOf(type) >= 0 ? 'block' : 'jump');
    entities.push({ kind: 'ob', type: type, mode: mode, lane: laneIdx, z: z, hit: 0 });
  }

  /** hop: jump it. dodge: change lanes. gate: a fence right across. duck: under the branch. */
  function pickRow() {
    if (patternStep <= 5) return ['rest', 'hop', 'dodge', 'rest', 'hop'][patternStep - 1];
    if (patternStep % ease().restEvery === 0) return 'rest';
    const r = rng();
    const duck = level >= 2 ? 0.12 : 0;
    if (r < duck) return 'duck';
    if (r < duck + ease().gate) return 'gate';
    return r < 0.6 ? 'dodge' : 'hop';
  }

  /**
   * One row across the path, then a flower or two on the way to the next row.
   * From any lane, her own lane or a neighbor is always passable.
   */
  function spawnRow(z, step) {
    patternStep++;
    const row = pickRow();
    const from = pathLane;
    let floated = false;
    if (row === 'gate') {
      for (let L = 0; L < LANES; L++) putObstacle(L, z, 'fence');
    } else if (row === 'dodge') {
      pathLane = from === 1 ? (rng() < 0.5 ? 0 : 2) : 1;
      putObstacle(from, z, oneOf(TALLS));
      const other = 3 - from - pathLane;
      const r = rng();
      if (pathLane === 1 && level >= 2 && r < 0.45) putObstacle(other, z, oneOf(TALLS));
      else if (r < 0.7) putObstacle(other, z, oneOf(HOPS));
    } else if (row === 'hop' || row === 'duck') {
      putObstacle(from, z, row === 'duck' ? 'branch' : oneOf(HOPS));
      for (let L = 0; L < LANES; L++) {
        if (L === from) continue;
        const r = rng();
        if (r < ease().busy / 2) putObstacle(L, z, oneOf(HOPS));
        else if (r < ease().busy && patternStep >= 8) putObstacle(L, z, oneOf(TALLS));
      }
    }
    if ((row === 'gate' || row === 'hop') && patternStep > 2 && rng() < 0.45) {
      floated = true;
      pushPickup(pathLane, z, patternStep, 1);
    }
    if (row === 'rest') {
      pushPickup(pathLane, z, patternStep, 0);
      // A lost chick waits where the path is clear
      if (patternStep > 3 && chicksCarried < CHICK_CARRY_MAX && !isNight()) {
        entities.push({ kind: 'chick', type: 'lost', lane: (pathLane + 1) % 3, z: z, high: 0, taken: 0 });
      }
    }
    // Ted 237: ~1.6–2× denser flowers (same row speed / goals)
    const n = Math.max(1, Math.floor(step / 0.52));
    for (let i = 0; i < n; i++) {
      if (i === 0 && rng() > (floated ? 0.55 : 0.88)) continue;
      pushPickup(pathLane, z + step * (i + 1) / (n + 1), patternStep + i, 0);
    }
    // Batch U2: a few more chicks, halfway between two rows and one lane beside the flowers, never at an obstacle
    if (row !== 'rest' && patternStep > 5 && !isNight() && chicksCarried < CHICK_CARRY_MAX && rng() < 0.3) {
      entities.push({ kind: 'chick', type: 'lost', lane: pathLane === 1 ? (rng() < 0.5 ? 0 : 2) : 1, z: z + step * 0.5, high: 0, taken: 0 });
    }
  }

  function pushPickup(laneIdx, z, salt, high) {
    // The glowing butterfly comes once she has about a third of her flowers. If she misses it, it comes back.
    if (!high && flightT <= 0 && costumesWorn < 2 && patternStep >= costumeNextBeat
      && totalPicked >= winFlowers * (costumesWorn ? 0.75 : 0.3)
      && !entities.some((e) => e.kind === 'power' && e.type === 'flight' && !e.taken)) {
      entities.push({ kind: 'power', type: 'flight', lane: laneIdx, z: z, high: 0, taken: 0 });
      costumeNextBeat = patternStep + 5;
      return;
    }
    const roll = rng();
    // A bug still missing from her Bug Book comes first, and never more than five flowers apart,
    // so a run sent from the book finds it. With nothing missing, bugs come by chance as before.
    const need = !high && !isNight() && bugsNeeded ? bugsNeeded() : [];
    if (!high) sinceBug++;
    if (!high && roll < 0.03 && patternStep > 6) {
      entities.push({ kind: 'power', type: 'magnet', lane: laneIdx, z: z, high: 0, taken: 0 });
    } else if (!high && !isNight() && (roll < 0.03 + BUG_CHANCE || (need.length && sinceBug > 5))) {
      sinceBug = 0;
      const from = need.length ? need : BUG_KINDS;
      const bk = from[(salt + (rng() * from.length) | 0) % from.length];
      entities.push({ kind: 'bug', type: bk, lane: laneIdx, z: z, high: 0, taken: 0 });
    } else {
      // Ted 186: high/air pickups are always the level target (×n reads on what counts).
      const type = (high && targetFlower) ? targetFlower : pickType(salt);
      entities.push({ kind: 'flower', type: type, lane: laneIdx, z: z, high: high ? 1 : 0, taken: 0 });
    }
  }

  /** Kid-facing plural for goal HUD / celebration (Daisy → Daisies). */
  function flowerPlural(kind) {
    if (!kind) return 'Flowers';
    if (kind === 'daisy') return 'Daisies';
    if (kind === 'bluebell') return 'Bluebells';
    return kind.charAt(0).toUpperCase() + kind.slice(1) + 's';
  }

  function pickType(i) {
    if (isNight()) return 'firefly';
    // Ted 237: ~50% goal kind; the other 3 share the rest evenly (~16.7% each).
    // Deterministic — never consume obstacle RNG (kept fence/log spawn = 177).
    if (!targetFlower) return SPECIES[i % SPECIES.length];
    if (((i * 7 + 3) % 6) < 3) return targetFlower; // ~50% target
    const others = SPECIES.filter((s) => s !== targetFlower);
    return others[((i * 3) + 1) % others.length];
  }

  /** Puts her wings on and lays a long ribbon of flowers in the air, winding from lane to lane. */
  function startFlight() {
    flightT = COSTUME_SEC;
    costumesWorn++;
    costumeNextBeat = patternStep + 8;
    callout(COSTUMES[worldId].say);
    celeButterflies = []; // keep wing center clean — no tiny butterflies on top
    entities = entities.filter((e) => e.z < 1.2 || e.kind === 'ob' || e.kind === 'chick');
    const len = Math.min(22, COSTUME_SEC * (SCROLL_MAX + levelSpeed()) * FLIGHT_BOOST * 0.01 * 0.8);
    for (let z = 1.5, i = 0; z < len; z += 0.75, i++) {
      const L = Math.max(0, Math.min(2, Math.round(1 + Math.sin(i / 2.6) * 1.2)));
      // Ted 186: air ribbon is all target flowers so ×n / high picks match the goal
      const type = targetFlower || pickType((i / 3) | 0);
      entities.push({ kind: 'flower', type: type, lane: L, z: z, high: 1, taken: 0 });
    }
  }

  function changeLane(dir) {
    if (stumbleT > 0.15 || goalCard || chase.caught) return false;
    const next = Math.max(0, Math.min(LANES - 1, lane + dir));
    if (next !== lane) {
      lane = next;
      laneAnim = dir < 0 ? -1.15 : 1.15;
      // Juice: quick spark burst at feet when the lane latch fires
      burstSparks(laneXs()[lane], havenFootY() - H * 0.08, 5, '#fff8d0');
      if (swipeArrowT > 0) swipeArrowT = 0; // first real swipe — hint done
      return true;
    }
    return false;
  }

  /** Replay / first-run pulse for the painted L/R pair (host + ? help). */
  function pulseSwipeHint() {
    if (ended || goalCard) return;
    if (level !== 1 || worldId === 'night') return;
    swipeArrowT = SWIPE_ARROW_SEC;
  }

  function tryJump() {
    if (goalCard) {
      if (goalCardT >= 0.35) {
        goalCard = null;
        if (level === 1 && worldId !== 'night') swipeArrowT = SWIPE_ARROW_SEC;
      }
      return;
    }
    if (stumbleT > 0.2) return;
    if (jumpT > 0) { jumpBufferT = 0.18; return; }
    if (duckT > 0.1) { jumpBufferT = 0.18; return; }
    jumpT = JUMP_DUR;
    jumpCoyoteT = 0;
    duckT = 0;
    jumpCount++;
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
    if (goalCard) {
      if (goalCardT < 0.35) return null; // the tap that opened the run
      goalCard = null;
      ptr = null;
      // Ted 194: Level 1 Go → brief L/R arrows beside Haven (not a text card)
      if (level === 1 && worldId !== 'night') swipeArrowT = SWIPE_ARROW_SEC;
      return 'go';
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
    stumbles++;
    combo = 0;
    comboT = 0;
    shakeT = 0.28;
    bumpEaseT = BUMP_EASE_SEC * bumpScale();
    jumpHintT = 7;
    chase.gap = Math.max(0, chase.gap - ease().bump);
    const dropped = dropFlowers(BUMP_DROP);
    tumbleFlowers(dropped);
    lastHitType = hitType || lastHitType || 'ob';
    loseKnee('ob');
    if (typeof onHitCb === 'function') {
      try { onHitCb({ type: lastHitType, stumbles: stumbles, dropped: dropped, knees: kneesLeft }); } catch (e) {}
    }
    return true;
  }

  /** Hand over what she has picked so far (once), when she leaves partway. */
  function freshBasket() { return isNight() ? { firefly: 0 } : { daisy: 0, tulip: 0, sunflower: 0, bluebell: 0 }; }

  function takeCollected() {
    const got = collected;
    collected = freshBasket();
    return got;
  }

  function finish(opts) {
    if (ended) return results;
    ended = true;
    active = false;
    const gameOver = !!(opts && opts.gameOver); // caught by the chaser
    const won = !gameOver && totalPicked >= winFlowers;
    const prize = won ? (winCoinsHere()
      + (typeof window.tedBasketBonus === 'function' ? (window.tedBasketBonus()|0) : 0)) : 0;
    coinsWon += prize;
    results = {
      banked: 0,
      total: totalPicked,
      byColor: Object.assign({}, collected),
      stumbles: stumbles,
      level: level,
      coins: coinsWon,
      winCoins: prize,
      dist: Math.round(dist),
      dusk: gameOver ? duskFactor() : 1,
      gameOver: gameOver ? 1 : 0,
      won: won ? 1 : 0,
      winFlowers: winFlowers,
      bestCombo: runBestCombo,
      powers: powersGrabbed,
      logsCleared: logsCleared,
      worldId: worldId,
      chicksRescued: chicksRescuedRun,
      chicksCarried: chicksCarried,
      jumps: jumpCount | 0
    };
    return results;
  }

  function update(dt) {
    if (ended) return results;
    if (!active) return null;
    if (goalCard) { goalCardT += dt; return null; }
    t += dt;

    const jumpWas = jumpT;
    if (jumpT > 0) jumpT = Math.max(0, jumpT - dt);
    if (jumpWas > 0 && jumpT <= 0) {
      jumpCoyoteT = JUMP_COYOTE;
      landSquashT = LAND_SQUASH_DUR;
      burstSparks(laneX, havenFootY() - 6, 4, '#fff8d0');
    }
    if (landSquashT > 0) landSquashT = Math.max(0, landSquashT - dt);
    if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);
    if (calloutT > 0) calloutT = Math.max(0, calloutT - dt);
    if (jumpHintT > 0) jumpHintT = Math.max(0, jumpHintT - dt);
    if (swipeArrowT > 0) swipeArrowT = Math.max(0, swipeArrowT - dt);
    if (flyPicks.length) {
      flyPicks.forEach((f) => { f.t += dt; });
      flyPicks = flyPicks.filter((f) => f.t < f.life);
    }
    if (duckT > 0) duckT = Math.max(0, duckT - dt);
    if (jumpCoyoteT > 0) jumpCoyoteT = Math.max(0, jumpCoyoteT - dt);
    if (jumpBufferT > 0) jumpBufferT = Math.max(0, jumpBufferT - dt);
    if (jumpBufferT > 0 && jumpT <= 0 && duckT <= 0.05 && stumbleT <= 0) {
      jumpBufferT = 0;
      tryJump();
    }
    if (stumbleT > 0) stumbleT = Math.max(0, stumbleT - dt);
    if (scrapeKneeT > 0) scrapeKneeT = Math.max(0, scrapeKneeT - dt);
    if (ohNoT > 0) ohNoT = Math.max(0, ohNoT - dt);
    if (kneePopT > 0) kneePopT = Math.max(0, kneePopT - dt);
    if (mamaPopT > 0) mamaPopT = Math.max(0, mamaPopT - dt);
    if (invulnT > 0) invulnT = Math.max(0, invulnT - dt);
    if (pickFlash > 0) pickFlash = Math.max(0, pickFlash - dt);
    if (comboT > 0) {
      comboT = Math.max(0, comboT - dt);
      if (comboT <= 0) combo = 0;
    }
    if (comboFlash > 0) comboFlash = Math.max(0, comboFlash - dt);
    if (magnetT > 0) magnetT = Math.max(0, magnetT - dt);
    if (boostT > 0) boostT = Math.max(0, boostT - dt);
    if (landSafeT > 0) landSafeT = Math.max(0, landSafeT - dt);
    if (flightT > 0) {
      flightT = Math.max(0, flightT - dt);
      if (flightT <= 0) landSafeT = 1; // never land on a log
    }
    if (sparks.length) {
      sparks.forEach((s) => {
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 220 * dt;
      });
      sparks = sparks.filter((s) => s.life > 0);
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

    // Scraped-knee beat: freeze scroll while the chaser gains
    if (scrapeKneeT > 0) {
      moveChaser(dt);
      return null;
    }
    if (chase.caught && chase.tickleT <= 0) return finish({ gameOver: 1 });

    // Goal celebrate: freeze the path, keep butterflies flying
    if (goalCelebrateT > 0) {
      if (goalPromptT > 0) goalPromptT = Math.max(0, goalPromptT - dt);
      goalCelebrateT = Math.max(0, goalCelebrateT - dt);
      chase.phase += dt * 9;
      if (goalCelebrateT <= 0) return finish({ won: 1 });
      return null;
    }
    if (goalPromptT > 0) goalPromptT = Math.max(0, goalPromptT - dt);

    duskT += dt;
    const ramp = Math.max(0, Math.min(1, (duskT - WARMUP_SEC) / RAMP_SEC));
    scroll = SCROLL0 + (SCROLL_MAX - SCROLL0) * ramp + levelSpeed();
    if (speedStage < 1 && ramp >= 0.4) { speedStage = 1; callout('Faster!'); }
    if (speedStage < 2 && ramp >= 1) { speedStage = 2; callout('Super fast!'); }
    if (bumpEaseT > 0) {
      bumpEaseT = Math.max(0, bumpEaseT - dt);
      scroll *= 1 - 0.45 * (bumpEaseT / BUMP_EASE_SEC);
    }
    if (flightT > 0) scroll *= FLIGHT_BOOST;
    else if (boostT > 0) scroll *= BOOST_SPEED;
    if (chase.tickleT > 0) scroll *= 0.22;
    dist += scroll * dt;

    // Ted: while jetpack-flying, freeze the run cycle (no dangling run legs)
    if (flightT <= 0 && jumpT <= 0 && duckT <= 0 && stumbleT <= 0) {
      // Feet track ground speed 1:1 with SCROLL0 (boost/chase scroll speeds the stride together)
      runPhase += (dt / RUN_FRAME_DT) * Math.min(2.05, Math.max(0.55, scroll / SCROLL0));
    }
    updateChase(dt);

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
    nextRowZ -= speed * dt * 0.01;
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
    let wantFlight = false;
    entities.forEach((e) => {
      if ((e.kind === 'flower' || e.kind === 'bug' || e.kind === 'seed' || e.kind === 'power' || e.kind === 'chick') && !e.taken) {
        // Extra-generous pickup window for 5–7yos
        if (e.z > PICK_FAR_Z || e.z < -0.35) return;
        // Lane magnet: same lane, or visual X still sliding onto that lane
        // Watering-can power pulls nearby-lane pickups
        const xsNow = laneXs();
        const magnetR = magnetT > 0 ? Math.max(70, W * 0.22) : Math.max(28, W * 0.09);
        const nearLane = Math.abs(laneX - xsNow[e.lane]) < magnetR;
        const magnetLane = (magnetT > 0 || flightT > 0) && Math.abs(e.lane - lane) <= 1;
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
          // Ted 237: at 5, Back to Mama — heal a knee or bonus coins; counter resets
          if (chicksCarried >= CHICK_CARRY_MAX) deliverChicksToMama();
          return;
        }
        e.taken = 1;
        if (e.kind === 'power') {
          powersGrabbed++;
          if (e.type === 'magnet') magnetT = Math.max(magnetT, 6.5);
          else wantFlight = true;
          chaseBack(0.3);
          pickFlash = Math.max(pickFlash, 0.5);
          burstSparks(laneX, havenFootY() - H * 0.2, 12, e.type === 'magnet' ? '#7ec8ff' : COSTUMES[worldId].dot);
          spawnCeleButterflies(laneX, havenFootY() - H * 0.25, 5);
          if (typeof onPickCb === 'function') {
            try { onPickCb({ type: 'power', power: e.type, total: totalPicked, combo: combo }); } catch (err) {}
          }
        } else if (e.kind === 'flower') {
          collected[e.type] = (collected[e.type] | 0) + 1;
          // Level target flower only counts toward the goal
          const counts = !targetFlower || e.type === targetFlower;
          if (counts) {
            totalPicked++;
            notePick(e.type);
            handFlower = e.type;
            // The flower hops into her basket, so a pick reads as a pick
            flyPicks.push({ type: e.type, x: laneCentersAt(zToY(e.z))[e.lane], y: zToY(e.z), t: 0, life: 0.26, into: 1 });
          } else {
            // Ted 186: non-target sparkles only — basket/hand stays the goal flower
            pickFlash = Math.max(pickFlash, 0.35);
            burstSparks(laneX, havenFootY() - H * 0.18, 5, '#ffe08a');
          }
        } else {
          // Bugs & seeds: juice; never enter flower basket byColor.
          // When a level names a target flower, bugs/seeds do not count toward that goal.
          if (!targetFlower) {
            totalPicked++;
            notePick(e.kind === 'bug' ? 'daisy' : 'sunflower');
          }
          pickFlash = Math.max(pickFlash, 0.45);
          burstSparks(laneX, havenFootY() - H * 0.18, 7, e.kind === 'bug' ? '#FF6BA8' : '#FFD400');
          if (e.kind === 'bug') spawnCeleButterflies(laneX, havenFootY() - H * 0.22, 3);
          if (e.kind === 'bug' && typeof onPickCb === 'function') {
            try { onPickCb({ type: 'bug', bug: e.type, total: totalPicked, combo: combo }); } catch (err) {}
          }
        }
      } else if (e.kind === 'ob' && !e.hit) {
        // Only what really reaches her feet counts
        if (e.z > 0.22 || e.z < -0.02) return;
        if (e.lane !== lane) return;
        if (invulnT > 0 || scrapeKneeT > 0 || landSafeT > 0 || chase.caught) return;
        let clear = false;
        if (e.mode === 'jump' && jumping) clear = true;
        if (e.mode === 'duck' && duckT > 0) clear = true;
        if (flightT > 0) clear = true;
        // Near-miss while sliding into another lane — forgive
        if (!clear && Math.abs(laneX - laneXs()[e.lane]) > W * 0.06) clear = true;
        if (clear && !e.cleared && e.mode === 'jump' && jumping) {
          e.cleared = 1; // count each log once, not once per frame
          logsCleared++;
          chaseBack(CHASE_JUMP);
          if (typeof onPickCb === 'function') {
            try { onPickCb({ type: 'hop', total: totalPicked }); } catch (err) {}
          }
        }
        if (!clear) {
          e.hit = 1;
          stumble(e.type);
        }
      }
    });

    if (wantFlight) startFlight();
    entities = entities.filter((e) => e.z > -1.2 && !(e.taken || (e.hit && e.z < -0.2)));

    // Nest scrolls away after a Mama delivery (reward already fired at 5)
    if (mommyHen && mommyHen.reunited && mommyHen.z < -0.4) mommyHen = null;

    stockPath();

    if (!goalReached && !chase.caught && totalPicked >= winFlowers) {
      triggerGoalCelebrate();
      return null;
    }
    if (duskT >= Math.max(RUN_SEC, winFlowers * 1.2) && !chase.caught) return finish();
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
    const x = Math.min(1, (z - NEAR_Z) / DEPTH_Z);
    // Past the camera, keep sliding off the bottom instead of parking on the edge
    const u = x < 0 ? x * (1 + PERSP) : (x * (1 + PERSP)) / (1 + PERSP * x);
    return foot + (horizon - foot) * u;
  }

  /** Inverse of zToY, so the ground, fences and hedges move with the flowers. */
  function yToZ(y) {
    const foot = footY();
    const u = Math.max(0, Math.min(1, (foot - y) / Math.max(1, foot - horizonY())));
    return NEAR_Z + DEPTH_Z * (u / (1 + PERSP - PERSP * u));
  }

  /** How far she has run, in the same units as entity z. */
  function distZ() { return dist * 0.01; }

  /** World-anchored depth marks: one every `step`, sliding toward the camera. */
  function depthMarks(step) {
    const out = [];
    const base = Math.floor((distZ() + NEAR_Z) / step);
    for (let k = base; k * step - distZ() <= NEAR_Z + DEPTH_Z; k++) out.push({ id: k, z: k * step - distZ() });
    return out;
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
    if (!s || s.z < NEAR_Z) return null;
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
    const wideBoost = W >= 1000 ? 1.55 : (W >= 700 ? 1.6 : 1);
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

  /** Haven grows with screen height, so flowers and logs grow with her on tablets. */
  function tallScale() { return Math.max(1, Math.min(1.45, H / 844)); }

  /** Single depth formula for flowers/logs/fences — same at every z including pickup. */
  function propHeight(kind, type, sc) {
    sc *= tallScale();
    if (kind === 'flower') return 42 * PROP_SCALE * sc;
    if (TALLS.indexOf(type) >= 0) return 72 * PROP_SCALE * sc;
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
    const strips = 40;
    const dirtPat = ensurePattern(cx, Assets, 'dirt');
    const grassPat = ensurePattern(cx, Assets, 'grass');
    const hedge = imgFor(Assets, ART.hedge);
    const grassFill = grassPat || th.grass || '#6db84a';
    const dirtFill = dirtPat || th.dirt || '#c4a06a';

    for (let i = 0; i < strips; i++) {
      const u0 = i / strips;
      const u1 = (i + 1) / strips;
      const y0 = horizon + (foot - horizon) * u0 * u0;
      // Half a pixel of overlap hides hairlines between strips
      const y1 = horizon + (foot - horizon) * u1 * u1;
      if (y1 - y0 < 0.35) continue;
      const L0 = layoutAt(y0);
      const L1 = layoutAt(y1);
      const yb = Math.min(foot, y1 + 0.6);
      const m = groundMap(y0, y1);
      groundStrip(cx, grassFill, m, [
        [0, y0, L0.track[0], y0, L1.track[0], yb, 0, yb],
        [L0.track[3], y0, W, y0, W, yb, L1.track[3], yb]
      ]);
      groundStrip(cx, dirtFill, m, L0.dirt.map((d, L) => [
        d[0], y0, d[1], y0, L1.dirt[L][1], yb, L1.dirt[L][0], yb
      ]));
    }
    drawGroundMotion(cx);

    // Raised matte hedgerows — Franz 512×96 strip, projected per depth strip
    drawTexturedHedgeBank(cx, hedge, 0);
    drawTexturedHedgeBank(cx, hedge, 1);

    // Tiny side-grass tip below foot only — never a full-width meadow apron
    // that would hide the wide lane field or cut dark wedges into ridges.
    if (foot < H - 1) {
      const lay = layoutAt(foot);
      cx.fillStyle = th.grassDark || th.grass || '#5faa45';
      cx.fillRect(0, foot, lay.track[0], H - foot + 1);
      cx.fillRect(lay.track[3], foot, W - lay.track[3], H - foot + 1);
    }
  }

  /** Texture pixels per unit of depth: near the camera the art shows at natural scale. */
  const TEX_PER_Z = 140;

  /** Maps the flat texture onto one strip so it rolls at exactly the entities' speed. */
  function groundMap(y0, y1) {
    const v0 = -(yToZ(y0) + distZ()) * TEX_PER_Z;
    const v1 = -(yToZ(y1) + distZ()) * TEX_PER_Z;
    const sy = (y1 - y0) / Math.max(0.001, v1 - v0);
    const track = trackBoundsAt(y0);
    const sx = 1.6 * (track[3] - track[0]) / (W * 0.84);
    // Whole tiles only: 256px textures, kept small for precision on long runs
    const v0m = ((v0 % 256) + 256) % 256;
    return { sx: sx, sy: sy, oy: y0 - v0m * sy };
  }

  function groundStrip(cx, fill, m, quads) {
    cx.save();
    cx.beginPath();
    quads.forEach((q) => {
      cx.moveTo(q[0], q[1]);
      cx.lineTo(q[2], q[3]);
      cx.lineTo(q[4], q[5]);
      cx.lineTo(q[6], q[7]);
      cx.closePath();
    });
    // Path is fixed in screen space; only the pattern takes the ground transform
    cx.translate(W / 2, m.oy);
    cx.scale(m.sx, m.sy);
    cx.fillStyle = fill;
    cx.fill();
    cx.restore();
  }

  /** Mown bands, pebbles and tufts rolling past: this is what makes the run feel fast. */
  function drawGroundMotion(cx) {
    const horizon = horizonY();
    const foot = footY();
    const BAND = 0.62;
    depthMarks(BAND).forEach((b) => {
      if (b.id % 2) return;
      const yN = Math.min(foot, zToY(b.z));
      const yF = Math.max(horizon, zToY(b.z + BAND));
      if (yN - yF < 1.5) return;
      const n = trackBoundsAt(yN);
      const f = trackBoundsAt(yF);
      cx.fillStyle = 'rgba(38, 92, 20, 0.13)';
      cx.beginPath();
      cx.moveTo(0, yF); cx.lineTo(f[0], yF); cx.lineTo(n[0], yN); cx.lineTo(0, yN); cx.closePath();
      cx.moveTo(f[3], yF); cx.lineTo(W, yF); cx.lineTo(W, yN); cx.lineTo(n[3], yN); cx.closePath();
      cx.fill();
      cx.fillStyle = 'rgba(120, 72, 24, 0.09)';
      cx.beginPath();
      cx.moveTo(f[0], yF); cx.lineTo(f[3], yF); cx.lineTo(n[3], yN); cx.lineTo(n[0], yN); cx.closePath();
      cx.fill();
    });
    depthMarks(0.3).forEach((d) => {
      const y = zToY(d.z);
      if (y > foot + 8 || y < horizon + 14) return;
      const h = Math.abs((d.id * 7919) % 997) / 997; // steady per-mark "random"
      const h2 = Math.abs((d.id * 104729) % 991) / 991;
      const lay = layoutAt(y);
      const sc = depthFracAtY(y);
      const lane = lay.dirt[Math.abs(d.id) % 3];
      const x = lane[0] + (lane[1] - lane[0]) * (0.14 + 0.72 * h);
      const r = 1.2 + 4.6 * sc;
      cx.fillStyle = 'rgba(110, 68, 28, 0.42)';
      cx.beginPath();
      cx.ellipse(x, y, r * 1.35, r * 0.72, 0, 0, 7);
      cx.fill();
      cx.fillStyle = 'rgba(255, 236, 200, 0.55)';
      cx.beginPath();
      cx.ellipse(x - r * 0.3, y - r * 0.25, r * 0.6, r * 0.28, 0, 0, 7);
      cx.fill();
      // Little wildflowers in the grass on both sides
      [-1, 1].forEach((side) => {
        const fx = fenceOuterXAtY(y, side);
        const span = side < 0 ? fx : W - fx;
        const gx = fx + side * (8 + (span - 8) * (side < 0 ? h : h2));
        if (gx < -10 || gx > W + 10) return;
        cx.fillStyle = ['#fff8f0', '#ffe066', '#f6a5cf', '#bfe3ff'][Math.abs(d.id + side) % 4];
        cx.beginPath();
        cx.ellipse(gx, y, 1.3 + 3.6 * sc, 1 + 2.5 * sc, 0, 0, 7);
        cx.fill();
      });
    });
  }

  /**
   * Raised grass/hedgerow bank using Franz's 512×96 strip.
   * Drawn as stacked matte textured traps (not one glossy stretched polygon).
   * Leafy crop only — skips the tan dirt foot at the bottom of the strip.
   */
  function drawTexturedHedgeBank(cx, hedge, side) {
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

    // Ted 185: keep matte Franz ridge only (flat dark green like v0.1.177 SBS).
    // Leafy tex-hedgerow stamps read as bright "striped grass" in the middle lanes —
    // not Ted-approved vs 177. Matte body/top/sidewall above is the approved look.
    void tw; void srcH; void srcY; void hedge;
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
    if (isNight()) drawNightSky(cx); else drawDaySky(cx, th);
    // Thin night clouds
    cx.fillStyle = 'rgba(200,210,255,0.14)';
    if (isNight()) [[0.15, 18, 28], [0.45, 12, 36], [0.78, 20, 24]].forEach((c) => {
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

  /** A big soft sun with slow rays, and round storybook clouds drifting by. */
  function drawDaySky(cx, th) {
    const skyH = horizonY() - playTop, now = performance.now();
    const mx = W * 0.86, my = playTop + skyH * 0.56, r = Math.min(40, skyH * 0.24);
    const glow = cx.createRadialGradient(mx, my, r * 0.6, mx, my, r * 4.6);
    glow.addColorStop(0, 'rgba(255, 250, 210, 0.95)'); glow.addColorStop(0.35, 'rgba(255, 238, 170, 0.4)'); glow.addColorStop(1, 'rgba(255, 238, 170, 0)');
    cx.save();
    cx.beginPath(); cx.rect(0, playTop, W, skyH); cx.clip();
    cx.fillStyle = glow; cx.beginPath(); cx.arc(mx, my, r * 4.6, 0, 7); cx.fill();
    cx.fillStyle = 'rgba(255, 252, 220, 0.3)';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + now / 16000;
      cx.beginPath(); cx.moveTo(mx + Math.cos(a - 0.07) * r * 1.25, my + Math.sin(a - 0.07) * r * 1.25);
      cx.lineTo(mx + Math.cos(a) * r * 3.4, my + Math.sin(a) * r * 3.4);
      cx.lineTo(mx + Math.cos(a + 0.07) * r * 1.25, my + Math.sin(a + 0.07) * r * 1.25); cx.fill();
    }
    cx.fillStyle = '#fff6cf'; cx.beginPath(); cx.arc(mx, my, r, 0, 7); cx.fill();
    cx.fillStyle = th.light[2]; cx.globalAlpha = 0.5; cx.beginPath(); cx.arc(mx, my, r * 0.8, 0, 7); cx.fill(); cx.globalAlpha = 1;
    [[0.1, 0.5, 1], [0.38, 0.72, 0.72], [0.62, 0.46, 0.86]].forEach((c, i) => {
      const s = Math.min(W * 0.05, skyH * 0.3) * c[2], x = ((c[0] + now / 260000 * (1 + i * 0.4)) % 1.2 - 0.1) * W, y = playTop + skyH * c[1];
      const puff = (dy, col) => { cx.fillStyle = col; cx.beginPath(); [[-1.1, 0.1, 0.55], [-0.35, -0.3, 0.8], [0.5, -0.1, 0.66], [1.15, 0.16, 0.45], [0, 0.22, 0.7]].forEach((q) => { cx.moveTo(x + (q[0] + q[2]) * s, y + q[1] * s + dy); cx.arc(x + q[0] * s, y + q[1] * s + dy, q[2] * s, 0, 7); }); cx.fill(); };
      puff(s * 0.12, 'rgba(214, 190, 200, 0.35)'); puff(0, 'rgba(255, 255, 255, 0.92)');
    });
    cx.restore();
  }

  /** Daylight with depth: a sunny pool where Haven runs, softer color toward the edges, motes in the air. */
  function drawDayLight(cx, th) {
    const top = horizonY() - 26, fy = havenFootY() - H * 0.12, now = performance.now();
    cx.save();
    cx.globalCompositeOperation = 'multiply';
    const g = cx.createRadialGradient(laneX, fy, H * 0.12, laneX, fy, Math.max(W, H) * 0.72);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, th.light[0]); g.addColorStop(1, th.light[1]);
    cx.fillStyle = g; cx.fillRect(0, top, W, H - top);
    cx.restore();
    cx.fillStyle = th.light[2];
    for (let i = 0; i < 16; i++) {
      const p = (now / (5200 + (i % 5) * 900) + i * 0.37) % 1;
      cx.globalAlpha = 0.75 * Math.sin(p * Math.PI);
      cx.beginPath();
      cx.arc(W * ((i * 0.381 + 0.06) % 1) + Math.sin(now / 900 + i) * 14, top + (H - top) * (0.96 - p * 0.75), 1.6 + (i % 3), 0, 7);
      cx.fill();
    }
    cx.globalAlpha = 1;
  }

  function drawNightSky(cx) {
    const skyH = horizonY() - playTop;
    for (let i = 0; i < 26; i++) {
      const tw = 0.45 + 0.45 * Math.sin(performance.now() / 500 + i * 1.7);
      cx.fillStyle = 'rgba(255, 250, 215, ' + tw.toFixed(2) + ')';
      cx.beginPath();
      cx.arc(W * ((i * 0.381 + 0.04) % 1), playTop + skyH * (0.06 + 0.72 * ((i * 0.617) % 1)), 1.2 + (i % 3) * 0.7, 0, 7);
      cx.fill();
    }
    const mx = W * 0.86, my = playTop + skyH * 0.52, r = Math.min(34, skyH * 0.2);
    cx.fillStyle = 'rgba(255, 246, 200, 0.18)';
    cx.beginPath(); cx.arc(mx, my, r * 1.7, 0, 7); cx.fill();
    cx.fillStyle = '#fff3c4';
    cx.beginPath(); cx.arc(mx, my, r, 0, 7); cx.fill();
    cx.fillStyle = 'rgba(225, 200, 140, 0.5)';
    [[-0.3, -0.25, 0.2], [0.28, 0.1, 0.26], [-0.1, 0.42, 0.15]].forEach((c) => {
      cx.beginPath(); cx.arc(mx + c[0] * r, my + c[1] * r, c[2] * r, 0, 7); cx.fill();
    });
  }

  /** Moonlit blue over the ground, with a warm pool of light where Haven runs. */
  function drawNightShade(cx) {
    const top = horizonY() - 26;
    const fy = havenFootY() - H * 0.07;
    const g = cx.createRadialGradient(laneX, fy, H * 0.04, laneX, fy, H * 0.62);
    g.addColorStop(0, 'rgba(24, 30, 92, 0.12)');
    g.addColorStop(0.45, 'rgba(24, 30, 92, 0.46)');
    g.addColorStop(1, 'rgba(20, 24, 80, 0.62)');
    cx.fillStyle = g;
    cx.fillRect(0, top, W, H - top);
  }

  /** Soft meadow flowers in the grass outside both fences — desktop only. */
  function drawSidelineMeadowFill(cx) {
    const horY = horizonY();
    const foot = footY();
    const cols = ['#f6e08a', '#f078be', '#fff8f0', '#7ec8f8', '#ff9a4a'];
    for (let side = -1; side <= 1; side += 2) {
      depthMarks(0.26).forEach((d) => {
        const i = Math.abs(d.id);
        const y = zToY(d.z);
        const u = (y - horY) / (foot - horY);
        if (u < 0.06 || u > 1) return;
        const fenceX = fenceOuterXAtY(y, side);
        const edge = side < 0 ? 0 : W;
        const grassW = Math.abs(fenceX - edge) - FENCE_PROP_GAP - 4;
        if (grassW < 18) return;
        const t = (i * 0.37 + (side < 0 ? 0.2 : 0.55)) % 1;
        const x = side < 0
          ? (fenceX - FENCE_PROP_GAP - 8 - t * Math.max(10, grassW - 16))
          : (fenceX + FENCE_PROP_GAP + 8 + t * Math.max(10, grassW - 16));
        const r = 1.8 + u * 4.2;
        cx.fillStyle = cols[i % cols.length];
        cx.beginPath();
        cx.ellipse(x, y - r * 0.4, r, r * 0.7, 0, 0, 7);
        cx.fill();
      });
    }
  }

  /** Wooden rail fence — bold posts + three rails, clearly readable on phone. */
  function drawRailFences(cx) {
    const horY = horizonY();
    const foot = footY();
    for (let side = 0; side < 2; side++) {
      const posts = [];
      // Posts are planted in the ground, so they rush by as she runs
      const ys = depthMarks(0.34).map((d) => ({ y: zToY(d.z), post: 1 }));
      ys.unshift({ y: foot, post: 0 });
      ys.push({ y: horY + 9, post: 0 });
      for (let i = ys.length - 1; i >= 0; i--) {
        const y = ys[i].y;
        const z = (y - horY) / (foot - horY);
        if (y <= horY + 8 || y > foot + 60) continue;
        const lay = layoutAt(y);
        const sc = 0.4 + z * 1.05;
        const postH = 24 + 36 * sc;
        // Sit just outside the dirt track edge — always on-screen
        const x = side === 0
          ? lay.track[0] - Math.max(7, 11 * sc)
          : lay.track[3] + Math.max(7, 11 * sc);
        posts.push({ x, y, h: postH, sc, post: ys[i].post });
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
        if (!p.post) return;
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
    // Sit BELOW the goal bar + knees row (Ted: knees must stay clear)
    const kneesBand = KNEE_ICON + 14;
    const y0 = Math.max(playTop + 54, (goalHudBottom || (playTop + 54)) + kneesBand);
    const y1 = y0 + 42;
    if (th.banner === 'lanterns') {
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(4, y0);
      cx.lineTo(W - 4, y0);
      cx.stroke();
      const cols = ['#ffb08a', '#ffe08a', '#f9a3b4', '#bfe8c8'];
      const n = Math.max(6, Math.round(W / 90));
      for (let i = 0; i < n; i++) {
        const x = W * (i + 0.5) / n;
        const glow = 0.2 + 0.08 * Math.sin(performance.now() / 400 + i);
        cx.fillStyle = 'rgba(255, 220, 130, ' + glow.toFixed(2) + ')';
        cx.beginPath(); cx.arc(x, y0 + 22, 24, 0, 7); cx.fill();
        cx.fillStyle = cols[i % cols.length];
        cx.strokeStyle = '#5a4030';
        cx.lineWidth = 2;
        roundRect(cx, x - 10, y0 + 8, 20, 26, 7);
        cx.fill();
        cx.stroke();
        cx.fillStyle = '#5a4030';
        cx.fillRect(x - 6, y0 + 4, 12, 5);
        cx.fillRect(x - 6, y0 + 33, 12, 4);
      }
    } else if (th.banner === 'pennants') {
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

  /**
   * Ted: "Get ready!" hold — painted meadow path (dimmed/blurred), Haven
   * standing at the start. No flat green fill. Text is drawn by game.js.
   */
  function drawGetReady(cx, Assets) {
    Assets_ref = Assets;
    // Soften the path scene so the ready text reads; Haven stays sharp on top.
    cx.save();
    try { cx.filter = 'blur(2px)'; } catch (e) {}
    drawWorld(cx, Assets);
    drawRailFences(cx);
    if (isNight()) drawNightShade(cx); else drawDayLight(cx, theme());
    cx.restore();
    cx.save();
    cx.fillStyle = 'rgba(24, 42, 18, 0.34)';
    cx.fillRect(0, playTop, W, Math.max(0, H - playTop));
    cx.restore();

    const havenH = H * HAVEN_H_RATIO;
    const xs = laneXs();
    const gx = (xs && xs[lane] != null) ? xs[lane] : (laneX || W * 0.5);
    const gy = havenFootY();
    // Soft contact shadow
    cx.save();
    cx.fillStyle = 'rgba(40, 28, 12, 0.28)';
    cx.beginPath();
    cx.ellipse(gx, gy + 2, havenH * 0.18, Math.max(6, havenH * 0.035), 0, 0, 7);
    cx.fill();
    cx.restore();
    // Standing pose — first rear run frame, no bob / lean / flight
    const himg = imgFor(Assets, ART.run(0));
    if (!drawHavenFrame(cx, himg, gx, gy, havenH)) {
      cx.fillStyle = 'rgba(45,36,28,0.9)';
      cx.beginPath();
      cx.ellipse(gx, gy - havenH * 0.82, havenH * 0.16, havenH * 0.14, 0, 0, 7);
      cx.fill();
    }
  }

  function draw(cx, Assets, opts) {
    opts = opts || {};
    inLevel = opts.level ? 1 : 0;
    const xs = laneXs();
    const shaking = shakeT > 0 && !ended;
    cx.save();
    if (shaking) {
      const k = shakeT / 0.28;
      cx.translate(Math.sin(shakeT * 70) * 6 * k, Math.cos(shakeT * 55) * 4 * k);
    }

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
    if (mommyHen && mommyHen.z >= NEAR_Z && !mommyHen.reunited) {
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
    if (isNight()) drawNightShade(cx); else drawDayLight(cx, theme());

    // Far entities (behind Haven), then Haven, then near obstacles (in front of Haven)
    const sorted = entities.slice().sort((a, b) => b.z - a.z);
    const farEnts = sorted.filter((e) => e.z > FEET_Z || e.kind !== 'ob');
    const nearObs = sorted.filter((e) => e.kind === 'ob' && !e.hit && e.z <= FEET_Z);

    function drawEntity(e) {
      const yGround = zToY(e.z);
      if (yGround > H + 90 || e.z > FADE_IN_Z) return;
      if (e.z > FADE_IN_Z - 0.6) {
        // Ease in from the horizon instead of popping into view
        cx.save();
        cx.globalAlpha = Math.max(0.05, (FADE_IN_Z - e.z) / 0.6);
        drawEntityAt(e, yGround);
        cx.restore();
        return;
      }
      drawEntityAt(e, yGround);
    }

    function drawEntityAt(e, yGround) {
      const lay = layoutAt(yGround);
      const d = lay.dirt[e.lane];
      const x = (d[0] + d[1]) * 0.5;
      const y = yGround - (e.high ? 74 * tallScale() * zScale(e.z) : 0);
      const sc = zScale(e.z);
      if (e.kind === 'flower' && e.type === 'firefly' && !e.taken) {
        const fh = propHeight('flower', e.type, sc);
        drawFirefly(cx, x, y - fh * 0.55 + Math.sin(performance.now() / 260 + e.z * 5) * 5 * sc, fh * 0.62, e.lane === 2 ? -1 : 1);
      } else if (e.kind === 'flower' && !e.taken) {
        const img = imgFor(Assets, ART.flower(e.type));
        const fh = propHeight('flower', e.type, sc);
        const hy = y - fh * 0.68, hr = fh * 0.62;           // flowers shine a little, like the fireflies do
        const shine = cx.createRadialGradient(x, hy, 1, x, hy, hr);
        shine.addColorStop(0, 'rgba(255, 252, 214, ' + (0.62 + 0.2 * Math.sin(performance.now() / 260 + e.z * 5)).toFixed(2) + ')');
        shine.addColorStop(1, 'rgba(255, 244, 170, 0)');
        cx.fillStyle = shine;
        cx.beginPath(); cx.arc(x, hy, hr, 0, 7); cx.fill();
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
            const cols = { ladybug: '#e23a3a', bee: '#ffd24a', butterfly: '#4DB7FF', grasshopper: '#6aa84f' };
            cx.fillStyle = cols[e.type] || '#FF8A3A';
            cx.beginPath(); cx.ellipse(x, y - fh * 0.4 - bob, fh * 0.32, fh * 0.22, 0, 0, 7); cx.fill();
          }
        }
      } else if (e.kind === 'chick' && !e.taken) {
        const bob = Math.sin(performance.now() / 160 + e.z * 4) * 4 * sc;
        const img = kitImg(Assets, ['sbLostChick']);
        // Ted 237: chick ≤ ~45% of Haven height, with a smaller glow
        const havenH = H * HAVEN_H_RATIO;
        const ch = Math.min(havenH * CHICK_H_RATIO, Math.max(28, 48 * sc * PROP_SCALE * 0.55));
        cx.save();
        cx.globalAlpha = 0.16 + 0.08 * Math.sin(performance.now() / 280 + e.z);
        cx.fillStyle = 'rgba(255, 215, 80, 0.45)';
        cx.beginPath();
        cx.ellipse(x, y - ch * 0.45 - bob, ch * 0.48, ch * 0.32, 0, 0, 7);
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
        drawObstacle(cx, Assets, e, x, y, sc, d[1] - d[0]);
      }
    }

    farEnts.forEach(drawEntity);
    cx.globalAlpha = 1; // from Ted: never stack far-entity fade onto Haven
    // During boost, mud/logs stay UNDER the painted wings (never over them)
    if (flightT > 0) nearObs.forEach(drawEntity);

    // Haven — rear view; drawn BEFORE near-field logs so obstacles sit in front
    // (except during jetpack: wings cover body and must sit above mud)
    const havenH = H * HAVEN_H_RATIO;
    let bob = 0;
    if (flightT > 0) {
      // Jetpack: float only — never inherit run-leg bob
      const up = Math.min(1, (COSTUME_SEC - flightT) / 0.35) * Math.min(1, flightT / 0.45);
      bob = -havenH * 0.42 * Math.max(0, up) + Math.sin(performance.now() / 170) * 6 * up;
    } else if (jumpT > 0) {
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
    if (flightT > 0) {
      // Jetpack: freeze one rear frame (legs covered by wings anyway — Ted T)
      poseKey = ART.run(5);
      leanTilt = 0;
      runPhase = 5;
    } else if (jumpT > 0) poseKey = ART.jump;
    else if (scraping) {
      // Ted: standing oops only — never kneel/crouch (stumble/duck art kneel)
      poseKey = ART.leanR;
      runPhase = 0;
      cryShake = Math.sin(performance.now() / 90) * 1.2;
    } else if (duckT > 0) poseKey = ART.duck;
    else if (stumbleT > 0) {
      // Standing oops after a bump — arms-out lean, not the kneeling stumble plate
      poseKey = ART.leanL;
      runPhase = 0;
      cryShake = Math.sin(performance.now() / 100) * 0.8;
    } else {
      // Picks never stop her: she keeps running and the flower hops into the basket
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

    // Ted 242: always solid when hurt — no blink-hide / no translucent ghost
    cx.globalAlpha = 1;
    const himg = imgFor(Assets, poseKey);
    const tickled = chase.tickleT > 0;
    let laugh = null;
    if (tickled || goalCelebrateT > 0) {
      // Caught (or won): she turns round, laughing
      laugh = kitImg(Assets, ['havenSkip']);
      cx.globalAlpha = 1;
      gy -= Math.abs(Math.sin(performance.now() / 110)) * 9;
      if (tickled) cryShake = Math.sin(performance.now() / 38) * 3.5;
    }
    const squash = landSquashT > 0 ? (landSquashT / LAND_SQUASH_DUR) : 0;
    const squashY = duckT > 0 ? 0.68 : 1 - squash * 0.28;
    const squashX = duckT > 0 ? 1.08 : 1 + squash * 0.18;
    // Ted 194: Batch K multi-color boost — full painted Haven+wings frames (clean,
    // no square cutaways). Same feet/drawH as run; flap ~10/sec; scales with Haven.
    const showWings = flightT > 0 && !tickledNow();
    const wingShield = showWings;
    const hxDraw = gx + cryShake;
    if (laugh) {
      drawSprite(cx, laugh, hxDraw, gy, drawH * 1.08);
    } else if (wingShield) {
      if (!drawBoostFlap(cx, hxDraw, gy, drawH, leanTilt, Assets)) {
        // Fallback: body + older one-piece bake
        if (!drawHavenFrame(cx, himg, hxDraw, gy, drawH)) {
          cx.fillStyle = 'rgba(45,36,28,0.9)';
          cx.beginPath();
          cx.ellipse(hxDraw, gy - drawH * 0.82, drawH * 0.16, drawH * 0.14, 0, 0, 7);
          cx.fill();
        }
        drawBakedBoost(cx, hxDraw, gy, drawH, leanTilt);
      }
    } else if (leanTilt || squashY < 0.997) {
      cx.save();
      cx.translate(hxDraw, gy);
      if (leanTilt) cx.rotate(leanTilt);
      if (squashY < 0.997) cx.scale(squashX, squashY);
      if (!drawHavenFrame(cx, himg, 0, 0, drawH)) {
        cx.fillStyle = 'rgba(45,36,28,0.9)';
        cx.beginPath();
        cx.ellipse(0, -drawH * 0.82, drawH * 0.16, drawH * 0.14, 0, 0, 7);
        cx.fill();
      }
      cx.restore();
    } else if (!drawHavenFrame(cx, himg, hxDraw, gy, drawH)) {
      cx.fillStyle = 'rgba(45,36,28,0.9)';
      cx.beginPath();
      cx.ellipse(hxDraw, gy - drawH * 0.82, drawH * 0.16, drawH * 0.14, 0, 0, 7);
      cx.fill();
    }
    cx.globalAlpha = 1;

    // Scraped-knee / Oh no!: standing oops — hand on knee + soft tears (never kneel).
    // Woz 240: never draw extra limbs during Mama pop (sprite already has arms).
    if (mamaPopT <= 0 && scrapeKneeT > 0 && flightT <= 0) {
      drawStandingOopsHand(cx, hxDraw, gy, drawH);
      drawScrapeTears(cx, hxDraw, gy, drawH);
    } else if (mamaPopT <= 0 && stumbleT > 0 && flightT <= 0 && jumpT <= 0 && duckT <= 0) {
      drawStandingOopsArms(cx, hxDraw, gy, drawH);
    }
    // World hair / outfit accent — skip during jetpack (head redraw already clean)
    if (!tickled && goalCelebrateT <= 0 && flightT <= 0) {
      drawHavenAccent(cx, hxDraw, gy, drawH, theme().accent);
    }
    // No sparkles/flowers over the wing plate while flying (Ted: keep the wing clean).

    // Ted 242: rescued chicks hop beside / behind Haven — never under her feet
    if (chickFollowers.length) {
      const cimg = kitImg(Assets, ['sbLostChick']);
      const havenH = H * HAVEN_H_RATIO;
      const footY = havenFootY();
      chickFollowers.forEach((f, i) => {
        const hop = Math.sin(performance.now() / 130 + f.phase + i) * 5;
        const side = (i % 2 === 0) ? -1 : 1;
        const rank = (i / 2) | 0;
        // Beside her hips, stepped back a little so they trail without covering her shoes
        const cxChick = hxDraw + side * (havenH * 0.28 + rank * 10) - rank * 4;
        const cyChick = footY - havenH * 0.18 + hop - rank * 3;
        const ch = Math.min(havenH * 0.20, Math.max(16, 24 - i * 2));
        cx.save();
        cx.globalAlpha = 0.14;
        cx.fillStyle = 'rgba(255, 210, 70, 0.4)';
        cx.beginPath();
        cx.ellipse(cxChick, cyChick - ch * 0.4, ch * 0.34, ch * 0.22, 0, 0, 7);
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

    drawChaser(cx);

    // Near obstacles AFTER Haven — fixes visual overlap on logs in her lane
    // (skipped while flying; already drawn under wings above)
    if (flightT <= 0) nearObs.forEach(drawEntity);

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
    // Skip celebration butterflies while flying — they clutter the wing center.
    if (flightT <= 0) {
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
    }

    drawSpeedLines(cx);
    drawFlyPicks(cx, Assets);
    cx.restore(); // end screen shake; the HUD stays still

    // M9: removed legacy slim sun timer bar (duplicate under Goal HUD / pennants)
    // The goal card says all of this first; the words on the path wait until she taps Go
    if (!goalCard) {
      drawFlowerGoalHud(cx);
      if (duskT < 5) drawWorldNameHud(cx);
      drawKidSwipeHint(cx);
      drawSwipeArrowPair(cx);
      drawCallout(cx);
      if (calloutT <= 0) drawComboHud(cx); // same spot as the callout: one at a time
    }
    const kneeLay = drawKneesHud(cx);
    drawChickHud(cx, kneeLay);
    drawMamaPop(cx, kneeLay);
    drawPowerHud(cx);
    if (goalCelebrateT > 0 && !inLevel) drawGoalCelebrate(cx);
    if (goalCard) drawGoalCard(cx, Assets);

    // Results panel can be deferred so host can paint butterflies behind the card
    if (ended && !(opts && opts.skipResults)) drawResults(cx, Assets, W, H, playTop);
  }

  /**
   * Logs and fences run right across the lane, so it is plain which lane they block.
   * Hay, rocks and wheelbarrows stand tall: those she goes around.
   */
  function drawObstacle(cx, Assets, e, x, y, sc, laneW) {
    if (e.type === 'branch') { drawBranch(cx, x, y, sc, laneW); return; }
    const img = imgFor(Assets, ART.obs(e.type));
    let h = propHeight('ob', e.type, sc);
    if (!img || !img.width) { drawObstacleFallback(cx, e, x, y, sc * PROP_SCALE); return; }
    cx.fillStyle = 'rgba(40, 28, 12, 0.3)';
    cx.beginPath();
    cx.ellipse(x, y + 2, laneW * 0.46, Math.max(5, 9 * sc), 0, 0, 7);
    cx.fill();
    const one = h * (img.width / img.height);
    if (e.type !== 'fence' && e.type !== 'log') {
      const w = Math.min(one, laneW * 1.02);
      h = w * (img.height / img.width);
      cx.drawImage(img, x - w / 2, y - h, w, h);
      return;
    }
    // The art has a little empty edge, so pieces overlap to join up
    const n = Math.max(1, Math.round(laneW / (one * 0.86)));
    const w = Math.min(laneW / (n * 0.86 + 0.14) * 1.06, one * 1.25);
    const span = w * 0.86;
    const ph = Math.min(h, w * (img.height / img.width) * 1.15);
    for (let i = 0; i < n; i++) cx.drawImage(img, x + (i - (n - 1) / 2) * span - w / 2, y - ph, w, ph);
  }

  /** A blossom branch across two posts: swipe down to go under. */
  function drawBranch(cx, x, y, sc, laneW) {
    const h = H * HAVEN_H_RATIO * 1.02 * sc;
    const half = laneW * 0.47;
    const bar = y - h * 0.86;
    cx.save();
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.fillStyle = 'rgba(40, 28, 12, 0.28)';
    [-1, 1].forEach((side) => {
      cx.beginPath(); cx.ellipse(x + side * half, y + 1, h * 0.1, h * 0.035, 0, 0, 7); cx.fill();
    });
    const wood = (w, col) => {
      cx.strokeStyle = col; cx.lineWidth = w;
      cx.beginPath();
      cx.moveTo(x - half, y); cx.lineTo(x - half, bar);
      cx.moveTo(x + half, y); cx.lineTo(x + half, bar);
      cx.moveTo(x - half * 1.1, bar + h * 0.02);
      cx.quadraticCurveTo(x, bar - h * 0.07, x + half * 1.1, bar + h * 0.02);
      cx.stroke();
    };
    wood(h * 0.105, '#4a2c14');
    wood(h * 0.07, '#a06a38');
    const n = Math.max(5, Math.round(half * 2 / (h * 0.2)));
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1;
      const lx = x + u * half * 1.05;
      const drop = h * (i % 2 ? 0.2 : 0.11);
      cx.fillStyle = i % 2 ? '#5fae4c' : '#7cc45a';
      cx.strokeStyle = '#3c7a30';
      cx.lineWidth = Math.max(1, h * 0.012);
      cx.beginPath();
      cx.moveTo(lx - h * 0.09, bar);
      cx.quadraticCurveTo(lx - h * 0.1, bar + drop, lx, bar + drop + h * 0.05);
      cx.quadraticCurveTo(lx + h * 0.1, bar + drop, lx + h * 0.09, bar);
      cx.closePath(); cx.fill(); cx.stroke();
    }
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1;
      drawDaisy(cx, x + u * half, bar + h * (0.02 + 0.05 * (i % 2)), h * 0.075, i % 2 ? '#ff9fb2' : '#ffffff');
    }
    cx.restore();
  }

  function drawDaisy(cx, x, y, r, petals) {
    cx.fillStyle = petals;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      cx.beginPath(); cx.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, 0, 7); cx.fill();
    }
    cx.fillStyle = '#ffc928';
    cx.beginPath(); cx.arc(x, y, r * 0.38, 0, 7); cx.fill();
  }

  const fireflyArt = [1, 2].map((n) => { const im = new Image(); const fill = () => { if (window.Assets && !(Assets.ready && window.HavensGarden && HavensGarden.getState() !== 'BOOT')) setTimeout(fill, 250); else im.src = './assets/runner/firefly-' + n + '.webp'; }; fill(); return im; });
  /** A smiling firefly with a tail light that breathes. s = body size on screen; turn = -1 faces left. */
  function drawFirefly(cx, x, y, s, turn) {
    const now = performance.now();
    const pulse = 0.78 + 0.22 * Math.sin(now / 260 + x * 0.05);
    const side = turn < 0 ? -1 : 1;
    const gx = x - side * s * 0.42, gy = y + s * 0.38; // the light sits in the tail
    const g = cx.createRadialGradient(gx, gy, 1, gx, gy, s * 1.15);
    g.addColorStop(0, 'rgba(255, 246, 160, ' + (0.9 * pulse).toFixed(2) + ')');
    g.addColorStop(0.4, 'rgba(255, 220, 90, ' + (0.36 * pulse).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255, 214, 80, 0)');
    cx.fillStyle = g;
    cx.beginPath(); cx.arc(gx, gy, s * 1.15, 0, 7); cx.fill();
    const im = fireflyArt[((now / 70 + x) | 0) & 1];
    if (!im.naturalWidth) return;
    cx.save();
    cx.translate(x, y);
    cx.scale(side, 1);
    cx.rotate(Math.sin(now / 420 + x * 0.03) * 0.07);
    cx.drawImage(im, -s * 0.95, -s * 0.95, s * 1.9, s * 1.9);
    cx.restore();
  }

  /** What she is picking in this world, flower or firefly, standing on (x, y). */
  function drawPick(cx, Assets, type, x, y, h) {
    if (type === 'firefly') drawFirefly(cx, x, y - h * 0.5, h * 0.7);
    else drawSprite(cx, imgFor(Assets, ART.flower(type)), x, y, h);
  }

  function drawCoin(cx, x, y, r) {
    cx.fillStyle = '#ffd23c'; cx.strokeStyle = '#9a6a12'; cx.lineWidth = Math.max(1.5, r * 0.14);
    cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke();
    drawDaisy(cx, x, y, r * 0.62, '#fff8e0');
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
    const h = propHeight('flower', 'power', sc) * 0.72;
    const cy = y - h * 0.62 - bob;
    const can = e.type === 'magnet';
    // Golden glow marks it as special; the picture says what it does
    const glow = cx.createRadialGradient(x, cy, 2, x, cy, h * 0.85);
    glow.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
    glow.addColorStop(0.55, can ? 'rgba(130, 205, 255, 0.55)' : 'rgba(255, 210, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cx.fillStyle = glow;
    cx.beginPath();
    cx.arc(x, cy, h * 0.85, 0, 7);
    cx.fill();
    // Ted: glowing flight butterfly never dress-pink — yellow/orange kit only
    const img = kitImg(Assets_ref, can
      ? ['wateringCan']
      : ['kitBflyYellowComposite', 'kitBflyOrangeComposite', 'butterfly02', 'butterfly01']);
    if (img && img.width) {
      const w = Math.min(h * 1.25, h * (img.width / img.height));
      const ih = w * (img.height / img.width);
      cx.drawImage(img, x - w / 2, cy - ih / 2, w, ih);
    }
  }

  /**
   * Ted T: one wing shield in FRONT covering her whole body (neck → feet).
   * Left + right wings share a hinge and overlap at the spine (no cute butterfly
   * face — that kit body faces the camera). Haven's body is not drawn underneath.
   */
  /** Half-width of composite butterfly art (opaque tips ≈ x 44..468 on 512 canvas). */
  function wingHalfWidth(scX) {
    return Math.max(36, (256 - 40) * scX + 2);
  }

  /** Clamp butterfly center so both tips stay on screen in every lane. */
  function clampWingCenterX(gx, halfW) {
    const pad = 6;
    const minX = pad + halfW;
    const maxX = W - pad - halfW;
    if (maxX <= minX) return W * 0.5;
    return Math.max(minX, Math.min(maxX, gx));
  }

  /** Last boost draw metrics (visreg / shots) — wing span ≈ Haven shoulders. */
  let lastBoostDraw = null;

  /**
   * Ted 194 Batch K: haven-boost-multi-1..4 — full figure with clean wings on her back.
   * Draw like haven-run frames (same feet / drawH), flap ~10/sec.
   */
  function drawBoostFlap(cx, gx, gy, drawH, leanTilt, Assets) {
    const A = Assets || window.Assets;
    const frame = 1 + (((performance.now() / 100) | 0) % 4);
    const key = 'runner_haven_boost_multi_' + frame;
    let img = A && A.get && A.get(key);
    if (!(img && img.width)) {
      try {
        if (A && A.loadKeys) {
          A.loadKeys([
            'runner_haven_boost_multi_1', 'runner_haven_boost_multi_2',
            'runner_haven_boost_multi_3', 'runner_haven_boost_multi_4'
          ]);
        }
      } catch (e) {}
      img = A && A.get && A.get(key);
    }
    if (!(img && img.width)) return false;
    // Same footing as run frames — feet at gy, height = drawH (scales with Haven 0.272)
    const dw = drawH * (img.width / img.height);
    const dh = drawH;
    const wx = clampWingCenterX(gx, dw * 0.48);
    const top = gy - dh;
    cx.save();
    if (leanTilt) {
      cx.translate(wx, gy);
      cx.rotate(leanTilt * 0.1);
      cx.drawImage(img, -dw / 2, -dh, dw, dh);
    } else {
      cx.drawImage(img, wx - dw / 2, top, dw, dh);
    }
    cx.restore();
    lastBoostDraw = { wx, top, dw, dh, drawH, shoulderW: dw * 0.62, wingSpan: dw, havenH: drawH, frame };
    return true;
  }

  /**
   * Ted 193 fallback: ONE finished boost PNG — multi-color lobes on her BACK.
   * Used only when Batch K flap frames are missing.
   */
  function drawBakedBoost(cx, gx, gy, drawH, leanTilt) {
    const keys = [
      'runner_haven_boost_multi',
      // Fallbacks keep a one-piece bake if multi missing (never pink kit by default)
      'runner_haven_boost_orange', 'runner_haven_boost_blue', 'runner_haven_boost_yellow'
    ];
    let img = null;
    for (let i = 0; i < keys.length; i++) {
      img = Assets && Assets.get && Assets.get(keys[i]);
      if (img && img.width) break;
      img = null;
    }
    if (!(img && img.width)) {
      try {
        if (Assets && Assets.loadKeys) {
          Assets.loadKeys([
            'runner_haven_boost_multi',
            'runner_haven_boost_orange', 'runner_haven_boost_blue',
            'runner_haven_boost_yellow', 'runner_haven_boost_pink'
          ]);
        }
      } catch (e) {}
      for (let i = 0; i < keys.length; i++) {
        img = Assets && Assets.get && Assets.get(keys[i]);
        if (img && img.width) break;
        img = null;
      }
    }
    if (!(img && img.width)) {
      // Fallback only if bake missing — still one piece, no head overlay
      return drawMonarchRunnerWings(cx, gx, gy, drawH, leanTilt);
    }
    // Body width (shoulders→hips span) — wider than head (~0.3), not full height
    const bodyW = drawH * 0.62;
    const sc = bodyW / img.width;
    let dw = img.width * sc;
    let dh = img.height * sc;
    if (dw > W * 0.78) {
      const f = (W * 0.78) / dw;
      dw *= f; dh *= f;
    }
    const wx = clampWingCenterX(gx, dw * 0.48);
    // Ted 193: wings on her BACK — nest the wing V under her head so only the
    // back of her head peeks at the top; most of Haven shows around/through.
    // (Bake is wings-only; Haven's drawn head is the peek.)
    const neckY = gy - drawH * 0.78;
    const top = neckY - dh * 0.22;
    // Soft contact shadow under the figure (only extra draw)
    cx.save();
    cx.fillStyle = 'rgba(40, 28, 12, 0.22)';
    cx.beginPath();
    cx.ellipse(wx, gy + 2, Math.max(18, dw * 0.28), Math.max(5, drawH * 0.028), 0, 0, 7);
    cx.fill();
    cx.restore();
    cx.save();
    if (leanTilt) {
      cx.translate(wx, top + dh * 0.55);
      cx.rotate(leanTilt * 0.1);
      cx.drawImage(img, -dw / 2, -dh * 0.55, dw, dh);
    } else {
      cx.drawImage(img, wx - dw / 2, top, dw, dh);
    }
    cx.restore();
    lastBoostDraw = { wx, top, dw, dh, drawH, shoulderW: bodyW, wingSpan: dw, havenH: drawH };
    return wx;
  }

  /** Force alpha=255 on painted pixels only; strip navy T / mid+lower sliver completely. */
  const opaqueWingCache = Object.create(null);
  function opaqueWingPaint(img, key) {
    if (!img || !img.width) return null;
    const k = key + ':v11:' + img.width + 'x' + img.height;
    if (opaqueWingCache[k]) return opaqueWingCache[k];
    try {
      const c = document.createElement('canvas');
      c.width = img.width | 0;
      c.height = img.height | 0;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const id = x.getImageData(0, 0, c.width, c.height);
      const d = id.data;
      const w = c.width | 0;
      const h = c.height | 0;
      // Mid seam + below hinge (Ted: navy sliver between AND under the wings)
      const x0 = (w * 0.26) | 0;
      const x1 = (w * 0.74) | 0;
      const spine0 = (w * 0.38) | 0;
      const spine1 = (w * 0.62) | 0;
      const y0 = (h * 0.02) | 0;
      const y1 = (h * 0.99) | 0;
      // Extra: lower notch between wing lobes (where navy most often leaks)
      const notchY0 = (h * 0.42) | 0;
      const notchY1 = (h * 0.95) | 0;
      for (let i = 0; i < d.length; i += 4) {
        const px = ((i / 4) % w) | 0;
        const py = ((i / 4) / w) | 0;
        const a = d[i + 3];
        if (a <= 8) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = (r + g + b) / 3;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        const navyBias = b >= r && b >= g && b > 40;
        // Spine column: wipe ALL dark / navy body + T-fill (Ted: no navy between wings)
        if (px >= spine0 && px < spine1 && py >= y0 && py < y1) {
          if (lum < 175 || (navyBias && lum < 210) || (spread < 40 && lum < 140)) {
            d[i + 3] = 0;
            continue;
          }
        }
        // Lower cleft between upper/lower lobes — wipe any navy/dark wedge
        if (px >= spine0 - 12 && px < spine1 + 12 && py >= notchY0 && py < notchY1
          && (navyBias && lum < 190 || lum < 100)) {
          d[i + 3] = 0;
          continue;
        }
        if (px >= x0 && px < x1 && py >= y0 && py < y1) {
          // Dark navy / near-black fill (including muted blue-navy slivers)
          const navy = navyBias && lum < 145 && spread < 100;
          const dark = lum < 90 && spread < 65;
          if (navy || dark) {
            d[i + 3] = 0;
            continue;
          }
        }
        d[i + 3] = 255;
      }
      x.putImageData(id, 0, 0);
      opaqueWingCache[k] = c;
      return c;
    } catch (e) {
      return img;
    }
  }

  /**
   * Ted: ONE painted wing composite (L/R slid together in the PNG so bases meet).
   * No navy T-fill. Top V open for the v0.1.159 rear head.
   */
  function drawMonarchRunnerWings(cx, gx, gy, drawH, leanTilt) {
    const kitName = COSTUMES[worldId] ? COSTUMES[worldId].kit : 'Orange';
    const kit = 'kitBfly' + kitName;
    let comp = Assets && Assets.get && Assets.get(kit + 'Composite');
    if (!(comp && comp.width)) {
      try {
        if (Assets && Assets.ensureScene) Assets.ensureScene('runner');
        if (Assets && Assets.loadKeys) {
          Assets.loadKeys([
            'kitBflyOrangeComposite', 'kitBflyBlueComposite',
            'kitBflyYellowComposite', 'kitBflyPinkComposite'
          ]);
        }
      } catch (e) {}
      comp = Assets && Assets.get && Assets.get(kit + 'Composite');
      if (!(comp && comp.width)) return gx;
    }
    const paint = opaqueWingPaint(comp, kit) || comp;
    const hinge = (Assets.kitButterflyHinge && Assets.kitButterflyHinge())
      || (window.KIT_BFLY_HINGE) || { x: 256, y: 246, canvas: 512 };
    const canvas = hinge.canvas || 512;
    const hx = hinge.x;
    const hy = hinge.y;
    const upperPx = 182;
    const lowerPx = 160;
    const spanPx = upperPx + lowerPx;
    const neckY = gy - drawH * 0.90;
    // Fallback path matches baked body-width span (Ted 193)
    const shoulderW = drawH * 0.62;
    let sc = shoulderW / Math.max(1, wingHalfWidth(1) * 2);
    let scX = sc;
    let scY = sc * (spanPx / 300);
    for (let guard = 0; guard < 8; guard++) {
      const halfTry = wingHalfWidth(scX);
      if (halfTry * 2 + 16 <= Math.min(W * 0.72, shoulderW * 1.15)) break;
      const factor = Math.max(0.5, Math.min(W * 0.72, shoulderW * 1.15) / (halfTry * 2));
      scX *= factor;
      scY *= factor;
    }
    const halfW = wingHalfWidth(scX);
    const wx = clampWingCenterX(gx, halfW);
    const hingeY = neckY + upperPx * scY * 0.55;
    cx.save();
    cx.translate(wx, hingeY);
    if (leanTilt) cx.rotate(leanTilt * 0.12);
    cx.save();
    cx.scale(scX, scY);
    cx.translate(-hx, -hy);
    cx.globalAlpha = 1;
    cx.drawImage(paint, 0, 0, canvas, canvas);
    cx.restore();
    cx.restore();
    drawMonarchRunnerWings._last = {
      wx, neckY, hingeY, scY, halfW,
      gapW: Math.max(18, 48 * scY),
      notchY: neckY + 14 * scY
    };
    lastBoostDraw = { wx, top: neckY, dw: halfW * 2, dh: spanPx * scY, drawH, shoulderW, wingSpan: halfW * 2, havenH: drawH };
    return wx;
  }

  function drawJetpackHead(cx, gx, gy, drawH) {
    const meta = drawMonarchRunnerWings._last || {};
    const notchY = meta.notchY != null ? meta.notchY : (gy - drawH * 0.82);
    let paint = Assets && Assets.get && (
      Assets.get('runner_haven_boost_head') || Assets.get('havenBoostHead')
    );
    if (!(paint && paint.width)) {
      try {
        if (Assets && Assets.loadKeys) Assets.loadKeys(['runner_haven_boost_head']);
      } catch (e) {}
      paint = Assets && Assets.get && Assets.get('runner_haven_boost_head');
    }
    // Natural rear-head size like v0.1.159 — not a tiny tan blob in the V
    const headW = Math.max(68, Math.min(drawH * 0.56, W * 0.32));
    if (paint && paint.width) {
      const headH = headW * (paint.height / paint.width);
      // Nest scalp into the V; pigtails + red ties read at full painted size
      const top = notchY - headH * 0.78;
      cx.drawImage(paint, gx - headW / 2, top, headW, headH);
      return;
    }
    // Fallback: soft painted blonde rear head (never a flat beige ball)
    const headH = headW * 0.95;
    const cx0 = gx;
    const cy0 = notchY - headH * 0.22;
    cx.save();
    const grad = cx.createRadialGradient(cx0 - headW * 0.1, cy0 - headH * 0.15, headW * 0.1, cx0, cy0, headW * 0.55);
    grad.addColorStop(0, '#F3DE9A');
    grad.addColorStop(0.45, '#E8C878');
    grad.addColorStop(0.8, '#D4A85A');
    grad.addColorStop(1, '#C09048');
    cx.fillStyle = grad;
    cx.beginPath();
    cx.ellipse(cx0, cy0, headW * 0.42, headH * 0.48, 0, 0, 7);
    cx.fill();
    cx.strokeStyle = 'rgba(150, 110, 55, 0.55)';
    cx.lineWidth = Math.max(1, headW * 0.03);
    cx.beginPath();
    cx.moveTo(cx0, cy0 - headH * 0.42);
    cx.lineTo(cx0, cy0 + headH * 0.2);
    cx.stroke();
    cx.strokeStyle = 'rgba(180, 140, 70, 0.45)';
    cx.lineWidth = Math.max(1, headW * 0.025);
    for (const s of [-1, 1]) {
      cx.beginPath();
      cx.moveTo(cx0 + s * headW * 0.04, cy0 - headH * 0.35);
      cx.quadraticCurveTo(cx0 + s * headW * 0.28, cy0 - headH * 0.05, cx0 + s * headW * 0.34, cy0 + headH * 0.18);
      cx.stroke();
    }
    for (const s of [-1, 1]) {
      const px = cx0 + s * headW * 0.38;
      const py = cy0 - headH * 0.18;
      cx.fillStyle = '#E8C878';
      cx.beginPath();
      cx.moveTo(px - s * headW * 0.02, py);
      cx.quadraticCurveTo(px + s * headW * 0.16, py - headH * 0.12, px + s * headW * 0.14, py + headH * 0.1);
      cx.quadraticCurveTo(px + s * headW * 0.06, py + headH * 0.16, px - s * headW * 0.02, py + headH * 0.06);
      cx.closePath();
      cx.fill();
      cx.fillStyle = '#E03A3A';
      cx.beginPath();
      cx.ellipse(px + s * headW * 0.02, py + headH * 0.02, headW * 0.07, headH * 0.055, 0, 0, 7);
      cx.fill();
    }
    cx.restore();
  }

  function drawHavenAccent(cx, x, y, h, accent) {
    // Ted: Haven's look is short pigtails + red ties only — never a hair clip / bee / daisy
    if (!accent || accent === 'none' || accent === 'classic'
        || accent === 'butterfly' || accent === 'bee' || accent === 'daisy') {
      return;
    }
    const hx = x;
    const hy = y - h * 0.92;
    if (accent === 'butterfly') {
      // A real butterfly resting in her hair, same art as the rest of the meadow
      const bf = kitImg(Assets_ref, ['butterfly01', 'bugButterfly']);
      if (bf && bf.width) {
        const bh = h * 0.2;
        const bw = bh * (bf.width / bf.height);
        cx.save();
        cx.translate(hx + h * 0.05, hy + h * 0.03);
        cx.rotate(0.22);
        cx.scale(0.88 + 0.12 * Math.sin(performance.now() / 240), 1);
        cx.drawImage(bf, -bw / 2, -bh / 2, bw, bh);
        cx.restore();
      }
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

  /** Tiny heart for a healed knee slot (Ted 237). */
  function drawHeartIcon(cx, cx0, cy0, size, pop) {
    const s = size * (pop || 1);
    cx.save();
    cx.translate(cx0, cy0);
    cx.fillStyle = '#E23A5A';
    cx.strokeStyle = '#5a2030';
    cx.lineWidth = Math.max(1.6, s * 0.06);
    cx.beginPath();
    const u = s * 0.42;
    cx.moveTo(0, u * 0.55);
    cx.bezierCurveTo(u, -u * 0.15, u * 1.05, -u * 0.85, 0, -u * 0.35);
    cx.bezierCurveTo(-u * 1.05, -u * 0.85, -u, -u * 0.15, 0, u * 0.55);
    cx.closePath();
    cx.fill();
    cx.stroke();
    cx.restore();
  }

  /** Ted 237: chick counter beside the knee row — "3/5" + small chick. */
  function drawChickHud(cx, kneeLayout) {
    if (goalCard || ended) return;
    const n = chicksCarried | 0;
    const lay = kneeLayout || {};
    const size = lay.size || Math.max(28, Math.min(KNEE_ICON, Math.floor((W - 40) / 6)));
    const y = lay.y != null ? lay.y : ((goalHudBottom || (playTop + 54)) + 6 + size / 2);
    const chipW = Math.max(64, size * 2.25);
    const chipH = size + 10;
    // from Ted: keep whole "n/5" chip on screen (was clipping at the right edge)
    const prefer = (lay.bx != null ? lay.bx + lay.bw + 8 : W * 0.72);
    const x = Math.max(8, Math.min(W - chipW - 8, prefer));
    const yTop = y - chipH / 2;
    cx.save();
    cx.fillStyle = 'rgba(255, 248, 231, 0.94)';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, yTop, chipW, chipH, 8);
    else cx.rect(x, yTop, chipW, chipH);
    cx.fill();
    cx.stroke();
    // Small chick pip
    const img = kitImg(Assets, ['sbLostChick']);
    const ch = Math.min(size * 0.85, chipH - 8);
    const cxChick = x + 6 + ch / 2;
    const cyChick = y + ch * 0.12;
    if (!drawSprite(cx, img, cxChick, cyChick, ch)) {
      cx.fillStyle = '#FFD76A';
      cx.beginPath();
      cx.ellipse(cxChick, y, ch * 0.28, ch * 0.32, 0, 0, 7);
      cx.fill();
    }
    cx.fillStyle = '#3a2a18';
    cx.font = '800 ' + Math.round(size * 0.55) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    cx.fillText(n + '/' + CHICK_CARRY_MAX, x + ch + 12, y + 1);
    cx.restore();
  }

  /** Small painted Mama pop under the HUD (~1.5s) — heal heart or bonus coins. */
  function drawMamaPop(cx, kneeLayout) {
    if (mamaPopT <= 0 || goalCard || ended) return;
    const lay = kneeLayout || {};
    const size = lay.size || 30;
    // from Ted: sit below knee row AND below Butterfly Meadow label — never cover other labels
    const kneesBot = lay.by != null ? lay.by + lay.bh : ((goalHudBottom || (playTop + 54)) + size + 14);
    const yBase = Math.max(kneesBot + 10, (worldLabelBottom || kneesBot) + 10);
    const w = Math.min(W - 28, mamaPopKind === 'coins' ? 168 : 176);
    const h = 52;
    const x = (W - w) / 2;
    const u = Math.min(1, mamaPopT / 1.5);
    const slide = Math.min(1, (1.5 - mamaPopT) / 0.18, mamaPopT / 0.25);
    const y = yBase + (1 - slide) * -8;
    cx.save();
    cx.globalAlpha = Math.min(1, slide);
    cx.fillStyle = 'rgba(255, 248, 231, 0.96)';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(x, y, w, h, 12);
    else cx.rect(x, y, w, h);
    cx.fill();
    cx.stroke();
    const hen = kitImg(Assets, ['sbMommyHen']);
    if (hen && hen.width) {
      const hh = h * 0.78;
      const hw = hh * (hen.width / hen.height);
      cx.drawImage(hen, x + 8, y + h - 4 - hh, hw, hh);
    }
    cx.fillStyle = '#3a2a18';
    cx.font = '800 15px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    if (mamaPopKind === 'coins') {
      cx.fillText('Bonus coins!', x + 58, y + h * 0.38);
      drawCoin(cx, x + 70, y + h * 0.72, 14);
      cx.fillStyle = '#C47A18';
      cx.font = '800 16px Fredoka, system-ui, sans-serif';
      cx.fillText('+' + (mamaPopCoins || 5), x + 92, y + h * 0.72);
    } else {
      cx.fillText('Back to Mama!', x + 58, y + h * 0.38);
      drawHeartIcon(cx, x + 72, y + h * 0.72, 18, 1 + Math.sin(u * Math.PI) * 0.15);
      cx.fillStyle = '#5a4030';
      cx.font = '700 12px Fredoka, system-ui, sans-serif';
      cx.fillText('Knee better!', x + 88, y + h * 0.72);
    }
    cx.restore();
  }

  function drawPowerHud(cx) {
    if (magnetT <= 0 && flightT <= 0) return;
    // Kid-friendly: colored timer pip only — no "Flying!" debug label
    const y = playTop + 208;
    cx.save();
    if (magnetT > 0) {
      cx.fillStyle = 'rgba(255,250,240,0.92)';
      cx.fillRect(12, y, 118, 18);
      cx.fillStyle = '#7ec8ff';
      cx.fillRect(14, y + 2, 114 * Math.min(1, magnetT / 6), 14);
      cx.strokeStyle = '#1e1814';
      cx.lineWidth = 2;
      cx.strokeRect(12, y, 118, 18);
    }
    if (flightT > 0) {
      const yy = magnetT > 0 ? y + 24 : y;
      cx.fillStyle = 'rgba(255,250,240,0.92)';
      cx.fillRect(12, yy, 118, 18);
      cx.fillStyle = COSTUMES[worldId].dot;
      cx.fillRect(14, yy + 2, 114 * (flightT / COSTUME_SEC), 14);
      cx.strokeStyle = '#1e1814';
      cx.lineWidth = 2;
      cx.strokeRect(12, yy, 118, 18);
      // Tiny wing pip so kids know what the bar is
      cx.fillStyle = '#1e1814';
      cx.font = '800 12px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'left';
      cx.fillText('🦋', 16, yy + 14);
    }
    cx.restore();
  }

  /** Cartoon bandage (peach pad + soft dots) — never a medical red cross. */
  function drawBandageIcon(cx, cx0, cy0, size, on, pop) {
    const s = size * (pop || 1);
    const hw = s * 0.50;
    const hh = s * 0.30;
    cx.save();
    cx.translate(cx0, cy0);
    cx.rotate(-0.18);
    if (on) {
      // Peach adhesive pad
      cx.fillStyle = '#F6C9A8';
      cx.strokeStyle = '#8B5A3C';
      cx.lineWidth = Math.max(2, s * 0.07);
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(-hw, -hh, hw * 2, hh * 2, Math.max(4, s * 0.18));
      else cx.rect(-hw, -hh, hw * 2, hh * 2);
      cx.fill();
      cx.stroke();
      // Soft gauze middle
      cx.fillStyle = '#FFF6EE';
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(-hw * 0.42, -hh * 0.62, hw * 0.84, hh * 1.24, 2);
      else cx.rect(-hw * 0.42, -hh * 0.62, hw * 0.84, hh * 1.24);
      cx.fill();
      // Tiny cute dots (not a cross)
      cx.fillStyle = '#E89A7A';
      [[-0.12, -0.12], [0.12, -0.12], [0, 0.14]].forEach(([dx, dy]) => {
        cx.beginPath();
        cx.arc(hw * dx * 2, hh * dy * 2, Math.max(1.4, s * 0.05), 0, 7);
        cx.fill();
      });
    } else {
      // Used / lost — clearly faded ghost bandage
      cx.globalAlpha = 0.28;
      cx.fillStyle = '#c8b8a8';
      cx.strokeStyle = 'rgba(90,64,48,0.35)';
      cx.lineWidth = Math.max(1.6, s * 0.06);
      cx.beginPath();
      if (cx.roundRect) cx.roundRect(-hw, -hh, hw * 2, hh * 2, Math.max(4, s * 0.18));
      else cx.rect(-hw, -hh, hw * 2, hh * 2);
      cx.fill();
      cx.stroke();
    }
    cx.restore();
  }

  /**
   * Ted: 5 large bandage icons in a clear row directly under the goal bar
   * (≥28px each, high contrast). Lost knee pops visibly. Healed slots → hearts.
   * Returns layout so the chick counter can sit beside the row.
   */
  function drawKneesHud(cx) {
    if (goalCard || ended) return null;
    const size = Math.max(28, Math.min(KNEE_ICON, Math.floor((W - 40) / 7)));
    const gap = Math.max(6, Math.round(size * 0.22));
    const rowW = KNEES_MAX * size + (KNEES_MAX - 1) * gap;
    const x0 = (W - rowW) / 2 + size / 2 - 18; // leave room for chick chip on the right
    const y = (goalHudBottom || (playTop + 54)) + 6 + size / 2;
    cx.save();
    const padX = 10;
    const padY = 6;
    cx.fillStyle = 'rgba(255, 248, 231, 0.94)';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    const bx = x0 - size / 2 - padX;
    const by = y - size / 2 - padY;
    const bw = rowW + padX * 2;
    const bh = size + padY * 2;
    cx.beginPath();
    if (cx.roundRect) cx.roundRect(bx, by, bw, bh, 8);
    else cx.rect(bx, by, bw, bh);
    cx.fill();
    cx.stroke();

    for (let i = 0; i < KNEES_MAX; i++) {
      const x = x0 + i * (size + gap);
      const on = i < kneesLeft;
      let pop = 1;
      if (kneePopT > 0 && i === kneePopSlot) {
        const u = kneePopT / KNEE_POP_SEC;
        pop = 1 + Math.sin(u * Math.PI) * 0.55;
        cx.save();
        cx.globalAlpha = Math.min(1, u * 1.2);
        cx.strokeStyle = '#E23A5A';
        cx.lineWidth = 3;
        cx.beginPath();
        cx.arc(x, y, size * (0.55 + (1 - u) * 0.7), 0, 7);
        cx.stroke();
        cx.restore();
      }
      if (on && kneeHearts[i]) drawHeartIcon(cx, x, y, size, pop);
      else drawBandageIcon(cx, x, y, size, on, pop);
    }
    // from Ted: while Mama pop is up, suppress Oh no! so labels never fight
    if (ohNoT > 0 && mamaPopT <= 0) {
      const u = Math.min(1, ohNoT / Math.max(0.01, OH_NO_SEC));
      const labelBot = worldLabelBottom || (y + size / 2 + 40);
      const oy = labelBot + 36 + Math.sin(u * Math.PI) * 4;
      cx.globalAlpha = Math.min(1, u * 1.5);
      cx.font = '800 ' + Math.round(26 + (1 - Math.min(1, u)) * 8) + 'px Fredoka, system-ui, sans-serif';
      cx.textAlign = 'center';
      cx.lineJoin = 'round';
      cx.lineWidth = 7;
      cx.strokeStyle = '#5a3820';
      cx.fillStyle = '#fff3b0';
      cx.strokeText('Oh no!', W / 2, oy);
      cx.fillText('Oh no!', W / 2, oy);
    }
    cx.restore();
    return { size, x0, y, bx, by, bw, bh };
  }

  function drawWorldNameHud(cx) {
    const name = theme().name + ' · Level ' + level;
    cx.save();
    cx.font = '800 15px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const tw = Math.max(80, cx.measureText(name).width + 18);
    const x = W / 2 - tw / 2;
    // Directly under the knees cream row (above banner / swipe tip)
    const kneesBot = (goalHudBottom || (playTop + 54)) + 6 + KNEE_ICON + 8;
    const y = kneesBot + 4;
    cx.fillStyle = 'rgba(255,248,231,0.96)';
    cx.fillRect(x, y, tw, 24);
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.2;
    cx.strokeRect(x, y, tw, 24);
    cx.fillStyle = '#1e1814';
    cx.fillText(name, W / 2, y + 17);
    worldLabelBottom = y + 24;
    cx.restore();
  }

  /**
   * Jump tip only when a log is coming (Ted 194: no start text card —
   * Level 1 swipe uses painted L/R arrows beside Haven instead).
   */
  function drawKidSwipeHint(cx) {
    const logAhead = (duskT < 25 || jumpHintT > 0) && jumpT <= 0 && flightT <= 0
      && entities.some((e) => e.kind === 'ob' && e.mode === 'jump' && !e.hit && e.lane === lane && e.z < 1.5 && e.z > 0.2);
    if (calloutT > 0 || goalCelebrateT > 0 || ended || ohNoT > 0) return;
    if (!logAhead) return;
    const msg = 'Swipe up to jump!';
    cx.save();
    cx.font = '800 17px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const tw = Math.min(W - 48, Math.max(150, cx.measureText(msg).width + 24));
    const th = 28;
    const landscape = W > H * 1.05;
    const x = landscape ? Math.max(10, W - tw - 14) : (W - tw) / 2;
    // Sit well below Goal + bandages — never cover the HUD
    const y = Math.max(
      (goalHudBottom || (playTop + 54)) + KNEE_ICON + 36,
      landscape
        ? Math.max(playTop + 72, (worldLabelBottom || (playTop + 90)) + 6)
        : Math.max(playTop + 152, (worldLabelBottom || (playTop + 130)) + 10)
    );
    cx.fillStyle = 'rgba(255,248,231,0.96)';
    cx.fillRect(x, y, tw, th);
    cx.strokeStyle = '#2A2218';
    cx.lineWidth = 2.2;
    cx.strokeRect(x, y, tw, th);
    cx.fillStyle = '#1e1814';
    cx.fillText(msg, x + tw / 2, y + 19);
    cx.restore();
  }

  /** Small painted L/R arrow pair beside Haven (Ted 194). Never over Goal. */
  function drawSwipeArrowPair(cx) {
    if (swipeArrowT <= 0 || goalCard || ended || level !== 1 || isNight()) return;
    if (ohNoT > 0 || goalCelebrateT > 0 || flightT > 0) return;
    const havenH = H * HAVEN_H_RATIO;
    const foot = havenFootY();
    const hx = laneX || laneXs()[1];
    // Mid-torso height — clear of Goal bar and bandage row
    const hudFloor = (goalHudBottom || (playTop + 54)) + KNEE_ICON + 18;
    const ay = Math.max(hudFloor + 28, foot - havenH * 0.48);
    const gap = Math.max(42, havenH * 0.42);
    const sc = Math.max(0.72, Math.min(1.15, havenH / 220));
    const pulse = 0.82 + 0.18 * Math.sin(performance.now() / 160);
    const fade = Math.min(1, swipeArrowT / 0.4);
    cx.save();
    cx.globalAlpha = fade * pulse;
    paintSideArrow(cx, hx - gap, ay, -1, sc);
    paintSideArrow(cx, hx + gap, ay, 1, sc);
    cx.restore();
  }

  /** One Bees-style painted chevron: dir -1 left, +1 right. */
  function paintSideArrow(cx, x, y, dir, sc) {
    cx.save();
    cx.translate(x, y);
    cx.scale(dir < 0 ? -sc : sc, sc);
    // Soft cream halo so it reads on path dirt
    cx.fillStyle = 'rgba(255,248,231,0.55)';
    cx.beginPath();
    cx.ellipse(0, 0, 26, 18, 0, 0, 7);
    cx.fill();
    cx.beginPath();
    cx.moveTo(18, 0);
    cx.lineTo(-10, -14);
    cx.lineTo(-10, 14);
    cx.closePath();
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 3.6;
    cx.lineJoin = 'round';
    cx.stroke();
    cx.fillStyle = '#2a9fd8';
    cx.fill();
    cx.restore();
  }

  function drawCallout(cx) {
    // Ted 242: Mama pop and chase callout never share the screen
    if (calloutT <= 0 || ended || goalCelebrateT > 0 || mamaPopT > 0) return;
    // Knee hits own their "Oh no!" under the world label — skip duplicate callout
    if (ohNoT > 0) return;   // one message at a time: sideways they landed on top of each other
    const inU = Math.min(1, (1.5 - calloutT) / 0.16);
    const size = Math.round(26 * tallScale() * (0.6 + 0.4 * inU) + 2 * Math.sin(performance.now() / 90));
    // Sit below world-name chip when present
    const baseY = Math.max(
      playTop + 178 + (tallScale() - 1) * 40,
      (worldLabelBottom || (playTop + 150)) + 40
    );
    const low = H < 520 && W > H; // sideways phone: beside the path, not across her head
    const atX = low ? W * 0.17 : W / 2, atY = low ? H * 0.6 : baseY;
    cx.save();
    cx.globalAlpha = Math.min(1, calloutT / 0.3);
    cx.font = '800 ' + size + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.lineJoin = 'round';
    cx.lineWidth = 7;
    cx.strokeStyle = '#5a3820';
    cx.fillStyle = '#fff3b0';
    cx.strokeText(calloutText, atX, atY);
    cx.fillText(calloutText, atX, atY);
    cx.restore();
  }

  /** Soft wind streaks at the edges once she is really moving. */
  function drawSpeedLines(cx) {
    if (ended || goalCelebrateT > 0 || scrapeKneeT > 0) return;
    const k = boostT > 0 ? 1 : Math.max(0, Math.min(1, (scroll - 140) / 60));
    if (k <= 0) return;
    const horizon = horizonY();
    cx.save();
    cx.lineCap = 'round';
    cx.strokeStyle = 'rgba(255,255,255,' + (0.5 * k).toFixed(3) + ')';
    for (let i = 0; i < 10; i++) {
      const u = ((dist * 0.011 + i * 0.37) % 1);
      const side = i % 2 ? 1 : -1;
      const x0 = W / 2 + side * W * (0.24 + 0.3 * u + (i % 3) * 0.03);
      const y0 = horizon + (H - horizon) * (0.12 + 0.8 * u);
      cx.lineWidth = 1 + 2.4 * u;
      cx.beginPath();
      cx.moveTo(x0, y0);
      cx.lineTo(x0 + side * W * 0.05 * (0.4 + u), y0 + H * 0.075 * (0.4 + u));
      cx.stroke();
    }
    cx.restore();
  }

  /** Picked flowers arc into the basket; bumped ones tumble away. */
  function drawFlyPicks(cx, Assets) {
    // Ted 186: goal flower peeks from the basket so kids always see what counts
    const intoFlight = flyPicks.some((f) => f.into && f.t < f.life);
    if (handFlower && flightT <= 0 && !intoFlight) {
      const bx = laneX - H * 0.035;
      const by = havenFootY() - H * 0.07;
      drawPick(cx, Assets, handFlower, bx, by, 34);
    }
    flyPicks.forEach((f) => {
      const u = Math.min(1, f.t / f.life);
      let x, y, h;
      if (f.into) {
        // During sky wings, skip flower arcs over the wing plate
        if (flightT > 0) return;
        const bx = laneX - H * 0.035;
        const by = havenFootY() - H * 0.075;
        x = f.x + (bx - f.x) * u;
        y = f.y + (by - f.y) * u - Math.sin(u * Math.PI) * H * 0.05;
        h = 74 - 46 * u;
        cx.globalAlpha = 1;
      } else if (f.coin) {
        // Coins float UP and OUT — never sit on the boost butterfly
        cx.globalAlpha = Math.min(1, (1 - u) * 3);
        const cy = f.y - u * H * 0.18 - (flightT > 0 ? H * 0.08 : 0);
        const cxn = f.x + (f.x < W * 0.5 ? -1 : 1) * u * W * 0.08;
        const r = 15 * tallScale();
        drawCoin(cx, cxn - r, cy, r);
        cx.font = '800 ' + Math.round(24 * tallScale()) + 'px Fredoka, system-ui, sans-serif';
        cx.textAlign = 'left';
        cx.lineJoin = 'round';
        cx.lineWidth = 6;
        cx.strokeStyle = '#5a3820';
        cx.fillStyle = '#fff3b0';
        cx.strokeText('+' + f.n, cxn + r * 0.3, cy + r * 0.55);
        cx.fillText('+' + f.n, cxn + r * 0.3, cy + r * 0.55);
        return;
      } else {
        x = f.x + f.vx * f.t;
        y = f.y + f.vy * f.t + 520 * f.t * f.t;
        h = 34;
        cx.globalAlpha = Math.max(0, 1 - u * u);
      }
      drawPick(cx, Assets, f.type || 'daisy', x, y, h);
    });
    cx.globalAlpha = 1;
  }

  /** Puts the chaser on the path behind Haven, sized to sit below her on any screen. */
  function drawChaser(cx) {
    if (!chase.on || ended) return;
    const party = goalCelebrateT > 0;
    const size = Math.min(H * 0.135, W * 0.3);
    const nearY = havenFootY() + size * 0.42;
    const farY = H + size * 0.1; // however far back, the whole face stays in view
    const g = party ? 0.12 : Math.max(0, chase.show);
    let x = chase.x;
    if (party || chase.tickleT > 0) x = laneX + size * 0.55 * (laneX > W / 2 ? -1 : 1);
    let y = nearY + (farY - nearY) * g;
    if (chase.hopT > 0) y -= Math.sin((1 - chase.hopT / 0.42) * Math.PI) * size * 0.5;
    y -= size * chaser().air * (1 - g * 0.5);
    chaser().draw(cx, x, y, size, {
      phase: chase.phase,
      lookX: Math.max(-1, Math.min(1, (laneX - x) / (size * 0.8))),
      happy: party || chase.tickleT > 0
    });
  }

  /**
   * Friendly tickle spider in Haven's own colors: round, fluffy, coral with white
   * daisies like her dress, straw hat, little red boots, big eyes and a smile. No fangs, webs or dark colors. Feet at (x, y).
   */
  function drawTickleSpider(cx, x, y, size, o) {
    const s = size / 100;
    const line = '#7a3a30';
    const bob = Math.abs(Math.sin(o.phase * 0.5)) * 5;
    cx.save();
    cx.translate(x, y);
    cx.scale(s, s);
    cx.lineJoin = 'round';
    cx.lineCap = 'round';
    cx.fillStyle = 'rgba(40, 28, 14, 0.25)';
    cx.beginPath(); cx.ellipse(0, 0, 44, 8, 0, 0, 7); cx.fill();
    // Legs: thin → taper to a sharp tip with a small knee bend (Ted 6:39) — no round feet
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 3; i++) {
        const st = Math.sin(o.phase + i * 2.1 + (side > 0 ? Math.PI : 0));
        const hipX = side * (16 + i * 3);
        const hipY = -36 - bob;
        const kneeX = side * (30 + i * 12 + st * 2);
        const kneeY = -28 - i * 3 - bob + Math.max(0, st) * 4;
        const tipX = side * (26 + i * 16 + st * 6);
        const tipY = 6 - Math.max(0, st) * 8 - i * 1.5;
        // Filled taper polygon: thick at hip → point at tip
        const drawLeg = (fill, strokeW, strokeCol) => {
          cx.beginPath();
          cx.moveTo(hipX - side * 3.2, hipY);
          cx.quadraticCurveTo(kneeX - side * 2.4, kneeY - 2, tipX, tipY);
          cx.quadraticCurveTo(kneeX + side * 1.2, kneeY + 2, hipX + side * 3.2, hipY + 2);
          cx.closePath();
          cx.fillStyle = fill;
          cx.fill();
          if (strokeW) {
            cx.strokeStyle = strokeCol; cx.lineWidth = strokeW; cx.lineJoin = 'round';
            cx.stroke();
          }
        };
        drawLeg('#7a3a30', 0, null);
        drawLeg('#ffc9a8', 1.4, '#7c2620');
        // Sharp tip accent
        cx.strokeStyle = '#5a2818'; cx.lineWidth = 1.8; cx.lineCap = 'round';
        cx.beginPath();
        cx.moveTo(tipX - side * 1.2, tipY - 5);
        cx.lineTo(tipX, tipY + 1.5);
        cx.stroke();
      }
      // Front tickle arms — soft pads (hands), not walking feet
      const wig = Math.sin(o.phase * (o.happy ? 1.7 : 1) + side) * (o.happy ? 11 : 5);
      const hx = side * (40 + wig * 0.3), hy = -80 - bob + wig;
      cx.strokeStyle = line; cx.lineWidth = 6; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(side * 24, -46 - bob); cx.quadraticCurveTo(side * 46, -48 - bob, hx, hy); cx.stroke();
      cx.strokeStyle = '#ffc9a8'; cx.lineWidth = 3.6;
      cx.beginPath(); cx.moveTo(side * 24, -46 - bob); cx.quadraticCurveTo(side * 46, -48 - bob, hx, hy); cx.stroke();
      cx.fillStyle = '#fff8ee'; cx.strokeStyle = line; cx.lineWidth = 1.5;
      cx.beginPath(); cx.ellipse(hx, hy, 4.5, 3.8, 0, 0, 7); cx.fill(); cx.stroke();
    }
    // Fluffy round body
    cx.translate(0, -bob);
    const g = cx.createRadialGradient(-10, -58, 4, 0, -44, 38);
    g.addColorStop(0, '#ffb3a3'); g.addColorStop(0.55, '#f0796a'); g.addColorStop(1, '#d95648');
    cx.fillStyle = g; cx.strokeStyle = line; cx.lineWidth = 2.4;
    cx.beginPath();
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const r = i % 2 ? 33.5 : 30.5;
      const px = Math.cos(a) * r, py = -44 + Math.sin(a) * r * 0.95;
      if (i) cx.lineTo(px, py); else cx.moveTo(px, py);
    }
    cx.closePath(); cx.fill(); cx.stroke();
    // Ted: clean face — NO flowers on face/cheeks/hat. Soft blush only.
    // Face
    for (let side = -1; side <= 1; side += 2) {
      cx.fillStyle = 'rgba(255, 190, 170, 0.7)';
      cx.beginPath(); cx.ellipse(side * 16, -38, 5.5, 3.5, 0, 0, 7); cx.fill();
      if (o.happy) {
        cx.strokeStyle = '#3a2620'; cx.lineWidth = 3;
        cx.beginPath(); cx.arc(side * 10, -46, 7, Math.PI * 1.1, Math.PI * 1.9); cx.stroke();
      } else {
        cx.fillStyle = '#ffffff'; cx.strokeStyle = line; cx.lineWidth = 1.6;
        cx.beginPath(); cx.ellipse(side * 10.5, -49, 9.5, 11, 0, 0, 7); cx.fill(); cx.stroke();
        cx.fillStyle = '#3a2620';
        cx.beginPath(); cx.arc(side * 10.5 + o.lookX * 3, -52, 5.4, 0, 7); cx.fill();
        cx.fillStyle = '#ffffff';
        cx.beginPath(); cx.arc(side * 10.5 + o.lookX * 3 + 1.8, -54, 1.9, 0, 7); cx.fill();
      }
    }
    cx.fillStyle = '#a33a50'; cx.strokeStyle = '#3a2620'; cx.lineWidth = 2;
    cx.beginPath(); cx.arc(0, -34, o.happy ? 9 : 7, 0, Math.PI); cx.closePath(); cx.fill(); cx.stroke();
    // Plain straw sun hat (no daisy / flowers)
    cx.fillStyle = '#f2cf7a'; cx.strokeStyle = '#8a5f22'; cx.lineWidth = 2;
    cx.beginPath(); cx.ellipse(0, -69, 31, 7.5, 0, 0, 7); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(-17, -70); cx.quadraticCurveTo(-15, -91, 0, -91); cx.quadraticCurveTo(15, -91, 17, -70); cx.closePath(); cx.fill(); cx.stroke();
    cx.strokeStyle = '#3f9a6a'; cx.lineWidth = 4;
    cx.beginPath(); cx.moveTo(-15.5, -74); cx.quadraticCurveTo(0, -70, 15.5, -74); cx.stroke();
    cx.restore();
  }

  /**
   * Buzzy, the night chaser: a plump, sleepy-striped mosquito with a daisy bow,
   * big eyes and a soft curly nose. Never sharp. Hovers over (x, y).
   */
  function drawTickleMosquito(cx, x, y, size, o) {
    const s = size / 100;
    const line = '#5b3a34';
    const now = performance.now();
    const bob = Math.sin(now / 170) * 5;
    cx.save();
    cx.translate(x, y + bob * s);
    cx.scale(s, s);
    cx.lineJoin = 'round';
    cx.lineCap = 'round';
    cx.strokeStyle = line;
    // Wings, buzzing
    const flap = 0.72 + 0.28 * Math.sin(now / 24);
    for (let side = -1; side <= 1; side += 2) {
      cx.save();
      cx.translate(side * 14, -58);
      cx.scale(1, flap);
      cx.rotate(side * 0.35);
      cx.fillStyle = 'rgba(226, 244, 255, 0.82)';
      cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(0, 0); cx.bezierCurveTo(side * 26, -46, side * 74, -38, side * 60, -8); cx.quadraticCurveTo(side * 34, 12, 0, 0); cx.closePath(); cx.fill(); cx.stroke();
      cx.restore();
    }
    // Dangling legs in little red boots
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 2; i++) {
        const sw = Math.sin(o.phase * 0.6 + i + side) * 5;
        const fx = side * (13 + i * 13) + sw;
        cx.lineWidth = 7; cx.strokeStyle = line;
        cx.beginPath(); cx.moveTo(side * (9 + i * 7), -22); cx.quadraticCurveTo(side * (20 + i * 12), -12, fx, 2); cx.stroke();
        cx.lineWidth = 4; cx.strokeStyle = '#ffd8b8';
        cx.beginPath(); cx.moveTo(side * (9 + i * 7), -22); cx.quadraticCurveTo(side * (20 + i * 12), -12, fx, 2); cx.stroke();
        cx.fillStyle = '#d9473f'; cx.strokeStyle = '#7c2620'; cx.lineWidth = 1.6;
        cx.beginPath(); cx.arc(fx, 5, 6, 0, 7); cx.fill(); cx.stroke();
      }
      // Arms reach out to tickle
      const wig = Math.sin(now / 90 + side) * (o.happy ? 10 : 5);
      cx.lineWidth = 7; cx.strokeStyle = line;
      cx.beginPath(); cx.moveTo(side * 22, -42); cx.quadraticCurveTo(side * 42, -44, side * 40, -72 + wig); cx.stroke();
      cx.lineWidth = 4; cx.strokeStyle = '#ffd8b8';
      cx.beginPath(); cx.moveTo(side * 22, -42); cx.quadraticCurveTo(side * 42, -44, side * 40, -72 + wig); cx.stroke();
      cx.fillStyle = '#fff8ee'; cx.strokeStyle = line; cx.lineWidth = 1.6;
      cx.beginPath(); cx.arc(side * 40, -73 + wig, 5.4, 0, 7); cx.fill(); cx.stroke();
    }
    // Striped tummy
    cx.save();
    cx.beginPath(); cx.ellipse(0, -32, 25, 24, 0, 0, 7);
    cx.fillStyle = '#ffd98a'; cx.fill();
    cx.clip();
    cx.fillStyle = '#f0796a';
    [-46, -30, -14].forEach((sy) => cx.fillRect(-30, sy, 60, 8));
    cx.restore();
    cx.strokeStyle = line; cx.lineWidth = 2.4;
    cx.beginPath(); cx.ellipse(0, -32, 25, 24, 0, 0, 7); cx.stroke();
    // Head
    cx.fillStyle = '#ffb3a3';
    cx.beginPath(); cx.arc(0, -72, 25, 0, 7); cx.fill(); cx.stroke();
    for (let side = -1; side <= 1; side += 2) {
      cx.lineWidth = 2.4;
      cx.beginPath(); cx.moveTo(side * 9, -95); cx.quadraticCurveTo(side * 14, -112, side * 25, -108); cx.stroke();
      cx.fillStyle = 'rgba(240, 110, 110, 0.45)';
      cx.beginPath(); cx.arc(side * 17, -63, 5, 0, 7); cx.fill();
      if (o.happy) {
        cx.strokeStyle = '#3a2620'; cx.lineWidth = 3;
        cx.beginPath(); cx.arc(side * 10, -73, 6.5, Math.PI * 1.1, Math.PI * 1.9); cx.stroke();
        cx.strokeStyle = line;
      } else {
        cx.fillStyle = '#ffffff'; cx.lineWidth = 1.6;
        cx.beginPath(); cx.arc(side * 10, -77, 9.5, 0, 7); cx.fill(); cx.stroke();
        cx.fillStyle = '#3a2620';
        cx.beginPath(); cx.arc(side * 10 + o.lookX * 3, -79, 5, 0, 7); cx.fill();
        cx.fillStyle = '#ffffff';
        cx.beginPath(); cx.arc(side * 10 + o.lookX * 3 + 1.6, -81, 1.8, 0, 7); cx.fill();
      }
    }
    // Curly nose, soft as a noodle, and a smile
    const nose = (w, c) => { cx.lineWidth = w; cx.strokeStyle = c; cx.beginPath(); cx.moveTo(0, -66); cx.bezierCurveTo(2, -54, 16, -52, 14, -61); cx.stroke(); };
    nose(7, line); nose(4, '#ff9f8c');
    cx.strokeStyle = '#3a2620'; cx.lineWidth = 2.4;
    cx.beginPath(); cx.arc(-4, -59, 6, 0.5, Math.PI * 0.95); cx.stroke();
    drawDaisy(cx, -13, -94, 8, '#ffffff');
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

  /** Standing oops: one hand resting on the knee (Ted: never kneel). */
  function drawStandingOopsHand(cx, gx, gy, havenH) {
    const kneeY = gy - havenH * 0.28;
    const kneeX = gx + havenH * 0.10;
    cx.save();
    // Soft pink scrape mark
    cx.globalAlpha = 0.65;
    cx.fillStyle = '#ff8a9a';
    cx.beginPath();
    cx.ellipse(kneeX, kneeY, 7, 5.5, 0.1, 0, 7);
    cx.fill();
    // One standing hand on the knee
    cx.globalAlpha = 0.95;
    cx.fillStyle = '#f0c8a8';
    cx.strokeStyle = '#7a4a38';
    cx.lineWidth = 1.4;
    cx.beginPath();
    cx.ellipse(kneeX - 2, kneeY - 6, 8, 6.5, -0.55, 0, 7);
    cx.fill();
    cx.stroke();
    cx.restore();
  }

  /** Standing oops: both arms out a little after a bump. */
  function drawStandingOopsArms(cx, gx, gy, havenH) {
    const shoulderY = gy - havenH * 0.58;
    cx.save();
    cx.strokeStyle = '#f0c8a8';
    cx.lineWidth = Math.max(5, havenH * 0.045);
    cx.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      cx.beginPath();
      cx.moveTo(gx + side * havenH * 0.12, shoulderY);
      cx.quadraticCurveTo(
        gx + side * havenH * 0.28, shoulderY + havenH * 0.02,
        gx + side * havenH * 0.30, shoulderY + havenH * 0.14
      );
      cx.stroke();
      cx.fillStyle = '#f0c8a8';
      cx.beginPath();
      cx.arc(gx + side * havenH * 0.30, shoulderY + havenH * 0.14, havenH * 0.035, 0, 7);
      cx.fill();
    }
    cx.restore();
  }

  /** Tears during the standing Oh no! beat. */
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

  /**
   * Large square-edged flower goal HUD (NO pills).
   * Kid-clear: "Goal: 8 / 20 Flowers" + chunky fill bar + start prompt.
   * Ted 185: sit fully below the painted banner (hudClearY); never under the wordmark.
   */
  let inLevel = 0;   // Level 1/2/3 is on: the goal is a picture, and the level's own card ends the run
  let hudClearY = 0; // set by setViewport — chrome banner bottom; 0 → playTop
  function drawFlowerGoalHud(cx) {
    const panelW = Math.min(W - 28, 340);
    const px = (W - panelW) / 2;
    const py = Math.max(playTop, hudClearY || 0) + 4;
    // Journey map v1: Goal + next Flower Runner badge on the same HUD
    let nextLine = '';
    try {
      if (!inLevel && window.HGBadges && window.HavensGarden && HavensGarden.SAVE) {
        const ex = HavensGarden.SAVE.extras || {};
        const nb = HGBadges.nextBadge('runner', ex);
        if (nb && nb.complete) nextLine = 'Flower Run complete!';
        else if (nb && nb.tierLabel) nextLine = 'Next: ' + nb.tierLabel + ' Flower Run';
      }
    } catch (e) {}
    const ph = nextLine ? 64 : 50;
    goalHudBottom = py + ph;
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

    const have = Math.min(winFlowers, totalPicked | 0);
    cx.fillStyle = '#1e1814';
    cx.font = '800 18px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    const hudKey = targetFlower === 'daisy' ? 'flowerDaisy'
      : targetFlower === 'tulip' ? 'flowerTulip'
        : targetFlower === 'bluebell' ? 'flowerBluebell'
          : 'flowerSunflower';
    const flower = !isNight() && window.Assets && Assets.get(hudKey);
    const pw = flower && flower.width ? 40 : 0;
    const kindLabel = isNight() ? 'Fireflies' : flowerPlural(targetFlower);
    if (pw) {
      const k = Math.min(36 / flower.width, 42 / flower.height);
      cx.drawImage(flower, px + 28 - flower.width * k / 2, py + 25 - flower.height * k / 2, flower.width * k, flower.height * k);
    }
    // Ted 195: always say Daisies / Tulips / Sunflowers (never generic "Flowers")
    cx.fillText('Goal: ' + have + ' / ' + winFlowers + ' ' + kindLabel, W / 2 + (pw ? pw / 2 : 0), py + 18);

    // Chunky progress bar
    const barX = px + 14 + pw;
    const barY = py + 26;
    const barW = panelW - 28 - pw;
    const barH = 10;
    cx.fillStyle = 'rgba(90, 64, 48, 0.22)';
    cx.fillRect(barX, barY, barW, barH);
    const fill = Math.max(0, Math.min(1, have / winFlowers));
    cx.fillStyle = fill >= 1 ? '#3DBE5A' : '#F0A020';
    cx.fillRect(barX, barY, Math.max(fill > 0 ? 6 : 0, barW * fill), barH);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 1.5;
    cx.strokeRect(barX, barY, barW, barH);
    // A mark at each speed boost, so the next prize is always in sight
    for (let n = BOOST_EVERY; n < winFlowers; n += BOOST_EVERY) {
      cx.fillStyle = n <= boostsWon * BOOST_EVERY ? '#ffffff' : '#5a4030';
      cx.fillRect(barX + barW * n / winFlowers - 1, barY, 2, barH);
    }
    if (nextLine) {
      cx.fillStyle = '#5a4030';
      cx.font = '700 13px Fredoka, system-ui, sans-serif';
      cx.fillText(nextLine, W / 2, py + 54);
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
    cx.fillText(isNight() ? 'Jar Full!' : 'Basket Full!', W / 2, cy0 + 42);
    cx.fillStyle = '#1e1814';
    cx.font = '800 20px Fredoka, system-ui, sans-serif';
    const doneLabel = isNight() ? ' Fireflies!'
      : (' ' + flowerPlural(targetFlower) + '!');
    cx.fillText(winFlowers + ' / ' + winFlowers + doneLabel, W / 2, cy0 + 74);
    cx.font = '700 14px Fredoka, system-ui, sans-serif';
    cx.fillStyle = '#5a5248';
    cx.fillText('You did it — butterflies cheer!', W / 2, cy0 + 102);
  }

  function txt(cx, str, x, y, size, color, align) {
    cx.font = '800 ' + Math.round(size) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = align || 'center';
    cx.textBaseline = 'alphabetic';
    cx.fillStyle = color || '#1e1814';
    cx.fillText(str, x, y);
  }

  /** Ted 223: painted scroll / garden frame (not a cream rectangle). */
  function card(cx, x, y, w, h) {
    if (window.HGPaintCards && HGPaintCards.drawScroll) {
      return HGPaintCards.drawScroll(cx, x, y, w, h);
    }
    cx.fillStyle = '#FFF8E7';
    cx.fillRect(x, y, w, h);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 3;
    cx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    cx.strokeStyle = 'rgba(196,150,90,0.55)';
    cx.lineWidth = 1.5;
    cx.strokeRect(x + 6, y + 6, w - 12, h - 12);
    return { roll: 16, contentTop: y + 20, contentBot: y + h - 20 };
  }

  /** Ted 223: irregular painted objects — hang sign / palette / leaf (not wood rectangles). */
  function bigButton(cx, label, x, y, w, h, fill, size) {
    if (window.HGPaintCards) {
      const warm = fill === '#ffe08a' || fill === '#ffd3a8' || fill === '#FFE08A';
      if (warm) return HGPaintCards.drawSecondary(cx, x, y, w, h, label);
      return HGPaintCards.drawPrimary(cx, x, y, w, h, label, fill);
    }
    // Fallback if paint-cards failed to load
    cx.fillStyle = fill || '#5ecf7a';
    cx.fillRect(x, y, w, h);
    txt(cx, label, x + w / 2, y + h / 2 + (size || 18) * 0.35, size || 18);
    return { x: x, y: y, w: w, h: h };
  }

  /**
   * What opens next and how close she is: picture, name and a bar of coins.
   * prize = { label, have, need, draw(x, y, w, h) } from the game, or null when all is open.
   */
  function drawPrize(cx, prize, x, y, w, h) {
    const pic = h;
    prize.draw(x, y, pic, pic);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2;
    cx.strokeRect(x + 0.5, y + 0.5, pic - 1, pic - 1);
    const tx = x + pic + 12;
    const tw = w - pic - 12;
    const open = prize.have >= prize.need;
    txt(cx, open ? 'Now open!' : 'Next to open', tx, y + h * 0.24, h * 0.2, open ? '#2A6A38' : '#6a5848', 'left');
    let size = h * 0.27;
    cx.font = '800 ' + Math.round(size) + 'px Fredoka, system-ui, sans-serif';
    const mw = cx.measureText(prize.label).width;
    if (mw > tw) size *= tw / mw;
    txt(cx, prize.label, tx, y + h * 0.54, size, '#1e1814', 'left');
    const by = y + h * 0.7;
    const bh = h * 0.2;
    const numW = h * 0.92;
    const bw = tw - numW;
    cx.fillStyle = 'rgba(90, 64, 48, 0.2)';
    cx.fillRect(tx, by, bw, bh);
    cx.fillStyle = open ? '#3DBE5A' : '#F0A020';
    cx.fillRect(tx, by, bw * Math.min(1, prize.have / prize.need), bh);
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 1.5;
    cx.strokeRect(tx, by, bw, bh);
    drawCoin(cx, tx + bw + h * 0.17, by + bh / 2, h * 0.11);
    txt(cx, Math.min(prize.have, prize.need) + '/' + prize.need, tx + bw + h * 0.32, by + bh * 0.85, h * 0.2, '#3a2a18', 'left');
  }

  /** Before a run: 3-picture steps (like Butterfly Catch) + Go. */
  function drawGoalCard(cx, Assets) {
    const night = isNight();
    const steps = night ? null : [
      { art: (x, y, s) => {
        const h = Assets && Assets.get && (Assets.get('haven-run-01') || Assets.get('havenRun'));
        if (h && h.width) {
          const k = Math.min(s * 0.95 / h.height, s * 0.9 / h.width);
          cx.drawImage(h, x - h.width * k / 2, y - h.height * k, h.width * k, h.height * k);
        }
      } },
      { art: (x, y, s) => {
        const key = targetFlower === 'tulip' ? 'flowerTulip'
          : targetFlower === 'sunflower' ? 'flowerSunflower'
            : targetFlower === 'bluebell' ? 'flowerBluebell'
              : 'flowerDaisy';
        const f = Assets && Assets.get && (Assets.get(key) || Assets.get('flowerDaisy') || Assets.get('flowerSunflower'));
        if (f && f.width) {
          const ih = s * 0.85, iw = ih * f.width / f.height;
          cx.drawImage(f, x - iw / 2, y - ih, iw, ih);
        }
      } },
      { art: (x, y, s) => {
        const b = Assets && Assets.get && (Assets.get('basket') || Assets.get('multiPickBasket'));
        if (b && b.width) {
          const ih = s * 0.8, iw = ih * b.width / b.height;
          cx.drawImage(b, x - iw / 2, y - ih * 0.85, iw, ih);
        }
      } }
    ];
    const kindTip = targetFlower === 'daisy' ? 'Pick daisies!'
      : targetFlower === 'tulip' ? 'Pick tulips!'
        : targetFlower === 'sunflower' ? 'Pick sunflowers!'
          : 'Swipe, pick, fill your basket!';
    drawStartCard(cx, { W, H, top: playTop }, goalCardT, {
      title: night ? theme().name : 'Flower Run',
      level, verb: night ? 'Catch' : 'Pick', count: winFlowers,
      pick: null, who: null, prize: null, coins: 0,
      tip: night ? 'Catch fireflies before night falls!' : kindTip,
      tipLine: night ? 'Slide the jar!' : '',
      gesture: night ? 'drag' : null,
      steps,
      stepsLabel: night ? '' : 'Swipe · Pick · Basket!'
    });
  }

  /**
   * Tiny 1-2-3 picture steps (Color Book style): art callbacks + chevrons.
   * steps = [{ art(x, y, size) }, ...] — up to 3.
   */
  function drawPictureSteps(cx, steps, x, y, w, k) {
    if (!steps || !steps.length) return 0;
    const n = Math.min(3, steps.length);
    const gap = 8 * k;
    const cell = (w - gap * (n - 1)) / n;
    const icon = Math.min(46 * k, cell * 0.72);
    for (let i = 0; i < n; i++) {
      const cx0 = x + i * (cell + gap) + cell / 2;
      // Number badge
      cx.beginPath();
      cx.arc(cx0 - cell * 0.34, y + 10 * k, 10 * k, 0, 7);
      cx.fillStyle = '#5ecf7a';
      cx.fill();
      cx.strokeStyle = '#3a6a38';
      cx.lineWidth = 1.6 * k;
      cx.stroke();
      txt(cx, String(i + 1), cx0 - cell * 0.34, y + 14 * k, 13 * k, '#1e1814');
      steps[i].art(cx0, y + 22 * k + icon * 0.55, icon);
      if (i < n - 1) {
        txt(cx, '›', cx0 + cell / 2 + gap * 0.15, y + 22 * k + icon * 0.35, 24 * k, '#8a7058');
      }
    }
    return 78 * k;
  }

  /**
   * How-to row: Bees-style painted arrow doing the move + short line beside it.
   * Lives between the goal/steps row and the coin / "Next to open" block.
   */
  function drawHowtoRow(cx, o, x, y, w, k, t) {
    const tip = o.tipLine || '';
    // Tall enough for the painted arrow; extra bottom pad clear of Win / Next to open
    const rowH = 100 * k;
    // Tip on the left so the swipe arrow never covers "Swipe"
    const tipW = tip ? Math.min(w * 0.42, 150 * k) : 0;
    const fx = x + tipW + Math.max(72 * k, (w - tipW) * 0.42);
    const fy = y + 42 * k;
    if (tip) {
      let size = 22 * k;
      cx.font = '800 ' + Math.round(size) + 'px Fredoka, system-ui, sans-serif';
      const maxW = tipW - 4 * k;
      if (cx.measureText(tip).width > maxW) size *= maxW / Math.max(1, cx.measureText(tip).width);
      txt(cx, tip, x + 8 * k, y + 42 * k, size, '#2a4868', 'left');
    }
    cx.save();
    cx.beginPath();
    // Clip only the arrow band so the swipe never eats the tip text
    cx.rect(x + tipW, y - 2 * k, w - tipW + 4 * k, rowH);
    cx.clip();
    if (window.HGCoach && HGCoach.drawFinger) {
      HGCoach.drawFinger(cx, fx, fy, o.gesture || 'tap', t, { scale: 1.2 * Math.max(0.85, k) });
    } else {
      // Local Bees-style arrow fallback
      const sc = 1.1 * Math.max(0.85, k);
      const hx = fx + Math.sin(t * 3.6) * 28 * sc;
      cx.lineCap = 'round';
      cx.setLineDash([10 * sc, 6 * sc]);
      cx.lineDashOffset = -t * 22;
      cx.strokeStyle = '#fff8e7'; cx.lineWidth = 11 * sc;
      cx.beginPath(); cx.moveTo(hx - 36 * sc, fy); cx.lineTo(hx, fy); cx.stroke();
      cx.strokeStyle = '#2a9fd8'; cx.lineWidth = 6.5 * sc;
      cx.beginPath(); cx.moveTo(hx - 36 * sc, fy); cx.lineTo(hx, fy); cx.stroke();
      cx.setLineDash([]);
      cx.translate(hx, fy);
      cx.beginPath(); cx.moveTo(5 * sc, 0); cx.lineTo(-18 * sc, -12 * sc); cx.lineTo(-18 * sc, 12 * sc); cx.closePath();
      cx.strokeStyle = '#fff8e7'; cx.lineWidth = 4 * sc; cx.stroke();
      cx.fillStyle = '#2a9fd8'; cx.fill();
    }
    cx.restore();
    return rowH;
  }

  /**
   * Start card (Ted: keep phone portrait simple — ~4 visual elements).
   * Layout: title · one short tip · (1-2-3 steps OR arrow, never both) · Go!
   * Win N / Next to open moved off the card (finish screen / prize strip in-mode).
   * o = { title, level, verb, count, pick, who, tip, tipLine, gesture,
   *       steps, stepsLabel, coins, prize, tiers }
   */
  function drawStartCard(cx, view, t, o) {
    const W = view.W, H = view.H, playTop = view.top;
    const u = Math.min(1, t / 0.2);
    const phone = H >= W || W < 700;
    const hasSteps = !!(o.steps && o.steps.length);
    // Ted: steps OR arrow — not both stacked
    const showHowto = !hasSteps && !!(o.gesture || o.tipLine);
    const tipLine = o.tipLine || o.tip || '';
    // One clear goal tip (prefer story tip, else tipLine)
    const goalTip = (o.tip && o.tip !== o.tipLine) ? o.tip
      : (tipLine || (o.verb ? (o.verb + (o.count != null ? ' ' + o.count : '')) : ''));

    let designH = 56; // title
    if (goalTip) designH += 36;
    if (hasSteps) designH += 100 + (o.stepsLabel && !phone ? 18 : 0);
    else if (showHowto) designH += 100;
    else if (o.who) designH += 80;
    designH += 72; // Go!
    const k = Math.max(0.82, Math.min(1.35, Math.min((W - 28) / 340, (H - playTop - 16) / designH)));
    const w = Math.min(340 * k, W - 24);
    const h = designH * k;
    const x = (W - w) / 2;
    const y = playTop + Math.max(4, (H - playTop - h) / 2) + (1 - u) * 24;
    cx.save();
    cx.globalAlpha = u;
    cx.fillStyle = 'rgba(20,18,28,0.4)';
    cx.fillRect(0, 0, W, H);
    card(cx, x, y, w, h);
    txt(cx, o.title, W / 2, y + 32 * k, phone ? 22 * k : 24 * k);

    let cursor = y + 52 * k;
    if (goalTip) {
      // ONE short line — what she does
      let size = phone ? 17 * k : 18 * k;
      cx.font = '800 ' + Math.round(size) + 'px Fredoka, system-ui, sans-serif';
      const maxW = w - 36 * k;
      if (cx.measureText(goalTip).width > maxW) {
        size *= maxW / Math.max(1, cx.measureText(goalTip).width);
      }
      txt(cx, goalTip, W / 2, cursor + 16 * k, size, '#3a342c');
      cursor += 34 * k;
    }

    if (o.tiers) {
      drawTiers(cx, o.tiers, x, cursor, w, k);
      cursor += 268 * k;
    } else if (hasSteps) {
      if (o.stepsLabel && !phone) {
        txt(cx, o.stepsLabel, W / 2, cursor + 12 * k, 14 * k, '#5a4030');
        cursor += 20 * k;
      }
      cursor += drawPictureSteps(cx, o.steps, x + 18 * k, cursor, w - 36 * k, k);
    } else if (showHowto) {
      cursor += drawHowtoRow(cx, Object.assign({}, o, { tipLine: tipLine }), x + 16 * k, cursor, w - 32 * k, k, t);
    } else if (o.who) {
      o.who(W / 2, cursor + 50 * k, 56 * k);
      cursor += 72 * k;
    }

    // Soft Go pulse (no other looping anims on the card → no flicker under flowers)
    const pulse = phone ? 1 : (1 + 0.02 * Math.sin(t * 5));
    const bw = Math.min(220 * k, w - 40 * k) * pulse;
    const bh = 52 * k * pulse;
    bigButton(cx, 'Go!', W / 2 - bw / 2, y + h - 36 * k - bh / 2, bw, bh, '#5ecf7a', 26 * k);
    cx.restore();
  }

  /** The goal, three trophies with what each one takes, and the very next step. */
  function drawTiers(cx, o, x, y, w, k) {
    const box = (by, bh, fill) => {
      cx.beginPath(); cx.roundRect(x + 18 * k, by, w - 36 * k, bh, 8 * k);
      cx.fillStyle = fill; cx.fill(); cx.strokeStyle = '#3d7d3a'; cx.lineWidth = 2.4 * k; cx.stroke();
    };
    const mid = x + w / 2, cw = (w - 36 * k) / 3;
    box(y, 48 * k, '#fffaf0');
    txt(cx, 'Your goal', mid, y + 16 * k, 13 * k, '#5a4030');
    txt(cx, o.goal, mid, y + 38 * k, 21 * k, '#2A6A38');
    o.list.forEach((t, i) => {
      const tx = x + 18 * k + cw * i;
      t.art(tx + 4 * k, y + 56 * k, cw - 8 * k, 112 * k);
      if (t.earned) {
        const r = 11 * k, cxx = tx + cw - 16 * k, cy = y + 70 * k;
        cx.beginPath(); cx.arc(cxx, cy, r, 0, 7); cx.fillStyle = '#58b947'; cx.fill(); cx.strokeStyle = '#fff8e7'; cx.lineWidth = 2.5; cx.stroke();
        cx.beginPath(); cx.moveTo(cxx - r * 0.45, cy); cx.lineTo(cxx - r * 0.1, cy + r * 0.4); cx.lineTo(cxx + r * 0.5, cy - r * 0.35); cx.stroke();
      }
      txt(cx, t.text, tx + cw / 2, y + 186 * k, 16 * k, '#3a2a18');
    });
    box(y + 196 * k, 72 * k, '#e6f4d7');
    o.next.forEach((line, i) => txt(cx, line, mid, y + (213 + i * 24) * k, (i ? 20 : 14) * k, i ? '#3a2a18' : '#4a6a30'));
  }

  /**
   * The card every other game ends with: what she did, what she won, what opens next, two big buttons.
   * o = { title, won, art(x, y, w, h), coins, line, prize, main, second }; returns the two button spots.
   */
  function drawEndCard(cx, view, o) {
    const W = view.W, H = view.H, top = view.top;
    const k = Math.max(0.86, Math.min(1.35, Math.min((W - 28) / 340, (H - top - 60) / 430)));
    const drop = o.second ? 0 : 58 * k; // one button only: a shorter card
    const w = 340 * k, h = (o.prize ? 408 : 322) * k - drop;
    const x = (W - w) / 2, y = top + Math.max(12, (H - top - h) * 0.35);
    cx.save();
    cx.fillStyle = 'rgba(20,18,28,0.4)';
    cx.fillRect(0, 0, W, H);
    card(cx, x, y, w, h);
    txt(cx, o.title, W / 2, y + 42 * k, 29 * k, o.won ? '#2A6A38' : '#1e1814');
    o.art(x + 24 * k, y + 56 * k, w - 48 * k, 72 * k);
    const r2 = y + 138 * k;
    if (o.coins > 0) {
      drawCoin(cx, x + 140 * k, r2 + 16 * k, 16 * k);
      txt(cx, '+' + o.coins, x + 164 * k, r2 + 26 * k, 28 * k, '#1e1814', 'left');
    } else txt(cx, o.line || '', W / 2, r2 + 24 * k, 18 * k, '#5a4030');
    if (o.prize) drawPrize(cx, o.prize, x + 24 * k, r2 + 42 * k, w - 48 * k, 74 * k);
    const bx = x + 24 * k, bw = w - 48 * k;
    const main = bigButton(cx, o.main, bx, y + h + drop - 134 * k, bw, 62 * k, '#5ecf7a', 25 * k);
    const second = o.second && bigButton(cx, o.second, bx, y + h - 64 * k, bw, 48 * k, '#ffe08a', 19 * k);
    cx.restore();
    return { main, second };
  }

  function drawResults(cx, Assets, W0, H0, padT, opts) {
    opts = opts || {};
    if (!results) return null;
    const caught = !!results.gameOver;
    const night = results.worldId === 'night';
    const total = results.total | 0;
    const prize = opts.prize || null;
    // Phone landscape: fit the whole card (title → buttons) without clipping (Batch G)
    const short = H0 < 520;
    const kMin = short ? 0.72 : 0.86;
    const k = Math.max(kMin, Math.min(1.35, Math.min((W0 - 28) / 340, (H0 - padT - (short ? 24 : 90)) / (prize ? 420 : 334))));
    const w = Math.min(340 * k, W0 - 24);
    const h = Math.min((prize ? 420 : 334) * k, H0 - padT - (short ? 8 : 16));
    const x = (W0 - w) / 2;
    const y = padT + Math.max(short ? 6 : 14, (H0 - padT - h) * (short ? 0.12 : 0.3));
    if (!opts.skipDim) {
      cx.fillStyle = 'rgba(20,18,28,0.45)';
      cx.fillRect(0, 0, W0, H0);
    }
    cx.save();
    card(cx, x, y, w, h);
    // Ted U: gentle fail — "Try again!" not a harsh Tickled! / Game Over
    const title = caught ? 'Try again!' : (results.won ? (night ? 'Jar Full!' : 'Basket Full!') : 'So close!');
    txt(cx, title, W0 / 2, y + 42 * k, 30 * k, results.won ? '#2A6A38' : '#1e1814');

    // What she picked, against the goal
    const r1 = y + 56 * k;
    if (caught) chaser().draw(cx, x + 66 * k, r1 + 74 * k, 72 * k, { phase: performance.now() / 130, lookX: 0, happy: true });
    else drawPick(cx, Assets, night ? 'firefly' : 'sunflower', x + 66 * k, r1 + 78 * k, 80 * k);
    txt(cx, total + ' / ' + results.winFlowers, x + 208 * k, r1 + 42 * k, 36 * k);
    txt(cx, night ? 'fireflies' : 'flowers', x + 208 * k, r1 + 66 * k, 18 * k, '#5a4030');

    // What it won her
    const r2 = r1 + 88 * k;
    if (results.coins > 0) {
      drawCoin(cx, x + 140 * k, r2 + 16 * k, 16 * k);
      txt(cx, '+' + results.coins, x + 164 * k, r2 + 26 * k, 28 * k, '#1e1814', 'left');
    } else {
      txt(cx, night ? 'Catch more to get away!' : 'Pick more to get away!', W0 / 2, r2 + 24 * k, 18 * k, '#5a4030');
    }
    if (prize) drawPrize(cx, prize, x + 24 * k, r2 + 42 * k, w - 48 * k, 74 * k);

    // Ted audit: primary = home path's glowing Next; Level N! / Try again is secondary
    const bx = x + 24 * k;
    const bw = w - 48 * k;
    const again = caught || !results.won
      ? 'Try again!'
      : (results.level >= TOP_LEVEL ? 'Play again!' : ('Level ' + (results.level + 1) + '!'));
    let nextLab = null;
    let nextId = null;
    try {
      if (window.HavensGarden) {
        if (HavensGarden.journeyNextLabel) nextLab = HavensGarden.journeyNextLabel();
        if (HavensGarden.journeyNextId) nextId = HavensGarden.journeyNextId();
      }
    } catch (e) {}
    // After a won Flowers run, Next is usually Greenhouse — make that the big button
    const preferNext = !!(results.won && !caught && !night && nextLab && nextId && nextId !== 'run');
    // preferNext: primary → path Next (continue/Greenhouse), secondary → Level N (try again)
    // else: primary → Try again / Level N / Play again, secondary → Home / Greenhouse
    if (preferNext) {
      continueHit = bigButton(cx, nextLab, bx, y + h - 134 * k, bw, 62 * k, '#5ecf7a', 24 * k);
      tryAgainHit = bigButton(cx, again, bx, y + h - 64 * k, bw, 42 * k, '#ffe08a', 17 * k);
    } else {
      tryAgainHit = bigButton(cx, again, bx, y + h - 134 * k, bw, 62 * k, '#5ecf7a', 26 * k);
      continueHit = bigButton(cx, night ? 'Home' : 'Greenhouse', bx, y + h - 64 * k, bw, 48 * k, '#ffe08a', 19 * k);
    }
    goNurseryHit = continueHit;
    cx.restore();
    return continueHit;
  }

  /** Light per-frame read for the music: 0..1 pace, and whether the spider is close. */
  function getPace() {
    return {
      pace: Math.max(0, Math.min(1, (scroll - SCROLL0) / (SCROLL_MAX - SCROLL0))),
      close: chase.on && chase.gap < 0.35 ? 1 : 0
    };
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
      byColor: Object.assign({}, collected),
      targetFlower: targetFlower,
      goalKindLabel: flowerPlural(targetFlower),
      handFlower: handFlower,
      stumbles: stumbles,
      scrapeKneeT: scrapeKneeT,
      invulnT: invulnT,
      kneesLeft: kneesLeft,
      kneesMax: KNEES_MAX,
      ohNoT: ohNoT,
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
      winFlowers: winFlowers,
      pickFlash: pickFlash,
      combo: combo,
      bestCombo: runBestCombo,
      scroll0: SCROLL0,
      scrollMax: SCROLL_MAX,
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
      scroll: scroll,
      chase: Object.assign({ id: chaser().id }, chase),
      boostT: boostT,
      boostsWon: boostsWon,
      coinsWon: coinsWon,
      level: level,
      goalCard: !!goalCard,
      distZ: distZ(),
      sceneryFences: 1, // continuous rail fence always drawn
      sceneryKinds: scenery.map((s) => s.kind),
      toddler: true,
      worldId: worldId,
      worldName: theme().name,
      magnetT: magnetT,
      flightT: flightT,
      powersGrabbed: powersGrabbed,
      logsCleared: logsCleared,
      chicksCarried: chicksCarried,
      chicksRescuedRun: chicksRescuedRun,
      mamaPopT: mamaPopT,
      mamaPopKind: mamaPopKind,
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
    stumbleT = 0; // standing oops uses scrape pose — don't also queue stumble
    ohNoT = Math.max(scrapeKneeT, OH_NO_SEC); // keep callout visible with the pose
    invulnT = INVULN_DUR;
  }
  /** Test helpers for the chaser. */
  function debugChase(gap) { chase.on = 1; chase.gap = gap; chase.show = gap; chase.x = laneX; }
  /** No chaser for the rest of this run, so a test can look at the path for as long as it needs. */
  function debugNoChase() { chase.off = 1; }
  function debugTickle() { chase.on = 1; startTickle(); }
  function setOnHit(fn) { onHitCb = fn; }
  function setOnPick(fn) { onPickCb = fn; }

  /**
   * Test helper — place one obstacle of `type` in Haven's lane and step until
   * collision registers (chaser gains + scrape). Clears i-frames first.
   */
  function debugCollideObstacle(type) {
    type = type || 'hay';
    debugClearScrape();
    invulnT = 0;
    jumpT = 0;
    duckT = 0;
    entities = [];
    putObstacle(lane, 0.18, type);
    const before = chase.gap;
    // One collision step (scroll frozen after hit)
    update(1 / 60);
    return {
      type: type,
      hit: !!(entities[0] && entities[0].hit),
      gapBefore: before,
      gapAfter: chase.gap,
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
  /** Test helper: jump to an absolute lane index 0..2. */
  function debugSetLane(i) {
    lane = Math.max(0, Math.min(LANES - 1, i | 0));
    laneAnim = 0;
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
    totalPicked = targetFlower
      ? (collected[targetFlower] | 0)
      : SPECIES.reduce((n, id) => n + (collected[id] | 0), 0);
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
    debugSetCarriedChicks(CHICK_CARRY_MAX);
    deliverChicksToMama();
  }

  /** Test/shot helper: jetpack flight with wing shield covering body (Ted T). */
  function debugForceFlight(sec) {
    if (sec === 0) {
      flightT = 0;
      return { ok: true, flightT: 0, knees: kneesLeft };
    }
    if (!active) {
      try { reset({ skipIntro: 1, skipCard: 1, worldId: worldId || 'market' }); } catch (e) {}
    }
    startFlight();
    flightT = Math.max(2.5, sec != null ? sec : COSTUME_SEC);
    runPhase = 5;
    jumpT = 0; duckT = 0; scrapeKneeT = 0; stumbleT = 0; ohNoT = 0;
    return { ok: true, flightT: flightT, knees: kneesLeft };
  }

  /** Ted 184/185: stable layout probe for visreg (Haven + fence + goal HUD clearance). */
  function layoutProbe() {
    const havenH = H * HAVEN_H_RATIO;
    const fy = havenFootY();
    const goalTop = Math.max(playTop, hudClearY || 0) + 4;
    const boost = lastBoostDraw ? Object.assign({}, lastBoostDraw) : null;
    return {
      W: W, H: H, playTop: playTop, playBot: playBot,
      hudClearY: hudClearY || 0,
      goalHudTop: goalTop,
      goalHudBottom: goalHudBottom || (goalTop + 50),
      havenH: havenH, havenFootY: fy, horizonY: horizonY(), footY: footY(),
      fenceL: fenceOuterXAtY(fy, -1), fenceR: fenceOuterXAtY(fy, 1),
      laneXs: laneCentersAt(fy).slice(),
      // Ted 193: wing span ≈ body width (shoulders→hips, ≈0.62× havenH), not head-sized
      boostWingSpan: boost ? boost.wingSpan : null,
      boostHavenH: boost ? boost.havenH : null,
      jumpDur: JUMP_DUR,
      jumpReactZ: JUMP_REACT_Z,
      rowZ: ROW_Z
    };
  }

  return {
    reset, setViewport, update, draw, drawGetReady, drawResults, finish, takeCollected, getState, getPace, getContinueHit,
    onPointerDown, onPointerMove, onPointerUp,
    changeLane, tryJump, tryDuck, pulseSwipeHint,
    debugSetDusk, debugForceJump, debugForceDuck, debugForceLane, debugSetLane, debugSetEntities, debugSetCollected,
    debugAdvance, debugClearPowers, debugForceHit, debugClearScrape, debugHoldScrape,
    debugCollideObstacle, setOnHit, setOnPick,
    debugSpawnChick, debugSetCarriedChicks, debugSpawnMommyHen, debugForceChickHome, debugForceFlight, spawnMommyHen,
    sceneryScreenBoxes, countSceneryOverlaps, countFenceOverlaps, layoutProbe,
    fenceOuterLeftX, fenceOuterRightX, fenceOuterXAtY, sidePropLayout,
    minSideZGap, mommyHenMinGap, clearSceneryNearMommy, seedScenery,
    debugSetScenery: function (list) {
      scenery = (list || []).map((s) => Object.assign({}, s));
    },
    debugPushScenery: function (item) {
      if (!item) return;
      scenery.push(Object.assign({}, item));
    },
    minObPickupZGap,
    measurePoseDrawnHeight, measurePropDrawnHeight, propHeight, zScale, drawHavenFrame, havenContentBounds, havenWorldScale,
    debugForcePick: function () { pickFlash = 0.6; jumpT = 0; duckT = 0; scrapeKneeT = 0; },
    debugLoseKnee: function () {
      invulnT = 0; scrapeKneeT = 0; stumbleT = 0;
      return loseKnee('tickle');
    },
    /** Bring the tickle spider into a clear mid-near shot for art audits. */
    debugForceChase: function (gap) {
      // from Ted: pose Eek for shots without ghosting Haven
      chase.on = 1;
      chase.caught = 0;
      chase.tickleT = 0;
      chase.gap = gap != null ? gap : 0.22;
      chase.show = chase.gap;
      chase.x = laneX;
      chase.warned = 1;
      invulnT = 0;
      scrapeKneeT = 0;
      ohNoT = 0;
      return { gap: chase.gap, x: chase.x };
    },
    SPECIES, OB_KINDS, RUN_SEC, ART, HAVEN_H_RATIO, BOOST_EVERY, BOOST_COINS, WIN_COINS, RUN_FRAME_DT, KNEES_MAX,
    drawTickleSpider, drawTickleMosquito, drawFirefly, drawStartCard, drawEndCard, drawPrize, drawCoin,
    get WIN_FLOWERS() { return winFlowers; }, GOAL_STEPS, debugChase, debugNoChase, debugTickle,
    SCROLL0, SCROLL_MAX, SCROLL_RAMP, SCRAPE_DUR, INVULN_DUR, CLUMP_MAX, SIDE_Z_SEP,
    OB_PICKUP_Z_SEP, ROW_Z, ROW_SEC, EASE, EASE_FLOWER, EASE_NIGHT, COTTAGE_Z_SEP, SIDE_EDGE_MARGIN, FENCE_PROP_GAP, GOAL_CELEBRATE_SEC,
    BUMP_DROP, JUMP_COYOTE, COMBO_WINDOW, WORLD_THEMES, CHICK_CARRY_MAX,
    triggerGoalCelebrate, maybeSpawnCottage, countBarns
  };
})();

window.HGRunner = HGRunner;
