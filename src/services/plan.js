import { S } from '../data/model.js';

// What each plan gets. Two daily AI counters, also enforced on the server (edge function env vars):
//  - labelScans: barcode scans, nutrition-label photos (cheap AI) and "fill in from the name"
//    (FREE_LABEL_SCANS, PRO_LABEL_SCANS).
//  - mealPhotos: AI meal photos, recipe import and "What should I order?" on the most accurate AI (PRO_MEAL_PHOTOS).
//    Pro only; Free gets one menu try a week that doesn't count.
// sports = how many sports can be tracked besides Food (Food is always on). meals = saved meals.
export const LIMITS = {
  free: { labelScans: 3, mealPhotos: 0, logDays: 7, workouts: 3, sports: 2, customSports: false, ads: true, meals: 3, menuPerWeek: 1, recipes: false, themes: false, exports: false },
  pro: { labelScans: 50, mealPhotos: 20, logDays: Infinity, workouts: Infinity, sports: Infinity, customSports: true, ads: false, meals: Infinity, menuPerWeek: Infinity, recipes: true, themes: true, exports: true }
};
// Themes: Night and Day for everyone; the rest are Pro. A Pro theme falls back to Night on Free.
export const THEMES = [['night', 'Night'], ['day', 'Day'], ['black', 'Black'], ['midnight', 'Midnight'], ['gold', 'Gold']];
export const PRO_THEMES = ['black', 'midnight', 'gold'];
// May a Free user swap one of their 2 sports for another later (minus one, then plus another)?
// The owner chose yes, so people can try a different sport without paying. Set false to lock the
// picks after the first-run sport picker; Pro can always change.
export const FREE_CAN_SWAP = true;

export const isPro = () => S.plan === 'pro';
export const limits = () => LIMITS[isPro() ? 'pro' : 'free'];
// S.usage = { labels: { used, limit }, photos: { used, limit }, menuLast }
const left = (pool, fallback) => { const u = S.usage[pool] || {}; return Math.max(0, (u.limit ?? fallback) - (u.used ?? 0)); };
export const labelsLeft = () => left('labels', limits().labelScans);
export const photosLeft = () => left('photos', limits().mealPhotos);
export const freshUsage = () => ({ labels: { used: 0, limit: limits().labelScans }, photos: { used: 0, limit: limits().mealPhotos }, menuLast: null });
// Copies the counters from a server (or demo) answer.
export function applyUsage(r) {
  if (!r) return;
  if (r.labels) S.usage.labels = r.labels;
  if (r.photos) S.usage.photos = r.photos;
  if (r.menu_last !== undefined) S.usage.menuLast = r.menu_last;
}

// Sport limits. `count` is how many sports are tracked now.
export const canAddSport = count => count < limits().sports;
export const canRemoveSport = () => isPro() || FREE_CAN_SWAP || !S.settings.onboarded;
export const canCustomSports = () => limits().customSports;
export const effectiveLook = () => { const l = S.settings.look || 'night'; return PRO_THEMES.includes(l) && !isPro() ? 'night' : l; };
// The free weekly menu try: available if none was used in the last 7 days. Returns the date it comes back, or null.
export const WEEK_MS = 7 * 86400000;
export function menuTryBack() {
  if (isPro()) return null;
  const last = Date.parse(S.usage.menuLast || '') || 0;
  return Date.now() - last < WEEK_MS ? new Date(last + WEEK_MS) : null;
}
