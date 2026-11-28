// Draws an EAN-13 barcode photo for the smoke test (tests/barcode.png). Run: node tests/make-barcode.mjs
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export function ean13(base12) {
  const d = base12.split('').map(Number), sum = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0), code = base12 + ((10 - sum % 10) % 10);
  const n = code.split('').map(Number), par = PARITY[n[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? L : G)[n[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[n[i]];
  return { code, bits: bits + '101' };
}
const { code, bits } = ean13('501234567890'), m = 4, q = 60, h = 220;
const bars = [...bits].map((b, i) => b === '1' ? `<rect x="${q + i * m}" y="40" width="${m}" height="${h}"/>` : '').join('');
const W = q * 2 + bits.length * m;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="330" style="background:#fff"><rect width="${W}" height="330" fill="#fff"/>${bars}<text x="${W / 2}" y="300" font-family="monospace" font-size="34" text-anchor="middle">${code}</text></svg>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: 330 } });
await p.setContent(`<body style="margin:0">${svg}</body>`);
await p.screenshot({ path: 'tests/barcode.png' });
await b.close();
console.log('barcode', code);
