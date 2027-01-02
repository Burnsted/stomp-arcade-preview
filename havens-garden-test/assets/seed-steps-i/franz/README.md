# Franz drying-rack (Ted 243) — dryrack-v4

Source: `Burnsted/stomp-preview` branch `assets/franz-dryrack-v4` @ `ba46827` (`incoming/franz-dryrack-v4/`).

Ted: path/art swap only — same pixel sizes, tie points, and 4-pin layout as v1.
Shipped here as display-size webp (rack 900×515, bundles ~0.85× source):

- `rack-empty.webp` / `rack-pins.webp` / `rack-pinned.webp`
- `hang-{daisy,tulip,sunflower,bluebell}-{fresh,dry}.webp`
- `clothespin.webp`
- `anchors.json` — 4 pin hang points in display space (unchanged)

`js/drying.js` layout/code unchanged. Half-dry crossfades fresh→dry (no half art).
Tablet draw scale is capped at 1.0× of the shipped rack webp.
