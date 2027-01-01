# Batch H art: how to use it

Everything here is a picture. No game file was changed. Base: v0.1.162 (40cdf75).

## haven/ (H2): drop-in replacements
Same file names, same sizes and same feet position as `assets/haven-v2/`. Copy them over the old ones and nothing else changes.

| File | Where the game shows it | What was wrong |
|---|---|---|
| sell.webp | Market | one long side ponytail |
| bees.webp | Bees | one ponytail |
| pick.webp | picking flowers | one ponytail |
| walk-1 to walk-4.webp | walking in the garden and Greenhouse | one ponytail, and a broken far arm |
| run.webp | Home, Flower Run cards, How to play | leftover speck by her hand (hair was already right) |
| catch.webp | Butterflies | pale specks in her hair (hair was already right) |
| runner/haven-duck.webp | Flower Run, ducking under a branch | the old picture crouches, with yellower hair. New one stands and bends |
| runner/haven-stumble.webp | Flower Run, stumble | the old picture sits on the ground. New one stands |

For the last two, put the files in `assets/haven-v2/runner/` and add `duck` and `stumble` to `HAVEN_V2_RUNNER` in js/assets.js (line 89):
`/^haven-(run-0[1-6]|jump|lean-left|lean-right|pick|duck|stumble)\.png$/`

Checked and already right: home-stand, cheer, color-crayon, title-wave, night-lantern, plant, water, the ten runner pictures, the fly pictures.
Still open, yours: `runner/haven-boost-head.png` has two pigtails, but it is blurry and its hair is yellower than everywhere else.

## shop/ (H1)
- `shop-button-home.webp` (512) and `shop-button-menu.webp` (160): the cart on a tile in the banner A style. `shop-icon.webp`: the cart with no tile.
- Stall backgrounds, no text in them. Draw to cover the screen, then stand the bottom edge of each card on a shelf.

| Picture | Size | Use for | Card bottoms, y | Card centers, x | Card scale |
|---|---|---|---|---|---|
| stall-phone | 780 x 1690 | 390x844 | 640, 1060, 1555 | 226, 554 | .96 |
| stall-tablet | 1000 x 1480 | 820x1180 | 606, 968, 1340 | 325, 675 | .88 |
| stall-tablet-wide | 1480 x 1000 | 1180x820 | 492, 872 | 430, 740, 1050 | .87 |
| stall-phone-wide | 1690 x 780 | 844x390 | 676 | 190, then every 262 | .84 |

- A card is 300 x 390: `card.svg` (can buy), `card-picked.svg` (tapped), `card-need.svg` (not enough coins). Put `item-NAME.webp` at 0,0, 300 wide. Put the tag at 50,284, 200 wide.
- Tags: `tag-price.svg`, `tag-need.svg`, `tag-yours.svg`. The game writes the number itself: center it at x 182, y 332 on the card, 44 px, so a price can change without a new picture.
- Items, each with a grey `-need` version: ladybug-dress, caterpillar-dress, big-net, crayon-set, flower-crown, sparkle-shoes.
- `after-selling.webp`: coin pile, arrow, cart. For a bouncing arrow, use `coin-pile.svg`, `arrow-down.svg` and the button on their own.
- `yours.webp`: the buying burst. `burst.svg` is the same without the word.
- `flower-crown-worn.svg`: lay over home-stand.webp (286 x 820) at x 61, y 6, 164 wide. `haven-flower-crown.webp` shows the result.

## dresses/ladybug and dresses/caterpillar (H1)
Haven in each dress, in all 16 poses and all 12 runner pictures, same names and sizes as haven-v2. Swap the folder when she wears the dress.
Why these two: they are among the four dresses Ted approved on Dec 30 at 2:33 PM ET, and the two planned for coins. Butterfly leaf and starlight were planned as goal prizes, so they are not on cards. Sky Dress and Sunny Dress are still in the game's shop list. Please keep them for any save that already owns one.

## greenhouse/ (H3)
- `seed-tray.svg` (760 x 210): wooden tray, no words or numbers. Four wells, centers at x 110, 290, 470, 650. At 390 wide it is about 100 tall, so it fits under Haven.
- `seed-sunflower.webp`, `seed-daisy.webp`, `seed-tulip.webp`, `seed-bluebell.webp` (300 x 368, draw 150 x 184): seed packets. In a well, draw at center minus 75, 14 px above the tray. Use the same picture while she drags it.
- `seed-picked.svg` (190 x 180): glow behind the picked packet, at center minus 95, y 20.
- `bed-empty.webp` (594 x 292): the bed from beds-wide.webp, cut out, so a new bed can slide in and match. `bed-trail.svg` (300 x 260) goes behind it while it moves.
- `bed-done-1.svg`, `-2`, `-3` (620 x 420): sparkle for a finished bed, about 0.12 s, 0.7 s and 0.4 s. Center it on the bed with the bed's top edge at y 250.

## scripts/batch-h-home-banner.patch (for v0.1.164, de68e79)
v0.1.164 draws banner A without `wordmark.svg`, so Home shows no "Haven's Garden" at all. This patch changes two functions in js/game.js (`drawHomeStoryBanner` and the menu button in `drawChrome`): full-width banner, the name on its own row, painted counters and menu button inside. Seen at 390x844, 820x1180, 1180x820 and 844x390; the menu opens at all four.
