/* Haven's Garden — Franz production art v1 + CBN v2 (24 pages)
   Plates: 585×1266 .webp | Character/props: RGBA PNG
   CBN masks: RGB-packed 16-bit target IDs (R=hi, G=lo)
*/
'use strict';

const ASSET_VER = 'ted-219-levels';
/* Batch R5: these pictures have a smaller .webp copy of the same size beside the .png (same art, a quarter of the bytes). */
const LIGHT = new Set([
  'assets/batch-k/home/tile-badges.png',
  'assets/batch-k/home/tile-bugbook.png',
  'assets/batch-k/home/tile-share.png',
  'assets/batch-k/home/tile-worlds.png',
  'assets/batch-k/sound/sound-off.png',
  'assets/batch-k/sound/sound-on.png',
  'assets/bugs/grasshopper.png',
  'assets/character/haven-head-jet.png',
  'assets/character/haven-head.png',
  'assets/haven-kit/butterflies/blue/body.png',
  'assets/haven-kit/butterflies/blue/composite.png',
  'assets/haven-kit/butterflies/blue/left_wing.png',
  'assets/haven-kit/butterflies/blue/right_wing.png',
  'assets/haven-kit/butterflies/orange/body.png',
  'assets/haven-kit/butterflies/orange/composite.png',
  'assets/haven-kit/butterflies/orange/left_wing.png',
  'assets/haven-kit/butterflies/orange/right_wing.png',
  'assets/haven-kit/butterflies/pink/body.png',
  'assets/haven-kit/butterflies/pink/composite.png',
  'assets/haven-kit/butterflies/pink/left_wing.png',
  'assets/haven-kit/butterflies/pink/right_wing.png',
  'assets/haven-kit/butterflies/yellow/body.png',
  'assets/haven-kit/butterflies/yellow/composite.png',
  'assets/haven-kit/butterflies/yellow/left_wing.png',
  'assets/haven-kit/butterflies/yellow/right_wing.png',
  'assets/haven-kit/greenhouse/greenhouse-bg.png',
  'assets/haven-kit/greenhouse/greenhouse-bg@2x.png',
  'assets/haven-kit/market/awning.png',
  'assets/haven-kit/market/bouquet-daisy.png',
  'assets/haven-kit/market/bouquet-purple.png',
  'assets/haven-kit/market/bouquet-sunflower.png',
  'assets/haven-kit/market/coin-jar-empty.png',
  'assets/haven-kit/market/coin-jar.png',
  'assets/haven-kit/market/market-composite.png',
  'assets/haven-kit/market/shopkeeper-ladybug.png',
  'assets/haven-kit/market/stand.png',
  'assets/haven-kit/pots/pot-bloom.png',
  'assets/haven-kit/pots/pot-empty.png',
  'assets/haven-kit/pots/pot-leafy.png',
  'assets/haven-kit/pots/pot-seed.png',
  'assets/haven-kit/pots/pot-sprout.png',
  'assets/hive/hive.png',
  'assets/hive/jar-empty.png',
  'assets/props/bug-net.png',
  'assets/props/multi-pick-basket.png',
  'assets/props/shovel-big.png',
  'assets/props/watering-can.png',
  'assets/runner/flower-bluebell.png',
  'assets/runner/flower-sunflower.png',
  'assets/runner/haven-boost-blue.png',
  'assets/runner/haven-boost-head.png',
  'assets/runner/haven-boost-multi.png',
  'assets/runner/haven-boost-orange.png',
  'assets/runner/haven-boost-pink.png',
  'assets/runner/haven-boost-yellow.png',
  'assets/runner/horizon-day.png',
  'assets/runner/horizon-dusk.png',
  'assets/runner/horizon-sunset.png',
  'assets/runner/obs-fence.png',
  'assets/runner/obs-log.png',
  'assets/runner/obs-rock.png',
  'assets/runner/obs-sprinkler-water.png',
  'assets/runner/obs-wheelbarrow.png',
  'assets/runner/sky-dusk.png',
  'assets/runner/sky-sunset.png',
  'assets/runner/tex-roadside.png',
  'assets/storybook/lost-chick.png',
  'assets/storybook/mommy-hen-nest.png',
  'assets/title/haven-head.png',
  // Batch T3: the rest (scripts/make-light-copies.py)
  'assets/batch-l/buttons/button-share-pressed.png',
  'assets/batch-l/buttons/button-share-pressed@2x.png',
  'assets/batch-l/buttons/button-share.png',
  'assets/batch-l/buttons/button-share@2x.png',
  'assets/batch-l/buttons/button-worlds-pressed.png',
  'assets/batch-l/buttons/button-worlds-pressed@2x.png',
  'assets/batch-l/buttons/button-worlds.png',
  'assets/batch-l/buttons/button-worlds@2x.png',
  'assets/batch-l/signs/blank-game@2x.png',
  'assets/bouquet/bouquet-0.png',
  'assets/bouquet/bouquet-1.png',
  'assets/bouquet/bouquet-2.png',
  'assets/bouquet/bouquet-3.png',
  'assets/bouquet/bouquet-full.png',
  'assets/bugs/bee.png',
  'assets/bugs/butterfly.png',
  'assets/bugs/ladybug.png',
  'assets/cbn-franz/04-butterfly/colored.png',
  'assets/cbn-source/page-01-bee-close-easy-ink.png',
  'assets/cbn-source/page-01-bee-close-easy-regions.png',
  'assets/cbn-source/page-01-bee-close-hard-ink.png',
  'assets/cbn-source/page-01-bee-close-hard-regions.png',
  'assets/cbn-source/page-02-bees-and-flowers-easy-ink.png',
  'assets/cbn-source/page-02-bees-and-flowers-easy-regions.png',
  'assets/cbn-source/page-02-bees-and-flowers-hard-ink.png',
  'assets/cbn-source/page-02-bees-and-flowers-hard-regions.png',
  'assets/cbn-source/page-03-ladybug-daisy-easy-ink.png',
  'assets/cbn-source/page-03-ladybug-daisy-easy-regions.png',
  'assets/cbn-source/page-03-ladybug-daisy-hard-ink.png',
  'assets/cbn-source/page-03-ladybug-daisy-hard-regions.png',
  'assets/cbn-source/page-04-butterfly-sunflower-easy-ink.png',
  'assets/cbn-source/page-04-butterfly-sunflower-easy-regions.png',
  'assets/cbn-source/page-04-butterfly-sunflower-hard-ink.png',
  'assets/cbn-source/page-04-butterfly-sunflower-hard-regions.png',
  'assets/cbn-source/page-05-grasshopper-grass-easy-ink.png',
  'assets/cbn-source/page-05-grasshopper-grass-easy-regions.png',
  'assets/cbn-source/page-05-grasshopper-grass-hard-ink.png',
  'assets/cbn-source/page-05-grasshopper-grass-hard-regions.png',
  'assets/cbn-source/page-06-hive-close-easy-ink.png',
  'assets/cbn-source/page-06-hive-close-easy-regions.png',
  'assets/cbn-source/page-06-hive-close-hard-ink.png',
  'assets/cbn-source/page-06-hive-close-hard-regions.png',
  'assets/cbn-source/page-07-honey-jars-easy-ink.png',
  'assets/cbn-source/page-07-honey-jars-easy-regions.png',
  'assets/cbn-source/page-07-honey-jars-hard-ink.png',
  'assets/cbn-source/page-07-honey-jars-hard-regions.png',
  'assets/cbn-source/page-08-flower-basket-easy-regions.png',
  'assets/cbn-source/page-08-flower-basket-hard-ink.png',
  'assets/cbn-source/page-08-flower-basket-hard-regions.png',
  'assets/cbn-source/page-09-watering-can-tulips-easy-ink.png',
  'assets/cbn-source/page-09-watering-can-tulips-easy-regions.png',
  'assets/cbn-source/page-09-watering-can-tulips-hard-ink.png',
  'assets/cbn-source/page-09-watering-can-tulips-hard-regions.png',
  'assets/cbn-source/page-10-greenhouse-rows-easy-ink.png',
  'assets/cbn-source/page-10-greenhouse-rows-easy-regions.png',
  'assets/cbn-source/page-10-greenhouse-rows-hard-ink.png',
  'assets/cbn-source/page-10-greenhouse-rows-hard-regions.png',
  'assets/cbn-source/page-11-meadow-path-easy-regions.png',
  'assets/cbn-source/page-11-meadow-path-hard-ink.png',
  'assets/cbn-source/page-11-meadow-path-hard-regions.png',
  'assets/cbn-source/page-12-bug-net-flowers-easy-ink.png',
  'assets/cbn-source/page-12-bug-net-flowers-easy-regions.png',
  'assets/cbn-source/page-12-bug-net-flowers-hard-ink.png',
  'assets/cbn-source/page-12-bug-net-flowers-hard-regions.png',
  'assets/cbn-source/page-13-one-daisy-ink.png',
  'assets/cbn-source/page-13-one-daisy-regions.png',
  'assets/cbn-source/page-14-one-honey-jar-ink.png',
  'assets/cbn-source/page-14-one-honey-jar-regions.png',
  'assets/cbn-source/page-15-simple-bee-ink.png',
  'assets/cbn-source/page-15-simple-bee-regions.png',
  'assets/cbn-source/page-16-simple-butterfly-ink.png',
  'assets/cbn-source/page-16-simple-butterfly-regions.png',
  'assets/cbn-source/page-17-simple-ladybug-ink.png',
  'assets/cbn-source/page-17-simple-ladybug-regions.png',
  'assets/cbn-source/page-18-watering-can-ink.png',
  'assets/cbn-source/page-18-watering-can-regions.png',
  'assets/cbn-source/page-19-small-hive-ink.png',
  'assets/cbn-source/page-19-small-hive-regions.png',
  'assets/cbn-source/page-20-one-tulip-ink.png',
  'assets/cbn-source/page-20-one-tulip-regions.png',
  'assets/cbn-source/page-21-snail-medium-ink.png',
  'assets/cbn-source/page-21-snail-medium-regions.png',
  'assets/cbn-source/page-22-collection-jars-medium-ink.png',
  'assets/cbn-source/page-22-collection-jars-medium-regions.png',
  'assets/cbn-source/page-23-ant-medium-ink.png',
  'assets/cbn-source/page-23-ant-medium-regions.png',
  'assets/cbn-source/page-24-garden-gate-medium-ink.png',
  'assets/cbn-source/page-24-garden-gate-medium-regions.png',
  'assets/cbn-source/page-25-treehouse-medium-ink.png',
  'assets/cbn-source/page-25-treehouse-medium-regions.png',
  'assets/cbn-source/page-26-picnic-medium-ink.png',
  'assets/cbn-source/page-26-picnic-medium-regions.png',
  'assets/cbn-source/page-27-garden-worm-medium-ink.png',
  'assets/cbn-source/page-27-garden-worm-medium-regions.png',
  'assets/cbn-source/page-28-turtle-medium-ink.png',
  'assets/cbn-source/page-28-turtle-medium-regions.png',
  'assets/cbn-source/page-29-owl-medium-ink.png',
  'assets/cbn-source/page-29-owl-medium-regions.png',
  'assets/cbn-source/page-30-flower-cart-medium-ink.png',
  'assets/cbn-source/page-30-flower-cart-medium-regions.png',
  'assets/cbn-source/page-31-cow-medium-ink.png',
  'assets/cbn-source/page-31-cow-medium-regions.png',
  'assets/cbn-source/page-32-red-barn-medium-ink.png',
  'assets/cbn-source/page-32-red-barn-medium-regions.png',
  'assets/cbn-source/page-33-horse-medium-ink.png',
  'assets/cbn-source/page-33-horse-medium-regions.png',
  'assets/cbn-source/page-34-baby-chick-medium-ink.png',
  'assets/cbn-source/page-34-baby-chick-medium-regions.png',
  'assets/cbn-vec/thumbs/01-ladybug.png',
  'assets/cbn-vec/thumbs/04-butterfly.png',
  'assets/cbn-vec/thumbs/05-bee-hive.png',
  'assets/cbn-vec/thumbs/13-hedgehog.png',
  'assets/cbn-vec/thumbs/14-puppy.png',
  'assets/cbn-vec/thumbs/15-duckling.png',
  'assets/cbn-vec/thumbs/16-sunflower.png',
  'assets/cbn-vec/thumbs/17-tulip-pot.png',
  'assets/cbn-vec/thumbs/18-flower-bouquet.png',
  'assets/cbn-vec/thumbs/19-birdhouse.png',
  'assets/cbn-vec/thumbs/20-fairy-cottage.png',
  'assets/cbn-vec/thumbs/21-strawberry-patch.png',
  'assets/cbn-vec/thumbs/22-dragonfly-pond.png',
  'assets/cbn-vec/thumbs/23-sprout-pot.png',
  'assets/cbn-vec/thumbs/24-apple-tree.png',
  'assets/cbn-vec/thumbs/25-rain-boots.png',
  'assets/cbn-vec/thumbs/26-bird-nest.png',
  'assets/cbn-vec/thumbs/28-garden-gnome.png',
  'assets/cbn-vec/thumbs/29-seed-wheelbarrow.png',
  'assets/cbn-vec/thumbs/30-pumpkin-patch.png',
  'assets/cbn-vec/thumbs/31-three-pots.png',
  'assets/cbn-vec/thumbs/bunny.png',
  'assets/cbn-vec/thumbs/caterpillar.png',
  'assets/cbn-vec/thumbs/frog.png',
  'assets/cbn-vec/thumbs/greenhouse.png',
  'assets/cbn-vec/thumbs/kitty.png',
  'assets/cbn-vec/thumbs/mushroom.png',
  'assets/cbn-vec/thumbs/rainbow-garden.png',
  'assets/cbn-vec/thumbs/watering-can.png',
  'assets/character/haven-front.png',
  'assets/flowers/flower-bluebell.png',
  'assets/flowers/flower-daisy.png',
  'assets/flowers/flower-pop.png',
  'assets/flowers/flower-sunflower.png',
  'assets/flowers/flower-tulip.png',
  'assets/hive/jar-full.png',
  'assets/props/basket.png',
  'assets/props/bee-01.png',
  'assets/props/bee-02.png',
  'assets/props/butterfly-01.png',
  'assets/props/butterfly-02.png',
  'assets/runner/flower-daisy.png',
  'assets/runner/flower-tulip.png',
  'assets/runner/haven-duck.png',
  'assets/runner/haven-jump.png',
  'assets/runner/haven-lean-left.png',
  'assets/runner/haven-lean-right.png',
  'assets/runner/haven-pick.png',
  'assets/runner/haven-run-01.png',
  'assets/runner/haven-run-02.png',
  'assets/runner/haven-run-03.png',
  'assets/runner/haven-run-04.png',
  'assets/runner/haven-run-05.png',
  'assets/runner/haven-run-06.png',
  'assets/runner/haven-stumble.png',
  'assets/runner/obs-hay.png',
  'assets/runner/obs-puddle.png',
  'assets/runner/obs-sprinkler.png',
  'assets/runner/sky-day.png',
  'assets/runner/tex-dirt.png',
  'assets/runner/tex-grass.png',
  'assets/runner/tex-hedgerow.png',
  'assets/storybook/animal-bunny.png',
  'assets/storybook/animal-chicken-chick.png',
  'assets/storybook/animal-cow.png',
  'assets/storybook/animal-horse.png',
  'assets/storybook/animal-sheep.png',
  'assets/storybook/barn-honey.png',
  'assets/storybook/barn-red.png',
  'assets/storybook/beehive-storybook.png',
  'assets/storybook/cottage-garden.png',
  'assets/storybook/market-cart-clean.png',
  'assets/storybook/market-ladybug-keeper.png',
]);

