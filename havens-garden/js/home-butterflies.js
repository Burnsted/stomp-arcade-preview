'use strict';
/**
 * The butterflies that live in Haven's greenhouse. She catches them in the field, carries
 * them home and lets them go; they stay, and drift from flower to flower.
 */
const HGHomeButterflies = (() => {
  const MOST = 8;                 // more than this and the flowers are hard to see
  let flies = [];
  const kitOf = (id) => (HGField.KINDS.find((k) => k.id === id) || HGField.KINDS[0]).kit;

  function make(id, x, y) {
    return { id, x, y, tx: x, ty: y, vx: 0, vy: 0, rest: 0, ph: Math.random() * 6, flap: Math.random() * 6, tilt: 0 };
  }
  /** Bring the scene in line with the saved list, for example after a reload. */
  function sync(ids, W, H) {
    ids = ids.slice(-MOST);
    if (flies.length === ids.length && flies.every((f, i) => f.id === ids[i])) return;
    flies = ids.map((id) => make(id, W * (0.15 + Math.random() * 0.7), H * (0.25 + Math.random() * 0.3)));
  }
  /** One flies up out of her basket. */
  function release(ex, id, x, y) {
    ex.homeFlies = (ex.homeFlies || []).concat(id).slice(-MOST);
    const f = make(id, x, y);
    f.fresh = 1.6; f.ty = y - 120; f.tx = x + (Math.random() - 0.5) * 160;
    flies = flies.concat(f).slice(-MOST);
  }
  function update(dt, perches, W, H) {
    flies.forEach((f) => {
      f.ph += dt; f.fresh = Math.max(0, (f.fresh || 0) - dt);
      if (f.rest > 0) { f.rest -= dt; f.flap += dt * 3; f.tilt *= Math.exp(-dt * 5); if (f.rest <= 0) next(f, perches, W, H); return; }
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1, sp = (f.fresh > 0 ? 130 : 58) * Math.min(1, d / 50 + 0.2);
      const wob = Math.sin(f.ph * 2.1) * 0.8;
      f.vx += ((dx / d - dy / d * wob) * sp - f.vx) * (1 - Math.exp(-dt * 3));
      f.vy += ((dy / d + dx / d * wob * 0.6) * sp - f.vy) * (1 - Math.exp(-dt * 3));
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.flap += dt * 11; f.tilt += (Math.max(-1, Math.min(1, f.vx / 80)) * 0.4 - f.tilt) * (1 - Math.exp(-dt * 5));
      if (d < 10) { if (f.perch) { f.rest = 2 + Math.random() * 4; f.vx = f.vy = 0; } else next(f, perches, W, H); }
    });
  }
  function next(f, perches, W, H) {
    const p = perches.length && Math.random() < 0.7 ? perches[(Math.random() * perches.length) | 0] : null;
    f.perch = !!p;
    f.tx = p ? p.x + (Math.random() - 0.5) * 16 : W * (0.1 + Math.random() * 0.8);
    f.ty = p ? p.y : H * (0.24 + Math.random() * 0.3);
  }
  function draw(cx, A, span) { flies.forEach((f) => HGField.drawButterfly(cx, A, kitOf(f.id), f.x, f.y, span, f.flap, f.tilt)); }

  return { MOST, sync, release, update, draw, kitOf, get count() { return flies.length; } };
})();
if (typeof window !== 'undefined') window.HGHomeButterflies = HGHomeButterflies;
