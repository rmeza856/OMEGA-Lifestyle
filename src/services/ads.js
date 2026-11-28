import { isPro } from './plan.js';
import { appIcon } from '../lib/art.js';
import { ic } from '../lib/icons.js';

// Ad slots for the free plan. Every placement in the app goes through adSlot(), so adding a real
// ad network later (for example AdMob once OMEGA is in the App Store) means changing this file only.
export const ADS = { provider: 'house' };

export function adSlot(placement) {
  if (isPro()) return '';
  if (ADS.provider === 'house') {
    return `<button class="ad-slot" data-act="open-pro" data-ad="${placement}">${appIcon(40)}<span><b>OMEGA Pro</b><small>Unlimited AI scans, full history, no ads</small></span><span class="ad-tag">Ad</span></button>`;
  }
  return `<div class="ad-slot" data-ad="${placement}">${ic('info', 18)}</div>`;
}