/** Franz Art Kit v1 — greenhouse/market/pots/butterflies.
 *  Runtime prefers assets/haven-kit/; legacy paths are load fallback only. */
const HAVEN_KIT = 'assets/haven-kit/';
const KIT_BFLY_COLORS = ['pink', 'yellow', 'blue', 'orange'];
const KIT_BFLY_HINGE = { x: 256, y: 246, canvas: 512 };
const HAVEN_KIT_FALLBACKS = {
  plateGreenhouse: 'assets/plates/greenhouse-color-rows.webp',
  plateShop: 'assets/plates/shop-stand.webp',
  kitMarketComposite: null,
  kitMarketStandBack: null,
  kitMarketAwning: null,
  kitMarketShopkeeper: null,
  kitMarketBouquetDaisy: null,
  kitMarketBouquetPurple: null,
  kitMarketBouquetSunflower: null,
  kitMarketCoinJar: null,
  kitMarketCoinJarEmpty: null,
  kitPotEmpty: null,
  kitPotSeed: null,
  kitPotSprout: null,
  kitPotLeafy: null,
  kitPotBloom: null,
  // Layered butterflies: no legacy flat-prop fallback for FX
  kitBflyPinkLeft: null,
  kitBflyPinkRight: null,
  kitBflyPinkBody: null,
  kitBflyPinkComposite: null,
  butterfly01: 'assets/props/butterfly-01.png',
  butterfly02: 'assets/props/butterfly-02.png',
  butterfly03: 'assets/bugs/butterfly.png',
  butterfly04: 'assets/props/butterfly-01.png',
  bugButterfly: 'assets/bugs/butterfly.png',
  sbBarnRed: null,
  sbBarnHoney: null,
  sbCottage: null,
  sbBeehive: null,
  sbCow: null,
  sbHorse: null,
  sbSheep: null,
  sbBunny: null,
  sbChicken: null,
  sbLostChick: null,
  sbMommyHen: null,
  sbMarketCart: null,
  sbMarketLadybug: null
};

/** Franz HAVENS-GARDEN-RUNNER-V1 finals under assets/runner/.
 *  Placeholders/ remain as load fallback only. Phone reference plates are NOT listed. */
