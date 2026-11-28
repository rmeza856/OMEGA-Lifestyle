import { S } from './model.js';
import { putRecord, deleteRecord } from './db.js';
import { scheduleSync } from './sync.js';

const LIST = { entry: 'entries', workout: 'workouts', session: 'sessions', run: 'runs', swim: 'swims', bike: 'rides', activity: 'acts', meal: 'meals' };
const SORT = {
  entries: (a, b) => a.ts - b.ts,
  workouts: (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created ?? 0) - (b.created ?? 0),
  sessions: (a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0),
  runs: (a, b) => b.date.localeCompare(a.date) || (b.ts ?? 0) - (a.ts ?? 0)
};
SORT.swims = SORT.rides = SORT.acts = SORT.runs;
SORT.meals = (a, b) => (a.created ?? 0) - (b.created ?? 0);

export async function upsert(kind, obj) {
  const { id, ...data } = obj;
  const list = S[LIST[kind]], i = list.findIndex(x => x.id === id);
  if (i >= 0) list[i] = obj; else list.push(obj);
  list.sort(SORT[LIST[kind]]);
  await putRecord(kind, id, data);
  scheduleSync();
  return obj;
}
export async function remove(kind, id) {
  const list = S[LIST[kind]], i = list.findIndex(x => x.id === id);
  if (i >= 0) list.splice(i, 1);
  await deleteRecord(id);
  scheduleSync();
}
export async function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch };
  await putRecord('settings', S.settingsId, S.settings);
  scheduleSync();
}
