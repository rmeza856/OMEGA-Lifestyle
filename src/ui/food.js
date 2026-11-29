import { S, MODE, targetOf, ruleShort, ruleLong, foodStatus, totalsOn, entriesOn, loggedDays, recents, daysAgo } from '../data/model.js';
import { upsert, remove, saveSettings } from '../data/actions.js';
import { R, SH, ACT, CHG, INP, cur, show, openSheet, closeSheet, renderSheet, sheetEl, swapIn, toast, okToast, countTo, closeMenus } from './nav.js';
import { ic } from '../lib/icons.js';
import { fmt, esc, uid, todayKey, fromKey, dayLabel, longDay, timeLabel, weekStart, addDays, MO, frac, num } from '../lib/util.js';
import { isPro, limits, labelsLeft, photosLeft, applyUsage } from '../services/plan.js';
import { findBarcode } from '../services/barcode.js';
import { completeMacros, filledNote } from '../services/macros.js';
import { adSlot } from '../services/ads.js';
import { prepImage } from '../services/image.js';
import { app } from '../services/app.js';
import { reportLink } from './feedback.js';
import { openPro } from './pro.js';
import { sportOf, sportByGoalKey, goalOf, setGoal } from '../data/sports.js';
import { myMealsHtml, menuButton, addToDraft } from './meals.js';

const RING_C = 2 * Math.PI * 68;
export const goodChip = t => `<span class="good-chip">${ic('check', 13, 3)}${t}</span>`;

export function goalMenu(cls = '') {
  const g = S.settings;
  return `<div class="goal-menu${cls}" role="menu" aria-label="Goal">${['maint', 'cut', 'bulk'].map(m => `<button class="gm-item${g.mode === m ? ' on' : ''}" role="menuitemradio" aria-checked="${g.mode === m}" data-act="goal-set" data-m="${m}"><span class="gm-ic">${ic(MODE[m].ic, 18, 2.4)}</span><span class="gm-t"><b>${MODE[m].name}</b><small>${ruleLong(g, m)}</small></span><span class="gm-k">${fmt(targetOf(g, m))}</span></button>`).join('')}<p class="gm-foot">Change these numbers any time in Settings.</p></div>`;
}

// Weekly sport goal: the same kind of quick menu as the food goal, 1 to 7 a week.
// Takes a sport id (lift, run, swim, bike or a custom sport); data-k is that sport's goal key.
export function weekGoalTop(id) {
  const sp = sportOf(id), n = goalOf(id), k = sp.goal;
  return `<div class="hero-top"><button class="goal-pill" data-act="week-goal-menu" data-k="${k}" aria-haspopup="menu" aria-expanded="${S.ui.goalMenu === k}"><span class="gp-ic">${ic('target', 15, 2.4)}</span>${n} ${n === 1 ? sp.one : sp.many} a week${ic('down', 15, 2.4)}</button><span class="hero-rule">Weeks run Mon–Sun</span></div>${S.ui.goalMenu === k ? weekGoalMenu(k) : ''}`;
}
function weekGoalMenu(k) {
  const id = sportByGoalKey(k), sp = sportOf(id), n = goalOf(id);
  return `<div class="goal-menu week-menu" role="menu" aria-label="${esc(sp.many)} per week"><p class="wm-title">How many ${esc(sp.many)} a week?</p><div class="wm-grid">${[1, 2, 3, 4, 5, 6, 7].map(x => `<button class="${x === n ? 'on' : ''}" role="menuitemradio" aria-checked="${x === n}" data-act="week-goal-set" data-k="${k}" data-n="${x}">${x}</button>`).join('')}</div><p class="gm-foot">The calendar checks off each week every sport reaches its goal.</p></div>`;
}
ACT['week-goal-menu'] = b => {
  const k = b.dataset.k;
  const open = S.ui.goalMenu !== k; closeMenus();
  if (open) { S.ui.goalMenu = k; b.closest('.hero-top').insertAdjacentHTML('afterend', weekGoalMenu(k)); b.setAttribute('aria-expanded', 'true'); }
};
ACT['week-goal-set'] = async b => {
  const id = sportByGoalKey(b.dataset.k), sp = sportOf(id), n = Number(b.dataset.n);
  closeMenus(); await setGoal(id, n);
  const pg = cur(), y = pg.scrollTop; pg.innerHTML = R[pg.dataset.screen](); pg.scrollTop = y;
  okToast(`Goal set to ${n} ${n === 1 ? sp.one : esc(sp.many)} a week`);
};

R.food = () => {
  const log = S.ui.foodView === 'log';
  return `<header class="ah"><div class="ah-row">
    <div><h1>Food</h1><p class="ah-sub" data-k="fsub">${log ? 'Past days' : longDay(new Date())}</p></div>
    <div class="seg" data-v="${S.ui.foodView}"><span class="seg-thumb"></span><button data-act="food-view" data-v="today">Today</button><button data-act="food-view" data-v="log">Log</button></div>
  </div></header>
  <div class="pg food-body">${log ? foodLog() : foodToday()}</div>`;
};

