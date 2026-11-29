import './feedback.js';
import { S, MODE, targetOf, loadFromRecords } from '../data/model.js';
import { saveSettings } from '../data/actions.js';
import { allRecords, putRecord, dirtyRecords, wipeLocal } from '../data/db.js';
import { syncNow } from '../data/sync.js';
import { R, SH, ACT, CHG, cur, show, openSheet, closeSheet, sheetEl, setLook, okToast, toast, el, closeMenus } from './nav.js';
import { ic } from '../lib/icons.js';
import { fmt, esc, num, todayKey, MONTHS } from '../lib/util.js';
import { isPro, limits, THEMES, PRO_THEMES, effectiveLook } from '../services/plan.js';
import { buildCSV, buildPDF, saveFile } from '../services/exporter.js';
import { app } from '../services/app.js';
import { goalMenu } from './food.js';
import { tracked, sportOf, goalOf, setGoal, sportByGoalKey } from '../data/sports.js';
import { sportRows, sportsNote } from './train.js';
import { openPro } from './pro.js';

const field = (k, val, unit, ph = '') => `<span class="sg-field"><input class="sg-input" data-change="set-num" data-k="${k}" inputmode="numeric" autocomplete="off" value="${val ?? ''}" placeholder="${ph}" aria-label="${k}"><span class="sg-unit">${unit}</span></span>`;
const diff = (a, b) => { const d = a - b; return d === 0 ? 'Same as maintenance' : `${fmt(Math.abs(d))} ${d < 0 ? 'below' : 'above'} maintenance`; };
const kRule = g => g.mode === 'cut' ? `At or under ${fmt(targetOf(g))}` : g.mode === 'bulk' ? `At or over ${fmt(targetOf(g))}` : `Within ± ${g.kWin} kcal`;