const RUNNER_FILES = [
  // Haven — shared 256×320 anchors
  'haven-run-01.png', 'haven-run-02.png', 'haven-run-03.png',
  'haven-run-04.png', 'haven-run-05.png', 'haven-run-06.png',
  'haven-boost-head.png',
  // Baked ONE-piece boost: wings meeting + rear head (no runtime composite)
  // Ted 193: multi = every lobe a different color, none pink (preferred)
  'haven-boost-multi.png',
  'haven-boost-blue.png', 'haven-boost-orange.png',
  'haven-boost-yellow.png', 'haven-boost-pink.png',
  'haven-jump.png', 'haven-duck.png',
  'haven-lean-left.png', 'haven-lean-right.png',
  'haven-stumble.png', 'haven-pick.png',
  // Collectibles (independent objects)
  'flower-daisy.png', 'flower-tulip.png', 'flower-sunflower.png', 'flower-bluebell.png',
  // Obstacles + sprinkler water
  'obs-hay.png', 'obs-puddle.png', 'obs-fence.png', 'obs-rock.png',
  'obs-wheelbarrow.png', 'obs-sprinkler.png', 'obs-sprinkler-water.png', 'obs-log.png',
  // Skies + horizons (crossfade day → sunset → dusk)
  'sky-day.png', 'sky-sunset.png', 'sky-dusk.png',
  'horizon-day.png', 'horizon-sunset.png', 'horizon-dusk.png',
  // Flat world textures (project in perspective — never scroll a baked plate)
  'tex-dirt.png', 'tex-grass.png', 'tex-hedgerow.png', 'tex-roadside.png'
];

function runnerAssetKey(file) {
  return 'runner_' + file.replace(/\.png$/i, '').replace(/-/g, '_');
}

/** Haven v2: [top of her hair, bottom of her shoes] so a net or flower held high never shrinks her. */
const HAVEN_V2 = {
  'water': [0, 820], 'pick': [98, 918], 'plant': [0, 820], 'sell': [0, 820], 'catch': [78, 898],
  'bees': [0, 820], 'title-wave': [0, 820], 'home-stand': [0, 820], 'color-crayon': [0, 820],
  'night-lantern': [0, 820], 'cheer': [0, 820], 'walk-1': [0, 820], 'walk-2': [9, 829],
  'walk-3': [8, 828], 'walk-4': [9, 829], 'run': [0, 820]
};
const HAVEN_V2_RUNNER = /^haven-(run-0[1-6]|jump|lean-left|lean-right|pick|duck|stumble)\.png$/;
function havenV2Bounds(img, src) {
  const m = /assets\/haven-v2\/([\w-]+)\.webp/.exec(src);
  const b = m && HAVEN_V2[m[1]];
  if (b) img.__havenBounds = { x0: 0, y0: b[0], x1: img.width, y1: b[1], vw: img.width, vh: b[1] - b[0], canvasW: img.width, canvasH: img.height };
}

function buildRunnerPaths() {
  const out = {};
  RUNNER_FILES.forEach((file) => {
    // Standing/running poses from haven-v2; keep jetpack wing art on the live composite path (never fly-*)
    out[runnerAssetKey(file)] = HAVEN_V2_RUNNER.test(file)
      ? 'assets/haven-v2/runner/' + file.replace('.png', '.webp')
      : 'assets/runner/' + file;
  });
  // Ted 194 Batch K: clean multi-color boost flap frames (full figure, same feet as run)
  for (let i = 1; i <= 4; i++) {
    out['runner_haven_boost_multi_' + i] = 'assets/batch-k/boost/haven-boost-multi-' + i + '.webp';
  }
  return out;
}

const CBN_PAGE_STEMS = [
  'page-13-one-daisy',
  'page-14-one-honey-jar',
  'page-15-simple-bee',
  'page-16-simple-butterfly',
  'page-17-simple-ladybug',
  'page-18-watering-can',
  'page-19-small-hive',
  'page-20-one-tulip',
  'page-01-bee-close-easy',
  'page-02-bees-and-flowers-easy',
  'page-03-ladybug-daisy-easy',
  'page-04-butterfly-sunflower-easy',
  'page-05-grasshopper-grass-easy',
  'page-06-hive-close-easy',
  'page-07-honey-jars-easy',
  'page-08-flower-basket-easy',
  'page-09-watering-can-tulips-easy',
  'page-10-greenhouse-rows-easy',
  'page-11-meadow-path-easy',
  'page-12-bug-net-flowers-easy',
  'page-01-bee-close-hard',
  'page-02-bees-and-flowers-hard',
  'page-03-ladybug-daisy-hard',
  'page-04-butterfly-sunflower-hard',
  'page-05-grasshopper-grass-hard',
  'page-06-hive-close-hard',
  'page-07-honey-jars-hard',
  'page-08-flower-basket-hard',
  'page-09-watering-can-tulips-hard',
  'page-10-greenhouse-rows-hard',
  'page-11-meadow-path-hard',
  'page-12-bug-net-flowers-hard',
  'page-21-snail-medium',
  'page-22-collection-jars-medium',
  'page-23-ant-medium',
  'page-24-garden-gate-medium',
  'page-25-treehouse-medium',
  'page-26-picnic-medium',
  'page-27-garden-worm-medium',
  'page-28-turtle-medium',
  'page-29-owl-medium',
  'page-30-flower-cart-medium',
  'page-31-cow-medium',
  'page-32-red-barn-medium',
  'page-33-horse-medium',
  'page-34-baby-chick-medium'
];

/** Every CBN page stem ships ink + region masks (force-tracked under
 *  assets/cbn-source/). Register all so extra-easy / easy / hard / medium
 *  pages fill with color — not only the 14 medium stems. */
const CBN_INK_STEMS = Object.fromEntries(CBN_PAGE_STEMS.map((stem) => [stem, 1]));

function cbnHasInkSource(stem) {
  return !!(stem && CBN_INK_STEMS[stem]);
}

function cbnAssetKey(stem, kind) {
  // kind: page | ink | mask
  const safe = stem.replace(/-/g, '_');
  if (kind === 'page') return 'cbn_' + safe;
  if (kind === 'ink') return 'cbnInk_' + safe;
  return 'cbnMask_' + safe;
}

function buildCbnPaths() {
  const out = {};
  CBN_PAGE_STEMS.forEach((stem) => {
    out[cbnAssetKey(stem, 'page')] = 'assets/cbn/' + stem + '.webp';
    // Only register ink/mask URLs for stems that actually ship those files.
    if (cbnHasInkSource(stem)) {
      out[cbnAssetKey(stem, 'ink')] = 'assets/cbn-source/' + stem + '-ink.png';
      out[cbnAssetKey(stem, 'mask')] = 'assets/cbn-source/' + stem + '-regions.png';
    }
  });
  out.cbnLadder = 'assets/cbn/contact-12-subjects.jpg';
  return out;
}

/** Build layered butterfly keys for Franz kit colors. */
function buildButterflyKitPaths() {
  const out = {};
  KIT_BFLY_COLORS.forEach((color) => {
    const cap = color.charAt(0).toUpperCase() + color.slice(1);
    const folder = HAVEN_KIT + 'butterflies/' + color + '/';
    out['kitBfly' + cap + 'Left'] = folder + 'left_wing.png';
    out['kitBfly' + cap + 'Right'] = folder + 'right_wing.png';
    out['kitBfly' + cap + 'Body'] = folder + 'body.png';
    out['kitBfly' + cap + 'Composite'] = folder + 'composite.png';
  });
  return out;
}

