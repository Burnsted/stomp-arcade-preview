# Haven kit — Franz Art Kit v1.1 (Ted-approved)

Drop-in matching art from `arcade/havens-garden-kit/` (PR #193). Runtime prefers this folder.

## Layout

```
haven-kit/
  greenhouse/
    greenhouse-bg.png      # KEEP v1 (SHA 2587f1fd…) — v1.1 soil is smeared
    greenhouse-bg@2x.png   # matching v1
    beds.json              # 5 planting-spot rects/centers (v1)
  market/                  # v1.1 — layers stacked exactly on 1024²; draw at (0,0)
    market-composite.png
    stand.png / awning.png / shopkeeper-ladybug.png
    bouquet-*.png / coin-jar*.png
  pots/                    # v1.1 locked pots (shared 512×512, anchor 256,460)
    pot-empty.png / pot-seed.png / pot-sprout.png / pot-leafy.png / pot-bloom.png
  butterflies/<color>/     # v1.1 composites = layer stacks
    left_wing.png / right_wing.png / body.png / composite.png
    hinge (256,246) on 512×512 — flap with scaleX around hinge
```

## Notes

- **Do not** replace `greenhouse-bg.png` with tip v1.1 (`df691544…`) until Franz sends a fixed bed plate.
- Market layers share one camera — position every layer at source `(0,0)`.
- Pot empty matches other stages — no runtime scale hack.