// Legal pages live in public/legal/ and open outside the app (also linked from sign-up and the login screen).
const LEGAL = [['privacy.html', 'Privacy Policy', 'lock'], ['terms.html', 'Terms of Use', 'list'], ['health-data.html', 'Health data notice', 'info'], ['cookies.html', 'Cookies and storage', 'smartphone']];
import '../css/legal.css';
R.settings = () => {
  const g = S.settings, demo = app.B && app.B.mode === 'demo';
  const step = id => { const sp = sportOf(id), k = sp.goal; return `<div class="sg-row"><span class="sg-name"><i class="dot ${sp.dot} on"></i><span>${esc(sp.name)}</span></span><span class="stepper"><button data-act="step" data-k="${esc(k)}" data-d="-1" aria-label="Fewer">${ic('minus', 14, 2.6)}</button><b data-k="g-${esc(k)}">${goalOf(id)}</b>× a week<button data-act="step" data-k="${esc(k)}" data-d="1" aria-label="More">${ic('plus', 14, 2.6)}</button></span></div>`; };
  const TYPES = [['run', 'runTypes', 'Run types', 'Add a run type'], ['swim', 'swimTypes', 'Swim types', 'Add a swim type'], ['bike', 'bikeTypes', 'Ride types', 'Add a ride type']];
  const ids = tracked();
  return `<header class="ah"><h1>Settings</h1><p class="ah-sub">${esc(S.email || '')}</p></header>
  <div class="pg">
    <div class="sgroup"><p class="sg-title">Plan</p><div class="sg">
      <div class="sg-row"><span>${isPro() ? `<span class="plan-badge pro">${ic('check', 12, 3)}OMEGA Pro</span>` : '<span class="plan-badge">OMEGA Free</span>'}</span><button class="lh-btn" data-act="open-pro">${isPro() ? 'Details' : 'Upgrade or enter a code'}</button></div>
    </div><p class="sg-note">${isPro() ? `${limits().mealPhotos} AI meal photos and ${limits().labelScans} label or barcode scans a day, any number of sports, full history, no ads.` : `${limits().labelScans} label or barcode scans a day, Food plus ${limits().sports} sports, the last ${limits().logDays} days of history, and ads. AI meal photos are part of Pro.`}</p></div>

    <div class="sgroup"><p class="sg-title">Sports</p><div class="sg sp-list">${sportRows()}</div><p class="sg-note">${sportsNote()}</p></div>

    <div class="sgroup"><p class="sg-title">Theme</p><div class="sg"><div class="themes" role="radiogroup" aria-label="Theme">${THEMES.map(([k, l]) => { const on = effectiveLook() === k, lock = PRO_THEMES.includes(k) && !isPro(); return `<button class="theme t-${k}${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="theme" data-look="${k}"><i></i><span>${l}</span>${lock ? `<span class="pro-tag">${ic('crown', 10, 2.4)}PRO</span>` : ''}</button>`; }).join('')}</div></div>
    <p class="sg-note">Black, Midnight and Gold are Pro themes. Food, training and goal colors look the same in every theme.</p></div>

    <div class="sgroup" data-domain="food"><p class="sg-title">Daily goals</p><div class="sg">
      <div class="sg-row"><span>Goal right now</span><button class="goal-val" data-act="set-goal-menu" aria-haspopup="menu" aria-expanded="${!!S.ui.setMenu}">${ic(MODE[g.mode].ic, 14, 2.6)}${MODE[g.mode].name}${ic('down', 14, 2.4)}</button></div>
      <div class="sg-row"><span>Maintenance</span>${field('maint', g.maint, 'kcal')}</div>
      <div class="sg-row"><span>Cut<span class="sg-sub" data-k="cut-sub">${diff(g.cut, g.maint)}</span></span>${field('cut', g.cut, 'kcal')}</div>
      <div class="sg-row"><span>Bulk<span class="sg-sub" data-k="bulk-sub">${diff(g.bulk, g.maint)}</span></span>${field('bulk', g.bulk, 'kcal')}</div>
      <div class="sg-row total"><span>Today’s target</span><span class="sg-val"><b data-k="target">${fmt(targetOf(g))}</b>kcal</span></div>
      <div class="sg-row"><span>Protein</span>${field('protein', g.protein, 'g')}</div>
      <div class="sg-row"><span>Carbs <small>optional</small></span>${field('carbs', g.carbs, 'g', 'None')}</div>
      <div class="sg-row"><span>Fat <small>optional</small></span>${field('fat', g.fat, 'g', 'None')}</div>
    </div>${S.ui.setMenu ? goalMenu(' right') : ''}</div>

    <div class="sgroup"><p class="sg-title">Counts as a hit</p><div class="sg">
      <div class="sg-row"><span>Calories</span><span class="sg-val" data-k="krule">${kRule(g)}</span></div>
      <div class="sg-row"><span>Maintenance window</span><span class="sg-field">±&nbsp;${field('kWin', g.kWin, 'kcal')}</span></div>
      <div class="sg-row"><span>Protein</span><span class="sg-val">At least your goal</span></div>
      <div class="sg-row"><span>Carbs window</span><span class="sg-field">±&nbsp;${field('cWin', g.cWin, 'g')}</span></div>
      <div class="sg-row"><span>Fat window</span><span class="sg-field">±&nbsp;${field('fWin', g.fWin ?? 10, 'g')}</span></div>
    </div></div>

    <div class="sgroup"><p class="sg-title">Weekly goals</p><div class="sg">${ids.map(step).join('')}<div class="sg-row"><span>Weeks start</span><span class="sg-val">Monday</span></div><div class="sg-row"><span>Units</span><span class="sg-val">lbs · miles</span></div>
      ${ids.includes('swim') ? `<div class="sg-row"><span>Swim distance</span><div class="mini-seg" role="radiogroup" aria-label="Swim distance">${[['yd', 'Yards'], ['m', 'Meters']].map(([u, l]) => `<button role="radio" aria-checked="${(g.swimUnit || 'yd') === u}" class="${(g.swimUnit || 'yd') === u ? 'on' : ''}" data-act="swim-unit" data-u="${u}">${l}</button>`).join('')}</div></div>` : ''}</div></div>

    ${TYPES.filter(([id]) => ids.includes(id)).map(([, list, title, ph]) => `<div class="sgroup"><p class="sg-title">${title}</p><div class="sg">
      <div class="chip-list">${g[list].map(t => `<span class="chip-x">${esc(t)}<button data-act="rt-del" data-list="${list}" data-t="${esc(t)}" aria-label="Remove ${esc(t)}">${ic('x', 14, 2.4)}</button></span>`).join('')}</div>
      <div class="add-row"><input class="f-input" id="new-${list}" placeholder="${ph}" autocomplete="off"><button class="btn btn-quiet" data-act="rt-add" data-list="${list}">Add</button></div>
    </div></div>`).join('')}

    <div class="sgroup"><p class="sg-title">Help</p><div class="sg"><button class="sg-row sg-btn" data-act="contact-support"><span>${ic('mail', 17, 2)}Contact support</span>${ic('right', 16, 2.2)}</button></div><p class="sg-note">Found a wrong estimate? Tap “Wrong estimate? Tell us” under any scan result.</p></div>
    <div class="sgroup"><p class="sg-title">Your data</p><div class="sg">
      <button class="sg-row sg-btn" data-act="export"><span>${ic('download', 17, 2)}Export a backup</span>${ic('right', 16, 2.2)}</button>
      <button class="sg-row sg-btn" data-act="export-csv"><span>${ic('list', 17, 2)}Export a spreadsheet</span><span class="sg-end">${isPro() ? '' : `<span class="pro-tag">${ic('crown', 10, 2.4)}PRO</span>`}${ic('right', 16, 2.2)}</span></button>
      <button class="sg-row sg-btn" data-act="export-pdf"><span>${ic('cal', 17, 2)}Monthly report (PDF)</span><span class="sg-end">${isPro() ? '' : `<span class="pro-tag">${ic('crown', 10, 2.4)}PRO</span>`}${ic('right', 16, 2.2)}</span></button>
      <label class="sg-row sg-btn" for="import-file"><span>${ic('upload', 17, 2)}Restore from a backup</span>${ic('right', 16, 2.2)}</label>
      <input type="file" id="import-file" accept="application/json,.json" data-change="import" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" tabindex="-1" aria-hidden="true">
    </div><p class="sg-note">${demo ? 'Demo mode: everything is saved on this phone only.' : 'Saved to your account, so it’s safe if you lose your phone.'}</p></div>

    <div class="sgroup"><p class="sg-title">Legal</p><div class="sg">${LEGAL.map(([f, t, i]) => `<a class="sg-row sg-btn sg-link" href="legal/${f}" target="_blank" rel="noopener"><span>${ic(i, 17, 2)}${t}</span>${ic('right', 15, 2.4)}</a>`).join('')}</div></div>
    <div class="sgroup"><p class="sg-title">Account</p><div class="sg">
      <div class="sg-row"><span>${ic('mail', 17, 2)}${esc(S.email || 'Signed in')}</span></div>
      <button class="sg-row sg-btn" data-act="change-pw"><span>${ic('key', 17, 2)}Change password</span></button>
      <button class="sg-row sg-btn" data-act="logout"><span>${ic('logout', 17, 2)}Log out</span></button>
      <button class="sg-row sg-btn danger" data-act="delete-account"><span>${ic('trash', 17, 2)}Delete account</span></button>
    </div><p class="sg-note">OMEGA Lifestyle 1.0${demo ? ' · demo mode' : ''}</p></div>
  </div>`;
};

function updateDependents() {
  const p = cur(), g = S.settings; if (!p) return;
  const set = (k, v) => { const n = p.querySelector(`[data-k="${k}"]`); if (n) n.textContent = v; };
  set('target', fmt(targetOf(g))); set('cut-sub', diff(g.cut, g.maint)); set('bulk-sub', diff(g.bulk, g.maint)); set('krule', kRule(g));
}
CHG['set-num'] = async t => {
  const k = t.dataset.k, raw = t.value.trim();
  const LIM = { maint: [800, 8000], cut: [600, 8000], bulk: [800, 9000], protein: [0, 500], carbs: [0, 1200], fat: [0, 500], fWin: [0, 200], kWin: [0, 1000], cWin: [0, 300] };
  if ((k === 'carbs' || k === 'fat') && raw === '') { await saveSettings({ [k]: null }); updateDependents(); return; }
  const v = Math.round(num(raw, NaN)), [lo, hi] = LIM[k];
  if (!Number.isFinite(v) || v < lo || v > hi) { t.value = S.settings[k] ?? ''; toast(`${ic('info', 16, 2.2)}Use a number between ${fmt(lo)} and ${fmt(hi)}`); return; }
  t.value = v; await saveSettings({ [k]: v }); updateDependents();
};
ACT['set-goal-menu'] = b => {
  S.ui.setMenu = !S.ui.setMenu; const grp = b.closest('.sgroup');
  grp.querySelectorAll('.goal-menu').forEach(m => m.remove());
  if (S.ui.setMenu) grp.insertAdjacentHTML('beforeend', goalMenu(' right'));
  b.setAttribute('aria-expanded', S.ui.setMenu);
};
ACT.theme = async b => {
  const look = b.dataset.look;
  if (PRO_THEMES.includes(look) && !isPro()) { openPro('theme'); return; }
  const root = el(); root.classList.add('theming'); setLook(look);
  setTimeout(() => root.classList.remove('theming'), 650);
  await saveSettings({ look }); rerender();
};
ACT.step = async b => {
  const k = b.dataset.k, id = sportByGoalKey(k); if (!id) return;
  await setGoal(id, goalOf(id) + Number(b.dataset.d));
  const n = cur().querySelector(`[data-k="g-${CSS.escape(k)}"]`); if (n) n.textContent = goalOf(id);
  const row = cur().querySelector(`[data-sp-row="${CSS.escape(id)}"] small`); if (row) row.textContent = `${goalOf(id)}× a week`;
};
ACT['swim-unit'] = async b => { await saveSettings({ swimUnit: b.dataset.u }); rerender(); };
// Type lists (run, swim and ride types): add or remove a chip.
ACT['rt-add'] = async b => {
  const list = b.dataset.list || 'runTypes', inp = cur().querySelector(`#new-${list}`), t = inp.value.trim().slice(0, 24);
  if (!t) { inp.focus(); return; }
  if (S.settings[list].some(x => x.toLowerCase() === t.toLowerCase())) { toast(`${ic('info', 16, 2.2)}${esc(t)} is already on the list`); return; }
  await saveSettings({ [list]: [...S.settings[list], t] }); rerender();
};
ACT['rt-del'] = async b => {
  const list = b.dataset.list || 'runTypes';
  if (S.settings[list].length <= 1) { toast(`${ic('info', 16, 2.2)}Keep at least one type`); return; }
  await saveSettings({ [list]: S.settings[list].filter(x => x !== b.dataset.t) }); rerender();
};
function rerender() { const p = cur(), y = p.scrollTop; p.innerHTML = R.settings(); p.scrollTop = y; }

