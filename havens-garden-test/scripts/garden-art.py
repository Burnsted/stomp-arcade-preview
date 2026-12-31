"""Greenhouse and flower-bed pictures for wide screens, the big bouquet beds, and the extra flower kinds.
Everything is built from the approved greenhouse, yard and flower art. Run from the game folder."""
import colorsys, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

random.seed(4); np.random.seed(4)
TIERS = 'assets/greenhouse-tiers/'
V2 = 'assets/greenhouse-v2/'
S = 4 / 3                                   # picture pixels per layout unit on the wide plates (1180 x 900)
WW, WH = 1180, 900

# ---------- wooden boxes ----------
def box(im, x0, y0, x1, y1, soil, k, seed=1):
    """A raised bed. (x0,y0)-(x1,y1) in layout units, soil = depth of the soil part, k = pixels per unit."""
    q = 2; r = random.Random(seed)
    pad = 26
    w, h = int((x1 - x0 + 2 * pad) * k * q), int((y1 - y0 + 2 * pad) * k * q)
    t = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(t); u = k * q
    P = lambda x, y: ((x + pad) * u, (y + pad) * u)
    bw, bh = x1 - x0, y1 - y0; lw = max(2, int(1.9 * u)); OUT = (92, 60, 36, 255)
    sh = Image.new('RGBA', (w, h)); sd = ImageDraw.Draw(sh)
    sd.ellipse([*P(-14, bh - 12), *P(bw + 14, bh + 12)], fill=(60, 35, 12, 120)); sh = sh.filter(ImageFilter.GaussianBlur(5 * u))
    inset = 7; rim = 9; top = soil + 2 * rim - 3
    d.polygon([P(inset, 0), P(bw - inset, 0), P(bw, top), P(0, top)], fill=(196, 152, 96, 255), outline=OUT, width=lw)
    a, b, c, e = P(inset + rim, rim - 2), P(bw - inset - rim, rim - 2), P(bw - rim + 1, top - rim), P(rim - 1, top - rim)
    d.polygon([a, b, c, e], fill=(82, 55, 37, 255), outline=(66, 42, 26, 255), width=lw)
    for _ in range(int(bw * soil / 95)):
        v = r.random(); x = r.uniform(inset + rim + 8, bw - inset - rim - 8); y = rim + 4 + v * (soil - 10); s = r.uniform(1, 2.6)
        d.ellipse([*P(x - s, y - s * .8), *P(x + s, y + s * .8)], fill=r.choice([(60, 38, 25, 255), (104, 76, 56, 255), (96, 84, 74, 255)]))
    d.rectangle([*P(0, top), *P(bw, bh)], fill=(173, 122, 74, 255), outline=OUT, width=lw)
    d.rectangle([*P(1, top - 1), *P(bw - 1, top + 3)], fill=(222, 178, 116, 255))
    rows = max(2, round((bh - top) / 26)); ph = (bh - top) / rows
    for i in range(rows):
        y = top + ph * i
        if i: d.line([P(1, y), P(bw - 1, y)], fill=(126, 83, 48, 255), width=int(2.2 * u))
        for _ in range(int(bw / 70)):
            x = r.uniform(24, bw - 80); yy = y + r.uniform(6, ph - 5); d.line([P(x, yy), P(x + r.uniform(20, 48), yy + r.uniform(-1, 1))], fill=(150, 102, 60, 255), width=max(1, int(1.1 * u)))
    for x in (0, bw - 12):
        d.rectangle([*P(x, top), *P(x + 12, bh + 3)], fill=(158, 109, 65, 255), outline=OUT, width=lw)
        for y in (top + 14, bh - 12): d.ellipse([*P(x + 3.6, y - 2.4), *P(x + 8.4, y + 2.4)], fill=(92, 60, 36, 255))
    t = Image.alpha_composite(sh, t).resize((w // q, h // q), Image.LANCZOS)
    im.paste(t, (int((x0 - pad) * k), int((y0 - pad) * k)), t)

# ---------- greenhouse, wide ----------
def greenhouse_wide():
    src = Image.open(TIERS + 'tiers-1.webp').convert('RGB')
    W, H = int(WW * S), int(WH * S)
    im = Image.new('RGB', (W, H), (88, 203, 255))
    wall0, floor0 = 330, 728                                  # beam and floor line in the source
    top = 150                                                 # where the beam lands on the wide plate
    off = top - wall0
    # floor: the same boards, mirrored outward
    f = src.crop((126, 735, 654, 1160)); fl = f.transpose(Image.FLIP_LEFT_RIGHT)
    for j, y in enumerate(range(floor0 + off, H, 425)):
        row = [f, fl, f, fl, f] if j % 2 == 0 else [fl, f, fl, f, fl]
        for i, t in enumerate(row):
            t = t if j % 2 == 0 else t.transpose(Image.FLIP_TOP_BOTTOM)
            im.paste(t, (W // 2 - 264 + (i - 2) * 528, y))
    # back wall: center piece with the doors, then window panels mirrored out to the ends
    c0, c1 = 122, 656
    cx = W // 2 - (390 - c0)
    im.paste(src.crop((c0, wall0, c1, floor0)), (cx, top))
    pl, pr = src.crop((122, wall0, 250, floor0)), src.crop((530, wall0, 658, floor0))
    x, flip = cx, True
    while x > 0:
        t = pl.transpose(Image.FLIP_LEFT_RIGHT) if flip else pl; x -= t.width; im.paste(t, (x, top)); flip = not flip
    x, flip = cx + (c1 - c0), True
    while x < W:
        t = pr.transpose(Image.FLIP_LEFT_RIGHT) if flip else pr; im.paste(t, (x, top)); x += t.width; flip = not flip
    d = ImageDraw.Draw(im)                                     # a clean post over every join
    for i in range(1, 6):
        for px in (cx - i * 128, cx + (c1 - c0) + i * 128):
            d.rectangle([px - 8, top + 10, px + 8, floor0 + off - 4], fill=(244, 236, 230)); d.line([px - 8, top + 10, px - 8, floor0 + off - 4], fill=(170, 152, 140), width=2); d.line([px + 8, top + 10, px + 8, floor0 + off - 4], fill=(170, 152, 140), width=2)
    # roof: white bars from every wall post up to the ridge side, same colors as the wall
    q = 2; roof = Image.new('RGB', (W * q, top * q), (88, 203, 255)); d = ImageDraw.Draw(roof)
    def bar(x0, y0, x1, y1, w):
        d.line([x0 * q, y0 * q, x1 * q, y1 * q], fill=(170, 152, 140), width=int((w + 5) * q)); d.line([x0 * q, y0 * q, x1 * q, y1 * q], fill=(244, 236, 230), width=int(w * q))
    for i in range(-6, 7): bar(W / 2 + i * 128, top, W / 2 + i * 172, -10, 11)
    bar(0, top * .42, W, top * .42, 10)
    im.paste(roof.resize((W, top), Image.LANCZOS), (0, 0))
    d = ImageDraw.Draw(im); d.rectangle([0, top - 1, W, top + 17], fill=(244, 236, 230)); d.line([0, top - 1, W, top - 1], fill=(150, 132, 120), width=3); d.line([0, top + 18, W, top + 18], fill=(170, 152, 140), width=3)
    # soft shade where the floor meets the wall
    fy = floor0 + off; g = Image.new('L', (W, H), 0); gd = ImageDraw.Draw(g)
    for i in range(46): gd.line([0, fy + i, W, fy + i], fill=int(70 * (1 - i / 46)))
    im.paste((92, 54, 22), (0, 0), g)
    return im

L0, L1, R0, R1 = 34, 496, 684, 1146                            # the aisle between is Haven's
def tier_plates():
    base = greenhouse_wide()
    for tier in (1, 2, 3):
        im = base.copy()
        if tier >= 2: box(im, L0 + 26, 500, L1 + 6, 632, 44, S, 3)
        if tier >= 3: box(im, R0 - 6, 500, R1 - 26, 632, 44, S, 4)
        box(im, L0, 700, L1, 862, 52, S, 1); box(im, R0, 700, R1, 862, 52, S, 2)
        im.save(TIERS + f'wide-{tier}.webp', quality=88, method=6)

# ---------- the yard with two bouquet beds ----------
def grass(w, h, src):
    """Overlap soft-edged bands of the painted lawn."""
    p = src.crop((0, 1156, 585, 1266)); out = Image.new('RGB', (w, h)); m = Image.new('L', p.size, 255); md = ImageDraw.Draw(m)
    for i in range(34): md.line([0, i, 585, i], fill=int(i * 7.5))
    for j, y in enumerate(range(-34, h, 74)):
        for x in range(-585 + (j * 211) % 585, w, 585):
            t = p.transpose(Image.FLIP_LEFT_RIGHT) if (x // 585 + j) % 2 else p
            out.paste(t, (x, y), m)
    return out

def yard(wide):
    src = Image.open(V2 + 'plates/outdoor-empty.webp').convert('RGB')
    if wide:
        k = S; W, H = int(WW * k), int(WH * k); z = 1.5
        hz = 690                                               # last row of the painted view that is kept
        s = src.resize((int(585 * z), int(1266 * z)), Image.LANCZOS)
        trees = s.crop((0, 0, int(186 * z), s.height)); X0 = (W - s.width) // 2 + 40; yo = int(585 * k) - int(hz * z)
        im = Image.new('RGB', (W, H)); im.paste(grass(int(W / z) + 1, int(H / z) + 1, src).resize((int((int(W / z) + 1) * z), int((int(H / z) + 1) * z)), Image.LANCZOS), (0, 0))
        view = Image.new('RGB', (W, int(hz * z)))
        fl = trees.transpose(Image.FLIP_LEFT_RIGHT); tw = trees.width     # mirrored neighbors join without a seam
        for i in range(1, 4): view.paste(fl if i % 2 else trees, (X0 - tw * i, 0))
        for i in range(4): view.paste(trees if i % 2 else fl, (X0 + int(557 * z) - int(78 * z) + tw * i, 0))
        full = s.crop((0, 0, s.width, view.height)); m = Image.new('L', full.size, 255); md = ImageDraw.Draw(m)
        for i in range(60): md.line([m.width - 1 - i, 0, m.width - 1 - i, m.height], fill=int(i * 4.25))
        view.paste(full, (X0, 0), m)
        grove = Image.new('RGB', (tw * 2, view.height)); grove.paste(fl, (0, 0)); grove.paste(trees, (tw, 0)); grove = grove.crop((int(78 * z), 0, tw * 2, int(588 * z)))
        g = np.asarray(grove).astype(int); mk = Image.fromarray((((g[..., 1] > g[..., 2] + 14)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1))
        view.paste(grove, (X0 + int(557 * z), 0), mk)
        beds = [(96, 590, 536, 800, 92), (644, 590, 1084, 800, 92)]
    else:
        k = 2; W, H = 780, 1688; z = 780 / 585; hz = 690
        s = src.resize((780, 1688), Image.LANCZOS); im = grass(585, 1266, src).resize((780, 1688), Image.LANCZOS)
        view = s.crop((0, 0, 780, int(hz * z))); yo = 0
        beds = [(8, 580, 190, 736, 66), (200, 580, 382, 736, 66)]
    m = Image.new('L', view.size, 255); md = ImageDraw.Draw(m)
    for i in range(70): md.line([0, view.height - 1 - i, W, view.height - 1 - i], fill=int(i * 3.64))
    im.paste(view, (0, yo), m)
    for i, (a, b, c, e, soil) in enumerate(beds): box(im, a, b, c, e, soil, k, 11 + i)
    im.save(V2 + 'plates/beds-' + ('wide' if wide else 'tall') + '.webp', quality=88, method=6)

# ---------- more kinds of flowers ----------
def recolor(species, new, keep, change):
    for stage in ('2-bud', '3-bloom'):
        a = np.asarray(Image.open(V2 + f'growth/{species}-{stage}.webp').convert('RGBA')).astype(float) / 255
        hsv = np.asarray(Image.fromarray((a[..., :3] * 255).astype('uint8')).convert('HSV')).astype(float) / 255
        m = keep(hsv) & (a[..., 3] > 0)
        out = change(a[..., :3], hsv)
        soft = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6))).astype(float)[..., None] / 255
        rgb = a[..., :3] * (1 - soft) + np.clip(out, 0, 1) * soft
        Image.fromarray((np.dstack([rgb, a[..., 3]]) * 255).round().astype('uint8')).save(V2 + f'growth/{new}-{stage}.webp', quality=92)

def tint(color):
    """Same light and shade, new color."""
    c = np.array(color, float) / 255
    def f(rgb, hsv):
        v = hsv[..., 2:3]; lum = rgb @ np.array([.3, .59, .11]); hi = np.clip((lum[..., None] - .45) / .55, 0, 1)
        base = c * (v ** 1.15); return base + (1 - base) * hi * .28
    return f

def head(new, stem_from, stem_top, draw):
    """Bud and bloom drawn in the same outlined style, on an existing stem and leaves."""
    for stage, name in ((2, '2-bud'), (3, '3-bloom')):
        st = Image.open(V2 + f'growth/{stem_from}-' + (name if stem_from == 'tulip' else '2-bud') + '.webp').convert('RGBA'); a = np.asarray(st).copy()
        yy = np.arange(224)[:, None]; cut = stem_top[stage]
        a[..., 3] = np.where((yy < cut), 0, a[..., 3]); st = Image.fromarray(a).resize((448, 448), Image.LANCZOS)
        q = 4; t = Image.new('RGBA', (224 * q, 224 * q)); draw(ImageDraw.Draw(t), q, stage, cut)
        Image.alpha_composite(st, t.resize((448, 448), Image.LANCZOS)).save(V2 + f'growth/{new}-{name}.webp', quality=92)

def blob(d, q, cx, cy, rx, ry, ang, fill, line, w=1.6, shine=None):
    pts = []
    for i in range(48):
        t = i / 48 * math.tau; x, y = math.cos(t) * rx, math.sin(t) * ry; c, s = math.cos(ang), math.sin(ang); pts.append(((cx + x * c - y * s) * q, (cy + x * s + y * c) * q))
    d.polygon(pts, fill=fill); d.line(pts + pts[:2], fill=line, width=int(w * q), joint='curve')
    if shine:
        c, s = math.cos(ang), math.sin(ang); hx, hy = cx - ry * .25 * -s * 0 + rx * .28 * c, cy + rx * .28 * s
        pts = [((hx + math.cos(i / 24 * math.tau) * rx * .42 * c - math.sin(i / 24 * math.tau) * ry * .42 * s) * q, (hy + math.cos(i / 24 * math.tau) * rx * .42 * s + math.sin(i / 24 * math.tau) * ry * .42 * c) * q) for i in range(24)]
        d.polygon(pts, fill=shine)

def stem(d, q, y0, y1, w=5):
    d.line([112 * q, y0 * q, 112 * q, y1 * q], fill=(38, 92, 40, 255), width=int((w + 3) * q)); d.line([112 * q, y0 * q, 112 * q, y1 * q], fill=(98, 176, 62, 255), width=int(w * q))

def rose(d, q, stage, cut):
    L = (128, 30, 62, 255); A, B, C = (226, 74, 112, 255), (240, 108, 140, 255), (248, 146, 170, 255)
    r, cy = (38, 78) if stage == 3 else (20, 84)
    stem(d, q, cy, cut + 6)
    for a in (-.9, .9, math.pi / 2): blob(d, q, 112 + math.cos(a + math.pi / 2) * r * .5, cy + r * .75, r * .5, r * .2, a * .5 + math.pi / 2 * .2, (92, 168, 60, 255), (38, 92, 40, 255), 1.4)
    for i in range(5):
        a = i / 5 * math.tau - math.pi / 2; blob(d, q, 112 + math.cos(a) * r * .5, cy + math.sin(a) * r * .46, r * .58, r * .52, a, A, L)
    for i in range(4):
        a = i / 4 * math.tau + .5; blob(d, q, 112 + math.cos(a) * r * .28, cy - 1 + math.sin(a) * r * .25, r * .44, r * .38, a, B, L)
    blob(d, q, 112, cy - 2, r * .36, r * .33, 0, C, L)
    pts = [((112 + math.cos(t * .55) * t * r * .022) * q, (cy - 2 + math.sin(t * .55) * t * r * .02) * q) for t in np.linspace(1, 14, 60)]; d.line(pts, fill=L, width=int(1.6 * q), joint='curve')

def poppy(d, q, stage, cut):
    L = (150, 44, 14, 255)
    if stage == 2:
        stem(d, q, 92, cut + 6); blob(d, q, 112, 84, 15, 21, 0, (112, 178, 74, 255), (38, 92, 40, 255)); d.pieslice([100 * q, 62 * q, 124 * q, 100 * q], 235, 305, fill=(255, 122, 48, 255), outline=L, width=int(1.4 * q)); return
    stem(d, q, 80, cut + 6)
    for a, f in ((-math.pi / 2, (246, 104, 40, 255)), (math.pi, (255, 126, 56, 255)), (0, (255, 126, 56, 255)), (math.pi / 2, (255, 148, 78, 255))):
        blob(d, q, 112 + math.cos(a) * 21, 76 + math.sin(a) * 18, 27, 31, a, f, L, 1.7, tuple(min(255, c + 22) for c in f[:3]) + (255,))
    blob(d, q, 112, 76, 12, 11, 0, (60, 42, 52, 255), (34, 22, 28, 255)); blob(d, q, 112, 75, 5, 4.5, 0, (142, 186, 88, 255), (52, 90, 40, 255), 1)
    for i in range(12):
        a = i / 12 * math.tau; x, y = 112 + math.cos(a) * 16, 76 + math.sin(a) * 14.5; d.ellipse([(x - 1.6) * q, (y - 1.6) * q, (x + 1.6) * q, (y + 1.6) * q], fill=(48, 32, 40, 255))

def pansy(d, q, stage, cut):
    L = (66, 34, 110, 255); P, V, Y = (134, 84, 204, 255), (164, 118, 226, 255), (255, 214, 84, 255)
    if stage == 2:
        stem(d, q, 92, cut + 6); blob(d, q, 105, 82, 12, 19, .25, P, L); blob(d, q, 119, 82, 12, 19, -.25, V, L); blob(d, q, 112, 97, 13, 7, 0, (92, 168, 60, 255), (38, 92, 40, 255)); return
    stem(d, q, 80, cut + 6)
    for x, y, a, f in ((94, 56, -1.9, P), (130, 56, -1.24, P), (83, 82, 2.9, V), (141, 82, .24, V)): blob(d, q, x, y, 25, 22, a, f, L, 1.7, tuple(min(255, c + 16) for c in f[:3]) + (255,))
    blob(d, q, 112, 98, 27, 23, 0, Y, (170, 112, 16, 255), 1.7)
    for a in (-.62, -.2, .2, .62): d.line([112 * q, 84 * q, (112 + math.sin(a) * 23) * q, (84 + math.cos(a) * 22) * q], fill=(92, 48, 130, 255), width=int(2 * q))
    for s in (-1, 1): d.line([(112 + s * 4) * q, 78 * q, (112 + s * 19) * q, 73 * q], fill=(64, 30, 104, 255), width=int(2.4 * q))
    blob(d, q, 112, 81, 6, 5, 0, (255, 244, 190, 255), (170, 112, 16, 255), 1.2)

def lavender(d, q, stage, cut):
    L = (84, 52, 140, 255); top, n = (28, 8) if stage == 3 else (52, 5)
    stem(d, q, top + 10, cut + 6, 4)
    for i in range(n):
        y = top + 8 + i * 11.5; r = 7.5 + min(i, 4) * 1.5 if stage == 3 else 6 + i * .8
        for s in (-1, 1): blob(d, q, 112 + s * r * 1.05, y + 2, r, r * .68, s * -.5, (150, 112, 214, 255), L, 1.4)
        blob(d, q, 112, y, r * .82, r * .78, 0, (182, 150, 236, 255), L, 1.4)
    blob(d, q, 112, top, 6, 8, 0, (190, 160, 240, 255), L, 1.4)

def flowers():
    white = lambda h: (h[..., 1] < .2) & (h[..., 2] > .62)
    red = lambda h: ((h[..., 0] > .9) | (h[..., 0] < .045)) & (h[..., 1] > .3)
    gold = lambda h: (h[..., 0] > .075) & (h[..., 0] < .165) & (h[..., 1] > .5) & (h[..., 2] > .62)
    blue = lambda h: (h[..., 0] > .55) & (h[..., 0] < .74) & (h[..., 1] > .18)
    pinkish = lambda rgb, h: rgb * np.array([1.0, .68, .8]) + np.array([.02, 0, 0])
    recolor('daisy', 'pinkdaisy', white, pinkish)
    recolor('tulip', 'yellowtulip', red, tint((255, 206, 40))); recolor('tulip', 'purpletulip', red, tint((168, 92, 220)))
    recolor('sunflower', 'redsunflower', gold, tint((226, 92, 36))); recolor('bluebell', 'pinkbell', blue, tint((246, 122, 176)))
    head('rose', 'daisy', {2: 122, 3: 122}, rose); head('poppy', 'daisy', {2: 122, 3: 122}, poppy)
    head('pansy', 'daisy', {2: 122, 3: 122}, pansy); head('lavender', 'tulip', {2: 122, 3: 118}, lavender)
    for sp in ('pinkdaisy', 'yellowtulip', 'purpletulip', 'redsunflower', 'pinkbell', 'rose', 'poppy', 'pansy', 'lavender'):
        b = Image.open(V2 + f'growth/{sp}-3-bloom.webp').convert('RGBA'); b.crop(b.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()).save(f'assets/flowers/{sp}.webp', quality=92)
    base = {'pinkdaisy': 'daisy', 'yellowtulip': 'tulip', 'purpletulip': 'tulip', 'redsunflower': 'sunflower', 'pinkbell': 'bluebell', 'rose': 'sunflower', 'poppy': 'daisy', 'pansy': 'daisy', 'lavender': 'bluebell'}
    p = V2 + 'maps/growth.json'; g = json.load(open(p)); g['sprites'] = [s for s in g['sprites'] if s['species'] not in base]
    names = ['seedling', 'leaves', 'bud', 'bloom']
    for sp, b in base.items():
        for i, n in enumerate(names):
            f = f'growth/{sp if i > 1 else b}-{i}-{n}.webp'
            g['sprites'].append({'species': sp, 'stage': i, 'stageName': n, 'file': f, 'canvas': [224, 224], 'rootX': 112, 'rootY': 208, 'suggestedPlateScale': .48})
    json.dump(g, open(p, 'w'), indent=2)

if __name__ == '__main__':
    tier_plates(); yard(True); yard(False); flowers()
