'use strict';
/**
 * Batch R3: what she buys for her garden really shows.
 *  - Home decorations stand in free grass on Home (first page, then the More page).
 *  - Her pet waits on Home too, and beside Haven on the maps of worlds 2 and 3.
 * Pictures: the Shop's own painted art, nothing new. Spots are found around the tiles, signs and arrows, so nothing is
 * ever covered, and nothing here can be tapped. A tap on a bought thing in the Shop puts it away or back; it stays hers.
 * Save: ex.homeSpots (list of decoration ids), ex.pet (one id). Older saves: everything she already bought is put out once.
 */
(() => {
  const C = window.HGShopCatalog; if (!C || C.keepsakes) return;
  C.keepsakes = 1;
  const pics = Object.create(null);
  const pic = (id) => {
    const it = C.item(id); if (!it) return null;
    const p = pics[id] || (pics[id] = Object.assign(new Image(), { src: C.artUrl(it, true) }));
    return p.complete && p.naturalWidth ? p : null;
  };
  const mine = (ex, id) => !!(ex && ex.owned && ex.owned[id]);
  const kindOf = (id) => { const it = C.item(id); return it ? it.kind : ''; };

  function tidy(ex) {
    if (!ex) return;
    if (!Array.isArray(ex.homeSpots)) ex.homeSpots = C.all().filter((it) => it.kind === 'decor' && mine(ex, it.id)).map((it) => it.id);
    if (typeof ex.pet !== 'string') { const all = C.all().filter((it) => it.kind === 'buddy' && mine(ex, it.id)); ex.pet = all.length ? all[all.length - 1].id : ''; }
  }

  /* ---- Shop: bought once, then a tap puts it away or back ---- */
  const buy = C.purchase, status = C.status;
  const out = (ex, it) => it.kind === 'decor' ? ex.homeSpots.indexOf(it.id) >= 0 : ex.pet === it.id;
  C.purchase = function (ex, id) {
    const it = C.item(id);
    if (!it || (it.kind !== 'decor' && it.kind !== 'buddy')) return buy(ex, id);
    tidy(ex);
    if (!mine(ex, it.id)) {
      const r = buy(ex, id);
      if (r && r.bought) { if (it.kind === 'buddy') ex.pet = it.id; else if (!out(ex, it)) ex.homeSpots.push(it.id); }
      return r;
    }
    const show = !out(ex, it);
    if (it.kind === 'buddy') ex.pet = show ? it.id : '';
    else ex.homeSpots = ex.homeSpots.filter((q) => q !== it.id).concat(show ? [it.id] : []);
    return { ok: 1, flash: show ? (it.kind === 'buddy' ? 'With you!' : 'On Home!') : 'Put away', worn: 1 };
  };
  C.status = function (ex, it) {
    const st = status(ex, it);
    if (st.state === 'owned' && it && (it.kind === 'decor' || it.kind === 'buddy') && ex) { tidy(ex); if (out(ex, it)) return { state: 'wearing' }; }
    return st;
  };

  /* ---- free grass on Home ---- */
  const pad = (r, n) => ({ x: r.x - n, y: r.y - n, w: r.w + n * 2, h: r.h + n * 2 });
  function blocks(H, nav, chrome) {
    const list = [];
    nav.forEach((r) => {                                   // a tile is a round picture with its name sign under it
      const rr = (Math.min(r.w, r.h) - 16) / 2, sign = r.h * (r.next ? 0.17 : 0.24);
      const top = r.next ? Math.max(18, rr * 0.22) : 6, ring = (r.h - top - sign) / 2;
      list.push({ cx: r.x + r.w / 2, cy: r.y + top + ring, r: Math.min(rr, ring) + 12 });
      list.push({ x: r.x - 4, y: r.y + r.h - sign - 8, w: r.w + 8, h: sign + 14 });
      if (r.next) { const w = Math.min(r.w, ring * 2) * 0.95; list.push({ x: r.x + r.w / 2 - w / 2, y: r.y - 14, w, h: top + 44 }); }
    });
    ['more', 'back', 'worlds', 'share', 'coins'].forEach((k) => { if (chrome[k]) list.push(pad(chrome[k], 10)); });
    return list;
  }
  const hits = (b, q) => q.r
    ? Math.hypot(Math.max(b.x, Math.min(q.cx, b.x + b.w)) - q.cx, Math.max(b.y, Math.min(q.cy, b.y + b.h)) - q.cy) < q.r
    : b.x < q.x + q.w && q.x < b.x + b.w && b.y < q.y + q.h && q.y < b.y + b.h;

  /** Up to `want` square spots, as big as the free grass allows; the same spots every time for one screen. */
  function findSpots(W, H, top, bot, walls, want) {
    let best = { s: 0, list: [] };
    const most = Math.min(150, Math.max(66, Math.min(W, H) * 0.17));
    for (let s = most; s >= 44; s -= 6) {
      const list = [], step = 7;
      while (list.length < want) {
        let pick = null;
        for (let y = bot - s; y >= top; y -= step) for (let x = 6; x <= W - 6 - s; x += step) {
          const b = { x, y, w: s, h: s };
          if (walls.some((q) => hits(b, q)) || list.some((q) => hits(pad(b, 6), q))) continue;
          const apart = list.length ? Math.min.apply(null, list.map((q) => Math.hypot(q.x - x, q.y - y))) : 0;
          const score = Math.min(apart, W * 0.5) + y * 0.25 - Math.abs(x + s / 2 - W / 2) * 0.02;
          if (!pick || score > pick.score) pick = { x, y, w: s, h: s, score };
        }
        if (!pick) break;
        list.push(pick);
      }
      if (list.length > best.list.length) best = { s, list };
      if (best.list.length >= want) break;
    }
    return best.list;
  }

  const memo = Object.create(null);
  function spotsFor(page) {
    const nav = hit.menuPlaces || [], chrome = HavensGarden.getHomeChrome();
    const key = [W, H, page, nav.map((r) => r.id + (r.x | 0) + ',' + (r.y | 0)).join()].join('|');
    if (memo.key !== key || memo.page !== page) {
      const banner = (typeof chromeBannerBottom === 'number' ? chromeBannerBottom : 120) + 6;
      memo.key = key; memo.page = page;
      memo.list = findSpots(W, H, Math.max(banner, H * 0.3), H - 10 - (typeof safeInsetBottom === 'function' ? safeInsetBottom() : 0),
        blocks(H, nav, chrome).concat([{ x: W - 40, y: H - 40, w: 40, h: 40 }]), 5);
    }
    return memo.list;
  }
  const room = { 1: 5, 2: 5 };                             // how many fit on each page, learned when it is drawn

  function stand(c, id, b, t) {
    const p = pic(id); if (!p) return;
    const k = Math.min(b.w / p.naturalWidth, b.h / p.naturalHeight), w = p.naturalWidth * k, h = p.naturalHeight * k;
    const x = b.x + b.w / 2, y = b.y + b.h;
    c.save();
    c.fillStyle = 'rgba(38,70,26,0.20)'; c.beginPath(); c.ellipse(x, y - h * 0.03, w * 0.42, h * 0.055, 0, 0, 7); c.fill();
    if (t != null) { c.translate(x, y); c.scale(1, 1 + Math.sin(t * 2.4) * 0.018); c.translate(-x, -y); }   // her pet breathes
    c.drawImage(p, x - w / 2, y - h, w, h);
    c.restore();
  }

  function drawOnHome() {
    const ex = EX(); tidy(ex);
    const page = homePage === 2 ? 2 : 1, spots = spotsFor(page), pet = ex.pet && mine(ex, ex.pet) ? ex.pet : '';
    room[page] = spots.length;
    const decor = ex.homeSpots.filter((id) => mine(ex, id) && kindOf(id) === 'decor');
    const first = Math.max(0, room[1] - (pet ? 1 : 0));    // page one: her pet and the first decorations; the rest on More
    const show = page === 1 ? decor.slice(0, first) : decor.slice(first);
    const all = (page === 1 && pet ? [pet] : []).concat(show).slice(0, spots.length);
    all.map((id, i) => [id, spots[i]]).sort((a, b) => a[1].y - b[1].y)
      .forEach(([id, b]) => stand(cx, id, b, id === pet ? performance.now() / 1000 : null));
    C.homeShown = all.map((id, i) => ({ id, x: spots[i].x, y: spots[i].y, w: spots[i].w, h: spots[i].h }));
  }

  /* ---- beside Haven on the maps of worlds 2 and 3 ---- */
  function petOnMap(world) {
    if (!world || !world.draw) return;
    const draw = world.draw;
    world.draw = function (c) {
      const ex = EX(), pet = ex && ex.pet && mine(ex, ex.pet) ? ex.pet : '';
      if (!pet || world.peek().mode !== 'map') return draw(c);
      // where Haven stands right now: her own picture, or the dress she wears
      let box = null; const was = c.drawImage, own = Object.prototype.hasOwnProperty.call(c, 'drawImage');
      const D = window.HGDress, wear = D && D.draw;
      c.drawImage = function (img, x, y, w, h) {
        was.apply(c, arguments);
        if (!box && arguments.length === 5 && img && img.src && /haven/.test(img.src.split('/').pop()) && h > w * 2) box = { x, y, w, h };
      };
      if (wear) D.draw = function (c2, id, x, y, tall) { const was0 = box; box = box || { x, y, w: tall * 0.37, h: tall }; const ok = wear.apply(D, arguments); if (!ok) box = was0; return ok; };
      try { draw(c); } finally { if (own) c.drawImage = was; else delete c.drawImage; if (wear) D.draw = wear; }
      C.mapHaven = box; C.mapPet = null;
      if (!box) return;
      const s = box.h * 0.27, x = Math.max(4, box.x + box.w * 0.78), y = box.y + box.h - s * 0.94;
      C.mapPet = { x, y, w: s, h: s };
      stand(c, pet, C.mapPet, performance.now() / 1000);
    };
  }

  window.addEventListener('load', () => {
    if (typeof drawMenu === 'function') {
      const menu = drawMenu;
      window.drawMenu = function () { const r = menu.apply(this, arguments); try { drawOnHome(); } catch (e) { if (!C.keepErr) { C.keepErr = String(e); console.error('keepsakes', e); } } return r; };
    }
    petOnMap(window.HGWorld2); petOnMap(window.HGWorld3);
  });
})();
