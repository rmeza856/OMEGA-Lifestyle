// Renders the AVRIX app icon (the glowing barbell A, brand/avrix-icon.png) to the PNG sizes iPhone and the
// web app manifest need, plus the favicon. Run: node tests/make-icons.mjs
import { createRequire } from 'module';
import fs from 'fs';
import { avrixMark, avrixTile } from '../src/lib/art.js';
const { chromium } = createRequire(import.meta.url)('playwright');

// s = how big the mark is inside the tile (the maskable icon needs extra margin for Android's crop).
// PNG icons are square: iPhone and Android round the corners themselves.
const svg = (s, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${avrixTile('m')}<rect width="64" height="64" ${rounded ? 'rx="14"' : ''} fill="url(#mt)"/><g transform="translate(${32 - 32 * s} ${32 - 32 * s}) scale(${s})">${avrixMark('m')}</g></svg>`;
fs.writeFileSync('public/icons/favicon.svg', svg(1.08, true));
const b = await chromium.launch();
for (const [name, size, s] of [['apple-touch-icon', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['maskable-512', 512, 0.84]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<html><body style="margin:0">${svg(s, false).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: false });
  await p.close();
}
await b.close();
console.log('icons ok');
