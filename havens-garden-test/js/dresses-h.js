'use strict';
/**
 * Haven really wears the dress she bought: every Haven picture is swapped for the same pose
 * painted in that dress (assets/batch-h/dresses/<dress>/, same names and sizes as haven-v2).
 * Loaded only once she wears one. Until a picture has arrived, the pink dress stays on screen.
 */
(() => {
  const H = 'assets/batch-h/dresses/', P = 'assets/batch-p/dresses/';
  const FOLDER = { dressSky: H + 'ladybug', dressSunny: H + 'caterpillar', leaf: P + 'leaf', star: P + 'star',
    dressHoneybee: P + 'honeybee', dressKite: P + 'paper-kite', dressOrchid: P + 'orchid', dressMoth: P + 'moth-wing', dressLily: P + 'water-lily', dressMoon: P + 'moonlight-party' };
  /** Where the dress is in each picture (middle and size), so the butterflies and stars of leaf and star stay around it. */
  const AT = {'bees.webp':[0.475,0.499,0.313],'catch.webp':[0.355,0.552,0.294],'cheer.webp':[0.495,0.562,0.218],'color-crayon.webp':[0.5,0.474,0.292],'home-stand.webp':[0.5,0.474,0.292],'night-lantern.webp':[0.502,0.474,0.292],'pick.webp':[0.46,0.582,0.25],'plant.webp':[0.582,0.488,0.321],'run.webp':[0.316,0.51,0.325],'sell.webp':[0.428,0.511,0.298],'title-wave.webp':[0.501,0.474,0.292],'walk-1.webp':[0.559,0.534,0.278],'walk-2.webp':[0.536,0.527,0.275],'walk-3.webp':[0.512,0.527,0.275],'walk-4.webp':[0.536,0.527,0.275],'water.webp':[0.473,0.502,0.253],'runner/haven-duck.webp':[0.555,0.692,0.26],'runner/haven-jump.webp':[0.51,0.559,0.241],'runner/haven-lean-left.webp':[0.525,0.644,0.214],'runner/haven-lean-right.webp':[0.516,0.659,0.213],'runner/haven-pick.webp':[0.555,0.692,0.26],'runner/haven-run-01.webp':[0.525,0.652,0.22],'runner/haven-run-02.webp':[0.482,0.664,0.227],'runner/haven-run-03.webp':[0.496,0.669,0.23],'runner/haven-run-04.webp':[0.521,0.634,0.205],'runner/haven-run-05.webp':[0.504,0.683,0.227],'runner/haven-run-06.webp':[0.521,0.609,0.189],'runner/haven-stumble.webp':[0.492,0.659,0.214]};
  const V2 = /assets\/haven-v2\/((?:runner\/)?[\w-]+\.webp)/;
  const OWN = /assets\/(?:levels-e\/((?:cheer|catch)\.webp)|(?:seed-steps-i|batch-k\/boost)\/(haven-(?:seed-pinch|basket-walk-[1-4]|boost-multi-[1-4])\.webp))/;
  const SKIP = /fly-/;                       // the wings pictures have their own art
  const pics = Object.create(null);
  let worn = () => '';
  const base = Assets.get.bind(Assets);
  Assets.get = (key) => {
    const id = worn(); if (id !== warmed) { warmed = id; if (FOLDER[id]) warm(id); }
    const img = base(key), dress = img && FOLDER[id];
    if (!dress) return img;
    const m = V2.exec(img.src || '');
    if (!m) return dressed(img);              // carrying the seed basket, and the butterfly wings
    if (SKIP.test(m[1])) return img;
    return picture(worn(), m[1]) || img;
  };
  let warmed = '';
  /** Ask for her usual pictures as soon as a dress goes on, so no game opens with a blink of pink. */
  function warm(id) {
    const run = ['run-01', 'run-02', 'run-03', 'run-04', 'run-05', 'run-06', 'jump', 'lean-left', 'lean-right'].map((n) => 'runner/haven-' + n + '.webp');
    setTimeout(() => { if (worn() === id) Object.keys(AT).filter((n) => !/^runner/.test(n)).concat(run).forEach((n) => picture(id, n)); }, 600);
    setTimeout(() => { if (worn() === id) [1, 2, 3, 4].forEach((i) => { own(id, 'haven-boost-multi-' + i + '.webp'); own(id, 'haven-basket-walk-' + i + '.webp'); }); }, 2500);
  }
  function own(id, name) {
    const url = 'assets/batch-w/dresses/' + FOLDER[id].split('/').pop() + '/' + name;
    let p = pics[url]; if (!p) { p = pics[url] = new Image(); p.src = url; }
    return p;
  }
  /** Haven in this dress, by the name of her picture ('home-stand.webp', 'runner/haven-run-01.webp'), or null while it loads. */
  function picture(id, name) {
    if (!FOLDER[id]) return null;
    // the jump was redrawn after the first two dresses were painted
    const url = (name === 'cheer.webp' ? FOLDER[id].replace(H, P) : FOLDER[id]) + '/' + name;
    let p = pics[url];
    if (!p) { p = pics[url] = new Image(); p.src = url; const d = AT[name]; if (d) p.dress = { x: d[0], y: d[1], r: d[2] }; }
    return p.complete && p.naturalWidth ? p : null;
  }
  /** Batch W: the drying rack, the seed basket, the butterfly wings and the finish cards use their own pictures of Haven. Gives the same picture in the dress she wears, or img. */
  function dressed(img) {
    const id = img && FOLDER[worn()] ? worn() : ''; if (!id) return img;
    const m = OWN.exec(img.src || ''); if (!m) return img;
    if (m[2]) {
      const p = own(id, m[2]);
      return p.complete && p.naturalWidth ? p : img;
    }
    const p = picture(id, m[1]); if (!p) return img;
    if (m[1] === 'cheer.webp') return p;
    if (!img.naturalWidth) return img;
    if (!p.card) {                            // the net picture on the cards is cut to her own width
      const c = p.card = document.createElement('canvas'), k = img.naturalHeight / p.naturalHeight;
      c.width = c.naturalWidth = img.naturalWidth; c.height = c.naturalHeight = img.naturalHeight;
      c.getContext('2d').drawImage(p, 0, 0, p.naturalWidth * k, p.naturalHeight * k);
    }
    return p.card;
  }
  window.HGDresses = { bind: (fn) => { worn = fn; }, has: (id) => !!FOLDER[id], picture, dressed };
})();
