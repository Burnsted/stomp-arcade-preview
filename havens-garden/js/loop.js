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

  function pushBouquet(ex, kinds) {
    ensureExtras(ex);
    if (ex.marketBouquets.length >= 12) return false;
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

  function sellBouquet(ex, addPoints) {
    ensureExtras(ex);
    if (!ex.marketBouquets.length) return { ok: false };
    ex.marketBouquets.shift();
    addPoints(BOUQUET_PRICE);
    ex.stats.sales = (ex.stats.sales | 0) + 1;
    ex.stats.coinsEarned = (ex.stats.coinsEarned | 0) + BOUQUET_PRICE;
    claimMilestones(ex, addPoints);
    return { ok: true, gained: BOUQUET_PRICE };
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
    BOUQUET_PRICE, FLOWER_PRICE, JAR_PRICE, CASCADE_HONEY, MILESTONES,
    ensureExtras, bugTotal, pushBouquet, cascadeToMarket,
    sellBouquet, sellFlower, sellJar, claimMilestones, stickerMeta
  };
})();

window.HGLoop = HGLoop;
