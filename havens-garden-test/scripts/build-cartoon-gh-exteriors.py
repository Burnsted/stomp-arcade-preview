#!/usr/bin/env python3
"""Rebuild cartoon greenhouse exterior plates from outdoor-empty.webp.

Closed plates = outdoor-empty (+ TOD grade + optional size crop).
Open plates = same building with the front door leaf removed so the
doorway reads open, plus thin swung door wings flush to the frame —
never a tall strip painted onto the grass.
"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = Image.open(os.path.join(ROOT, 'assets/greenhouse-v2/plates/outdoor-empty.webp')).convert('RGBA')
W, H = SRC.size

# Measured on outdoor-empty.webp (585×1266): front-left door frame.
# Outer frame posts ~247–296; glass ~259–284; top rail ~522; base ~610.
DOOR = dict(l=250, t=524, r=294, b=610)
OUT = os.path.join(ROOT, 'assets/greenhouse')

kit_pots = []
for name in ['pot-bloom.png', 'pot-leafy.png', 'pot-seed.png']:
    p = os.path.join(ROOT, 'assets/haven-kit/pots', name)
    if os.path.exists(p):
        kit_pots.append(Image.open(p).convert('RGBA'))

home = Image.open(os.path.join(ROOT, 'assets/greenhouse-tiers/home-tile.webp')).convert('RGBA')
# Meadow glimpse through doorway — path/hills from home-tile exterior view
meadow_glimpse = home.crop((250, 40, 390, 200)).resize((40, 36), Image.Resampling.LANCZOS)


def time_grade(im, time):
    base = im.convert('RGBA')
    if time == 'day':
        return base
    overlay = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    if time == 'sunset':
        for y in range(0, int(H * 0.48)):
            a = int(75 * (1 - y / (H * 0.48)))
            d.line([(0, y), (W, y)], fill=(255, 110, 55, a))
        for y in range(int(H * 0.4), H):
            a = int(40 * ((y - H * 0.4) / (H * 0.6)))
            d.line([(0, y), (W, y)], fill=(160, 50, 40, a))
    elif time == 'sunrise':
        for y in range(0, int(H * 0.52)):
            a = int(60 * (1 - y / (H * 0.52)))
            d.line([(0, y), (W, y)], fill=(255, 175, 130, a))
        d.ellipse([36, 70, 130, 164], fill=(255, 230, 150, 100))
    elif time == 'night':
        for y in range(0, H):
            a = 115 if y < H * 0.42 else 90
            d.line([(0, y), (W, y)], fill=(18, 28, 78, a))
        d.ellipse([430, 64, 510, 144], fill=(235, 240, 255, 170))
        d.ellipse([445, 70, 515, 140], fill=(18, 28, 78, 110))
        for x, y in [(55, 85), (110, 135), (190, 65), (330, 100), (505, 190), (75, 210), (260, 160)]:
            d.ellipse([x, y, x + 3, y + 3], fill=(255, 255, 255, 190))
    return Image.alpha_composite(base, overlay)


def make_open(base):
    """Open the front door without spilling art below the greenhouse base."""
    im = base.copy()
    l, t, r, b = DOOR['l'], DOOR['t'], DOOR['r'], DOOR['b']
    dw, dh = r - l, b - t
    draw = ImageDraw.Draw(im)

    # Interior floor fill inside the door frame (warm earth matching interior plates)
    draw.rectangle([l + 2, t + 2, r - 2, b - 2], fill=(145, 100, 62, 255))

    # Soft aisle strip
    mid = (l + r) // 2
    draw.rectangle([mid - 4, t + 6, mid + 4, b - 4], fill=(168, 125, 78, 255))

    # Back glass / meadow glimpse near the top of the doorway
    back_t = t + 4
    back_b = t + max(18, int(dh * 0.38))
    draw.rectangle([l + 3, back_t, r - 3, back_b], fill=(210, 230, 245, 255))
    glimpse = meadow_glimpse.resize((max(8, dw - 8), max(8, back_b - back_t - 4)), Image.Resampling.LANCZOS)
    im.alpha_composite(glimpse, (l + 4, back_t + 2))
    draw.line([(mid, back_t), (mid, back_b)], fill=(235, 240, 245, 255), width=1)

    # Tiny kit pots near the threshold (stay inside the frame)
    if kit_pots:
        for i, pot in enumerate(kit_pots[:2]):
            ph = 18
            pw = max(8, int(ph * pot.width / max(1, pot.height)))
            pot_s = pot.resize((pw, ph), Image.Resampling.LANCZOS)
            x = (l + 3) if i == 0 else (r - pw - 3)
            y = b - ph - 3
            im.alpha_composite(pot_s, (x, y))

    # Swung door wings — thin, flush to the left/right of the frame, not a tall grass strip
    panel_w = 11
    # Left wing (hinged left, swung out)
    draw.polygon([
        (l - panel_w, t + 3), (l - 1, t + 1), (l - 1, b - 1), (l - panel_w + 1, b - 3)
    ], fill=(250, 252, 255, 255), outline=(90, 100, 110, 255))
    draw.polygon([
        (l - panel_w + 3, t + 8), (l - 4, t + 5), (l - 4, b - 7), (l - panel_w + 3, b - 9)
    ], fill=(160, 200, 220, 120))
    # Right wing
    draw.polygon([
        (r + 1, t + 1), (r + panel_w, t + 3), (r + panel_w - 1, b - 3), (r + 1, b - 1)
    ], fill=(250, 252, 255, 255), outline=(90, 100, 110, 255))
    draw.polygon([
        (r + 4, t + 5), (r + panel_w - 3, t + 8), (r + panel_w - 3, b - 9), (r + 4, b - 7)
    ], fill=(160, 200, 220, 120))

    # Keep top/bottom frame rails crisp
    draw.rectangle([l - 1, t - 1, r + 1, t + 2], fill=(248, 250, 252, 255))
    draw.rectangle([l - 1, b - 3, r + 1, b + 1], fill=(248, 250, 252, 255))
    return im


def size_variant(im, size):
    if size == 'small':
        return im
    z = 0.05 if size == 'medium' else 0.10
    ml = int(W * z * 0.5)
    mr = ml
    mt = int(H * z * 0.32)
    mb = int(H * z * 0.12)
    return im.crop((ml, mt, W - mr, H - mb)).resize((W, H), Image.Resampling.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    n = 0
    for size in ['small', 'medium', 'large']:
        for door in ['closed', 'open']:
            for time in ['day', 'sunset', 'night', 'sunrise']:
                base = size_variant(SRC, size)
                plate = make_open(base) if door == 'open' else base.copy()
                plate = time_grade(plate, time).convert('RGB')
                path = os.path.join(OUT, f'gh-{size}-{door}-{time}.webp')
                plate.save(path, 'WEBP', quality=90, method=4)
                n += 1
    print('wrote', n, 'plates into', OUT)
    # Quick QA crops
    qa = os.path.join(ROOT, 'test-evidence/ted-gh-outside')
    os.makedirs(qa, exist_ok=True)
    Image.open(os.path.join(OUT, 'gh-small-open-day.webp')).crop((220, 480, 340, 650)).save(
        os.path.join(qa, 'qa-door-open.png')
    )
    Image.open(os.path.join(OUT, 'gh-small-closed-day.webp')).crop((220, 480, 340, 650)).save(
        os.path.join(qa, 'qa-door-closed.png')
    )


if __name__ == '__main__':
    main()
