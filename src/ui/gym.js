import { S, setCount, lastSessionFor, weekCounts, sessionsOn, STARTER_WORKOUTS } from '../data/model.js';
import { upsert, remove } from '../data/actions.js';
import { kvSet, kvDel } from '../data/db.js';
import { R, SH, ACT, INP, CHG, cur, show, openSheet, closeSheet, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc, uid, todayKey, keyOf, fromKey, dayLabel, clock, num, debounce, weekKeys } from '../lib/util.js';
import { isPro, limits } from '../services/plan.js';
import { goodChip, weekGoalTop } from './food.js';
import { openPro } from './pro.js';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const saveActive = debounce(() => { if (S.active) kvSet('active', S.active); }, 400);

function lastDoneLabel(w) {
  const s = lastSessionFor(w.id); if (!s) return 'Not done yet';
  return s.date === todayKey() ? 'Last done today' : `Last done ${dayLabel(fromKey(s.date))}`;
}
R.gym = () => {
  const goal = S.settings.lifts, wk = weekCounts(todayKey()), L = 'MTWTFSS';
  const days = wk.keys.map((k, i) => ({ l: L[i], on: sessionsOn(k).length > 0, today: k === todayKey() }));
  const a = S.active;
  return `<header class="ah"><div class="ah-row"><div><h1>Gym</h1><p class="ah-sub">This week</p></div></div></header>
  <div class="pg">
    <section class="card wk-card">
      ${weekGoalTop('lifts')}
      <div class="wk-top"><span class="wk-big"><b>${wk.lifts}</b> of ${goal} ${goal === 1 ? 'lift' : 'lifts'}</span>${wk.lifts >= goal ? goodChip('Week goal hit') : `<span class="wk-left">${goal - wk.lifts} to go</span>`}</div>
      <div class="wk-days">${days.map(d => `<span class="wkd${d.on ? ' on' : ''}${d.today ? ' today' : ''}"><small>${d.l}</small><i>${d.on ? ic('check', 14, 3) : ''}</i></span>`).join('')}</div>
    </section>
    ${a ? `<button class="card wo" data-act="resume" style="text-align:left"><div class="wo-top"><div class="wo-name"><h3>${esc(a.name)}</h3><p>In progress · started ${new Date(a.startedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p></div><span class="btn-start">${ic('play', 13, 2.6)}Resume</span></div></button>` : ''}
    <div class="list-head"><span>Your workouts</span><button class="lh-btn" data-act="new-workout">${ic('plus', 15, 2.4)}New</button></div>
    ${S.workouts.length ? S.workouts.map(w => {
      const names = w.ex.map(e => e.n);
      return `<article class="card wo">
        <div class="wo-top"><div class="wo-name"><h3>${esc(w.name)}</h3><p>${plural(w.ex.length, 'exercise')} · ${plural(setCount(w), 'set')}</p></div><button class="btn-start" data-act="start" data-w="${w.id}">${ic('play', 13, 2.6)}Start</button></div>
        <p class="wo-ex">${names.slice(0, 3).map(esc).join(' · ')}${names.length > 3 ? ` · +${names.length - 3} more` : ''}</p>
        <div class="wo-foot"><span>${lastDoneLabel(w)}</span><button class="lh-btn" data-act="edit-workout" data-w="${w.id}">Edit</button></div>
      </article>`;
    }).join('') : `<div class="empty"><b>No workouts yet</b>Build a workout once, like Back or Legs. After that you only enter weight and reps.<button class="btn btn-accent" data-act="new-workout">${ic('plus', 17, 2.4)}Build a workout</button><button class="btn btn-quiet" data-act="starters">Add Back, Chest & Triceps, and Legs</button></div>`}
  </div>`;
};

// ----- active workout -----
function buildActive(w) {
  const last = lastSessionFor(w.id);
  const ex = w.ex.map(e => {
    const prev = last && last.ex.find(x => x.n.trim().toLowerCase() === e.n.trim().toLowerCase());
    const lastSets = prev ? prev.sets : null;
    const beat = lastSets && lastSets.length >= e.s && lastSets.every(x => x.r >= e.hi);
    const sets = Array.from({ length: e.s }, (_, j) => {
      const ls = lastSets ? (lastSets[j] || lastSets[lastSets.length - 1]) : null;
      return { w: '', r: '', gw: ls ? String(beat ? ls.w + 5 : ls.w) : '', gr: ls ? String(Math.min(ls.r, e.hi)) : String(e.lo), last: ls ? [ls.w, ls.r] : null, done: false };
    });
    return { n: e.n, s: e.s, lo: e.lo, hi: e.hi, beat: !!beat, sets };
  });
  return { id: uid(), workoutId: w.id, name: w.name, startedAt: Date.now(), ex, open: ex.map((_, i) => i === 0) };
}
const currentSet = a => { for (let i = 0; i < a.ex.length; i++) for (let j = 0; j < a.ex[i].sets.length; j++) if (!a.ex[i].sets[j].done) return [i, j]; return null; };
R.gymActive = () => {
  const a = S.active; if (!a) return R.gym();
  const all = a.ex.flatMap(e => e.sets), done = all.filter(x => x.done).length, curSet = currentSet(a);
  return `<header class="ah">
    <div class="ah-nav"><button class="nav-back" data-act="to-gym">${ic('left', 24, 2.4)}Gym</button><div class="nav-right"><span class="timer">${ic('timer', 15, 2.3)}<span data-k="timer">${clock((Date.now() - a.startedAt) / 1000)}</span></span><button class="btn-sm" data-act="finish">Finish</button></div></div>
    <h1>${esc(a.name)}</h1>
    <div class="wo-prog"><span class="bar"><span class="bar-fill" data-k="wbar" style="width:${(done / Math.max(1, all.length) * 100).toFixed(1)}%"></span></span><span data-k="wcount">${done} of ${all.length} sets</span></div>
  </header>
  <div class="pg">${a.ex.map((e, i) => {
    const n = e.sets.filter(x => x.done).length;
    const hint = e.beat ? `<p class="hint">${ic('up', 16, 2.2)}<span>You hit ${e.hi} reps on every set last time. Try ${e.sets[0].gw} lbs.</span></p>` : '';
    return `<article class="card ex${a.open[i] ? ' open' : ''}${n === e.s ? ' complete' : ''}" data-ex="${i}">
      <button class="ex-head" data-act="ex-toggle" data-ex="${i}" aria-expanded="${!!a.open[i]}"><span class="ex-t"><b>${esc(e.n)}</b><small>${e.s} sets · ${e.lo}–${e.hi} reps</small></span><span class="ex-r"><span class="ex-n" data-k="exn">${n}/${e.s}</span>${ic('down', 18, 2.2)}</span></button>
      <div class="ex-body"><div class="ex-inner"><div class="ex-pad">${hint}
        <div class="set-hd"><span>Set</span><span>Last</span><span>lbs</span><span>Reps</span><span></span></div>
        ${e.sets.map((x, j) => `<div class="set${x.done ? ' done' : ''}${curSet && curSet[0] === i && curSet[1] === j ? ' cur' : ''}" data-ex="${i}" data-set="${j}">
          <span class="set-n">${j + 1}</span><span class="set-last">${x.last ? `${x.last[0]} × ${x.last[1]}` : '–'}</span>
          <input class="fld" data-in="set-field" data-f="w" inputmode="decimal" autocomplete="off" aria-label="Weight for set ${j + 1}" placeholder="${esc(x.gw)}" value="${esc(x.w)}">
          <input class="fld" data-in="set-field" data-f="r" inputmode="numeric" autocomplete="off" aria-label="Reps for set ${j + 1}" placeholder="${esc(x.gr)}" value="${esc(x.r)}">
          <button class="chk" data-act="set-done" aria-label="Set ${j + 1} done">${ic('check', 17, 3)}</button></div>`).join('')}
      </div></div></div></article>`;
  }).join('')}</div>`;
};
function syncWorkoutUI() {
  const pg = cur(); if (!pg || pg.dataset.screen !== 'gymActive') return;
  const a = S.active, c = currentSet(a), all = a.ex.flatMap(e => e.sets), done = all.filter(x => x.done).length;
  pg.querySelectorAll('.set').forEach(r => r.classList.toggle('cur', !!c && +r.dataset.ex === c[0] && +r.dataset.set === c[1]));
  pg.querySelector('[data-k="wcount"]').textContent = `${done} of ${all.length} sets`;
  pg.querySelector('[data-k="wbar"]').style.width = (done / Math.max(1, all.length) * 100).toFixed(1) + '%';
  pg.querySelectorAll('.ex').forEach(card => { const e = a.ex[+card.dataset.ex], n = e.sets.filter(x => x.done).length; card.querySelector('[data-k="exn"]').textContent = `${n}/${e.s}`; card.classList.toggle('complete', n === e.s); });
}
function setOpen(i, open) {
  const card = cur().querySelector(`.ex[data-ex="${i}"]`); if (!card) return;
  S.active.open[i] = open; card.classList.toggle('open', open); card.querySelector('.ex-head').setAttribute('aria-expanded', open);
}
setInterval(() => {
  if (!S.active || document.hidden) return;
  const t = document.querySelector('.page.current [data-k="timer"]'); if (t) t.textContent = clock((Date.now() - S.active.startedAt) / 1000);
}, 1000);

ACT.start = b => {
  const w = S.workouts.find(x => x.id === b.dataset.w); if (!w) return;
  if (S.active && S.active.workoutId !== w.id) { S.ui.pendingStart = w.id; openSheet('replaceActive', 'gym'); return; }
  if (!S.active) { S.active = buildActive(w); saveActive(); }
  show('gymActive', 'push');
};
ACT.resume = () => show('gymActive', 'push');
ACT['to-gym'] = () => show('gym', 'pop');
ACT['ex-toggle'] = b => { const i = +b.dataset.ex; setOpen(i, !S.active.open[i]); saveActive(); };
INP['set-field'] = t => { const row = t.closest('.set'), x = S.active.ex[+row.dataset.ex].sets[+row.dataset.set]; x[t.dataset.f] = t.value; saveActive(); };
ACT['set-done'] = b => {
  const row = b.closest('.set'), i = +row.dataset.ex, j = +row.dataset.set, e = S.active.ex[i], x = e.sets[j];
  const wIn = row.querySelector('[data-f="w"]'), rIn = row.querySelector('[data-f="r"]');
  if (x.done) { x.done = false; row.classList.remove('done'); }
  else {
    const w = wIn.value.trim() || x.gw, r = rIn.value.trim() || x.gr;
    if (w === '' || r === '') { (w === '' ? wIn : rIn).focus(); toast(`${ic('info', 16, 2.2)}Add the weight and reps first`); return; }
    x.w = String(w); x.r = String(r); x.done = true; wIn.value = x.w; rIn.value = x.r;
    row.classList.add('done', 'pop'); setTimeout(() => row.classList.remove('pop'), 450);
    if (e.sets.every(s => s.done) && i + 1 < S.active.ex.length) setTimeout(() => { setOpen(i, false); setOpen(i + 1, true); }, 420);
  }
  saveActive(); syncWorkoutUI();
};
async function finishWorkout() {
  const a = S.active, ex = a.ex.map(e => ({ n: e.n, lo: e.lo, hi: e.hi, sets: e.sets.filter(x => x.done).map(x => ({ w: num(x.w), r: Math.round(num(x.r)) })) })).filter(e => e.sets.length);
  const session = { id: uid(), date: keyOf(new Date(a.startedAt)), workoutId: a.workoutId, name: a.name, startedAt: a.startedAt, endedAt: Date.now(), ex };
  S.active = null; await kvDel('active');
  await upsert('session', session);
  closeSheet(); show('gym', 'pop');
  const wk = weekCounts(todayKey());
  setTimeout(() => okToast(`Workout saved · ${wk.lifts} of ${S.settings.lifts} this week`), 380);
}
async function discardWorkout() { S.active = null; await kvDel('active'); closeSheet(); show('gym', 'pop'); setTimeout(() => toast(`${ic('trash', 16, 2.2)}Workout discarded`), 380); }
ACT.finish = () => {
  const all = S.active.ex.flatMap(e => e.sets), done = all.filter(x => x.done).length;
  if (done === all.length) { finishWorkout(); return; }
  openSheet('finish', 'gym');
};
SH.finish = () => {
  const all = S.active.ex.flatMap(e => e.sets), done = all.filter(x => x.done).length;
  return `<div class="grabber"></div><div class="sh-head"><h2>${done ? 'Finish workout?' : 'Nothing logged yet'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">${done ? `You’ve checked off ${done} of ${all.length} sets. Only checked sets are saved.` : 'Check off at least one set to save this workout.'}</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Keep going</button>${done ? '<button class="btn btn-accent" data-act="finish-now">Finish</button>' : '<button class="btn btn-danger" data-act="discard">Discard</button>'}</div>
  ${done ? '<button class="btn btn-text" data-act="discard">Discard this workout</button>' : ''}`;
};
SH.replaceActive = () => `<div class="grabber"></div><div class="sh-head"><h2>Workout in progress</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">You’re partway through ${esc(S.active.name)}. Finish it first, or discard it and start the new one.</p>
  <div class="row2"><button class="btn btn-quiet" data-act="resume-close">Go to ${esc(S.active.name)}</button><button class="btn btn-danger" data-act="discard-start">Discard it</button></div>`;
ACT['finish-now'] = () => finishWorkout();
ACT.discard = () => discardWorkout();
ACT['resume-close'] = () => { closeSheet(); show('gymActive', 'push'); };
ACT['discard-start'] = async () => { const w = S.workouts.find(x => x.id === S.ui.pendingStart); S.active = w ? buildActive(w) : null; saveActive(); closeSheet(); if (S.active) show('gymActive', 'push'); };

// ----- builder -----
let BX = 0;
const bxRow = (e, isNew) => { const id = 'bx' + (BX++);
  return `<div class="bx${isNew ? ' bx-in' : ''}"><span class="grip">${ic('grip', 18, 2)}</span>
  <div class="bx-main"><input class="bx-name" id="${id}-n" value="${esc(e.n)}" placeholder="Exercise name" aria-label="Exercise name">
    <div class="bx-fields"><label class="bx-f">Sets <input class="mini" id="${id}-s" inputmode="numeric" value="${e.s}"></label><label class="bx-f">Reps <input class="mini" id="${id}-lo" inputmode="numeric" value="${e.lo}" aria-label="Fewest reps"><i>–</i><input class="mini" id="${id}-hi" inputmode="numeric" value="${e.hi}" aria-label="Most reps"></label></div></div>
  <button class="bx-del" data-act="bx-del" aria-label="Remove exercise">${ic('x', 15, 2.4)}</button></div>`; };
R.gymEdit = () => {
  const isNew = !S.ui.editId, w = isNew ? null : S.workouts.find(x => x.id === S.ui.editId), B = S.ui.builder || [];
  return `<header class="ah"><div class="ah-nav"><button class="nav-back" data-act="to-gym">${ic('left', 24, 2.4)}Gym</button><button class="btn-sm" data-act="save-workout">Save</button></div><h1>${isNew ? 'New workout' : 'Edit workout'}</h1></header>
  <div class="pg">
    <div class="field-block"><label class="f-label" for="wname">Workout name</label><input class="f-input" id="wname" value="${w ? esc(w.name) : ''}" placeholder="e.g. Back" autocomplete="off"></div>
    <div class="list-head"><span>Exercises</span><span data-k="bxn">${B.length}</span></div>
    <div class="bx-list" data-k="bx">${B.map(e => bxRow(e)).join('')}</div>
    <button class="btn btn-dashed" data-act="bx-add">${ic('plus', 18, 2.4)}Add exercise</button>
    <p class="foot-note">Set it up once. Next time you tap Start, every set is laid out and you only fill in weight and reps.</p>
    ${w ? `<button class="btn btn-text" data-act="delete-workout" style="margin:0 16px">${ic('trash', 16, 2)}Delete this workout</button>` : ''}
  </div>`;
};
ACT['new-workout'] = () => {
  if (S.workouts.length >= limits().workouts) { openPro('workouts'); return; }
  S.ui.editId = null; S.ui.builder = [{ n: '', s: 3, lo: 8, hi: 12 }]; show('gymEdit', 'push');
};
ACT['edit-workout'] = b => { const w = S.workouts.find(x => x.id === b.dataset.w); if (!w) return; S.ui.editId = w.id; S.ui.builder = w.ex.map(e => ({ ...e })); show('gymEdit', 'push'); };
ACT.starters = async () => {
  const n = Math.min(STARTER_WORKOUTS.length, Math.max(0, limits().workouts - S.workouts.length));
  for (let i = 0; i < n; i++) await upsert('workout', { id: uid(), ...STARTER_WORKOUTS[i], ex: STARTER_WORKOUTS[i].ex.map(e => ({ ...e })), order: S.workouts.length, created: Date.now() + i });
  const pg = cur(); pg.innerHTML = R.gym(); okToast('Added 3 workouts. Edit them any time.');
};
ACT['bx-add'] = () => {
  const pg = cur(), list = pg.querySelector('[data-k="bx"]');
  list.insertAdjacentHTML('beforeend', bxRow({ n: '', s: 3, lo: 8, hi: 12 }, true));
  pg.querySelector('[data-k="bxn"]').textContent = list.children.length;
  const row = list.lastElementChild; row.querySelector('.bx-name').focus({ preventScroll: true }); row.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
ACT['bx-del'] = b => { const row = b.closest('.bx'), list = row.parentElement; row.remove(); cur().querySelector('[data-k="bxn"]').textContent = list.children.length; };
ACT['save-workout'] = async () => {
  const pg = cur(), name = pg.querySelector('#wname').value.trim();
  const ex = [...pg.querySelectorAll('.bx')].map(r => {
    const [n, s, lo, hi] = [...r.querySelectorAll('input')].map(i => i.value.trim());
    const a = Math.max(1, Math.round(num(lo, 8))), z = Math.max(a, Math.round(num(hi, a)));
    return { n, s: Math.min(12, Math.max(1, Math.round(num(s, 3)))), lo: a, hi: z };
  }).filter(e => e.n);
  if (!name) { pg.querySelector('#wname').focus(); toast(`${ic('info', 16, 2.2)}Give the workout a name`); return; }
  if (!ex.length) { toast(`${ic('info', 16, 2.2)}Add at least one exercise`); return; }
  const old = S.ui.editId ? S.workouts.find(x => x.id === S.ui.editId) : null;
  await upsert('workout', old ? { ...old, name, ex } : { id: uid(), name, ex, order: S.workouts.length, created: Date.now() });
  show('gym', 'pop'); setTimeout(() => okToast(`${esc(name)} saved`), 380);
};
ACT['delete-workout'] = () => openSheet('deleteWorkout', 'gym');
SH.deleteWorkout = () => { const w = S.workouts.find(x => x.id === S.ui.editId);
  return `<div class="grabber"></div><div class="sh-head"><h2>Delete ${esc(w ? w.name : 'workout')}?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">The workout is removed from your list. Workouts you already did stay in your calendar.</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Keep it</button><button class="btn btn-danger" data-act="delete-workout-now">Delete</button></div>`; };
ACT['delete-workout-now'] = async () => { await remove('workout', S.ui.editId); closeSheet(); show('gym', 'pop'); };
export { buildActive };
CHG.noop = () => {};
