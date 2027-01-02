'use strict';
/**
 * Haven's Garden — Boutique shelves + Dress Path (Concept 1).
 * Painted Franz assets only. Leaf tags, native-aspect shelf planks, big price tags,
 * clear Dress Path, dressing-room Haven preview (≥30% height, side on tablet).
 */
const HGBoutique = (() => {
  const ROOT = 'assets/franz-bs/shop/';
  const BADGE_ROOT = 'assets/franz-bs/badges/';
  const imgs = Object.create(null);
  let host = null;
  let cat = 'dresses';
  let scrollY = 0;
  let scrollMax = 0;
  let pathScrollX = 0;
  let pathScrollMax = 0;
  let hits = [], shelf = null; // shelf: goods band — ignore presses scrolled out of sight
  let flash = '';
  let flashT = 0;
  let celeb = 0;

  const CREAM = '#FFF8E7';

  function bind(h) { host = h; return HGBoutique; }

  function load(name, root) {
    if (!name) return null;
    const key = (root || ROOT) + name;
    let im = imgs[key];
    if (im) return im.complete && im.naturalWidth ? im : null;
    im = imgs[key] = new Image();
    im.decoding = 'async';
    const base = root || ROOT;
    const preferPng = /haven-kit\//.test(base);
    im.onerror = function () {
      if (im.dataset && im.dataset.fb) return;
      try { im.dataset.fb = '1'; } catch (e) {}
      im.src = base + name + (preferPng ? '.webp' : '.png');
    };
    im.src = base + name + (preferPng ? '.png' : '.webp');
    return null;
  }

  /** Soft leaf-tab tints — keep green leaf shape, per-category warmth (Ted color pass). */
  const LEAF_TINT = {
    dresses: '#FFB09A',
    shoes: '#7EB8FF',
    tools: '#FFD45A',
    pets: '#C69EF0',
    decor: '#8CDC9E'
  };
  const leafTintCache = Object.create(null);

  function tintedLeaf(catId) {
    const tint = LEAF_TINT[catId] || '#9CCC7A';
    const im = load('shop-category-leaf');
    if (!im) return null;
    let c = leafTintCache[catId];
    if (c && c._w === im.naturalWidth) return c;
    c = document.createElement('canvas');
    c.width = im.naturalWidth || 128;
    c.height = im.naturalHeight || 96;
    c._w = im.naturalWidth;
    const ox = c.getContext('2d');
    ox.drawImage(im, 0, 0, c.width, c.height);
    ox.globalCompositeOperation = 'source-atop';
    ox.globalAlpha = 0.62;
    ox.fillStyle = tint;
    ox.fillRect(0, 0, c.width, c.height);
    leafTintCache[catId] = c;
    return c;
  }

  function warm() {
    [
      'shop-interior-background', 'shop-shelf-plank', 'shop-dress-path-tag',
      'shop-path-arrow', 'shop-lock', 'shop-price-tag', 'shop-category-leaf',
      'shop-more-to-come-leaf', 'shop-world-havens-garden',
      'shop-world-butterfly-glasshouse', 'shop-world-moonlily-pond',
      'shop-flower-wreath', 'shop-orchid-pots'
    ].forEach((n) => load(n));
    load('badge-18-check-rosette', BADGE_ROOT);
    // Haven-kit pots for shelf-end color (Franz painted)
    ['pot-bloom', 'pot-leafy', 'pot-sprout'].forEach((n) => load(n, 'assets/haven-kit/pots/'));
    if (window.HGShopCatalog) {
      HGShopCatalog.all().forEach((it) => { if (it.art) load(it.art); });
    }
  }

  function drawImg(cx, name, x, y, w, h, root) {
    const im = load(name, root);
    if (!im) return false;
    cx.drawImage(im, x, y, w, h);
    return true;
  }

  /** Whole picture inside the box, in its own shape (never squashed). */
  function drawFit(cx, name, x, y, w, h) {
    const im = load(name);
    if (!im) return false;
    const k = Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    cx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    return true;
  }

  function creamText(str, x, y, opt) {
    const o = Object.assign({
      color: CREAM,
      align: 'center'
    }, opt || {});
    if (!host || !host.cx) {
      if (host && host.text) host.text(str, x, y, Object.assign({ halo: 3, haloColor: 'rgba(28,16,8,0.9)' }, o));
      return;
    }
    const cx = host.cx;
    let font = o.font || '800 16px Fredoka, system-ui, sans-serif';
    cx.font = font;
    let px = parseFloat(String(font).replace(/^.*?(\d+(?:\.\d+)?)px.*$/, '$1')) || 16;
    if (o.fit) {
      while (px > 11 && cx.measureText(str).width > o.fit) {
        px -= 1;
        font = font.replace(/[\d.]+px/, px + 'px');
        cx.font = font;
      }
    }
    const halo = o.halo != null ? o.halo : Math.max(2, Math.min(3.5, px * 0.18));
    cx.textAlign = o.align || 'center';
    cx.textBaseline = 'alphabetic';
    cx.lineJoin = 'round';
    cx.miterLimit = 2;
    // Thin readable outline: offset fills stay cream-forward; strokeText at these sizes reads as dark mush
    if (halo > 0) {
      const r = Math.max(0.75, Math.min(2.2, halo));
      cx.fillStyle = o.haloColor || 'rgba(28,16,8,0.88)';
      const ring = [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r], [r, -r], [-r, r], [r, r]];
      for (let i = 0; i < ring.length; i++) cx.fillText(str, x + ring[i][0], y + ring[i][1]);
    }
    cx.fillStyle = o.color || CREAM;
    cx.fillText(str, x, y);
  }

  function open() {
    warm();
    cat = 'dresses';
    scrollY = 0;
    scrollMax = 0;
    pathScrollX = 0;
    pathScrollMax = 0;
    flash = '';
    flashT = 0;
    celeb = 0;
    if (window.HGShopCatalog && host) HGShopCatalog.migrate(host.ex());
  }

  function view() {
    return host && host.view ? host.view() : { W: 390, H: 844, padT: 24, padB: 24 };
  }

  function leafTag(cx, label, x, y, w, h, on, phone, catId) {
    const s = on ? 1.16 : 1;
    const dw = w * s, dh = h * s;
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2 - (on ? 4 : 0);
    const tinted = tintedLeaf(catId);
    if (tinted) cx.drawImage(tinted, dx, dy, dw, dh);
    else drawImg(cx, 'shop-category-leaf', dx, dy, dw, dh);
    // Ted 225: leaf labels stay ≥13px phone / ≥16 tablet (readable Pets tab)
    const px = Math.max(phone ? 13 : 16, Math.round(on ? (phone ? 15 : 19) : (phone ? 13 : 16)));
    const short = phone && w < 78
      ? label.replace('Shoes & Hats', 'Shoes').replace('Garden Tools', 'Tools')
        .replace('Pets & Buddies', 'Pets').replace('Decorations', 'Decor')
      : label;
    creamText(short, x + w * 0.52, y + h * 0.58 - (on ? 4 : 0), {
      font: '800 ' + px + 'px Fredoka, system-ui, sans-serif',
      color: '#FFFCEE',
      halo: 1.05,
      haloColor: 'rgba(18,48,14,0.78)',
      fit: w * 0.92
    });
  }

  /** Franz price tag is 280×147 — keep native aspect, ≥56px wide, big numbers. */
  function priceTag(cx, cost, x, y, minW) {
    const im = load('shop-price-tag');
    const aspect = im ? (im.naturalWidth / Math.max(1, im.naturalHeight)) : (280 / 147);
    const w = Math.max(56, minW || 56);
    const h = w / aspect;
    drawImg(cx, 'shop-price-tag', x, y, w, h);
    creamText(String(cost), x + w * 0.58, y + h * 0.64, {
      font: '800 ' + Math.round(Math.max(16, h * 0.42)) + 'px Fredoka, system-ui, sans-serif',
      color: '#2a1a10',
      halo: 0,
      fit: w * 0.5
    });
    return { w, h };
  }

  /** World tag at native aspect (~520×280). Cap to cell so Moonlily / Moon Moth never clip. */
  function worldTag(cx, worldId, cx0, y, maxW) {
    const Wmap = window.HGShopCatalog && HGShopCatalog.WORLD[worldId];
    const art = (Wmap && Wmap.tag) || 'shop-world-havens-garden';
    const im = load(art);
    const aspect = im ? (im.naturalWidth / Math.max(1, im.naturalHeight)) : 1.8;
    const cap = Math.max(64, maxW || 140);
    // Prefer fitting the cell over a hard 100px floor that overruns narrow Pets columns
    const w = Math.min(cap, Math.max(Math.min(96, cap), Math.min(cap, 168)));
    const h = w / aspect;
    drawImg(cx, art, cx0 - w / 2, y, w, h);
    return { w, h };
  }

  /** Shelf plank tiled at near-native aspect (1000×67) — never stretch. */
  function drawShelfBoard(cx, x, y, w) {
    const im = load('shop-shelf-plank');
    if (!im) return 12;
    const aspect = im.naturalWidth / Math.max(1, im.naturalHeight);
    const h = 22;
    const segW = h * aspect;
    cx.save();
    cx.beginPath();
    cx.rect(x, y, w, h + 1);
    cx.clip();
    for (let sx = x; sx < x + w - 0.5; sx += segW - 1) {
      cx.drawImage(im, sx, y, segW, h);
    }
    cx.restore();
    return h;
  }

  function nextBuyableDress(ex) {
    const path = HGShopCatalog.dressPath();
    for (let i = 0; i < path.length; i++) {
      const st = HGShopCatalog.status(ex, path[i]);
      if (st.state === 'buy' || st.state === 'need') return path[i].id;
      if (st.state === 'soon') continue;
    }
    return null;
  }

  function drawItem(cx, it, x, y, cellW, cellH, ex, opts) {
    opts = opts || {};
    const st = HGShopCatalog.status(ex, it);
    // Leave room under the art for name + price inside the cell
    const artS = Math.min(cellW * 0.72, cellH * 0.46);
    const ax = x + (cellW - artS) / 2;
    const ay = y + 2;
    const nextId = opts.nextBuyId;

    cx.save();
    if (st.state === 'locked') cx.globalAlpha = 0.72;
    if (it.id === nextId && (st.state === 'buy' || st.state === 'need')) {
      const g = cx.createRadialGradient(ax + artS / 2, ay + artS / 2, artS * 0.1, ax + artS / 2, ay + artS / 2, artS * 0.62);
      g.addColorStop(0, 'rgba(255, 220, 90, 0.55)');
      g.addColorStop(1, 'rgba(255, 220, 90, 0)');
      cx.fillStyle = g;
      cx.fillRect(ax - 8, ay - 8, artS + 16, artS + 16);
    }
    drawFit(cx, it.art, ax, ay, artS, artS);
    cx.restore();

    // Name + mark sit tight under the art, inside the shelf cell (never behind Haven)
    const nameY = ay + artS + Math.max(14, cellH * 0.09);
    creamText(it.label, x + cellW / 2, nameY, {
      font: '800 ' + Math.round(Math.min(16, Math.max(13, cellW * 0.11))) + 'px Fredoka, system-ui, sans-serif',
      fit: cellW - 6
    });

    const footY = Math.min(y + cellH - 44, nameY + 6);
    // Ted 242/245: hats, shoes, dresses — Wear / Take off only (never silent "on" after buy)
    if ((it.kind === 'hat' || it.kind === 'shoes' || it.kind === 'dress') && (st.state === 'wearing' || st.state === 'owned')) {
      creamText(st.state === 'wearing' ? (it.free ? 'On' : 'Take off') : 'Wear', x + cellW / 2, footY + 18, {
        font: '800 ' + Math.round(Math.min(15, Math.max(12, cellW * 0.12))) + 'px Fredoka, system-ui, sans-serif',
        fit: cellW - 8
      });
    } else if (st.state === 'wearing' || st.state === 'owned') {
      const rs = Math.min(st.state === 'wearing' ? 40 : 34, cellW * 0.34);
      drawImg(cx, 'badge-18-check-rosette', x + (cellW - rs) / 2, footY, rs, rs, BADGE_ROOT);
    } else if (st.state === 'soon') {
      const mw = Math.min(cellW * 0.72, 96);
      const mh = mw * 0.7;
      drawImg(cx, 'shop-more-to-come-leaf', x + (cellW - mw) / 2, footY, mw, mh);
    } else if (st.state === 'locked') {
      const ls = Math.min(30, cellW * 0.24);
      const lh = ls * (160 / 106);
      // Ted 225 clip fix + 224 world gate (|| not bitwise |)
      const tagMax = Math.max(56, cellW - 10);
      const tagY = Math.min(footY, y + cellH - 36);
      drawImg(cx, 'shop-lock', x + cellW - ls - 2, Math.max(ay + 4, ay + artS - lh * 0.9), ls, lh);
      worldTag(cx, it.gate.world || 1, x + cellW / 2, tagY, tagMax);
    } else {
      const tw = Math.max(58, Math.min(80, cellW * 0.58));
      priceTag(cx, it.cost, x + (cellW - tw) / 2, footY, tw);
    }

    hits.push({ id: 'item', itemId: it.id, x, y, w: cellW, h: cellH, state: st.state, go: st.go });
  }

  function drawDressPath(cx, x, y, w, h, ex, phone) {
    const path = HGShopCatalog.dressPath();
    const nextId = nextBuyableDress(ex);
    const tagH = Math.min(h - 2, phone ? 100 : 120);
    const tagW = tagH * (154 / 320);
    drawImg(cx, 'shop-dress-path-tag', x, y + (h - tagH) / 2, tagW, tagH);

    const innerX = x + tagW + 10;
    const innerW = Math.max(80, w - tagW - 14);
    const n = path.length;

    // Size thumbs so ~5–7 fit on screen; full path of 11 scrolls horizontally
    let dressH = Math.max(44, Math.min(phone ? 56 : 78, h * (phone ? 0.40 : 0.48)));
    const gap = phone ? 8 : 12;
    let dressW = dressH * 0.78;
    let arrowW = Math.max(14, Math.min(phone ? 20 : 26, dressH * 0.34));
    // Ted 224: size scroll hints first, then reserve matching gutters so they never cover a dress
    const hintH = Math.max(22, Math.min(phone ? 30 : 36, Math.round(h * 0.26)));
    const hintW = hintH * (180 / 122);
    const edgeGutter = Math.ceil(hintW + (phone ? 10 : 12));
    const trackW = Math.max(60, innerW - edgeGutter * 2);
    const slotW = () => dressW + arrowW + gap;
    while (dressH > 42 && Math.floor((trackW + gap) / Math.max(1, slotW())) < 4) {
      dressH -= 1;
      dressW = dressH * 0.78;
      arrowW = Math.max(14, Math.min(phone ? 20 : 26, dressH * 0.34));
    }
    const arrowH = arrowW * (122 / 180);
    const totalW = n * dressW + Math.max(0, n - 1) * (arrowW + gap);
    pathScrollMax = Math.max(0, Math.ceil(totalW - trackW + 4));
    pathScrollX = Math.max(0, Math.min(pathScrollMax, pathScrollX));

    const dy = y + 4;
    const markBand = Math.max(36, h - dressH - 10);
    const layouts = [];
    const trackX = innerX + edgeGutter;

    cx.save();
    cx.beginPath();
    cx.rect(trackX, y, trackW, h);
    cx.clip();

    let cursor = trackX - pathScrollX;
    path.forEach((it, j) => {
      const cx0 = cursor + dressW / 2;
      const dx = cursor;
      const st = HGShopCatalog.status(ex, it);
      const isNext = it.id === nextId && (st.state === 'buy' || st.state === 'need');
      layouts.push({ it, st, cx0, dx, left: cursor, right: cursor + dressW });

      cx.save();
      if (isNext) {
        const g = cx.createRadialGradient(cx0, dy + dressH / 2, 4, cx0, dy + dressH / 2, dressH * 0.75);
        g.addColorStop(0, 'rgba(255,220,90,0.7)');
        g.addColorStop(1, 'rgba(255,220,90,0)');
        cx.fillStyle = g;
        cx.beginPath();
        cx.arc(cx0, dy + dressH / 2, dressH * 0.68, 0, 7);
        cx.fill();
      }
      if (st.state === 'locked') cx.globalAlpha = 0.65;
      drawFit(cx, it.art, dx, dy, dressW, dressH);
      cx.restore();

      const markY = dy + dressH - 2;
      if (st.state === 'wearing' || st.state === 'owned') {
        // Ted 245: clear Wear / Take off on the dress path (pink stays default until Wear)
        creamText(st.state === 'wearing' ? (it.free ? 'On' : 'Take off') : 'Wear', cx0, Math.min(y + h - 8, markY + 14), {
          font: '800 ' + Math.round(phone ? 11 : 13) + 'px Fredoka, system-ui, sans-serif',
          fit: dressW + 8
        });
      } else if (st.state === 'soon') {
        const mw = Math.min(dressW + 10, phone ? 56 : 70);
        const mh = mw * 0.7;
        drawImg(cx, 'shop-more-to-come-leaf', cx0 - mw / 2, Math.min(y + h - mh - 2, markY), mw, mh);
      } else if (st.state === 'locked') {
        const ls = Math.min(phone ? 20 : 26, dressW * 0.38);
        const lh = ls * (160 / 106);
        drawImg(cx, 'shop-lock', cx0 - ls / 2, markY - lh * 0.25, ls, lh);
      } else if (!it.free) {
        const tw = Math.max(56, Math.min(phone ? 64 : 76, dressW + 14));
        const th = tw / (280 / 147);
        priceTag(cx, it.cost, cx0 - tw / 2, Math.min(y + h - th - 2, markY + 2), tw);
      }

      // Hit only when mostly visible in the dress track (not under scroll arrows)
      if (cx0 >= trackX - 8 && cx0 <= trackX + trackW + 8) {
        hits.push({
          id: 'item', itemId: it.id,
          x: Math.max(trackX, dx - 2), y: dy - 2,
          w: Math.min(dressW + 4, trackX + trackW - Math.max(trackX, dx - 2)),
          h: dressH + Math.min(40, markBand),
          state: st.state, go: st.go
        });
      }

      cursor += dressW;
      if (j < n - 1) {
        drawImg(cx, 'shop-path-arrow', cursor + 3, dy + dressH * 0.35, arrowW, arrowH);
        cursor += arrowW + gap;
      }
    });

    // One world tag per contiguous locked group (same world) — no overlapping Moonlily tags
    const tagY = Math.min(y + h - 42, dy + dressH + 4);
    let gi = 0;
    while (gi < layouts.length) {
      const L0 = layouts[gi];
      if (L0.st.state !== 'locked') { gi += 1; continue; }
      const worldId = (L0.it.gate && L0.it.gate.world) || 1;
      let gj = gi + 1;
      while (gj < layouts.length) {
        const Lj = layouts[gj];
        if (Lj.st.state !== 'locked') break;
        if (((Lj.it.gate && Lj.it.gate.world) || 1) !== worldId) break;
        gj += 1;
      }
      const left = layouts[gi].left;
      const right = layouts[gj - 1].right;
      const mid = (left + right) / 2;
      // One locked dress between two others: its lock is enough, a sign would cover the neighbors
      const tight = right - left < 60 && layouts[gi - 1] && layouts[gj];
      if (!tight && mid > trackX - 20 && mid < trackX + trackW + 20) {
        const groupSpan = right - left;
        const maxW = Math.min(phone ? 110 : 150, Math.max(96, groupSpan + 24));
        worldTag(cx, worldId, mid, tagY, maxW);
      }
      gi = gj;
    }
    cx.restore();

    // Painted path-arrow hints sit in the side gutters (never over a dress)
    const bob = Math.sin((Date.now() / 380)) * 3;
    if (pathScrollMax > 8 && pathScrollX > 3) {
      cx.save();
      cx.translate(innerX + edgeGutter / 2, y + h * 0.42 + bob);
      cx.scale(-1, 1);
      drawImg(cx, 'shop-path-arrow', -hintW / 2, -hintH / 2, hintW, hintH);
      cx.restore();
      hits.push({ id: 'path-nudge', dir: -1, x: innerX, y: y, w: edgeGutter, h: h });
    }
    if (pathScrollMax > 8 && pathScrollX < pathScrollMax - 3) {
      drawImg(cx, 'shop-path-arrow', innerX + innerW - edgeGutter / 2 - hintW / 2, y + h * 0.42 - hintH / 2 + bob, hintW, hintH);
      hits.push({ id: 'path-nudge', dir: 1, x: innerX + innerW - edgeGutter, y: y, w: edgeGutter, h: h });
    }

    // Drag strip for the path row (horizontal scroll)
    hits.push({ id: 'path-drag', x: innerX, y: y, w: innerW, h: h });
  }

  function itemsForCat(ex) {
    if (cat === 'dresses') return [];
    return HGShopCatalog.byCat(cat).filter((it) => HGShopCatalog.isVisibleUpgrade(ex, it));
  }

  /** Tiny painted flower for wallpaper / garland (Franz storybook, no clip-art). */
  function paintTinyFlower(cx, x, y, s, petal, center) {
    cx.save();
    cx.fillStyle = petal;
    for (let p = 0; p < 5; p++) {
      const a = p * Math.PI * 2 / 5;
      cx.beginPath();
      cx.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.42, s * 0.28, a, 0, 7);
      cx.fill();
    }
    cx.fillStyle = center || '#F0D060';
    cx.beginPath();
    cx.arc(x, y, s * 0.28, 0, 7);
    cx.fill();
    cx.restore();
  }

  /** Soft rag rug under Haven — painted oval wash, not a flat rectangle. */
  function drawRagRug(cx, cx0, feetY, havenH) {
    const rw = Math.max(90, havenH * 0.72);
    const rh = Math.max(28, havenH * 0.16);
    const ry = feetY - rh * 0.35;
    cx.save();
    cx.translate(cx0, ry);
    cx.scale(1, 0.55);
    const bands = ['#E07060', '#F0C050', '#5AA8D8', '#7BC46A', '#C888E0'];
    for (let i = bands.length - 1; i >= 0; i--) {
      cx.beginPath();
      cx.ellipse(0, 0, rw * (0.55 + i * 0.09), rh * (1.1 + i * 0.08), 0, 0, 7);
      cx.fillStyle = bands[i];
      cx.globalAlpha = 0.42 + i * 0.04;
      cx.fill();
    }
    cx.globalAlpha = 0.55;
    cx.strokeStyle = 'rgba(80,40,20,0.35)';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.ellipse(0, 0, rw * 0.92, rh * 1.35, 0, 0, 7);
    cx.stroke();
    cx.restore();
  }

  /** Colorful bunting pennants under the awning. */
  function drawBunting(cx, top, W, areaH) {
    const y0 = top + areaH * 0.125;
    const y1 = top + areaH * 0.20;
    const cols = ['#F07060', '#F0C040', '#6CB8E8', '#7BC86A', '#C890E8', '#FF9A60'];
    const n = Math.max(8, Math.round(W / 58));
    cx.save();
    cx.strokeStyle = 'rgba(90,50,30,0.6)';
    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.moveTo(8, y0);
    cx.quadraticCurveTo(W / 2, y1 + 8, W - 8, y0);
    cx.stroke();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = 12 + t * (W - 24);
      const y = y0 + Math.sin(t * Math.PI) * (y1 - y0 + 6);
      const pw = Math.max(16, W * 0.034);
      const ph = Math.max(22, areaH * 0.055);
      cx.beginPath();
      cx.moveTo(x - pw / 2, y);
      cx.lineTo(x + pw / 2, y);
      cx.lineTo(x, y + ph);
      cx.closePath();
      cx.fillStyle = cols[i % cols.length];
      cx.globalAlpha = 0.88;
      cx.fill();
      cx.strokeStyle = 'rgba(60,30,15,0.35)';
      cx.lineWidth = 1;
      cx.stroke();
    }
    cx.restore();
  }

  /**
   * Full-bleed Franz interior + Ted color pass: soft pastel wall, tiny flowers,
   * bunting under the awning, warm golden light. Layout/positions unchanged.
   */
  function drawInterior(cx, top, W, H) {
    const bg = load('shop-interior-background');
    const areaH = Math.max(40, H - top);
    if (!bg) {
      cx.fillStyle = '#5a3a28';
      cx.fillRect(0, top, W, areaH);
    } else {
      cx.drawImage(bg, 0, top, W, areaH);
    }

    // Soft mint/butter wall wash over the brown plank band (keep awning + floor readable)
    const wallTop = top + areaH * 0.16;
    const wallBot = top + areaH * 0.72;
    cx.save();
    cx.beginPath();
    cx.rect(0, wallTop, W, wallBot - wallTop);
    cx.clip();
    // Soften brown wood first, then pastel storybook wash (Ted: not all brown)
    cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = 'rgba(255, 250, 235, 0.58)';
    cx.fillRect(0, wallTop, W, wallBot - wallTop);
    const wash = cx.createLinearGradient(0, wallTop, W * 0.15, wallBot);
    wash.addColorStop(0, 'rgba(155, 220, 190, 0.82)'); // mint
    wash.addColorStop(0.45, 'rgba(255, 228, 145, 0.78)'); // butter
    wash.addColorStop(1, 'rgba(155, 210, 235, 0.74)'); // soft sky
    cx.fillStyle = wash;
    cx.fillRect(0, wallTop, W, wallBot - wallTop);
    // Keep a whisper of Franz wood grain without returning to brown
    if (bg) {
      cx.save();
      cx.globalAlpha = 0.18;
      cx.globalCompositeOperation = 'multiply';
      cx.drawImage(bg, 0, top, W, areaH);
      cx.restore();
    }

    // Subtle painted wallpaper: tiny flowers / leaves
    const petals = ['#F08070', '#F0C050', '#6AAADE', '#7BBB68', '#B888D8', '#E8A050'];
    const n = Math.max(64, Math.round((W * (wallBot - wallTop)) / 7000));
    for (let i = 0; i < n; i++) {
      const u = ((i * 67 + 11) % 97) / 97;
      const v = ((i * 43 + 5) % 89) / 89;
      const x = 10 + u * (W - 20);
      const y = wallTop + 8 + v * (wallBot - wallTop - 16);
      cx.globalAlpha = 0.34 + (i % 3) * 0.05;
      if (i % 4 === 0) {
        cx.fillStyle = '#6AAA68';
        cx.beginPath();
        cx.ellipse(x, y, 7, 3.2, (i % 2 ? 0.6 : -0.5), 0, 7);
        cx.fill();
      } else {
        paintTinyFlower(cx, x, y, 5 + (i % 3), petals[i % petals.length], '#F2D060');
      }
    }
    cx.restore();

    drawBunting(cx, top, W, areaH);

    // Small hanging plant under awning (reuse Franz wreath)
    const wreath = load('shop-flower-wreath');
    if (wreath) {
      const ws = Math.min(64, Math.max(40, W * 0.06));
      cx.save();
      cx.globalAlpha = 0.95;
      cx.drawImage(wreath, W * 0.06, top + areaH * 0.17, ws, ws);
      cx.drawImage(wreath, W * 0.88 - ws * 0.2, top + areaH * 0.175, ws * 0.9, ws * 0.9);
      cx.restore();
    }

    // Warm golden light
    const glow = cx.createRadialGradient(W * 0.5, top + areaH * 0.18, 8, W * 0.5, top + areaH * 0.5, Math.max(W, areaH) * 0.75);
    glow.addColorStop(0, 'rgba(255, 220, 110, 0.34)');
    glow.addColorStop(0.4, 'rgba(255, 200, 90, 0.14)');
    glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    cx.fillStyle = glow;
    cx.fillRect(0, top, W, areaH);
  }

  /** Pots stand on the board BEHIND the goods, so a price is never covered. */
  function drawShelfPots(cx, padX, contentW, sy, i, cols, phone) {
    if (i > 1) return;
    const potNames = ['pot-bloom', 'pot-leafy', 'pot-sprout'];
    const potRoot = 'assets/haven-kit/pots/';
    const s = phone ? 36 : 48;
    const left = load(potNames[i % potNames.length], potRoot);
    const right = load(potNames[(i + 1) % potNames.length], potRoot);
    if (left) cx.drawImage(left, padX - 2, sy - s + 6, s, s);
    if (right) cx.drawImage(right, padX + contentW - s + 2, sy - s + 6, s, s);
    const orchid = !i && load('shop-orchid-pots');
    if (orchid) {
      // In the gap between two goods: the middle of 4, one third across 3
      const ow = phone ? 42 : 56;
      const oh = ow * 0.9;
      cx.drawImage(orchid, padX + contentW * (cols % 2 ? 1 / 3 : 0.5) - ow / 2, sy - oh - 2, ow, oh);
    }
  }

  function draw() {
    if (!host || !window.HGShopCatalog) return;
    const cx = host.cx;
    const v = view();
    const W = v.W, H = v.H;
    const top = host.belowBanner ? host.belowBanner(4) : (v.padT + 56);
    const bot = H - (v.padB || 16);
    const landscape = W > H * 1.05;
    const phone = Math.min(W, H) < 700;
    const wide = Math.min(W, H) >= 700;
    hits = [];
    const ex = host.ex();
    HGShopCatalog.migrate(ex);

    drawInterior(cx, top, W, H);

    // Chrome reserve so shelves scroll clear of Back / Home (tablet needs a tall band)
    const chromeReserve = Math.max(phone ? 56 : 96, Math.round(H * (phone ? 0.08 : 0.12)));
    const leafH = Math.max(phone ? 44 : 52, Math.min(landscape ? 48 : 56, 58));
    const leafY = top + 6;
    const contentTop = leafY + leafH + 10;
    // Sideways phone: shelves start right of the Back sign, so they can reach lower
    const low = phone && landscape;
    const padX = wide ? 24 : (low ? 66 : 12);

    // Phone: Haven below the first shelf. Tablet: Haven to the side.
    const sideHaven = !phone || landscape;
    const havenFeetY = bot - 4;
    let pathH = Math.max(phone ? 110 : 150, Math.min(phone ? 128 : 190, (bot - contentTop) * (phone ? 0.22 : 0.28)));
    if (low) pathH = 110;
    let cellHPhone = phone ? 150 : 180;
    // First shelf bottom (path + one cell + board) — Haven's head starts under this on phone
    const firstShelfBot = contentTop + pathH + 14 + cellHPhone + 22;
    let havenH;
    let havenHeadY;
    let havenX;
    let shelfRight;
    let uiBot;
    if (sideHaven) {
      havenH = Math.max(H * 0.30, H * 0.32);
      havenHeadY = havenFeetY - havenH;
      havenX = W * (landscape ? 0.88 : 0.84);
      shelfRight = Math.max(W * 0.58, havenX - havenH * 0.42);
      uiBot = low ? H - 6 : bot - chromeReserve; // Batch S4: sideways phone shows a whole shelf with its prices
    } else {
      // Phone portrait: prices fully above her head; she stands under the shelf
      havenHeadY = Math.min(havenFeetY - H * 0.22, firstShelfBot + 6);
      havenH = Math.max(H * 0.22, havenFeetY - havenHeadY);
      // If she would still be too tall, shrink path/cell so shelf clears her head
      if (havenHeadY < firstShelfBot + 4) {
        const budget = Math.max(200, havenHeadY - contentTop - 20);
        pathH = Math.min(pathH, Math.round(budget * 0.42));
        cellHPhone = Math.min(cellHPhone, Math.round(budget * 0.50));
      }
      havenX = W / 2;
      shelfRight = W;
      uiBot = havenHeadY - 8;
    }

    // Category leaf tags — cream labels, active raised, soft per-category tint
    const cats = HGShopCatalog.CATS;
    // Ted 225: slightly wider phone leaves so ≥13px labels stay readable
    const leafW = Math.min(sideHaven ? 118 : 118, (Math.min(shelfRight, W) - 16) / cats.length - 3);
    cats.forEach((c, i) => {
      const lx = 10 + i * (leafW + 4);
      leafTag(cx, c.label, lx, leafY, leafW, leafH, cat === c.id, phone, c.id);
      hits.push({ id: 'cat', cat: c.id, x: lx, y: leafY - (cat === c.id ? 4 : 0), w: leafW, h: leafH + 6 });
    });

    const contentH = Math.max(80, uiBot - contentTop);
    const contentW = Math.max(200, shelfRight - padX);
    const nextBuyId = nextBuyableDress(ex);
    shelf = { y: contentTop, h: contentH };

    cx.save();
    cx.beginPath();
    cx.rect(0, contentTop, contentW + padX, contentH);
    cx.clip();

    let y = contentTop - scrollY;
    const shelfGap = low ? 5 : 14;

    if (cat === 'dresses') {
      const boardY = y + pathH - 4;
      // The top shelf ends above the Back sign, so it keeps the whole width
      const pathX = low ? 12 : padX, pathW = contentW + padX - pathX;
      drawShelfPots(cx, pathX, pathW, boardY, 0, 4, phone);
      drawDressPath(cx, pathX + 4, y + 4, pathW - 8, pathH - 10, ex, phone);
      drawShelfBoard(cx, pathX, boardY, pathW - 4);
      y += pathH + shelfGap;

      const dresses = HGShopCatalog.dressPath();
      const cols = landscape ? 4 : (wide ? 3 : 3);
      const cellW = (contentW - 10 * (cols - 1) - 4) / cols;
      const cellH = phone
        ? Math.max(132, Math.min(cellHPhone, cellW * 1.18))
        : Math.max(158, Math.min(200, cellW * 1.4));
      const rows = Math.ceil(dresses.length / cols);
      for (let r = 0; r < rows; r++) {
        const rowTop = y;
        drawShelfPots(cx, padX, contentW, rowTop + cellH - 10, r + 1, cols, phone);
        for (let c = 0; c < cols; c++) {
          const it = dresses[r * cols + c];
          if (!it) break;
          drawItem(cx, it, padX + c * (cellW + 10), rowTop, cellW, cellH - 12, ex, { nextBuyId });
        }
        const boardH = drawShelfBoard(cx, padX, rowTop + cellH - 10, contentW - 4);
        y += cellH + boardH + shelfGap;
      }
    } else {
      const list = itemsForCat(ex);
      const cols = landscape ? 4 : 3;
      const cellW = (contentW - 10 * (cols - 1) - 4) / cols;
      const cellH = Math.max(phone ? 132 : 150, Math.min(180, cellW * (phone ? 1.2 : 1.35)));
      const rows = Math.ceil(list.length / cols) || 1;
      for (let r = 0; r < rows; r++) {
        const rowTop = y;
        drawShelfPots(cx, padX, contentW, rowTop + cellH - 10, r, cols, phone);
        for (let c = 0; c < cols; c++) {
          const it = list[r * cols + c];
          if (!it) break;
          drawItem(cx, it, padX + c * (cellW + 10), rowTop, cellW, cellH - 12, ex, { nextBuyId });
        }
        const boardH = drawShelfBoard(cx, padX, rowTop + cellH - 10, contentW - 4);
        y += cellH + boardH + shelfGap;
      }
    }
    const moreW = Math.min(120, contentW * 0.28);
    const moreH = moreW * 0.7;
    drawImg(cx, 'shop-more-to-come-leaf', padX + contentW - moreW - 4, y, moreW, moreH);
    y += moreH + 12;

    if (HGShopCatalog.collectionComplete(ex)) {
      celeb = 1;
      creamText('You bought it all!', padX + contentW / 2, y + 20, {
        font: '800 22px Fredoka, system-ui, sans-serif'
      });
      creamText('Play a favorite game!', padX + contentW / 2, y + 48, {
        font: '700 16px Fredoka, system-ui, sans-serif'
      });
      const goW = 120, goH = 44;
      drawImg(cx, 'shop-path-arrow', padX + contentW / 2 - goW / 2, y + 60, goW, goH);
      hits.push({ id: 'celebrate-go', x: padX + contentW / 2 - goW / 2, y: y + 55, w: goW, h: goH + 10 });
      y += 120;
    }

    scrollMax = Math.max(0, (y + scrollY) - (contentTop + contentH));
    scrollY = Math.max(0, Math.min(scrollMax, scrollY));
    cx.restore();

    // Colorful rag rug under Haven, then Haven (same feet position)
    drawRagRug(cx, havenX, havenFeetY, havenH);
    if (host.drawHaven) host.drawHaven(havenX, havenFeetY, havenH);

    if (flash && flashT > 0) {
      creamText(flash, W / 2, contentTop + 28, {
        font: '800 22px Fredoka, system-ui, sans-serif'
      });
    }
  }

  function tick(dt) {
    if (flashT > 0) flashT = Math.max(0, flashT - dt);
  }

  function press(p) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (p.x < h.x || p.x > h.x + h.w || p.y < h.y || p.y > h.y + h.h) continue;
      if (h.id !== 'cat' && shelf && (p.y < shelf.y || p.y > shelf.y + shelf.h)) continue; // scrolled out of sight
      if (h.id === 'cat') {
        cat = h.cat;
        scrollY = 0;
        pathScrollX = 0;
        if (host.ui) host.ui();
        return true;
      }
      if (h.id === 'path-nudge') {
        const step = Math.max(80, Math.round((pathScrollMax || 200) * 0.28));
        pathScrollX = Math.max(0, Math.min(pathScrollMax, pathScrollX + (h.dir | 0) * step));
        return true;
      }
      if (h.id === 'path-drag') {
        // Strip for hit-testing only — drag is handled in onMove.
        continue;
      }
      if (h.id === 'celebrate-go') {
        if (host.go) host.go('run');
        return true;
      }
      if (h.id === 'item') {
        const st = h.state;
        if (st === 'soon') {
          flash = 'More to come!';
          flashT = 1.4;
          return true;
        }
        if (st === 'locked' || st === 'need') {
          flash = st === 'locked' ? 'Play to unlock!' : 'Need more ✿';
          flashT = 1.4;
          if (h.go && host.go) host.go(h.go);
          return true;
        }
        if (host.buy) {
          const r = host.buy(h.itemId);
          flash = (r && r.flash) || '';
          flashT = 1.6;
        }
        return true;
      }
    }
    return false;
  }

  function onScroll(dy) {
    scrollY = Math.max(0, Math.min(scrollMax, (scrollY | 0) + dy));
  }
  function getScroll() {
    return { y: scrollY, max: scrollMax, pathX: pathScrollX, pathMax: pathScrollMax };
  }
  function setScroll(y) { scrollY = Math.max(0, Math.min(scrollMax, y | 0)); }
  function setPathScroll(x) { pathScrollX = Math.max(0, Math.min(pathScrollMax, x | 0)); }
  function setCat(c) {
    if (HGShopCatalog.CATS.some((q) => q.id === c)) {
      cat = c;
      scrollY = 0;
      pathScrollX = 0;
    }
  }
  function getCat() { return cat; }

  return {
    art: load, // Batch T8: the whole-Shop card shows her things
    bind, open, draw, press, tick, onScroll, getScroll, setScroll, setPathScroll, setCat, getCat, warm
  };
})();

window.HGBoutique = HGBoutique;
