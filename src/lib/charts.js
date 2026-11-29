// Small charts drawn as SVG strings, to scale. Marks take their color from data-domain (the sport's --accent),
// while text, grid and goal lines use the theme's inks, so every chart works in every look.
// Every bar or point has a tap target (data-act="chart-tip") that shows its numbers under the chart.
import { esc } from './util.js';

export const CW = 310; // drawing width; the SVG scales to the card
const T = 10, R = 6, B = 18;

// Round numbers for axes.
function step(x) { if (!(x > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
export function niceMax(v) { return step(v > 0 ? v : 1); }
// A range for a line that doesn't start at zero: 3 or 4 round ticks around lo..hi.
export function niceRange(lo, hi) {
  if (!(hi > lo)) { const pad = Math.abs(lo) * 0.05 || 1; lo -= pad; hi += pad; }
  const s = step((hi - lo) / 2), a = Math.floor(lo / s) * s, b = Math.ceil(hi / s) * s, ticks = [];
  for (let v = a; v <= b + s / 1e6; v += s) ticks.push(Math.round(v * 1e6) / 1e6);
  return { min: a, max: b, ticks };
}

const leftPad = (ticks, fmtY) => Math.max(22, 6 + Math.max(...ticks.map(t => String(fmtY(t)).length)) * 5.6);
function frame(H, ticks, y, fmtY, L) {
  return ticks.map(t => `<line class="cg" x1="${L}" x2="${CW - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="ct" x="${L - 5}" y="${(y(t) + 3).toFixed(1)}" text-anchor="end">${esc(fmtY(t))}</text>`).join('');
}
function xLabels(labels, x0, band, H) {
  return labels.map((l, i) => l ? `<text class="ct" x="${(x0 + band * i + 1).toFixed(1)}" y="${H - B + 13}">${esc(l)}</text>` : '').join('');
}
// A bar whose top corners are rounded and whose base sits square on the baseline.
const topRound = (x, y, w, h, r = 2.5) => {
  if (!(h > 0.4)) return '';
  r = Math.min(r, w / 2, h);
  return `M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)}V${(y + h).toFixed(1)}Z`;
};
const hit = (x, w, H, tip, i) => `<rect class="chit" x="${x.toFixed(1)}" y="${T}" width="${w.toFixed(1)}" height="${H - T - B}" data-act="chart-tip" data-i="${i}" data-tip="${esc(tip)}"/>`;

// One series of bars. opts: { vals, domain, labels, tips, fmtY, goal, H }
export function bars({ vals, domain, labels, tips, fmtY = v => v, goal = null, H = 120 }) {
  const top = Math.max(...vals, goal || 0), max = niceMax(top), ticks = [0, max / 2, max];
  const L = leftPad(ticks, fmtY), band = (CW - L - R) / vals.length, bw = Math.max(2, Math.min(18, band * .6));
  const y = v => T + (H - T - B) * (1 - v / max);
  let s = frame(H, ticks, y, fmtY, L);
  vals.forEach((v, i) => {
    const x = L + band * i + (band - bw) / 2, under = goal != null && v < goal && i < vals.length - 1;
    s += `<g class="cb${under ? ' dim' : ''}" data-i="${i}"><path class="cm" data-domain="${domain}" d="${topRound(x, y(v), bw, y(0) - y(v))}"/></g>`;
  });
  if (goal != null) s += `<line class="cgoal" x1="${L}" x2="${CW - R}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}"/>`;
  s += vals.map((_, i) => hit(L + band * i, band, H, tips[i], i)).join('');
  return `<svg class="chart" viewBox="0 0 ${CW} ${H}" role="img">${s}${xLabels(labels, L, band, H)}</svg>`;
}

// Bars stacked by series, in a fixed order, with a 2px gap between segments.
// opts: { series: [{ domain, vals }], labels, tips, fmtY, H }
export function stack({ series, labels, tips, fmtY = v => v, H = 140 }) {
  const n = labels.length, totals = labels.map((_, i) => series.reduce((a, s) => a + s.vals[i], 0));
  const max = niceMax(Math.max(...totals)), ticks = [0, max / 2, max];
  const L = leftPad(ticks, fmtY), band = (CW - L - R) / n, bw = Math.max(2, Math.min(18, band * .6));
  const span = H - T - B, y0 = T + span;
  let s = frame(H, ticks, v => T + span * (1 - v / max), fmtY, L);
  for (let i = 0; i < n; i++) {
    const x = L + band * i + (band - bw) / 2, segs = series.filter(sr => sr.vals[i] > 0);
    let base = y0; s += `<g class="cb" data-i="${i}">`;
    segs.forEach((sr, j) => {
      const h = span * sr.vals[i] / max, gap = j ? 2 : 0, yTop = base - h, hh = h - gap;
      if (hh > 0.4) s += j === segs.length - 1
        ? `<path class="cm" data-domain="${sr.domain}" d="${topRound(x, yTop, bw, hh)}"/>`
        : `<rect class="cm" data-domain="${sr.domain}" x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}"/>`;
      base = yTop;
    });
    s += '</g>';
  }
  s += labels.map((_, i) => hit(L + band * i, band, H, tips[i], i)).join('');
  return `<svg class="chart" viewBox="0 0 ${CW} ${H}" role="img">${s}${xLabels(labels, L, band, H)}</svg>`;
}

// A line over time. pts: [{ x: 0..1 across the range, v, tip }]. labels sit under `n` equal slots.
export function line({ pts, domain, labels, fmtY = v => v, end = '', H = 120, lowerIsBetter = false }) {
  const vs = pts.map(p => p.v), { min, max, ticks } = niceRange(Math.min(...vs), Math.max(...vs));
  const L = leftPad(ticks, fmtY), wd = CW - L - R, span = H - T - B, band = wd / labels.length;
  const y = v => T + span * (1 - (v - min) / (max - min)), X = p => L + band / 2 + (wd - band) * p.x;
  const xy = pts.map(p => [X(p), y(p.v)]);
  const d = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  let s = frame(H, ticks, y, fmtY, L);
  if (xy.length > 1) s += `<path class="ca" data-domain="${domain}" d="${d}L${xy.at(-1)[0].toFixed(1)},${y(min).toFixed(1)}L${xy[0][0].toFixed(1)},${y(min).toFixed(1)}Z"/><path class="cl" data-domain="${domain}" d="${d}"/>`;
  const [ex, ey] = xy.at(-1);
  s += `<circle class="cdot" data-domain="${domain}" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4"/>`;
  if (end) { const below = ey < T + 16; s += `<text class="cend" x="${Math.min(ex, CW - R).toFixed(1)}" y="${(below ? ey + 16 : ey - 9).toFixed(1)}" text-anchor="end">${esc(end)}</text>`; }
  s += xy.map((p, i) => `<circle class="chit" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="11" data-act="chart-tip" data-i="p${i}" data-tip="${esc(pts[i].tip)}"/>`).join('');
  return `<svg class="chart" viewBox="0 0 ${CW} ${H}" role="img">${s}${xLabels(labels, L, band, H)}</svg>`;
}

// A tiny bar chart for the sport cards: no axes, just the shape.
export function spark(vals, domain, W = 64, H = 26) {
  const max = Math.max(...vals, 0), band = W / vals.length, bw = Math.max(1.5, band * .62);
  const bars = max > 0 ? vals.map((v, i) => topRound(band * i + (band - bw) / 2, H - (H - 2) * v / max, bw, (H - 2) * v / max, 1.5)).join('') : '';
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="cg" x1="0" x2="${W}" y1="${H - .5}" y2="${H - .5}"/>${bars ? `<path class="cm" data-domain="${domain}" d="${bars}"/>` : ''}</svg>`;
}
