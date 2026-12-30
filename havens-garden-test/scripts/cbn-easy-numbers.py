#!/usr/bin/env python3
"""
Color Book: big readable numbers and a steady climb from easy to detailed.

For every gallery picture this
  * finds the drawing's own box, so the game can show it large and never stretched
  * erases the tiny numbers baked into the line art (the game draws big ones)
  * numbers every space big enough to read it on a phone; a tiny space colors
    itself together with the nearest space, so nothing is ever ready-colored
  * gives a few spaces the color a child expects, and numbers paper that had none

Needs numpy, scipy, Pillow. Reads the original art from git so it can be run again:
  python3 scripts/cbn-easy-numbers.py <folder with the original cbn-source files>
Writes assets/cbn-source/*-ink.png and js/cbn-easy.js.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
DEBUG = 'debug' in sys.argv
OUT = ROOT / 'assets/cbn-source'
PHONE, TABLET = (350, 540), (900, 690)
MIN_PHONE, MIN_TABLET = 4.7, 8.4    # smallest circle, in screen px, for the one number size (tablet first)

HEX = {1: '#FFD63C', 2: '#96D9F5', 3: '#83C363', 4: '#F69CBD', 5: '#EF6060', 6: '#D49A5C', 7: '#B59BDF', 8: '#795542', 9: '#FFEDC2'}
# Colors a child expects (a yellow chick, green leaves, two eyes that match): picture -> crayon -> space ids
RECOLOR = {
    'page-03-ladybug-daisy-easy': {4: [1, 3, 16, 18, 29, 30, 33, 34]},
    'page-04-butterfly-sunflower-easy': {6: [12, 15, 19, 27, 29, 30, 31, 32], 7: [6, 9], 8: [5, 13]},
    'page-05-grasshopper-grass-easy': {1: [21, 22, 23, 25], 3: [55], 6: [14, 66], 7: [29]},
    'page-09-watering-can-tulips-easy': {1: [40, 42], 2: [36, 39, 41, 43, 44], 7: [19, 22, 23, 24]},
    'page-27-garden-worm-medium': {9: [4]},
    'page-06-hive-close-easy': {2: [6]},
    'page-34-baby-chick-medium': {1: [13, 19, 21], 2: [25, 30, 32], 3: [22, 23, 28], 6: [7, 9, 12, 26, 27],
                                  7: [4, 6, 8, 11, 14, 15, 16, 17, 18, 20], 8: [1, 3], 9: [2, 5, 10, 24, 29, 31]},
    'page-23-ant-medium': {3: [2], 4: [11, 13], 7: [3, 5], 5: [6, 14, 17], 6: [12, 15, 19, 20, 21, 22, 23, 25, 27], 9: [7, 8, 9, 10]},
    'page-29-owl-medium': {1: [3, 4, 7, 15, 16], 3: [12], 6: [1], 8: [8, 9, 13, 14], 9: [5, 6, 10]},
    'page-31-cow-medium': {1: [21, 23], 2: [26, 31, 32, 39, 40, 42, 43], 3: [1], 4: [9, 22, 24, 29, 30, 34, 36], 5: [10, 11, 18],
                           6: [2, 4, 14, 15, 49, 50, 51, 52], 7: [6], 9: [7, 8, 20, 41]},
    'page-33-horse-medium': {2: [6], 3: [13], 7: [1], 8: [16, 17, 18, 19], 9: [7, 8]},
    'page-21-snail-medium': {4: [23], 5: [5, 9, 28], 9: [12, 13, 14, 15]},
    'page-28-turtle-medium': {1: [22, 24, 36], 2: [35, 39], 3: [38], 4: [11], 5: [18, 19], 6: [2], 9: [4, 5, 6, 42, 43, 44, 45, 46, 47, 48, 49]},
    'page-32-red-barn-medium': {3: [2, 4, 18, 19, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 47, 48, 49, 50], 5: [3, 7, 8],
                                6: [11, 13, 15, 16, 17, 26, 27, 28, 29, 30, 31, 43, 44, 45, 46], 8: [10, 20, 21, 22, 23, 24, 25]},
    'page-25-treehouse-medium': {3: [2, 7, 8, 10, 11, 15, 17, 19, 21], 6: [3, 4], 8: [22, 23, 24, 26, 28, 30, 32]},
    'page-22-collection-jars-medium': {1: [18, 37, 44], 3: [30, 61, 62], 4: [27, 28, 31, 33, 40, 41, 47, 48],
                                       5: [32, 34, 35, 39, 42, 49, 50, 52, 53, 54], 6: [5, 20],
                                       7: [36, 38, 43, 45, 46, 51, 55, 56, 57, 58]},
    'page-26-picnic-medium': {1: [56], 2: [50], 3: [5, 7, 19, 60, 61, 62, 63], 4: [49], 5: [20], 6: [4, 10, 11, 13, 15]},
}
# Paper that had no number at all: picture -> (crayon, a point inside it, in map pixels)
PAINT = {
    'page-34-baby-chick-medium': [(1, 257, 411), (3, 418, 558)],
    'page-04-butterfly-sunflower-easy': [(3, 200, 840), (3, 437, 788), (3, 312, 900)],
    'page-03-ladybug-daisy-easy': [(3, 452, 825)],
}

# Small closed paper that had no number either: picture -> (x0, y0, x1, y1, crayon), first match wins, in map pixels
TINT = {
    'page-18-watering-can': [(130, 575, 165, 610, 1)],
    'page-01-bee-close-easy': [(300, 100, 585, 480, 2), (80, 295, 118, 335, 1), (185, 545, 340, 632, 6), (400, 640, 460, 715, 1),
                               (0, 480, 200, 640, 7), (0, 545, 420, 790, 7), (215, 800, 262, 850, 4), (372, 905, 425, 960, 4), (0, 790, 420, 1030, 3)],
    'page-02-bees-and-flowers-easy': [(180, 180, 370, 290, 1), (185, 375, 212, 412, 4), (90, 400, 122, 436, 4), (155, 485, 185, 515, 4),
                                      (100, 390, 250, 475, 1), (360, 350, 460, 400, 1), (405, 280, 500, 340, 7), (0, 100, 585, 1040, 3)],
    'page-03-ladybug-daisy-easy': [(225, 425, 460, 490, 8), (150, 850, 500, 1040, 3)],
    'page-05-grasshopper-grass-easy': [(0, 290, 585, 1040, 3)],
    'page-06-hive-close-easy': [(20, 370, 130, 470, 1), (455, 370, 565, 470, 1), (235, 560, 340, 690, 6), (118, 720, 136, 737, 1),
                                (90, 700, 155, 752, 7), (90, 595, 125, 640, 4), (40, 780, 113, 835, 4), (145, 645, 450, 700, 1), (20, 640, 565, 930, 3)],
    'page-07-honey-jars-easy': [(0, 70, 585, 172, 3), (150, 545, 205, 610, 1), (290, 455, 505, 510, 3), (0, 1010, 585, 1050, 6), (0, 172, 585, 1010, 4)],
    'page-08-flower-basket-easy': [(335, 385, 440, 465, 4), (200, 440, 310, 570, 4), (390, 490, 470, 545, 5), (70, 510, 145, 605, 7),
                                   (255, 250, 330, 330, 5), (335, 535, 400, 620, 4), (0, 200, 585, 720, 3)],
    'page-09-watering-can-tulips-easy': [(245, 330, 290, 385, 3), (180, 560, 420, 650, 6), (50, 640, 350, 900, 6), (350, 900, 585, 990, 4), (300, 890, 585, 990, 4),
                                         (340, 495, 410, 545, 3), (440, 330, 585, 500, 5), (0, 150, 440, 440, 4), (0, 440, 440, 640, 3)],
    'page-12-bug-net-flowers-easy': [(270, 110, 345, 235, 1), (0, 940, 585, 1050, 6), (0, 330, 585, 940, 3)],
    'page-24-garden-gate-medium': [(0, 560, 585, 720, 3)],
}
# Pictures made almost only of spaces too small to read
DROP = {'page-10-greenhouse-rows-easy', 'page-11-meadow-path-easy'}

SMUDGED = {'page-22-collection-jars-medium', 'page-32-red-barn-medium', 'page-24-garden-gate-medium'}

def glyphs(n):
    out = []
    for font in ('DejaVuSans-Bold.ttf', 'DejaVuSans.ttf', 'LiberationSans-Bold.ttf', 'LiberationSans-Regular.ttf'):
        try: ft = ImageFont.truetype(font, 60)
        except OSError: continue
        im = Image.new('L', (120, 120)); ImageDraw.Draw(im).text((30, 20), str(n), 255, ft)
        out.append(np.array(im.crop(im.getbbox()).resize((12, 18), Image.BILINEAR)) / 255.)
    return out
GLYPH = {str(n): glyphs(n) for n in range(10)}
def printed_digit(c):
    """Is this mark one of the small printed numbers?"""
    ys, xs = np.where(c); a = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    b = np.array(Image.fromarray((a * 255).astype(np.uint8)).resize((12, 18), Image.BILINEAR)) / 255.
    if b.std() == 0: return 0
    return max(np.corrcoef(b.ravel(), g.ravel())[0, 1] for gs in GLYPH.values() for g in gs)

pages = json.loads(subprocess.check_output(['node', '-e', '''
global.window={};require("vm").runInThisContext(require("fs").readFileSync("js/systems.js","utf8")+";this.S=HGSystems");
process.stdout.write(JSON.stringify(S.CBN_PAGES.filter(p=>p.difficulty!=="hard")))'''], cwd=ROOT))
pages = [p for p in pages if p['stem'] not in DROP]

def load(page):
    stem = page['stem']
    m = np.array(Image.open(SRC / f'{stem}-regions.png').convert('RGB')).astype(int)
    ink = Image.open(SRC / f'{stem}-ink.png').convert('RGBA')
    if ink.size != (m.shape[1], m.shape[0]):
        ink = ink.resize((m.shape[1], m.shape[0]), Image.LANCZOS)
    ink = np.array(ink)
    return ink, m[..., 0] * 256 + m[..., 1]

def dark(ink):
    return (ink[..., 3] > 40) & (ink[..., :3].mean(2) < 235)

result = {}
for page in pages:
    stem = page['stem']
    ink, ids = load(page)
    h, w = ids.shape
    d = dark(ink)
    # The title is printed in the top strip and the crayon box in the bottom one
    top, low = int(h * 0.067), int(h * 0.815)
    recolor = {i: n for n, group in RECOLOR.get(stem, {}).items() for i in group}
    for r in page['regions']:
        if int(r['id']) in recolor: r['n'] = recolor[int(r['id'])]
    added = []
    for n, px, py in PAINT.get(stem, []):
        open_paper = (ids == 0) & ~dark(ink)
        open_paper[:top] = False; open_paper[low:] = False
        lab, _ = ndi.label(ndi.distance_transform_edt(open_paper) > 2)    # small breaks in a line do not leak
        assert lab[py, px], f'{stem}: no paper at {px},{py}'
        spot = ndi.binary_dilation(lab == lab[py, px], np.ones((3, 3)), iterations=4) & (ids == 0)   # reach under the line
        i = max(int(r['id']) for r in page['regions']) + 1
        ids[spot] = i
        page['regions'].append({'id': i, 'n': n, 'x': px / w, 'y': py / h})
        added.append({'id': str(i), 'n': n})
    # Every printed number goes, also those whose space is too small for a big one
    marks, count = ndi.label(ink[..., 3] / 255. * (255 - ink[..., :3].mean(2)) > 90, np.ones((3, 3)))   # cores only, so halos do not join them
    names = np.array([[float(r['x']) * w, float(r['y']) * h] for r in page['regions']])
    for k, sl in enumerate(ndi.find_objects(marks), 1):
        gh, gw = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if not (4 <= gh <= 40 and 2 <= gw <= 30 and gw < gh): continue
        c = marks[sl] == k
        off = np.hypot(names[:, 0] - (sl[1].start + gw / 2), names[:, 1] - (sl[0].start + gh / 2)).min()
        score = printed_digit(np.pad(c, 1))
        if DEBUG and gh < 14 and (off > 26 or score < 0.62): print('   left', stem, sl[1].start, sl[0].start, gw, gh, round(score, 2), round(off))
        if (off > 26 or score < 0.62) and not (gh <= 8 and (off <= 5 or (gw >= 4 and score > 0.74 and top < sl[0].start < low))): continue
        y0, x0 = max(0, sl[0].start - 3), max(0, sl[1].start - 3); y1, x1 = sl[0].stop + 3, sl[1].stop + 3
        spot = ndi.binary_dilation(marks[y0:y1, x0:x1] == k, np.ones((3, 3)), iterations=2) & ~((marks[y0:y1, x0:x1] > 0) & (marks[y0:y1, x0:x1] != k))
        around = ids[y0:y1, x0:x1]; seen = around[around > 0]
        ink[y0:y1, x0:x1][spot] = (255, 255, 255, 0)
        if seen.size: around[spot & (around == 0)] = np.bincount(seen).argmax()
        if DEBUG: print('   wiped', stem, sl[1].start, sl[0].start, gw, gh, round(score, 2), round(off))
    if stem in TINT:
        i = max(int(r['id']) for r in page['regions'])
        for thick, reach, least in ((3, 5, 4), (1.4, 3, 14)):     # wide spaces first, so a small gap in a line does not leak
            depth = ndi.distance_transform_edt((ids == 0) & ~dark(ink))
            paper = depth > thick; paper[:top] = False; paper[low + 12:] = False
            lab, count = ndi.label(paper)
            size = ndi.sum(paper, lab, range(1, count + 1)); outside = int(np.argmax(size)) + 1
            for k in range(1, count + 1):
                if size[k - 1] < least or k == outside: continue
                blob = lab == k; deep = np.where(blob, depth, 0); py, px = np.unravel_index(deep.argmax(), deep.shape)
                n = next((t[4] for t in TINT[stem] if t[0] <= px < t[2] and t[1] <= py < t[3]), 0)
                if not n: continue
                i += 1
                ids[ndi.binary_dilation(blob, np.ones((3, 3)), iterations=reach) & (ids == 0)] = i
                page['regions'].append({'id': i, 'n': n, 'x': px / w, 'y': py / h}); added.append({'id': str(i), 'n': n})
    d[:top] = False; d[low:] = False
    ys, xs = np.where(d | ((ids > 0) & (np.arange(h)[:, None] < low)))
    box = [max(0, xs.min() - 8), max(0, ys.min() - 8), min(w, xs.max() + 9), min(h, ys.max() + 9)]
    bw, bh = box[2] - box[0], box[3] - box[1]
    scale = lambda v: min(v[0] / bw, v[1] / bh)
    min_r = max(MIN_PHONE / scale(PHONE), MIN_TABLET / scale(TABLET))

    info = {}
    outside = dark(ink) & (ids == 0)
    for r in page['regions']:
        i = int(r['id']); mask = ids == i
        if not mask.any(): continue
        y0, y1 = np.where(mask.any(1))[0][[0, -1]]; x0, x1 = np.where(mask.any(0))[0][[0, -1]]
        y0, x0 = max(0, y0 - 2), max(0, x0 - 2); y1, x1 = min(h, y1 + 3), min(w, x1 + 3)
        sub = mask[y0:y1, x0:x1]; sd = dark(ink)[y0:y1, x0:x1]
        if any(q['id'] == str(i) for q in added): sd = sd & False      # painted paper never had a number
        lab, n = ndi.label(sd & sub, np.ones((3, 3)))
        near_line = ndi.binary_dilation(outside[y0:y1, x0:x1], np.ones((3, 3)))
        for k in range(1, n + 1):
            c = lab == k
            cy, cx = np.where(c)
            if (c & near_line).sum() > 0.45 * c.sum(): continue         # part of the drawing
            gh, gw = cy.max() - cy.min() + 1, cx.max() - cx.min() + 1
            if not (5 <= gh <= 44 and 2 <= gw <= 34 and gw <= gh * 1.15): continue   # digit-shaped only
            wipe = ndi.binary_dilation(c, np.ones((3, 3)), iterations=2) & sub & ~near_line
            ink[y0:y1, x0:x1][wipe] = (255, 255, 255, 0)
        # Some printed digits sit in their own hole in the map: clear those and close the hole
        X, Y = int(r['x'] * w), int(r['y'] * h)
        ay0, ax0 = max(0, Y - 40), max(0, X - 40)
        lab2, n2 = ndi.label(dark(ink)[ay0:Y + 40, ax0:X + 40], np.ones((3, 3)))
        for k in range(1, n2 + 1):
            c = lab2 == k
            cy, cx = np.where(c)
            gh, gw = cy.max() - cy.min() + 1, cx.max() - cx.min() + 1
            if not (5 <= gh <= 40 and 2 <= gw <= 30 and gw <= gh * 1.15 and c.sum() < 0.7 * gh * gw + 6): continue
            if cy.min() == 0 or cx.min() == 0 or cy.max() == c.shape[0] - 1 or cx.max() == c.shape[1] - 1: continue
            if np.hypot(cx.mean() + ax0 - r['x'] * w, cy.mean() + ay0 - r['y'] * h) > 12: continue
            spot = ndi.binary_dilation(c, np.ones((3, 3)), iterations=2)
            around = ids[ay0:Y + 40, ax0:X + 40]
            ring = around[ndi.binary_dilation(spot, iterations=2) & ~spot]
            if (ring == i).mean() < 0.6: continue
            ink[ay0:Y + 40, ax0:X + 40][spot] = (255, 255, 255, 0)
            around[spot & (around == 0)] = i
        if stem == 'page-29-owl-medium' and i == 15:           # a faint digit on the toe
            ink[473:487, 241:252] = (255, 255, 255, 0); ids[473:487, 241:252] = i
        mask = ids == i; sub = mask[y0:y1, x0:x1]
        free = np.pad(sub & ~dark(ink)[y0:y1, x0:x1], 1)
        dt = ndi.distance_transform_edt(free)
        py, px = np.unravel_index(dt.argmax(), dt.shape)
        info[i] = dict(n=int(r['n']), x=float(px - 1 + x0), y=float(py - 1 + y0), r=float(dt.max()), area=int(sub.sum()))
    # Faint grey crumbs of half-erased numbers
    weight = ink[..., 3] / 255. * (255 - ink[..., :3].mean(2))
    marks, count = ndi.label(weight > 45, np.ones((3, 3)))
    peak = ndi.maximum(weight, marks, range(1, count + 1)); mass = ndi.mean(weight, marks, range(1, count + 1))
    for k, sl in enumerate(ndi.find_objects(marks), 1):
        if mass[k - 1] < 125 and peak[k - 1] < 215 and sl[0].stop - sl[0].start <= 14 and sl[1].stop - sl[1].start <= 13:
            weight[sl][marks[sl] == k] = 0
    if stem in SMUDGED:                                     # smudges that touch a line
        inside = np.ones_like(d)
        for axis in (0, 1):
            for by in (-2, 2): inside &= np.roll(ids, by, axis) == ids
        weight[inside & (ids > 0) & (weight < 185)] = 0
    weight[~ndi.binary_dilation(weight > 45, np.ones((3, 3)))] = 0
    level = np.clip(np.round(weight / 225 * 15), 0, 15).astype(np.uint8)      # dark line art in 16 strengths
    result[stem] = dict(page=page, level=level, ids=ids, box=box, info=info, min_r=min_r, w=w, h=h, recolor=recolor, added=added)

simple = [p['stem'] for p in pages if p['difficulty'] == 'extra-easy']
def numbered(stem):
    """Roomy spaces, and long thin ones such as a roof edge or a shelf, where the number may brush a line."""
    q = result[stem]
    keep = {i for i, v in q['info'].items() if stem in simple or v['r'] >= q['min_r'] or (v['area'] >= 1000 and v['r'] >= q['min_r'] * 0.58)}
    # She picks up every crayon the picture uses, so each color has a number somewhere (cream eye-shine is just paper)
    for n in {v['n'] for v in q['info'].values()} - {q['info'][i]['n'] for i in keep} - {9}:
        keep.add(max((i for i, v in q['info'].items() if v['n'] == n), key=lambda i: q['info'][i]['r']))
    return keep
def crayons(stem): return len({result[stem]['info'][i]['n'] for i in numbered(stem)})
def readable(stem):
    return len(numbered(stem)) + 3 * crayons(stem)      # more spaces and more crayons, step by step
rest = sorted((p['stem'] for p in pages if p['difficulty'] != 'extra-easy'), key=readable)
order = simple + rest

data = {'order': order, 'hex': HEX, 'pages': {}}
for stem in order:
    q = result[stem]; info = q['info']
    keep = numbered(stem)
    used = {info[i]['n'] for i in keep}
    off = [i for i, v in info.items() if v['n'] == 9 and 9 not in used]     # eye-shine and the like stays paper
    for i in off:
        q['ids'][q['ids'] == i] = 0; del info[i]
    link = {}
    for i in set(info) - keep:
        near = [k for k in keep if info[k]['n'] == info[i]['n']] or keep
        link[i] = min(near, key=lambda k: (info[k]['x'] - info[i]['x']) ** 2 + (info[k]['y'] - info[i]['y']) ** 2)
    if DEBUG:
        for i in link: print('   follows', stem, i, 'crayon', info[i]['n'], 'radius', round(info[i]['r'], 1), 'area', int((q['ids'] == i).sum()), 'least', round(q['min_r'], 1), 'at', int(info[i]['x']), int(info[i]['y']))
    b = q['box']
    data['pages'][stem] = {
        'box': [round(b[0] / q['w'], 4), round(b[1] / q['h'], 4), round((b[2] - b[0]) / q['w'], 4), round((b[3] - b[1]) / q['h'], 4)],
        'lab': {str(i): [round(info[i]['x'] / q['w'], 4), round(info[i]['y'] / q['h'], 4), round(info[i]['r'] / q['w'], 4)] for i in sorted(keep)},
        'link': {str(k): v for k, v in sorted(link.items())}}
    if q['recolor']: data['pages'][stem]['n'] = {str(i): n for i, n in sorted(q['recolor'].items())}
    if q['added']: data['pages'][stem]['add'] = q['added']
    if off: data['pages'][stem]['off'] = [str(i) for i in off]
    print(f"{stem:36s} spaces {len(keep):3d}  colors {len({info[i]['n'] for i in keep})}  follow {len(link):3d}  smallest {min(info[i]['r'] for i in keep):.1f}px  box {b[2]-b[0]}x{b[3]-b[1]}")
    im = Image.fromarray(q['level'], 'P')
    im.putpalette([28, 24, 20] * 16)
    im.save(OUT / f'{stem}-ink.png', optimize=True, transparency=bytes(v * 17 for v in range(16)))
    m = np.zeros(q['ids'].shape + (3,), np.uint8); m[..., 0] = q['ids'] >> 8; m[..., 1] = q['ids'] & 255
    Image.fromarray(m).save(OUT / f'{stem}-regions.png', optimize=True)

(ROOT / 'js/cbn-easy.js').write_text(
    "'use strict';\n/** Made by scripts/cbn-easy-numbers.py: picture box, number spots, and tiny spaces that follow a bigger one. */\n"
    'window.HGCbnEasy = ' + json.dumps(data, separators=(',', ':')) + ';\n')