function todayLine(t) {
  const g = S.settings, s = foodStatus(t), target = targetOf(g);
  if (!t.n) return `<span>Nothing logged yet today.</span>`;
  if (s.hit) { const d = t.kcal - target; return `${goodChip('On track today')}<span>${Math.abs(d) < 5 ? 'Right on your target' : `${fmt(Math.abs(d))} kcal ${d > 0 ? 'over' : 'under'} your target`}</span>`; }
  const kLeft = target - t.kcal, pLeft = (g.protein || 0) - t.p, prot = pLeft > 0 ? `<b>${fmt(pLeft)} g</b> protein` : '';
  if (g.mode === 'cut') return kLeft < 0 ? `<span><b>${fmt(-kLeft)} kcal</b> over your target</span>` : `<span>Up to <b>${fmt(kLeft)} kcal</b> left${prot ? ` · ${prot} to go` : ''}</span>`;
  if (g.mode === 'bulk') { const q = []; if (kLeft > 0) q.push(`<b>${fmt(kLeft)} kcal</b>`); if (prot) q.push(prot); return q.length ? `<span>At least ${q.join(' and ')} to go</span>` : `<span>${s.reason}</span>`; }
  if (kLeft < -g.kWin) return `<span><b>${fmt(-kLeft)} kcal</b> over your target</span>`;
  const q = []; if (kLeft > g.kWin) q.push(`<b>${fmt(kLeft)} kcal</b>`); if (prot) q.push(prot);
  return q.length ? `<span>${q.join(' and ')} to go</span>` : `<span>${s.reason}</span>`;
}
function macroRow(label, k, v, goal) {
  if (!goal) return `<div class="macro"><div class="macro-top"><span class="macro-label">${label}</span><span class="macro-val nogoal"><b data-k="${k}">${fmt(v)}</b> g</span></div><span class="bar nogoal"><span class="bar-fill" data-bar="${k}" style="width:0%"></span></span></div>`;
  return `<div class="macro"><div class="macro-top"><span class="macro-label">${label}</span><span class="macro-val"><b data-k="${k}">${fmt(v)}</b> / ${fmt(goal)} g</span></div>
  <span class="bar"><span class="bar-fill" data-bar="${k}" style="width:${(Math.min(1, v / goal) * 100).toFixed(1)}%"></span></span></div>`;
}
const SRC = { photo: ['sparkles', 'Photo'], label: ['scan', 'Label'], typed: ['pencil', 'Typed'], recent: ['recent', 'Recent'], ai: ['sparkles', 'Typed'], meal: ['list', 'Meal'], menu: ['sparkles', 'Menu pick'] };
function entryRow(e, isNew) {
  const [i, l] = SRC[e.src] || SRC.typed, sel = S.ui.selecting, on = sel && S.ui.selEntries.includes(e.id);
  const thumb = sel ? `<span class="thumb sel-ck${on ? ' on' : ''}">${ic('check', 18, 3)}</span>` : `<span class="thumb">${e.thumb ? `<img src="${e.thumb}" alt="">` : ic(e.src === 'recent' ? 'recent' : e.src === 'meal' ? 'list' : 'pencil', 18)}</span>`;
  return `<li><button class="entry${isNew ? ' row-in' : ''}${on ? ' picked' : ''}" data-act="${sel ? 'sel-toggle' : 'entry'}" data-id="${e.id}"${sel ? ` role="checkbox" aria-checked="${on}"` : ''}>${thumb}
  <span class="entry-main"><b>${esc(e.name)}</b><small>${timeLabel(e.ts)} · ${ic(i, 12, 2.2)}${l}${e.note ? ` · ${esc(e.note)}` : ''}</small></span>
  <span class="entry-nums"><b>${fmt(e.kcal)}</b><small>${fmt(e.p)} P · ${fmt(e.c)} C · ${fmt(e.f || 0)} F</small></span></button></li>`;
}
// The three ways to add food. Labels (and barcodes) use the cheap scan; meal photos are Pro.
function addButtons() {
  const label = labelsLeft() > 0 ? `<label class="act" for="label-file">${ic('scan', 21, 2.1)}<span>Scan a label</span></label>` : `<button class="act" data-act="open-pro" data-reason="limit">${ic('scan', 21, 2.1)}<span>Scan a label</span></button>`;
  const meal = !isPro() ? `<button class="act" data-act="open-pro" data-reason="mealphoto">${ic('camera', 21, 2.1)}<span>Snap a meal</span><span class="pro-tag">${ic('crown', 10, 2.4)}PRO</span></button>`
    : photosLeft() > 0 ? `<label class="act" for="snap-file">${ic('camera', 21, 2.1)}<span>Snap a meal</span></label>` : `<button class="act" data-act="open-pro" data-reason="photo-limit">${ic('camera', 21, 2.1)}<span>Snap a meal</span></button>`;
  return `<div class="actions act3">${isPro() ? meal + label : label + meal}<button class="act" data-act="manual">${ic('pencil', 21, 2.1)}<span>Type it in</span></button></div>`;
}
function scanNote() {
  const L = S.usage.labels || {}, P = S.usage.photos || {}, l = labelsLeft(), ph = photosLeft();
  if (!isPro()) return `<p class="scan-left">${ic('scan', 13, 2.2)}${l} of ${L.limit ?? limits().labelScans} free label scans left today · <button data-act="open-pro" data-reason="scans">Get more</button></p>`;
  const low = [];
  if (ph <= 5) low.push(`${ph} of ${P.limit ?? limits().mealPhotos} meal photos`);
  if (l <= 5) low.push(`${l} of ${L.limit ?? limits().labelScans} label scans`);
  return low.length ? `<p class="scan-left">${ic('sparkles', 13, 2.2)}${low.join(' and ')} left today</p>` : '';
}
export const fileInput = (id, change = 'snap') => `<input type="file" id="${id}" accept="image/*" data-change="${change}" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" tabindex="-1" aria-hidden="true">`;

function foodToday() {
  const k = todayKey(), t = totalsOn(k), g = S.settings, target = targetOf(g) || 1, pk = Math.min(1, t.kcal / target), hit = t.n && foodStatus(t).hit;
  const list = entriesOn(k).slice().reverse();
  return `<section class="card hero${hit ? ' is-hit' : ''}">
    <div class="hero-top"><button class="goal-pill" data-act="goal-menu" aria-haspopup="menu" aria-expanded="${!!S.ui.goalMenu}"><span class="gp-ic">${ic(MODE[g.mode].ic, 15, 2.6)}</span>${MODE[g.mode].name}${ic('down', 15, 2.4)}</button><span class="hero-rule">${ruleShort(g)}</span></div>
    ${S.ui.goalMenu ? goalMenu() : ''}
    <div class="hero-row">
      <div class="ring-wrap">
        <svg class="ring" viewBox="0 0 160 160" width="152" height="152" aria-hidden="true"><circle class="ring-track" cx="80" cy="80" r="68"/><circle class="ring-fill" data-ring cx="80" cy="80" r="68" transform="rotate(-90 80 80)" stroke-dasharray="${RING_C.toFixed(2)}" style="stroke-dashoffset:${(RING_C * (1 - pk)).toFixed(2)}"/></svg>
        <div class="ring-center"><b class="ring-num" data-k="kcal">${fmt(t.kcal)}</b><span>of ${fmt(targetOf(g))} kcal</span></div>
      </div>
      <div class="macros m3">${macroRow('Protein', 'p', t.p, g.protein)}${macroRow('Carbs', 'c', t.c, g.carbs)}${macroRow('Fat', 'f', t.f, g.fat)}</div>
    </div>
    <div class="hero-status" data-k="status">${todayLine(t)}</div>
  </section>
  ${addButtons()}
  <div class="menu-row">${menuButton()}</div>
  ${fileInput('snap-file')}${fileInput('label-file', 'label-snap')}
  ${scanNote()}
  <div class="list-head"><span>Today</span><span class="lh-r"><span data-k="count">${list.length} ${list.length === 1 ? 'entry' : 'entries'}</span>${list.length && !S.ui.selecting ? `<button class="lh-btn" data-act="sel-start">Select</button>` : ''}</span></div>
  ${S.ui.selecting ? '<p class="sel-hint">Tap the foods to save together as a meal.</p>' : ''}
  ${list.length ? `<ul class="entries" data-k="entries">${list.map(e => entryRow(e)).join('')}</ul>` : `<div class="empty"><b>Nothing logged yet</b>Snap a photo of your meal or a nutrition label, or type it in.</div>`}
  ${S.ui.selecting ? `<div class="sel-bar"><button class="btn btn-quiet" data-act="sel-cancel">Cancel</button><button class="btn btn-accent" data-act="sel-save">Save ${S.ui.selEntries.length || ''} as a meal</button></div>` : ''}`;
}

