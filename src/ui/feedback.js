import { S } from '../data/model.js';
import { SH, ACT, openSheet, closeSheet, sheetEl, renderSheet, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc } from '../lib/util.js';
import { app } from '../services/app.js';
import '../css/feedback.css';

// Reports of wrong AI estimates (from a scan result) and messages to support (Settings › Help). In live mode
// they're saved to the Supabase "feedback" table (migration 0005) for the owner to read; the photo isn't sent,
// only what the AI answered. SUPPORT_EMAIL is shown so people can also write directly.
export const SUPPORT_EMAIL = ''; // not created yet; the 'Or email' line stays hidden until this has an address
const REASONS = [['food', 'Wrong food'], ['portion', 'Portion off'], ['numbers', 'Numbers off'], ['other', 'Something else']];

// The report button under an AI result. Call with the scan state (S.ai).
export const reportLink = () => `<button class="report-link" data-act="report-est">Wrong estimate? Tell us</button>`;
ACT['report-est'] = () => {
  const a = S.ai; if (!a || !a.res) return;
  const r = a.res;
  S.ui.fb = { kind: 'estimate', reason: null, back: 'photo', data: { mode: a.mode, kind: r.kind, source: r.source || 'ai', name: r.name, description: r.description, items: r.items || null, calories: r.calories, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, serving_size: r.serving_size || '', demo: !!a.demo, note: a.note || '' } };
  openSheet('feedback', 'food');
};
ACT['contact-support'] = () => { S.ui.fb = { kind: 'support', reason: null, back: null, data: null }; openSheet('feedback', 'neutral'); };
SH.feedback = () => {
  const f = S.ui.fb || {}, est = f.kind === 'estimate';
  return `<div class="grabber"></div><div class="sh-head"><h2>${est ? 'What looks wrong?' : 'Contact support'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  ${est ? `<p class="confirm-text">Thanks for helping the estimates get better. We’ll see “${esc(f.data.name || 'this scan')}” and its numbers, not your photo.</p>
  <div class="opts" style="--n:2">${REASONS.map(([k, l]) => `<button class="chip${f.reason === k ? ' on' : ''}" data-act="fb-reason" data-r="${k}">${l}</button>`).join('')}</div>` : `<p class="confirm-text">A question, a problem, or an idea? Write it here and we’ll answer by email.</p>`}
  <textarea class="fb-text" id="fb-text" maxlength="2000" placeholder="${est ? 'What should it have said? (optional)' : 'Your message'}"></textarea>
  <p class="msg" data-k="fb-msg" role="alert"></p>
  <button class="btn btn-accent wide" data-act="fb-send">Send</button>
  ${SUPPORT_EMAIL.includes('@') ? `<p class="fb-mail">Or email <b>${esc(SUPPORT_EMAIL)}</b></p>` : ''}`;
};
ACT['fb-reason'] = b => {
  const t = sheetEl().querySelector('#fb-text'), keep = t ? t.value : '';
  S.ui.fb.reason = b.dataset.r; renderSheet();
  const t2 = sheetEl().querySelector('#fb-text'); if (t2) t2.value = keep;
};
ACT['fb-send'] = async b => {
  const f = S.ui.fb, sh = sheetEl(), message = sh.querySelector('#fb-text').value.trim(), msg = sh.querySelector('[data-k="fb-msg"]');
  if (f.kind === 'support' && !message) { msg.className = 'msg bad'; msg.textContent = 'Write a message first.'; return; }
  if (f.kind === 'estimate' && !f.reason && !message) { msg.className = 'msg bad'; msg.textContent = 'Pick what looks wrong, or write a note.'; return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>';
  const r = await app.B.sendFeedback({ kind: f.kind, reason: f.reason, message, data: f.data });
  b.disabled = false; b.textContent = 'Send';
  if (r && r.error) { msg.className = 'msg bad'; msg.textContent = r.error; return; }
  closeSheet();
  if (f.back === 'photo' && S.ai && S.ai.res) setTimeout(() => openSheet('photo', 'food'), 380);
  okToast(f.kind === 'estimate' ? 'Thanks, report sent' : 'Message sent. We’ll reply by email');
};
