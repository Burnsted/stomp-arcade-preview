#!/usr/bin/env python3
"""
Color Book: split the big spaces of three first pictures so each one uses 6 or 7 crayons.

Draws a new line in the line art and gives the space inside it a number of its own.
The bee and the ladybug are left alone: they have only their real colors.
Run after scripts/cbn-real-colors.mjs. It skips a picture that is already split.
Writes assets/cbn-source/*-ink.png, *-regions.png and js/cbn-easy.js.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
ART, DATA = ROOT / 'assets/cbn-source', ROOT / 'js/cbn-easy.js'
INK = (28, 24, 20)
LINE = 8          # px, the pictures' own line width
UP = 4            # drawn big, then made small, for smooth edges

# Shapes are in picture fractions (x of the width, y of the height). host: the space being split.
DOT = lambda new, host, crayon, x, y, r: dict(id=new, host=host, n=crayon, dot=(x, y, r))
SIDE = lambda new, host, crayon, pts, seed: dict(id=new, host=host, n=crayon, curve=pts, seed=seed)
SPLIT = {
    'page-16-simple-butterfly': [
        DOT(10, 1, 5, 0.161, 0.299, 0.032), DOT(11, 5, 5, 0.837, 0.299, 0.032),
        DOT(12, 2, 3, 0.262, 0.664, 0.034), DOT(13, 6, 3, 0.736, 0.664, 0.034),
    ],
    'page-19-small-hive': [DOT(9, 5, 4, 0.262, 0.577, 0.062)],
    'page-20-one-tulip': [
        SIDE(8, 6, 1, [(0.375, 0.290), (0.375, 0.420), (0.480, 0.525)], (0.31, 0.38)),
        SIDE(9, 6, 1, [(0.620, 0.290), (0.620, 0.420), (0.515, 0.525)], (0.685, 0.38)),
    ],
}


def bezier(p, steps=60):
    t = np.linspace(0, 1, steps)[:, None]
    a, b, c = (np.array(q) for q in p)
    b = 2 * b - (a + c) / 2          # the curve goes through the middle point
    return (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c


def spot(mask, w):
    """Middle and radius of the biggest circle that fits, in fractions of the width and height."""
    d = ndi.distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1]
    y, x = np.unravel_index(d.argmax(), d.shape)
    return [round(float(x) / w, 4), round(float(y) / mask.shape[0], 4), round(float(d.max()) / w, 4)]


text = DATA.read_text()
head, body = text.split('window.HGCbnEasy = ')
data = json.loads(body.strip().rstrip(';'))
for stem, cuts in SPLIT.items():
    page = data['pages'][stem]
    if any(str(c['id']) in page['lab'] for c in cuts):
        continue
    ink = Image.open(ART / f'{stem}-ink.png').convert('RGBA')
    ids = np.array(Image.open(ART / f'{stem}-regions.png').convert('RGB'))
    w, h = ink.size
    big = Image.new('L', (w * UP, h * UP), 0)
    pen = ImageDraw.Draw(big)
    room = np.isin(ids[..., 1], [c['host'] for c in cuts])
    for c in cuts:
        host = ids[..., 1] == c['host']
        if 'dot' in c:
            x, y, r = c['dot'][0] * w, c['dot'][1] * h, c['dot'][2] * w
            yy, xx = np.mgrid[:h, :w]
            inside = np.hypot(xx - x, yy - y) <= r
            assert (inside & ~host).sum() == 0, (stem, c['id'], 'spot leaves its space')
            R = r + LINE / 2
            pen.ellipse([(x - R) * UP, (y - R) * UP, (x + R) * UP, (y + R) * UP], outline=255, width=LINE * UP)
        else:
            pts = [tuple(p) for p in bezier(c['curve']) * [w * UP, h * UP]]
            wall = Image.new('L', (w, h), 0)
            ImageDraw.Draw(wall).line([(px / UP, py / UP) for px, py in pts], fill=255, width=2)
            pen.line(pts, fill=255, width=LINE * UP, joint='curve')
            parts, _ = ndi.label(host & (np.array(wall) == 0))
            mine = parts[int(c['seed'][1] * h), int(c['seed'][0] * w)]
            inside = parts == mine
            assert mine and inside.sum() < host.sum() * 0.45, (stem, c['id'], 'the line does not close')
        ids[inside] = (0, c['id'], 0)
        page.setdefault('add', []).append({'id': str(c['id']), 'n': c['n'], 'from': str(c['host'])})
    # A line may run past its space to close it, but only the part inside is drawn
    lines = Image.fromarray(np.where(ndi.binary_dilation(room, iterations=4), np.array(big.resize((w, h), Image.LANCZOS)), 0).astype('uint8'))
    drawn = Image.new('RGBA', (w, h), INK + (0,))
    drawn.putalpha(lines)
    keep = np.array(lines) == 0       # only spaces from the old picture: new lines stay inside them
    ink = Image.alpha_composite(ink, drawn)
    # An 8-bit picture keeps the file small
    ink.quantize(64, method=Image.Quantize.FASTOCTREE).save(ART / f'{stem}-ink.png', optimize=True)
    Image.fromarray(ids).save(ART / f'{stem}-regions.png', optimize=True)
    for c in cuts:
        for i in (c['host'], c['id']):
            page['lab'][str(i)] = spot((ids[..., 1] == i) & keep, w)
    print(stem, {i: page['lab'][i] for i in page['lab']})
DATA.write_text(head + 'window.HGCbnEasy = ' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
