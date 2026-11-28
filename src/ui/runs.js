import { S, weekCounts } from '../data/model.js';
import { upsert, remove } from '../data/actions.js';
import { R, SH, ACT, INP, cur, openSheet, closeSheet, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc, uid, todayKey, fromKey, dayLabel, WD, clock, secs, pace, fmtMi, num, MONTHS } from '../lib/util.js';
import { goodChip, weekGoalTop } from './food.js';

function runWeek() {
  const wk = weekCounts(todayKey()), goal = S.settings.runs;
  return `${weekGoalTop('runs')}<div class="wk-top"><span class="wk-big"><b>${wk.runs}</b> of ${goal} ${goal === 1 ? 'run' : 'runs'}</span>${wk.runs >= goal ? goodChip('Week goal hit') : `<span class="wk-left">${fmtMi(wk.mi)} mi this week</span>`}</div>
  <div class="pips">${Array.from({ length: Math.max(goal, wk.runs) }, (_, i) => `<i class="${i < wk.runs ? 'on' : ''}"></i>`).join('')}</div>`;
}
// Times can be typed as 29:45, 1:05:30, or plain minutes like 30.
export const parseTime = t => { t = String(t).trim(); if (/^\d+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t) * 60); return secs(t); };
function runRow(r, isNew) {
  const t = fromKey(r.date);
  return `<li><button class="run-row${isNew ? ' row-in' : ''}" data-act="run" data-id="${r.id}" style="width:100%;text-align:left"><span class="run-date"><b>${t.getDate()}</b><small>${WD[t.getDay()]}</small></span><span class="run-main"><b>${esc(r.type)}</b><small>${clock(r.t)} · ${pace(r.mi, r.t)} /mi</small></span><span class="run-mi"><b>${fmtMi(r.mi)}</b><small>mi</small></span></button></li>`;
}
const monthMiles = () => { const m = todayKey().slice(0, 7); return S.runs.filter(r => r.date.startsWith(m)).reduce((a, r) => a + (+r.mi || 0), 0); };
R.runs = () => {
  const f = S.ui.runForm || (S.ui.runForm = { date: todayKey(), type: S.settings.runTypes[0] || 'Easy', mi: '', t: '' });
  if (!S.settings.runTypes.includes(f.type)) f.type = S.settings.runTypes[0] || 'Easy';
  const p = pace(num(f.mi), parseTime(f.t));
  return `<header class="ah"><div class="ah-row"><div><h1>Runs</h1><p class="ah-sub">This week</p></div></div></header>
  <div class="pg">
    <section class="card wk-card" data-k="rweek">${runWeek()}</section>
    <section class="card run-form">
      <div class="rf-head"><span class="rf-title">Log a run</span><label class="rf-date">${ic('cal', 16, 2.2)}<input type="date" id="run-date" data-in="run-form" value="${f.date}" max="${todayKey()}" aria-label="Run date"></label></div>
      <div class="chips" role="radiogroup" aria-label="Run type">${S.settings.runTypes.map(t => `<button class="chip${t === f.type ? ' on' : ''}" data-act="rtype" data-t="${esc(t)}" role="radio" aria-checked="${t === f.type}">${esc(t)}</button>`).join('')}</div>
      <div class="rf-grid"><label class="rf-f"><span>Miles</span><input id="run-mi" data-in="run-form" inputmode="decimal" autocomplete="off" placeholder="0.0" value="${esc(f.mi)}"></label><label class="rf-f"><span>Time</span><input id="run-time" data-in="run-form" inputmode="decimal" autocomplete="off" placeholder="mm:ss" value="${esc(f.t)}"></label><div class="rf-f rf-pace"><span>Pace</span><b data-k="pace">${p}</b><small>per mile</small></div></div>
      <button class="btn btn-accent" data-act="save-run">Save run</button>
    </section>
    <div class="list-head"><span>Recent runs</span><span data-k="rmonth">${MONTHS[new Date().getMonth()]} · ${fmtMi(monthMiles())} mi</span></div>
    ${S.runs.length ? `<ul class="runs" data-k="runs">${S.runs.slice(0, 12).map(r => runRow(r)).join('')}</ul>` : `<div class="empty" data-k="runs-empty"><b>No runs yet</b>Your runs show up here with their pace.</div>`}
  </div>`;
};
INP['run-form'] = () => {
  const pg = cur(), f = S.ui.runForm;
  f.date = pg.querySelector('#run-date').value || todayKey(); f.mi = pg.querySelector('#run-mi').value; f.t = pg.querySelector('#run-time').value;
  pg.querySelector('[data-k="pace"]').textContent = pace(num(f.mi), parseTime(f.t));
};
ACT.rtype = b => { S.ui.runForm.type = b.dataset.t; cur().querySelectorAll('.chip').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); }); };
ACT['save-run'] = async () => {
  const f = S.ui.runForm, mi = num(f.mi, NaN), t = parseTime(f.t);
  if (!(mi > 0)) { cur().querySelector('#run-mi').focus(); toast(`${ic('info', 16, 2.2)}Add the miles`); return; }
  if (!(t > 0)) { cur().querySelector('#run-time').focus(); toast(`${ic('info', 16, 2.2)}Add a time like 29:45`); return; }
  const date = f.date && f.date <= todayKey() ? f.date : todayKey();
  const run = { id: uid(), date, type: f.type, mi: Math.round(mi * 100) / 100, t, ts: Date.now() };
  await upsert('run', run);
  S.ui.runForm = { date: todayKey(), type: f.type, mi: '', t: '' };
  const pg = cur(), y = pg.scrollTop; pg.innerHTML = R.runs(); pg.scrollTop = y;
  const row = pg.querySelector(`[data-id="${run.id}"]`); if (row) row.classList.add('row-in');
  const wk = weekCounts(todayKey());
  okToast(`Run saved · ${wk.runs} of ${S.settings.runs} this week`);
};
SH.run = () => { const r = S.runs.find(x => x.id === S.ui.runId); if (!r) return '';
  return `<div class="grabber"></div><div class="sh-head"><h2>${esc(r.type)} · ${fmtMi(r.mi)} mi</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">${dayLabel(fromKey(r.date))} · ${clock(r.t)} · ${pace(r.mi, r.t)} per mile</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Close</button><button class="btn btn-danger" data-act="run-delete">${ic('trash', 17)}Delete run</button></div>`; };
ACT.run = b => { S.ui.runId = b.dataset.id; openSheet('run', 'run'); };
ACT['run-delete'] = async () => { await remove('run', S.ui.runId); closeSheet(); const pg = cur(); if (pg.dataset.screen === 'runs') { const y = pg.scrollTop; pg.innerHTML = R.runs(); pg.scrollTop = y; } okToast('Run deleted'); };
