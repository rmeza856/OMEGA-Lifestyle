import { S } from '../data/model.js';

// What each plan gets. The AI scan limit is enforced on the server too (edge function env FREE_DAILY_SCANS).
// sports = how many sports can be tracked besides Food (Food is always on).
export const LIMITS = {
  free: { scansPerDay: 3, logDays: 7, workouts: 3, sports: 2, customSports: false, ads: true },
  pro: { scansPerDay: 100, logDays: Infinity, workouts: Infinity, sports: Infinity, customSports: true, ads: false }
};
// Owner's decision: may a Free user swap one of their 2 sports for another later (minus one, then plus
// another)? Recommended yes, so people can try a different sport without paying. Set false to lock the
// picks after the first-run sport picker; Pro can always change.
export const FREE_CAN_SWAP = true;

export const isPro = () => S.plan === 'pro';
export const limits = () => LIMITS[isPro() ? 'pro' : 'free'];
export const scansLeft = () => Math.max(0, (S.usage.limit ?? limits().scansPerDay) - (S.usage.used ?? 0));

// Sport limits. `count` is how many sports are tracked now.
export const canAddSport = count => count < limits().sports;
export const canRemoveSport = () => isPro() || FREE_CAN_SWAP || !S.settings.onboarded;
export const canCustomSports = () => limits().customSports;
