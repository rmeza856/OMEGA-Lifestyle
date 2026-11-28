import { createClient } from '@supabase/supabase-js';
import { tz, todayKey } from '../lib/util.js';

// One interface, two implementations:
//  - live: Supabase (accounts, sync, promo codes, AI through the "omega" edge function)
//  - demo: everything on this device, sample AI answers. Used when config.js is blank.
export function createBackend(cfg = {}) {
  return cfg.supabaseUrl && cfg.supabaseAnonKey ? live(cfg) : demo();
}

const DEMO_CODES = ['OMEGA-DEMO'];
const FREE_SCANS = 3, PRO_SCANS = 100;

function demo() {
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
  let listener = () => {};
  const usage = () => { const u = ls.get('omega.demo.usage', { day: '', used: 0 }); return u.day === todayKey() ? u.used : 0; };
  const plan = () => ls.get('omega.demo.plan', 'free');
  const limit = () => plan() === 'pro' ? PRO_SCANS : FREE_SCANS;
  const spend = () => ls.set('omega.demo.usage', { day: todayKey(), used: usage() + 1 });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let flip = 0;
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
    async profile() { return { plan: plan(), source: plan() === 'pro' ? 'code' : null }; },
    async redeem(code) { await wait(500); if (!DEMO_CODES.includes(String(code).trim().toUpperCase())) return 'invalid'; ls.set('omega.demo.plan', 'pro'); return 'ok'; },
    async usage() { return { plan: plan(), used: usage(), limit: limit() }; },
    async aiPhoto({ note }) {
      if (usage() >= limit()) return { error: 'limit', used: usage(), limit: limit(), plan: plan() };
      await wait(1600); spend();
      const meal = { kind: 'meal', name: 'Chicken, rice & broccoli', description: 'About 6 oz grilled chicken, 1 cup white rice and 1 cup broccoli', serving_size: '', servings_per_container: 0, calories: 640, protein_g: 52, carbs_g: 68 };
      const label = { kind: 'label', name: 'Honey almond granola', description: 'Read from the label', serving_size: '2/3 cup (55g)', servings_per_container: 6, calories: 240, protein_g: 12, carbs_g: 32 };
      const result = note ? meal : (flip++ % 2 ? label : meal);
      return { result, used: usage(), limit: limit(), plan: plan(), demo: true };
    },
    async aiText({ text }) {
      if (usage() >= limit()) return { error: 'limit', used: usage(), limit: limit(), plan: plan() };
      await wait(900); spend();
      const t = text.toLowerCase();
      const table = [[/shake|whey/, 240, 33, 15], [/sandwich|sub/, 430, 32, 45], [/burrito|bowl/, 720, 48, 80], [/salad/, 380, 28, 18], [/pizza/, 570, 24, 64], [/egg/, 300, 21, 14], [/oat|oatmeal/, 310, 11, 52], [/yogurt/, 210, 20, 24], [/burger/, 680, 38, 48], [/rice/, 420, 9, 88]];
      const hit = table.find(([re]) => re.test(t));
      const [kcal, p, c] = hit ? hit.slice(1) : [400, 25, 40];
      return { result: { name: text.trim().slice(0, 60) || 'Meal', description: 'Sample estimate', calories: kcal, protein_g: p, carbs_g: c }, used: usage(), limit: limit(), plan: plan(), demo: true };
    },
    async push() { return { ok: true }; },
    async pull() { return { rows: [] }; },
    async deleteAccount() { ['omega.demo.session', 'omega.demo.plan', 'omega.demo.usage'].forEach(k => { try { localStorage.removeItem(k); } catch { /* ignore */ } }); listener(null); return { ok: true }; }
  };
}

function live(cfg) {
  const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  async function call(body) {
    try {
      const { data, error } = await sb.functions.invoke('omega', { body: { ...body, tz: tz() } });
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
    onAuth(cb) { sb.auth.onAuthStateChange((_e, session) => cb(session)); },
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
    aiText: ({ text }) => call({ action: 'text', text }),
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
