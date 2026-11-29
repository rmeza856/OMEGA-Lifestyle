import { createClient } from '@supabase/supabase-js';
import { tz, todayKey } from '../lib/util.js';
import { lookupBarcode } from './foodfacts.js';

// One interface, two implementations:
//  - live: Supabase (accounts, sync, promo codes, AI through the "avrix" edge function)
//  - demo: everything on this device, sample AI answers. Used when config.js is blank.
export function createBackend(cfg = {}) {
  return cfg.supabaseUrl && cfg.supabaseAnonKey ? live(cfg) : demo();
}

const DEMO_CODES = ['AVRIX-DEMO', 'OMEGA-DEMO']; // the old code still works in the demo
// Daily limits, the same as the edge function's defaults: label scans (barcodes, label photos, typed fill-ins)
// and meal photos (meal photos, recipes, menu picks; Pro only).
const LIM = { free: { labels: 3, photos: 0 }, pro: { labels: 50, photos: 20 } };

function demo() {
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
  let listener = () => {};
  const plan = () => ls.get('omega.demo.plan', 'free');
  const day = () => { const u = ls.get('omega.demo.usage', {}); return u.day === todayKey() ? u : { day: todayKey(), labels: 0, photos: 0 }; };
  const counts = () => { const d = day(), l = LIM[plan()]; return { plan: plan(), labels: { used: d.labels || 0, limit: l.labels }, photos: { used: d.photos || 0, limit: l.photos } }; };
  const full = pool => { const c = counts()[pool]; return c.used >= c.limit; };
  const spend = pool => { const d = day(); d[pool] = (d[pool] || 0) + 1; ls.set('omega.demo.usage', d); };
  const out = extra => ({ ...counts(), menu_last: ls.get('omega.demo.menu', null), ...extra });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  return {
    mode: 'demo',
    async init() { return ls.get('omega.demo.session', null); },
    onAuth(cb) { listener = cb; },
    async signIn(email, password) {
      if (!/.+@.+\..+/.test(email)) return { error: 'Enter a valid email.' };
      if (String(password).length < 6) return { error: 'Use at least 6 characters for the password.' };
      const s = { user: { id: 'demo-user', email } }; ls.set('omega.demo.session', s); listener(s); return { session: s };
    },
    async signUp(email, password) { return this.signIn(email, password); },
    async signOut() { ls.set('omega.demo.session', null); listener(null); },
    // Demo mode sends no email; the flow is shown so it can be tried.
    async resetPassword() { await wait(600); return { info: 'Demo mode: no email is sent. Once accounts are connected, a reset link goes to this address.' }; },
    async setPassword() { await wait(400); return { ok: true }; },
    recovering: false,
    // Demo mode keeps reports on this phone (omega.demo.feedback) so the flow can be tried.
    async sendFeedback(f) { await wait(500); const list = ls.get('omega.demo.feedback', []); list.push({ ...f, at: new Date().toISOString() }); ls.set('omega.demo.feedback', list.slice(-20)); return { ok: true }; },
    async profile() { return { plan: plan(), source: plan() === 'pro' ? 'code' : null }; },
    async redeem(code) { await wait(500); if (!DEMO_CODES.includes(String(code).trim().toUpperCase())) return 'invalid'; ls.set('omega.demo.plan', 'pro'); return 'ok'; },
    async usage() { return out(); },
    // AI meal photo (Pro only, the most accurate model).
    async aiPhoto({ note }) {
      if (plan() !== 'pro') return { error: 'pro_only' };
      if (full('photos')) return out({ error: 'limit', pool: 'photos' });
      await wait(1600); spend('photos');
      const meal = {
        kind: 'meal', name: 'Chicken, rice & broccoli', description: 'About 6 oz grilled chicken, 1 cup white rice, 1 cup broccoli and sweet chili sauce', serving_size: '', servings_per_container: 0,
        items: [
          { name: 'Grilled chicken breast', amount: 'about 6 oz', calories: 240, protein_g: 46, carbs_g: 0, fat_g: 6 },
          { name: 'White rice', amount: 'about 1 cup', calories: 205, protein_g: 4, carbs_g: 45, fat_g: 0 },
          { name: 'Broccoli', amount: 'about 1 cup', calories: 30, protein_g: 2, carbs_g: 6, fat_g: 0 },
          { name: 'Sweet chili sauce', amount: 'about 2 tbsp', calories: 65, protein_g: 0, carbs_g: 17, fat_g: 0 },
          { name: 'Cooking oil', amount: 'about 2½ tsp', calories: 100, protein_g: 0, carbs_g: 0, fat_g: 12 }
        ],
        check: 'Was the chicken cooked in oil or butter, and about how much?',
        calories: 640, protein_g: 52, carbs_g: 68, fat_g: 18
      };
      return out({ result: meal, demo: true });
    },
    // Nutrition label photo, read by the cheap model. Sample answer in demo mode.
    async aiLabel() {
      if (full('labels')) return out({ error: 'limit', pool: 'labels' });
      await wait(1300); spend('labels');
      const label = { kind: 'label', name: 'Honey almond granola', description: 'Read from the label', serving_size: '2/3 cup (55g)', servings_per_container: 6, calories: 240, protein_g: 12, carbs_g: 32, fat_g: 7 };
      return out({ result: label, demo: true });
    },
    // Barcode lookup in Open Food Facts (real data, even in demo mode). Only found products count as a scan.
    async barcode({ code }) {
      if (full('labels')) return out({ error: 'limit', pool: 'labels' });
      const r = await lookupBarcode(code);
      if (r === 'offline') return { error: 'offline' };
      if (!r) return out({ error: 'not_found', code });
      spend('labels'); return out({ result: r });
    },
    // "Fill in the blanks from the name". `known` holds the numbers the person typed; they're kept, and the
    // rest is estimated so the calories still add up (4 kcal per gram of protein and carbs, 9 per gram of fat).
    async aiText({ text, known = {} }) {
      if (full('labels')) return out({ error: 'limit', pool: 'labels' });
      await wait(900); spend('labels');
      const t = text.toLowerCase();
      const table = [[/shake|whey/, 240, 33, 15, 5], [/sandwich|sub/, 430, 32, 45, 13], [/burrito|bowl/, 720, 48, 80, 22], [/salad/, 380, 28, 18, 22], [/pizza/, 570, 24, 64, 24], [/egg/, 300, 21, 14, 18], [/oat|oatmeal/, 310, 11, 52, 7], [/yogurt/, 210, 20, 24, 3], [/burger/, 680, 38, 48, 37], [/rice/, 420, 9, 88, 3]];
      const hit = table.find(([re]) => re.test(t)), base = hit ? hit.slice(1) : [400, 25, 40, 15];
      const est = { kcal: base[0], p: base[1], c: base[2], f: base[3] }, v = { ...est, ...known }, E = { p: 4, c: 4, f: 9 };
      const missing = ['p', 'c', 'f'].filter(k => known[k] == null);
      if (known.kcal != null && missing.length) {
        const room = Math.max(0, known.kcal - ['p', 'c', 'f'].filter(k => known[k] != null).reduce((a, k) => a + known[k] * E[k], 0));
        const share = missing.reduce((a, k) => a + est[k] * E[k], 0) || 1;
        missing.forEach(k => { v[k] = Math.round(room * (est[k] * E[k] / share) / E[k]); });
      }
      if (known.kcal == null) v.kcal = Math.round(4 * v.p + 4 * v.c + 9 * v.f);
      return out({ result: { name: text.trim().slice(0, 60) || 'Meal', description: 'Sample estimate', calories: v.kcal, protein_g: v.p, carbs_g: v.c, fat_g: v.f }, demo: true });
    },
    // Recipe import (Pro): ingredients with nutrition for the whole batch. Counts as a meal photo.
    async aiRecipe() {
      if (plan() !== 'pro') return { error: 'pro_only' };
      if (full('photos')) return out({ error: 'limit', pool: 'photos' });
      await wait(1400); spend('photos');
      const result = { kind: 'recipe', name: 'Turkey chili', servings: 6, ingredients: [
        { name: 'Lean ground turkey, 2 lb', calories: 1240, protein_g: 176, carbs_g: 0, fat_g: 60 },
        { name: 'Kidney beans, 2 cans', calories: 640, protein_g: 44, carbs_g: 114, fat_g: 2 },
        { name: 'Crushed tomatoes, 1 can', calories: 160, protein_g: 8, carbs_g: 34, fat_g: 1 },
        { name: 'Onion and peppers', calories: 120, protein_g: 4, carbs_g: 28, fat_g: 0 },
        { name: 'Olive oil, 2 tbsp', calories: 240, protein_g: 0, carbs_g: 0, fat_g: 27 },
        { name: 'Spices', calories: 60, protein_g: 2, carbs_g: 10, fat_g: 1 }] };
      return out({ result, demo: true });
    },
    // "What should I order?": Free gets one try a week that doesn't count; on Pro it counts as a meal photo.
    async aiMenu({ left }) {
      const pro = plan() === 'pro', last = Date.parse(ls.get('omega.demo.menu', '') || '') || 0;
      if (!pro && Date.now() - last < 7 * 86400000) return out({ error: 'menu_week' });
      if (pro && full('photos')) return out({ error: 'limit', pool: 'photos' });
      await wait(1600);
      if (pro) spend('photos'); else ls.set('omega.demo.menu', new Date().toISOString());
      const room = Math.round(Number(left && left.kcal) || 0);
      const fit = k => room <= 0 ? 'over what you have left today' : k <= room - 100 ? 'fits, with room to spare' : k <= room ? 'fits' : `about ${Math.round((k - room) / 10) * 10} over`;
      const picks = [
        { name: 'Grilled chicken salad, dressing on the side', calories: 480, protein_g: 42, carbs_g: 22, fat_g: 25 },
        { name: 'Turkey burger in a lettuce wrap', calories: 520, protein_g: 40, carbs_g: 14, fat_g: 34 },
        { name: 'Salmon bowl with half rice', calories: 590, protein_g: 38, carbs_g: 48, fat_g: 27 }].map(x => ({ ...x, why: `High protein, ${fit(x.calories)}` }));
      const avoid = { name: 'Fettuccine Alfredo', calories: 1300, protein_g: 34, carbs_g: 120, fat_g: 76, why: `Very rich, ${fit(1300)}` };
      return out({ result: { kind: 'menu', picks, avoid }, demo: true });
    },
    async push() { return { ok: true }; },
    async pull() { return { rows: [] }; },
    async deleteAccount() { ['omega.demo.session', 'omega.demo.plan', 'omega.demo.usage', 'omega.demo.menu'].forEach(k => { try { localStorage.removeItem(k); } catch { /* ignore */ } }); listener(null); return { ok: true }; }
  };
}

