/**
 * Draws the Firefly Night firefly as storybook art: fine dark outline, soft shading, a lit tail.
 * Two pictures, wings up and wings out, so the game can flutter them.
 *   node scripts/firefly-art.mjs     (needs Playwright with Chrome)
 * Writes assets/runner/firefly-1.webp and firefly-2.webp.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const INK = '#3a2418';
/** One wing pair: the hard brown wing cover and the thin clear wing under it. */
const wings = (up) => `
  <g transform="rotate(${up ? 0 : -24} 104 92)">
    <path d="M100 92 C70 78 44 44 52 20 C60 4 86 14 98 40 C105 57 108 76 104 92Z" fill="url(#clear)" stroke="${INK}" stroke-width="2.6"/>
    <path d="M100 88 C84 66 70 44 62 26 M101 84 C94 62 86 42 78 24 M88 66 C80 62 70 52 62 42" fill="none" stroke="#7aa6c4" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>
    <path d="M60 24 C66 14 78 18 86 30" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>
  </g>
  <g transform="rotate(${up ? 0 : -12} 112 90)">
    <path d="M108 94 C92 74 88 40 104 16 C114 4 130 12 131 34 C132 58 124 80 116 94Z" fill="url(#cover)" stroke="${INK}" stroke-width="2.8"/>
    <path d="M112 88 C104 66 104 38 113 18" fill="none" stroke="#5b2f1c" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
    <path d="M120 20 C126 28 126 46 122 60" fill="none" stroke="#f2b88a" stroke-width="3.6" stroke-linecap="round" opacity=".7"/>
    <path d="M100 32 C96 46 98 62 104 76" fill="none" stroke="#f5cf6a" stroke-width="3" stroke-linecap="round" opacity=".85"/>
  </g>`;
const svg = (up) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="320" height="320">
<defs>
  <radialGradient id="tail" cx=".45" cy=".5" r=".62"><stop offset="0" stop-color="#fffde0"/><stop offset=".38" stop-color="#fff08a"/><stop offset=".78" stop-color="#ffcf3a"/><stop offset="1" stop-color="#ee9f22"/></radialGradient>
  <radialGradient id="body" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="#ff9c86"/><stop offset=".5" stop-color="#e8685a"/><stop offset="1" stop-color="#b53f3c"/></radialGradient>
  <radialGradient id="head" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="#a86a45"/><stop offset=".55" stop-color="#7d4a30"/><stop offset="1" stop-color="#55301f"/></radialGradient>
  <linearGradient id="cover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9744a"/><stop offset=".55" stop-color="#8d5033"/><stop offset="1" stop-color="#643521"/></linearGradient>
  <linearGradient id="clear" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#bfe0f5" stop-opacity=".8"/></linearGradient>
</defs>
${wings(up)}
<!-- lit tail, three rings -->
<path d="M104 92 C84 86 52 100 34 124 C22 141 24 163 41 169 C64 177 100 158 118 130 C126 114 120 97 104 92Z" fill="url(#tail)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M82 95 C94 108 96 130 88 151 M58 106 C70 120 71 144 62 165" fill="none" stroke="#c97a18" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
<path d="M40 132 C36 142 37 151 43 156" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".95"/>
<path d="M66 109 C74 105 78 104 82 104" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>
<!-- feet -->
<g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M104 136 C104 146 100 152 94 155"/><path d="M116 137 C118 147 116 154 111 159"/><path d="M128 133 C133 142 133 149 129 155"/></g>
<!-- coral coat with a daisy button -->
<path d="M96 96 C104 84 126 82 138 94 C148 106 144 128 128 136 C112 142 97 134 93 120 C91 110 92 102 96 96Z" fill="url(#body)" stroke="${INK}" stroke-width="3"/>
<path d="M100 104 C102 97 109 93 116 92" fill="none" stroke="#ffd2c4" stroke-width="4" stroke-linecap="round" opacity=".85"/>
<g transform="translate(110 119)"><g fill="#fff8ea" stroke="#d9b48c" stroke-width=".6">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="3.6" ry="5" cy="-5.4" transform="rotate(${a})"/>`).join('')}</g><circle r="3.4" fill="#ffc933"/></g>
<!-- feelers -->
<g fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"><path d="M142 60 C142 44 148 34 158 30"/><path d="M158 62 C162 48 170 42 181 42"/></g>
<g fill="#ffd84a" stroke="${INK}" stroke-width="2.4"><circle cx="160" cy="28" r="5.6"/><circle cx="183" cy="42" r="5.6"/></g>
<!-- head -->
<path d="M118 84 C119 65 137 54 156 57 C176 60 187 76 184 95 C181 114 164 124 146 121 C128 118 117 103 118 84Z" fill="url(#head)" stroke="${INK}" stroke-width="3"/>
<path d="M128 76 C132 68 140 64 148 63" fill="none" stroke="#d99a72" stroke-width="4.4" stroke-linecap="round" opacity=".85"/>
<!-- face -->
<g><ellipse cx="149" cy="86" rx="10.5" ry="12.5" fill="#fff" stroke="${INK}" stroke-width="2"/><ellipse cx="172" cy="87" rx="8.8" ry="11.6" fill="#fff" stroke="${INK}" stroke-width="2"/>
<ellipse cx="152" cy="88" rx="6.4" ry="8.4" fill="#2b1a12"/><ellipse cx="173.500" cy="89" rx="5.500" ry="7.800" fill="#2b1a12"/>
<circle cx="154.500" cy="84.500" r="2.700" fill="#fff"/><circle cx="175.600" cy="85.500" r="2.400" fill="#fff"/><circle cx="150" cy="92" r="1.300" fill="#fff"/><circle cx="172" cy="93" r="1.200" fill="#fff"/></g>
<path d="M153 105 C158 112 168 112 173 105" fill="#8c2f2c" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<ellipse cx="137" cy="101" rx="6" ry="4.200" fill="#f58f79" opacity=".85"/><ellipse cx="180" cy="101" rx="3.200" ry="3.800" fill="#f58f79" opacity=".8"/>
</svg>`;

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage();
for (const [i, up] of [[1, true], [2, false]]) {
  const url = await p.evaluate(async (s) => {
    const im = new Image(); im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(s); await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(im, 0, 0, 320, 320);
    return c.toDataURL('image/webp', 0.92);
  }, svg(up));
  writeFileSync(new URL(`../assets/runner/firefly-${i}.webp`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
