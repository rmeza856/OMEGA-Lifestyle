import { S, sessionsOn } from './model.js';
import { saveSettings } from './actions.js';
import { isPro, LIMITS } from '../services/plan.js';
import { weekKeys, clock, pace, fmtMi, fmt } from '../lib/util.js';

// Every sport the Train tab can hold. Food is always on and isn't a sport here.
// goal = the settings key for its weekly goal (1–7). dot = calendar dot class. domain = accent color.
export const SPORTS = {
  lift: { id: 'lift', name: 'Gym', long: 'Gym', icon: 'gym', domain: 'gym', screen: 'gym', goal: 'lifts', one: 'lift', many: 'lifts', dot: 'l', blurb: 'Workouts, sets and reps' },
  run: { id: 'run', name: 'Runs', long: 'Running', icon: 'run', domain: 'run', screen: 'runs', goal: 'runs', one: 'run', many: 'runs', dot: 'r', blurb: 'Miles, time and pace' },
  swim: { id: 'swim', name: 'Swim', long: 'Swimming', icon: 'swim', domain: 'swim', screen: 'swim', goal: 'swims', one: 'swim', many: 'swims', dot: 's', blurb: 'Yards, pace per 100' },
  bike: { id: 'bike', name: 'Bike', long: 'Biking', icon: 'bike', domain: 'bike', screen: 'bike', goal: 'rides', one: 'ride', many: 'rides', dot: 'b', blurb: 'Miles, average mph' }
};
export const BUILTIN = ['lift', 'run', 'swim', 'bike'];
export const LOG_KINDS = {
  sets: { name: 'Sets and reps', sub: 'Like pull-ups or climbing problems', ic: 'list' },
  dist: { name: 'Distance and time', sub: 'Like rowing, hiking or skating', ic: 'run' },
  dur: { name: 'Duration', sub: 'Like yoga, tennis or a class', ic: 'timer' }
};

export const isCustom = id => !SPORTS[id];
export const customDef = id => (S.settings.customSports || []).find(c => c.id === id) || null;
// Custom sports (Pro) are shown in gold and share one calendar dot color.
export function sportOf(id) {
  if (SPORTS[id]) return SPORTS[id];
  const c = customDef(id); if (!c) return null;
  return { id, name: c.name, long: c.name, icon: 'star', domain: 'gold', screen: 'custom', goal: id, one: 'session', many: 'sessions', dot: 'c', custom: true, log: c.log, blurb: LOG_KINDS[c.log]?.name || '' };
}
export const sportByGoalKey = k => BUILTIN.find(id => SPORTS[id].goal === k) || (customDef(k) ? k : null);

// The sports shown in Train and the calendar, in the user's order. If the plan is Free (for example after
// Pro ends), only the first 2 built-in sports show; nothing is deleted.
export function tracked() {
  let ids = (S.settings.sports || []).filter(id => sportOf(id));
  if (!isPro()) ids = ids.filter(id => !isCustom(id)).slice(0, LIMITS.free.sports);
  return ids;
}
export const isTracked = id => tracked().includes(id);

export function goalOf(id) { const s = SPORTS[id]; return s ? Number(S.settings[s.goal]) || 1 : (customDef(id)?.goal || 1); }
export async function setGoal(id, n) {
  n = Math.min(7, Math.max(1, Math.round(n)));
  if (SPORTS[id]) return saveSettings({ [SPORTS[id].goal]: n });
  return saveSettings({ customSports: S.settings.customSports.map(c => c.id === id ? { ...c, goal: n } : c) });
}

// What was done for a sport on a day (YYYY-MM-DD).
export function itemsOn(id, k) {
  if (id === 'lift') return sessionsOn(k);
  if (id === 'run') return S.runs.filter(r => r.date === k);
  if (id === 'swim') return S.swims.filter(r => r.date === k);
  if (id === 'bike') return S.rides.filter(r => r.date === k);
  return S.acts.filter(a => a.sport === id && a.date === k);
}
// Lifts count once per day (as before); everything else counts each session.
export function weekCount(id, k) {
  return weekKeys(k).reduce((a, d) => { const n = itemsOn(id, d).length; return a + (id === 'lift' ? (n ? 1 : 0) : n); }, 0);
}
// A week gets its check when every tracked sport met its goal.
export function weekDone(k) { const ids = tracked(); return ids.length > 0 && ids.every(id => weekCount(id, k) >= goalOf(id)); }

// ----- swim distances: stored in what was typed (yd or m), shown in the current setting -----
export const YD = 0.9144;
export const swimUnit = () => S.settings.swimUnit === 'm' ? 'm' : 'yd';
export const swimDist = (r, u = swimUnit()) => { const d = Number(r.d) || 0; return r.u === u ? d : u === 'm' ? d * YD : d / YD; };
export const per100 = (d, t) => d > 0 && t > 0 ? clock(t / (d / 100)) : '–';
export const mph = (mi, t) => mi > 0 && t > 0 ? (mi / (t / 3600)).toFixed(1) : '–';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// One line about a logged item, for the day view: { t: title, s: details }.
export function itemLine(id, x) {
  if (id === 'lift') { const sets = x.ex.reduce((a, e) => a + e.sets.length, 0), mins = Math.max(1, Math.round((x.endedAt - x.startedAt) / 60000)); return { t: x.name, s: `${plural(x.ex.length, 'exercise')} · ${plural(sets, 'set')} · ${mins} min` }; }
  if (id === 'run') return { t: `${x.type} · ${fmtMi(x.mi)} mi`, s: `${clock(x.t)} · ${pace(x.mi, x.t)} /mi` };
  if (id === 'swim') { const u = swimUnit(), d = swimDist(x, u); return { t: `${x.type} · ${fmt(d)} ${u}`, s: `${clock(x.t)} · ${per100(d, x.t)} /100${u}` }; }
  if (id === 'bike') return { t: `${x.type} · ${fmtMi(x.mi)} mi`, s: `${clock(x.t)} · ${mph(x.mi, x.t)} mph` };
  const name = sportOf(id)?.name || 'Session';
  if (x.log === 'sets') return { t: x.what || name, s: `${x.sets} × ${x.reps}${x.w ? ` · ${fmt(x.w)} lbs` : ''}` };
  if (x.log === 'dist') return { t: `${name} · ${fmtMi(x.mi)} mi`, s: `${clock(x.t)} · ${pace(x.mi, x.t)} /mi` };
  return { t: `${name} · ${Math.max(1, Math.round(x.t / 60))} min`, s: x.note || clock(x.t) };
}

// Week and month totals for a sport (for the cards and the calendar summary).
export function totalOf(id, items) {
  if (id === 'run' || id === 'bike') return `${fmtMi(items.reduce((a, x) => a + (+x.mi || 0), 0))} mi`;
  if (id === 'swim') return `${fmt(items.reduce((a, x) => a + swimDist(x), 0))} ${swimUnit()}`;
  if (isCustom(id)) {
    const log = sportOf(id)?.log;
    if (log === 'dist') return `${fmtMi(items.reduce((a, x) => a + (+x.mi || 0), 0))} mi`;
    if (log === 'sets') return plural(items.reduce((a, x) => a + (+x.sets || 0), 0), 'set');
    return `${fmt(items.reduce((a, x) => a + (+x.t || 0), 0) / 60)} min`;
  }
  return '';
}
