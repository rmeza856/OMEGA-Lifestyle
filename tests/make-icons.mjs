// Renders the OMEGA mark to the PNG sizes iPhone and the web app manifest need, plus the favicon.
// Run: node tests/make-icons.mjs
import { createRequire } from 'module';
import fs from 'fs';
import { omegaMark, LOGO } from '../src/lib/art.js';
const { chromium } = createRequire(import.meta.url)('playwright');

// s = how big the mark is inside the tile (the maskable icon needs extra margin for Android's crop).
const svg = (s, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" ${rounded ? 'rx="14"' : ''} fill="${LOGO.tile}"/><g transform="translate(${32 - 32 * s} ${32 - 31.5 * s}) scale(${s})">${omegaMark('m')}</g></svg>`;
fs.writeFileSync('public/icons/favicon.svg', svg(1.12, true));
const b = await chromium.launch();
for (const [name, size, s] of [['apple-touch-icon', 180, 1.12], ['icon-192', 192, 1.12], ['icon-512', 512, 1.12], ['maskable-512', 512, 0.9]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<html><body style="margin:0">${svg(s, false).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: false });
  await p.close();
}
await b.close();
console.log('icons ok');