// ----- backup -----
// ----- Pro exports -----
ACT['export-csv'] = async () => {
  if (!limits().exports) { openPro('export'); return; }
  const file = new File([buildCSV()], `omega-export-${todayKey()}.csv`, { type: 'text/csv' });
  if (await saveFile(file, 'OMEGA Lifestyle spreadsheet') !== 'cancelled') okToast('Spreadsheet ready');
};
ACT['export-pdf'] = () => { if (!limits().exports) { openPro('export'); return; } openSheet('report', 'neutral'); };
SH.report = () => {
  const t = new Date(), months = Array.from({ length: 6 }, (_, i) => new Date(t.getFullYear(), t.getMonth() - i, 1));
  return `<div class="grabber"></div><div class="sh-head"><h2>Monthly report</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">A PDF with your food targets hit, averages, training totals and a day-by-day table. Pick a month.</p>
  <div class="sg rep-list">${months.map(d => `<button class="sg-row sg-btn" data-act="report-month" data-y="${d.getFullYear()}" data-m="${d.getMonth()}"><span>${MONTHS[d.getMonth()]} ${d.getFullYear()}</span>${ic('download', 16, 2.2)}</button>`).join('')}</div>`;
};
ACT['report-month'] = async b => {
  const y = Number(b.dataset.y), m = Number(b.dataset.m);
  b.disabled = true; b.querySelector('.ic:last-child')?.replaceWith(Object.assign(document.createElement('span'), { className: 'spin' }));
  try {
    const blob = await buildPDF(y, m), file = new File([blob], `omega-report-${y}-${String(m + 1).padStart(2, '0')}.pdf`, { type: 'application/pdf' });
    closeSheet(); if (await saveFile(file, `OMEGA Lifestyle ${MONTHS[m]} ${y}`) !== 'cancelled') okToast('Report ready');
  } catch (e) { console.warn('pdf', e); closeSheet(); toast(`${ic('info', 16, 2.2)}Couldn’t make the report. Try again.`); }
};
ACT.export = async () => {
  const recs = (await allRecords()).filter(r => !r.deleted).map(r => ({ id: r.id, kind: r.kind, data: r.data }));
  const json = JSON.stringify({ app: 'omega', version: 1, exported: new Date().toISOString(), records: recs });
  const file = new File([json], `omega-backup-${todayKey()}.json`, { type: 'application/json' });
  if (await saveFile(file, 'OMEGA Lifestyle backup') === 'saved') okToast('Backup saved');
};
CHG.import = async input => {
  const file = input.files && input.files[0]; input.value = ''; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    // Backups from before the rename (app: 'ambi') restore too.
    if (!['omega', 'ambi'].includes(data.app) || !Array.isArray(data.records)) throw new Error('not an OMEGA backup');
    let n = 0;
    for (const r of data.records) {
      if (!r || !r.id || !['entry', 'workout', 'session', 'run', 'swim', 'bike', 'activity', 'meal', 'settings'].includes(r.kind)) continue;
      await putRecord(r.kind, r.kind === 'settings' ? S.settingsId : r.id, r.data); n++;
    }
    loadFromRecords(await allRecords(), S.settingsId); setLook(effectiveLook()); rerender(); syncNow();
    okToast(`Restored ${n} items`);
  } catch { toast(`${ic('info', 16, 2.2)}That file isn’t an OMEGA Lifestyle backup`); }
};

