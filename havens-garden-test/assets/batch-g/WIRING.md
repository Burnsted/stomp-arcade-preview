# Batch G art: what each file is and where it goes

Art only, by Claude, 2026-12-31. Base commit b3918b4 (v0.1.155). No game code changed. Drafted: nothing here is in the game until it is wired in.
All drawings are original. No fonts, links or filters inside the SVG files, so they look the same in every browser. Draw them with `drawImage` or `<img>`; keep the width to height ratio.
New files are not in `offline-manifest.json` or `sw.js` yet. Leave out this file when adding them. Load only `banner/` with Home; the rest can wait until its screen opens.

## banner/ (G1, top of Home). Ted picks A or B first
Current problem on v0.1.155: on a phone the menu button covers the end of "Garden". Fix: give the title its own full row.
Numbers below are for a banner 370 wide on a 390 phone, measured from the banner's top left corner.

| File | Size | Where |
|---|---|---|
| `banner-a-390.svg`, `banner-b-390.svg` | 370 x 112 | phone, x 10 |
| `banner-a-1024.svg`, `banner-b-1024.svg` | 1000 x 132 | tablet and sideways; scale to page width |
| `wordmark.svg` | 956 x 172 | phone A: x 9 y 2 w 352. Phone B: x 25 y 7 w 320. Tablet (1000 wide): x 160 y 2 w 600 |
| `pocket-bug.svg` | 128 x 40 | bug count. Phone x 74 y 68 w 88 (B: y 60). Tablet x 770 y 11 w 110 |
| `pocket-coin.svg` | 116 x 40 | coins. Phone x 168 y 68 w 80 (B: y 60). Tablet x 770 y 54 w 110 |
| `button-menu.svg` | 64 x 64 | menu button. Phone x 254 y 63 w 38 (B: y 57). Tablet x 890 y 28 w 54. Keep the tap area at least 48 x 48 |

The number sits in the cream part of a pocket: from 27% to 93% of its width. The game draws the number live.
A picture shows no counters if there is no room: never shrink the title to fit them.

## lives/ (G2, Flower Run)
`bandage-1..5-full.svg` and `bandage-1..5-used.svg`, 120 x 120. Five different bandages in one row under the goal bar. Swap full to used, same number, on each bump. They replace the code-drawn peach ones.

## menu/ (G3)
`play.svg`, `bugbook.svg`, `color.svg`, `dress-up.svg`, `grown-ups.svg`, 180 x 180, clear background. One per big menu tile, picture above its word. Words stay live text: Play, Bug Book, Color, Dress-up, Grown-ups.

## guide/ (G4, Greenhouse)
- `arrow-dash.svg` 84 x 56 (center 42,28) and `arrow-head.svg` 112 x 112 (center 52,56), both pointing right. Place a dash every 40 px or so along a curve that bends around Haven, turn each to the curve's direction, head last. Dash scale about 0.56, head 0.6. For motion, slide the dashes along the curve. `arrow-sample.svg` shows the result; don't ship it in the game.
- `drops-0..3.svg` 168 x 72: a plant's water meter, above its own pot, about 70 px wide. `drop-empty.svg` and `drop-full.svg` 72 x 96 are the single drops, for a fill animation.
- `bloom-plus1.svg` 200 x 150: pops above the plant when it blooms, about 110 px wide, floats up and fades.
- `basket-0..3.svg` 180 x 190: goal basket with 0 to 3 flowers. Same size and position every time, so just swap.

## how/ (G5)
- `run-1-dodge`, `run-2-pick`, `run-3-gate`: `.webp` 640 x 480, `.png` fallback 480 x 360. The Flower Run start card, left to right (stacked on a phone), like Butterfly Catch's. They use the approved Haven runner pictures unchanged. Picture 1 is the one that was blank on v0.1.155.
- `hint-finish-path.svg`, `hint-find-bugs.svg`, `hint-win-coins.svg`, 260 x 150: shown when a locked tile is tapped, about 200 px wide, in place of the words.

## trophy/ (G6)
`trophy-card.svg` 640 x 760: one card in place of the repeated ones. Three butterflies (teal, orange, purple) already on it. The cream box at x 84 y 630, 472 x 66 is empty for the live words (5 at most). If fewer than three are earned, draw the card and lay a soft cream square (about 70% solid) over the squares not earned: x 61, 239 and 417, y 414, 162 x 190.

## Checks
Every file is under 60 KB. Seen at phone and tablet size in Chrome only; not tried in the game, and not on a real iPad.