function weekLabel(k) {
  const ws = weekStart(k), thisW = weekStart(todayKey());
  if (ws === thisW) return 'This week';
  if (ws === addDays(thisW, -7)) return 'Last week';
  const t = fromKey(ws); return `Week of ${MO[t.getMonth()]} ${t.getDate()}`;
}
function foodLog() {
  const today = todayKey(), days = loggedDays().filter(k => k < today);
  if (!days.length) return `<div class="empty"><b>No past days yet</b>Each day moves here after midnight, with its calories, protein and carbs.</div>`;
  const maxAge = limits().logDays, visible = days.filter(k => daysAgo(k) <= maxAge), hidden = days.length - visible.length;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7));
  const pips = last7.map(k => { const t = totalsOn(k); return { k, s: t.n ? (foodStatus(t).hit ? 'hit' : 'miss') : 'none', t }; });
  const logged = pips.filter(p => p.s !== 'none'), n = logged.length || 1;
  const avg = f => logged.reduce((a, p) => a + p.t[f], 0) / n;
  const row = k => { const t = totalsOn(k), s = foodStatus(t);
    return `<div class="log-row"><span class="log-day"><b>${dayLabel(fromKey(k))}</b>${s.hit ? '' : `<small>${s.reason}</small>`}</span><span class="num">${fmt(t.kcal)}</span><span class="num">${fmt(t.p)}</span><span class="num">${fmt(t.c)}</span><span class="num">${fmt(t.f)}</span><span class="st ${s.hit ? 'hit' : 'miss'}" role="img" aria-label="${s.hit ? 'Hit' : 'Missed'}">${ic(s.hit ? 'check' : 'minus', 12, 3.2)}</span></div>`; };
  let html = '', wk = '';
  for (const k of visible) { const w = weekLabel(k); if (w !== wk) { html += `<div class="log-wk">${w}</div>`; wk = w; } html += row(k); }
  return `<section class="card log-sum">
    <div class="ls-top"><span class="ls-title">Last 7 days</span><span class="ls-hits">${pips.filter(p => p.s === 'hit').length} of 7 days hit</span></div>
    <div class="ls-pips">${pips.map(p => `<span class="lp ${p.s === 'none' ? '' : p.s}"><i></i><small>${'SMTWTFS'[fromKey(p.k).getDay()]}</small></span>`).join('')}</div>
    <div class="ls-grid ls4"><div><b>${fmt(avg('kcal'))}</b><small>avg kcal</small></div><div><b>${fmt(avg('p'))} g</b><small>avg protein</small></div><div><b>${fmt(avg('c'))} g</b><small>avg carbs</small></div><div><b>${fmt(avg('f'))} g</b><small>avg fat</small></div></div>
  </section>
  ${adSlot('food-log')}
  <div class="log"><div class="log-hd"><span>Day</span><span>kcal</span><span>Prot</span><span>Carbs</span><span>Fat</span><span></span></div>${html}</div>
  ${hidden ? `<div class="lock-row">${ic('lock', 20, 2)}<div><b>${hidden} older ${hidden === 1 ? 'day' : 'days'}</b><span>Your full history is part of AVRIX Pro.</span></div><button class="btn btn-quiet" style="height:38px" data-act="open-pro" data-reason="history">See Pro</button></div>` : ''}`;
}

// ----- today page live updates -----
function updateToday(newEntry) {
  const pg = cur(); if (!pg || pg.dataset.screen !== 'food' || S.ui.foodView !== 'today') return;
  const body = pg.querySelector('.food-body');
  if (!pg.querySelector('[data-k="entries"]')) { body.innerHTML = foodToday(); return; }
  pg.scrollTo({ top: 0, behavior: 'smooth' });
  const k = todayKey(), t = totalsOn(k), g = S.settings, target = targetOf(g) || 1, hit = foodStatus(t).hit;
  const ring = pg.querySelector('[data-ring]'); if (ring) ring.style.strokeDashoffset = (RING_C * (1 - Math.min(1, t.kcal / target))).toFixed(2);
  [['p', g.protein], ['c', g.carbs], ['f', g.fat]].forEach(([key, goal]) => { const b = pg.querySelector(`[data-bar="${key}"]`); if (b && goal) b.style.width = (Math.min(1, t[key] / goal) * 100).toFixed(1) + '%'; });
  countTo(pg.querySelector('[data-k="kcal"]'), t.kcal); countTo(pg.querySelector('[data-k="p"]'), t.p); countTo(pg.querySelector('[data-k="c"]'), t.c); countTo(pg.querySelector('[data-k="f"]'), t.f);
  pg.querySelector('[data-k="status"]').innerHTML = todayLine(t);
  const wasHit = pg.querySelector('.hero').classList.contains('is-hit');
  pg.querySelector('.hero').classList.toggle('is-hit', hit);
  if (newEntry) pg.querySelector('[data-k="entries"]').insertAdjacentHTML('afterbegin', entryRow(newEntry, true));
  const n = entriesOn(k).length; pg.querySelector('[data-k="count"]').textContent = `${n} ${n === 1 ? 'entry' : 'entries'}`;
  if (hit && !wasHit) setTimeout(() => okToast('On track today'), 700);
}
export async function addEntry(e) {
  S.ui.selecting = false; S.ui.selEntries = [];
  const entry = { id: uid(), date: todayKey(), ts: Date.now(), ...e };
  await upsert('entry', entry);
  closeSheet();
  if (S.ui.screen !== 'food' || S.ui.foodView !== 'today') { S.ui.foodView = 'today'; show('food', 'fade'); return; }
  setTimeout(() => updateToday(entry), 320);
}
export function refreshScanNote() {
  const pg = cur(); if (!pg || pg.dataset.screen !== 'food' || S.ui.foodView !== 'today') return;
  pg.querySelector('.food-body').innerHTML = foodToday();
}