// ----- account -----
ACT.logout = async () => {
  await syncNow();
  const pending = (await dirtyRecords()).length;
  S.ui.pendingSync = pending;
  openSheet('logout', 'neutral');
};
SH.logout = () => `<div class="grabber"></div><div class="sh-head"><h2>Log out?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">${S.ui.pendingSync && app.B.mode === 'live' ? `${S.ui.pendingSync} recent changes haven’t reached your account yet. Get online first, or they’ll be lost when you log out.` : app.B.mode === 'demo' ? 'Demo data on this phone will be cleared.' : 'Your data is saved to your account. Log back in any time to see it.'}</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Cancel</button><button class="btn btn-accent" data-act="logout-now">Log out</button></div>`;
ACT['logout-now'] = async () => { closeSheet(); await wipeLocal(); S.active = null; await app.B.signOut(); };
ACT['delete-account'] = () => openSheet('deleteAccount', 'neutral');
SH.deleteAccount = () => `<div class="grabber"></div><div class="sh-head"><h2>Delete your account?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">This permanently deletes your account and everything you’ve logged: food, workouts, runs, swims, rides and settings. It can’t be undone. Export a backup first if you might want it later.</p>
  <p class="msg" data-k="del-msg"></p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Keep account</button><button class="btn btn-danger" data-act="delete-account-now">Delete</button></div>`;
ACT['delete-account-now'] = async b => {
  b.disabled = true; b.innerHTML = '<span class="spin"></span>';
  const r = await app.B.deleteAccount();
  if (!r || !r.ok) { b.disabled = false; b.textContent = 'Delete'; const m = sheetEl().querySelector('[data-k="del-msg"]'); m.className = 'msg bad'; m.textContent = 'Couldn’t delete the account. Check your connection and try again.'; return; }
  closeSheet(); await wipeLocal(); S.active = null;
};
export { closeMenus };
