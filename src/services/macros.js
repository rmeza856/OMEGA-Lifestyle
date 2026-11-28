import { app } from './app.js';
import { applyUsage, labelsLeft } from './plan.js';

// Fills in the boxes someone left blank (calories, protein, carbs, fat):
//  - one blank: worked out from the other three (4 kcal per gram of protein or carbs, 9 per gram of fat), free;
//  - two or more: estimated from the food's name by the cheap AI, keeping every number that was typed
//    (uses 1 label scan).
// vals: { kcal, p, c, f } with null for a blank box. Returns { vals, how, filled } where how is
// 'math', 'ai', null (nothing blank), 'noname', 'noscans' or 'failed' (blanks become 0 in the last three).
export const MACRO_KEYS = ['kcal', 'p', 'c', 'f'];
const NAMES = { kcal: 'calories', p: 'protein', c: 'carbs', f: 'fat' };
const round = v => Math.max(0, Math.round(Number(v) || 0));
const zeros = vals => Object.fromEntries(MACRO_KEYS.map(k => [k, round(vals[k])]));

export function fromMath(vals, k) {
  const v = { ...vals };
  if (k === 'kcal') v.kcal = 4 * v.p + 4 * v.c + 9 * v.f;
  else if (k === 'f') v.f = (v.kcal - 4 * v.p - 4 * v.c) / 9;
  else if (k === 'c') v.c = (v.kcal - 4 * v.p - 9 * v.f) / 4;
  else v.p = (v.kcal - 4 * v.c - 9 * v.f) / 4;
  return zeros(v);
}

export async function completeMacros(vals, name) {
  const blanks = MACRO_KEYS.filter(k => vals[k] == null);
  if (!blanks.length) return { vals: zeros(vals), how: null, filled: [] };
  if (blanks.length === 1) return { vals: fromMath(vals, blanks[0]), how: 'math', filled: blanks };
  if (!name) return { vals: zeros(vals), how: 'noname', filled: [] };
  if (labelsLeft() <= 0) return { vals: zeros(vals), how: 'noscans', filled: [] };
  const known = Object.fromEntries(MACRO_KEYS.filter(k => vals[k] != null).map(k => [k, round(vals[k])]));
  const r = await app.B.aiText({ text: name, known });
  applyUsage(r);
  if (!r || r.error || !r.result) return { vals: zeros(vals), how: r && r.error === 'limit' ? 'noscans' : 'failed', filled: [], error: r && r.error };
  const est = { kcal: r.result.calories, p: r.result.protein_g, c: r.result.carbs_g, f: r.result.fat_g };
  const out = Object.fromEntries(MACRO_KEYS.map(k => [k, round(vals[k] != null ? vals[k] : est[k])]));
  return { vals: out, how: 'ai', filled: blanks, demo: !!r.demo };
}

// "Carbs and fat estimated from the name", "Fat worked out from the other numbers"
export function filledNote(res) {
  if (!res || !res.filled.length) return '';
  const words = res.filled.map(k => NAMES[k]), list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
  const cap = list[0].toUpperCase() + list.slice(1);
  return res.how === 'math' ? `${cap} worked out from the other numbers` : `${cap} estimated from the name${res.demo ? ' (sample)' : ''}`;
}