/** Production v1 drop-ins + haven-kit (kit-first) for greenhouse / market match. */
const AssetPaths = Object.assign({
  // Share-with-a-friend QR (encodes permanent GitHub Pages URL; local asset)
  shareQr: 'assets/share/havens-garden-qr.png',
  // production plates (empty — no Haven, no 2/20 UI)
  plateMeadow: 'assets/plates/meadow-day.webp',
  // Light Home-tile vignettes (not the heavy kit plates)
  homeTileGh: 'assets/greenhouse-tiers/home-tile.webp',
  homeTileShop: 'assets/plates/shop-stand.webp',
  // Ted 194 Batch K painted Home tiles + Sound / Worlds / Share chrome
  homeTileBadges: 'assets/batch-k/home/tile-badges.png',
  homeTileBugbook: 'assets/batch-k/home/tile-bugbook.png',
  homeTileWorlds: 'assets/batch-k/home/tile-worlds.png',
  homeTileShare: 'assets/batch-k/home/tile-share.png',
  // Ted 200 Batch L3 painted banner Worlds / Share (prefer @2x)
  bannerBtnWorlds: 'assets/batch-l/buttons/button-worlds@2x.png',
  bannerBtnWorldsPressed: 'assets/batch-l/buttons/button-worlds-pressed@2x.png',
  bannerBtnShare: 'assets/batch-l/buttons/button-share@2x.png',
  bannerBtnSharePressed: 'assets/batch-l/buttons/button-share-pressed@2x.png',
  homeSignBlank: 'assets/batch-l/signs/blank-game@2x.png',
  soundOn: 'assets/batch-k/sound/sound-on.png',
  soundOff: 'assets/batch-k/sound/sound-off.png',
  // Licensed filled Color Book page for the Home Colors tile (never blank paper)
  homeTileColor: 'assets/cbn-franz/04-butterfly/colored.png',
  cbnButterflyColored: 'assets/cbn-franz/04-butterfly/colored.png',
  // Franz kit v1 greenhouse (390×844) — beds.json planting spots
  plateGreenhouse: HAVEN_KIT + 'greenhouse/greenhouse-bg.png',
  plateGreenhouse2x: HAVEN_KIT + 'greenhouse/greenhouse-bg@2x.png',
  // Clean plate: meadow + hive prop + empty shelf — no baked jars or bees
  plateHive: 'assets/plates/hive-blossom-tree-nook.webp',
  hivePlay: 'assets/plates/hive-play.webp', // the same scene, no painted bees
  hiveJarsEmpty: 'assets/hive/jars-empty.webp',
  plateHiveLegacy: 'assets/plates/hive-yard-clean.webp',
  plateHiveYard: 'assets/plates/hive-yard.webp',
  // Market: composite is visual target; layers overlay for interactivity
  plateShop: HAVEN_KIT + 'market/market-composite.png',
  kitMarketComposite: HAVEN_KIT + 'market/market-composite.png',
  kitMarketStandBack: HAVEN_KIT + 'market/stand.png',
  kitMarketAwning: HAVEN_KIT + 'market/awning.png',
  kitMarketShopkeeper: HAVEN_KIT + 'market/shopkeeper-ladybug.png',
  kitMarketBouquetDaisy: HAVEN_KIT + 'market/bouquet-daisy.png',
  kitMarketBouquetPurple: HAVEN_KIT + 'market/bouquet-purple.png',
  kitMarketBouquetSunflower: HAVEN_KIT + 'market/bouquet-sunflower.png',
  kitMarketCoinJar: HAVEN_KIT + 'market/coin-jar.png',
  kitMarketCoinJarEmpty: HAVEN_KIT + 'market/coin-jar-empty.png',
  // Pot growth stages (512×512, anchor 256,460) — empty normalized smaller until v1.1
  kitPotEmpty: HAVEN_KIT + 'pots/pot-empty.png',
  kitPotSeed: HAVEN_KIT + 'pots/pot-seed.png',
  kitPotSprout: HAVEN_KIT + 'pots/pot-sprout.png',
  kitPotLeafy: HAVEN_KIT + 'pots/pot-leafy.png',
  kitPotBloom: HAVEN_KIT + 'pots/pot-bloom.png',
  // Aliases for seedling tray
  kitPotSeedling: HAVEN_KIT + 'pots/pot-sprout.png',
  // production character key poses — Ted-approved haven-v2 standing faces (no fly-* jetpack bake-ins)
  havenRun: 'assets/haven-v2/run.webp',
  havenJump: 'assets/haven-v2/cheer.webp',
  havenPick: 'assets/haven-v2/pick.webp',
  havenChase: 'assets/haven-v2/catch.webp',
  havenSkip: 'assets/haven-v2/cheer.webp',
  havenPlant: 'assets/haven-v2/plant.webp',
  // Opening title presentation layers (lazy — not cold CORE; Ted v2 Dec 30)
  titleHavenWave: 'assets/haven-v2/title-wave.webp', // deprecated Ted 230 (malformed arm) — unused on title
  titleHavenStand: 'assets/haven-v2/home-stand.webp',
  titleCoralSpider: 'assets/title/coral-spider.webp',
  titleMeadowBg: 'assets/title/meadow-bg.webp',
  // Ted O: optional head overlays — ship art later; missing files stay unloaded (no face redraw yet)
  titleHavenHead: 'assets/title/haven-head.png',
  havenHead: 'assets/character/haven-head.png',
  // Transparent-bg face for jetpack (no cream paper box)
  havenHeadJet: 'assets/character/haven-head-jet.png',
  // Standing poses (haven-v2) — one pose per screen
  havenFront: 'assets/haven-v2/home-stand.webp',
  havenThreeQuarter: 'assets/haven-v2/home-stand.webp',
  havenWalk01: 'assets/haven-v2/walk-1.webp',
  havenWalk02: 'assets/haven-v2/walk-2.webp',
  havenWalk03: 'assets/haven-v2/walk-3.webp',
  havenWalk04: 'assets/haven-v2/walk-4.webp',
  havenWater: 'assets/haven-v2/water.webp',
  havenPoseWater: 'assets/haven-v2/water.webp',
  havenPosePick: 'assets/haven-v2/pick.webp',
  havenPosePlant: 'assets/haven-v2/plant.webp',
  havenPoseSell: 'assets/haven-v2/sell.webp',
  havenPoseCatch: 'assets/haven-v2/catch.webp',
  havenPoseBees: 'assets/haven-v2/bees.webp',
  havenColor: 'assets/haven-v2/color-crayon.webp',
  havenNight: 'assets/haven-v2/night-lantern.webp',
  // Free Draw 204 — painted crayon sprites (cbn-garden); never Haven pose art as a tray tool
  fdToolCrayon: 'assets/cbn-garden/crayon-1.webp',
  fdToolCrayon2: 'assets/cbn-garden/crayon-2.webp',
  fdToolGlitter: 'assets/cbn-garden/crayon-glitter.webp',
  fdToolRainbow: 'assets/cbn-garden/crayon-rainbow.webp',
  fdToolCrayonGold: 'assets/cbn-garden/crayon-gold.webp',
  fdToolCrayonStars: 'assets/cbn-garden/crayon-stars.webp',
  fdToolCrayonBox: 'assets/batch-h/shop/item-crayon-set.webp',
  // Batch H shop (claude/havens-garden-h) — painted stall + Haven-in-dress cards
  bhShopStallPhone: 'assets/batch-h/shop/stall-phone.webp',
  bhShopStallTablet: 'assets/batch-h/shop/stall-tablet.webp',
  bhShopStallPhoneWide: 'assets/batch-h/shop/stall-phone-wide.webp',
  bhShopStallTabletWide: 'assets/batch-h/shop/stall-tablet-wide.webp',
  bhShopItemLadybug: 'assets/batch-h/shop/item-ladybug-dress.webp',
  bhShopItemCaterpillar: 'assets/batch-h/shop/item-caterpillar-dress.webp',
  dressLeaf: 'assets/dresses/leaf.webp',
  dressStar: 'assets/dresses/star.webp',
  bhShopItemBigNet: 'assets/batch-h/shop/item-big-net.webp',
  bhShopItemCrayon: 'assets/batch-h/shop/item-crayon-set.webp',
  bhShopItemFlowerCrown: 'assets/batch-h/shop/item-flower-crown.webp',
  bhShopItemSparkleShoes: 'assets/batch-h/shop/item-sparkle-shoes.webp',
  bhShopItemLadybugNeed: 'assets/batch-h/shop/item-ladybug-dress-need.webp',
  bhShopItemCaterpillarNeed: 'assets/batch-h/shop/item-caterpillar-dress-need.webp',
  bhShopItemBigNetNeed: 'assets/batch-h/shop/item-big-net-need.webp',
  bhShopItemCrayonNeed: 'assets/batch-h/shop/item-crayon-set-need.webp',
  bhShopCard: 'assets/batch-h/shop/card.svg',
  bhShopCardPicked: 'assets/batch-h/shop/card-picked.svg',
  bhShopCardNeed: 'assets/batch-h/shop/card-need.svg',
  bhShopTagPrice: 'assets/batch-h/shop/tag-price.svg',
  bhShopTagNeed: 'assets/batch-h/shop/tag-need.svg',
  bhShopTagYours: 'assets/batch-h/shop/tag-yours.svg',
  bhShopHome: 'assets/batch-h/shop/shop-button-home.webp',
  bhShopMenu: 'assets/batch-h/shop/shop-button-menu.webp',

  // Batch H3 greenhouse — painted seed tray + packets + bed flourishes
  bhGhSeedTray: 'assets/batch-h/greenhouse/seed-tray.svg',
  bhGhSeedPicked: 'assets/batch-h/greenhouse/seed-picked.svg',
  bhGhSeedDaisy: 'assets/batch-h/greenhouse/seed-daisy.webp',
  bhGhSeedTulip: 'assets/batch-h/greenhouse/seed-tulip.webp',
  bhGhSeedSunflower: 'assets/batch-h/greenhouse/seed-sunflower.webp',
  bhGhSeedBluebell: 'assets/batch-h/greenhouse/seed-bluebell.webp',
  bhGhBedEmpty: 'assets/batch-h/greenhouse/bed-empty.webp',
  bhGhBedTrail: 'assets/batch-h/greenhouse/bed-trail.svg',
  bhGhBedDone1: 'assets/batch-h/greenhouse/bed-done-1.svg',
  bhGhBedDone2: 'assets/batch-h/greenhouse/bed-done-2.svg',
  bhGhBedDone3: 'assets/batch-h/greenhouse/bed-done-3.svg',

  // Claude I4 seed / drying step (Ted 3:57 white-lined basket)
  seedStepRackEmpty: 'assets/seed-steps-i/rack-empty.webp',
  seedStepRackFresh: 'assets/seed-steps-i/rack-fresh.webp',
  seedStepRackHalf: 'assets/seed-steps-i/rack-half.webp',
  seedStepRackDry: 'assets/seed-steps-i/rack-dry.webp',
  seedStepBasketEmpty: 'assets/seed-steps-i/basket-empty.webp',
  seedStepBasketSome: 'assets/seed-steps-i/basket-some.webp',
  seedStepBasketFull: 'assets/seed-steps-i/basket-full.webp',
  seedStepSeed: 'assets/seed-steps-i/seed.webp',
  seedStepFall1: 'assets/seed-steps-i/seeds-fall-1.webp',
  seedStepFall2: 'assets/seed-steps-i/seeds-fall-2.webp',
  seedStepFall3: 'assets/seed-steps-i/seeds-fall-3.webp',
  seedStepWalk1: 'assets/seed-steps-i/haven-basket-walk-1.webp',
  seedStepWalk2: 'assets/seed-steps-i/haven-basket-walk-2.webp',
  seedStepWalk3: 'assets/seed-steps-i/haven-basket-walk-3.webp',
  seedStepWalk4: 'assets/seed-steps-i/haven-basket-walk-4.webp',
  seedStepWalkEmpty: 'assets/seed-steps-i/haven-basket-walk-1-empty.webp',
  seedStepSeedDrop: 'assets/seed-steps-i/haven-seed-drop.webp',
  seedStepSeedPinch: 'assets/seed-steps-i/haven-seed-pinch.webp',
  seedStepPicDry: 'assets/seed-steps-i/seed-1-dry.webp',
  seedStepPicDrop: 'assets/seed-steps-i/seed-2-drop.webp',
  seedStepPicBasket: 'assets/seed-steps-i/seed-3-basket.webp',
  seedStepPicCarry: 'assets/seed-steps-i/seed-3b-carry.webp',
  seedStepPicPlant: 'assets/seed-steps-i/seed-4-plant.webp',
  seedStepHangDaisyFresh: 'assets/seed-steps-i/hang-daisy-fresh.webp',
  seedStepHangDaisyHalf: 'assets/seed-steps-i/hang-daisy-half.webp',
  seedStepHangDaisyDry: 'assets/seed-steps-i/hang-daisy-dry.webp',
  seedStepHangTulipFresh: 'assets/seed-steps-i/hang-tulip-fresh.webp',
  seedStepHangTulipHalf: 'assets/seed-steps-i/hang-tulip-half.webp',
  seedStepHangTulipDry: 'assets/seed-steps-i/hang-tulip-dry.webp',
  seedStepHangSunFresh: 'assets/seed-steps-i/hang-sunflower-fresh.webp',
  seedStepHangSunHalf: 'assets/seed-steps-i/hang-sunflower-half.webp',
  seedStepHangSunDry: 'assets/seed-steps-i/hang-sunflower-dry.webp',
  seedStepHangBlueFresh: 'assets/seed-steps-i/hang-bluebell-fresh.webp',
  seedStepHangBlueHalf: 'assets/seed-steps-i/hang-bluebell-half.webp',
  seedStepHangBlueDry: 'assets/seed-steps-i/hang-bluebell-dry.webp',

  // bouquet stages (Franz)
  bouquet0: 'assets/bouquet/bouquet-0.png',
  bouquet1: 'assets/bouquet/bouquet-1.png',
  bouquet2: 'assets/bouquet/bouquet-2.png',
  bouquet3: 'assets/bouquet/bouquet-3.png',
  bouquetFull: 'assets/bouquet/bouquet-full.png',
  // legacy meadow TOD (fallback under plate)
  meadowDay: 'assets/meadow/meadow-day.webp',
  meadowSunset: 'assets/meadow/meadow-sunset.webp',
  meadowNight: 'assets/meadow/meadow-night.webp',
  meadowSunrise: 'assets/meadow/meadow-sunrise.webp',
  // flowers
  flowerDaisy: 'assets/flowers/flower-daisy.png',
  flowerTulip: 'assets/flowers/flower-tulip.png',
  flowerSunflower: 'assets/flowers/flower-sunflower.png',
  flower_rose: 'assets/flowers/rose.webp',
  flower_purpletulip: 'assets/flowers/purpletulip.webp',
  flower_pansy: 'assets/flowers/pansy.webp',
  flower_yellowtulip: 'assets/flowers/yellowtulip.webp',
  flower_pinkdaisy: 'assets/flowers/pinkdaisy.webp',
  flower_poppy: 'assets/flowers/poppy.webp',
  flower_lavender: 'assets/flowers/lavender.webp',
  flower_redsunflower: 'assets/flowers/redsunflower.webp',
  flower_pinkbell: 'assets/flowers/pinkbell.webp',
  flowerBluebell: 'assets/flowers/flower-bluebell.png',
  flowerPop: 'assets/flowers/flower-pop.png',
  // production props
  wateringCan: 'assets/props/watering-can.png',
  basket: 'assets/props/basket.png',
  bugNet: 'assets/props/bug-net.png',
  shovelBig: 'assets/props/shovel-big.png',
  multiPickBasket: 'assets/props/multi-pick-basket.png',
  // production bugs — storybook PNGs (Bug Book + chase)
  bugLadybug: 'assets/bugs/ladybug.png',
  bugGrasshopper: 'assets/bugs/grasshopper.png',
  bugBee: 'assets/bugs/bee.png',
  bugButterfly: 'assets/bugs/butterfly.png',
  // flap bees / butterflies — storybook props (runner celebrations + meadow)
  bee01: 'assets/props/bee-01.png',
  bee02: 'assets/props/bee-02.png',
  butterfly01: 'assets/props/butterfly-01.png',
  butterfly02: 'assets/props/butterfly-02.png',
  butterfly03: 'assets/bugs/butterfly.png',
  butterfly04: 'assets/props/butterfly-01.png',
  // Free Draw stickers — moths & fireflies (approved painted game art)
  moth1: 'assets/world3/moth-1.webp',
  moth2: 'assets/world3/moth-2.webp',
  firefly1: 'assets/runner/firefly-1.webp',
  firefly2: 'assets/runner/firefly-2.webp',
  // M3 hand-painted storybook sidelines + market
  sbBarnRed: 'assets/storybook/barn-red.png',
  sbBarnHoney: 'assets/storybook/barn-honey.png',
  sbCottage: 'assets/storybook/cottage-garden.png',
  // levels-f painted cottage — Botanical House hill vignette fallback (Ted 183)
  lfCottage: 'assets/levels-f/cottage.webp',
  sbBeehive: 'assets/storybook/beehive-storybook.png',
  sbCow: 'assets/storybook/animal-cow.png',
  sbHorse: 'assets/storybook/animal-horse.png',
  sbSheep: 'assets/storybook/animal-sheep.png',
  sbBunny: 'assets/storybook/animal-bunny.png',
  sbChicken: 'assets/storybook/animal-chicken-chick.png',
  sbLostChick: 'assets/storybook/lost-chick.png',
  sbMommyHen: 'assets/storybook/mommy-hen-nest.png',
  sbMarketCart: 'assets/storybook/market-cart-clean.png',
  sbMarketLadybug: 'assets/storybook/market-ladybug-keeper.png',
  // Ted 215: Franz Woz Market Concept-1 painted UI (webp primary, png sibling fallback)
  fzMarketTitlePlank: 'assets/market-franz/01-title-plank.webp',
  fzMarketShopSign: 'assets/market-franz/02-shop-sign.webp',
  fzMarketCrate: 'assets/market-franz/03-crate.webp',
  fzMarketWheelbarrow: 'assets/market-franz/04-wheelbarrow.webp',
  fzMarketHomeStone: 'assets/market-franz/05-home-stone.webp',
  fzMarketScrollCard: 'assets/market-franz/06-scroll-card.webp',
  fzMarketShopButton: 'assets/market-franz/07a-shop-button.webp',
  fzMarketLaterLeaf: 'assets/market-franz/07b-later-leaf.webp',
  fzMarketCounterStrip: 'assets/market-franz/08-counter-strip.webp',
  // hive
  hive: 'assets/hive/hive.png',
  jarFull: 'assets/hive/jar-full.png',
  jarEmpty: 'assets/hive/jar-empty.png',
  // concept comps (optional reference / fallback)
  // icon
  appIcon: 'assets/icon/app-icon.png'
}, buildCbnPaths(), buildButterflyKitPaths());

