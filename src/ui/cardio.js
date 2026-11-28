import { S } from '../data/model.js';
import { upsert, remove, saveSettings } from '../data/actions.js';
import { sportOf, isTracked, goalOf, weekCount, itemLine, totalOf, swimUnit, swimDist, per100, mph, YD } from '../data/sports.js';
import { R, SH, ACT, INP, cur, openSheet, closeSheet, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc, uid, todayKey, fromKey, dayLabel, WD, clock, pace, fmtMi, fmt, num, MONTHS, weekKeys } from '../lib/util.js';
import { goodChip, weekGoalTop } from './food.js';
import { parseTime } from './runs.js';
import { trainHead } from './train.js';

// Swim, Bike and custom sports follow the Runs pattern: a week card with the goal menu, a log form,
// and recent sessions (tap one to delete it). One template, set up per sport below.
// Durations for "Duration" sports are typed as minutes (45) or h:mm (1:30).
const parseDur = t => { t = String(t).trim(); if (/^\d+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t) * 60); const p = t.split(':').map(Number); if (p.some(v => !Number.isFinite(v))) return NaN; return p.length === 2 ? p[0] * 3600 + p[1] * 60 : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : NaN; };

function setup(screen) {
  if (screen === 'swim') return {
    id: 'swim', kind: 'swim', key: 'swim', items: S.swims, types: 'swimTypes', title: 'Log a swim', recent: 'Recent swims',
    grid: ['dist', 't', 'p100'], cols: 'minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr)', empty: 'Your swims show up here with pace per 100.',
    row: x => { const u = swimUnit(), d = swimDist(x, u); return { t: x.type, s: `${clock(x.t)} · ${per100(d, x.t)} /100${u}`, big: fmt(d), unit: u }; }
  };
  if (screen === 'bike') return {
    id: 'bike', kind: 'bike', key: 'bike', items: S.rides, types: 'bikeTypes', title: 'Log a ride', recent: 'Recent rides',
    grid: ['mi', 't', 'mph'], empty: 'Your rides show up here with average speed.',
    row: x => ({ t: x.type, s: `${clock(x.t)} · ${mph(x.mi, x.t)} mph`, big: fmtMi(x.mi), unit: 'mi' })
  };
  const id = S.ui.customId, sp = sportOf(id), log = sp ? sp.log : 'dur';
  return {
    id, kind: 'activity', key: id, items: S.acts.filter(a => a.sport === id), types: null, title: 'Log a session', recent: 'Recent sessions', log,
    top: log === 'sets' ? ['what'] : [], bottom: log === 'dur' ? ['note'] : [], grid: log === 'sets' ? ['sets', 'reps', 'w'] : log === 'dist' ? ['mi', 't', 'pace'] : ['dur', 'wk'],
    empty: 'Sessions you log show up here.',
    row: x => x.log === 'sets' ? { t: x.what || sp.name, s: x.w ? `${fmt(x.w)} lbs` : `${x.sets} sets of ${x.reps}`, big: `${x.sets}×${x.reps}`, unit: '' }
      : x.log === 'dist' ? { t: sp.name, s: `${clock(x.t)} · ${pace(x.mi, x.t)} /mi`, big: fmtMi(x.mi), unit: 'mi' }
      : { t: x.note || sp.name, s: x.note ? sp.name : 'Session', big: fmt(x.t / 60), unit: 'min' }
  };
}
const formOf = c => { S.ui.cd = S.ui.cd || {}; const f = S.ui.cd[c.key] || (S.ui.cd[c.key] = { date: todayKey(), type: c.types ? S.settings[c.types][0] : '', d: '', mi: '', t: '', what: '', sets: '', reps: '', w: '', note: '' }); if (c.types && !S.settings[c.types].includes(f.type)) f.type = S.settings[c.types][0] || ''; return f; };
function computed(k, f, c) {
  if (k === 'p100') { const u = swimUnit(); return [per100(num(f.d), parseTime(f.t)), `per 100 ${u}`]; }
  if (k === 'mph') return [mph(num(f.mi), parseTime(f.t)), 'mph'];
  if (k === 'pace') return [pace(num(f.mi), parseTime(f.t)), 'per mile'];
  if (k === 'wk') { const keys = weekKeys(todayKey()); return [fmt(c.items.filter(x => keys.includes(x.date)).reduce((a, x) => a + (+x.t || 0), 0) / 60), 'min this week']; }
  return ['–', ''];
}
const LABEL = { dist: 'Distance', mi: 'Miles', t: 'Time', dur: 'Duration', sets: 'Sets', reps: 'Reps', w: 'lbs', p100: 'Pace', mph: 'Avg speed', pace: 'Pace', wk: 'Total' };
const PH = { mi: '0.0', t: 'mm:ss', dur: 'min', sets: '3', reps: '10', w: 'opt.' };
function field(k, f, c) {
  if (['p100', 'mph', 'pace', 'wk'].includes(k)) { const [v, sub] = computed(k, f, c); return `<div class="rf-f rf-pace"><span>${LABEL[k]}</span><b data-k="cd-calc">${v}</b><small>${sub}</small></div>`; }
  if (k === 'dist') return `<label class="rf-f"><span>${swimUnit() === 'm' ? 'Meters' : 'Yards'}</span><span class="rf-unit"><input id="cd-d" data-in="cd-form" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.d)}"><button class="unit-pill" data-act="cd-unit" aria-label="Switch between yards and meters">${swimUnit()}</button></span></label>`;
  const id = k === 'dur' ? 't' : k;
  return `<label class="rf-f"><span>${LABEL[k]}</span><input id="cd-${id}" data-in="cd-form" inputmode="${k === 'sets' || k === 'reps' ? 'numeric' : 'decimal'}" autocomplete="off" placeholder="${PH[k]}" value="${esc(f[id])}"></label>`;
}
const wide = (k, f) => k === 'what'
  ? `<label class="rf-wide"><span>What</span><input id="cd-what" data-in="cd-form" autocomplete="off" maxlength="40" placeholder="e.g. Pull-ups (optional)" value="${esc(f.what)}"></label>`
  : `<label class="rf-wide"><span>Note</span><input id="cd-note" data-in="cd-form" autocomplete="off" maxlength="60" placeholder="Optional" value="${esc(f.note)}"></label>`;