ACT['food-view'] = b => {
  const v = b.dataset.v; if (S.ui.foodView === v) return;
  S.ui.foodView = v; const pg = cur();
  pg.querySelector('.seg').dataset.v = v;
  pg.querySelector('[data-k="fsub"]').textContent = v === 'log' ? 'Past days' : longDay(new Date());
  swapIn(pg.querySelector('.food-body'), v === 'log' ? foodLog() : foodToday(), v === 'log' ? 24 : -24);
};
ACT['goal-menu'] = b => {
  S.ui.goalMenu = !S.ui.goalMenu; const hero = cur().querySelector('.hero');
  hero.querySelectorAll('.goal-menu').forEach(m => m.remove());
  if (S.ui.goalMenu) hero.querySelector('.hero-top').insertAdjacentHTML('afterend', goalMenu());
  b.setAttribute('aria-expanded', S.ui.goalMenu);
};
ACT['goal-set'] = async b => {
  const m = b.dataset.m; closeMenus();
  await saveSettings({ mode: m });
  const pg = cur();
  if (pg.dataset.screen === 'food') {
    const ring = pg.querySelector('[data-ring]'), from = ring ? ring.style.strokeDashoffset : null, body = pg.querySelector('.food-body');
    body.innerHTML = S.ui.foodView === 'log' ? foodLog() : foodToday();
    const nr = body.querySelector('[data-ring]');
    if (nr && from) { const to = nr.style.strokeDashoffset; nr.style.transition = 'none'; nr.style.strokeDashoffset = from; nr.getBoundingClientRect(); nr.style.transition = ''; nr.style.strokeDashoffset = to; }
  } else { const y = pg.scrollTop; pg.innerHTML = R[pg.dataset.screen](); pg.scrollTop = y; }
  okToast(`Goal set to ${MODE[m].name} · ${fmt(targetOf(S.settings))} kcal a day`);
};