const GH_SIZES_KEYS = ['small', 'medium', 'large'];
const GH_DOORS = ['closed', 'open'];
const GH_TIMES = ['day', 'sunset', 'night', 'sunrise'];
const INT_STATES = ['empty', 'grown'];

function buildGreenhousePaths() {
  const out = {};
  for (const size of GH_SIZES_KEYS) {
    for (const door of GH_DOORS) {
      for (const time of GH_TIMES) {
        out[`gh_${size}_${door}_${time}`] = `assets/greenhouse/gh-${size}-${door}-${time}.webp`;
      }
    }
  }
  return out;
}

function buildInteriorPaths() {
  const out = {};
  for (const size of GH_SIZES_KEYS) {
    for (const st of INT_STATES) {
      out[`int_${size}_${st}`] = `assets/interior/int-${size}-${st}.webp`;
    }
  }
  return out;
}

const AssetManifest = Object.assign({}, AssetPaths, buildGreenhousePaths(), buildInteriorPaths(), buildRunnerPaths());

/** First-scene (Home / splash) — keep cold load tiny.
 *  Home-tile storybook icons stay eager (~100KB) so every tile is crisp
 *  the instant the splash finishes. No CBN pages / kit butterflies / walks. */
/** The kinds that come as seed packets. */
const PACKET_FLOWERS = ['rose', 'purpletulip', 'pansy', 'yellowtulip', 'pinkdaisy', 'poppy', 'lavender', 'redsunflower', 'pinkbell'];
/** Ted 205: Home page-1 + banner — enough for first playable Home. */
const HOME_CORE_KEYS = [
  'plateMeadow',
  'plateHive',
  'homeTileGh', 'homeTileShop',
  'bannerBtnWorlds', 'bannerBtnWorldsPressed', 'bannerBtnShare', 'bannerBtnSharePressed',
  'homeSignBlank', 'fzMarketHomeStone',
  'havenSkip', 'havenThreeQuarter',
  'bouquet2', 'bouquet3',
  'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell',
  'sbCottage', 'lfCottage',
  'basket',
  'kitBflyOrangeComposite', 'kitBflyYellowComposite', 'kitBflyBlueComposite',
  'bugButterfly', 'bugLadybug', 'bugBee', 'bee01', 'jarFull',
  'sbMarketCart', 'sbMarketLadybug',
  'sbBeehive'
];
/** Page-2 tiles + settings/share icons — warm after Assets.ready (do not block Home). */
const DEFERRED_CORE_KEYS = [
  'homeTileColor', 'homeTileBadges', 'homeTileBugbook', 'homeTileWorlds', 'homeTileShare',
  'soundOn', 'soundOff',
  'havenWater', 'wateringCan',
  'appIcon', 'shareQr'
];
const CORE_KEYS = HOME_CORE_KEYS.concat(DEFERRED_CORE_KEYS);
const SCENE_KEYS = {
  meadow: [
    'meadowDay', 'havenFront',
    'havenRun', 'havenJump', 'havenPick', 'havenChase', 'havenPlant',
    'havenWalk01', 'havenWalk02', 'havenWalk03', 'havenWalk04',
    'bouquet0', 'bouquet1', 'bouquetFull', 'flowerPop',
    'wateringCan', 'bugNet', 'multiPickBasket',
    'bugLadybug', 'bugGrasshopper', 'bugBee', 'bugButterfly',
    'bee01', 'bee02', 'butterfly01', 'butterfly02', 'butterfly03', 'butterfly04'
  ],
  greenhouse: [
    'plateGreenhouse',
    // Water pose must load here — otherwise pose('water') falls back to skip+basket
    'havenPlant', 'havenWater', 'havenThreeQuarter', 'havenFront', 'havenSkip', 'havenWalk01',
    'wateringCan', 'basket', 'shovelBig',
    'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell',
    // Prefer current size empty interiors; Franz may drop distinct S/L/outdoor later
    'gh_small_closed_day', 'gh_small_open_day',
    'gh_medium_closed_day', 'gh_medium_open_day',
    'gh_large_closed_day', 'gh_large_open_day',
    'int_small_empty', 'int_medium_empty', 'int_large_empty',
    'int_small_grown', 'int_medium_grown', 'int_large_grown',
    // Batch H3 seed tray / packets / bed flourishes
    'bhGhSeedTray', 'bhGhSeedPicked',
    'bhGhSeedDaisy', 'bhGhSeedTulip', 'bhGhSeedSunflower', 'bhGhSeedBluebell',
    'bhGhBedEmpty', 'bhGhBedTrail', 'bhGhBedDone1', 'bhGhBedDone2', 'bhGhBedDone3'
  ],
  hive: ['plateHive', 'hivePlay', 'hiveJarsEmpty', 'hive', 'jarFull', 'jarEmpty', 'bugBee', 'bee01', 'bee02', 'havenPoseBees', 'havenFront'],
  shop: [
    'sbMarketCart', 'sbMarketLadybug', 'bugLadybug',
    'plateShop', 'kitMarketComposite', 'shovelBig', 'bugNet', 'multiPickBasket', 'basket',
    'kitMarketStandBack', 'kitMarketAwning',
    'kitMarketShopkeeper', 'kitMarketBouquetDaisy', 'kitMarketBouquetPurple',
    'kitMarketBouquetSunflower', 'kitMarketCoinJar', 'kitMarketCoinJarEmpty',
    'bouquet2', 'bouquet3', 'jarFull',
    'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell',
    'havenPoseSell', 'havenFront', 'havenColor',
    // Ted 215 Franz Market UI — lazy with Market only (keep Home/4G cold load slim)
    'fzMarketTitlePlank', 'fzMarketShopSign', 'fzMarketCrate', 'fzMarketWheelbarrow',
    'fzMarketHomeStone', 'fzMarketScrollCard', 'fzMarketShopButton', 'fzMarketLaterLeaf',
    'fzMarketCounterStrip',
    // Batch H shop stall + painted item cards (Ted Dec 31)
    'bhShopStallPhone', 'bhShopStallTablet', 'bhShopStallPhoneWide', 'bhShopStallTabletWide',
    'bhShopItemLadybug', 'bhShopItemCaterpillar', 'bhShopItemBigNet', 'bhShopItemCrayon',
    'bhShopItemFlowerCrown', 'bhShopItemSparkleShoes',
    'bhShopItemLadybugNeed', 'bhShopItemCaterpillarNeed', 'bhShopItemBigNetNeed', 'bhShopItemCrayonNeed',
    'bhShopCard', 'bhShopCardPicked', 'bhShopCardNeed',
    'bhShopTagPrice', 'bhShopTagNeed', 'bhShopTagYours',
    'bhShopHome', 'bhShopMenu'
  ],
  cbn: ['havenColor'], // soft sky wash — pages load via ensureCbnPage on enter
  // Flower Run — start set first (Get ready!), rest warms in background (Ted 205)
  runnerStart: [
    'runner_sky_day', 'runner_tex_dirt', 'runner_tex_grass', 'runner_tex_hedgerow', 'runner_tex_roadside',
    'runner_haven_run_01', 'runner_haven_run_02', 'runner_haven_run_03',
    'runner_haven_run_04', 'runner_haven_run_05', 'runner_haven_run_06',
    'runner_haven_jump', 'runner_haven_duck', 'runner_haven_lean_left', 'runner_haven_lean_right',
    'runner_haven_stumble', 'runner_haven_pick',
    'runner_flower_daisy', 'runner_flower_tulip', 'runner_flower_sunflower', 'runner_flower_bluebell',
    'runner_obs_hay', 'runner_obs_puddle', 'runner_obs_fence', 'runner_obs_rock',
    'runner_obs_wheelbarrow', 'runner_obs_sprinkler', 'runner_obs_sprinkler_water', 'runner_obs_log',
    'runner_haven_boost_multi_1', 'runner_haven_boost_multi_2',
    'runner_haven_boost_multi_3', 'runner_haven_boost_multi_4',
    'bugLadybug', 'bugBee', 'bugButterfly', 'bugGrasshopper',
    'havenSkip', 'sbCottage'
  ],
  runner: RUNNER_FILES.map(runnerAssetKey).concat([
    // Storybook sidelines + pollinators
    'sbBarnRed', 'sbBarnHoney', 'sbCottage', 'sbBeehive',
    'sbCow', 'sbHorse', 'sbSheep', 'sbBunny', 'sbChicken',
    'sbLostChick', 'sbMommyHen',
    'hive', 'jarFull', 'jarEmpty', 'basket', 'multiPickBasket',
    'kitPotEmpty', 'kitPotBloom', 'kitPotLeafy',
    'butterfly01', 'butterfly02', 'bugButterfly', 'bee01', 'bee02', 'bugBee',
    'wateringCan', 'havenSkip',
    'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell', 'bouquetFull',
    // Ted v0.1.88 / Ted T — jetpack wings: left+right+body (body fills spine, no gap)
    'kitBflyOrangeLeft', 'kitBflyOrangeRight', 'kitBflyOrangeBody', 'kitBflyOrangeComposite',
    'kitBflyBlueLeft', 'kitBflyBlueRight', 'kitBflyBlueBody', 'kitBflyBlueComposite',
    'kitBflyYellowLeft', 'kitBflyYellowRight', 'kitBflyYellowBody', 'kitBflyYellowComposite',
    'kitBflyPinkLeft', 'kitBflyPinkRight', 'kitBflyPinkBody', 'kitBflyPinkComposite',
    // Jetpack head crop (face-forward, transparent bg — peeks above wing shield)
    'havenHead', 'havenHeadJet',
    // Ted 194 Batch K flap frames
    'runner_haven_boost_multi_1', 'runner_haven_boost_multi_2',
    'runner_haven_boost_multi_3', 'runner_haven_boost_multi_4'
  ]),
  firefly: ['meadowNight', 'meadowDay', 'havenNight', 'havenFront'],
  drying: [
    'seedStepRackEmpty', 'seedStepRackFresh', 'seedStepRackHalf', 'seedStepRackDry',
    'seedStepBasketEmpty', 'seedStepBasketSome', 'seedStepBasketFull', 'seedStepSeed',
    'seedStepFall1', 'seedStepFall2', 'seedStepFall3',
    'seedStepWalk1', 'seedStepWalk2', 'seedStepWalk3', 'seedStepWalk4', 'seedStepWalkEmpty',
    'seedStepSeedDrop', 'seedStepSeedPinch',
    'seedStepPicDry', 'seedStepPicDrop', 'seedStepPicBasket', 'seedStepPicCarry', 'seedStepPicPlant',
    'seedStepHangDaisyFresh', 'seedStepHangDaisyHalf', 'seedStepHangDaisyDry',
    'seedStepHangTulipFresh', 'seedStepHangTulipHalf', 'seedStepHangTulipDry',
    'seedStepHangSunFresh', 'seedStepHangSunHalf', 'seedStepHangSunDry',
    'seedStepHangBlueFresh', 'seedStepHangBlueHalf', 'seedStepHangBlueDry',
    'plateMeadow', 'havenFront'
  ],
  butterflies: [],
  howto: [
    'havenRun', 'flowerDaisy', 'flowerTulip', 'plateGreenhouse', 'homeTileGh',
    'sbLostChick', 'sbMommyHen',
    'seedStepPicDry', 'seedStepPicBasket', 'seedStepPicPlant', 'bouquetFull'
  ],
  // Opening title — small pack (~140KB); bees/flowers reuse CORE keys
  title: [
    'titleHavenStand', 'havenFront', 'titleCoralSpider', 'titleMeadowBg', 'titleHavenHead',
    'havenSkip', 'havenThreeQuarter', 'havenHead',
    'bee01', 'bee02', 'butterfly01', 'butterfly02', 'butterfly03',
    'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell'
  ]
};

