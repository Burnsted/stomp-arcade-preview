#!/usr/bin/env python3
"""
Bee Hive picture, made ready to play on. Reads assets/plates/hive-blossom-tree-nook.webp and writes
  assets/plates/hive-play.webp       the same scene without the painted bees (children tapped them)
  assets/hive/jars-empty.webp        the shelf with its jars empty; the game pours the honey back in
Needs numpy, scipy, Pillow.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
im = np.array(Image.open(ROOT / 'assets/plates/hive-blossom-tree-nook.webp').convert('RGB')).astype(float)

# bee box in the picture, and how far away to borrow background from
BEES = [((170, 482, 260, 572), (-6, 100)), ((374, 520, 466, 612), (-72, 78)), ((474, 420, 576, 522), (-10, 104)),
        ((556, 572, 630, 666), (-86, -20)), ((72, 610, 168, 706), (100, 6)), ((8, 866, 88, 956), (4, 94))]
for (x0, y0, x1, y1), (dx, dy) in BEES:
    dst = im[y0:y1, x0:x1].copy(); src = im[y0 + dy:y1 + dy, x0 + dx:x1 + dx]
    diff = dst - src; inside = np.zeros(diff.shape[:2], bool); inside[5:-5, 5:-5] = True
    f = diff.copy(); f[inside] = 0
    for _ in range(900):                                   # carry the edge difference smoothly inwards
        g = ndi.uniform_filter(f, (3, 3, 1)); f[inside] = g[inside]
    out = src + f
    im[y0:y1, x0:x1][inside] = np.clip(out, 0, 255)[inside]
Image.fromarray(im.astype(np.uint8)).save(ROOT / 'assets/plates/hive-play.webp', quality=88)

# Honey areas: x0, y0 (honey line), x1, y1
JARS = [(464, 706, 528, 752), (535, 712, 602, 758), (464, 806, 529, 855), (536, 813, 603, 865)]
X0, Y0, X1, Y1 = 410, 640, 680, 900
part = im[Y0:Y1, X0:X1].copy()
for x0, y0, x1, y1 in JARS:
    m = Image.new('L', (X1 - X0, Y1 - Y0), 0)
    ImageDraw.Draw(m).rounded_rectangle((x0 - X0 + 1, y0 - Y0 - 2, x1 - X0 - 2, y1 - Y0 - 2), 9, fill=255)
    m = np.array(m.filter(ImageFilter.GaussianBlur(1.1))).astype(float)[..., None] / 255
    lum = part.mean(2, keepdims=True)
    glass = np.array([214, 208, 176.]) + (lum - 150) * 0.45
    part = part * (1 - m) + np.clip(glass, 0, 255) * m
Image.fromarray(part.astype(np.uint8)).save(ROOT / 'assets/hive/jars-empty.webp', quality=90)
