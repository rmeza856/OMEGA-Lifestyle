export const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const fmt = n => Math.round(Number(n) || 0).toLocaleString('en-US');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
export const num = (v, d = 0) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : d; };

// Dates are handled as local calendar days, written YYYY-MM-DD. Weeks start on Monday.
export const key = (y, m, d) => { const t = new Date(y, m, d); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
export const keyOf = t => key(t.getFullYear(), t.getMonth(), t.getDate());
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayKey = () => keyOf(new Date());
export const addDays = (k, n) => { const t = fromKey(k); return key(t.getFullYear(), t.getMonth(), t.getDate() + n); };
export const weekStart = k => { const t = fromKey(k); return key(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7)); };
export const weekKeys = k => { const s = weekStart(k); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); };
export const dayLabel = t => `${WD[t.getDay()]}, ${MO[t.getMonth()]} ${t.getDate()}`;
export const longDay = t => `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getDay()]}, ${MO[t.getMonth()]} ${t.getDate()}`;
export const timeLabel = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

// Run times are typed as m:ss or h:mm:ss and stored in seconds.
export function secs(t) { const p = String(t).trim().split(':').map(Number); if (!p.length || p.some(v => !Number.isFinite(v))) return NaN; return p.reduce((a, v) => a * 60 + v, 0); }
export function clock(s) { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); }
export function pace(mi, s) { mi = Number(mi); s = Number(s); return mi > 0 && s > 0 ? clock(s / mi) : '–'; }
export const fmtMi = m => (Math.round((Number(m) || 0) * 10) / 10).toFixed(1);
export const FR = { 0.25: '¼', 0.5: '½', 0.75: '¾', 1: '1', 1.5: '1½', 2: '2', 2.5: '2½', 3: '3', 3.5: '3½', 4: '4', 4.5: '4½', 5: '5', 5.5: '5½', 6: '6' };
export const frac = v => FR[v] || String(v);
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
