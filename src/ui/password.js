import { S } from '../data/model.js';
import { SH, ACT, cur, openSheet, closeSheet, sheetEl, okToast } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc } from '../lib/util.js';
import { app } from '../services/app.js';
import '../css/password.css';

// Forgot password: a reset link by email (live mode). Opening the link signs the person in and opens
// "Set a new password". The same sheet changes the password from Settings › Account.
export function openForgot() {
  const typed = (cur() && cur().querySelector('#li-email') || {}).value || '';
  S.ui.resetEmail = typed.trim();
  openSheet('forgotPw', 'neutral');
}
SH.forgotPw = () => `<div class="grabber"></div><div class="sh-head"><h2>Reset your password</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">Enter your account’s email. We’ll send a link that lets you choose a new password. Open it on this phone.</p>
  <label class="f-label" for="fp-email">Email</label>
  <input class="f-input" id="fp-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com" value="${esc(S.ui.resetEmail || '')}">
  <p class="msg" data-k="fp-msg" role="alert"></p>
  <button class="btn btn-accent wide" data-act="fp-send">Send reset link</button>`;
ACT['forgot-pw'] = (b, e) => { if (e) e.preventDefault(); openForgot(); };
ACT['fp-send'] = async b => {
  const sh = sheetEl(), email = sh.querySelector('#fp-email').value.trim(), msg = sh.querySelector('[data-k="fp-msg"]');
  if (!/.+@.+\..+/.test(email)) { msg.className = 'msg bad'; msg.textContent = 'Enter a valid email.'; return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>';
  const r = await app.B.resetPassword(email);
  b.disabled = false; b.textContent = 'Send reset link';
  msg.className = r.error ? 'msg bad' : 'msg ok'; msg.textContent = r.error || r.info;
};

export const openNewPassword = () => openSheet('newPw', 'neutral');
SH.newPw = () => `<div class="grabber"></div><div class="sh-head"><h2>${S.ui.recovering ? 'Set a new password' : 'Change password'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  ${S.ui.recovering ? '<p class="confirm-text">You opened a reset link. Choose a new password for your account.</p>' : ''}
  <label class="f-label" for="np-pass">New password</label>
  <div class="pw"><input class="f-input" id="np-pass" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div>
  <p class="msg" data-k="np-msg" role="alert"></p>
  <button class="btn btn-accent wide" data-act="np-save">Save password</button>`;
ACT['change-pw'] = () => { S.ui.recovering = false; openNewPassword(); };
ACT['np-save'] = async b => {
  const sh = sheetEl(), pw = sh.querySelector('#np-pass').value, msg = sh.querySelector('[data-k="np-msg"]');
  if (pw.length < 6) { msg.className = 'msg bad'; msg.textContent = 'Use at least 6 characters.'; return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>';
  const r = await app.B.setPassword(pw);
  b.disabled = false; b.textContent = 'Save password';
  if (r.error) { msg.className = 'msg bad'; msg.textContent = r.error; return; }
  S.ui.recovering = false; closeSheet(); okToast('Password saved');
};
