/**
 * Color Book: the colors a child sees in real life (Ted: brown cow, green trees, black ladybug spots).
 * Edits js/cbn-easy.js in place. Safe to run again; run it after scripts/cbn-easy-numbers.py.
 *   node scripts/cbn-real-colors.mjs
 */
import fs from 'fs';
import vm from 'vm';

const FILE = new URL('../js/cbn-easy.js', import.meta.url);
const BLACK = { 8: '#1F1F1F' };
// picture -> n: crayon -> space ids; link: tiny space -> the space it follows; hex: this picture's own crayon; drop: spaces that leaked over a line
const REAL = {
  // The first pictures: as many crayons as their few spaces can really use (the bee and the ladybug stay at three)
  'page-13-one-daisy': { n: { 2: [6, 8], 4: [4], 5: [7], 7: [5, 9] } },
  'page-14-one-honey-jar': { n: { 5: [6] } },
  'page-18-watering-can': { n: { 3: [2], 5: [3] } },
  'page-19-small-hive': { n: { 9: [1] } },
  'page-20-one-tulip': { n: { 7: [4] } },
  'page-15-simple-bee': { hex: BLACK, drop: ['8'] },
  'page-17-simple-ladybug': { n: { 8: [7, 8] }, hex: BLACK },
  'page-01-bee-close-easy': { hex: BLACK },
  'page-03-ladybug-daisy-easy': { hex: BLACK },
  'page-33-horse-medium': { n: { 1: [3, 4, 9], 3: [5, 6], 4: [1], 6: [2], 8: [11, 12, 14, 15], 9: [10] }, link: { 5: 13, 6: 13 } },
  'page-31-cow-medium': { n: { 8: [5, 6, 12, 17, 27, 37] } },
  'page-25-treehouse-medium': { n: { 3: [1] } },
  'page-28-turtle-medium': { n: { 3: [1], 4: [11, 15, 18, 19, 25, 28, 30, 31] }, link: { 11: 19 } },
  'page-26-picnic-medium': { n: { 3: [1, 2] } },
  'page-30-flower-cart-medium': {
    n: { 1: [30, 43, 44], 3: [45, 46, 47, 48, 49, 50, 51, 52, 53], 4: [41, 42], 6: [23, 31], 7: [38, 39, 40] },
    link: { 45: 50, 46: 49, 53: 52 }
  }
};

const text = fs.readFileSync(FILE, 'utf8');
const box = { window: {} };
vm.runInNewContext(text, box);
const data = JSON.parse(JSON.stringify(box.window.HGCbnEasy));
for (const [stem, fix] of Object.entries(REAL)) {
  const page = data.pages[stem];
  for (const [crayon, ids] of Object.entries(fix.n || {})) ids.forEach((id) => { (page.n = page.n || {})[id] = +crayon; });
  Object.assign(page.link, fix.link);
  if (fix.hex) page.hex = fix.hex;
  (fix.drop || []).forEach((id) => {
    delete page.lab[id];
    page.add = (page.add || []).filter((a) => a.id !== id);
  });
}
fs.writeFileSync(FILE, text.slice(0, text.indexOf('window.HGCbnEasy')) + 'window.HGCbnEasy = ' + JSON.stringify(data) + ';\n');
