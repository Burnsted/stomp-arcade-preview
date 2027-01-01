/**
 * Paints the Firefly Night art in the same storybook style as the butterflies and the bee:
 * soft fuzz, brush texture, cream wings, warm yellow-green light. All original, drawn stroke by stroke.
 *   node scripts/firefly-art.mjs     (needs Playwright with Chrome)
 * Writes assets/runner/firefly-1.webp and -2.webp (wings up, wings out) and
 * assets/firefly/lantern-off, lantern-on (.webp). The jar is made by scripts/firefly-jar.mjs.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage();
const art = await p.evaluate(() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const span = (a, z) => a + (z - a) * rnd();
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  /** A color part way along a list of colors; u from 0 to 1. */
  const mix = (list, u, a = 1) => {
    const t = Math.max(0, Math.min(0.9999, u)) * (list.length - 1), i = t | 0, c = hex(list[i]), d = hex(list[i + 1]);
    return 'rgba(' + c.map((v, k) => Math.round(v + (d[k] - v) * (t - i))).join() + ',' + a + ')';
  };
  const sheet = (w, h, scale, draw) => {
    const c = document.createElement('canvas'); c.width = w * scale * 2; c.height = h * scale * 2;
    const x = c.getContext('2d'); x.scale(scale * 2, scale * 2); x.lineCap = x.lineJoin = 'round'; draw(x);
    const o = document.createElement('canvas'); o.width = w * scale; o.height = h * scale;      // painted at twice the size, then made smooth
    const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, o.width, o.height);
    return o.toDataURL('image/webp', 0.93);
  };

  /** A fuzzy ball: short hairs pointing out from (hx, hy), lit from the upper left. */
  function fuzz(x, cx, cy, rx, ry, turn, colors, n, len, width = 0.8) {
    x.save(); x.translate(cx, cy); x.rotate(turn);
    x.fillStyle = mix(colors, 0.45); x.beginPath(); x.ellipse(0, 0, rx * 0.97, ry * 0.97, 0, 0, 7); x.fill();
    const hairs = [];
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); hairs.push([a, r]); }
    hairs.sort((q, w) => w[1] - q[1]);
    const lx = Math.cos(-2.2 - turn), ly = Math.sin(-2.2 - turn);
    hairs.forEach(([a, r]) => {
      const px = Math.cos(a) * r * rx, py = Math.sin(a) * r * ry, out = a + span(-0.45, 0.45), l = len * span(0.6, 1.25) * (0.75 + r * 0.3);
      const lit = 0.5 - (Math.cos(a) * lx + Math.sin(a) * ly) * r * 0.42 + (r > 0.86 ? 0.1 : 0) + span(-0.13, 0.13);
      x.strokeStyle = mix(colors, lit, 0.85); x.lineWidth = width * span(0.7, 1.3);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(out) * l * 0.5, py + Math.sin(out) * l * 0.5, px + Math.cos(out + 0.25) * l, py + Math.sin(out + 0.25) * l); x.stroke();
    });
    x.restore();
  }
  /** Brush dabs inside whatever path is set as the clip. */
  function dabs(x, n, box, colors, angle, len, width, a, shade) {
    for (let i = 0; i < n; i++) {
      const px = span(box[0], box[2]), py = span(box[1], box[3]), t = angle(px, py) + span(-0.25, 0.25), l = len * span(0.5, 1.4);
      x.strokeStyle = mix(colors, shade(px, py) + span(-0.14, 0.14), a * span(0.5, 1)); x.lineWidth = width * span(0.5, 1.4);
      x.beginPath(); x.moveTo(px - Math.cos(t) * l / 2, py - Math.sin(t) * l / 2); x.lineTo(px + Math.cos(t) * l / 2, py + Math.sin(t) * l / 2); x.stroke();
    }
  }

  /* ---------- the firefly, 200 x 200, facing right ---------- */
  function wing(x, rootX, rootY, turn, size) {
    x.save(); x.translate(rootX, rootY); x.rotate(turn); x.scale(size, size);
    const shape = () => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-20, -18, -34, -50, -25, -76); x.bezierCurveTo(-18, -94, 10, -94, 18, -74); x.bezierCurveTo(26, -50, 14, -20, 0, 0); x.closePath(); };
    x.save(); shape(); x.fillStyle = 'rgba(250,243,222,0.93)'; x.fill(); x.clip();
    dabs(x, 420, [-36, -96, 28, 0], ['#fffdf2', '#f6ecd0', '#e6d6b2', '#c9d6c4'], (px, py) => Math.atan2(py, px), 13, 2, 0.38, (px, py) => 0.35 + (px + 5) / 90 - py / 700);
    x.strokeStyle = 'rgba(158,130,92,0.6)'; x.lineWidth = 1.05;
    [[-22, -70, -20, -34], [-10, -84, -9, -42], [5, -84, 1, -42], [16, -68, 9, -32]].forEach(([ex, ey, mx, my]) => { x.beginPath(); x.moveTo(0, -2); x.quadraticCurveTo(mx, my, ex, ey); x.stroke(); });
    [[-17, -46, -3, -55], [-3, -55, 12, -48], [-20, -64, -6, -70], [-6, -70, 13, -65]].forEach(([ax, ay, bx, by]) => { x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 5, bx, by); x.stroke(); });
    x.restore();
    shape(); x.strokeStyle = 'rgba(128,96,60,0.85)'; x.lineWidth = 1.5; x.stroke();
    x.restore();
  }
  function tail(x) {
    x.save(); x.translate(64, 134); x.rotate(-0.66);
    const shape = () => { x.beginPath(); x.moveTo(42, -15); x.bezierCurveTo(20, -36, -20, -37, -39, -19); x.bezierCurveTo(-52, -7, -51, 13, -38, 22); x.bezierCurveTo(-17, 36, 22, 33, 42, 15); x.closePath(); };
    x.save(); shape(); x.clip();
    const g = x.createRadialGradient(-12, -3, 3, -8, 0, 50);
    g.addColorStop(0, '#fffff0'); g.addColorStop(0.4, '#fffb9a'); g.addColorStop(0.75, '#f0ec55'); g.addColorStop(1, '#bcc437');
    x.fillStyle = g; x.fillRect(-60, -45, 120, 90);
    const deep = (px, py) => Math.hypot((px + 12) / 52, (py + 3) / 36);
    dabs(x, 900, [-52, -38, 44, 36], ['#ffffe6', '#fffda0', '#f6f066', '#d9dc45', '#a5b235'], () => 1.57, 9, 1.8, 0.4, deep);
    [23, 3, -17, -34].forEach((bx, i) => {                                             // soft rings, like the bee's stripes
      for (let j = 0; j < 190; j++) {
        const u = span(-1, 1), py = u * 36, px = bx - (1 - u * u) * 7 + span(-1.9, 1.9);
        x.strokeStyle = mix(['#d3a23a', '#9c7a24', '#6d6a1e'], 0.25 + Math.abs(u) * 0.6 + span(-0.15, 0.15), i === 3 ? 0.4 : 0.62); x.lineWidth = span(0.7, 1.3);
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + span(-3, -0.6), py + span(-1.2, 1.2)); x.stroke();
      }
    });
    x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.ellipse(-24, -18, 13, 4.6, -0.32, 0, 7); x.fill();
    x.restore();
    for (let i = 0; i < 260; i++) {                                                     // a fuzzy edge instead of an ink line
      const a = span(0.5, 5.8), ex = -4 + Math.cos(a) * 46, ey = Math.sin(a) * 32;
      x.strokeStyle = mix(['#f6f47c', '#cfd544', '#98a532'], 0.5 + Math.sin(a) * 0.4 + span(-0.15, 0.15), 0.8); x.lineWidth = span(0.6, 1.2);
      x.beginPath(); x.moveTo(ex * 0.97, ey * 0.95); x.lineTo(ex * 0.97 + Math.cos(a) * span(1, 3.4), ey * 0.95 + Math.sin(a) * span(1, 3.4)); x.stroke();
    }
    x.restore();
  }
  function firefly(up) {
    return (x) => {
      const brown = ['#f0c48c', '#d79c5f', '#b87643', '#8f5530', '#673a22'], coral = ['#ffc0a4', '#f58e76', '#e56a5a', '#c04b45', '#933634'];
      wing(x, 105, 96, up ? 0.42 : 0.86, 0.86);
      wing(x, 98, 96, up ? -0.34 : -0.86, 1.03);
      tail(x);
      x.strokeStyle = '#5b351f'; x.lineWidth = 3;                                       // little legs with round feet
      [[103, 132, 99, 144, 93, 149], [115, 136, 115, 148, 110, 154], [127, 133, 131, 143, 128, 150]].forEach(([a, c, d, e, f, g]) => {
        x.beginPath(); x.moveTo(a, c); x.quadraticCurveTo(d, e, f, g); x.stroke(); x.fillStyle = '#5b351f'; x.beginPath(); x.ellipse(f - 1, g + 0.5, 3.2, 2.3, -0.3, 0, 7); x.fill();
      });
      fuzz(x, 113, 115, 23, 21, 0.2, coral, 1900, 4.4, 0.75);                                   // the coat, in Haven's dress color
      [[103, 114], [117, 124], [121, 109]].forEach(([dx, dy]) => {                      // with her white flowers on it
        x.fillStyle = '#fff6e6'; for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; x.beginPath(); x.ellipse(dx + Math.cos(a) * 2.5, dy + Math.sin(a) * 2.5, 2.1, 1.6, a, 0, 7); x.fill(); }
        x.fillStyle = '#f6c445'; x.beginPath(); x.arc(dx, dy, 1.4, 0, 7); x.fill();
      });
      x.strokeStyle = '#5b351f'; x.lineWidth = 2.1;                                     // feelers, tipped with light
      [[138, 58, 134, 36, 144, 26], [154, 57, 160, 38, 173, 34]].forEach(([a, c, d, e, f, g]) => {
        x.beginPath(); x.moveTo(a, c); x.quadraticCurveTo(d, e, f, g); x.stroke();
        const t = x.createRadialGradient(f, g, 0, f, g, 10); t.addColorStop(0, 'rgba(244,255,140,0.9)'); t.addColorStop(1, 'rgba(230,250,100,0)');
        x.fillStyle = t; x.beginPath(); x.arc(f, g, 10, 0, 7); x.fill();
        fuzz(x, f, g, 4.2, 4.2, 0, ['#ffffd8', '#f3fa84', '#cfe04a', '#9fb52f'], 130, 2.2, 0.6);
      });
      fuzz(x, 148, 87, 33, 31, 0, brown, 3600, 4.8, 0.75);
      x.fillStyle = 'rgba(240,120,104,0.42)';                                           // face, like the bee's: round dark eyes and a small smile
      x.beginPath(); x.ellipse(133, 98, 6.8, 4.8, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(171, 97, 5, 4.4, 0, 0, 7); x.fill();
      [[140, 86, 6.8, 8.8], [166, 86, 6.1, 8.3]].forEach(([ex, ey, rx, ry]) => {
        x.fillStyle = '#22140d'; x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, 7); x.fill();
        x.fillStyle = 'rgba(120,74,44,0.75)'; x.beginPath(); x.ellipse(ex, ey + 3, rx * 0.62, ry * 0.42, 0, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + 2, ey - 3.3, 2.5, 0, 7); x.fill(); x.beginPath(); x.arc(ex - 1.6, ey + 2.6, 0.95, 0, 7); x.fill();
      });
      x.strokeStyle = '#4a2715'; x.lineWidth = 2; x.beginPath(); x.moveTo(146.500, 99); x.quadraticCurveTo(153, 106, 160, 98.500); x.stroke();
    };
  }

  /* ---------- the garden lantern, 120 x 200; the flame is at (74, 72), the foot at y 192 ---------- */
  const lantern = (lit) => (x) => {
    const wood = ['#d9a66c', '#b97f49', '#935c33', '#6b3f24'], ink = '#4a2c1a';
    const part = (path, box, colors, ang, sh) => { path(); x.fillStyle = colors[1]; x.fill(); x.save(); path(); x.clip(); dabs(x, 200, box, colors, () => ang, 14, 1.9, 0.6, sh); x.restore(); path(); x.lineWidth = 2.6; x.strokeStyle = ink; x.stroke(); };
    part(() => { x.beginPath(); x.moveTo(24, 192); x.lineTo(26, 40); x.bezierCurveTo(26, 14, 52, 8, 78, 14); x.lineTo(78, 23); x.bezierCurveTo(56, 18, 37, 22, 37, 42); x.lineTo(38, 192); x.closePath(); }, [20, 6, 82, 194], wood, 1.57, (px) => (px - 22) / 20);
    x.strokeStyle = ink; x.lineWidth = 2.6; x.beginPath(); x.arc(74, 27, 5, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { x.strokeStyle = mix(['#a9cf62', '#6fa545', '#4c7f36'], rnd()); x.lineWidth = 3; const bx = span(16, 48); x.beginPath(); x.moveTo(bx, 194); x.quadraticCurveTo(bx, 184, bx + span(-8, 8), 194 - span(10, 22)); x.stroke(); }
    // glass
    const pane = () => { x.beginPath(); x.moveTo(55, 52); x.lineTo(93, 52); x.lineTo(98, 96); x.lineTo(50, 96); x.closePath(); };
    x.save(); pane(); x.clip();
    if (lit) { const g = x.createRadialGradient(74, 76, 2, 74, 74, 34); g.addColorStop(0, '#fffff0'); g.addColorStop(0.4, '#fbff9c'); g.addColorStop(1, '#eec94a'); x.fillStyle = g; x.fillRect(46, 48, 56, 52); dabs(x, 170, [48, 50, 100, 98], ['#fffff0', '#fbf694', '#f3d755'], () => 1.57, 13, 2.2, 0.35, (px, py) => Math.hypot(px - 74, py - 76) / 34); }
    else { x.fillStyle = '#6d7f9e'; x.fillRect(46, 48, 56, 52); dabs(x, 220, [48, 50, 100, 98], ['#a9bccd', '#7d90ad', '#556887'], () => 1.57, 14, 2.4, 0.45, (px, py) => (px - 48) / 60 + (py - 50) / 130); }
    x.fillStyle = 'rgba(255,255,255,' + (lit ? 0.7 : 0.4) + ')'; x.beginPath(); x.moveTo(59, 57); x.lineTo(65, 57); x.lineTo(62, 88); x.lineTo(56, 88); x.closePath(); x.fill();
    x.restore(); pane(); x.lineWidth = 3; x.strokeStyle = ink; x.stroke(); x.lineWidth = 2.2; x.beginPath(); x.moveTo(74, 52); x.lineTo(74, 59); x.moveTo(74, 90); x.lineTo(74, 96); x.stroke();
    if (!lit) { x.strokeStyle = 'rgba(60,46,40,0.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(74, 90); x.lineTo(74, 78); x.stroke(); }
    // roof and base
    part(() => { x.beginPath(); x.moveTo(44, 53); x.quadraticCurveTo(62, 46, 68, 32); x.lineTo(80, 32); x.quadraticCurveTo(86, 46, 104, 53); x.closePath(); }, [42, 30, 106, 54], ['#f2917c', '#dc6f5f', '#b84f48', '#8d3a37'], 0.1, (px, py) => (py - 30) / 26 + (px - 74) / 130);
    part(() => { x.beginPath(); x.roundRect(46, 95, 56, 10, 3); }, [44, 94, 104, 106], wood, 0, (px, py) => (py - 94) / 12);
  };

  return {
    'runner/firefly-1': sheet(200, 200, 2, firefly(true)), 'runner/firefly-2': sheet(200, 200, 2, firefly(false)),
    'firefly/lantern-off': sheet(120, 200, 2, lantern(false)), 'firefly/lantern-on': sheet(120, 200, 2, lantern(true))
  };
});
mkdirSync(new URL('../assets/firefly/', import.meta.url), { recursive: true });
for (const name in art) writeFileSync(new URL(`../assets/${name}.webp`, import.meta.url), Buffer.from(art[name].split(',')[1], 'base64'));
await b.close();