function rowHtml(c, x) {
  const d = fromKey(x.date), r = c.row(x);
  return `<li><button class="run-row" data-act="cd-row" data-id="${x.id}" style="width:100%;text-align:left"><span class="run-date"><b>${d.getDate()}</b><small>${WD[d.getDay()]}</small></span><span class="run-main"><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span><span class="run-mi"><b>${r.big}</b><small>${r.unit}</small></span></button></li>`;
}

function page(screen) {
  const c = setup(screen), sp = sportOf(c.id);
  if (!sp || !isTracked(c.id)) return R.train();
  const f = formOf(c), goal = goalOf(c.id), n = weekCount(c.id, todayKey()), keys = weekKeys(todayKey());
  const wkItems = c.items.filter(x => keys.includes(x.date)), month = todayKey().slice(0, 7);
  const right = sp.custom ? `<button class="lh-btn" data-act="custom-edit" data-sp="${esc(c.id)}">${ic('pencil', 14, 2.2)}Edit</button>` : '';
  return `${trainHead(c.id, right)}
  <div class="pg">
    <section class="card wk-card">${weekGoalTop(c.id)}<div class="wk-top"><span class="wk-big"><b>${n}</b> of ${goal} ${goal === 1 ? sp.one : esc(sp.many)}</span>${n >= goal ? goodChip('Week goal hit') : `<span class="wk-left">${totalOf(c.id, wkItems)} this week</span>`}</div>
      <div class="pips">${Array.from({ length: Math.max(goal, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></section>
    <section class="card run-form">
      <div class="rf-head"><span class="rf-title">${c.title}</span><label class="rf-date">${ic('cal', 16, 2.2)}<input type="date" id="cd-date" data-in="cd-form" value="${f.date}" max="${todayKey()}" aria-label="Date"></label></div>
      ${c.types ? `<div class="chips" role="radiogroup" aria-label="Type">${S.settings[c.types].map(t => `<button class="chip${t === f.type ? ' on' : ''}" data-act="cd-type" data-t="${esc(t)}" role="radio" aria-checked="${t === f.type}">${esc(t)}</button>`).join('')}</div>` : ''}
      ${(c.top || []).map(k => wide(k, f)).join('')}
      <div class="rf-grid" style="grid-template-columns:${c.cols || `repeat(${c.grid.length},minmax(0,1fr))`}">${c.grid.map(k => field(k, f, c)).join('')}</div>
      ${(c.bottom || []).map(k => wide(k, f)).join('')}
      <button class="btn btn-accent" data-act="cd-save">Save</button>
    </section>
    <div class="list-head"><span>${c.recent}</span><span>${MONTHS[new Date().getMonth()]} · ${totalOf(c.id, c.items.filter(x => x.date.startsWith(month)))}</span></div>
    ${c.items.length ? `<ul class="runs" data-k="cd-list">${c.items.slice(0, 12).map(x => rowHtml(c, x)).join('')}</ul>` : `<div class="empty"><b>Nothing logged yet</b>${c.empty}</div>`}
  </div>`;
}
R.swim = () => page('swim');
R.bike = () => page('bike');
R.custom = () => page('custom');

