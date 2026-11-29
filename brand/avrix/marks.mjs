// AVRIX barbell A mark (the "Refined" direction is the chosen logo). Drawn as SVG on a 1024 icon grid.
export const BG = '#0E0E0E';
let uid = 0;
const r = (n) => Math.round(n * 10) / 10;

// ---- geometry, in local units: apex at (0,0), x centered ----
function refined({ skew = 0, w = 108, t = 46 } = {}) {
  const f = 22, H = 680, B = 262, yb = 0.67 * H, g = 24, soft = 8;
  const s = (B - f) / H;
  const outer = (y) => f + s * y;
  const y0 = (w - f) / s;
  const A = [[-f, 0], [f, 0], [B, H], [B - w, H], [0, y0], [-(B - w), H], [-B, H]];
  const big = { w: 60, h: 196 }, small = { w: 40, h: 128 };
  const px = outer(yb + big.h / 2) + soft + 26;
  const plates = [
    { x: px, w: big.w, h: big.h, rx: 14 },
    { x: px + big.w + 12, w: small.w, h: small.h, rx: 12 },
  ];
  const end = px + big.w + 12 + small.w + 30;
  return { kind: 'poly', A, soft, yb, t, g, plates, end, skew, H };
}

function rounded() {
  const B = 220, H = 580, sw = 118, yb = 0.64 * H, t = 46, g = 24;
  const s = B / H, th = Math.atan(s);
  const outer = (y) => s * y + sw / 2 / Math.cos(th);
  const big = { w: 64, h: 196 }, small = { w: 44, h: 128 };
  const px = outer(yb + big.h / 2) + 26;
  const plates = [
    { x: px, w: big.w, h: big.h, rx: big.w / 2 },
    { x: px + big.w + 12, w: small.w, h: small.h, rx: small.w / 2 },
  ];
  const end = px + big.w + 12 + small.w + 30;
  return { kind: 'stroke', B, H, sw, yb, t, g, plates, end, skew: 0 };
}

const GEOS = {
  refined: () => refined(),
  rounded: () => rounded(),
  drive: () => refined({ skew: -9, w: 122, t: 50 }),
};

// key points for fitting the mark into the tile
function points(G) {
  const pts = [];
  if (G.kind === 'poly') G.A.forEach((p) => pts.push(p));
  else {
    const e = G.sw / 2;
    pts.push([0, -e], [-G.B - e, G.H + e], [G.B + e, G.H + e]);
  }
  for (const p of G.plates) for (const sx of [-1, 1]) {
    pts.push([sx * (p.x + p.w), G.yb - p.h / 2], [sx * (p.x + p.w), G.yb + p.h / 2]);
  }
  pts.push([-G.end, G.yb], [G.end, G.yb]);
  const k = Math.tan((G.skew * Math.PI) / 180);
  return pts.map(([x, y]) => [x + k * y, y]);
}

function fit(G, { maxW = 760, maxH = 660, lift = 18 } = {}) {
  const pts = points(G);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0));
  const tx = 512 - k * (x0 + x1) / 2, ty = 512 - lift - k * (y0 + y1) / 2;
  return `translate(${r(tx)} ${r(ty)}) scale(${r(k * 1000) / 1000})${G.skew ? ` skewX(${G.skew})` : ''}`;
}

function barbell(G, color) {
  let s = `<rect x="${r(-G.end)}" y="${r(G.yb - G.t / 2)}" width="${r(2 * G.end)}" height="${G.t}" rx="${G.t / 2}" fill="${color}"/>`;
  for (const p of G.plates) for (const sx of [-1, 1]) {
    const x = sx < 0 ? -(p.x + p.w) : p.x;
    s += `<rect x="${r(x)}" y="${r(G.yb - p.h / 2)}" width="${p.w}" height="${p.h}" rx="${r(p.rx)}" fill="${color}"/>`;
  }
  return s;
}

function aShape(G, color) {
  if (G.kind === 'poly') {
    const d = G.A.map((p) => p.map(r).join(',')).join(' ');
    return `<polygon points="${d}" fill="${color}" stroke="${color}" stroke-width="${G.soft * 2}" stroke-linejoin="round"/>`;
  }
  return `<path d="M${-G.B} ${G.H}L0 0L${G.B} ${G.H}" fill="none" stroke="${color}" stroke-width="${G.sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// one icon: name = refined | rounded | drive; colors = { a, bar }
export function mark(name, colors, { tile = true, title = '' } = {}) {
  const G = GEOS[name]();
  const id = `m${++uid}`;
  const band = `<rect x="-2000" y="${r(G.yb - G.t / 2 - G.g)}" width="4000" height="${r(G.t + 2 * G.g)}" fill="#000"/>`;
  const plateCuts = G.plates.map((p) => [-1, 1].map((sx) => {
    const x = (sx < 0 ? -(p.x + p.w) : p.x) - G.g;
    return `<rect x="${r(x)}" y="${r(G.yb - p.h / 2 - G.g)}" width="${p.w + 2 * G.g}" height="${p.h + 2 * G.g}" rx="${r(p.rx + G.g)}" fill="#000"/>`;
  }).join('')).join('');
  const bg = tile ? `<rect width="1024" height="1024" rx="229" fill="${BG}"/>` : '';
  return `<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" role="img"${title ? ` aria-label="${title}"` : ' aria-hidden="true"'}>${bg}` +
    `<g transform="${fit(G)}"><mask id="${id}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="4000" height="4000">` +
    `<rect x="-2000" y="-2000" width="4000" height="4000" fill="#fff"/>${band}${plateCuts}</mask>` +
    `<g mask="url(#${id})">${aShape(G, colors.a)}</g>${barbell(G, colors.bar)}</g></svg>`;
}

// The mark's outline box inside the 1024 grid (same math as fit), for tight exports.
export function markBox(name, { maxW = 760, maxH = 660, lift = 18 } = {}) {
  const G = GEOS[name]();
  const pts = points(G);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0));
  const tx = 512 - k * (x0 + x1) / 2, ty = 512 - lift - k * (y0 + y1) / 2;
  const pad = (G.soft || 0) * k; // rounded corners stick out a little past the points
  return { x: tx + k * x0 - pad, y: ty + k * y0 - pad, w: k * (x1 - x0) + 2 * pad, h: k * (y1 - y0) + 2 * pad };
}
