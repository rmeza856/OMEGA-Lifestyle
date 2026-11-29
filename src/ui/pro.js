import { S } from '../data/model.js';
import { SH, ACT, openSheet, closeSheet, sheetEl, refresh, okToast, setLook } from './nav.js';
import { ic } from '../lib/icons.js';
import { appIcon } from '../lib/art.js';
import { app } from '../services/app.js';
import { isPro, LIMITS, effectiveLook, menuTryBack } from '../services/plan.js';
import { kvSet } from '../data/db.js';

const REASONS = {
  limit: `You’ve used today’s ${LIMITS.free.labelScans} free label and barcode scans. They reset at midnight.`,
  scans: `Free comes with ${LIMITS.free.labelScans} label or barcode scans a day. Pro has ${LIMITS.pro.labelScans}, plus AI meal photos.`,
  mealphoto: 'AI meal photos are part of Pro. Snap your plate and the most accurate AI estimates calories, protein, carbs and fat, then you pick how much you ate.',
  history: 'Free keeps the last 7 days of food and this month’s calendar.',
  workouts: 'Free holds up to 3 saved workouts.',
  sports: 'Free tracks Food plus 2 sports. Pro tracks as many as you like, and you can change them any time.',
  custom: 'Custom sports are part of Pro. Add your own, like climbing or yoga, with a weekly goal and the way you log it.',
  swap: 'On Free your 2 sports are set. Pro lets you change sports any time.',
  meals: 'Free holds 3 saved meals. Pro saves as many meals and recipes as you like.',
  recipe: 'Recipe import is part of Pro. Snap or paste a recipe and get calories and protein for one serving.',
  menu: () => { const d = menuTryBack(); return `You’ve used this week’s free “What should I order?” try.${d ? ` It comes back ${d.toLocaleDateString('en-US', { weekday: 'long' })}.` : ''} Pro can use it whenever you eat out.`; },
  theme: 'Black, Midnight and Gold themes are part of Pro.',
  export: 'Spreadsheet export and the monthly PDF report are part of Pro.',
  stats: 'Free shows your trends for the last 4 weeks. Pro adds 3 months and 1 year, so you can see a whole season.',
  default: 'Everything in OMEGA Lifestyle, with more AI scans and no ads.'
};
export function openPro(reason = 'default') { S.ui.proReason = reason; openSheet('pro', 'neutral'); }

SH.pro = () => {
  if (isPro() && (S.ui.proReason === 'limit' || S.ui.proReason === 'photo-limit')) return `<div class="grabber"></div><div class="sh-head"><h2>Daily AI limit reached</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
    <p class="confirm-text">${S.ui.proReason === 'photo-limit' ? `Pro includes ${LIMITS.pro.mealPhotos} meal photos a day (recipes and menu picks count too)` : `Pro includes ${LIMITS.pro.labelScans} label and barcode scans a day`}, and you’ve used them all. They reset at midnight. You can still type food in by hand.</p>
    <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Done</button><button class="btn btn-accent" data-act="manual">${ic('pencil', 17)}Type it in</button></div>`;
  if (isPro()) return `<div class="grabber"></div><div class="sh-head"><h2>OMEGA Pro</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
    <div class="pro-head">${appIcon(64)}<span class="plan-badge pro">${ic('check', 13, 3)}Pro is on</span><p>${S.planSource === 'code' ? 'Unlocked with a code.' : 'Thanks for supporting OMEGA Lifestyle.'} AI meal photos, every sport, your full history and no ads.</p></div>
    <button class="btn btn-quiet wide" data-act="close-sheet">Done</button>`;
  const r = S.ui.proReason || 'default';
  return `<div class="grabber"></div><div class="sh-head"><h2>OMEGA Pro</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="pro-head">${appIcon(64)}<p>${typeof REASONS[r] === 'function' ? REASONS[r]() : REASONS[r] || REASONS.default}</p></div>
  <ul class="pro-list">
    <li>${ic('check', 17, 3)}<span>AI meal photos on our most accurate AI (${LIMITS.pro.mealPhotos} a day)</span></li>
    <li>${ic('check', 17, 3)}<span>${LIMITS.pro.labelScans} label and barcode scans a day instead of ${LIMITS.free.labelScans}</span></li>
    <li>${ic('check', 17, 3)}<span>Your full food log and every calendar month</span></li>
    <li>${ic('check', 17, 3)}<span>As many saved workouts as you want</span></li>
    <li>${ic('check', 17, 3)}<span>Track any number of sports, plus your own custom ones</span></li>
    <li>${ic('check', 17, 3)}<span>Unlimited saved meals, recipe import and menu picks</span></li>
    <li>${ic('check', 17, 3)}<span>Extra themes, spreadsheet export and a monthly PDF report</span></li>
    <li>${ic('check', 17, 3)}<span>No ads</span></li>
  </ul>
  ${r === 'limit' ? `<button class="btn btn-quiet wide" data-act="manual">${ic('pencil', 17)}Type it in instead</button>` : ''}
  <div class="field-block" style="margin:0"><label class="f-label" for="pro-code">Have a code?</label>
    <div class="code-row"><input class="f-input" id="pro-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Enter your code"><button class="btn btn-accent" data-act="redeem">Redeem</button></div></div>
  <p class="msg" data-k="pro-msg"></p>
  <p class="note">Paid plans are coming. For now, Pro is unlocked with a code.</p>`;
};
const MSG = { invalid: 'That code isn’t valid. Check the spelling.', expired: 'That code has expired.', used_up: 'That code has already been used up.', error: 'Couldn’t check the code. Try again when you’re online.' };
ACT['open-pro'] = b => openPro(b.dataset.reason || 'default');
ACT.redeem = async b => {
  const sh = sheetEl(), input = sh.querySelector('#pro-code'), msg = sh.querySelector('[data-k="pro-msg"]'), code = input.value.trim();
  if (!code) { input.focus(); return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>'; msg.className = 'msg'; msg.textContent = '';
  const res = await app.B.redeem(code);
  b.disabled = false; b.textContent = 'Redeem';
  if (res !== 'ok') { msg.className = 'msg bad'; msg.textContent = MSG[res] || MSG.error; return; }
  S.plan = 'pro'; S.planSource = 'code';
  S.usage = { ...S.usage, labels: { used: (S.usage.labels || {}).used || 0, limit: LIMITS.pro.labelScans }, photos: { used: (S.usage.photos || {}).used || 0, limit: LIMITS.pro.mealPhotos } };
  kvSet('plan', { plan: 'pro', source: 'code' });
  setLook(effectiveLook()); closeSheet(); refresh(); setTimeout(() => okToast('OMEGA Pro unlocked'), 300);
};
