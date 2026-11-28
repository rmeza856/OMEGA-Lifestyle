import { addDays, fromKey, todayKey, weekKeys, key, fmt } from '../lib/util.js';

export const DEMO_SETTINGS_ID = '00000000-0000-4000-8000-00000000a0b1';
export const DEFAULT_SETTINGS = {
  look: 'night', mode: 'maint', maint: 2400, cut: 1900, bulk: 2700, protein: 180, carbs: null, fat: null,
  kWin: 150, cWin: 25, fWin: 10, lifts: 3, runs: 2, swims: 2, rides: 2,
  runTypes: ['Easy', 'Long run', 'Fartlek', 'Tempo', 'Intervals', 'Race'],
  swimTypes: ['Freestyle', 'Mixed', 'Drills', 'Open water'],
  bikeTypes: ['Road', 'Indoor', 'Mountain', 'Commute'],
  swimUnit: 'yd',
  // Tracked sports, in the order they appear in Train. Food is always on and isn't listed.
  // Built-in ids: lift, run, swim, bike. Custom sports (Pro) live in customSports and use their own ids.
  sports: ['lift', 'run'], customSports: [],
  onboarded: false
};

// In-memory copy of everything on the device. Screens read from here; writes go through actions.js.
export const S = {
  backendMode: 'demo', session: null, email: '', plan: 'free', planSource: null,
  usage: { labels: { used: 0, limit: 3 }, photos: { used: 0, limit: 0 }, menuLast: null },
  settings: { ...DEFAULT_SETTINGS }, settingsId: DEMO_SETTINGS_ID,
  entries: [], workouts: [], sessions: [], runs: [], swims: [], rides: [], acts: [], meals: [],
  active: null,
  ui: { screen: 'boot', tabScreen: { food: 'food', train: null, cal: 'cal', settings: 'settings' }, sport: 'lift', customId: null, selecting: false, selEntries: [], mealPortion: 1, foodView: 'today', cal: null, goalMenu: false, setMenu: false, editId: null, builder: null, authMode: 'login', runForm: null }
};

export function loadFromRecords(recs, settingsId) {
  const live = recs.filter(r => !r.deleted);
  const of = k => live.filter(r => r.kind === k).map(r => ({ id: r.id, ...r.data }));
  S.entries = of('entry').sort((a, b) => a.ts - b.ts);
  S.workouts = of('workout').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created ?? 0) - (b.created ?? 0));
  S.sessions = of('session').sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0));
  const newest = (a, b) => b.date.localeCompare(a.date) || (b.ts ?? 0) - (a.ts ?? 0);
  S.runs = of('run').sort(newest);
  S.swims = of('swim').sort(newest);
  S.rides = of('bike').sort(newest);
  S.acts = of('activity').sort(newest);
  S.meals = of('meal').sort((a, b) => (a.created ?? 0) - (b.created ?? 0));
  const st = live.find(r => r.kind === 'settings' && r.id === settingsId) || live.find(r => r.kind === 'settings');
  S.settings = { ...DEFAULT_SETTINGS, ...(st ? st.data : {}) };
  if (st) S.settingsId = st.id;
}

// ----- goals -----
export const MODE = { maint: { name: 'Maintenance', short: 'Maintenance', ic: 'equal' }, cut: { name: 'Cut', short: 'Cut', ic: 'down2' }, bulk: { name: 'Bulk', short: 'Bulk', ic: 'up' } };
export const targetOf = (g = S.settings, m = g.mode) => Number(m === 'cut' ? g.cut : m === 'bulk' ? g.bulk : g.maint) || 0;
export const ruleShort = (g = S.settings) => g.mode === 'cut' ? 'At or under counts' : g.mode === 'bulk' ? 'At or over counts' : `±${g.kWin} counts as a hit`;
export const ruleLong = (g, m) => m === 'cut' ? `Stay at or under ${fmt(targetOf(g, m))}` : m === 'bulk' ? `Reach at least ${fmt(targetOf(g, m))}` : `Land within ${g.kWin} of ${fmt(targetOf(g, m))}`;

