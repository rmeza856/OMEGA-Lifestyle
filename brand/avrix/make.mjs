// Builds the AVRIX brand files in this folder: node brand/avrix/make.mjs
// avrix-icon.png (app-style tile), avrix-mark.png + avrix-mark.svg (logo alone), avrix-banner.png (3000 x 1000).
import { mark, markBox, BG } from './marks.mjs';
import { writeFileSync } from 'fs';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');

const LIME = '#C8FF2E', WHITE = '#FFFFFF', GREY = '#8E948F';
const out = (f) => new URL('./' + f, import.meta.url);
const r = (n) => Math.round(n * 100) / 100;

// ---- AVRIX wordmark: cap height 100; A, V and X share the mark's slanted legs ----
const C = 100, T = 18, TH = 15, S = 0.4, F = 3, W = 19.5;
const poly = (pts) => `M${pts.map((p) => p.map(r).join(' ')).join('L')}Z`;
function wordmark() {
  const B = F + S * C, y0 = (W - F) / S, paths = [];
  // A, with a crossbar set low like the barbell in the mark
  let cx = B;
  paths.push(poly([[cx - F, 0], [cx + F, 0], [cx + B, C], [cx + B - W, C], [cx, y0], [cx - B + W, C], [cx - B, C]]));
  const half = (y) => F + S * y - W / 2, yt = 65.5, yb = 76.5;
  paths.push(poly([[cx - half(yt), yt], [cx + half(yt), yt], [cx + half(yb), yb], [cx - half(yb), yb]]));
  // V nests against the A with an even gap
  cx = cx + 2 * F + S * C + 9;
  paths.push(poly([[cx - B, 0], [cx - B + W, 0], [cx, C - y0], [cx + B - W, 0], [cx + B, 0], [cx + F, C], [cx - F, C]]));
  // R
  let x = cx + B + 7;
  const bh = 58, rr = bh / 2, x1 = x + 32, ri = rr - TH;
  paths.push(`M${r(x)} 0H${r(x + T)}V${C}H${r(x)}Z`);
  paths.push(`M${r(x)} 0H${r(x1)}A${rr} ${rr} 0 0 1 ${r(x1)} ${bh}H${r(x)}Z` +
    `M${r(x + T)} ${TH}H${r(x1)}A${ri} ${ri} 0 0 1 ${r(x1)} ${bh - TH}H${r(x + T)}Z`);
  const lx = x + 30, ls = 0.36;
  paths.push(poly([[lx, bh - TH], [lx + W, bh - TH], [lx + W + ls * (C - bh + TH), C], [lx + ls * (C - bh + TH), C]]));
  // I
  x = lx + W + ls * (C - bh + TH) + 8;
  paths.push(`M${r(x)} 0H${r(x + T)}V${C}H${r(x)}Z`);
  // X
  x = x + T + 9;
  const D = 0.42 * C;
  paths.push(poly([[x, 0], [x + W, 0], [x + D + W, C], [x + D, C]]));
  paths.push(poly([[x + D, 0], [x + D + W, 0], [x + W, C], [x, C]]));
  return { width: x + D + W, d: paths };
}

// the mark on its own, cropped tight (viewBox in the 1024 grid)
function markSvg(color, { x = 0, y = 0, h } = {}) {
  const b = markBox('refined');
  const vb = `${r(b.x)} ${r(b.y)} ${r(b.w)} ${r(b.h)}`;
  const size = h ? ` x="${r(x)}" y="${r(y)}" width="${r(h * b.w / b.h)}" height="${r(h)}"` : '';
  return { svg: mark('refined', { a: color, bar: color }, { tile: false, title: 'AVRIX' }).replace('viewBox="0 0 1024 1024"', `viewBox="${vb}"${size}`), ratio: b.w / b.h };
}

// ---- banner, 3000 x 1000 ----
function banner() {
  const Wd = 3000, Hd = 1000;
  const mH = 380, m = markSvg(LIME, { h: mH }), mW = mH * m.ratio;
  const cap = 210, wm = wordmark(), wmW = wm.width * cap / C, gap = 90;
  const rowW = mW + gap + wmW, x0 = (Wd - rowW) / 2, cy = 440;
  const markEl = markSvg(LIME, { x: x0, y: cy - mH / 2, h: mH }).svg;
  const wmEl = `<g transform="translate(${r(x0 + mW + gap)} ${r(cy - cap / 2)}) scale(${cap / C})" fill="${WHITE}">` +
    wm.d.map((d) => `<path d="${d}" fill-rule="evenodd"/>`).join('') + '</g>';
  const words = [['A', 'THLETICS'], ['V', 'ITALITY'], ['R', 'ECOVERY'], ['I', 'NTAKE'], ['E', 'X', 'CELLENCE']];
  const lime = (t) => `<tspan fill="${LIME}">${t}</tspan>`;
  const tag = words.map((w) => w.length === 3 ? w[0] + lime(w[1]) + w[2] : lime(w[0]) + w[1]).join('  ·  ');
  const tagEl = `<text x="${Wd / 2}" y="${cy + 300}" text-anchor="middle" textLength="${r(rowW)}" lengthAdjust="spacing" ` +
    `font-family="Inter" font-weight="600" font-size="34" fill="${GREY}" xml:space="preserve">${tag}</text>`;
  // a huge, faint copy of the mark running off the right edge
  const ghost = markSvg(WHITE, { x: 2380, y: -120, h: 1240 }).svg.replace('<svg ', '<svg opacity="0.035" ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}">` +
    `<rect width="${Wd}" height="${Hd}" fill="${BG}"/>${ghost}${markEl}${wmEl}${tagEl}</svg>`;
}

// ---- render ----
const icon = mark('refined', { a: LIME, bar: LIME }, { title: 'AVRIX' }).replace('<svg ', '<svg width="1024" height="1024" ');
const solo = markSvg(LIME);
const soloW = 2048, soloH = Math.round(soloW / solo.ratio);
writeFileSync(out('avrix-mark.svg'), solo.svg.replace('<svg ', '<svg width="1024" height="' + Math.round(1024 / solo.ratio) + '" '));

const jobs = [
  ['avrix-icon.png', icon, 1024, 1024, true],
  ['avrix-mark.png', solo.svg.replace('<svg ', `<svg width="${soloW}" height="${soloH}" `), soloW, soloH, true],
  ['avrix-banner.png', banner(), 3000, 1000, false],
];
const browser = await chromium.launch();
for (const [file, svg, w, h, clear] of jobs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out(file).pathname, omitBackground: clear });
  await page.close();
  console.log(file, w + 'x' + h);
}
await browser.close();
