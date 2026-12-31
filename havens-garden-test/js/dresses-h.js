'use strict';
/**
 * Haven really wears the dress she bought: every Haven picture is swapped for the same pose
 * painted in that dress (assets/batch-h/dresses/<dress>/, same names and sizes as haven-v2).
 * Loaded only once she wears one. Until a picture has arrived, the pink dress stays on screen.
 */
(() => {
  const FOLDER = { dressSky: 'ladybug', dressSunny: 'caterpillar' };
  const V2 = /assets\/haven-v2\/((?:runner\/)?[\w-]+\.webp)/;
  const SKIP = /fly-/;                       // the wings pictures have their own art
  const pics = Object.create(null);
  let worn = () => '';
  const base = Assets.get.bind(Assets);
  Assets.get = (key) => {
    const img = base(key), dress = img && FOLDER[worn()];
    if (!dress) return img;
    const m = V2.exec(img.src || '');
    if (!m || SKIP.test(m[1])) return img;
    const url = 'assets/batch-h/dresses/' + dress + '/' + m[1];
    let p = pics[url];
    if (!p) { p = pics[url] = new Image(); p.src = url; }
    return p.complete && p.naturalWidth ? p : img;
  };
  window.HGDresses = { bind: (fn) => { worn = fn; }, has: (id) => !!FOLDER[id] };
})();