// Greenhouse / butterfly scenes pull kit pots + layered butterflies (not cold boot)
const KIT_BFLY_KEYS = [];
KIT_BFLY_COLORS.forEach((color) => {
  const cap = color.charAt(0).toUpperCase() + color.slice(1);
  KIT_BFLY_KEYS.push(
    'kitBfly' + cap + 'Left',
    'kitBfly' + cap + 'Right',
    'kitBfly' + cap + 'Body',
    'kitBfly' + cap + 'Composite'
  );
});
SCENE_KEYS.greenhouse.push(
  'kitPotEmpty', 'kitPotSeed', 'kitPotSprout', 'kitPotLeafy', 'kitPotBloom', 'kitPotSeedling',
  'butterfly01', 'butterfly02', 'butterfly03', 'butterfly04', 'bugButterfly',
  ...KIT_BFLY_KEYS
);
SCENE_KEYS.shop.push(...KIT_BFLY_KEYS.slice(0, 8), ...PACKET_FLOWERS.map((id) => 'flower_' + id));
SCENE_KEYS.butterflies.push(
  'butterfly01', 'butterfly02', 'butterfly03', 'butterfly04', 'bugButterfly', 'bugNet',
  ...KIT_BFLY_KEYS,
  // The field is drawn with the run's sky, hills and grass, and Haven's run from behind
  ...['sky-day', 'horizon-day', 'tex-grass', 'haven-run-01', 'haven-run-02', 'haven-run-03', 'haven-run-04', 'haven-run-05', 'haven-run-06', 'haven-boost-head'].map((n) => runnerAssetKey(n + '.png')),
  'havenRun', 'havenThreeQuarter', 'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell'
);
SCENE_KEYS.meadow.push(...KIT_BFLY_KEYS.slice(0, 4));

