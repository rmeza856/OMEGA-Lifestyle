import { S } from '../data/model.js';

// What each plan gets. The AI scan limits are enforced on the server too (edge function env FREE_DAILY_SCANS
// and PRO_DAILY_SCANS). Free scans use a cheaper AI model than Pro (FREE_AI_MODEL, see the edge function).
// sports = how many sports can be tracked besides Food (Food is always on).
export const LIMITS = {
// meals = saved meals. menuPerWeek = "What should I order?" tries (Free gets 1 a week, which doesn't use a
// daily scan; on Pro each use counts as 1 scan). recipes, themes and exports are Pro only.
  free: { scansPerDay: 3, logDays: 7, workouts: 3, sports: 2, customSports: false, ads: true, meals: 3, menuPerWeek: 1, recipes: false, themes: false, exports: false },
  pro: { scansPerDay: 30, logDays: Infinity, workouts: Infinity, sports: Infinity, customSports: true, ads: false, meals: Infinity, menuPerWeek: Infinity, recipes: true, themes: true, exports: true }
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
export const scansLeft = () => Math.max(0, (S.usage.limit ?? limits().scansPerDay) - (S.usage.used ?? 0));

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