INP['cd-form'] = () => {
  const pg = cur(), c = setup(pg.dataset.screen), f = formOf(c);
  for (const k of ['date', 'd', 'mi', 't', 'what', 'sets', 'reps', 'w', 'note']) { const el = pg.querySelector(`#cd-${k}`); if (el) f[k] = el.value; }
  if (!f.date) f.date = todayKey();
  const calc = pg.querySelector('[data-k="cd-calc"]'), k = c.grid.find(x => ['p100', 'mph', 'pace', 'wk'].includes(x));
  if (calc && k) calc.textContent = computed(k, f, c)[0];
};
ACT['cd-type'] = b => { const c = setup(cur().dataset.screen); formOf(c).type = b.dataset.t; cur().querySelectorAll('.chips .chip').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); };
// The unit pill on the swim form switches yards and meters (and converts what's typed).
ACT['cd-unit'] = async b => {
  const c = setup('swim'), f = formOf(c), to = swimUnit() === 'm' ? 'yd' : 'm', d = num(f.d, NaN);
  if (d > 0) f.d = String(Math.round(to === 'm' ? d * YD : d / YD));
  await saveSettings({ swimUnit: to }); rerender();
};
function rerender() { const pg = cur(), y = pg.scrollTop; pg.innerHTML = R[pg.dataset.screen](); pg.scrollTop = y; }
const need = (sel, text) => { cur().querySelector(sel)?.focus(); toast(`${ic('info', 16, 2.2)}${text}`); };
ACT['cd-save'] = async () => {
  const pg = cur(), c = setup(pg.dataset.screen), f = formOf(c), sp = sportOf(c.id);
  const date = f.date && f.date <= todayKey() ? f.date : todayKey(), base = { id: uid(), date, ts: Date.now() };
  let rec;
  if (c.kind === 'swim') {
    const d = num(f.d, NaN), t = parseTime(f.t);
    if (!(d > 0)) return need('#cd-d', `Add the ${swimUnit() === 'm' ? 'meters' : 'yards'}`);
    if (!(t > 0)) return need('#cd-t', 'Add a time like 32:10');
    rec = { ...base, type: f.type, d: Math.round(d), u: swimUnit(), t };
  } else if (c.kind === 'bike' || c.log === 'dist') {
    const mi = num(f.mi, NaN), t = parseTime(f.t);
    if (!(mi > 0)) return need('#cd-mi', 'Add the miles');
    if (!(t > 0)) return need('#cd-t', 'Add a time like 1:05:30');
    rec = c.kind === 'bike' ? { ...base, type: f.type, mi: Math.round(mi * 100) / 100, t } : { ...base, sport: c.id, log: 'dist', mi: Math.round(mi * 100) / 100, t };
  } else if (c.log === 'sets') {
    const sets = Math.round(num(f.sets, NaN)), reps = Math.round(num(f.reps, NaN)), w = num(f.w, 0);
    if (!(sets > 0)) return need('#cd-sets', 'Add the sets');
    if (!(reps > 0)) return need('#cd-reps', 'Add the reps');
    rec = { ...base, sport: c.id, log: 'sets', what: f.what.trim(), sets: Math.min(sets, 99), reps: Math.min(reps, 999), w: w > 0 ? w : null };
  } else {
    const t = parseDur(f.t);
    if (!(t > 0)) return need('#cd-t', 'Add the minutes, like 45 or 1:15');
    rec = { ...base, sport: c.id, log: 'dur', t, note: f.note.trim() };
  }
  await upsert(c.kind, rec);
  S.ui.cd[c.key] = { date: todayKey(), type: f.type, d: '', mi: '', t: '', what: c.log === 'sets' ? f.what : '', sets: '', reps: '', w: '', note: '' };
  rerender();
  const row = cur().querySelector(`[data-id="${rec.id}"]`); if (row) row.classList.add('row-in');
  okToast(`Saved · ${weekCount(c.id, todayKey())} of ${goalOf(c.id)} this week`);
};
const recById = id => [...S.swims, ...S.rides, ...S.acts].find(x => x.id === id);
const sportOfRec = x => S.swims.includes(x) ? 'swim' : S.rides.includes(x) ? 'bike' : x.sport;
SH.cdRow = () => {
  const x = recById(S.ui.cdId); if (!x) return '';
  const l = itemLine(sportOfRec(x), x);
  return `<div class="grabber"></div><div class="sh-head"><h2>${esc(l.t)}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">${dayLabel(fromKey(x.date))} · ${esc(l.s)}</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Close</button><button class="btn btn-danger" data-act="cd-delete">${ic('trash', 17)}Delete</button></div>`;
};
ACT['cd-row'] = b => { S.ui.cdId = b.dataset.id; const x = recById(b.dataset.id); openSheet('cdRow', x ? sportOf(sportOfRec(x))?.domain || 'neutral' : 'neutral'); };
ACT['cd-delete'] = async () => {
  const x = recById(S.ui.cdId); if (!x) return closeSheet();
  await remove(S.swims.includes(x) ? 'swim' : S.rides.includes(x) ? 'bike' : 'activity', x.id);
  closeSheet(); if (['swim', 'bike', 'custom'].includes(cur().dataset.screen)) rerender(); okToast('Deleted');
};
