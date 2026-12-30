# Haven consistency — ted-haven1 matched set

All on-screen Haven sprites replaced with Franz matched priority+remaining12 set.

## Character (`assets/character/`)
- 1024 upright: run, skip, jump, pick, chase, plant
- Widened 768 sheets (equal ~700px visible height, feet bottom-center): front, walk-01..04, three-quarter
- Water widened to fit full height (~640px visible)

## Runner (`assets/runner/`)
- run-01..06, jump, duck, lean-left/right, stumble (knee-clutch), pick — all 256×320 matched

## Engine
- Height-based draw via `Assets.contentBounds` (visible alpha) — walk cycle does not pop
- Hit scrape uses `haven-stumble` knee-clutch pose every time
- Lane-change adds code tilt (lean sprites are near-neutral)
- Removed mismatched `assets/runner/placeholders/haven-back-*`

## Audit
See `docs/PIXEL-AUDIT-TABLE.csv`
