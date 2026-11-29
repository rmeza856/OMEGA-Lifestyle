// Builds the AVRIX brand files in this folder: node brand/avrix/make.mjs
// avrix-icon.png (app-style tile), avrix-mark.png + avrix-mark.svg (logo alone),
// banners/banner-<colors>.png (3000 x 1000, the logo is the A of AVRIX), banners/all-colors.png (overview).
import { mark, markBox } from './marks.mjs';
import { writeFileSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = (f) => new URL('./' + f, import.meta.url);
const r = (n) => Math.round(n * 100) / 100;
const INK = '#0E0E0E', LIME = '#C8FF2E', WHITE = '#FFFFFF', ORANGE = '#FF6A1A', CYAN = '#22D3EE', PINK = '#FF3D8B', GOLD = '#FFC83D';

// The logo's A is 680 units tall in marks.mjs; the word is drawn at cap height 100, so 1 unit here = 6.8 there.
// V, R, I and X copy the logo's leg slant (0.353), leg weight (108 / 6.8) and rounded corners (8 / 6.8).
const C = 100, U = 6.8, S = 0.353, F = 22 / U, W = 108 / U, T = 15.5, TH = 13, SOFT = 8 / U;
const BAR_END = 393.4 / U; // the barbell reaches this far right of the A's center
const poly = (pts) => `M${pts.map((p) => p.map(r).join(' ')).join('L')}Z`;

function word(colors) {
  const box = markBox('refined');
  const B = F + S * C, y0 = (W - F) / S, paths = [];
  // the logo is the A: same art as the icon, scaled so its A matches the cap height
  const Ac = 0, aH = C + 2 * SOFT, aW = aH * box.w / box.h;
  const logo = mark('refined', { a: colors.a, bar: colors.bar }, { tile: false })
    .replace('viewBox="0 0 1024 1024"', `x="${r(Ac - aW / 2)}" y="${r(-SOFT)}" width="${r(aW)}" height="${r(aH)}" viewBox="${r(box.x)} ${r(box.y)} ${r(box.w)} ${r(box.h)}"`);
  // V clears the right end of the barbell by a small gap
  const Vc = Ac + BAR_END + F + S * (C - 67) + SOFT + 5;
  paths.push(poly([[Vc - B, 0], [Vc - B + W, 0], [Vc, C - y0], [Vc + B - W, 0], [Vc + B, 0], [Vc + F, C], [Vc - F, C]]));
  // R
  let x = Vc + B + 7;
  const bh = 56, rr = bh / 2, x1 = x + 31, ri = rr - TH;
  paths.push(`M${r(x)} 0H${r(x + T)}V${C}H${r(x)}Z`);
  paths.push(`M${r(x)} 0H${r(x1)}A${rr} ${rr} 0 0 1 ${r(x1)} ${bh}H${r(x)}Z` +
    `M${r(x + T)} ${TH}H${r(x1)}A${ri} ${ri} 0 0 1 ${r(x1)} ${bh - TH}H${r(x + T)}Z`);
  const lx = x + 28, ls = 0.33, lb = ls * (C - bh + TH);
  paths.push(poly([[lx, bh - TH], [lx + W, bh - TH], [lx + W + lb, C], [lx + lb, C]]));
  // I
  x = lx + W + lb + 8;
  paths.push(`M${r(x)} 0H${r(x + T)}V${C}H${r(x)}Z`);
  // X
  x = x + T + 8;
  const D = 0.4 * C;
  paths.push(poly([[x, 0], [x + W, 0], [x + D + W, C], [x + D, C]]));
  paths.push(poly([[x + D, 0], [x + D + W, 0], [x + W, C], [x, C]]));
  const letters = `<g fill="${colors.word}" stroke="${colors.word}" stroke-width="${r(2 * SOFT)}" stroke-linejoin="round">` +
    paths.map((d) => `<path d="${d}" fill-rule="evenodd"/>`).join('') + '</g>';
  return { logo, letters, left: Ac - aW / 2, right: x + D + W + SOFT };
}

// neon-style glow: three soft copies of the shape in the glow color under the crisp shape (sizes in the element's units)
let gid = 0;
function glowFilter(id, color, [s1, s2, s3], strength = 1) {
  const layer = (sd, op, n) => `<feGaussianBlur in="col" stdDeviation="${r(sd)}" result="${n}b"/>` +
    `<feComponentTransfer in="${n}b" result="${n}"><feFuncA type="linear" slope="${op}"/></feComponentTransfer>`;
  return `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">` +
    `<feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in" result="col"/>` +
    layer(s1, strength, 'g1') + layer(s2, 0.8 * strength, 'g2') + layer(s3, 0.6 * strength, 'g3') +
    `<feMerge><feMergeNode in="g3"/><feMergeNode in="g2"/><feMergeNode in="g1"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}
const ambient = (id, color, op) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/>` +
  `<stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

// tight logo on its own (viewBox in the 1024 grid)
function markSvg(color, { x = 0, y = 0, h } = {}) {
  const b = markBox('refined');
  const size = h ? ` x="${r(x)}" y="${r(y)}" width="${r(h * b.w / b.h)}" height="${r(h)}"` : '';
  return { svg: mark('refined', { a: color, bar: color }, { tile: false, title: 'AVRIX' })
    .replace('viewBox="0 0 1024 1024"', `viewBox="${r(b.x)} ${r(b.y)} ${r(b.w)} ${r(b.h)}"${size}`), ratio: b.w / b.h };
}

// ---- banner, 3000 x 1000 ----
function banner(c) {
  const Wd = 3000, Hd = 1000, cap = 330;
  const w = word(c), k = cap / C, wW = (w.right - w.left) * k;
  const x0 = (Wd - wW) / 2 - w.left * k, top = 280;
  const tagY = top + cap + 140;
  const words = [['A', 'THLETICS'], ['V', 'ITALITY'], ['R', 'ECOVERY'], ['I', 'NTAKE'], ['E', 'X', 'CELLENCE']];
  const hi = (t) => `<tspan fill="${c.accent}" fill-opacity="1">${t}</tspan>`;
  const tag = words.map((p) => p.length === 3 ? p[0] + hi(p[1]) + p[2] : hi(p[0]) + p[1]).join('  ·  ');
  const tagEl = `<text x="${Wd / 2}" y="${tagY}" text-anchor="middle" textLength="${r(wW)}" lengthAdjust="spacing" font-family="Inter" ` +
    `font-weight="600" font-size="40" fill="${c.tag}" fill-opacity="${c.tagOpacity ?? 1}" xml:space="preserve">${tag}</text>`;
  const ghost = markSvg(c.ghost, { x: 2380, y: -120, h: 1240 }).svg.replace('<svg ', `<svg opacity="${c.ghostOpacity ?? 0.035}" `);
  let defs = '', light = '', logo = w.logo;
  if (c.glow) { // glow sizes are in banner pixels, divided by k because the word is scaled
    const id = `glow${++gid}`, g = c.glow;
    defs = `<defs>${glowFilter(id, g.color, [6 / k, 22 / k, 64 / k], g.strength)}${ambient(id + 'a', g.ambient, g.ambientOpacity)}</defs>`;
    light = `<ellipse cx="${r(x0)}" cy="${r(top + cap * 0.55)}" rx="760" ry="480" fill="url(#${id}a)"/>`;
    logo = `<g filter="url(#${id})">${w.logo}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}">${defs}` +
    `<rect width="${Wd}" height="${Hd}" fill="${c.bg}"/>${light}${ghost}` +
    `<g transform="translate(${r(x0)} ${top}) scale(${r(k)})">${logo}${w.letters}</g>${tagEl}</svg>`;
}

