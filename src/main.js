// Fonts ship with the app (no request to Google Fonts): Inter for text, Archivo for numbers and titles.
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/archivo/standard.css';
import './styles.css';
import { S, DEMO_SETTINGS_ID, loadFromRecords } from './data/model.js';
import { allRecords, kvGet, kvSet, wipeLocal } from './data/db.js';
import { syncNow, setSyncListener } from './data/sync.js';
import { createBackend } from './services/backend.js';
import { app } from './services/app.js';
import { effectiveLook, freshUsage, applyUsage } from './services/plan.js';
import { mount, show, refresh, setLook, closeSheet, openSheet, sheetKind, ACT, TABS, TAB_OF, cur } from './ui/nav.js';
import './ui/food.js';
import './ui/gym.js';
import './ui/runs.js';
import './ui/train.js';
import './ui/stats.js';
import './ui/cardio.js';
import './ui/meals.js';
import './ui/cal.js';
import './ui/settings.js';
import './ui/pro.js';
import './ui/auth.js';
import { refreshScanNote } from './ui/food.js';
import { restoreSport, trainRoot, trainEntry } from './ui/train.js';
import { registerSW } from 'virtual:pwa-register';

// App updates: look for a new version each time the app is opened or comes back on screen, and switch to it
// right away unless something is in progress (an open sheet, typing, or a workout), in which case it waits for
// the next time the app is opened.
let pendingUpdate = null;
const updateIsSafe = () => !document.querySelector('.sheet-layer.open') && S.ui.screen !== 'gymActive' && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
const applyUpdate = () => { if (pendingUpdate && updateIsSafe()) { const go = pendingUpdate; pendingUpdate = null; go(true); } };
if ('serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() { pendingUpdate = updateSW; applyUpdate(); },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (pendingUpdate) applyUpdate(); else if (navigator.onLine) reg.update().catch(() => {});
      });
    }
  });
}

const root = document.getElementById('app');
mount(root);
show('boot');
app.B = createBackend(window.AVRIX_CONFIG || window.OMEGA_CONFIG || window.AMBI_CONFIG || {});
S.backendMode = app.B.mode;

// Tab bar: go to the tab's last screen, or back to the top of the current one.
// Train goes back to the last sport used (or a workout in progress).
ACT.tab = b => {
  const tab = b.dataset.tab, now = TAB_OF[S.ui.screen];
  closeSheet();
  if (tab === now) {
    const rootScreen = tab === 'train' ? trainRoot() : tab;
    if (S.ui.screen === 'gymActive' || S.ui.screen === rootScreen) { const p = cur(); if (p) p.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    show(rootScreen, S.ui.screen === 'calDay' ? 'zoomOut' : 'pop'); return;
  }
  show(tab === 'train' ? trainEntry() : S.ui.tabScreen[tab] || tab, TABS.indexOf(tab) > TABS.indexOf(now) ? 'fwd' : 'back');
};
ACT['close-sheet'] = () => closeSheet();

async function refreshPlan() {
  try {
    const p = await app.B.profile();
    if (p) { S.plan = p.plan; S.planSource = p.source; kvSet('plan', { plan: p.plan, source: p.source }); }
    const u = await app.B.usage();
    if (u && u.labels) { if (u.plan) S.plan = u.plan; S.usage = freshUsage(); applyUsage(u); }
    else S.usage = freshUsage();
  } catch (e) { console.warn('plan', e); }
}

let currentUser = null;
async function onSession(session) {
  if (!session) {
    currentUser = null; S.session = null; S.active = null;
    S.ui.authMode = 'login'; S.ui.tabScreen = { food: 'food', train: null, cal: 'cal', settings: 'settings' }; S.ui.pick = null; S.ui.cd = {};
    setLook(effectiveLook()); show('login', 'fade'); return;
  }
  S.session = session;
  if (currentUser === session.user.id) return;
  currentUser = session.user.id;
  S.email = session.user.email || '';
  S.settingsId = app.B.mode === 'live' ? session.user.id : DEMO_SETTINGS_ID;
  const owner = await kvGet('owner');
  if (owner && owner !== session.user.id) await wipeLocal();
  await kvSet('owner', session.user.id);
  const cached = await kvGet('plan'); if (cached) { S.plan = cached.plan; S.planSource = cached.source; }
  S.usage = freshUsage();
  loadFromRecords(await allRecords(), S.settingsId);
  S.active = await kvGet('active', null);
  if (app.B.mode === 'live') await Promise.race([syncNow(), new Promise(r => setTimeout(r, 4000))]);
  setLook(effectiveLook()); restoreSport();
  // New accounts pick their sports first, then set food goals.
  show(S.settings.onboarded ? 'food' : 'pickSports', 'enter');
  refreshPlan().then(() => { setLook(effectiveLook()); if (S.ui.screen === 'food') refreshScanNote(); });
}

setSyncListener(() => {
  setLook(effectiveLook());
  const p = cur(), typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (p && !sheetKind && !typing && !['login', 'pickSports', 'onboard', 'boot', 'gymActive', 'gymEdit', 'mealEdit'].includes(p.dataset.screen)) refresh();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !S.session) return;
  syncNow(); refreshPlan().then(() => { const p = cur(); if (p && p.dataset.screen === 'food' && !sheetKind) refresh(); });
});
window.addEventListener('online', () => syncNow());
setInterval(() => { if (!document.hidden) syncNow(); }, 60000);

(async () => {
  app.B.onAuth(async s => { await onSession(s); askNewPassword(); });
  const session = await app.B.init();
  await onSession(session);
  askNewPassword();
})();
// Opened from a password reset link: the person is signed in; ask for the new password once.
function askNewPassword() {
  if (!app.B.recovering || !S.session || S.ui.askedNewPw) return;
  S.ui.askedNewPw = true; S.ui.recovering = true;
  setTimeout(() => openSheet('newPw', 'neutral'), 700);
}
