#!/usr/bin/env python3
"""
Color Book levels (Ted, Dec 30): 32 pictures in three levels, with no big jump between them.

  Level 1: exactly 4 colors, 6 to 12 spaces     Level 2: exactly 6 colors, 13 to 22 spaces
  Level 3: 7 or 8 colors, 23 to 32 spaces       and no butterfly is pink

The smallest spaces join their nearest neighbor of the same color, so one tap colors both.
Writes js/cbn-easy.js (order, level, theme, colors, links) and gives the ladybug two cream cheeks.
Safe to run again: it always starts from the spaces and colors listed in BASE, the first time it saw them.
"""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
ART, DATA, BASE = ROOT / 'assets/cbn-source', ROOT / 'js/cbn-easy.js', ROOT / 'scripts/cbn-levels-base.json'
INK, LINE, UP = (28, 24, 20), 7, 4

# stem: (level, theme, spaces to end with, {crayon change: [spaces]})  in the order Haven meets them; four pictures make a set
PLAN = [
    ('page-14-one-honey-jar', 1, 'garden', 6, {8: [6], 1: [2, 4], 2: [1], 4: [3]}),
    ('page-15-simple-bee', 1, 'bugs', 7, {6: [7]}),
    ('page-18-watering-can', 1, 'garden', 8, {2: [4, 2], 1: [5, 3, 8], 4: [6, 7], 3: [1]}),
    ('page-20-one-tulip', 1, 'flowers', 9, {5: [4, 5], 3: [7]}),
    ('page-19-small-hive', 1, 'garden', 9, {1: [1], 3: [9]}),
    ('page-13-one-daisy', 1, 'flowers', 10, {4: [4, 6, 8], 7: [5, 7, 9]}),
    ('page-17-simple-ladybug', 1, 'bugs', 10, {}),
    ('page-16-simple-butterfly', 1, 'bugs', 11, {2: [1, 5], 7: [2, 6], 1: [3, 7, 4, 8, 10, 11, 12, 13]}),
    ('page-33-horse-medium', 2, 'garden', 14, {}),
    ('page-23-ant-medium', 2, 'bugs', 16, {}),
    ('page-29-owl-medium', 2, 'garden', 16, {}),
    ('page-03-ladybug-daisy-easy', 2, 'flowers', 17, {}),
    ('page-25-treehouse-medium', 2, 'garden', 18, {}),
    ('page-21-snail-medium', 2, 'bugs', 18, {}),
    ('page-34-baby-chick-medium', 2, 'garden', 19, {6: [1]}),
    ('page-04-butterfly-sunflower-easy', 2, 'flowers', 20, {2: [1, 2]}),
    ('page-27-garden-worm-medium', 2, 'bugs', 20, {1: [10]}),
    ('page-32-red-barn-medium', 2, 'garden', 21, {}),
    ('page-22-collection-jars-medium', 2, 'flowers', 21, {6: ['*1']}),
    ('page-28-turtle-medium', 2, 'garden', 22, {}),
    ('page-31-cow-medium', 3, 'garden', 23, {}),
    ('page-09-watering-can-tulips-easy', 3, 'flowers', 24, {}),
    ('page-05-grasshopper-grass-easy', 3, 'bugs', 24, {8: [14]}),
    ('page-26-picnic-medium', 3, 'garden', 25, {}),
    ('page-02-bees-and-flowers-easy', 3, 'flowers', 26, {6: [26]}),
    ('page-06-hive-close-easy', 3, 'bugs', 27, {}),
    ('page-24-garden-gate-medium', 3, 'garden', 27, {}),
    ('page-12-bug-net-flowers-easy', 3, 'flowers', 28, {7: [2]}),
    ('page-01-bee-close-easy', 3, 'bugs', 29, {}),
    ('page-07-honey-jars-easy', 3, 'garden', 30, {5: [51, 52, 53]}),
    ('page-08-flower-basket-easy', 3, 'flowers', 31, {}),
    ('page-30-flower-cart-medium', 3, 'flowers', 32, {}),
]
RULES = {1: ({4}, 6, 12), 2: ({6}, 13, 22), 3: ({7, 8}, 23, 32)}
CHEEKS = [('9', 0.440, 0.262, 0.026), ('10', 0.556, 0.262, 0.026)]    # ladybug: id, x, y, radius


def spot(mask, w):
    d = ndi.distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1]
    y, x = np.unravel_index(d.argmax(), d.shape)
    return [round(float(x) / w, 4), round(float(y) / mask.shape[0], 4), round(float(d.max()) / w, 4)]


