import { S, DEFAULT_SETTINGS } from '../data/model.js';
import { saveSettings } from '../data/actions.js';
import { R, ACT, INP, cur, show, okToast } from './nav.js';
import { ic } from '../lib/icons.js';
import { appIcon, avrixArt, wordmark } from '../lib/art.js';
import { num, fmt } from '../lib/util.js';
import { app } from '../services/app.js';
import './password.js';

// The date of the legal pages a new account agrees to; stored in settings.consent with the time.
const LEGAL_VERSION = '2026-11-29';
const legalLink = (f, t) => `<a href="legal/${f}" target="_blank" rel="noopener">${t}</a>`;
R.boot = () => `<div class="boot">${appIcon(72)}</div>`;
R.login = () => {
  const signup = S.ui.authMode === 'signup';
  return `<div class="login">${avrixArt()}
    <div class="auth-brand"><h1 aria-label="AVRIX">${wordmark()}</h1><p class="tagline"><span><b>A</b>thletics · <b>V</b>itality · <b>R</b>ecovery</span> <span><b>I</b>ntake · E<b>x</b>cellence</span></p></div>
    <form class="auth-form" novalidate data-k="auth-form">
      <label class="f-label" for="li-email">Email</label>
      <input class="f-input" id="li-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com">
      <label class="f-label" for="li-pass">Password</label>
      <div class="pw"><input class="f-input" id="li-pass" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="${signup ? 'At least 6 characters' : 'Your password'}"><button type="button" class="pw-eye" data-act="pw-eye" aria-label="Show password">${ic('eye', 19, 2)}</button></div>
      ${signup ? `<label class="consent"><input type="checkbox" id="li-consent"><span>I agree to the ${legalLink('terms.html', 'Terms of Use')} and ${legalLink('privacy.html', 'Privacy Policy')}, and to AVRIX keeping my food and training data to run the app (${legalLink('health-data.html', 'Health data notice')}).</span></label>` : ''}
      ${signup ? '' : '<button type="button" class="forgot" data-act="forgot-pw">Forgot password?</button>'}
      <button type="submit" class="btn btn-accent wide" data-act="auth-submit">${signup ? 'Create account' : 'Log in'}</button>
      <p class="msg" data-k="auth-msg" role="alert"></p>
    </form>
    <p class="auth-legal">${legalLink('privacy.html', 'Privacy')} · ${legalLink('terms.html', 'Terms')}</p>
    <p class="auth-foot">${signup ? 'Have an account? <button class="auth-link" data-act="auth-mode" data-m="login">Log in</button>' : 'New here? <button class="auth-link" data-act="auth-mode" data-m="signup">Create an account</button>'}${app.B && app.B.mode === 'demo' ? '<br><span class="demo-tag" style="margin-top:10px">Demo mode · nothing leaves this phone</span>' : ''}</p>
  </div>`;
};
ACT['auth-mode'] = b => { S.ui.authMode = b.dataset.m; const p = cur(); p.innerHTML = R.login(); };
ACT['pw-eye'] = b => { const inp = cur().querySelector('#li-pass'), showIt = inp.type === 'password'; inp.type = showIt ? 'text' : 'password'; b.innerHTML = ic(showIt ? 'eyeoff' : 'eye', 19, 2); b.setAttribute('aria-label', showIt ? 'Hide password' : 'Show password'); };
ACT['auth-submit'] = async (b, e) => {
  e.preventDefault();
  const p = cur(), email = p.querySelector('#li-email').value.trim(), pw = p.querySelector('#li-pass').value, msg = p.querySelector('[data-k="auth-msg"]');
  if (!email || !pw) { msg.className = 'msg bad'; msg.textContent = 'Enter your email and password.'; return; }
  const consent = p.querySelector('#li-consent');
  if (S.ui.authMode === 'signup' && consent && !consent.checked) { msg.className = 'msg bad'; msg.textContent = 'Please tick the box to agree before creating an account.'; return; }
  if (S.ui.authMode === 'signup') { try { localStorage.setItem('omega.consent', JSON.stringify({ at: new Date().toISOString(), version: LEGAL_VERSION })); } catch { /* private mode */ } }
  const label = b.textContent; b.disabled = true; b.innerHTML = '<span class="spin"></span>'; msg.textContent = '';
  const res = S.ui.authMode === 'signup' ? await app.B.signUp(email, pw) : await app.B.signIn(email, pw);
  if (!cur() || cur().dataset.screen !== 'login') return;
  b.disabled = false; b.textContent = label;
  if (res.error) { msg.className = 'msg bad'; msg.textContent = res.error; }
  else if (res.info) { msg.className = 'msg ok'; msg.textContent = res.info; S.ui.authMode = 'login'; }
};