export function foodStatus(t, g = S.settings) {
  const mode = g.mode || 'maint', target = targetOf(g), dk = t.kcal - target;
  const kOK = mode === 'cut' ? dk <= 0 : mode === 'bulk' ? dk >= 0 : Math.abs(dk) <= g.kWin;
  const pOK = !g.protein || t.p >= g.protein;
  const cOK = !g.carbs || Math.abs(t.c - g.carbs) <= g.cWin;
  const fOK = !g.fat || Math.abs((t.f || 0) - g.fat) <= (g.fWin ?? 10);
  const parts = [];
  if (!kOK) parts.push(dk > 0 ? `${fmt(dk)} kcal over` : `${fmt(-dk)} kcal ${mode === 'bulk' ? 'short' : 'under'}`);
  if (!pOK) parts.push(`${fmt(g.protein - t.p)} g protein short`);
  if (kOK && pOK && !cOK) parts.push(t.c > g.carbs ? `${fmt(t.c - g.carbs)} g carbs over` : `${fmt(g.carbs - t.c)} g carbs under`);
  if (kOK && pOK && !fOK) parts.push((t.f || 0) > g.fat ? `${fmt((t.f || 0) - g.fat)} g fat over` : `${fmt(g.fat - (t.f || 0))} g fat under`);
  return { hit: kOK && pOK && cOK && fOK, reason: parts.join(', ') };
}

// ----- derived data -----
export const entriesOn = k => S.entries.filter(e => e.date === k);
export function totalsOn(k) { return entriesOn(k).reduce((a, e) => ({ kcal: a.kcal + (+e.kcal || 0), p: a.p + (+e.p || 0), c: a.c + (+e.c || 0), f: a.f + (+e.f || 0), n: a.n + 1 }), { kcal: 0, p: 0, c: 0, f: 0, n: 0 }); }
export const sessionsOn = k => S.sessions.filter(s => s.date === k);
export const runsOn = k => S.runs.filter(r => r.date === k);
export function dayInfo(k) {
  const t = totalsOn(k);
  return { future: k > todayKey(), food: t.n ? t : null, lifts: sessionsOn(k), runs: runsOn(k) };
}
export function weekCounts(k) {
  const keys = weekKeys(k); let lifts = 0, runs = 0, mi = 0;
  for (const d of keys) { lifts += sessionsOn(d).length ? 1 : 0; const r = runsOn(d); runs += r.length; mi += r.reduce((a, x) => a + (+x.mi || 0), 0); }
  return { keys, lifts, runs, mi };
}
export function loggedDays() { return [...new Set(S.entries.map(e => e.date))].sort().reverse(); }
export function recents(limit = 6) {
  const seen = new Set(), out = [];
  for (let i = S.entries.length - 1; i >= 0 && out.length < limit; i--) {
    const e = S.entries[i], k = e.name.trim().toLowerCase();
    if (!k || seen.has(k)) continue; seen.add(k); out.push(e);
  }
  return out;
}
export function lastSessionFor(workoutId) {
  for (let i = S.sessions.length - 1; i >= 0; i--) if (S.sessions[i].workoutId === workoutId) return S.sessions[i];
  return null;
}
export const setCount = w => (w.ex || []).reduce((a, e) => a + (+e.s || 0), 0);
export function monthTotals(y, m) {
  const n = new Date(y, m + 1, 0).getDate(), today = todayKey(); let fh = 0, fd = 0, L = 0, R = 0, mi = 0;
  for (let d = 1; d <= n; d++) {
    const k = key(y, m, d); if (k > today) break;
    const inf = dayInfo(k);
    if (inf.food && k !== today) { fd++; if (foodStatus(inf.food).hit) fh++; }
    if (inf.lifts.length) L++; R += inf.runs.length; mi += inf.runs.reduce((a, x) => a + (+x.mi || 0), 0);
  }
  return { fh, fd, L, R, mi };
}
export const daysAgo = k => Math.round((fromKey(todayKey()) - fromKey(k)) / 86400000);
export { addDays };

export const STARTER_WORKOUTS = [
  { name: 'Back', ex: [{ n: 'Lat Pulldown', s: 3, lo: 8, hi: 12 }, { n: 'Barbell Row', s: 4, lo: 6, hi: 8 }, { n: 'Seated Cable Row', s: 3, lo: 10, hi: 12 }, { n: 'Face Pull', s: 3, lo: 12, hi: 15 }, { n: 'Hammer Curl', s: 3, lo: 10, hi: 12 }] },
  { name: 'Chest & Triceps', ex: [{ n: 'Bench Press', s: 4, lo: 5, hi: 8 }, { n: 'Incline DB Press', s: 3, lo: 8, hi: 10 }, { n: 'Cable Fly', s: 3, lo: 12, hi: 15 }, { n: 'Triceps Pushdown', s: 3, lo: 10, hi: 12 }, { n: 'Overhead Extension', s: 3, lo: 10, hi: 12 }] },
  { name: 'Legs', ex: [{ n: 'Back Squat', s: 4, lo: 5, hi: 8 }, { n: 'Romanian Deadlift', s: 3, lo: 8, hi: 10 }, { n: 'Leg Press', s: 3, lo: 10, hi: 12 }, { n: 'Leg Curl', s: 3, lo: 10, hi: 12 }, { n: 'Calf Raise', s: 4, lo: 12, hi: 15 }] }
];
