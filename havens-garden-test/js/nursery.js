'use strict';
/* Haven's Garden — greenhouse touch-v3 plates + exclusive maps.
   Capacities: small 12 | medium 20 | large 30 (6×5) | outdoor 12.
   Render: empty plate → growth at root (112,208 on 224); sprite scale ~0.30.
   Hits: exclusive half-open rects; uniform zoom + 2-axis pan (see map.view).
   NO nearest-root among overlaps — maps guarantee zero positive-area overlap. */

const HGNursery = (() => {
  const SIZE_KEYS = ['small', 'medium', 'large'];
  /** Maps stay on greenhouse-v2; indoor plate/spots prefer greenhouse-tiers (4×4). */
  const BASE = 'assets/greenhouse-v2/';
  const KIT_GH = 'assets/haven-kit/greenhouse/';
  const TIERS = 'assets/greenhouse-tiers/'; // 3 plates + 16 pot spots (4 rows of 4, front first)
  const KIT_POTS = 'assets/haven-kit/pots/';
  const PLATE_W = 585;
  const PLATE_H = 1266;
  const KIT_PLATE_W = 390;
  const KIT_PLATE_H = 844;
  const GROWTH_ROOT = { x: 112, y: 208 };
  const GROWTH_SIZE = [224, 224];
  const KIT_POT_ROOT = { x: 256, y: 460 };
  const KIT_POT_SIZE = [512, 512];
  const LAYOUT_VERSION = 6; // greenhouse-tiers 16 pots / 4 rows (Ted Dec 23)
  const PHONE_W = 390;
  const PHONE_H = 844;
  let map = null;
  let growth = null;
  let kitBeds = null;
  let loadPromise = null;
  let tier = 1; // 1=2 rows, 2=3 rows, 3=4 rows (Master Grower expand)
  const imgCache = Object.create(null);

  function bedIndexFromId(bedId) {
    if (typeof bedId === 'number') return bedId | 0;
    const m = String(bedId || '').match(/(\d+)/);
    return m ? (m[1] | 0) : 0;
  }

  /** Touch-v3: recommended ~0.30; slight depth ease, never crowd. */
  function scaleForRootY(rootY, explicit) {
    if (explicit != null && explicit > 0.05 && explicit <= 0.35) return explicit;
    const t = Math.max(0, Math.min(1, (rootY - 575) / 520));
    // Far → 0.26; near → 0.30 (README suggestedNativeSpriteScale)
    return 0.26 + t * 0.04;
  }

  function normalizeView(raw, key) {
    const v = (raw && raw.view) || {};
    const defaults = {
      small: { zoom: 1.5, scale: 1.0 },
      medium: { zoom: 2.0625, scale: 1.375 },
      large: { zoom: 2.0625, scale: 1.375 },
      outdoor: { zoom: 1.375, scale: 0.9166666667 }
    }[key] || { zoom: 1.5, scale: 1.0 };
    const scale = v.nativeToScreenScale != null ? +v.nativeToScreenScale : defaults.scale;
    const zoom = v.uniformZoomOverFit != null ? +v.uniformZoomOverFit : defaults.zoom;
    const cw = PLATE_W * scale;
    const ch = PLATE_H * scale;
    const maxX = Math.max(0, cw - PHONE_W);
    const maxY = Math.max(0, ch - PHONE_H);
    const range = v.panScreenPxRange || { x: [0, maxX], y: [0, maxY] };
    const def = v.defaultPanScreenPx || { x: maxX / 2, y: maxY };
    return {
      viewportScreenPx: v.viewportScreenPx || [PHONE_W, PHONE_H],
      fitScale: v.fitScale != null ? +v.fitScale : (PHONE_W / PLATE_W),
      uniformZoomOverFit: zoom,
      nativeToScreenScale: scale,
      renderedCanvasScreenPx: v.renderedCanvasScreenPx || [cw, ch],
      panScreenPxRange: {
        x: [range.x[0], range.x[1]],
        y: [range.y[0], range.y[1]]
      },
      defaultPanScreenPx: { x: +def.x, y: +def.y },
      forwardTransform: v.forwardTransform || 'screenX = nativeX * scale - pan.x',
      inverseTransform: v.inverseTransform || 'native = (screen + pan) / scale'
    };
  }

  function normalizeSize(raw, key) {
    const view = normalizeView(raw, key);
    const spriteScale = (raw.rootConvention && raw.rootConvention.recommendedNativeSpriteScale) || 0.30;
    const slots = (raw.slots || []).map((s, i) => {
      const hb = s.hitBounds || { x: 0, y: 0, w: 44, h: 44 };
      const ra = s.rootAnchor
        || (s.rootX != null ? { x: s.rootX, y: s.rootY } : null)
        || { x: hb.x + hb.w / 2, y: hb.y + hb.h * 0.65 };
      const idx = s.index != null ? s.index : (s.id != null && typeof s.id === 'number' ? s.id : i);
      const reveal = s.revealPanScreenPx || null;
      return {
        i: idx,
        id: typeof s.id === 'string' ? s.id : (key + '_s' + idx),
        bedId: s.bedId,
        planter: bedIndexFromId(s.bedId),
        slot: s.grid ? (s.grid.col | 0) : (idx % 5),
        grid: s.grid || null,
        active: s.active !== false && !s.unavailable,
        nx: ra.x / PLATE_W,
        ny: ra.y / PLATE_H,
        rootX: ra.x,
        rootY: ra.y,
        hitX: hb.x,
        hitY: hb.y,
        hitW: hb.w,
        hitH: hb.h,
        hitNx: hb.x / PLATE_W,
        hitNy: hb.y / PLATE_H,
        hitNw: hb.w / PLATE_W,
        hitNh: hb.h / PLATE_H,
        plantScale: scaleForRootY(ra.y, spriteScale),
        drawOrder: s.drawOrder != null ? s.drawOrder : (ra.y | 0),
        revealPanScreenPx: reveal ? { x: +reveal.x, y: +reveal.y } : null
      };
    });
    slots.sort((a, b) => (a.rootY - b.rootY) || (a.i - b.i));
    const byIndex = Array.from({ length: slots.length }, () => null);
    slots.forEach((s) => { byIndex[s.i] = s; });
    const dense = byIndex.every((s, i) => s && s.i === i) ? byIndex : slots.map((s, i) => Object.assign({}, s, { i }));

    const planters = (raw.beds || []).map((b, bi) => {
      const sb = b.soilBounds || (b.soilPolygon ? polygonBounds(b.soilPolygon) : { x: 0, y: 0, w: 100, h: 100 });
      return {
        id: b.index != null ? b.index : bedIndexFromId(b.id != null ? b.id : bi),
        bedId: b.id,
        nx: sb.x / PLATE_W,
        ny: sb.y / PLATE_H,
        nw: sb.w / PLATE_W,
        nh: sb.h / PLATE_H,
        soilBounds: sb,
        soilPolygon: b.soilPolygon || null
      };
    });
    const plateRel = String(raw.plateNoLip || raw.plate || ('plates/' + key + '-empty.png')).replace(/^\.\//, '');
    const active = dense.filter((s) => s && s.active).length;
    // Count positive-area overlaps (should be 0 for touch-v3)
    const overlapPairs = [];
    for (let i = 0; i < dense.length; i++) {
      const a = dense[i];
      if (!a || !a.active) continue;
      for (let j = i + 1; j < dense.length; j++) {
        const b = dense[j];
        if (!b || !b.active) continue;
        const iw = Math.min(a.hitX + a.hitW, b.hitX + b.hitW) - Math.max(a.hitX, b.hitX);
        const ih = Math.min(a.hitY + a.hitH, b.hitY + b.hitH) - Math.max(a.hitY, b.hitY);
        if (iw > 1e-9 && ih > 1e-9) overlapPairs.push([a.i, b.i]);
      }
    }
    return {
      id: ({ small: 'S', medium: 'M', large: 'L', outdoor: 'O' }[key] || 'S'),
      key,
      kind: raw.kind || (key === 'outdoor' ? 'outdoor-yard' : 'greenhouse-interior'),
      plateSize: raw.plateSize || raw.size || [PLATE_W, PLATE_H],
      phoneScale: view.nativeToScreenScale,
      plate: BASE + plateRel,
      plateNoLip: BASE + plateRel,
      layers: { soilDry: null, soilWet: null, frontLip: null },
      planterCount: planters.length,
      slotsPerPlanter: raw.slotsPerBed || Math.round(active / Math.max(1, planters.length)),
      slotCount: dense.length,
      activeCount: active,
      capacityTarget: raw.capacityTarget != null ? raw.capacityTarget : active,
      overlapPairs,
      routing: 'exclusive-rect',
      view,
      planters,
      slots: dense,
      raw
    };
  }

  function polygonBounds(poly) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    (poly || []).forEach((p) => {
      const x = p[0], y = p[1];
      if (x < minX) minX = x; if (y < minY) minY = y;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    });
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  /** Kit pot stage file for grown 0..3 (Franz v1 generic pots). */
  function kitPotStageFile(stage) {
    const files = ['pot-seed.png', 'pot-sprout.png', 'pot-leafy.png', 'pot-bloom.png'];
    return KIT_POTS + files[Math.max(0, Math.min(3, stage | 0))];
  }

  /** Kit-first URL chain for a greenhouse-v2 relative plate/growth path. */
  function kitFallbackChain(src) {
    const chain = [];
    const push = (u) => { if (u && chain.indexOf(u) < 0) chain.push(u); };
    if (!src) return chain;
    // Growth sprites: prefer per-species greenhouse-v2 (Ted tiers still), kit pots only as last resort
    const growthM = src.match(/^(?:assets\/greenhouse-v2\/)?growth\/([^/]+)$/);
    if (growthM) {
      const base = growthM[1];
      const stageM = base.match(/(?:^|-)(\d)-(?:seedling|leaves|bud|bloom)/i)
        || base.match(/pot-(seed|sprout|leafy|bloom)/i);
      let stage = 0;
      if (stageM) {
        if (/^\d$/.test(stageM[1])) stage = stageM[1] | 0;
        else {
          stage = ({ seed: 0, sprout: 1, leafy: 2, bloom: 3, seedling: 0, leaves: 1, bud: 2 })[stageM[1]] || 0;
        }
      }
      push(BASE + 'growth/' + base);
      // webp sibling when map lists .png
      if (/\.png$/i.test(base)) push(BASE + 'growth/' + base.replace(/\.png$/i, '.webp'));
      push(src);
      push(kitPotStageFile(stage));
      return chain;
    }
    // greenhouse-tiers plates (primary indoor)
    const tierM = src.match(/greenhouse-tiers\/tiers-([123])\.(webp|png)$/i);
    if (tierM) {
      push(TIERS + 'tiers-' + tierM[1] + '.webp');
      push(src);
      return chain;
    }
    // Plates: tiers / Franz kit; outdoor uses greenhouse-v2 only (no missing kit probes)
    const plateM = src.match(/(?:plates\/)?(small|medium|large|outdoor)-empty\.(png|webp)$/i);
    if (plateM) {
      const size = plateM[1];
      if (size === 'outdoor') {
        // Real outdoor art lives under greenhouse-v2/plates — never probe missing haven-kit outdoor-empty.*
        push(BASE + 'plates/outdoor-empty.webp');
        push(BASE + 'plates/outdoor-empty.png');
        push(src);
        return chain;
      }
      const tierN = ({ small: 1, medium: 2, large: 3 }[size] || 1);
      push(TIERS + 'tiers-' + tierN + '.webp');
      push(KIT_GH + 'greenhouse-bg.png');
      push(KIT_GH + 'greenhouse-bg@2x.png');
      // Only probe extensions that exist under greenhouse-v2 (webp primary)
      push(BASE + 'plates/' + size + '-empty.webp');
      push(BASE + 'plates/' + size + '-empty.png');
      push(src);
      return chain;
    }
    // Direct kit greenhouse path → prefer matching tier plate
    if (/greenhouse-bg/.test(src)) {
      push(TIERS + 'tiers-' + tier + '.webp');
      push(KIT_GH + 'greenhouse-bg.png');
      push(KIT_GH + 'greenhouse-bg@2x.png');
      push(src);
      return chain;
    }
    // Listed URL only — no sibling-extension invention (avoids 404 noise)
    push(src);
    return chain;
  }

  /** Rows unlocked for a size key: small=2, medium=3, large=4 (tiers plates). */
  function rowsForKey(key) {
    return ({ small: 2, medium: 3, large: 4 }[key] || 2);
  }

  /** Build a phone-native size from greenhouse-tiers beds.json (16 spots, 4×4). */
  function normalizeKitSize(bedsJson, key) {
    const beds = (bedsJson && bedsJson.beds) || [];
    const maxRows = rowsForKey(key);
    const tierN = ({ small: 1, medium: 2, large: 3 }[key] || 1);
    const slots = beds.map((b, i) => {
      const r = b.rect || { x: 0, y: 0, w: 80, h: 60 };
      const c = b.center || { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      const row = (b.row != null && b.row !== '') ? (b.row | 0) : ((i / 4) | 0);
      // Hit box = bed rect (toddler-friendly); root at bed center
      return {
        i,
        id: b.id || (key + '_bed' + i),
        bedId: b.id || i,
        planter: i,
        slot: 0,
        grid: { row, col: i % 4 },
        active: row < maxRows,
        nx: c.x / KIT_PLATE_W,
        ny: c.y / KIT_PLATE_H,
        rootX: c.x,
        rootY: c.y,
        hitX: r.x,
        hitY: r.y,
        hitW: Math.max(44, r.w),
        hitH: Math.max(44, r.h),
        hitNx: r.x / KIT_PLATE_W,
        hitNy: r.y / KIT_PLATE_H,
        hitNw: r.w / KIT_PLATE_W,
        hitNh: r.h / KIT_PLATE_H,
        // beds.json plantScale is tuned for 512 kit pots; species growth is 224px —
        // scale up so blooms read clearly on the tiers plate (Ted still).
        plantScale: Math.max(0.28, (b.plantScale || 0.22) * 1.45),
        drawOrder: c.y | 0,
        revealPanScreenPx: { x: 0, y: 0 }
      };
    });
    const planters = beds.map((b, i) => {
      const r = b.rect || { x: 0, y: 0, w: 80, h: 60 };
      return {
        id: i,
        bedId: b.id || i,
        nx: r.x / KIT_PLATE_W,
        ny: r.y / KIT_PLATE_H,
        nw: r.w / KIT_PLATE_W,
        nh: r.h / KIT_PLATE_H,
        soilBounds: r,
        soilPolygon: null
      };
    });
    const activeCount = slots.filter((s) => s.active).length;
    const view = {
      viewportScreenPx: [PHONE_W, PHONE_H],
      fitScale: 1,
      uniformZoomOverFit: 1,
      nativeToScreenScale: 1,
      renderedCanvasScreenPx: [KIT_PLATE_W, KIT_PLATE_H],
      panScreenPxRange: { x: [0, 0], y: [0, 0] },
      defaultPanScreenPx: { x: 0, y: 0 },
      forwardTransform: 'screenX = nativeX * scale - pan.x',
      inverseTransform: 'native = (screen + pan) / scale'
    };
    const plate = TIERS + 'tiers-' + tierN + '.webp';
    return {
      id: ({ small: 'S', medium: 'M', large: 'L' }[key] || 'S'),
      key,
      kind: 'greenhouse-tiers-v1',
      plateSize: [KIT_PLATE_W, KIT_PLATE_H],
      phoneScale: 1,
      plate,
      plateNoLip: plate,
      layers: { soilDry: null, soilWet: null, frontLip: null },
      planterCount: planters.length,
      slotsPerPlanter: 1,
      slotCount: slots.length,
      activeCount,
      capacityTarget: activeCount,
      overlapPairs: [],
      routing: 'exclusive-rect',
      view,
      planters,
      slots,
      kit: 1,
      tiers: 1,
      raw: bedsJson
    };
  }

  /**
   * Layouts drawn for one picture each: the wide greenhouse, and the yard with two big beds.
   * spots: [x, y] roots in picture units; box: tap area around a root; signs: middle of each row's box front.
   */
  function makeLayout(o) {
    const [pw, ph] = o.plateSize;
    const slots = o.spots.map((p, i) => ({
      i, id: o.key + '_' + i, bedId: i, planter: o.planter(i), slot: i, grid: o.rows ? { row: (i / 4) | 0, col: i % 4 } : null,
      active: !o.rows || i < o.rows * 4,
      nx: p[0] / pw, ny: p[1] / ph, rootX: p[0], rootY: p[1],
      hitX: p[0] - o.box[0] / 2, hitY: p[1] - o.box[1] + 22, hitW: o.box[0], hitH: o.box[1],
      hitNx: (p[0] - o.box[0] / 2) / pw, hitNy: (p[1] - o.box[1] + 22) / ph, hitNw: o.box[0] / pw, hitNh: o.box[1] / ph,
      plantScale: typeof o.scale === 'function' ? o.scale(i) : o.scale, drawOrder: p[1], revealPanScreenPx: null
    }));
    const n = slots.filter((s) => s.active).length;
    return {
      id: o.id, key: o.key, kind: o.kind, plateSize: o.plateSize, phoneScale: 1, plate: o.plate, plateNoLip: o.plate,
      layers: { soilDry: null, soilWet: null, frontLip: null }, planterCount: o.signs.length, slotsPerPlanter: n / o.signs.length,
      slotCount: slots.length, activeCount: n, capacityTarget: n, overlapPairs: [], routing: 'exclusive-rect',
      // Smaller than any screen, so the picture always just fills the width
      view: { nativeToScreenScale: 0.4, uniformZoomOverFit: 1, defaultPanScreenPx: { x: 0, y: 0 } },
      planters: o.beds || [], slots, signs: o.signs, girl: o.girl, wide: o.wide ? 1 : 0, kit: 1, raw: null
    };
  }
  const WIDE = [1180, 900];
  function wideSize(key) {
    const rows = rowsForKey(key), spots = [];
    // Front left, front right, back left, back right: the same row order as the tall greenhouse
    [[34, 742, 462], [684, 742, 462], [60, 533, 442], [678, 533, 442]].forEach(([x, y, w]) => {
      for (let c = 0; c < 4; c++) spots.push([x + 26 + (w - 52) * (c + 0.5) / 4, y]);
    });
    return makeLayout({
      id: { small: 'S', medium: 'M', large: 'L' }[key], key, kind: 'greenhouse-wide', plateSize: WIDE, wide: 1, rows, spots,
      plate: TIERS + 'wide-' + (rows - 1) + '.webp', planter: (i) => (i / 4) | 0, box: [100, 164], scale: (i) => (i < 8 ? 0.62 : 0.54),
      signs: [[265, 820], [915, 820], [281, 596], [899, 596]], girl: { x: 590, y: 706, h: 236 }
    });
  }
  function bouquetBeds(wide) {
    const beds = wide ? [[96, 590, 440, 210], [644, 590, 440, 210]] : [[8, 580, 182, 156], [200, 580, 182, 156]];
    const back = wide ? 636 : 612, front = wide ? 682 : 640, spots = [];
    beds.forEach(([x, , w]) => {
      [0.19, 0.48, 0.77].forEach((u) => spots.push([x + w * u, back]));
      [0.29, 0.58, 0.84].forEach((u) => spots.push([x + w * u, front]));
    });
    return makeLayout({
      id: 'O', key: 'outdoor', kind: 'bouquet-beds', plateSize: wide ? WIDE : [390, 844], wide, spots, planter: (i) => (i / 6) | 0,
      plate: BASE + 'plates/beds-' + (wide ? 'wide' : 'tall') + '.webp', box: wide ? [120, 46] : [50, 28], scale: wide ? 0.92 : 0.44,
      beds: beds.map(([x, y, w, h], i) => ({ id: i, bedId: i, x, y, w, h })),
      signs: beds.map(([x, y, w, h]) => [x + w / 2, y + h - (wide ? 52 : 36)]),
      girl: wide ? { x: 590, y: 690, h: 240 } : { x: 195, y: 568, h: 176 }
    });
  }
  let wide = 0;
  /** Tablets held sideways and computers get the wide pictures. */
  function setWide(on) { wide = on ? 1 : 0; }

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache[src]) return Promise.resolve(imgCache[src]);
    return new Promise((resolve) => {
      // Batch T3: the light copies first, the .png only if one is missing
      const chain = kitFallbackChain(src).reduce((l, u) => l.concat(/(greenhouse-v2\/growth|haven-kit\/pots)\/.+\.png$/.test(u) ? [u.replace(/\.png$/, '.webp'), u] : [u]), []);
      const ver = (window.HavensGarden && HavensGarden.VER) ? HavensGarden.VER : 'ghv2';
      const run = (i) => {
        if (i >= chain.length) {
          console.warn('[nursery] missing', src);
          resolve(null);
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { imgCache[src] = img; resolve(img); };
        img.onerror = () => run(i + 1);
        const url = chain[i];
        img.src = url + (url.includes('?') ? '&' : '?') + 'v=' + ver;
      };
      run(0);
    });
  }

  async function warmImages(sz) {
    if (!sz) return;
    await loadImg(sz.plateNoLip || sz.plate);
  }

  function normalizeGrowth(raw, root) {
    // redo-v2: sprites[] per species×stage; legacy: stages[] shared daisy set
    if (raw && Array.isArray(raw.sprites) && raw.sprites.length) {
      const byKey = Object.create(null);
      const list = raw.sprites.map((st) => {
        const file = root + String(st.file || '').replace(/^\.\//, '');
        const entry = {
          species: st.species || 'daisy',
          stage: st.stage | 0,
          stageName: st.stageName || '',
          file,
          size: st.canvas || GROWTH_SIZE,
          rootAnchor: { x: st.rootX != null ? st.rootX : GROWTH_ROOT.x, y: st.rootY != null ? st.rootY : GROWTH_ROOT.y },
          suggestedPlateScale: st.suggestedPlateScale != null ? st.suggestedPlateScale : 0.48
        };
        byKey[entry.species + ':' + entry.stage] = entry;
        return entry;
      });
      return { mode: 'species', sprites: list, byKey, accents: raw.accents || {}, anchor: raw.anchor || [112, 208], canvas: raw.canvas || [224, 224] };
    }
    const stages = (raw && raw.stages || []).map((st) => Object.assign({}, st, {
      file: root + String(st.file || '').replace(/^\.\//, ''),
      size: st.size || GROWTH_SIZE,
      rootAnchor: st.rootAnchor || GROWTH_ROOT
    }));
    return { mode: 'legacy', stages, sprites: stages, byKey: null, accents: {}, anchor: [112, 208], canvas: [224, 224] };
  }

  async function load(baseUrl) {
    if (map) return map;
    if (loadPromise) return loadPromise;
    const root = baseUrl || BASE;
    loadPromise = (async () => {
      const [small, medium, large, outdoor, growthRaw, bedsRaw] = await Promise.all([
        fetch(root + 'maps/small.json').then((r) => { if (!r.ok) throw new Error('small map'); return r.json(); }),
        fetch(root + 'maps/medium.json').then((r) => { if (!r.ok) throw new Error('medium map'); return r.json(); }),
        fetch(root + 'maps/large.json').then((r) => { if (!r.ok) throw new Error('large map'); return r.json(); }),
        fetch(root + 'maps/outdoor.json').then((r) => { if (!r.ok) throw new Error('outdoor map'); return r.json(); }),
        fetch(root + 'maps/growth.json').then((r) => { if (!r.ok) throw new Error('growth map'); return r.json(); }),
        fetch(TIERS + 'beds.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
      ]);
      kitBeds = bedsRaw;
      // greenhouse-tiers: 16 spots / 4 rows; plates tiers-1..3 by expand stage.
      // Outdoor yard keeps greenhouse-v2 maps.
      const useKit = !!(bedsRaw && bedsRaw.beds && bedsRaw.beds.length);
      map = {
        version: LAYOUT_VERSION,
        pack: useKit ? 'greenhouse-tiers-v1' : 'greenhouse-touch-v3',
        plate: useKit
          ? { w: KIT_PLATE_W, h: KIT_PLATE_H }
          : { w: PLATE_W, h: PLATE_H },
        sizes: useKit
          ? {
            small: normalizeKitSize(bedsRaw, 'small'),
            medium: normalizeKitSize(bedsRaw, 'medium'),
            large: normalizeKitSize(bedsRaw, 'large')
          }
          : {
            small: normalizeSize(small, 'small'),
            medium: normalizeSize(medium, 'medium'),
            large: normalizeSize(large, 'large')
          },
        outdoor: normalizeSize(outdoor, 'outdoor'),
        kit: useKit ? 1 : 0
      };
      if (useKit) {
        // Haven stands on the floor in front of the doors, clear of the back row's sign
        [['small', 520, 196], ['medium', 470, 180], ['large', 412, 164]].forEach(([k, y, h]) => { map.sizes[k].girl = { x: 195, y, h }; });
        map.wide = { small: wideSize('small'), medium: wideSize('medium'), large: wideSize('large') };
        map.beds = [bouquetBeds(0), bouquetBeds(1)];
      }
      growth = normalizeGrowth(growthRaw, root);
      // greenhouse-tiers: keep species growth sprites (daisy/tulip/sunflower/bluebell)
      // so each row can read as a distinct flower — Ted's approved still. Empty pots
      // still use Franz kit pot-empty via kitEmptyPot(). Legacy 5-spot kit path kept
      // the shared pot-stage sheets; tiers need per-species blooms.
      if (useKit && !(bedsRaw && String((bedsRaw.notes || '')).indexOf('Tiered') >= 0) && bedsRaw.beds && bedsRaw.beds.length <= 5) {
        const kitSprites = [];
        const byKey = Object.create(null);
        ['daisy', 'tulip', 'sunflower', 'bluebell'].forEach((sp) => {
          for (let stage = 0; stage < 4; stage++) {
            const entry = {
              species: sp,
              stage,
              stageName: ['seed', 'sprout', 'leafy', 'bloom'][stage],
              file: kitPotStageFile(stage),
              size: KIT_POT_SIZE.slice(),
              rootAnchor: { x: KIT_POT_ROOT.x, y: KIT_POT_ROOT.y },
              suggestedPlateScale: 0.22
            };
            kitSprites.push(entry);
            byKey[sp + ':' + stage] = entry;
          }
        });
        growth = {
          mode: 'species',
          sprites: kitSprites,
          byKey,
          accents: {},
          anchor: [KIT_POT_ROOT.x, KIT_POT_ROOT.y],
          canvas: KIT_POT_SIZE.slice(),
          kit: 1
        };
      }
      // Defer plate / pot image warm until Greenhouse is entered (slim cold load).
      // Maps + beds.json are enough for layout migration + HGNursery.ready().
      return map;
    })().catch((e) => {
      console.warn('[nursery] greenhouse load failed', e);
      loadPromise = null;
      throw e;
    });
    return loadPromise;
  }

  function ready() { return !!map; }
  function getMap() { return map; }
  function getGrowth() { return growth; }

  /** Master Grower expand stage 1..3 → which tier plate / how many rows are built. */
  function setTier(n) { tier = Math.max(1, Math.min(3, n | 0)); }
  function plateForTier(n) { return map ? map.sizes[SIZE_KEYS[Math.max(1, Math.min(3, n | 0)) - 1]] : null; }

  function sizeForGh(ghSize) {
    if (!map) return null;
    // Tier plates: which rows are built (not legacy S/M/L fill counts)
    if (map.kit) return (wide ? map.wide : map.sizes)[SIZE_KEYS[tier - 1]];
    return map.sizes[SIZE_KEYS[Math.min(2, ghSize | 0)]];
  }

  function slotCount(ghSize) {
    const sz = sizeForGh(ghSize);
    return sz ? sz.slotCount : [12, 20, 30][Math.min(2, ghSize | 0)];
  }

  function activeSlotIndices(ghSize) {
    const sz = sizeForGh(ghSize);
    if (!sz) {
      const n = [12, 20, 30][Math.min(2, ghSize | 0)];
      return Array.from({ length: n }, (_, i) => i);
    }
    return sz.slots.filter((s) => s && s.active).map((s) => s.i);
  }

  function isSlotActive(ghSize, i) {
    const sz = sizeForGh(ghSize);
    if (!sz) return i >= 0 && i < [12, 20, 30][Math.min(2, ghSize | 0)];
    const s = sz.slots[i];
    return !!(s && s.active);
  }

  function slotDef(ghSize, i) {
    const sz = sizeForGh(ghSize);
    return sz ? sz.slots[i] || null : null;
  }

  function planters(ghSize) {
    const sz = sizeForGh(ghSize);
    return sz ? sz.planters : [];
  }

  function outdoorDef() {
    return map ? (map.beds ? map.beds[wide] : map.outdoor) : null;
  }

  function ghInfo(ghSize) {
    const sz = sizeForGh(ghSize);
    if (!sz) {
      return [
        { id: 'S', key: 'small', beds: 12, cols: 6, rows: 2 },
        { id: 'M', key: 'medium', beds: 20, cols: 5, rows: 4 },
        { id: 'L', key: 'large', beds: 30, cols: 8, rows: 4 }
      ][Math.min(2, ghSize | 0)];
    }
    return {
      id: sz.id,
      key: sz.key,
      beds: sz.slotCount,
      activeBeds: sz.activeCount,
      cols: sz.slotsPerPlanter || 5,
      rows: sz.planterCount || 1,
      planters: sz.planters,
      slots: sz.slots
    };
  }

  function img(src) {
    return src ? (imgCache[src] || null) : null;
  }

  function layerImages(sz) {
    if (!sz) return { plateNoLip: null, soilDry: null, soilWet: null, frontLip: null };
    warmImages(sz);
    return {
      plateNoLip: img(sz.plateNoLip || sz.plate),
      soilDry: null,
      soilWet: null,
      frontLip: null
    };
  }

  function growthStage(grown, species) {
    if (!growth) return null;
    const g = Math.max(0, Math.min(3, grown | 0));
    const sp = species || 'daisy';
    if (growth.mode === 'species' && growth.byKey) {
      return growth.byKey[sp + ':' + g] || growth.byKey['daisy:' + g] || null;
    }
    return (growth.stages || [])[g] || null;
  }

  function growthImg(grown, species) {
    const st = growthStage(grown, species);
    if (!st) return null;
    const cached = img(st.file);
    if (cached) return cached;
    loadImg(st.file);
    return img(st.file);
  }

  /**
   * Exclusive half-open hit test [x,x+w)×[y,y+h) in native plate pixels.
   * No nearest-root, no radius fallback, no overlap resolution.
   * Returns slot index or -1.
   */
  function exclusiveHitIndex(sz, px, py, opts) {
    opts = opts || {};
    if (!sz || !sz.slots) return -1;
    const emptyOnly = !!opts.emptyOnly;
    const bedsArr = opts.beds || null;
    let found = -1;
    for (let i = 0; i < sz.slots.length; i++) {
      const s = sz.slots[i];
      if (!s || !s.active) continue;
      if (px >= s.hitX && px < s.hitX + s.hitW && py >= s.hitY && py < s.hitY + s.hitH) {
        if (emptyOnly && bedsArr && bedsArr[s.i] && !opts.allowOccupied) continue;
        // Maps guarantee at most one match; first (only) wins
        found = s.i;
        break;
      }
    }
    return found;
  }

  /** @deprecated touch-v3: use exclusiveHitIndex. Kept as alias for older call sites. */
  function nearestRootIndex(sz, px, py, opts) {
    // Intentionally NO emptyRadius / nearest-root fallback
    const o = Object.assign({}, opts || {});
    delete o.emptyRadius;
    return exclusiveHitIndex(sz, px, py, o);
  }

  /**
   * At declared gardening zoom, every exclusive box projects to 44×44 CSS.
   */
  function measureExclusiveHits(sz, phoneW) {
    phoneW = phoneW || PHONE_W;
    if (!sz || !sz.slots) return null;
    const scale = (sz.view && sz.view.nativeToScreenScale) || (phoneW / PLATE_W);
    const active = sz.slots.filter((s) => s && s.active);
    const overlapCount = (sz.overlapPairs || []).length;
    const cells = active.map((s) => {
      const exclusiveCss = s.hitW * scale;
      return {
        i: s.i,
        rootX: s.rootX,
        rootY: s.rootY,
        candidateNative: s.hitW,
        candidateCss: Math.round(exclusiveCss * 10) / 10,
        exclusiveNative: s.hitW,
        exclusiveCss: Math.round(exclusiveCss * 10) / 10,
        plantScale: s.plantScale,
        revealPanScreenPx: s.revealPanScreenPx
      };
    });
    const exclusives = cells.map((c) => c.exclusiveCss);
    exclusives.sort((a, b) => a - b);
    return {
      key: sz.key,
      active: active.length,
      overlapPairs: overlapCount,
      nativeToScreenScale: scale,
      uniformZoomOverFit: sz.view ? sz.view.uniformZoomOverFit : null,
      candidateCss: exclusives.length ? exclusives[(exclusives.length / 2) | 0] : 0,
      exclusiveCssMin: exclusives[0] || 0,
      exclusiveCssMedian: exclusives[(exclusives.length / 2) | 0] || 0,
      exclusiveCssMax: exclusives[exclusives.length - 1] || 0,
      below44: exclusives.filter((v) => v < 44 - 1e-6).length,
      cells
    };
  }

  /** True if revealPan places the full hit box inside the phone viewport. */
  function slotFullyReachable(sz, slot, pan, viewport) {
    if (!sz || !slot) return false;
    const scale = sz.view.nativeToScreenScale;
    const panX = pan && pan.x != null ? +pan.x : 0;
    const panY = pan && pan.y != null ? +pan.y : 0;
    const vw = (viewport && viewport.w) || PHONE_W;
    const vh = (viewport && viewport.h) || PHONE_H;
    const left = slot.hitX * scale - panX;
    const top = slot.hitY * scale - panY;
    const bw = (slot.hitW != null ? slot.hitW : 44) * scale;
    const bh = (slot.hitH != null ? slot.hitH : slot.hitW || 44) * scale;
    return left >= -1e-6 && top >= -1e-6 && left + bw <= vw + 1e-6 && top + bh <= vh + 1e-6;
  }

  function assertAllSlotsReachable(sz) {
    if (!sz || !sz.slots) return { ok: false, missing: ['no-size'] };
    const missing = [];
    sz.slots.forEach((s) => {
      if (!s || !s.active) return;
      const pan = s.revealPanScreenPx || sz.view.defaultPanScreenPx;
      if (!slotFullyReachable(sz, s, pan)) missing.push(s.i);
    });
    return { ok: missing.length === 0, missing, count: sz.activeCount };
  }

  /**
   * Lossless remesh: expand every mix[] flower into its own 1-plant slot.
   * Never truncates. Overflow → reserve[] (same plant shape) for later planting.
   * Returns { beds, reserve, totalIn, placed } — callers must keep reserve.
   */
  function migrateBedsArray(oldBeds, ghSize) {
    const sz = ghSize < 0 ? outdoorDef() : sizeForGh(ghSize);
    const targetLen = sz ? sz.slotCount : [12, 20, 30][Math.min(2, Math.max(0, ghSize | 0))];
    const active = sz
      ? sz.slots.filter((s) => s && s.active).map((s) => s.i)
      : Array.from({ length: Math.min(targetLen, [12, 20, 30][Math.min(2, Math.max(0, ghSize | 0))]) }, (_, i) => i);

    const plants = [];
    (oldBeds || []).forEach((b) => {
      if (!b) return;
      // Never truncate — keep every species with watered/grown state
      const mix = Array.isArray(b.mix) ? b.mix.slice() : (b.id ? [b.id] : []);
      if (!mix.length) return;
      mix.forEach((id) => {
        if (!id) return;
        plants.push({
          mix: [id],
          watered: b.watered ? 1 : 0,
          grown: Math.min(3, b.grown | 0),
          squash: b.squash != null ? b.squash : 1,
          pendingGrow: b.pendingGrow ? 1 : 0
        });
      });
    });
    const totalIn = plants.length;

    const next = Array.from({ length: targetLen }, () => null);
    let fi = 0;
    for (let a = 0; a < active.length && fi < plants.length; a++) {
      next[active[a]] = plants[fi++];
    }
    // Fill any remaining empty active slots
    while (fi < plants.length) {
      let placed = false;
      for (let a = 0; a < active.length; a++) {
        const idx = active[a];
        if (!next[idx]) {
          next[idx] = plants[fi++];
          placed = true;
          break;
        }
      }
      if (!placed) break;
    }
    const reserve = plants.slice(fi);
    const placed = totalIn - reserve.length;
    return { beds: next, reserve, totalIn, placed };
  }

  /** Back-compat: array-only view (reserve discarded — prefer migrateBedsLossless). */
  function migrateBedsArrayLegacy(oldBeds, ghSize) {
    const r = migrateBedsArray(oldBeds, ghSize);
    return r.beds;
  }

  function kitBedsLayout() { return kitBeds; }
  function usingKit() { return !!(map && map.kit); }
  function kitEmptyPot() { return img(KIT_POTS + 'pot-empty.png'); }

  return {
    load, setWide, setTier, plateForTier, ready, getMap, getGrowth, sizeForGh, slotCount, activeSlotIndices, isSlotActive,
    slotDef, planters, outdoorDef, ghInfo, migrateBedsArray, migrateBedsArrayLegacy,
    layerImages, growthStage,
    growthImg, warmImages, loadImg, nearestRootIndex, exclusiveHitIndex, measureExclusiveHits,
    slotFullyReachable, assertAllSlotsReachable, kitBedsLayout, usingKit, kitEmptyPot,
    kitPotStageFile,
    GROWTH_ROOT, GROWTH_SIZE, KIT_POT_ROOT, KIT_POT_SIZE, SIZE_KEYS, BASE, PLATE_W, PLATE_H,
    KIT_PLATE_W, KIT_PLATE_H, LAYOUT_VERSION, TIERS,
    PHONE_W, PHONE_H
  };
})();

window.HGNursery = HGNursery;