// app-style icon with the purple glow, clipped to the rounded tile
function glowIcon(c) {
  const id = `glow${++gid}`, g = c.glow;
  return mark('refined', { a: c.a, bar: c.bar }, { title: 'AVRIX' })
    .replace('<svg ', '<svg width="1024" height="1024" ')
    .replace('fill="#0E0E0E"/>', `fill="${c.bg}"/><defs>${glowFilter(id, g.color, [5, 18, 52], g.strength)}${ambient(id + 'a', g.ambient, g.ambientOpacity)}` +
      `<clipPath id="${id}c"><rect width="1024" height="1024" rx="229"/></clipPath></defs>` +
      `<g clip-path="url(#${id}c)"><circle cx="512" cy="494" r="470" fill="url(#${id}a)"/><g filter="url(#${id})">`)
    .replace(/<\/g><\/svg>$/, '</g></g></g></svg>');
}

const dark = { bg: INK, word: WHITE, tag: '#8E948F', ghost: WHITE };
const COMBOS = [
  ['lime', 'Lime logo + white', { ...dark, a: LIME, bar: LIME, accent: LIME }],
  ['white-lime-bar', 'White + lime bar', { ...dark, a: WHITE, bar: LIME, accent: LIME }],
  ['white-orange-bar', 'White + orange bar', { ...dark, a: WHITE, bar: ORANGE, accent: ORANGE }],
  ['white-cyan-bar', 'White + cyan bar', { ...dark, a: WHITE, bar: CYAN, accent: CYAN }],
  ['white-pink-bar', 'White + hot pink bar', { ...dark, a: WHITE, bar: PINK, accent: PINK }],
  ['gold', 'Gold logo + white', { ...dark, a: GOLD, bar: GOLD, accent: GOLD }],
  ['on-lime', 'Black on lime', { bg: LIME, a: INK, bar: INK, word: INK, tag: INK, tagOpacity: 0.6, accent: INK, ghost: INK, ghostOpacity: 0.06 }],
  ['light', 'Black + orange bar on white', { bg: '#F4F4F1', a: INK, bar: ORANGE, word: INK, tag: INK, tagOpacity: 0.55, accent: ORANGE, ghost: INK, ghostOpacity: 0.04 }],
];
// dark theme with a glowing purple A (owner's request)
const night = { bg: '#0A0910', word: WHITE, tag: '#8F8A9C', accent: '#B994FF', ghost: WHITE, ghostOpacity: 0.03 };
const GLOWS = [
  ['purple-glow', 'Purple glow', { ...night, a: '#A970FF', bar: '#A970FF', glow: { color: '#8B3DFF', ambient: '#7B2FF7', ambientOpacity: 0.22, strength: 1 } }],
  ['neon-purple', 'Neon purple', { ...night, a: '#F4ECFF', bar: '#F4ECFF', glow: { color: '#9D5CFF', ambient: '#7B2FF7', ambientOpacity: 0.26, strength: 1.5 } }],
];
COMBOS.push(...GLOWS);

