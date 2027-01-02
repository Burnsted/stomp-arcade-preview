'use strict';
/**
 * Batch P: hats and shoes that Haven really wears.
 * One hook on the game's drawing: each time a picture of Haven is drawn, the shoes she wears go over her red shoes and the
 * hat goes on her hair. So they show in every game, in all three worlds and with every dress.
 * ex.wornHat / ex.wornShoes hold the Shop ids. Pictures: assets/batch-p/wear/, loaded only when worn.
 */
(() => {
  const ROOT = 'assets/batch-p/wear/';
  /** picture: [hair middle x, hair top y, hair width, tilt, shoes box x, y, w, h], as parts of the picture */
  const RUN01 = [0.5156, 0.2875, 0.2227, 0, 0.3477, 0.8, 0.3398, 0.2];
  const POSE = {"home-stand":[0.486,0.0012,0.6154,0,0.1678,0.8512,0.6608,0.1488],"color-crayon":[0.4901,0.0012,0.3478,0,0.3142,0.8512,0.3715,0.1488],"night-lantern":[0.4927,0.0012,0.3212,0,0.3285,0.8512,0.3449,0.1488],"title-wave":[0.489,0.0012,0.386,0,0.2917,0.8524,0.4167,0.1476],"walk-1":[0.5669,0.0024,0.3996,6,0.1803,0.8073,0.6152,0.1927],"walk-2":[0.5403,0.0024,0.3938,6,0.2582,0.8203,0.4451,0.1797],"walk-3":[0.5201,0.0024,0.3923,6,0.3303,0.8287,0.2974,0.1713],"walk-4":[0.5403,0.0024,0.3938,6,0.2582,0.8203,0.4451,0.1797],"bees":[0.458,0.0012,0.4202,4,0.2395,0.8256,0.521,0.1744],"cheer":[0.4833,0.1829,0.4048,0,0.1524,0.6683,0.3857,0.211],"catch":[0.4588,0.0802,0.2171,12,0.1024,0.7127,0.4744,0.2873],"pick":[0.4856,0.1057,0.2578,-6,0.3058,0.8268,0.4005,0.1732],"plant":[0.3028,0.0049,0.3416,-18,0.3043,0.8366,0.3882,0.1634],"run":[0.4799,0.0012,0.308,6,0.0,0.6866,0.6003,0.3134],"sell":[0.531,0.0012,0.335,0,0.3219,0.839,0.3546,0.161],"water":[0.666,0.0049,0.4151,14,0.2548,0.8476,0.4903,0.1524],"haven-duck":[0.3789,0.2969,0.2344,-14,0.3672,0.8875,0.3047,0.1125],"haven-pick":[0.3789,0.2969,0.2344,-14,0.3672,0.8875,0.3047,0.1125],"haven-jump":[0.5117,0.1719,0.2344,0,0.4336,0.7094,0.25,0.1688],"haven-lean-left":[0.5234,0.2875,0.2188,2,0.4219,0.9062,0.1992,0.0938],"haven-lean-right":[0.5391,0.2875,0.2188,2,0.3984,0.9062,0.2227,0.0938],"haven-run-01":RUN01,"haven-run-02":[0.5312,0.2906,0.2266,4,0.2812,0.8,0.4219,0.2],"haven-run-03":[0.5586,0.2906,0.2266,2,0.2969,0.825,0.4141,0.175],"haven-run-04":[0.5195,0.2938,0.2148,0,0.4219,0.7938,0.1484,0.2062],"haven-run-05":[0.5664,0.2938,0.2344,6,0.3281,0.8188,0.3984,0.1812],"haven-run-06":[0.5156,0.2906,0.2148,0,0.4219,0.8281,0.1953,0.1719],"haven-stumble":[0.4688,0.2938,0.2227,0,0.3984,0.8812,0.2227,0.1188],"haven-front":[0.4812,0.0195,0.5564,0,0.198,0.8384,0.594,0.1458],
    /* Batch U3: at the drying rack, dropping seeds and carrying the basket */
    "haven-seed-pinch":[0.3447,0.0024,0.3665,-9,0.3059,0.8366,0.3898,0.1634],"haven-seed-drop":[0.3447,0.0024,0.3665,-9,0.3043,0.8268,0.3882,0.1732],"haven-basket-walk-1":[0.5112,0.0024,0.4238,5,0.1784,0.8073,0.619,0.1927],"haven-basket-walk-1-empty":[0.5112,0.0024,0.4238,5,0.1784,0.8073,0.619,0.1927],"haven-basket-walk-2":[0.4853,0.0024,0.4139,5,0.2582,0.8203,0.4451,0.1797],"haven-basket-walk-3":[0.4653,0.0024,0.4124,5,0.3303,0.8299,0.2974,0.1701],"haven-basket-walk-4":[0.4835,0.0024,0.4139,5,0.2582,0.8215,0.4451,0.1785],
    /* Batch K wing boost: same rear footing as run-01 (Ted: wear stays on during boost) */
    "haven-boost-multi-1":RUN01,"haven-boost-multi-2":RUN01,"haven-boost-multi-3":RUN01,"haven-boost-multi-4":RUN01,
    "haven-boost-head":[0.5,0.08,0.72,0,0,0,0,0]};
  /** how wide next to her hair, and how far down it sits */
  const HAT = { flowerCrown: ['flower-crown', 1.0, 0.15], starCrown: ['star-crown', 0.66, -0.10], sunHat: ['sun-hat', 1.62, 0.10], beekeeperHat: ['beekeeper-hat', 1.5, 0.40], butterflyClips: ['clip'] };
  const SHOES = { sparkleShoes: 'sparkle', rainBoots: 'rain', leafBoots: 'leaf', moonSlippers: 'moon' };
  const SRC = /assets\/(?:haven-v2|batch-[hp]\/dresses\/[\w-]+|batch-k\/boost|character|runner|seed-steps-i)\/(?:runner\/)?([\w-]+)\.(?:webp|png)/;
  const pics = Object.create(null);
  let extras = () => null, busy = false;
  const pic = (name) => { let p = pics[name]; if (!p) { p = pics[name] = new Image(); p.src = ROOT + name + '.webp'; } return p.complete && p.naturalWidth ? p : null; };
  const pose = (img) => { if (img.hgPose === undefined) { const m = img.src && SRC.exec(img.src); img.hgPose = (m && POSE[m[1]] && m[1]) || ''; } return img.hgPose; };
  /** Draw hat and shoes for a picture of Haven that fills x, y, w, h. */
  function dress(cx, name, x, y, w, h) {
    const ex = extras(), q = POSE[name]; if (!ex || !q) return;
    const s = SHOES[ex.wornShoes], t = HAT[ex.wornHat];
    // Boost flap frames share run-01 shoe art (no separate boost shoe plates)
    const shoePose = /^haven-boost-multi-\d$/.test(name) ? 'haven-run-01' : name;
    if (s && q[6] > 0) { const p = pic(s + '/' + shoePose); if (p) cx.drawImage(p, x + q[4] * w, y + q[5] * h, q[6] * w, q[7] * h); }
    if (!t) return;
    const hw = q[2] * w;
    cx.save(); cx.translate(x + q[0] * w, y + q[1] * h); cx.rotate(q[3] * Math.PI / 180);
    if (t[0] === 'clip') [['clip-left', -0.43], ['clip-right', 0.43]].forEach(([n, o]) => { const p = pic(n); if (p) { const a = hw * 0.34, b = a * p.naturalHeight / p.naturalWidth; cx.drawImage(p, o * hw - a / 2, hw * 0.20 - b / 2, a, b); } });
    else { const p = pic(t[0]); if (p) { const a = hw * t[1], b = a * p.naturalHeight / p.naturalWidth; cx.drawImage(p, -a / 2, t[2] * hw - b / 2, a, b); } }
    cx.restore();
  }
  function hook(cx) {
    const draw = cx.drawImage.bind(cx);
    cx.drawImage = function (img, a, b, c, d, e, f, g, h) {
      const n = arguments.length; draw.apply(null, arguments);
      if (busy || !img || !img.src) return;
      const name = pose(img); if (!name) return;
      busy = true;
      try {
        const W = img.naturalWidth, H = img.naturalHeight;
        if (n === 3) dress(cx, name, a, b, W, H);
        else if (n === 5) dress(cx, name, a, b, c, d);
        else if (n === 9 && c > W * 0.6 && d > H * 0.6) { const kx = g / c, ky = h / d; dress(cx, name, e - a * kx, f - b * ky, W * kx, H * ky); }
      } finally { busy = false; }
    };
  }
  window.HGWear = { hook, bind: (fn) => { extras = fn; }, has: (id) => !!(HAT[id] || SHOES[id]) };

  /* Shop: buy once. Hats NEVER auto-equip (Ted 242) — only Wear / Take off. Shoes may still go on at buy. */
  const SLOT = { hat: 'wornHat', shoes: 'wornShoes' }, C = window.HGShopCatalog;
  function migrateHatOff(ex) {
    if (!ex || typeof ex !== 'object') return ex;
    if (ex.hatWearMigrated) return ex;
    // One-time: any auto-equipped hat comes off; ownership stays.
    if (ex.wornHat) ex.wornHat = '';
    ex.hatWearMigrated = 1;
    return ex;
  }
  if (C) {
    const buy = C.purchase, status = C.status, migrate = C.migrate;
    if (typeof migrate === 'function') {
      C.migrate = function (ex) {
        const out = migrate(ex);
        return migrateHatOff(out || ex);
      };
    }
    C.purchase = function (ex, id) {
      migrateHatOff(ex);
      const it = C.item(id), k = it && SLOT[it.kind];
      if (!k) return buy(ex, id);
      if (!(ex.owned && ex.owned[it.id])) {
        const r = buy(ex, id);
        // Shoes: keep prior auto-wear. Hats: stay owned-only until she taps Wear.
        if (r && r.bought && it.kind === 'shoes') ex[k] = it.id;
        return r;
      }
      const on = ex[k] !== it.id;
      ex[k] = on ? it.id : '';
      if (it.kind === 'hat') {
        return { ok: 1, flash: on ? 'Wear' : 'Take off', worn: 1 };
      }
      return { ok: 1, flash: on ? 'Wearing!' : 'Yours!', worn: 1 };
    };
    C.status = function (ex, it) {
      migrateHatOff(ex);
      const st = status(ex, it);
      return st.state === 'owned' && it && SLOT[it.kind] && ex && ex[SLOT[it.kind]] === it.id ? { state: 'wearing' } : st;
    };
  }
  window.HGWear = Object.assign(window.HGWear || {}, { migrateHatOff });
  window.addEventListener('load', () => {
    if (typeof cx !== 'undefined' && typeof EX === 'function') {
      extras = () => { const e = EX(); migrateHatOff(e); return e; };
      hook(cx);
    }
  });
})();