function live(cfg) {
  const wasRecovery = /type=recovery/.test(location.hash);
  const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  async function call(body) {
    try {
      const { data, error } = await sb.functions.invoke('avrix', { body: { ...body, tz: tz() } });
      if (!error) return data;
      let payload = null;
      try { payload = await error.context.json(); } catch { /* not JSON */ }
      if (payload && payload.error) return payload;
      return { error: error.name === 'FunctionsFetchError' ? 'offline' : 'server' };
    } catch { return { error: 'offline' }; }
  }
  return {
    mode: 'live', sb,
    async init() { const { data } = await sb.auth.getSession(); return data.session; },
    onAuth(cb) { sb.auth.onAuthStateChange((e, session) => { if (e === 'PASSWORD_RECOVERY') this.recovering = true; cb(session); }); },
    // Set when the app was opened from a password reset link; main.js then opens "Set a new password".
    recovering: wasRecovery,
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      return error ? { error: friendly(error.message) } : { info: 'If that email has an account, a reset link is on its way. Open it on this phone.' };
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      return error ? { error: friendly(error.message) } : { ok: true };
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      return error ? { error: friendly(error.message) } : { session: data.session };
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) return { error: friendly(error.message) };
      if (!data.session) return { info: 'Check your email to confirm your account, then log in.' };
      return { session: data.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async sendFeedback({ kind, reason, message, data }) {
      const { error } = await sb.from('feedback').insert({ kind, reason: reason || null, message: message || null, data: data || null, app_version: '1.0' });
      return error ? { error: navigator.onLine ? 'That didn’t send. Try again in a moment.' : 'You’re offline. Try again when you’re connected.' } : { ok: true };
    },
    async profile() {
      const { data, error } = await sb.from('profiles').select('plan, pro_source').maybeSingle();
      if (error || !data) return null;
      return { plan: data.plan === 'pro' ? 'pro' : 'free', source: data.pro_source };
    },
    async redeem(code) {
      const { data, error } = await sb.rpc('redeem_code', { p_code: String(code).trim() });
      return error ? 'error' : data;
    },
    usage: () => call({ action: 'usage' }),
    aiPhoto: ({ image, mediaType, note }) => call({ action: 'photo', image, media_type: mediaType, note: note || '' }),
    aiText: ({ text, known }) => call({ action: 'text', text, known: known || {} }),
    aiLabel: ({ image, mediaType }) => call({ action: 'label', image, media_type: mediaType }),
    barcode: ({ code }) => call({ action: 'barcode', code }),
    aiRecipe: ({ image, mediaType, text }) => call({ action: 'recipe', image, media_type: mediaType, text: text || '' }),
    aiMenu: ({ images, left }) => call({ action: 'menu', images, left }),
    async push(rows) {
      const { error } = await sb.from('records').upsert(rows, { onConflict: 'id' });
      return error ? { error } : { ok: true };
    },
    async pull(since) {
      const { data, error } = await sb.from('records').select('id, kind, data, deleted, updated_at').gt('updated_at', since).order('updated_at', { ascending: true }).limit(1000);
      return error ? { error } : { rows: data };
    },
    async deleteAccount() {
      const r = await call({ action: 'delete_account' });
      if (r && r.ok) await sb.auth.signOut();
      return r;
    }
  };
}

function friendly(msg = '') {
  if (/invalid login/i.test(msg)) return 'That email and password don’t match.';
  if (/already registered|already exists/i.test(msg)) return 'There’s already an account with that email. Log in instead.';
  if (/password/i.test(msg) && /characters|short/i.test(msg)) return 'Use at least 6 characters for the password.';
  if (/email/i.test(msg) && /invalid/i.test(msg)) return 'Enter a valid email.';
  if (/fetch|network/i.test(msg)) return 'No connection. Try again when you’re online.';
  return msg || 'Something went wrong. Try again.';
}
