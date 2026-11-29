import { S } from '../data/model.js';
import { ic } from '../lib/icons.js';

// Screen registry: R = full pages, SH = bottom sheets, ACT = tap handlers, INP = typing handlers, CHG = change handlers.
export const R = {}, SH = {}, ACT = {}, INP = {}, CHG = {};
// Training (the train tab) holds Analytics and every tracked sport (Gym, Runs, Swim, Bike and custom sports), with a switcher at the top.
export const TABS = ['food', 'train', 'cal', 'settings'];
const TAB_IC = { food: 'food', train: 'train', cal: 'cal', settings: 'set' };
const TAB_LABEL = { food: 'Food', train: 'Training', cal: 'Calendar', settings: 'Settings' };
export const TAB_OF = { boot: 'food', login: 'food', pickSports: 'food', onboard: 'food', food: 'food', mealEdit: 'food', stats: 'train', statsSport: 'train', gym: 'train', gymActive: 'train', gymEdit: 'train', runs: 'train', swim: 'train', bike: 'train', custom: 'train', cal: 'cal', calDay: 'cal', settings: 'settings' };
export const DOMAIN = { boot: 'neutral', login: 'neutral', pickSports: 'neutral', onboard: 'food', food: 'food', mealEdit: 'food', stats: 'neutral', statsSport: 'gym', gym: 'gym', gymActive: 'gym', gymEdit: 'gym', runs: 'run', swim: 'swim', bike: 'bike', custom: 'gold', cal: 'cal', calDay: 'cal', settings: 'neutral' };
const AUTH = new Set(['boot', 'login', 'pickSports', 'onboard']);
export const DEPTH = { food: 0, stats: 0, statsSport: 1, gym: 0, runs: 0, swim: 0, bike: 0, custom: 0, cal: 0, settings: 0, gymActive: 1, gymEdit: 1, calDay: 1, mealEdit: 1 };
const EASE = 'cubic-bezier(.2,.8,.2,1)', SHEET = 'cubic-bezier(.32,.72,0,1)';
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TRANS = {
  fwd: { dur: 360, in: [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-40px)' }] },
  back: { dur: 360, in: [{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(40px)' }] },
  push: { dur: 460, ease: SHEET, in: [{ transform: 'translateX(100%)' }, { transform: 'none' }], out: [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateX(-28%)', filter: 'brightness(.5)' }] },
  pop: { dur: 420, ease: SHEET, over: 'out', in: [{ transform: 'translateX(-28%)', filter: 'brightness(.5)' }, { transform: 'none', filter: 'brightness(1)' }], out: [{ transform: 'none' }, { transform: 'translateX(100%)' }] },
  zoomIn: { dur: 480, in: [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.14)' }] },
  zoomOut: { dur: 440, over: 'out', in: [{ opacity: 0, transform: 'scale(1.14)' }, { opacity: 1, transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.3)' }] },
  fade: { dur: 240, in: [{ opacity: 0 }, { opacity: 1 }], out: [{ opacity: 1 }, { opacity: 0 }] },
  enter: { dur: 540, in: [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], out: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.05)' }] }
};

let root, vp, tabs, layer, sheet, toastEl, toastT;
export const el = () => root;
export const cur = () => vp && vp.querySelector('.page.current');

export function mount(node) {
  root = node;
  root.innerHTML = `<div class="viewport"></div><div class="topfade"></div>
  <nav class="tabbar" aria-label="Pages"><span class="tab-ind"></span>${TABS.map(t => `<button class="tab" data-act="tab" data-tab="${t}">${ic(TAB_IC[t], 23, 2)}<span>${TAB_LABEL[t]}</span></button>`).join('')}</nav>
  <div class="sheet-layer"><div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"></div></div>
  <div class="toast" role="status" aria-live="polite"></div>`;
  vp = root.querySelector('.viewport'); tabs = [...root.querySelectorAll('.tab')];
  layer = root.querySelector('.sheet-layer'); sheet = root.querySelector('.sheet'); toastEl = root.querySelector('.toast');
  root.addEventListener('click', e => {
    if ((S.ui.goalMenu || S.ui.setMenu) && !e.target.closest('.goal-menu, .goal-pill, .goal-val')) closeMenus();
    const b = e.target.closest('[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const fn = ACT[b.dataset.act];
    if (fn) fn(b, e);
  });
  root.addEventListener('input', e => { const t = e.target.closest('[data-in]'); if (t && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
  root.addEventListener('change', e => { const t = e.target.closest('[data-change]'); if (t && CHG[t.dataset.change]) CHG[t.dataset.change](t, e); });
  root.addEventListener('submit', e => e.preventDefault());
  root.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
}

export function setTab(tab, screen) {
  const i = TABS.indexOf(tab);
  root.dataset.tab = tab; root.style.setProperty('--ti', i); root.style.setProperty('--tn', TABS.length);
  // The tab's color: Food orange, Train in the current sport's color, the rest neutral.
  root.dataset.tabc = tab === 'train' ? DOMAIN[screen] : tab;
  tabs.forEach((t, j) => { t.classList.toggle('on', j === i); if (j === i) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
}
// Themes: night (default), day, and the Pro themes black, midnight and gold (dark looks with their own
// backgrounds). Call with effectiveLook() from plan.js so a Pro theme falls back to night on Free.
const LOOK_BG = { night: '#0B0D11', day: '#F2F3F5', black: '#000000', midnight: '#0A1120', gold: '#0E0C08' };
export function setLook(look) {
  if (!LOOK_BG[look]) look = 'night';
  root.dataset.look = look; document.body.dataset.look = look;
  document.body.classList.toggle('day', look === 'day');
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', LOOK_BG[look]);
}

export function show(id, kind = 'none', origin) {
  vp.querySelectorAll('.page:not(.current)').forEach(p => p.remove());
  const old = cur();
  S.ui.screen = id; if (!AUTH.has(id)) S.ui.tabScreen[TAB_OF[id]] = id;
  S.ui.goalMenu = false; S.ui.setMenu = false;
  const page = document.createElement('div');
  page.className = 'page current'; page.dataset.screen = id; page.dataset.domain = DOMAIN[id];
  page.innerHTML = R[id]();
  vp.appendChild(page);
  setTab(TAB_OF[id], id);
  root.classList.toggle('auth', AUTH.has(id));
  if (old) { old.classList.remove('current'); old.setAttribute('aria-hidden', 'true'); old.inert = true; }
  if (!old || kind === 'none' || reduced) { if (old) old.remove(); return page; }
  const T = TRANS[kind], o = typeof origin === 'function' ? origin(page) : origin;
  page.style.zIndex = T.over === 'out' ? 1 : 2; old.style.zIndex = T.over === 'out' ? 2 : 1;
  if (o) { page.style.transformOrigin = o; old.style.transformOrigin = o; }
  const opts = { duration: T.dur, easing: T.ease || EASE, fill: 'both' };
  const a = page.animate(T.in, opts), b = old.animate(T.out, opts);
  b.onfinish = () => old.remove();
  a.onfinish = () => { a.cancel(); page.style.zIndex = ''; page.style.transformOrigin = ''; };
  growIn(page);
  return page;
}
// Re-render the current page in place (after data changes), keeping the scroll position.
export function refresh() {
  const p = cur(); if (!p) return;
  const y = p.scrollTop; p.innerHTML = R[p.dataset.screen](); p.scrollTop = y;
}
export function growIn(node) {
  node.querySelectorAll('[data-ring]').forEach(c => { const to = c.style.strokeDashoffset; c.style.transition = 'none'; c.style.strokeDashoffset = c.getAttribute('stroke-dasharray'); c.getBoundingClientRect(); c.style.transition = ''; c.style.strokeDashoffset = to; });
  node.querySelectorAll('.bar-fill').forEach(b => { const to = b.style.width; b.style.transition = 'none'; b.style.width = '0%'; b.getBoundingClientRect(); b.style.transition = ''; b.style.width = to; });
}
export function swapIn(node, html, dx = 0) {
  if (reduced || !node.animate) { node.innerHTML = html; return; }
  const a = node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dx}px)` }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
  a.onfinish = () => { node.innerHTML = html; a.cancel(); node.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE }); growIn(node); };
}
export function originOf(node) {
  const v = vp.getBoundingClientRect(), r = node.getBoundingClientRect();
  return `${(r.left + r.width / 2 - v.left).toFixed(1)}px ${(r.top + r.height / 2 - v.top).toFixed(1)}px`;
}

export let sheetKind = null;
export function openSheet(kind, domain = 'food') {
  sheetKind = kind;
  sheet.dataset.domain = domain; sheet.dataset.kind = kind;
  sheet.innerHTML = SH[kind]();
  sheet.scrollTop = 0;
  layer.classList.add('open');
}
export function renderSheet() { if (sheetKind) sheet.innerHTML = SH[sheetKind](); }
export const sheetEl = () => sheet;
export function closeSheet() {
  if (!layer.classList.contains('open')) return;
  layer.classList.remove('open'); sheetKind = null;
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
}
export function toast(html, ms = 2600) {
  toastEl.innerHTML = html; toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}
export const okToast = text => toast(`${ic('check', 16, 3)}${text}`);
export function closeMenus() {
  S.ui.goalMenu = false; S.ui.setMenu = false;
  const p = cur(); if (!p) return;
  p.querySelectorAll('.goal-menu').forEach(m => m.remove());
  p.querySelectorAll('.goal-pill, .goal-val').forEach(x => x.setAttribute('aria-expanded', 'false'));
}
export function countTo(node, to) {
  if (!node) return;
  const from = parseFloat(node.textContent.replace(/[^0-9.]/g, '')) || 0;
  if (reduced) { node.textContent = Math.round(to).toLocaleString('en-US'); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3); node.textContent = Math.round(from + (to - from) * e).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