// ----- AI photo sheet -----
const PORTIONS = [['All of it', 1], ['¾', 0.75], ['½', 0.5], ['¼', 0.25]];
const stepBtn = (k, d) => `<button class="nf-step" data-act="nf" data-k="${k}" data-d="${d}" aria-label="${d < 0 ? 'Less' : 'More'}">${ic(d < 0 ? 'minus' : 'plus', 14, 2.6)}</button>`;
function photoTag(a) {
  if (a.phase === 'scan') return `${ic('sparkles', 14, 2.2)}<span>${a.mode === 'label' ? (a.code === undefined ? 'Looking for a barcode…' : a.code ? 'Barcode found, looking it up…' : 'Reading the label…') : 'Reading your photo…'}</span>`;
  if (a.phase !== 'result') return `${ic('image', 14, 2.2)}<span>Your photo</span>`;
  const demo = a.demo ? ' · sample' : '';
  if (a.res.source === 'barcode') return `${ic('scan', 14, 2.2)}<span>Barcode found</span>`;
  if (a.res.kind !== 'label' && a.demo) return `${ic('info', 14, 2.2)}<span>Sample answer, not your photo</span>`;
  return a.res.kind === 'label' ? `${ic('scan', 14, 2.2)}<span>Nutrition label found${demo}</span>` : `${ic('sparkles', 14, 2.2)}<span>AI estimate</span>`;
}
// In demo mode no AI runs, so every meal photo gets the same sample answer. Say so plainly.
const demoNote = () => `<div class="demo-note">${ic('info', 16, 2.2)}<span><b>This is a sample, not your photo.</b> The AI isn’t connected yet, so every meal photo shows this same answer. Once it’s set up, it reads your real photo.</span></div>`;
function mealItems(r) {
  const items = Array.isArray(r.items) ? r.items.filter(x => x && x.name) : [];
  if (items.length < 2) return '';
  return `<ul class="ai-items">${items.map(x => `<li><span>${esc(x.name)}${x.amount ? `<small>${esc(x.amount)}</small>` : ''}</span><b>${fmt(x.calories)}</b></li>`).join('')}</ul>`;
}
function mealBody(a) {
  const v = a.vals, check = String(a.res.check || '').trim();
  return `${a.demo ? demoNote() : ''}<div class="ai-seen"><b>${esc(a.res.name)}</b><span>${esc(a.res.description)}</span></div>
  ${mealItems(a.res)}
  <div class="portion"><p class="portion-q">How much did you eat?</p><div class="opts" style="--n:4">${PORTIONS.map(([l, x]) => `<button class="chip${a.portion === x ? ' on' : ''}" data-act="portion" data-v="${x}">${l}</button>`).join('')}</div></div>
  <div class="nf"><div class="nf-title">Nutrition estimate</div>
    <div class="nf-row nf-cal"><span>Calories</span><span class="nf-ctl">${stepBtn('kcal', -10)}<b data-nf="kcal">${fmt(v.kcal)}</b>${stepBtn('kcal', 10)}</span></div>
    <div class="nf-row"><span>Protein</span><span class="nf-ctl">${stepBtn('p', -1)}<b data-nf="p">${fmt(v.p)} g</b>${stepBtn('p', 1)}</span></div>
    <div class="nf-row"><span>Carbs</span><span class="nf-ctl">${stepBtn('c', -1)}<b data-nf="c">${fmt(v.c)} g</b>${stepBtn('c', 1)}</span></div>
    <div class="nf-row"><span>Fat</span><span class="nf-ctl">${stepBtn('f', -1)}<b data-nf="f">${fmt(v.f)} g</b>${stepBtn('f', 1)}</span></div>
    <p class="nf-foot">Portions are judged from the photo. Adjust anything that looks off. An estimate, not medical advice.</p></div>
  ${check ? `<p class="ai-check">${ic('sparkles', 15, 2.2)}<span><b>To be more exact:</b> ${esc(check)} Type the answer below and tap Re-check.</span></p>` : ''}
  <div class="ai-note"><input id="ai-note" autocomplete="off" placeholder="Add a detail, e.g. 8 oz salmon" aria-label="Add a detail" value="${esc(a.note || '')}"><button class="lh-btn" data-act="recheck">Re-check</button></div>
  ${reportLink()}
  <div class="sh-actions"><label class="btn btn-quiet" for="snap-file-2">${ic('camera', 18)}Retake</label><button class="btn btn-accent" data-act="add-ai">${a.forMeal ? 'Add to meal' : 'Add to today'}</button></div>`;
}
// Servings: − and + move by a quarter; the number itself can be typed (like 1.3).
const servStr = s => String(Math.round(s * 100) / 100);
const servUnit = s => s === 1 ? 'serving' : 'servings';
function labelNums(a) {
  const s = a.serv, r = a.res, t = { kcal: r.calories * s, p: r.protein_g * s, c: r.carbs_g * s, f: (r.fat_g || 0) * s };
  return `<div class="nf-title">For ${servStr(s)} ${servUnit(s)}</div>
    <div class="nf-row nf-cal"><span>Calories</span><b>${fmt(t.kcal)}</b></div>
    <div class="nf-row"><span>Protein</span><b>${fmt(t.p)} g</b></div>
    <div class="nf-row"><span>Carbs</span><b>${fmt(t.c)} g</b></div>
    <div class="nf-row"><span>Fat</span><b>${fmt(t.f)} g</b></div>
    <p class="nf-foot">Per serving: ${fmt(r.calories)} kcal · ${fmt(r.protein_g)} g protein · ${fmt(r.carbs_g)} g carbs · ${fmt(r.fat_g || 0)} g fat${r.source === 'barcode' ? '<br>Data from Open Food Facts. Check it against the package.' : ''}</p>`;
}
function labelBody(a) {
  const s = a.serv, r = a.res, unit = servUnit(s);
  return `<div class="ai-seen"><b>${esc(r.name)}</b><span>${r.source === 'barcode' ? 'From the barcode.' : 'Read from the label.'}${r.serving_size ? ` 1 serving is ${esc(r.serving_size)}.` : ''}${r.servings_per_container ? ` ${fmt(r.servings_per_container)} per container.` : ''}</span></div>
  <div class="ask"><p class="ask-q">How many servings did you have?</p>
    <div class="serv"><button class="nf-step" data-act="serv-step" data-d="-1" aria-label="A quarter serving less">${ic('minus', 16, 2.6)}</button><label class="serv-n"><input class="serv-in" id="serv-in" data-in="serv-in" data-change="serv-in" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${servStr(s)}" aria-label="Servings"><small data-k="serv-unit">${unit}</small></label><button class="nf-step" data-act="serv-step" data-d="1" aria-label="A quarter serving more">${ic('plus', 16, 2.6)}</button></div>
    <p class="serv-hint">− and + change it by ¼. Tap the number to type any amount, like 1.3.</p>
    <div class="opts" style="--n:5">${[0.5, 1, 1.5, 2, 3].map(x => `<button class="chip${x === s ? ' on' : ''}" data-act="serv" data-v="${x}">${frac(x)}</button>`).join('')}</div>
  </div>
  <div class="nf" data-k="lbl-nf">${labelNums(a)}</div>
  ${reportLink()}
  <div class="sh-actions"><label class="btn btn-quiet" for="snap-file-2">${ic('camera', 18)}Retake</label><button class="btn btn-accent" data-act="add-label">${a.forMeal ? 'Add to meal' : 'Add to today'}</button></div>`;
}
const skeleton = () => `<div class="skel"><i style="width:62%;height:18px"></i><i style="width:88%"></i><i style="width:100%;height:118px;border-radius:14px"></i><i style="width:70%"></i></div>`;
function errorBody(a) {
  const second = a.errAct === 'retry' ? `<button class="btn btn-accent" data-act="scan-retry">Try again</button>`
    : a.errAct === 'as-meal' ? `<button class="btn btn-accent" data-act="as-meal">${ic('camera', 17)}Estimate the meal</button>`
    : a.errAct === 'pro' ? `<button class="btn btn-accent" data-act="open-pro" data-reason="mealphoto">See Pro</button>`
    : `<button class="btn btn-accent" data-act="manual">${ic('pencil', 17)}Type it in</button>`;
  return `<div class="ai-error"><b>${esc(a.errTitle)}</b><span>${esc(a.err)}</span></div>
  <div class="sh-actions"><label class="btn btn-quiet" for="snap-file-2">${ic('camera', 18)}${a.mode === 'label' ? 'Snap the label' : 'Try another'}</label>${second}</div>`;
}
SH.photo = () => {
  const a = S.ai;
  const body = a.phase === 'scan' ? skeleton() : a.phase === 'error' ? errorBody(a) : a.res.kind === 'label' ? labelBody(a) : mealBody(a);
  return `<div class="grabber"></div><div class="sh-head"><h2>${a.mode === 'label' ? 'Scan a label' : 'Snap a meal'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="photo${a.phase === 'scan' ? ' scanning' : ''}"><img class="photo-img" src="${a.img}" alt="Your photo"><span class="scan"></span><span class="photo-tag">${photoTag(a)}</span></div>
  <div class="ai-body">${body}</div>${fileInput('snap-file-2', 'retake')}`;
};
function aiFail(r) {
  if (r && r.error === 'offline') return ['You’re offline', 'Photo scans need a connection. You can type it in instead.'];
  if (r && r.error === 'declined') return ['Couldn’t read that photo', 'Try a different photo, or type it in.'];
  if (r && r.error === 'signed_out') return ['You’re signed out', 'Log in again to use photo scans.'];
  if (r && r.error === 'slow_down') return ['Too many scans at once', 'Wait a minute, then try again.'];
  if (r && r.error === 'paused') return ['Scans are paused for today', 'Something unusual happened, so AI scans are paused until tomorrow. Barcodes and typing still work.'];
  return ['Something went wrong', 'The scan didn’t finish. Try again, or type it in.'];
}
async function runPhoto() {
  const a = S.ai, token = a.token = Symbol('scan');
  let r;
  if (a.mode === 'label') {
    if (a.code === undefined) { a.code = await findBarcode(a.file); if (S.ai === a && a.token === token && sheetEl().dataset.kind === 'photo') renderSheet(); }
    r = a.code ? await app.B.barcode({ code: a.code }) : await app.B.aiLabel({ image: a.base64, mediaType: a.mediaType });
  } else r = await app.B.aiPhoto({ image: a.base64, mediaType: a.mediaType, note: a.note });
  applyUsage(r);
  if (S.ai !== a || a.token !== token) return;
  if (r && r.error === 'limit') { closeSheet(); refreshScanNote(); setTimeout(() => openPro(r.pool === 'photos' ? 'photo-limit' : 'limit'), 380); return; }
  if (r && r.error === 'pro_only') { closeSheet(); setTimeout(() => openPro('mealphoto'), 380); return; }
  const res = r && r.result;
  if (r && r.error === 'offline' && a.mode === 'label' && a.code) Object.assign(a, lookupFailed(a.code));
  else if (r && r.error === 'not_found') Object.assign(a, { phase: 'error', errAct: '', errTitle: 'Not in the food database yet', err: `The barcode (${r.code || a.code}) isn’t in Open Food Facts. Snap the nutrition label instead, or type it in.` });
  else if (!r || r.error || !res) { const [t, m] = aiFail(r); Object.assign(a, { phase: 'error', errAct: '', errTitle: t, err: m }); }
  else if (a.mode === 'label' && res.kind === 'meal') Object.assign(a, isPro()
    ? { phase: 'error', errAct: 'as-meal', errTitle: 'This looks like a meal', err: 'There’s no nutrition label in this photo. Estimate it as a meal instead? That uses a meal photo.' }
    : { phase: 'error', errAct: 'pro', errTitle: 'This looks like a meal', err: 'Scan a label reads nutrition labels and barcodes. AI meal photos are part of Pro.' });
  else if (res.kind === 'not_food' || res.kind === 'other') Object.assign(a, { phase: 'error', errAct: '', errTitle: a.mode === 'label' ? 'No label or barcode found' : 'No food found', err: a.mode === 'label' ? 'Get the Nutrition Facts panel or the barcode close and in focus, then try again.' : 'I couldn’t find food or a nutrition label in that photo. Try another photo, or type it in.' });
  else Object.assign(a, { phase: 'result', res, demo: !!r.demo, portion: 1, serv: 1, vals: { kcal: res.calories, p: res.protein_g, c: res.carbs_g, f: res.fat_g || 0 } });
  if (sheetEl().dataset.kind === 'photo') { renderSheet(); }
  refreshScanNote();
}
// A barcode was read but the food database couldn't be reached. Inside the claude.ai preview (a framed page)
// outside websites are blocked, so say that instead of "offline".
function lookupFailed(code) {
  let framed = true; try { framed = window.top !== window.self; } catch { /* cross-origin frame */ }
  if (framed) return { phase: 'error', errAct: '', errTitle: 'Barcodes don’t work in this preview', err: `The barcode (${code}) was read, but the claude.ai preview can’t reach the food database. Open AVRIX from your home screen to look up barcodes.` };
  if (!navigator.onLine) return { phase: 'error', errAct: 'retry', errTitle: 'You’re offline', err: 'Barcode lookups need a connection. Try again when you’re back online, or type it in.' };
  return { phase: 'error', errAct: 'retry', errTitle: 'Couldn’t reach the food database', err: `The barcode (${code}) was read, but the database didn’t answer. Try again in a moment, or snap the nutrition label.` };
}
ACT['scan-retry'] = () => { const a = S.ai; if (!a) return; a.phase = 'scan'; renderSheet(); runPhoto(); };
CHG.snap = input => { const file = input.files && input.files[0]; input.value = ''; if (file) startScan(file, false, 'meal'); };
CHG['label-snap'] = input => { const file = input.files && input.files[0]; input.value = ''; if (file) startScan(file, false, 'label'); };
CHG.retake = input => { const file = input.files && input.files[0]; input.value = ''; if (file && S.ai) startScan(file, !!S.ai.forMeal, S.ai.mode === 'meal' && S.ai.phase === 'result' ? 'meal' : S.ai.mode); };
// mode: 'label' (barcode first, then the label reader) or 'meal' (AI meal photo, Pro).
// forMeal: the result is added to the meal being built instead of to today's log.
export async function startScan(file, forMeal = false, mode = 'label') {
  if (mode === 'meal' && !isPro()) { closeSheet(); openPro('mealphoto'); return; }
  if (mode === 'meal' ? photosLeft() <= 0 : labelsLeft() <= 0) { closeSheet(); openPro(mode === 'meal' ? 'photo-limit' : 'limit'); return; }
  let img;
  try { img = await prepImage(file); } catch { toast(`${ic('info', 16, 2.2)}That photo couldn’t be opened. Try another.`); return; }
  S.ai = { phase: 'scan', mode, file, code: undefined, img: img.dataUrl, base64: img.base64, mediaType: img.mediaType, thumb: img.thumb, note: '', forMeal };
  openSheet('photo');
  runPhoto();
}
// Pro: a photo sent to "Scan a label" turned out to be a meal; estimate it with the meal model.
ACT['as-meal'] = () => {
  const a = S.ai; if (!a) return;
  if (photosLeft() <= 0) { closeSheet(); openPro('photo-limit'); return; }
  Object.assign(a, { mode: 'meal', phase: 'scan' }); renderSheet(); runPhoto();
};
ACT.recheck = () => {
  const a = S.ai; if (!a) return;
  if (photosLeft() <= 0) { closeSheet(); openPro('photo-limit'); return; }
  a.note = (sheetEl().querySelector('#ai-note') || {}).value || '';
  a.phase = 'scan'; renderSheet(); runPhoto();
};
ACT.portion = b => {
  const a = S.ai, x = Number(b.dataset.v); a.portion = x;
  a.vals = { kcal: Math.round(a.res.calories * x / 10) * 10, p: Math.round(a.res.protein_g * x), c: Math.round(a.res.carbs_g * x), f: Math.round((a.res.fat_g || 0) * x) };
  const sh = sheetEl();
  sh.querySelectorAll('[data-act="portion"]').forEach(c => c.classList.toggle('on', c === b));
  sh.querySelector('[data-nf="kcal"]').textContent = fmt(a.vals.kcal); sh.querySelector('[data-nf="p"]').textContent = `${fmt(a.vals.p)} g`; sh.querySelector('[data-nf="c"]').textContent = `${fmt(a.vals.c)} g`; sh.querySelector('[data-nf="f"]').textContent = `${fmt(a.vals.f)} g`;
};
ACT.nf = b => {
  const a = S.ai, k = b.dataset.k; a.vals[k] = Math.max(0, a.vals[k] + Number(b.dataset.d));
  sheetEl().querySelector(`[data-nf="${k}"]`).textContent = k === 'kcal' ? fmt(a.vals.kcal) : `${fmt(a.vals[k])} g`;
};
// Updates the numbers in place, so typing in the servings box keeps the keyboard up.
function setServ(v, typed = false) {
  const a = S.ai; if (!a || !a.res || !(v > 0)) return;
  a.serv = Math.round(Math.min(50, v) * 100) / 100;
  const sh = sheetEl(), nf = sh.querySelector('[data-k="lbl-nf"]'), u = sh.querySelector('[data-k="serv-unit"]'), inp = sh.querySelector('#serv-in');
  if (nf) nf.innerHTML = labelNums(a);
  if (u) u.textContent = servUnit(a.serv);
  if (inp && !typed) inp.value = servStr(a.serv);
  sh.querySelectorAll('[data-act="serv"]').forEach(c => c.classList.toggle('on', Number(c.dataset.v) === a.serv));
}
ACT.serv = b => setServ(Number(b.dataset.v));
// − and + snap to the quarter grid: 1.3 goes up to 1.5 and down to 1.25.
ACT['serv-step'] = b => { const q = S.ai.serv * 4, up = Number(b.dataset.d) > 0; setServ(Math.max(0.25, (up ? Math.floor(q + 1e-9) + 1 : Math.ceil(q - 1e-9) - 1) / 4)); };
INP['serv-in'] = t => { const v = num(t.value, NaN); if (v > 0 && v <= 50) setServ(v, true); };
CHG['serv-in'] = t => { t.value = servStr(S.ai.serv); };
ACT['add-ai'] = () => { const a = S.ai; if (a.forMeal) { addToDraft({ name: a.res.name, kcal: a.vals.kcal, p: a.vals.p, c: a.vals.c, f: a.vals.f }); return; } addEntry({ name: a.res.name, kcal: Math.round(a.vals.kcal), p: Math.round(a.vals.p), c: Math.round(a.vals.c), f: Math.round(a.vals.f), src: 'photo', thumb: a.thumb, note: a.portion !== 1 ? `${frac(a.portion)} portion` : '' }); };
ACT['add-label'] = () => { const a = S.ai, s = a.serv, r = a.res; if (a.forMeal) { addToDraft({ name: `${r.name}${s !== 1 ? `, ${frac(s)} servings` : ''}`, kcal: r.calories * s, p: r.protein_g * s, c: r.carbs_g * s, f: (r.fat_g || 0) * s }); return; } addEntry({ name: r.name, kcal: Math.round(r.calories * s), p: Math.round(r.protein_g * s), c: Math.round(r.carbs_g * s), f: Math.round((r.fat_g || 0) * s), src: 'label', thumb: a.thumb, note: `${frac(s)} ${servUnit(s)}` }); };

