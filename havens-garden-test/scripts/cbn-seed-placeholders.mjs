#!/usr/bin/env node
/**
 * DISABLED — Ted ship rule: never put PLACEHOLDER / procedural CBN pics in the live library.
 *
 * Live gallery: assets/cbn-vec/library.json (Franz-only; empty = "New pictures coming").
 * Franz drop-in: assets/cbn-franz/<id>/{picture.svg,palette.json,labels.json?,thumb.png?}
 * Import:       npm run cbn:import
 * Engine fixture: scripts/fixtures/cbn-daisy/ (copy into cbn-franz then import for local fill tests)
 */
console.error('cbn:seed refused — placeholders are banned from the shipped library.');
console.error('Use: copy scripts/fixtures/cbn-daisy → assets/cbn-franz/daisy-easy && npm run cbn:import');
process.exit(1);
