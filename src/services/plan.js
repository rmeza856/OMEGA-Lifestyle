import { S } from '../data/model.js';

// What each plan gets. The AI scan limit is enforced on the server too (edge function env FREE_DAILY_SCANS).
export const LIMITS = {
  free: { scansPerDay: 3, logDays: 7, workouts: 3, ads: true },
  pro: { scansPerDay: 100, logDays: Infinity, workouts: Infinity, ads: false }
};
export const isPro = () => S.plan === 'pro';
export const limits = () => LIMITS[isPro() ? 'pro' : 'free'];
export const scansLeft = () => Math.max(0, (S.usage.limit ?? limits().scansPerDay) - (S.usage.used ?? 0));