def ladybug_cheeks(page):
    stem = 'page-17-simple-ladybug'
    ids = np.array(Image.open(ART / f'{stem}-regions.png').convert('RGB'))
    h, w = ids.shape[:2]
    if (ids[..., 1] == 9).any():
        return
    ink = Image.open(ART / f'{stem}-ink.png').convert('RGBA')
    big = Image.new('L', (w * UP, h * UP), 0)
    pen = ImageDraw.Draw(big)
    keep = np.ones((h, w), bool)
    for i, x, y, r in CHEEKS:
        x, y, r = x * w, y * h, r * w
        yy, xx = np.mgrid[:h, :w]
        inside = np.hypot(xx - x, yy - y) <= r
        assert (ids[..., 1][inside] == 1).all(), 'a cheek leaves the head'
        ids[inside] = (0, int(i), 0)
        R = r + LINE / 2
        pen.ellipse([(x - R) * UP, (y - R) * UP, (x + R) * UP, (y + R) * UP], outline=255, width=LINE * UP)
    lines = big.resize((w, h), Image.LANCZOS)
    keep = np.array(lines) == 0
    drawn = Image.new('RGBA', (w, h), INK + (0,))
    drawn.putalpha(lines)
    Image.alpha_composite(ink, drawn).quantize(64, method=Image.Quantize.FASTOCTREE).save(ART / f'{stem}-ink.png', optimize=True)
    Image.fromarray(ids).save(ART / f'{stem}-regions.png', optimize=True)


text = DATA.read_text()
head, body = text.split('window.HGCbnEasy = ')
data = json.loads(body.strip().split(';\n')[0].rstrip(';'))
base = json.loads(BASE.read_text())           # {stem: {n: {id: crayon}, link: {id: id}, lab: {...}}}
ladybug_cheeks(data['pages']['page-17-simple-ladybug'])

for stem, level, theme, want, change in PLAN:
    page, b = data['pages'][stem], base[stem]
    crayon = {i: int(n) for i, n in b['n'].items()}
    link, lab = dict(b['link']), dict(b['lab'])
    group = lambda i: [i] + [f for f, t in link.items() if t == i]
    if stem == 'page-17-simple-ladybug':
        ids = np.array(Image.open(ART / f'{stem}-regions.png').convert('RGB'))[..., 1]
        for i, *_ in CHEEKS:
            crayon[i] = 9
        page['add'] = [{'id': i, 'n': 9, 'from': '1'} for i, *_ in CHEEKS]
        for i in ('1', '9', '10'):
            lab[i] = spot(ids == int(i), ids.shape[1])
    was = dict(crayon)
    for n, spaces in change.items():
        for s in spaces:
            if isinstance(s, str):                     # '*1': everything that used crayon 1
                for i in crayon:
                    if was[i] == int(s[1:]):
                        crayon[i] = n
            else:
                for i in group(str(s)):
                    crayon[i] = n
    for f, t in link.items():
        crayon[f] = crayon[t]
    own = [i for i in crayon if i not in link]
    k = 1266 / 585
    while len(own) > want:                              # smallest first, to the nearest of the same color
        best = None
        for i in own:
            for j in own:
                if i != j and crayon[i] == crayon[j] and (lab[i][2], i) < (lab[j][2], j):
                    cost = math.hypot(lab[i][0] - lab[j][0], (lab[i][1] - lab[j][1]) * k) + 5 * lab[i][2]
                    if best is None or cost < best[0]:
                        best = (cost, i, j)
        _, i, j = best
        for f in group(i):
            link[f] = j
        own.remove(i)
    colors = {crayon[i] for i in own}
    ok, lo, hi = RULES[level]
    assert len(colors) in ok and lo <= len(own) <= hi and len(own) == want, (stem, len(colors), len(own))
    assert all(crayon[f] == crayon[t] and t not in link for f, t in link.items()), stem
    page.update(level=level, theme=theme, n={i: crayon[i] for i in crayon if crayon[i] != b['raw'].get(i)}, link={f: int(t) for f, t in link.items()}, lab=lab)
    for a in page.get('add') or []:
        a['n'] = crayon[a['id']]
    print(f"L{level} {stem[5:]:34} colors {len(colors)}  spaces {len(own)}  {theme}")

data['order'] = [p[0] for p in PLAN]
tail = '''/* The game reads level and theme from the picture itself. */
if (window.HGSystems && HGSystems.CBN_PAGES) HGSystems.CBN_PAGES.forEach((p) => {
  const e = HGCbnEasy.pages[p.stem || p.id];
  if (e && HGCbnEasy.order.indexOf(p.stem || p.id) >= 0) { p.level = e.level; p.theme = e.theme; }
});
'''
DATA.write_text("'use strict';\n/** Made by scripts/cbn-easy-numbers.py, then scripts/cbn-levels.py: picture box, number spots, level, theme, and small spaces that follow a bigger one. */\n"
                + 'window.HGCbnEasy = ' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n' + tail)