// First run: set goals once.
R.onboard = () => {
  const g = S.settings;
  return `<div class="onboard">
    <div class="ob-head">${appIcon(52)}<h1>Set your goals</h1><p>You can change any of these later in Settings.</p></div>
    <div class="ob-grid">
      <label class="ob-f"><span>Maintenance kcal</span><input id="ob-maint" data-in="ob-maint" inputmode="numeric" value="${g.maint}"></label>
      <label class="ob-f"><span>Protein g</span><input id="ob-p" inputmode="numeric" value="${g.protein}"></label>
      <label class="ob-f"><span>Cut kcal</span><input id="ob-cut" data-in="ob-touch" inputmode="numeric" value="${g.cut}"></label>
      <label class="ob-f"><span>Bulk kcal</span><input id="ob-bulk" data-in="ob-touch" inputmode="numeric" value="${g.bulk}"></label>
      <label class="ob-f"><span>Carbs g (optional)</span><input id="ob-c" inputmode="numeric" placeholder="None" value="${g.carbs ?? ''}"></label>
      <label class="ob-f"><span>Fat g (optional)</span><input id="ob-f" inputmode="numeric" placeholder="None" value="${g.fat ?? ''}"></label>
    </div>
    <div><p class="f-label" style="margin-bottom:8px">Right now I’m…</p><div class="modes" role="radiogroup" aria-label="Goal">${[['maint', 'Maintaining'], ['cut', 'Cutting'], ['bulk', 'Bulking']].map(([m, l]) => `<button role="radio" aria-checked="${g.mode === m}" class="${g.mode === m ? 'on' : ''}" data-act="ob-mode" data-m="${m}">${l}</button>`).join('')}</div></div>
    <button class="btn btn-accent wide" data-act="ob-done">Start using AVRIX</button>
    <p class="note">Cut and bulk start 500 below and 300 above maintenance. Type your own numbers if you like.</p>
  </div>`;
};
let touched = { cut: false, bulk: false };
INP['ob-touch'] = t => { touched[t.id === 'ob-cut' ? 'cut' : 'bulk'] = true; };
INP['ob-maint'] = t => {
  const m = num(t.value, 0); if (!(m > 0)) return; const p = cur();
  if (!touched.cut) p.querySelector('#ob-cut').value = Math.max(0, m - 500);
  if (!touched.bulk) p.querySelector('#ob-bulk').value = m + 300;
};
ACT['ob-mode'] = b => { cur().querySelectorAll('.modes button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); };
ACT['ob-done'] = async () => {
  const p = cur(), v = id => p.querySelector(id).value.trim();
  const maint = Math.round(num(v('#ob-maint'), DEFAULT_SETTINGS.maint));
  const mode = (p.querySelector('.modes .on') || {}).dataset?.m || 'maint';
  let consent = null; try { consent = JSON.parse(localStorage.getItem('omega.consent') || 'null'); } catch { /* ignore */ }
  await saveSettings({ consent: consent || S.settings.consent || null, maint, cut: Math.round(num(v('#ob-cut'), maint - 500)), bulk: Math.round(num(v('#ob-bulk'), maint + 300)), protein: Math.round(num(v('#ob-p'), DEFAULT_SETTINGS.protein)), carbs: v('#ob-c') ? Math.round(num(v('#ob-c'))) : null, fat: v('#ob-f') ? Math.round(num(v('#ob-f'))) : null, mode, onboarded: true });
  touched = { cut: false, bulk: false };
  show('food', 'enter');
  setTimeout(() => okToast(`Goals saved · ${fmt(mode === 'cut' ? S.settings.cut : mode === 'bulk' ? S.settings.bulk : maint)} kcal a day`), 500);
};