// ---- render ----
mkdirSync(out('banners'), { recursive: true });
const icon = mark('refined', { a: LIME, bar: LIME }, { title: 'AVRIX' }).replace('<svg ', '<svg width="1024" height="1024" ');
const solo = markSvg(LIME);
const soloW = 2048, soloH = Math.round(soloW / solo.ratio);
writeFileSync(out('avrix-mark.svg'), solo.svg.replace('<svg ', `<svg width="1024" height="${Math.round(1024 / solo.ratio)}" `));

const jobs = [
  ['avrix-icon.png', icon, 1024, 1024, true],
  ['avrix-mark.png', solo.svg.replace('<svg ', `<svg width="${soloW}" height="${soloH}" `), soloW, soloH, true],
  ...COMBOS.map(([id, , c]) => [`banners/banner-${id}.png`, banner(c), 3000, 1000, false]),
  ...GLOWS.map(([id, , c]) => [`avrix-icon-${id}.png`, glowIcon(c), 1024, 1024, true]),
];
// overview: every banner, labelled, two per row
const sheet = `<div style="display:grid;grid-template-columns:repeat(2,1000px);gap:56px 40px;padding:48px;background:#E9EBE7;font:600 22px Inter">` +
  COMBOS.map(([, name, c]) => `<div style="display:grid;gap:14px"><div style="width:1000px;height:333px;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px #0001">` +
    banner(c).replace('width="3000" height="1000"', 'width="1000" height="333.33"') + `</div><div style="color:#121413">${name}</div></div>`).join('') + '</div>';
jobs.push(['banners/all-colors.png', sheet, 2136, 900, false]);

const browser = await chromium.launch();
for (const [file, html, w, h, clear] of jobs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out(file).pathname, omitBackground: clear, fullPage: !clear });
  await page.close();
  console.log(file);
}
await browser.close();
