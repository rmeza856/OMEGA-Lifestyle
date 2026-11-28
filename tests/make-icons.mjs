// Renders the Ambi mark to the PNG sizes iPhone and the web app manifest need.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs';
const lanes = (s) => `<g transform="translate(${32 - 32 * s} ${32 - 32 * s}) scale(${s})"><rect x="9" y="16" width="46" height="32" rx="16" fill="none" stroke="#E76624" stroke-width="3.4"/><rect x="15" y="22" width="34" height="20" rx="10" fill="none" stroke="#9887EF" stroke-width="3.4"/><rect x="21" y="28" width="22" height="8" rx="4" fill="none" stroke="#00A888" stroke-width="3.4"/></g>`;
const svg = (s, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E222A"/><stop offset="1" stop-color="#0C0E12"/></linearGradient></defs><rect width="64" height="64" ${rounded ? 'rx="15"' : ''} fill="url(#g)"/>${lanes(s)}</svg>`;
fs.writeFileSync('public/icons/favicon.svg', svg(1, true));
const b = await chromium.launch();
for (const [name, size, s] of [['apple-touch-icon', 180, 1.08], ['icon-192', 192, 1.08], ['icon-512', 512, 1.08], ['maskable-512', 512, 0.86]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<html><body style="margin:0">${svg(s, false).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: false });
  await p.close();
}
await b.close();
console.log('icons ok');
