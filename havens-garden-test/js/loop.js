'use strict';
/**
 * Toddler economy loop helpers — Market, cascade-to-cart, Bug Book stickers.
 * Currency is flower points (✿) in #98 chrome.
 */
const HGLoop = (() => {
  const BOUQUET_PRICE = 5;
  const FLOWER_PRICE = 2;
  const JAR_PRICE = 3;
  const CASCADE_HONEY = 1;
  const CART_MAX = 12;

  const MILESTONES = [
    { id: 'first-sale', label: 'First sale', need: (ex) => (ex.stats && ex.stats.sales | 0) >= 1 },
    { id: 'bugs-8', label: 'Bug catcher', need: (ex) => bugTotal(ex) >= 8 },
    { id: 'flowers-20', label: 'Flower friend', need: (ex) => (ex.stats && ex.stats.flowersSold | 0) >= 20 },
    { id: 'cbn-3', label: 'Color star', need: (ex) => ((ex.cbnV && ex.cbnV.done) || []).length >= 3 },
    { id: 'honey-5', label: 'Honey helper', need: (ex) => (ex.stats && ex.stats.jarsSold | 0) >= 5 }
  ];

  function bugTotal(ex) {
    const b = (ex && ex.bugs) || {};
    return (b.ladybug | 0) + (b.grasshopper | 0) + (b.butterfly | 0) + (b.bee | 0);
  }

  function ensureExtras(ex) {
    if (!ex.marketBouquets) ex.marketBouquets = [];
    if (!ex.stickers) ex.stickers = [];
    if (!ex.stats) ex.stats = { sales: 0, jarsSold: 0, flowersSold: 0, coinsEarned: 0 };
    if (!ex.bugs) ex.bugs = { ladybug: 0, grasshopper: 0, butterfly: 0, bee: 0 };
    return ex;
  }

  function cartFull(ex) { return ((ex && ex.marketBouquets) || []).length >= CART_MAX; }

  function pushBouquet(ex, kinds) {
    ensureExtras(ex);
    if (cartFull(ex)) return false;
    ex.marketBouquets.push({
      kinds: (kinds && kinds.length) ? kinds.slice(0, 6) : ['daisy'],
      id: Math.random().toString(36).slice(2, 9)
    });
    return true;
  }

  /** Grown bed → market cart. Costs 1 honey (waived if none yet for first send). */
  function cascadeToMarket(ex, kinds, honeyCount) {
    ensureExtras(ex);
    const first = !(ex.stats && ex.stats.cascades);
    if (!first && (honeyCount | 0) < CASCADE_HONEY) {
      return { ok: false, reason: 'honey', need: CASCADE_HONEY };
    }
    if (!pushBouquet(ex, kinds)) return { ok: false, reason: 'full' };
    if (!ex.stats.cascades) ex.stats.cascades = 0;
    ex.stats.cascades++;
    return { ok: true, paidHoney: first ? 0 : CASCADE_HONEY };
  }

  /** Bigger bouquets, and ones with many kinds, are worth more. */
  function bouquetPrice(b) {
    const kinds = (b && b.kinds) || [];
    return Math.max(BOUQUET_PRICE, kinds.length * 3 + (new Set(kinds).size - 1) * 2);
  }

  function sellBouquet(ex, addPoints) {
    ensureExtras(ex);
    if (!ex.marketBouquets.length) return { ok: false };
    const price = bouquetPrice(ex.marketBouquets.shift());
    addPoints(price);
    ex.stats.sales = (ex.stats.sales | 0) + 1;
    ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + price;
    claimMilestones(ex, addPoints);
    return { ok: true, gained: price };
  }

  function sellFlower(ex, bouquetArr, addPoints) {
    ensureExtras(ex);
    if (!bouquetArr || !bouquetArr.length) return { ok: false };
    bouquetArr.pop();
    addPoints(FLOWER_PRICE);
    ex.stats.sales = (ex.stats.sales | 0) + 1;
    ex.stats.flowersSold = (ex.stats.flowersSold | 0) + 1;
    ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + FLOWER_PRICE;
    claimMilestones(ex, addPoints);
    return { ok: true, gained: FLOWER_PRICE };
  }

  function sellJar(ex, shelfCount, setShelf, addPoints) {
    ensureExtras(ex);
    if ((shelfCount | 0) <= 0) return { ok: false };
    setShelf((shelfCount | 0) - 1);
    addPoints(JAR_PRICE);
    ex.stats.sales = (ex.stats.sales | 0) + 1;
    ex.stats.jarsSold = (ex.stats.jarsSold | 0) + 1;
    ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + JAR_PRICE;
    claimMilestones(ex, addPoints);
    return { ok: true, gained: JAR_PRICE };
  }

  /**
   * One-tap sell: every cart bouquet, honey jar on the shelf, and loose flower
   * in her hand — returns the total coins so the Market can celebrate once.
   */
  function sellAll(ex, bouquetArr, shelfCount, setShelf, addPoints) {
    ensureExtras(ex);
    let gained = 0;
    let bouquets = 0;
    let jars = 0;
    let flowers = 0;
    while (ex.marketBouquets.length) {
      const price = bouquetPrice(ex.marketBouquets.shift());
      gained += price;
      bouquets++;
      ex.stats.sales = (ex.stats.sales | 0) + 1;
      ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + price;
    }
    let shelf = shelfCount | 0;
    while (shelf > 0) {
      shelf--;
      gained += JAR_PRICE;
      jars++;
      ex.stats.sales = (ex.stats.sales | 0) + 1;
      ex.stats.jarsSold = (ex.stats.jarsSold | 0) + 1;
      ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + JAR_PRICE;
    }
    if (setShelf) setShelf(shelf);
    while (bouquetArr && bouquetArr.length) {
      bouquetArr.pop();
      gained += FLOWER_PRICE;
      flowers++;
      ex.stats.sales = (ex.stats.sales | 0) + 1;
      ex.stats.flowersSold = (ex.stats.flowersSold | 0) + 1;
      ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + FLOWER_PRICE;
    }
    if (!gained) return { ok: false, gained: 0 };
    // Award points once so unlock checks fire a single time
    addPoints(gained);
    claimMilestones(ex, addPoints);
    return { ok: true, gained, bouquets, jars, flowers };
  }

  /** Preview total without selling — for the Sell all! button label. */
  function sellAllPreview(ex, bouquetArr, shelfCount) {
    ensureExtras(ex);
    let total = 0;
    (ex.marketBouquets || []).forEach((b) => { total += bouquetPrice(b); });
    total += Math.max(0, shelfCount | 0) * JAR_PRICE;
    total += Math.max(0, (bouquetArr && bouquetArr.length) | 0) * FLOWER_PRICE;
    return total;
  }

  function claimMilestones(ex, addPoints) {
    ensureExtras(ex);
    MILESTONES.forEach((m) => {
      if (ex.stickers.indexOf(m.id) >= 0) return;
      if (m.need(ex)) {
        ex.stickers.push(m.id);
        addPoints(3);
      }
    });
  }

  function stickerMeta(id) {
    return MILESTONES.find((m) => m.id === id) || { id, label: id };
  }

  return {
    BOUQUET_PRICE, bouquetPrice, FLOWER_PRICE, JAR_PRICE, CASCADE_HONEY, MILESTONES,
    ensureExtras, bugTotal, pushBouquet, cartFull, cascadeToMarket,
    sellBouquet, sellFlower, sellJar, sellAll, sellAllPreview, claimMilestones, stickerMeta
  };
})();

window.HGLoop = HGLoop;