// ----- type it in -----
SH.manual = () => {
  const m = S.manual || {}, rec = recents();
  return `<div class="grabber"></div><div class="sh-head"><h2>Add food</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  ${myMealsHtml()}
  <div class="field-block" style="margin:0"><label class="f-label" for="m-name">What did you eat?</label><input class="f-input" id="m-name" autocomplete="off" placeholder="e.g. Turkey sandwich" value="${esc(m.name || '')}"></div>
  ${macroBoxes('m')}
  <button class="btn btn-ghost" data-act="m-estimate">${ic('sparkles', 17, 2.2)}Fill in the blanks from the name</button>
  <p class="msg" data-k="m-msg">${fillHint()}</p>
  ${rec.length ? `<div class="list-head sh-lh"><span>Recent</span><span>Tap to add</span></div>
  <ul class="recents">${rec.map((r, i) => `<li><button data-act="recent" data-i="${i}"><span><b>${esc(r.name)}</b><small>${fmt(r.kcal)} kcal · ${fmt(r.p)} P · ${fmt(r.c)} C · ${fmt(r.f || 0)} F</small></span>${ic('plus', 18, 2.4)}</button></li>`).join('')}</ul>` : ''}
  <button class="btn btn-accent wide" data-act="add-manual">Add to today</button>`;
};
ACT.manual = () => { S.manual = null; closeSheet(); setTimeout(() => openSheet('manual'), S.ai ? 300 : 0); };
ACT.recent = b => { const r = recents()[Number(b.dataset.i)]; if (r) addEntry({ name: r.name, kcal: r.kcal, p: r.p, c: r.c, f: r.f || 0, src: 'recent', thumb: r.thumb || null }); };
// Calories, protein, carbs and fat boxes. A blank box is filled in (see services/macros.js).
export function macroBoxes(pre, v = {}) {
  const box = (k, label) => `<label class="m-f"><span>${label}</span><input id="${pre}-${k}" inputmode="numeric" autocomplete="off" placeholder="–" value="${v[k] ?? ''}"></label>`;
  return `<div class="m-grid m4">${box('kcal', 'Calories')}${box('p', 'Protein g')}${box('c', 'Carbs g')}${box('fat', 'Fat g')}</div>`;
}
export const fillHint = () => `Leave a box blank and it’s filled in: one blank from the other numbers, more from the name${isPro() ? '' : ` (1 label scan, ${labelsLeft()} left today)`}.`;
export function readBoxes(root, pre) {
  const read = id => { const el = root.querySelector(`#${pre}-${id}`), t = el ? el.value.trim() : ''; const n = num(t, NaN); return t === '' || !Number.isFinite(n) ? null : Math.max(0, n); };
  return { kcal: read('kcal'), p: read('p'), c: read('c'), f: read('fat') };
}
export function writeBoxes(root, pre, v) { [['kcal', 'kcal'], ['p', 'p'], ['c', 'c'], ['f', 'fat']].forEach(([k, id]) => { const el = root.querySelector(`#${pre}-${id}`); if (el) el.value = Math.round(v[k]); }); }
// Runs the fill-in for a sheet's boxes. Returns the completed numbers, or null if nothing could be added.
export async function fillBoxes(root, pre, name, msgEl) {
  const vals = readBoxes(root, pre), blanks = Object.values(vals).filter(v => v == null).length;
  if (blanks === 4 && !name) { msgEl.className = 'msg bad'; msgEl.textContent = 'Type what you ate or some numbers first.'; root.querySelector(`#${pre}-kcal`).focus(); return null; }
  const fields = root.querySelectorAll('.m-f'); fields.forEach(f => f.classList.add('busy'));
  const res = await completeMacros(vals, name);
  fields.forEach(f => f.classList.remove('busy'));
  if (res.how === 'failed') { msgEl.className = 'msg bad'; msgEl.textContent = aiFail({ error: res.error })[1]; return null; }
  if (res.how === 'noname' && vals.kcal == null) { msgEl.className = 'msg bad'; msgEl.textContent = 'Add the calories, or the food’s name so it can be estimated.'; return null; }
  writeBoxes(root, pre, res.vals);
  res.note = res.how === 'noscans' ? 'No label scans left today, so the blank boxes are 0.' : res.how === 'noname' ? 'Blank boxes are 0. Add the food’s name to have them estimated.' : filledNote(res);
  refreshScanNote();
  return res;
}
ACT['m-estimate'] = async b => {
  const sh = sheetEl(), name = sh.querySelector('#m-name').value.trim(), msg = sh.querySelector('[data-k="m-msg"]');
  const vals = readBoxes(sh, 'm');
  if (!Object.values(vals).some(v => v == null)) { msg.className = 'msg'; msg.textContent = 'All four are filled in. Clear a box to have it filled in again.'; return; }
  if (!name && Object.values(vals).filter(v => v == null).length > 1) { msg.className = 'msg bad'; msg.textContent = 'Type what you ate first, like “turkey sandwich”.'; sh.querySelector('#m-name').focus(); return; }
  b.disabled = true; const res = await fillBoxes(sh, 'm', name, msg); b.disabled = false;
  if (res) { msg.className = res.how === 'noscans' ? 'msg bad' : 'msg ok'; msg.textContent = res.note || 'Filled in. Adjust anything that looks off.'; }
};
ACT['add-manual'] = async b => {
  const sh = sheetEl(), name = sh.querySelector('#m-name').value.trim(), msg = sh.querySelector('[data-k="m-msg"]');
  if (b) b.disabled = true;
  const res = await fillBoxes(sh, 'm', name, msg);
  if (b) b.disabled = false;
  if (!res) { const f = sh.querySelector('.m-f'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
  const v = res.vals;
  await addEntry({ name: name || 'Quick add', kcal: v.kcal, p: v.p, c: v.c, f: v.f, src: res.how === 'ai' ? 'ai' : 'typed', thumb: null });
  if (res.note) setTimeout(() => (res.how === 'noscans' || res.how === 'noname' ? toast(`${ic('info', 16, 2.2)}${res.note}`) : okToast(res.note)), 450);
};

// ----- edit or delete an entry -----
SH.entry = () => {
  const e = S.entries.find(x => x.id === S.ui.editEntry); if (!e) return '';
  return `<div class="grabber"></div><div class="sh-head"><h2>Edit food</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="field-block" style="margin:0"><label class="f-label" for="e-name">Name</label><input class="f-input" id="e-name" autocomplete="off" value="${esc(e.name)}"></div>
  ${macroBoxes('e', { kcal: e.kcal, p: e.p, c: e.c, fat: e.f })}
  <p class="msg" data-k="e-msg">${e.f == null ? 'Fat is new. Leave it blank and it’s worked out from the other numbers.' : ''}</p>
  ${e.items && e.items.length ? `<div class="list-head sh-lh"><span>What's inside</span><span>${e.note ? esc(e.note) : ''}</span></div><ul class="ml-list">${e.items.map(x => `<li><span class="ml-n"><b>${esc(x.name)}</b><small>${fmt(x.p)} P · ${fmt(x.c)} C · ${fmt(x.f || 0)} F</small></span><span class="ml-k">${fmt(x.kcal)}</span></li>`).join('')}</ul>` : ''}
  <p class="note">${dayLabel(fromKey(e.date))} at ${timeLabel(e.ts)}</p>
  <div class="row2"><button class="btn btn-quiet" data-act="entry-delete">${ic('trash', 17)}Delete</button><button class="btn btn-accent" data-act="entry-save">Save</button></div>`;
};
ACT.entry = b => { S.ui.editEntry = b.dataset.id; openSheet('entry'); };
ACT['entry-save'] = async b => {
  const e = S.entries.find(x => x.id === S.ui.editEntry), sh = sheetEl(); if (!e) return;
  const name = sh.querySelector('#e-name').value.trim() || e.name;
  b.disabled = true; const res = await fillBoxes(sh, 'e', name, sh.querySelector('[data-k="e-msg"]')); b.disabled = false;
  if (!res) return;
  await upsert('entry', { ...e, name, kcal: res.vals.kcal, p: res.vals.p, c: res.vals.c, f: res.vals.f });
  closeSheet(); refreshFood(); okToast(res.note && res.how !== 'noscans' && res.how !== 'noname' ? `Saved · ${res.note.toLowerCase()}` : 'Saved');
};
ACT['entry-delete'] = async () => { await remove('entry', S.ui.editEntry); closeSheet(); refreshFood(); okToast('Deleted'); };
function refreshFood() { const pg = cur(); if (pg && pg.dataset.screen === 'food') { const y = pg.scrollTop; pg.querySelector('.food-body').innerHTML = S.ui.foodView === 'log' ? foodLog() : foodToday(); pg.scrollTop = y; } }
export { refreshFood };
INP.noop = () => {};
