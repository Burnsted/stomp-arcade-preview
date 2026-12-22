# Franz CBN drop folder

Ship rule: **no PLACEHOLDER / procedural pictures** in the live library.
Until packs land here, the gallery shows **New pictures coming**.

Each picture is a folder — drop in and run one import commit:

```
assets/cbn-franz/<picture-id>/
  picture.svg   # viewBox="0 0 1000 1000"; closed <path data-n="N" d="..."/>
  palette.json  # { "1":"#FFD400", "2":"#FF6BA8", ... }  6–12 colors (n≥1; never use 0)
  labels.json   # OPTIONAL — number point per region (SVG path order)
  thumb.png     # colored reference for gallery thumbnail
```

## labels.json (optional)

One placement per region path, same order as `<path>` elements:

```json
[
  { "n": 1, "x": 412, "y": 288 },
  { "n": 2, "x": 610, "y": 140 }
]
```

Also accepted: `{ "labels": [ … ] }`, `{ "points": [ … ] }`, or a map by color
n (`{ "1": [x,y], "2": { "x":…, "y":… } }` — first region of that n).
Coordinates are in the 1000×1000 viewBox. When omitted, the engine estimates
a centroid for drawing the number.

## Rules

- Every region path must include `data-n` matching a palette key
- Prefer region bbox ≥ 40×40 units (long-thin stems ≥28×120 with area ≥1600 OK)
- Numbers 1..K map to palette; engine draws N at labels (or estimated center)
- Color `0` is never a kid swatch (sky/bg only if needed in SVG — omit from palette)

## Build

```
npm run cbn:import
# or: node scripts/cbn-import-franz.mjs
```

Engine QA fixture (not shipped): `scripts/fixtures/cbn-daisy/` — copy into
`assets/cbn-franz/daisy-easy/` then import if you need a local fill test.
