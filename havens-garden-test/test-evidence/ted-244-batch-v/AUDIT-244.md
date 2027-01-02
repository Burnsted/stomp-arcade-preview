# Ted 244 Batch V — TEST audit notes

STAMP: `v0.1.244`  
Base: 243 `10705426` + Pages #70 webps  
Public: untouched (`v0.1.234-howto`)

## Included
- v1 originals (non-cbn never LIGHT twin)
- v2 old app icon `assets/icon/*`
- v4 shoes never auto-equip; deliberate `wornShoes` kept; hat migrate unchanged
- v5 scroll fills finish/collection card
- v6 Free Draw sideways phone tray cell 42
- v7 Outside sign lower on upright indoor
- 234 manifest `display: fullscreen` + override `[fullscreen, standalone]`
- `test:frozen` runtime-loaded approved scenes + icon + manifest

## HOLD
- v3 hung pictures behind sign
- q6, p8, p7/q7 dresses, u4

## Proof shots (artifacts + test-evidence/ted-244-batch-v/)
- before-243 / after-244 greenhouse upright
- before-243 / after-244 freedraw phone landscape
- before-243 / after-244 scroll tablet landscape
- greenhouse tablet portrait

## Checks
- `npm run test:frozen` PASS (runtimeLoaded observed)
- Manifest after: fullscreen + assets/icon
- Manifest before (live 243): standalone + batch-t icons
