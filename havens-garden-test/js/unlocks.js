'use strict';
/**
 * What opens next. She wins coins everywhere (runs, Market, Hive, Butterfly Catch,
 * Color Book) and each step on this ladder opens when she has enough.
 * To change when something opens, change its number. Opened things stay open.
 */
const HGUnlocks = (() => {
  const LADDER = [
    { id: 'butterflies', at: 8, label: 'Butterflies' },
    // Distinct from Butterfly Catch + from Bees (hive). World runs stay world:1.
    { id: 'meadow', at: 30, label: 'Sunny Meadow', world: 1 },
    { id: 'color', at: 45, label: 'Color Book' },
    { id: 'night', at: 70, label: 'Fireflies', world: 1 },
    { id: 'bee', at: 100, label: 'Bees', world: 1 },
    { id: 'greenhouse', at: 140, label: 'Greenhouse', world: 1 }
  ];

  /** Anyone who played before the ladder existed keeps everything that used to be open. */
  function earned(ex) {
    if (ex.coinsEarnedTotal == null) {
      ex.coinsEarnedTotal = Math.max(ex.flowerPoints | 0, ((ex.stats && ex.stats.coinsEarned) | 0));
    }
    return ex.coinsEarnedTotal | 0;
  }

  function playedBefore(ex) {
    const runs = (ex.worlds && ex.worlds.runs) || {};
    return earned(ex) > 0
      || (ex.flowerPoints | 0) > 0
      || Object.keys(runs).some((k) => (runs[k] | 0) > 0)
      || (ex.cbnDone || []).length > 0
      || Object.keys(ex.cbnFill || {}).length > 0
      || Object.keys((ex.bugs) || {}).some((k) => (ex.bugs[k] | 0) > 0)
      || (((ex.stats || {}).sales) | 0) > 0;
  }

  function opened(ex) {
    if (!ex.opened || typeof ex.opened !== 'object') {
      ex.opened = {};
      if (playedBefore(ex)) LADDER.forEach((s) => { if (s.id !== 'night') ex.opened[s.id] = 1; });
    }
    return ex.opened;
  }

  function step(id) { return LADDER.find((s) => s.id === id) || null; }
  function isOpen(ex, id) { return !step(id) || !!opened(ex)[id]; }

  /** Opens whatever she has earned enough coins for (lifetime), and returns those steps. */
  function check(ex) {
    const open = opened(ex);
    const have = earned(ex);
    const fresh = LADDER.filter((s) => !open[s.id] && have >= s.at);
    fresh.forEach((s) => { open[s.id] = 1; });
    return fresh;
  }

  function next(ex) {
    const open = opened(ex);
    return LADDER.find((s) => !open[s.id]) || null;
  }

  function openAll(ex) { LADDER.forEach((s) => { opened(ex)[s.id] = 1; }); }

  return { LADDER, step, isOpen, check, next, opened, openAll };
})();

window.HGUnlocks = HGUnlocks;
