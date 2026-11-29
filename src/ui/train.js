import { S } from '../data/model.js';
import { saveSettings, remove } from '../data/actions.js';
import { BUILTIN, LOG_KINDS, sportOf, tracked, isTracked, isCustom, customDef, goalOf } from '../data/sports.js';
import { R, SH, ACT, cur, show, openSheet, closeSheet, renderSheet, sheetEl, sheetKind, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { appIcon } from '../lib/art.js';
import { esc, uid } from '../lib/util.js';
import { isPro, limits, canAddSport, canRemoveSport, canCustomSports } from '../services/plan.js';
import { openPro } from './pro.js';

// ----- Training tab: Analytics first, then one page per sport, with a switcher at the top that remembers
// the last pick. 'stats' is the Analytics pill (src/ui/stats.js); it isn't a sport.
export const STATS = 'stats';
export const screenOf = id => (id === STATS ? 'stats' : id && sportOf(id) ? sportOf(id).screen : 'train');
const TRAIN_ROOTS = new Set(['stats', 'gym', 'runs', 'swim', 'bike', 'custom', 'train']);
const SPORT_SCREEN = { lift: 'gym', run: 'runs', swim: 'swim', bike: 'bike' };
const remember = id => { try { localStorage.setItem('omega.sport', id); } catch { /* private mode */ } };

function useSport(id) { S.ui.sport = id; if (id && id !== STATS && isCustom(id)) S.ui.customId = id; }
// Called after login: pick the last sport used on this phone, if it's still tracked.
export function restoreSport() {
  let id = null; try { id = localStorage.getItem('omega.sport'); } catch { /* ignore */ }
  const t = tracked(); if (!(id === STATS && t.length) && !t.includes(id)) id = t[0] || null;
  useSport(id); S.ui.tabScreen.train = null;
}
// The top page of Train for the current sport.
export function trainRoot() {
  const t = tracked(); if (!(S.ui.sport === STATS && t.length) && !t.includes(S.ui.sport)) useSport(t[0] || null);
  return screenOf(S.ui.sport);
}
// Where the Train tab button goes: back to a workout in progress or the builder, else the sport's page.
export function trainEntry() {
  const last = S.ui.tabScreen.train;
  if ((last === 'gymActive' || last === 'gymEdit') && isTracked('lift') && S.ui.sport === 'lift') return last;
  return trainRoot();
}
export function goSport(id, kind = 'fade') {
  useSport(id); remember(id);
  const page = show(screenOf(id), kind);
  const pill = page && page.querySelector('.sw-pill.on'), bar = pill && pill.parentElement;
  if (bar && pill.offsetLeft + pill.offsetWidth > bar.clientWidth) bar.scrollLeft = pill.offsetLeft - 20;
}

// Header shared by every Train page: the tab title and the sport switcher.
export function trainHead(id, right = '') {
  const t = tracked(), stats = t.length ? `<button class="sw-pill${id === STATS ? ' on' : ''}" data-domain="neutral" data-act="train-go" data-sp="${STATS}" role="tab" aria-selected="${id === STATS}">${ic('chart', 16, 2.2)}<span>Analytics</span></button>` : '';
  const pills = stats + t.map(x => {
    const sp = sportOf(x), on = x === id;
    return `<button class="sw-pill${on ? ' on' : ''}" data-domain="${sp.domain}" data-act="train-go" data-sp="${esc(x)}" role="tab" aria-selected="${on}">${ic(sp.icon, 16, 2.2)}<span>${esc(sp.name)}</span></button>`;
  }).join('');
  return `<header class="ah"><div class="ah-row"><div><h1>Training</h1><p class="ah-sub">${id === STATS ? 'Your trends' : 'This week'}</p></div>${right}</div></header>
  <nav class="sw" role="tablist" aria-label="Sports">${pills}<button class="sw-pill sw-add" data-act="sports-sheet" aria-label="Add or remove sports">${ic('plus', 16, 2.4)}</button></nav>`;
}
ACT['train-go'] = b => {
  const id = b.dataset.sp, t = [STATS, ...tracked()], from = S.ui.sport;
  if (id === from && TRAIN_ROOTS.has(S.ui.screen)) return;
  goSport(id, t.indexOf(id) > t.indexOf(from) ? 'fwd' : 'back');
};
// Shown only if no sport is tracked (for example a Free account that only had custom sports).
R.train = () => `${trainHead(null)}<div class="pg"><div class="empty"><b>No sports yet</b>Pick the sports you train and they show up here, each with its own weekly goal.<button class="btn btn-accent" data-act="sports-sheet">${ic('plus', 17, 2.4)}Pick sports</button></div></div>`;

// ----- the sports list: Settings › Sports and the "+" sheet in Train -----
const proTag = () => `<span class="pro-tag">${ic('crown', 11, 2.4)}PRO</span>`;
export function sportRows() {
  const shown = tracked(), ids = [...BUILTIN, ...(S.settings.customSports || []).map(c => c.id)];
  const row = id => {
    const sp = sportOf(id), on = shown.includes(id);
    return `<div class="sg-row sp-row${on ? '' : ' off'}" data-domain="${sp.domain}" data-sp-row="${esc(id)}"><span><span class="sp-ic">${ic(sp.icon, 16, 2.2)}</span><span class="sp-t"><span class="sp-n">${esc(sp.long)}${sp.custom ? proTag() : ''}</span><small>${on ? `${goalOf(id)}× a week` : esc(sp.blurb)}</small></span></span>
      <span class="sp-act">${sp.custom ? `<button class="lh-btn" data-act="custom-edit" data-sp="${esc(id)}">Edit</button>` : ''}<button class="sp-btn${on ? '' : ' add'}" data-act="${on ? 'sport-off' : 'sport-on'}" data-sp="${esc(id)}" aria-label="${on ? 'Hide' : 'Track'} ${esc(sp.long)}">${ic(on ? 'minus' : 'plus', 14, 2.8)}</button></span></div>`;
  };
  return `<div class="sg-row sp-row" data-domain="food"><span><span class="sp-ic">${ic('food', 16, 2.2)}</span><span class="sp-t">Food<small>Always on</small></span></span><span class="sp-always">${ic('check', 15, 2.8)}</span></div>
    ${ids.map(row).join('')}
    <button class="sg-row sg-btn sp-row sp-new" data-domain="gold" data-act="custom-new"><span><span class="sp-ic">${ic('star', 16, 2.2)}</span><span class="sp-t">Add a custom sport<small>Your own name, goal and way to log it</small></span></span>${proTag()}</button>`;
}
export function sportsNote() {
  const n = tracked().length, max = limits().sports;
  return isPro() ? 'Pro tracks as many sports as you like. Minus hides a sport from Training and the calendar; what you logged is kept.'
    : `Free tracks Food plus ${max} sports (${n} of ${max} in use). Minus hides a sport from Training and the calendar; what you logged is kept.`;
}
ACT['sports-sheet'] = () => openSheet('sports', 'neutral');
SH.sports = () => `<div class="grabber"></div><div class="sh-head"><h2>Your sports</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="sg sp-list" data-k="sp-list">${sportRows()}</div><p class="sg-note" style="margin:0 4px">${sportsNote()}</p>`;

function afterSportsChange(msg) {
  if (sheetKind === 'sports') renderSheet();
  const p = cur(), screen = p && p.dataset.screen;
  if (screen === 'settings') { const y = p.scrollTop; p.innerHTML = R.settings(); p.scrollTop = y; }
  else if (screen === 'stats' || screen === 'statsSport') { const t = tracked(); if (screen === 'statsSport' && !t.includes(S.ui.statsSp)) show('stats', 'fade'); else if (!t.length) show('train', 'fade'); else { const y = p.scrollTop; p.innerHTML = R[screen](); p.scrollTop = y; } }
  else if (TRAIN_ROOTS.has(screen)) {
    const showing = screen === 'custom' ? S.ui.customId : BUILTIN.find(id => SPORT_SCREEN[id] === screen) || null;
    if (!showing || !isTracked(showing)) { const t = tracked(); if (t.length) goSport(t[t.length - 1], 'fade'); else show('train', 'fade'); }
    else { const y = p.scrollTop; p.innerHTML = R[screen](); p.scrollTop = y; }
  }
  if (msg) okToast(msg);
}
ACT['sport-on'] = async b => {
  const id = b.dataset.sp, sp = sportOf(id), t = tracked();
  if (!sp || t.includes(id)) return;
  if (isCustom(id) && !canCustomSports()) { openPro('custom'); return; }
  if (!canAddSport(t.length)) { openPro('sports'); return; }
  await saveSettings({ sports: [...t, id] });
  afterSportsChange(`${esc(sp.long)} added to Training`);
};
ACT['sport-off'] = async b => {
  const id = b.dataset.sp, sp = sportOf(id), t = tracked();
  if (!canRemoveSport()) { openPro('swap'); return; }
  if (t.length <= 1) { toast(`${ic('info', 16, 2.2)}Keep at least one sport`); return; }
  await saveSettings({ sports: t.filter(x => x !== id) });
  afterSportsChange(`${esc(sp.long)} hidden · its data is kept`);
};

// ----- custom sports (Pro, shown in gold) -----
const csRow = () => sheetEl().querySelector('#cs-name');
ACT['custom-new'] = () => {
  if (!canCustomSports()) { openPro('custom'); return; }
  S.ui.cs = { id: null, name: '', goal: 2, log: 'dur' }; openSheet('customSport', 'gold');
};
ACT['custom-edit'] = b => {
  const c = customDef(b.dataset.sp); if (!c) return;
  if (!canCustomSports()) { openPro('custom'); return; }
  S.ui.cs = { ...c }; openSheet('customSport', 'gold');
};
SH.customSport = () => {
  const c = S.ui.cs, isNew = !c.id;
  return `<div class="grabber"></div><div class="sh-head"><h2>${isNew ? 'New custom sport' : `Edit ${esc(c.name)}`}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="cs-badge">${proTag()}<span>Custom sports are part of Pro and show in gold.</span></p>
  <div class="field-block" style="margin:0"><label class="f-label" for="cs-name">Name</label><input class="f-input" id="cs-name" maxlength="20" placeholder="e.g. Climbing" value="${esc(c.name)}" autocomplete="off" autocapitalize="words"></div>
  <div><p class="f-label" style="margin-bottom:8px">Weekly goal</p><div class="wm-grid cs-goal" role="radiogroup" aria-label="Times a week">${[1, 2, 3, 4, 5, 6, 7].map(x => `<button class="${x === c.goal ? 'on' : ''}" role="radio" aria-checked="${x === c.goal}" data-act="cs-goal" data-n="${x}">${x}</button>`).join('')}</div></div>
  <div><p class="f-label" style="margin-bottom:8px">How you log it</p><div class="cs-logs" role="radiogroup" aria-label="How you log it">${Object.entries(LOG_KINDS).map(([k, v]) => `<button class="cs-log${c.log === k ? ' on' : ''}" role="radio" aria-checked="${c.log === k}" data-act="cs-log" data-l="${k}"><span class="cs-ic">${ic(v.ic, 18, 2.2)}</span><span class="cs-t"><b>${v.name}</b><small>${v.sub}</small></span></button>`).join('')}</div>
  ${isNew ? '' : '<p class="note" style="margin-top:8px">Changing this only affects sessions you log from now on.</p>'}</div>
  <p class="msg" data-k="cs-msg"></p>
  <button class="btn btn-accent wide" data-act="cs-save">${isNew ? 'Add sport' : 'Save'}</button>
  ${isNew ? '' : `<button class="btn btn-text" data-act="cs-delete">${ic('trash', 16, 2)}Delete this sport</button>`}`;
};
const pickOne = (b, sel) => sheetEl().querySelectorAll(sel).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
ACT['cs-goal'] = b => { S.ui.cs.goal = Number(b.dataset.n); pickOne(b, '.cs-goal button'); };
ACT['cs-log'] = b => { S.ui.cs.log = b.dataset.l; pickOne(b, '.cs-log'); };
ACT['cs-save'] = async () => {
  const c = S.ui.cs, input = csRow(), name = input.value.trim().replace(/\s+/g, ' ').slice(0, 20), msg = sheetEl().querySelector('[data-k="cs-msg"]');
  if (!name) { input.focus(); msg.className = 'msg bad'; msg.textContent = 'Give the sport a name.'; return; }
  const taken = [...BUILTIN.map(id => sportOf(id).long), ...BUILTIN.map(id => sportOf(id).name), ...(S.settings.customSports || []).filter(x => x.id !== c.id).map(x => x.name)];
  if (taken.some(t => t.toLowerCase() === name.toLowerCase())) { msg.className = 'msg bad'; msg.textContent = `${name} is already on your list.`; return; }
  const list = S.settings.customSports || [];
  if (c.id) {
    await saveSettings({ customSports: list.map(x => x.id === c.id ? { ...x, name, goal: c.goal, log: c.log } : x) });
    closeSheet(); afterSportsChange(`${esc(name)} saved`); return;
  }
  const def = { id: 'c-' + uid().slice(0, 8), name, goal: c.goal, log: c.log };
  const onPicker = cur() && cur().dataset.screen === 'pickSports';
  await saveSettings({ customSports: [...list, def], ...(onPicker ? {} : { sports: [...tracked(), def.id] }) });
  closeSheet();
  if (onPicker) { S.ui.pick = [...(S.ui.pick || []), def.id]; cur().innerHTML = R.pickSports(); okToast(`${esc(name)} added`); return; }
  afterSportsChange(`${esc(name)} added to Training`);
};
ACT['cs-delete'] = () => openSheet('csDelete', 'gold');
SH.csDelete = () => {
  const c = S.ui.cs, n = S.acts.filter(a => a.sport === c.id).length;
  return `<div class="grabber"></div><div class="sh-head"><h2>Delete ${esc(c.name)}?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">${esc(c.name)} is removed from Training and the calendar${n ? `, along with the ${n} ${n === 1 ? 'session' : 'sessions'} you logged` : ''}. This can’t be undone. To keep the sessions, tap minus in Settings › Sports instead.</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Keep it</button><button class="btn btn-danger" data-act="cs-delete-now">Delete</button></div>`;
};
ACT['cs-delete-now'] = async () => {
  const id = S.ui.cs.id, name = S.ui.cs.name;
  for (const a of S.acts.filter(x => x.sport === id)) await remove('activity', a.id);
  await saveSettings({ customSports: S.settings.customSports.filter(x => x.id !== id), sports: S.settings.sports.filter(x => x !== id) });
  if (S.ui.pick) S.ui.pick = S.ui.pick.filter(x => x !== id);
  closeSheet(); afterSportsChange(`${esc(name)} deleted`);
};

// ----- first run: pick sports (after sign-up, before the goals screen) -----
R.pickSports = () => {
  const pick = S.ui.pick || (S.ui.pick = (S.settings.sports || []).filter(id => sportOf(id)));
  const max = limits().sports, n = pick.length, customIds = (S.settings.customSports || []).map(c => c.id);
  const tile = id => {
    const sp = sportOf(id), on = pick.includes(id);
    return `<button class="pk${on ? ' on' : ''}" data-domain="${sp.domain}" data-act="pick" data-sp="${esc(id)}" role="checkbox" aria-checked="${on}"><span class="pk-ic">${ic(sp.icon, 22, 2.2)}</span><b>${esc(sp.long)}</b><small>${esc(sp.blurb)}</small><span class="pk-chk">${ic('check', 13, 3.2)}</span></button>`;
  };
  return `<div class="onboard picker">
    <div class="ob-head">${appIcon(52)}<h1>What do you train?</h1><p>Food is always on. ${isPro() ? 'Pick as many sports as you like.' : `Pick up to ${max} sports on Free.`} You can change them later in Settings.</p></div>
    <div class="pk-food" data-domain="food"><span class="pk-ic">${ic('food', 20, 2.2)}</span><span class="pk-t"><b>Food</b><small>Calories, protein and carbs</small></span><span class="pk-always">${ic('check', 13, 3)}Always on</span></div>
    <div class="pk-grid">${[...BUILTIN, ...customIds].map(tile).join('')}<button class="pk pk-custom" data-domain="gold" data-act="custom-new"><span class="pk-ic">${ic('star', 22, 2.2)}</span><b>Custom sport</b><small>Name it, set a goal, pick how it’s logged</small>${proTag()}</button></div>
    <p class="pk-count" data-k="pk-count">${isPro() ? `${n} ${n === 1 ? 'sport' : 'sports'} picked` : `${n} of ${max} free picks used`}</p>
    <button class="btn btn-accent wide" data-act="pick-done"${n ? '' : ' disabled'}>Continue</button>
  </div>`;
};
ACT.pick = b => {
  const id = b.dataset.sp, pick = S.ui.pick, on = pick.includes(id);
  if (!on && isCustom(id) && !canCustomSports()) { openPro('custom'); return; }
  if (!on && !canAddSport(pick.length)) { openPro('sports'); return; }
  S.ui.pick = on ? pick.filter(x => x !== id) : [...pick, id];
  const p = cur(), y = p.scrollTop; p.innerHTML = R.pickSports(); p.scrollTop = y;
};
ACT['pick-done'] = async () => {
  const pick = S.ui.pick || [];
  if (!pick.length) { toast(`${ic('info', 16, 2.2)}Pick at least one sport`); return; }
  await saveSettings({ sports: pick }); S.ui.pick = null;
  restoreSport(); show('onboard', 'fwd');
};
