'use strict';
/**
 * Haven's Garden — Phase 1 (M11) Badge Board
 * Bronze / Silver / Gold across 7 modes. Celebration butterflies only (never confetti).
 */
(function () {
  const TIERS = ['bronze', 'silver', 'gold'];
  const TIER_LABEL = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };
  // Metal-looking medal discs (Bronze / Silver / Gold must read clearly)
  const TIER_COLOR = { bronze: '#b87333', silver: '#c5cdd8', gold: '#e8b923' };

  /** One row per mode — kid-short titles + goals. */
  const MODES = [
    {
      id: 'runner',
      title: 'Flower Runner',
      icon: 'flower',
      modeKey: 'run',
      bronze: { goal: 20, label: 'Pick 20 flowers in one run', unit: 'flowers' },
      silver: { goal: 3, label: 'Fill 3 full baskets', unit: 'baskets' },
      gold: { goal: 1, label: 'Bring a lost chick home', unit: 'chicks', altGoal: 10, altLabel: 'Fill 10 full baskets' }
    },
    {
      id: 'greenhouse',
      title: 'Master Grower',
      icon: 'seed',
      modeKey: 'greenhouse',
      bronze: { goal: 5, label: 'Grow 5 flowers', unit: 'grown' },
      silver: { goal: 3, label: 'Finish all 3 seed levels', unit: 'levels' },
      gold: { goal: 4, label: 'Grow every flower type', unit: 'types' }
    },
    {
      id: 'butterfly',
      title: 'Butterfly Keeper',
      icon: 'butterfly',
      modeKey: 'butterflies',
      bronze: { goal: 5, label: 'Catch 5 butterflies', unit: 'caught' },
      silver: { goal: 20, label: 'Catch 20 butterflies', unit: 'caught' },
      gold: { goal: 4, label: 'Find every butterfly kind', unit: 'kinds' }
    },
    {
      id: 'cbn',
      title: 'Rainbow Artist',
      icon: 'color',
      modeKey: 'color',
      bronze: { goal: 1, label: 'Finish 1 picture', unit: 'pics' },
      silver: { goal: 5, label: 'Finish 5 pictures', unit: 'pics' },
      gold: { goal: 15, label: 'Finish 15 pictures', unit: 'pics' }
    },
    {
      id: 'market',
      title: 'Bouquet Seller',
      icon: 'bouquet',
      modeKey: 'market',
      bronze: { goal: 1, label: 'Sell 1 bouquet', unit: 'sales' },
      silver: { goal: 10, label: 'Sell 10 bouquets', unit: 'sales' },
      gold: { goal: 25, label: 'Sell 25 bouquets', unit: 'sales' }
    },
    {
      id: 'hive',
      title: 'Honey Bee',
      icon: 'honey',
      modeKey: 'hive',
      bronze: { goal: 1, label: 'Bring home 1 bee', unit: 'bees' },
      silver: { goal: 1, label: 'Fill the honey shelf', unit: 'shelf' },
      gold: { goal: 5, label: 'Fill the shelf 5 times', unit: 'shelfFills' }
    },
    {
      id: 'bugbook',
      title: 'Garden Explorer',
      icon: 'bug',
      modeKey: 'bugbook',
      bronze: { goal: 5, label: 'Find 5 bugs', unit: 'bugs' },
      silver: { goal: 0.5, label: 'Fill half the book', unit: 'bookFrac' },
      gold: { goal: 1, label: 'Fill the whole book', unit: 'bookFrac' }
    }
  ];

  const BUG_BOOK_KINDS = ['ladybug', 'grasshopper', 'butterfly', 'bee'];
  const FLOWER_TYPES = ['daisy', 'tulip', 'sunflower', 'bluebell'];
  const BUTTERFLY_KINDS = ['monarch', 'morpho', 'swallowtail', 'meadow'];

  function freshBadgeState() {
    const earned = {};
    const progress = {};
    MODES.forEach((m) => {
      earned[m.id] = { bronze: 0, silver: 0, gold: 0 };
      progress[m.id] = {};
    });
    return {
      earned,
      progress,
      counters: {
        bestRunFlowers: 0,
        fullBaskets: 0,
        chicksHome: 0,
        flowersGrown: 0,
        grownTypes: {},
        seedLevelsDone: 0,
        butterfliesCaught: 0,
        butterflyKinds: {},
        cbnDone: 0,
        bouquetsSold: 0,
        beesHome: 0,
        shelfFullOnce: 0,
        shelfFills: 0,
        bugsFound: 0
      },
      celebrated: {}
    };
  }

  function migrateBadges(raw) {
    const base = freshBadgeState();
    if (!raw || typeof raw !== 'object') return base;
    const src = raw.badges && typeof raw.badges === 'object' ? raw.badges : raw;
    const out = base;
    if (src.counters && typeof src.counters === 'object') {
      Object.keys(out.counters).forEach((k) => {
        if (src.counters[k] != null && typeof src.counters[k] !== 'object') {
          out.counters[k] = Math.max(0, src.counters[k] | 0);
        } else if (k === 'grownTypes' || k === 'butterflyKinds') {
          out.counters[k] = Object.assign({}, src.counters[k] || {});
        }
      });
    }
    MODES.forEach((m) => {
      const e = (src.earned && src.earned[m.id]) || {};
      out.earned[m.id] = {
        bronze: e.bronze ? 1 : 0,
        silver: e.silver ? 1 : 0,
        gold: e.gold ? 1 : 0
      };
      if (src.celebrated && src.celebrated[m.id]) {
        out.celebrated[m.id] = Object.assign({}, src.celebrated[m.id]);
      }
    });
    return out;
  }

  function ensureOnExtras(ex) {
    if (!ex.badges || typeof ex.badges !== 'object') ex.badges = freshBadgeState();
    else ex.badges = migrateBadges(ex.badges);
    return ex.badges;
  }

  /** Sync counters from live SAVE / extras / optional runtime snapshot. */
  function syncCounters(ex, save, runtime) {
    const b = ensureOnExtras(ex);
    const c = b.counters;
    runtime = runtime || {};

    if (runtime.bestRunFlowers != null) {
      c.bestRunFlowers = Math.max(c.bestRunFlowers | 0, runtime.bestRunFlowers | 0);
    }
    if (runtime.fullBasket) c.fullBaskets = (c.fullBaskets | 0) + 1;
    if (runtime.chickHome) c.chicksHome = Math.max(c.chicksHome | 0, (ex.chicksRescued | 0));
    c.chicksHome = Math.max(c.chicksHome | 0, ex.chicksRescued | 0);

    if (runtime.flowerGrown) {
      c.flowersGrown = (c.flowersGrown | 0) + (runtime.flowerGrown | 0);
    }
    if (runtime.grownType) {
      if (!c.grownTypes) c.grownTypes = {};
      c.grownTypes[runtime.grownType] = 1;
    }
    // Seed levels from ghBlooms goals (3 / 6 / 12)
    const blooms = ex.ghBlooms | 0;
    let levels = 0;
    if (blooms >= 3) levels++;
    if (blooms >= 6) levels++;
    if (blooms >= 12) levels++;
    c.seedLevelsDone = Math.max(c.seedLevelsDone | 0, levels);

    if (runtime.butterflyCatch) {
      c.butterfliesCaught = (c.butterfliesCaught | 0) + (runtime.butterflyCatch | 0);
    }
    if (runtime.butterflyKind) {
      if (!c.butterflyKinds) c.butterflyKinds = {};
      c.butterflyKinds[runtime.butterflyKind] = 1;
    }
    // Also count bug-book butterflies
    const bugs = ex.bugs || {};
    c.butterfliesCaught = Math.max(c.butterfliesCaught | 0, bugs.butterfly | 0);

    c.cbnDone = Math.max(
      c.cbnDone | 0,
      (ex.cbnDone || []).length,
      ((ex.cbnV && ex.cbnV.done) || []).length
    );

    // Bouquet Seller counts bouquet sales only — never seed from stats.sales
    // (sales also includes loose flowers and honey jars).
    if (runtime.bouquetSold) {
      c.bouquetsSold = (c.bouquetsSold | 0) + (runtime.bouquetSold | 0);
    }

    c.beesHome = Math.max(c.beesHome | 0, ex.bees | 0);
    if (runtime.beeHome) c.beesHome = (c.beesHome | 0) + (runtime.beeHome | 0);
    c.shelfFills = Math.max(c.shelfFills | 0, ex.shelfFills | 0);
    if (runtime.shelfFull) {
      c.shelfFullOnce = 1;
      c.shelfFills = (c.shelfFills | 0) + 1;
      ex.shelfFills = Math.max(ex.shelfFills | 0, c.shelfFills | 0);
    }
    if ((c.shelfFills | 0) > 0) c.shelfFullOnce = 1;

    // Bugs found: unique kinds in extras.bugs
    let found = 0;
    BUG_BOOK_KINDS.forEach((k) => { if ((bugs[k] | 0) > 0) found++; });
    c.bugsFound = Math.max(c.bugsFound | 0, found);
    if (save && Array.isArray(save.baskets)) { /* noop */ }
    c.fullBaskets = Math.max(c.fullBaskets | 0, (save && save.baskets) | 0);

    return b;
  }

  function progressFor(mode, tier, counters) {
    const def = MODES.find((m) => m.id === mode);
    if (!def) return { have: 0, need: 1, label: '' };
    const t = def[tier];
    const c = counters || {};
    let have = 0;
    let need = t.goal;
    switch (t.unit) {
      case 'flowers': have = c.bestRunFlowers | 0; break;
      case 'baskets': have = c.fullBaskets | 0; break;
      case 'chicks':
        have = Math.max(c.chicksHome | 0, c.fullBaskets >= (t.altGoal || 10) ? 1 : 0);
        need = 1;
        break;
      case 'grown': have = c.flowersGrown | 0; break;
      case 'levels': have = c.seedLevelsDone | 0; break;
      case 'types':
        have = Object.keys(c.grownTypes || {}).filter((k) => FLOWER_TYPES.indexOf(k) >= 0).length;
        need = FLOWER_TYPES.length;
        break;
      case 'caught': have = c.butterfliesCaught | 0; break;
      case 'kinds':
        have = Object.keys(c.butterflyKinds || {}).length;
        // Fallback: butterfly bug count counts as kinds progress proxy
        if (have < 1 && (c.butterfliesCaught | 0) > 0) have = Math.min(need, 1);
        need = BUTTERFLY_KINDS.length;
        break;
      case 'pics': have = c.cbnDone | 0; break;
      case 'sales': have = c.bouquetsSold | 0; break;
      case 'bees': have = c.beesHome | 0; break;
      case 'shelf': have = c.shelfFullOnce | 0; need = 1; break;
      case 'shelfFills': have = c.shelfFills | 0; break;
      case 'bugs': have = c.bugsFound | 0; break;
      case 'bookFrac': {
        const total = BUG_BOOK_KINDS.length;
        have = c.bugsFound | 0;
        need = Math.max(1, Math.ceil(total * t.goal));
        break;
      }
      default: have = 0;
    }
    return { have: Math.min(have, need * 4), need, label: t.label, unit: t.unit };
  }

  /** Evaluate & claim newly earned badges. Returns list of {mode,tier,title}. */
  function evaluate(ex, save, runtime) {
    const b = syncCounters(ex, save, runtime);
    const newly = [];
    MODES.forEach((m) => {
      TIERS.forEach((tier) => {
        if (b.earned[m.id][tier]) return;
        const p = progressFor(m.id, tier, b.counters);
        let ok = p.have >= p.need;
        // Gold Flower Runner: chick OR 10 baskets
        if (m.id === 'runner' && tier === 'gold') {
          ok = (b.counters.chicksHome | 0) >= 1 || (b.counters.fullBaskets | 0) >= 10;
        }
        if (ok) {
          b.earned[m.id][tier] = 1;
          newly.push({
            mode: m.id,
            tier,
            title: m.title,
            tierLabel: TIER_LABEL[tier],
            label: m[tier].label
          });
        }
      });
    });
    return newly;
  }

  function nextBadge(modeId, ex) {
    const b = ensureOnExtras(ex);
    const m = MODES.find((x) => x.id === modeId);
    if (!m) return null;
    for (let i = 0; i < TIERS.length; i++) {
      const tier = TIERS[i];
      if (!b.earned[m.id][tier]) {
        const p = progressFor(m.id, tier, b.counters);
        return {
          mode: m.id,
          title: m.title,
          tier,
          tierLabel: TIER_LABEL[tier],
          color: TIER_COLOR[tier],
          have: p.have,
          need: p.need,
          label: p.label,
          icon: m.icon
        };
      }
    }
    return {
      mode: m.id,
      title: m.title,
      tier: 'gold',
      tierLabel: 'Gold',
      color: TIER_COLOR.gold,
      have: 1,
      need: 1,
      label: 'All badges!',
      complete: 1,
      icon: m.icon
    };
  }

  function boardRows(ex) {
    const b = ensureOnExtras(ex);
    return MODES.map((m) => {
      const tiers = TIERS.map((tier) => {
        const earned = !!(b.earned[m.id] && b.earned[m.id][tier]);
        const p = progressFor(m.id, tier, b.counters);
        return {
          tier,
          tierLabel: TIER_LABEL[tier],
          color: TIER_COLOR[tier],
          earned,
          have: p.have,
          need: p.need,
          label: p.label
        };
      });
      return {
        id: m.id,
        title: m.title,
        icon: m.icon,
        modeKey: m.modeKey,
        tiers,
        next: nextBadge(m.id, ex)
      };
    });
  }

  /** Master Grower expansion stage: 1 starter, 2 sunny (bronze/silver), 3 grand (gold). */
  function greenhouseExpandStage(ex) {
    const b = ensureOnExtras(ex);
    const e = b.earned.greenhouse || {};
    if (e.gold) return 3;
    if (e.silver || e.bronze) return 2;
    return 1;
  }

  function expandMeta(stage) {
    const s = Math.max(1, Math.min(3, stage | 0));
    if (s >= 3) {
      return {
        stage: 3,
        name: 'Grand Butterfly Botanical House',
        beds: 16,
        blurb: 'All four rows of pots!'
      };
    }
    if (s >= 2) {
      return {
        stage: 2,
        name: 'Sunny Conservatory',
        beds: 12,
        blurb: 'Three rows of pots!'
      };
    }
    return {
      stage: 1,
      name: 'Starter Glasshouse',
      beds: 8,
      blurb: 'Two cozy rows'
    };
  }

  function modeIdForPlace(placeId) {
    const map = {
      run: 'runner', meadow: 'runner', play: 'runner',
      greenhouse: 'greenhouse',
      butterflies: 'butterfly',
      color: 'cbn',
      market: 'market',
      hive: 'hive',
      bugbook: 'bugbook'
    };
    return map[placeId] || null;
  }

  window.HGBadges = {
    TIERS, TIER_LABEL, TIER_COLOR, MODES, BUG_BOOK_KINDS, FLOWER_TYPES, BUTTERFLY_KINDS,
    freshBadgeState, migrateBadges, ensureOnExtras, syncCounters,
    progressFor, evaluate, nextBadge, boardRows,
    greenhouseExpandStage, expandMeta, modeIdForPlace
  };
})();