const Assets = {
  ready: false,
  map: Object.create(null),
  missing: [],
  layout: null,
  _loading: Object.create(null),
  _sceneLoaded: Object.create(null),
  _bytesHint: 0,

  loadImage(src, key) {
    return new Promise((resolve) => {
      const tryLoad = (url, fallback, opts) => {
        // Batch R5: prefer the light twin, but keep the .png as a silent fallback (no loop).
        const allowLight = !(opts && opts.noLight);
        let lightPng = null;
        if (allowLight && LIGHT.has(url) && /\.png$/i.test(url)) {
          lightPng = url;
          url = url.slice(0, -4) + '.webp';
        }
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { havenV2Bounds(img, url); resolve({ ok: true, img, src: url }); };
        img.onerror = () => {
          if (lightPng) {
            const png = lightPng;
            tryLoad(png, fallback, { noLight: 1 });
            return;
          }
          if (fallback) tryLoad(fallback, null, opts);
          else resolve({ ok: false, img: null, src });
        };
        img.src = url + (url.includes('?') ? '&' : '?') + 'v=' + ASSET_VER;
      };
      // Runner: Franz final path first, then labeled placeholders/ (file-swap drop-in).
      if (/^assets\/runner\/(?!placeholders\/)/.test(src)) {
        const ph = src.replace('assets/runner/', 'assets/runner/placeholders/');
        tryLoad(src, ph);
        return;
      }
      // Haven kit: listed kit path only, then intentional legacy fallback (no sibling-ext probes).
      if (/^assets\/haven-kit\//.test(src)) {
        const legacy = (key && HAVEN_KIT_FALLBACKS[key]) || null;
        tryLoad(src, legacy);
        return;
      }
      // Ted 215 Franz Market: listed .webp first, explicit .png sibling (no inventing probes).
      if (/^assets\/market-franz\/.+\.webp$/i.test(src)) {
        tryLoad(src, src.replace(/\.webp$/i, '.png'));
        return;
      }
      // Load the listed URL only — never invent sibling .webp/.png probes (avoids 404 noise).
      tryLoad(src, null);
    });
  },

  async loadKeys(keys, onProgress) {
    const uniq = [];
    const seen = Object.create(null);
    keys.forEach((k) => {
      if (!k || seen[k] || this.map[k] || !AssetManifest[k]) return;
      seen[k] = 1;
      uniq.push(k);
    });
    let done = 0;
    const batch = 10; // Ted 205: slightly higher concurrency for slim Home CORE on 4G
    for (let i = 0; i < uniq.length; i += batch) {
      const slice = uniq.slice(i, i + batch);
      const results = await Promise.all(slice.map((k) => this.loadImage(AssetManifest[k], k)));
      results.forEach((res, j) => {
        const key = slice[j];
        if (res.ok) this.map[key] = res.img;
        else if (key && /^(titleHavenHead|havenHead)$/.test(key)) {
          // Ted O head swap — quiet until approved face art lands
        } else if (!(key && /^kit(Market|Pot|Bfly|Butterfly)/.test(key))) {
          // Optional haven-kit layers stay quiet until Franz drops them
          this.missing.push(res.src);
        }
      });
      done += slice.length;
      if (onProgress) onProgress(uniq.length ? done / uniq.length : 1, slice[slice.length - 1]);
    }
    return this;
  },

  /** Boot: Home page-1 + banner only; page-2 / settings warm after ready (Ted 205). */
  async loadCore(onProgress) {
    await this.loadKeys(HOME_CORE_KEYS, onProgress);
    this.ready = true;
    this._sceneLoaded.meadow = 1;
    // Non-blocking: layout JSON + deferred Home art
    Promise.all([
      fetch('assets/asset-layout.json?v=' + ASSET_VER).then((r) => r.ok ? r.json() : null).then((j) => { if (j) this.layout = j; }).catch(() => {}),
      fetch(HAVEN_KIT + 'greenhouse/beds.json?v=' + ASSET_VER).then((r) => r.ok ? r.json() : null).then((j) => { if (j) this.bedsLayout = j; }).catch(() => {}),
      // the first picture she sees goes first: these wait until Home or her present is up (never longer than 8 seconds)
      new Promise((r) => { let n = 0; (function wait() { if (n++ > 40 || (window.HavensGarden && HavensGarden.getState() !== 'BOOT')) r(); else setTimeout(wait, 200); })(); })
        .then(() => this.loadKeys(DEFERRED_CORE_KEYS))
    ]).catch(() => {});
    return this;
  },

  /** Lazy load a scene pack once. Runner marks ready after the start set. */
  async ensureScene(scene, onProgress) {
    const name = scene || 'meadow';
    if (this._sceneLoaded[name]) return this;
    if (this._loading[name]) return this._loading[name];
    if (name === 'runner') {
      const start = SCENE_KEYS.runnerStart || [];
      const rest = (SCENE_KEYS.runner || []).filter((k) => start.indexOf(k) < 0);
      this._loading.runner = this.loadKeys(start, onProgress).then(() => {
        this._sceneLoaded.runner = 1;
        delete this._loading.runner;
        // Warm the rest without blocking Get ready!
        this.loadKeys(rest).catch(() => {});
        return this;
      });
      return this._loading.runner;
    }
    const keys = SCENE_KEYS[name] || HOME_CORE_KEYS;
    this._loading[name] = this.loadKeys(keys, onProgress).then(() => {
      this._sceneLoaded[name] = 1;
      delete this._loading[name];
      return this;
    });
    return this._loading[name];
  },

  /** True while a named scene pack is still downloading (for painted shimmer). */
  isSceneLoading(scene) {
    const name = scene || '';
    return !!(name && this._loading[name] && !this._sceneLoaded[name]);
  },

  /** Load Color Book page art. Ink/mask only for stems that ship cbn-source files. */
  async ensureCbnPage(stem) {
    if (!stem) return this;
    const keys = [cbnAssetKey(stem, 'page')];
    if (cbnHasInkSource(stem)) {
      keys.push(cbnAssetKey(stem, 'ink'), cbnAssetKey(stem, 'mask'));
    }
    return this.loadKeys(keys);
  },

  cbnHasInkSource(stem) { return cbnHasInkSource(stem); },

  /** Backward-compatible: core first (not full 21MB). */
  async loadAll(onProgress) {
    return this.loadCore(onProgress);
  },

  get(key) {
    return this.map[key] || null;
  },

  /**
   * Ted O — draw optional head overlay on a full-body Haven sprite.
   * Body stays as-is until approved face art lands in titleHavenHead / havenHead.
   * Anchor: head sits on the upper ~38% of the drawn sprite, centered.
   */
  drawOptionalHead(cx, bodyKey, dx, dy, dw, dh) {
    const headKey = bodyKey === 'titleHavenWave' ? 'titleHavenHead' : 'havenHead';
    const head = this.get(headKey);
    if (!(head && head.width && dw > 0 && dh > 0)) return false;
    const headH = dh * 0.38;
    const headW = headH * (head.width / Math.max(1, head.height));
    cx.drawImage(head, dx + (dw - headW) / 2, dy + dh * 0.02, headW, headH);
    return true;
  },

  flowerKey(id) {
    const alias = {
      daisy: 'flowerDaisy', tulip: 'flowerTulip', sunflower: 'flowerSunflower', bluebell: 'flowerBluebell',
      round: 'flowerDaisy', bell: 'flowerBluebell', butter: 'flowerSunflower', blush: 'flowerTulip',
      poppy: 'flowerTulip', minty: 'flowerDaisy', sky: 'flowerBluebell', coral: 'flowerTulip',
      lilac: 'flowerBluebell', rainbow: 'flowerSunflower'
    };
    if (PACKET_FLOWERS.indexOf(id) >= 0) return 'flower_' + id;
    return alias[id] || 'flowerDaisy';
  },

  flower(id) { return this.get(this.flowerKey(id)); },
  flowerPop() { return this.get('flowerPop'); },

  bouquet(n) {
    if (n === 'full' || (typeof n === 'number' && n >= 20)) {
      return this.get('bouquetFull') || this.get('bouquet3');
    }
    return this.get('bouquet' + Math.max(0, Math.min(3, n | 0)));
  },
  bouquetFull() { return this.get('bouquetFull') || this.get('bouquet3'); },

  greenhouse(size, open, time) {
    const sizeKey = typeof size === 'number'
      ? GH_SIZES_KEYS[Math.max(0, Math.min(2, size))]
      : ({ S: 'small', M: 'medium', L: 'large', small: 'small', medium: 'medium', large: 'large' }[size] || 'small');
    return this.get(`gh_${sizeKey}_${open ? 'open' : 'closed'}_${time || 'day'}`);
  },

  bedsLayout: null,

  /** Haven-kit market layers (Franz v1). */
  kitMarket(layer) {
    const map = {
      composite: 'kitMarketComposite', back: 'kitMarketStandBack',
      awning: 'kitMarketAwning', shopkeeper: 'kitMarketShopkeeper',
      bouquetDaisy: 'kitMarketBouquetDaisy', bouquetPurple: 'kitMarketBouquetPurple',
      bouquetSunflower: 'kitMarketBouquetSunflower',
      coinJar: 'kitMarketCoinJar', coinJarEmpty: 'kitMarketCoinJarEmpty',
      plate: 'plateShop'
    };
    return this.get(map[layer] || layer) || null;
  },
  /** Haven-kit pot stages — empty / seed / sprout / leafy / bloom. */
  kitPot(kind) {
    const map = {
      empty: 'kitPotEmpty', seed: 'kitPotSeed', seedling: 'kitPotSeedling',
      sprout: 'kitPotSprout', leafy: 'kitPotLeafy', bloom: 'kitPotBloom'
    };
    return this.get(map[kind] || kind) || null;
  },
  /** Franz 4 butterfly composites — kit only (null → procedural / layered parts). */
  kitButterfly(i) {
    const color = KIT_BFLY_COLORS[((i | 0) % 4 + 4) % 4];
    const cap = color.charAt(0).toUpperCase() + color.slice(1);
    return this.get('kitBfly' + cap + 'Composite') || null;
  },
  /** Layered wing parts for hinged scaleX flap. hinge = (256,246) on 512 canvas. */
  kitButterflyParts(i) {
    const color = KIT_BFLY_COLORS[((i | 0) % 4 + 4) % 4];
    const cap = color.charAt(0).toUpperCase() + color.slice(1);
    const left = this.get('kitBfly' + cap + 'Left');
    const right = this.get('kitBfly' + cap + 'Right');
    const body = this.get('kitBfly' + cap + 'Body');
    if (!(left && right && body)) return null;
    return { color, left, right, body, hinge: KIT_BFLY_HINGE };
  },
  kitButterflyColors() { return KIT_BFLY_COLORS.slice(); },
  kitButterflyHinge() { return KIT_BFLY_HINGE; },

  interior(size, grown) {
    const sizeKey = typeof size === 'number'
      ? GH_SIZES_KEYS[Math.max(0, Math.min(2, size))]
      : ({ S: 'small', M: 'medium', L: 'large', small: 'small', medium: 'medium', large: 'large' }[size] || 'small');
    return this.get(`int_${sizeKey}_${grown ? 'grown' : 'empty'}`);
  },

  meadow(time) {
    // Prefer empty production plate (no baked Haven)
    return this.get('plateMeadow') || this.get(({ day: 'meadowDay', sunset: 'meadowSunset', night: 'meadowNight', sunrise: 'meadowSunrise' }[time] || 'meadowDay'));
  },

  /** Matched Franz walk cycle (widened canvases, equal visible height). */
  walkFrame(i) {
    const keys = ['havenWalk01', 'havenWalk02', 'havenWalk03', 'havenWalk04'];
    const img = this.get(keys[((i % 4) + 4) % 4]);
    return img || this.get('havenRun') || this.get('havenSkip');
  },

  pose(name) {
    // Franz matched set — same hair/outfit/proportions everywhere.
    // Ted Q: approved standing fullbody (havenFront) preferred for stand/idleStand.
    const map = {
      idle: 'havenSkip', stand: 'havenFront', run: 'havenRun', jump: 'havenJump',
      pick: 'havenPick', chase: 'havenChase', skip: 'havenSkip', plant: 'havenPlant',
      water: 'havenWater', front: 'havenFront', walk: 'havenWalk01'
    };
    const k = map[name] || 'havenSkip';
    if (name === 'stand' || name === 'idleStand') {
      return this.get('havenFront') || this.get('havenThreeQuarter') || this.get('havenSkip');
    }
    return this.get(k) || this.get('havenSkip') || this.get('havenRun');
  },

  /** Calm standing sprite — Ted-approved fullbody when present. */
  standPose() {
    return this.pose('stand');
  },

  /** Visible alpha bounds for height-based draw (feet at bottom of content). */
  contentBounds(img) {
    if (!img || !img.width) return null;
    if (img.__havenBounds) return img.__havenBounds;
    try {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, img.width, img.height).data;
      let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0, found = 0;
      for (let y = 0; y < img.height; y++) {
        for (let xcol = 0; xcol < img.width; xcol++) {
          if (d[(y * img.width + xcol) * 4 + 3] > 8) {
            found = 1;
            if (xcol < x0) x0 = xcol;
            if (xcol > x1) x1 = xcol;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      const b = found
        ? { x0, y0, x1: x1 + 1, y1: y1 + 1, vw: x1 - x0 + 1, vh: y1 - y0 + 1, canvasW: img.width, canvasH: img.height }
        : { x0: 0, y0: 0, x1: img.width, y1: img.height, vw: img.width, vh: img.height, canvasW: img.width, canvasH: img.height };
      img.__havenBounds = b;
      return b;
    } catch (e) {
      const b = { x0: 0, y0: 0, x1: img.width, y1: img.height, vw: img.width, vh: img.height, canvasW: img.width, canvasH: img.height };
      img.__havenBounds = b;
      return b;
    }
  },

  /** Runner sprites — basename without .png (e.g. 'haven-run-01', 'flower-daisy'). */
  runner(basename) {
    if (!basename) return null;
    const key = runnerAssetKey(basename.endsWith('.png') ? basename : basename + '.png');
    return this.get(key);
  },
  runnerPlate() { return null; }, // Franz: no scrolling phone plate — projected textures only
  runnerHaven(pose) {
    if (pose === 'jump') return this.runner('haven-jump');
    if (pose === 'duck' || pose === 'plant') return this.runner('haven-duck');
    if (pose === 'lean_left' || pose === 'lean-left') return this.runner('haven-lean-left');
    if (pose === 'lean_right' || pose === 'lean-right') return this.runner('haven-lean-right');
    if (pose === 'stumble') return this.runner('haven-stumble');
    if (pose === 'pick') return this.runner('haven-pick');
    return this.runner('haven-run-01');
  },
  runnerRunFrame(i) {
    const n = ((i | 0) % 6) + 1;
    return this.runner('haven-run-0' + n);
  },
  runnerFlower(id) { return this.runner('flower-' + (id || 'daisy')); },
  runnerObs(kind) { return this.runner('obs-' + (kind || 'hay')); },

  cbnPage(stem) { return this.get(cbnAssetKey(stem, 'page')); },
  /** Ink line-art when shipped; else page webp (procedural / vector pages). */
  cbnInk(stem) {
    return this.get(cbnAssetKey(stem, 'ink')) || this.get(cbnAssetKey(stem, 'page'));
  },
  cbnMask(stem) { return this.get(cbnAssetKey(stem, 'mask')); }
};

window.RUNNER_FILES = RUNNER_FILES;
window.runnerAssetKey = runnerAssetKey;
window.HAVEN_KIT = HAVEN_KIT;
window.KIT_BFLY_COLORS = KIT_BFLY_COLORS;
window.KIT_BFLY_HINGE = KIT_BFLY_HINGE;

window.Assets = Assets;
window.AssetManifest = AssetManifest;
window.AssetPaths = AssetPaths;
window.CBN_PAGE_STEMS = CBN_PAGE_STEMS;
window.CBN_INK_STEMS = CBN_INK_STEMS;
window.cbnHasInkSource = cbnHasInkSource;
