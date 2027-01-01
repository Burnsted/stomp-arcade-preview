'use strict';
/**
 * Little jobs, steps and the Star Number (Ted, Dec 30: score like Subway Surfers, about a week of play in each
 * world, and no days, timers or time expectation anywhere).
 *   Three little jobs at a time. All three done is one step on the path: a prize, and the Star Number goes up by one.
 *   The Star Number never goes down. Every score is the points she made, times her Star Number.
 *   Ten steps finish a world. Coins are a separate purse, earned only by playing.
 * This file only keeps count. The host tells it what happened with note(), and gives out the prizes it returns.
 * Everything lives in extras.stars, so older saves simply start at step one and lose nothing.
 */
const HGStars = (() => {
  const JOBS = 3, STEPS = 10;
  const coins = (n) => ({ kind: 'coins', n }), color = (n) => ({ kind: 'color', n }), game = (id, name) => ({ kind: 'game', id, name });
  const chest = (n) => ({ kind: 'chest', n }), bow = (id) => ({ kind: 'bow', id }), power = (id) => ({ kind: 'power', id });
  /**
   * One job: [what to count, how many, words]. A 'one' job must happen in a single game; the others add up.
   * Every job is something she can do again and again, in a game that is open by then, so she can never get stuck.
   * World 2 counts: vines (runs), flowers (orchids too), jump, canopy (butterflies), orchids (honey jars).
   * World 3 counts: moths, lanterns, moonjars (bees helped), lilies, fireflies.
   */
  const W1 = [
    { prize: coins(30), jobs: [['flowers', 10, 'Pick 10 flowers'], ['water', 3, 'Water 3 flowers'], ['sell', 1, 'Sell flowers at the Market']] },
    { prize: color(2), jobs: [['run', 2, 'Finish 2 runs'], ['grow', 3, 'Grow 3 flowers'], ['jars', 2, 'Fill 2 honey jars']] },
    { prize: game('butterflies', 'Butterfly Catch'), jobs: [['flowers', 12, 'Pick 12 flowers in one run', 'one'], ['sell', 2, 'Sell flowers 2 times'], ['water', 6, 'Water 6 flowers']] },
    { prize: bow('pink'), jobs: [['butterflies', 5, 'Catch 5 butterflies'], ['color', 1, 'Finish a coloring picture'], ['jump', 10, 'Jump 10 times']] },
    { prize: chest(60), jobs: [['jars', 6, 'Fill 6 honey jars'], ['grow', 8, 'Grow 8 flowers'], ['run', 4, 'Finish 4 runs']] },
    { prize: game('night', 'Firefly Night'), jobs: [['flowers', 60, 'Pick 60 flowers'], ['water', 12, 'Water 12 flowers'], ['butterflies', 6, 'Catch 6 butterflies in one game', 'one']] },
    { prize: color(3), jobs: [['lanterns', 6, 'Light 6 lanterns'], ['sell', 5, 'Sell flowers 5 times'], ['color', 2, 'Finish 2 coloring pictures']] },
    { prize: power('wings'), jobs: [['flowers', 18, 'Pick 18 flowers in one run', 'one'], ['jars', 10, 'Fill 10 honey jars'], ['fireflies', 30, 'Catch 30 fireflies']] },
    { prize: chest(120), jobs: [['grow', 15, 'Grow 15 flowers'], ['butterflies', 25, 'Catch 25 butterflies'], ['lanterns', 12, 'Light 12 lanterns']] },
    { prize: { kind: 'dress', id: 'leaf', name: 'Butterfly leaf dress', opens: 2 }, jobs: [['run', 8, 'Finish 8 runs'], ['color', 3, 'Finish 3 coloring pictures'], ['jump', 40, 'Jump 40 times']] }
  ];
  const W2 = [
    { prize: coins(50), jobs: [['vines', 1, 'Finish a Vine Run'], ['flowers', 20, 'Pick 20 flowers'], ['jump', 6, 'Jump 6 times']] },
    { prize: color(2), jobs: [['canopy', 10, 'Catch 10 canopy butterflies'], ['vines', 3, 'Finish 3 Vine Runs'], ['color', 1, 'Finish a coloring picture']] },
    { prize: chest(80), jobs: [['orchids', 4, 'Fill 4 orchid honey jars'], ['flowers', 14, 'Pick 14 flowers in one run', 'one'], ['canopy', 20, 'Catch 20 canopy butterflies']] },
    { prize: bow('green'), jobs: [['orchids', 10, 'Fill 10 orchid honey jars'], ['vines', 4, 'Finish 4 Vine Runs'], ['jump', 25, 'Jump 25 times']] },
    { prize: chest(100), jobs: [['flowers', 90, 'Pick 90 flowers'], ['canopy', 12, 'Catch 12 butterflies in one game', 'one'], ['color', 2, 'Finish 2 coloring pictures']] },
    { prize: { kind: 'shoes', id: 'gold' }, jobs: [['orchids', 16, 'Fill 16 orchid honey jars'], ['canopy', 40, 'Catch 40 canopy butterflies'], ['vines', 5, 'Finish 5 Vine Runs']] },
    { prize: color(3), jobs: [['flowers', 16, 'Pick 16 flowers in one run', 'one'], ['orchids', 6, 'Fill 6 jars in one game', 'one'], ['jump', 40, 'Jump 40 times']] },
    { prize: power('net'), jobs: [['canopy', 60, 'Catch 60 canopy butterflies'], ['vines', 6, 'Finish 6 Vine Runs'], ['color', 2, 'Finish 2 coloring pictures']] },
    { prize: chest(200), jobs: [['orchids', 24, 'Fill 24 orchid honey jars'], ['flowers', 150, 'Pick 150 flowers'], ['canopy', 14, 'Catch 14 butterflies in one game', 'one']] },
    { prize: { kind: 'dress', id: 'star', name: 'Starlight dress', opens: 3 }, jobs: [['vines', 8, 'Finish 8 Vine Runs'], ['orchids', 30, 'Fill 30 orchid honey jars'], ['color', 3, 'Finish 3 coloring pictures']] }
  ];
  // Ted 195: World 3 jobs use moths + open World 1 play only — never lanterns/hive/planter
  // while those stops still read Coming soon on the map (no dead-end Star path).
  const W3 = [
    { prize: coins(80), jobs: [['moths', 8, 'Bring 8 moths home'], ['color', 1, 'Finish a coloring picture'], ['flowers', 10, 'Pick 10 flowers']] },
    { prize: color(2), jobs: [['moths', 16, 'Bring 16 moths home'], ['jump', 12, 'Jump 12 times'], ['flowers', 20, 'Pick 20 flowers']] },
    { prize: chest(120), jobs: [['moths', 12, 'Bring 12 moths home in one game', 'one'], ['flowers', 16, 'Pick 16 flowers in one run', 'one'], ['color', 1, 'Finish a coloring picture']] },
    { prize: bow('moon'), jobs: [['moths', 24, 'Bring 24 moths home'], ['jump', 25, 'Jump 25 times'], ['color', 2, 'Finish 2 coloring pictures']] },
    { prize: chest(150), jobs: [['moths', 32, 'Bring 32 moths home'], ['flowers', 100, 'Pick 100 flowers'], ['jump', 40, 'Jump 40 times']] },
    { prize: { kind: 'shoes', id: 'moon' }, jobs: [['moths', 12, 'Bring 12 moths home in one game', 'one'], ['color', 2, 'Finish 2 coloring pictures'], ['flowers', 18, 'Pick 18 flowers in one run', 'one']] },
    { prize: color(3), jobs: [['moths', 40, 'Bring 40 moths home'], ['jump', 60, 'Jump 60 times'], ['color', 2, 'Finish 2 coloring pictures']] },
    { prize: power('glow'), jobs: [['moths', 48, 'Bring 48 moths home'], ['flowers', 24, 'Pick 24 flowers in one run', 'one'], ['jump', 30, 'Jump 30 times']] },
    { prize: chest(300), jobs: [['moths', 56, 'Bring 56 moths home'], ['flowers', 18, 'Pick 18 flowers in one run', 'one'], ['color', 3, 'Finish 3 coloring pictures']] },
    { prize: { kind: 'party', id: 'moon', name: 'Moon Party and crown' }, jobs: [['moths', 64, 'Bring 64 moths home'], ['jump', 80, 'Jump 80 times'], ['color', 3, 'Finish 3 coloring pictures']] }
  ];
  const PATH = [W1, W2, W3], LAST = PATH.length * STEPS;
  /** The shop. Prices are a first guess, to tune once we see how fast she earns. */
  const SHOP = [{ id: 'bow', kind: 'bow', price: 60 }, { id: 'shoes', kind: 'shoes', price: 120 }, { id: 'lady', kind: 'dress', price: 400 }, { id: 'cat', kind: 'dress', price: 800 }];
  /** What a stronger power-up costs, each one more than the last. */
  const POWER = [50, 100, 200, 400, 800];

  const whole = (n) => Math.max(0, Math.min(1e9, Math.floor(Number(n)) || 0));
  function state(ex) {
    const s = ex.stars && typeof ex.stars === 'object' ? ex.stars : (ex.stars = {});
    s.step = Math.min(LAST, whole(s.step));
    if (!Array.isArray(s.have) || s.have.length !== JOBS) s.have = [0, 0, 0];
    s.have = s.have.map(whole);
    if (!s.best || typeof s.best !== 'object') s.best = {};
    return s;
  }
  const at = (n) => (n >= LAST ? null : PATH[Math.floor(n / STEPS)][n % STEPS]);
  const star = (ex) => 1 + state(ex).step;                                       // 1 at the start, 31 when all is done
  const world = (ex) => Math.min(PATH.length, 1 + Math.floor(state(ex).step / STEPS));
  function jobs(ex) {
    const s = state(ex), a = at(s.step);
    return a ? a.jobs.map((j, i) => ({ what: j[0], goal: j[1], text: j[2], one: j[3] === 'one', have: Math.min(j[1], s.have[i]), done: s.have[i] >= j[1] })) : [];
  }
  /** The path of one world, for the map: which steps are done, which is next, and each prize. */
  function path(ex, w) { const s = state(ex); return PATH[w - 1].map((a, i) => { const n = (w - 1) * STEPS + i; return { step: i + 1, prize: a.prize, done: n < s.step, now: n === s.step }; }); }
  /**
   * Something happened: note(ex, 'flowers', 3). For a whole game's total, note(ex, 'flowers', 14, { one: 1 }) checks only the
   * "in one game" jobs, so call it once at the end beside the normal counting. Returns what to celebrate, in order.
   */
  function note(ex, what, n, opts) {
    const s = state(ex), a = at(s.step), one = !!(opts && opts.one), out = [];
    n = whole(n == null ? 1 : n);
    if (!a || !n) return out;
    a.jobs.forEach((j, i) => {
      if (j[0] !== what || (j[3] === 'one') !== one || s.have[i] >= j[1]) return;
      s.have[i] = one ? Math.max(s.have[i], Math.min(n, j[1])) : Math.min(j[1], s.have[i] + n);
      if (s.have[i] >= j[1]) out.push({ type: 'job', i, text: j[2] });
    });
    if (a.jobs.every((j, i) => s.have[i] >= j[1])) {
      const w = world(ex), step = s.step % STEPS + 1;
      s.step++; s.have = [0, 0, 0];
      out.push({ type: 'step', world: w, step, star: star(ex), prize: a.prize });
    }
    return out;
  }
  /** Her score for one game: the points she made, times her Star Number, and twice that with the golden butterfly. */
  function score(ex, id, points, golden) {
    const s = state(ex), n = star(ex), total = whole(points) * n * (golden ? 2 : 1), old = whole(s.best[id]);
    if (total > old) s.best[id] = total;
    return { points: whole(points), star: n, golden: !!golden, total, best: Math.max(total, old), record: total > old && old > 0 };
  }
  return { JOBS, STEPS, WORLDS: PATH.length, LAST, SHOP, POWER, state, star, world, jobs, path, note, score };
})();
if (typeof window !== 'undefined') window.HGStars = HGStars;
if (typeof module !== 'undefined') module.exports = HGStars;
