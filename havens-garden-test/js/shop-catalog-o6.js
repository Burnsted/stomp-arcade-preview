'use strict';
/**
 * Haven's Garden — O6 shop catalog (Ted Jan 1, 2027).
 * 52 items / upgrade steps, Dress Path buyable (incl. former earned dresses),
 * world gates on coins EARNED, save migration for older owned keys.
 */
const HGShopCatalog = (() => {
  const ART = 'assets/franz-bs/shop/';
  const WORLD = {
    1: { id: 1, name: "Haven's Garden", tag: 'shop-world-havens-garden', earnedAt: 0 },
    2: { id: 2, name: 'Butterfly Glasshouse', tag: 'shop-world-butterfly-glasshouse', earnedAt: 380 },
    3: { id: 3, name: 'Moonlily Pond', tag: 'shop-world-moonlily-pond', earnedAt: 650 }
  };

  /** Categories shown as painted leaf tags. */
  const CATS = [
    { id: 'dresses', label: 'Dresses' },
    { id: 'shoes', label: 'Shoes & Hats' },
    { id: 'tools', label: 'Garden Tools' },
    { id: 'pets', label: 'Pets & Buddies' },
    { id: 'decor', label: 'Decorations' }
  ];

  /**
   * Catalog. Legacy ids kept for dresses/tools she already owns.
   * gate: { world, game, level?, label }
   * upgradeOf: shared progress key for multi-step tools (owned[upgradeOf] = step)
   */
  const ITEMS = [
    /* ---- Dresses (Dress Path order) ---- */
    { id: 'dressPink', label: "Haven's Pink", cat: 'dresses', kind: 'dress', cost: 0, free: 1, path: 1, art: 'shop-dress-havens-pink', gate: { world: 1, game: 'run', label: 'Start' }, effect: { look: 1 } },
    { id: 'dressSky', label: 'Ladybug', cat: 'dresses', kind: 'dress', cost: 12, path: 2, art: 'shop-dress-ladybug', gate: { world: 1, game: 'run', level: 1, label: 'Flower Run' }, effect: { marketBonusEvery: 5 }, tint: '#E06060' },
    { id: 'dressSunny', label: 'Caterpillar', cat: 'dresses', kind: 'dress', cost: 16, path: 3, art: 'shop-dress-caterpillar', gate: { world: 1, game: 'greenhouse', level: 1, label: 'Greenhouse' }, effect: { look: 1 }, tint: '#7EC050' },
    { id: 'dressHoneybee', label: 'Honeybee', cat: 'dresses', kind: 'dress', cost: 80, path: 4, art: 'shop-dress-honeybee', gate: { world: 1, game: 'hive', level: 2, label: 'Bees' }, effect: { look: 1 } },
    { id: 'dressLeaf', label: 'Butterfly Leaf', cat: 'dresses', kind: 'dress', cost: 110, path: 5, art: '../../batch-p/shop/leaf', gate: { world: 1, game: 'butterflies', level: 1, label: 'Butterflies' }, effect: { look: 1 }, legacyDress: 'leaf' },
    { id: 'dressKite', label: 'Paper Kite', cat: 'dresses', kind: 'dress', cost: 140, path: 6, art: '../../batch-p/shop/paper-kite', gate: { world: 2, game: 'canopy', level: 1, label: 'Butterfly Canopy' }, effect: { look: 1 } },
    { id: 'dressOrchid', label: 'Orchid', cat: 'dresses', kind: 'dress', cost: 190, path: 7, art: '../../batch-p/shop/orchid', gate: { world: 2, game: 'orchid', level: 2, label: 'Orchid Hive' }, effect: { look: 1 } },
    { id: 'dressStar', label: 'Starlight', cat: 'dresses', kind: 'dress', cost: 220, path: 8, art: '../../batch-p/shop/star', gate: { world: 2, game: 'firefly', level: 1, label: 'Fireflies' }, effect: { look: 1 }, legacyDress: 'star' },
    { id: 'dressMoth', label: 'Moth Wing', cat: 'dresses', kind: 'dress', cost: 260, path: 9, art: '../../batch-p/shop/moth-wing', gate: { world: 3, game: 'moth', level: 2, label: 'Moth Garden' }, effect: { look: 1 } },
    { id: 'dressLily', label: 'Water Lily', cat: 'dresses', kind: 'dress', cost: 320, path: 10, art: '../../batch-p/shop/water-lily', gate: { world: 3, game: 'pond', level: 2, label: 'Pond Planter' }, effect: { look: 1 } },
    { id: 'dressMoon', label: 'Moonlight Party', cat: 'dresses', kind: 'dress', cost: 400, path: 11, art: '../../batch-p/shop/moonlight-party', gate: { world: 3, game: 'moon', level: 1, label: 'Moonlily Pond' }, effect: { look: 1 } },

    /* ---- Shoes & Hats ---- */
    { id: 'flowerCrown', label: 'Flower Crown', cat: 'shoes', kind: 'hat', cost: 20, art: 'shop-flower-crown', gate: { world: 1, game: 'run', level: 2, label: 'Flower Run' } },
    { id: 'sparkleShoes', label: 'Sparkle Shoes', cat: 'shoes', kind: 'shoes', cost: 30, art: 'shop-sparkle-shoes', gate: { world: 1, game: 'run', level: 3, label: 'Flower Run' } },
    { id: 'sunHat', label: 'Sun Hat', cat: 'shoes', kind: 'hat', cost: 40, art: 'shop-sun-hat', gate: { world: 1, game: 'greenhouse', level: 2, label: 'Greenhouse' } },
    { id: 'rainBoots', label: 'Rain Boots', cat: 'shoes', kind: 'shoes', cost: 55, art: 'shop-rain-boots', gate: { world: 1, game: 'greenhouse', level: 3, label: 'Greenhouse' } },
    { id: 'beekeeperHat', label: 'Beekeeper Hat', cat: 'shoes', kind: 'hat', cost: 65, art: 'shop-beekeeper-hat', gate: { world: 1, game: 'hive', level: 3, label: 'Bees' } },
    { id: 'butterflyClips', label: 'Butterfly Clips', cat: 'shoes', kind: 'hat', cost: 100, art: 'shop-butterfly-hair-clips', gate: { world: 2, game: 'butterflies', label: 'Glasshouse' } },
    { id: 'leafBoots', label: 'Leaf Boots', cat: 'shoes', kind: 'shoes', cost: 130, art: 'shop-leaf-boots', gate: { world: 2, game: 'vine', level: 2, label: 'Vine Run' } },
    { id: 'moonSlippers', label: 'Moon Slippers', cat: 'shoes', kind: 'shoes', cost: 180, art: 'shop-moon-slippers', gate: { world: 3, game: 'moth', label: 'Moonlily Pond' } },
    { id: 'starCrown', label: 'Star Crown', cat: 'shoes', kind: 'hat', cost: 280, art: 'shop-star-crown', gate: { world: 3, game: 'lanterns', level: 3, label: 'Firefly Lanterns' } },

    /* ---- Garden Tools (upgrades) ---- */
    { id: 'biggerBasket1', label: 'Bigger Basket', cat: 'tools', kind: 'upgrade', cost: 15, art: 'shop-bigger-basket-1', upgradeOf: 'biggerBasket', step: 1, steps: 3, gate: { world: 1, game: 'run', level: 1, label: 'Flower Run' }, effect: { basketCoins: 2 } },
    { id: 'biggerBasket2', label: 'Bigger Basket II', cat: 'tools', kind: 'upgrade', cost: 45, art: 'shop-bigger-basket-2', upgradeOf: 'biggerBasket', step: 2, steps: 3, gate: { world: 1, game: 'run', level: 2, label: 'Flower Run' }, effect: { basketCoins: 4 } },
    { id: 'biggerBasket3', label: 'Bigger Basket III', cat: 'tools', kind: 'upgrade', cost: 95, art: 'shop-bigger-basket-3', upgradeOf: 'biggerBasket', step: 3, steps: 3, gate: { world: 1, game: 'run', level: 3, label: 'Flower Run' }, effect: { basketCoins: 6 } },
    { id: 'shovel', label: 'Shovel', cat: 'tools', kind: 'tool', cost: 10, art: 'shop-shovel', gate: { world: 1, game: 'greenhouse', level: 1, label: 'Greenhouse' }, effect: { plantFast: 1 } },
    { id: 'sparkle', label: 'Sparkle Basket', cat: 'tools', kind: 'tool', cost: 15, art: 'shop-sparkle-basket', gate: { world: 1, game: 'greenhouse', level: 2, label: 'Greenhouse' }, effect: { multiPick: 1 } },
    { id: 'wateringCan1', label: 'Watering Can', cat: 'tools', kind: 'upgrade', cost: 35, art: 'shop-watering-can', upgradeOf: 'wateringCan', step: 1, steps: 2, gate: { world: 1, game: 'greenhouse', level: 2, label: 'Greenhouse' }, effect: { waterFast: 1 } },
    { id: 'wateringCan2', label: 'Watering Can II', cat: 'tools', kind: 'upgrade', cost: 85, art: 'shop-watering-can-2', upgradeOf: 'wateringCan', step: 2, steps: 2, gate: { world: 1, game: 'greenhouse', level: 3, label: 'Greenhouse' }, effect: { waterSplash: 1 } },
    { id: 'bigNet', label: 'Big Net', cat: 'tools', kind: 'upgrade', cost: 20, art: 'shop-big-net', upgradeOf: 'bigNet', step: 1, steps: 2, gate: { world: 1, game: 'butterflies', level: 1, label: 'Butterflies' }, effect: { netScale: 1.25 } },
    { id: 'bigNet2', label: 'Big Net II', cat: 'tools', kind: 'upgrade', cost: 75, art: 'shop-big-net-2', upgradeOf: 'bigNet', step: 2, steps: 2, gate: { world: 1, game: 'butterflies', level: 3, label: 'Butterflies' }, effect: { netScale: 1.5 } },
    { id: 'honeyJar1', label: 'Honey Jars', cat: 'tools', kind: 'upgrade', cost: 30, art: 'shop-honey-jar-1', upgradeOf: 'honeyJar', step: 1, steps: 2, gate: { world: 1, game: 'hive', level: 1, label: 'Bees' }, effect: { jarCoins: 1 } },
    { id: 'honeyJar2', label: 'Honey Jars II', cat: 'tools', kind: 'upgrade', cost: 90, art: 'shop-honey-jar-2', upgradeOf: 'honeyJar', step: 2, steps: 2, gate: { world: 1, game: 'hive', level: 3, label: 'Bees' }, effect: { jarCoins: 2 } },
    { id: 'marketStall1', label: 'Market Stall', cat: 'tools', kind: 'upgrade', cost: 40, art: 'shop-market-stall', upgradeOf: 'marketStall', step: 1, steps: 3, gate: { world: 1, game: 'market', level: 1, label: 'Market' }, effect: { look: 1 } },
    { id: 'marketStall2', label: 'Market Stall II', cat: 'tools', kind: 'upgrade', cost: 80, art: 'shop-market-stall-2', upgradeOf: 'marketStall', step: 2, steps: 3, gate: { world: 1, game: 'market', level: 2, label: 'Market' }, effect: { look: 1 } },
    { id: 'marketStall3', label: 'Market Stall III', cat: 'tools', kind: 'upgrade', cost: 120, art: 'shop-market-stall-3', upgradeOf: 'marketStall', step: 3, steps: 3, gate: { world: 1, game: 'market', level: 3, label: 'Market' }, effect: { saleBonus: 1 } },
    { id: 'crayonSpecial', label: 'Glitter Crayons', cat: 'tools', kind: 'crayon', cost: 24, art: 'shop-crayon-glitter', upgradeOf: 'crayonSet', step: 1, steps: 3, gate: { world: 1, game: 'color', level: 1, label: 'Colors' }, effect: { crayons: 'glitter' } },
    { id: 'crayonRainbow', label: 'Rainbow Crayons', cat: 'tools', kind: 'crayon', cost: 50, art: 'shop-crayon-rainbow', upgradeOf: 'crayonSet', step: 2, steps: 3, gate: { world: 1, game: 'color', level: 2, label: 'Colors' }, effect: { crayons: 'rainbow' } },
    { id: 'crayonPastel', label: 'Pastel Crayons', cat: 'tools', kind: 'crayon', cost: 90, art: 'shop-crayon-pastel', upgradeOf: 'crayonSet', step: 3, steps: 3, gate: { world: 1, game: 'color', level: 3, label: 'Colors' }, effect: { crayons: 'pastel' } },
    { id: 'stickerGarden', label: 'Garden Stickers', cat: 'tools', kind: 'sticker', cost: 25, art: 'shop-sticker-garden', upgradeOf: 'stickerPack', step: 1, steps: 3, gate: { world: 1, game: 'color', label: "Haven's Garden" }, effect: { stickers: 'garden' } },
    { id: 'stickerGlass', label: 'Glasshouse Stickers', cat: 'tools', kind: 'sticker', cost: 90, art: 'shop-sticker-glasshouse', upgradeOf: 'stickerPack', step: 2, steps: 3, gate: { world: 2, game: 'color', label: 'Glasshouse' }, effect: { stickers: 'glass' } },
    { id: 'stickerMoon', label: 'Moonlight Stickers', cat: 'tools', kind: 'sticker', cost: 150, art: 'shop-sticker-moonlight', upgradeOf: 'stickerPack', step: 3, steps: 3, gate: { world: 3, game: 'color', label: 'Moonlily Pond' }, effect: { stickers: 'moon' } },
    { id: 'fireflyJar', label: 'Firefly Jar', cat: 'tools', kind: 'tool', cost: 70, art: 'shop-firefly-jar', gate: { world: 1, game: 'firefly', level: 1, label: 'Fireflies' }, effect: { jarWide: 1 } },
    { id: 'vineGloves', label: 'Vine Gloves', cat: 'tools', kind: 'tool', cost: 110, art: 'shop-vine-gloves', gate: { world: 2, game: 'vine', level: 1, label: 'Vine Run' }, effect: { bumpShort: 0.5 } },
    { id: 'canopyNet', label: 'Canopy Net', cat: 'tools', kind: 'tool', cost: 120, art: 'shop-canopy-net', gate: { world: 2, game: 'canopy', level: 2, label: 'Butterfly Canopy' }, effect: { netScale: 1.35 } },
    { id: 'orchidJar', label: 'Orchid Honey Jar', cat: 'tools', kind: 'tool', cost: 125, art: 'shop-orchid-honey-jar', gate: { world: 2, game: 'orchid', level: 1, label: 'Orchid Hive' }, effect: { winCoins: 2 } },
    { id: 'mothLamp', label: 'Moth Lamp', cat: 'tools', kind: 'tool', cost: 160, art: 'shop-moth-lamp', gate: { world: 3, game: 'moth', level: 1, label: 'Moth Garden' }, effect: { mothFast: 1 } },
    { id: 'lanternPole', label: 'Lantern Pole', cat: 'tools', kind: 'tool', cost: 170, art: 'shop-lantern-pole', gate: { world: 3, game: 'lanterns', level: 1, label: 'Firefly Lanterns' }, effect: { lanternReach: 1 } },
    { id: 'moonDipper', label: 'Moon Honey Dipper', cat: 'tools', kind: 'tool', cost: 175, art: 'shop-moon-honey-dipper', gate: { world: 3, game: 'moonHive', level: 1, label: 'Moon Hive' }, effect: { winCoins: 2 } },
    { id: 'pondTrowel', label: 'Pond Trowel', cat: 'tools', kind: 'tool', cost: 180, art: 'shop-pond-trowel', gate: { world: 3, game: 'pond', level: 1, label: 'Pond Planter' }, effect: { plantFast: 1 } },

    /* ---- Pets & Buddies ---- */
    { id: 'buddyLadybug', label: 'Ladybug Friend', cat: 'pets', kind: 'buddy', cost: 50, art: 'shop-buddy-ladybug', gate: { world: 1, game: 'market', level: 1, label: 'Market' } },
    { id: 'buddyChick', label: 'Baby Chick', cat: 'pets', kind: 'buddy', cost: 60, art: 'shop-baby-chick', gate: { world: 1, game: 'run', level: 3, label: 'Flower Run' } },
    { id: 'buddyBee', label: 'Bumblebee Friend', cat: 'pets', kind: 'buddy', cost: 95, art: 'shop-buddy-bumblebee', gate: { world: 1, game: 'hive', label: 'Bees' } },
    { id: 'buddyBunny', label: 'Garden Bunny', cat: 'pets', kind: 'buddy', cost: 150, art: 'shop-buddy-bunny', gate: { world: 2, game: 'greenhouse', label: 'Glasshouse' } },
    { id: 'buddyMantis', label: 'Praying Mantis', cat: 'pets', kind: 'buddy', cost: 170, art: 'shop-praying-mantis', gate: { world: 2, game: 'vine', level: 3, label: 'Vine Run' } },
    { id: 'buddyMoth', label: 'Moon Moth', cat: 'pets', kind: 'buddy', cost: 230, art: 'shop-moon-moth', gate: { world: 3, game: 'moth', level: 3, label: 'Moth Garden' } },
    { id: 'buddyCricket', label: 'Pond Cricket', cat: 'pets', kind: 'buddy', cost: 250, art: 'shop-pond-cricket', gate: { world: 3, game: 'pond', level: 3, label: 'Pond Planter' } },

    /* ---- Decorations (kept) ---- */
    { id: 'birdBath', label: 'Bird Bath', cat: 'decor', kind: 'decor', cost: 60, art: 'shop-bird-bath', gate: { world: 1, game: 'greenhouse', label: 'Greenhouse' }, home: 1 },
    { id: 'paintedHive', label: 'Painted Beehive', cat: 'decor', kind: 'decor', cost: 75, art: 'shop-painted-beehive', gate: { world: 1, game: 'hive', level: 2, label: 'Bees' }, home: 1 },
    { id: 'flowerArch', label: 'Flower Arch', cat: 'decor', kind: 'decor', cost: 110, art: 'shop-flower-arch', gate: { world: 1, game: 'run', label: 'Flower Run' }, home: 1 },
    { id: 'butterflyHouse', label: 'Butterfly House', cat: 'decor', kind: 'decor', cost: 160, art: 'shop-butterfly-house', gate: { world: 2, game: 'butterflies', label: 'Glasshouse' }, home: 1 },
    { id: 'orchidPots', label: 'Orchid Pots', cat: 'decor', kind: 'decor', cost: 200, art: 'shop-orchid-pots', gate: { world: 2, game: 'orchid', level: 3, label: 'Orchid Hive' }, home: 1 },
    { id: 'fireflyLamp', label: 'Firefly Lamp Post', cat: 'decor', kind: 'decor', cost: 220, art: 'shop-firefly-lamp-post', gate: { world: 3, game: 'firefly', label: 'Moonlily Pond' }, home: 1 },
    { id: 'lilyPond', label: 'Lily Pond', cat: 'decor', kind: 'decor', cost: 300, art: 'shop-lily-pond', gate: { world: 3, game: 'pond', level: 2, label: 'Pond Planter' }, home: 1 },
    { id: 'gardenSwing', label: 'Garden Swing', cat: 'decor', kind: 'decor', cost: 400, art: 'shop-garden-swing', gate: { world: 3, game: 'all', label: 'Every game won' }, home: 1 }
  ];

  const BY_ID = Object.create(null);
  ITEMS.forEach((it) => { BY_ID[it.id] = it; });

  const GAME_PLACE = {
    run: 'run', meadow: 'run', play: 'run',
    greenhouse: 'greenhouse',
    butterflies: 'butterflies',
    hive: 'hive', bees: 'hive',
    market: 'market',
    color: 'color',
    firefly: 'night', night: 'night',
    canopy: 'worlds', vine: 'worlds', orchid: 'worlds',
    moth: 'worlds', lanterns: 'worlds', moon: 'worlds', moonHive: 'worlds', pond: 'worlds',
    all: 'worlds'
  };

  function item(id) { return BY_ID[id] || null; }
  function all() { return ITEMS.slice(); }
  function byCat(cat) { return ITEMS.filter((it) => it.cat === cat); }
  function dressPath() {
    return ITEMS.filter((it) => it.cat === 'dresses' && it.path).sort((a, b) => a.path - b.path);
  }

  function coinsEarned(ex) {
    // Prefer lifetime totals from v0.1.218+ (coinsEarnedTotal) when present
    const total = (ex && (ex.coinsEarnedTotal | 0)) || 0;
    const earned = (ex && (ex.coinsEarned | 0)) || 0;
    const stats = (ex && ex.stats && (ex.stats.coinsEarned | 0)) || 0;
    return Math.max(0, total, earned, stats);
  }

  function worldOpen(ex, worldId) {
    const w = WORLD[worldId] || WORLD[1];
    if (w.id <= 1) return true;
    if (ex && ex.worlds && (ex.worlds.open | 0) >= w.id) return true;
    if (ex && ex.world1BugGate && w.id === 2) return true;
    if (ex && ((ex.worlds && ex.worlds.w2) || ex.world2Open) && w.id === 2) return true;
    if (ex && ((ex.worlds && ex.worlds.w3) || ex.world3Open) && w.id === 3) return true;
    return coinsEarned(ex) >= (w.earnedAt | 0);
  }

  function levelDone(ex, game, level) {
    if (!level) return true;
    // World-1 Level 1 goods open with the shop (no dead end on day one).
    if ((level | 0) <= 1) return true;
    if (window.HGLevelsE && HGLevelsE.done) {
      const map = { hive: 'hive', greenhouse: 'greenhouse', market: 'market', butterflies: 'butterflies' };
      const g = map[game];
      if (g) {
        const have = HGLevelsE.done(g) | 0;
        if (have >= (level | 0)) return true;
      }
    }
    if (window.HGLevelsF && HGLevelsF.done) {
      const map = { run: 'run', firefly: 'firefly', night: 'firefly' };
      const g = map[game];
      if (g && (HGLevelsF.done(g) | 0) >= (level | 0)) return true;
    }
    // Soft open from lifetime coins for higher steps once the world is open
    const world = (ITEMS.find((i) => i.gate && i.gate.game === game) || { gate: { world: 1 } }).gate.world || 1;
    if (!worldOpen(ex, world)) return false;
    const earned = coinsEarned(ex);
    if ((level | 0) <= 2 && earned >= (WORLD[world].earnedAt | 0) + 40) return true;
    if ((level | 0) <= 3 && earned >= (WORLD[world].earnedAt | 0) + 120) return true;
    return false;
  }

  function isGateOpen(ex, it) {
    if (!it || !it.gate) return true;
    if (!worldOpen(ex, it.gate.world || 1)) return false;
    if (it.gate.game === 'all') {
      // Garden swing: every journey stop done, or world 3 fully open by earnings
      return worldOpen(ex, 3) && coinsEarned(ex) >= 800;
    }
    if (it.gate.level) return levelDone(ex, it.gate.game, it.gate.level);
    // World-open-only gates (no level): open with the world
    return true;
  }

  function ownedStep(ex, key) {
    if (!ex || !ex.owned) return 0;
    return Math.max(0, ex.owned[key] | 0);
  }

  function owns(ex, it) {
    if (!it) return false;
    if (it.free) return true;
    if (it.upgradeOf) return ownedStep(ex, it.upgradeOf) >= (it.step || 1);
    return !!(ex && ex.owned && ex.owned[it.id]);
  }

  function isVisibleUpgrade(ex, it) {
    if (!it.upgradeOf) return true;
    const have = ownedStep(ex, it.upgradeOf);
    // show the next step to buy, plus already owned steps as "Yours"
    if (have >= (it.step || 1)) return true;
    if (have + 1 === (it.step || 1)) return true;
    return false;
  }

  function canAfford(ex, it) {
    return ((ex && ex.flowerPoints) | 0) >= (it.cost | 0);
  }

  /**
   * Connect-before-sell (Claude P2). Cosmetics are always wired: wearing / placing is the effect.
   * Tool upgrades need a real gameplay hook; pure look tools (stall I/II) count as wired look.
   */
  function isWired(it) {
    if (!it) return false;
    if (it.free) return true;
    // Dresses, shoes, hats, pets, home decorations — buyable; world gates handle locks
    if (it.kind === 'dress' || it.kind === 'hat' || it.kind === 'shoes' || it.kind === 'buddy' || it.kind === 'decor') return true;
    const e = it.effect || {};
    if (e.basketCoins || e.netScale || e.jarCoins || e.saleBonus || e.marketBonusEvery) return true;
    if (e.plantFast || e.multiPick || e.waterFast || e.waterSplash) return true;
    if (e.jarWide || e.winCoins || e.bumpShort) return true;
    if (e.mothFast || e.lanternReach || e.vineHint) return true; // wired in World 2/3 hosts
    if (e.crayons || e.stickers) return true;
    if (e.look) return true; // prettier stall steps, etc.
    return false;
  }

  function status(ex, it) {
    if (!it) return { state: 'missing' };
    if (it.free || owns(ex, it)) {
      if (it.kind === 'dress') {
        const wid = wornId(it);
        const worn = (ex && ex.wornDress) === it.id || (ex && ex.wornDress) === wid
          || (it.id === 'dressPink' && !(ex && ex.wornDress));
        return { state: worn ? 'wearing' : 'owned' };
      }
      return { state: 'owned' };
    }
    if (!isWired(it)) {
      return {
        state: 'soon',
        world: (it.gate && it.gate.world) || 1,
        go: GAME_PLACE[it.gate && it.gate.game] || 'run',
        where: (it.gate && it.gate.label) || 'More to come'
      };
    }
    if (!isGateOpen(ex, it)) {
      return {
        state: 'locked',
        world: it.gate.world || 1,
        go: GAME_PLACE[it.gate.game] || 'run',
        where: it.gate.label || WORLD[it.gate.world || 1].name
      };
    }
    if (!canAfford(ex, it)) {
      return {
        state: 'need',
        need: (it.cost | 0) - ((ex && ex.flowerPoints) | 0),
        go: GAME_PLACE[it.gate && it.gate.game] || 'run',
        where: (it.gate && it.gate.label) || 'Play'
      };
    }
    return { state: 'buy' };
  }

  function artUrl(it, preferWebp) {
    if (!it || !it.art) return null;
    const base = ART + it.art;
    return preferWebp ? base + '.webp' : base + '.png';
  }

  /** Runtime effects from owned upgrades (Claude P2 hooks reused where the game reads them). */
  function effects(ex) {
    const out = {
      basketCoins: 0,
      netScale: 1,
      jarCoins: 0,
      saleBonus: 0,
      marketBonusEvery: 0,
      plantFast: 0,
      multiPick: 0,
      waterFast: 0,
      waterSplash: 0,
      jarWide: 1,
      winCoins: 0,
      orchidCoins: 0,
      moonCoins: 0,
      crayons: 0,
      stickers: 0,
      bumpShort: 1,
      canopyNet: 1,
      mothFast: 1,
      lanternReach: 1,
      lilyFast: 1,
      stall: 0
    };
    const basket = ownedStep(ex, 'biggerBasket');
    if (basket >= 3) out.basketCoins = 6;
    else if (basket >= 2) out.basketCoins = 4;
    else if (basket >= 1) out.basketCoins = 2;
    const net = ownedStep(ex, 'bigNet');
    if (net >= 2) out.netScale = 1.5;
    else if (net >= 1) out.netScale = 1.25;
    // Canopy Net is for Butterfly Canopy (own game), not World 1 Catch
    if (owns(ex, item('canopyNet'))) out.canopyNet = 1.25;
    const jars = ownedStep(ex, 'honeyJar');
    out.jarCoins = jars >= 2 ? 2 : (jars >= 1 ? 1 : 0);
    const stall = ownedStep(ex, 'marketStall');
    out.stall = stall;
    if (stall >= 3) out.saleBonus = 1;
    // Ladybug dress — Claude P2 flowerLuck / +1 every 5 bouquet sales
    if ((ex && ex.wornDress) === 'dressSky') out.marketBonusEvery = 5;
    if (owns(ex, item('shovel'))) out.plantFast = 1;
    if (owns(ex, item('pondTrowel'))) out.lilyFast = 0.65; // Pond Planter grows faster
    if (owns(ex, item('sparkle'))) out.multiPick = 1;
    const can = ownedStep(ex, 'wateringCan');
    // Step 1: one fewer sip; step 2: two fewer (waterSplash maps to stronger waterFast)
    out.waterFast = Math.min(2, can);
    if (can >= 2) out.waterSplash = 1;
    if (owns(ex, item('fireflyJar'))) out.jarWide = 1.25;
    if (owns(ex, item('orchidJar'))) { out.orchidCoins = 2; out.winCoins += 2; }
    if (owns(ex, item('moonDipper'))) { out.moonCoins = 2; out.winCoins += 2; }
    if (owns(ex, item('vineGloves'))) out.bumpShort = 0.5;
    if (owns(ex, item('mothLamp'))) out.mothFast = 1.8;
    if (owns(ex, item('lanternPole'))) out.lanternReach = 1.25;
    out.crayons = Math.max(ownedStep(ex, 'crayonSet'), (ex && ex.owned && ex.owned.crayonSpecial) ? 1 : 0);
    out.stickers = ownedStep(ex, 'stickerPack');
    return out;
  }

  function legacyCostSpent(ex) {
    let spent = 0;
    const legacy = [
      ['dressSky', 12], ['dressSunny', 16], ['bigNet', 20],
      ['crayonSpecial', 24], ['shovel', 10], ['sparkle', 15]
    ];
    legacy.forEach(([id, cost]) => {
      if (ex && ex.owned && ex.owned[id]) spent += cost;
    });
    return spent;
  }

  /** Migrate older saves into O6 owned keys. Idempotent. */
  function migrate(ex) {
    if (!ex || typeof ex !== 'object') return ex;
    if (!ex.owned || typeof ex.owned !== 'object') ex.owned = {};
    const o = ex.owned;

    // Always own pink dress
    o.dressPink = 1;

    // Sparkle shoes free if she bought the mislabeled Sparkle basket
    if (o.sparkle && !o.sparkleShoes) o.sparkleShoes = 1;

    // Upgrade ladders from flat flags
    if ((o.bigNet | 0) === 1 && (o.bigNet | 0) < 2) {
      // keep as step counter; already 1
    } else if (o.bigNet && typeof o.bigNet !== 'number') o.bigNet = 1;
    if (o.crayonSpecial && !(o.crayonSet | 0)) o.crayonSet = 1;

    // Bug-book earned dresses → owned + buyable
    const od = ex.ownedDresses || {};
    if (od.leaf || o.dressLeaf) o.dressLeaf = 1;
    if (od.star || o.dressStar) o.dressStar = 1;

    // Coins earned (lifetime) — never shrink
    const spent = legacyCostSpent(ex);
    const fromStats = ((ex.stats && ex.stats.coinsEarned) | 0);
    const seed = Math.max(fromStats, (ex.flowerPoints | 0) + spent, ex.coinsEarned | 0);
    ex.coinsEarned = seed;
    if (!ex.stats || typeof ex.stats !== 'object') ex.stats = {};
    ex.stats.coinsEarned = Math.max(ex.stats.coinsEarned | 0, seed);

    // Mark migration once
    ex.shopO6 = Math.max(1, ex.shopO6 | 0);
    return ex;
  }

  /** Prefer legacyDress id so older saves keep matching wornDress. */
  function wornId(it) { return (it && (it.legacyDress || it.id)) || ''; }

  /** Buy or wear. Returns { ok, flash, worn?, bought? } */
  function purchase(ex, id) {
    const it = item(id);
    if (!it) return { ok: 0, flash: '' };
    migrate(ex);
    const st = status(ex, it);

    if (st.state === 'owned' || st.state === 'wearing') {
      if (it.kind === 'dress') {
        if (it.id === 'dressPink') {
          ex.wornDress = '';
          return { ok: 1, flash: 'Wearing!', worn: 1 };
        }
        const wid = wornId(it);
        ex.wornDress = (ex.wornDress === wid || ex.wornDress === it.id) ? '' : wid;
        return { ok: 1, flash: ex.wornDress === wid ? 'Wearing!' : 'Yours!', worn: 1 };
      }
      return { ok: 1, flash: 'Yours!' };
    }
    if (st.state === 'soon') return { ok: 0, flash: 'More to come!', go: st.go, soon: 1 };
    if (st.state === 'locked') return { ok: 0, flash: 'Play ' + st.where + '!', go: st.go, locked: 1 };
    if (st.state === 'need') return { ok: 0, flash: 'Need more ✿', go: st.go, need: 1 };
    if (st.state !== 'buy') return { ok: 0, flash: '' };

    if ((ex.flowerPoints | 0) < (it.cost | 0)) return { ok: 0, flash: 'Need more ✿', need: 1 };
    ex.flowerPoints = (ex.flowerPoints | 0) - (it.cost | 0);
    if (it.upgradeOf) {
      ex.owned[it.upgradeOf] = Math.max(ex.owned[it.upgradeOf] | 0, it.step || 1);
      // Mirror legacy flat flags for shovel/sparkle/net/crayons
      if (it.upgradeOf === 'bigNet') ex.owned.bigNet = ex.owned[it.upgradeOf] | 0;
      if (it.upgradeOf === 'crayonSet') ex.owned.crayonSpecial = 1;
    } else {
      ex.owned[it.id] = 1;
    }
    if (it.kind === 'dress') {
      // Ted 245: buy owns the dress only — never auto-equip (Wear / Take off / pink default)
      if (it.legacyDress) {
        if (!ex.ownedDresses) ex.ownedDresses = {};
        ex.ownedDresses[it.legacyDress] = 1;
      }
    }
    if (it.id === 'sparkle') ex.sparkleUntil = Date.now() + 7 * 24 * 3600 * 1000;
    return { ok: 1, flash: 'Yours!', bought: 1 };
  }

  function collectionComplete(ex) {
    const keys = Object.create(null);
    ITEMS.forEach((it) => {
      if (it.free || !isWired(it)) return;
      if (it.upgradeOf) keys[it.upgradeOf] = Math.max(keys[it.upgradeOf] | 0, it.step || 1);
      else keys[it.id] = 1;
    });
    return Object.keys(keys).every((k) => {
      const need = keys[k] | 0;
      if (need > 1 || ITEMS.some((it) => it.upgradeOf === k && isWired(it))) return ownedStep(ex, k) >= need;
      return !!(ex && ex.owned && ex.owned[k]);
    });
  }

  /** Compatible SHOP list for older draw paths. */
  function legacyShopList() {
    return [
      item('dressSky'), item('dressSunny'), item('bigNet'),
      item('crayonSpecial'), item('shovel'), item('sparkle')
    ].filter(Boolean).map((it) => ({
      id: it.id, label: it.label + (it.kind === 'dress' ? ' Dress' : ''),
      cost: it.cost, desc: it.label, kind: it.kind === 'dress' ? 'dress' : (it.kind === 'crayon' ? 'crayon' : (it.kind === 'upgrade' && it.upgradeOf === 'bigNet' ? 'net' : 'tool')),
      tint: it.tint
    }));
  }

  return {
    ART, WORLD, CATS, ITEMS, GAME_PLACE,
    item, all, byCat, dressPath, artUrl,
    coinsEarned, worldOpen, isGateOpen, owns, status, effects, isWired,
    migrate, purchase, collectionComplete, legacyShopList,
    isVisibleUpgrade, ownedStep
  };
})();

window.HGShopCatalog = HGShopCatalog;
