import { S, loadFromRecords } from './model.js';
import { dirtyRecords, markClean, applyRemote, kvGet, kvSet, allRecords } from './db.js';
import { app } from '../services/app.js';
import { debounce } from '../lib/util.js';

let running = false, onChange = () => {};
export const setSyncListener = fn => { onChange = fn; };

// Push local changes, then pull anything newer from the account. Last write wins.
export async function syncNow() {
  const B = app.B;
  if (!B || B.mode !== 'live' || !S.session || running || !navigator.onLine) return;
  running = true;
  try {
    const dirty = await dirtyRecords();
    for (let i = 0; i < dirty.length; i += 200) {
      const chunk = dirty.slice(i, i + 200);
      const res = await B.push(chunk.map(r => ({ id: r.id, kind: r.kind, data: r.data, deleted: !!r.deleted })));
      if (res.error) throw res.error;
      await markClean(chunk);
    }
    let since = await kvGet('pulledAt', '1970-01-01T00:00:00Z'), changed = 0;
    for (let page = 0; page < 50; page++) {
      const { rows, error } = await B.pull(since);
      if (error) throw error;
      if (!rows || !rows.length) break;
      changed += await applyRemote(rows);
      since = rows[rows.length - 1].updated_at;
      await kvSet('pulledAt', since);
      if (rows.length < 1000) break;
    }
    S.syncError = null;
    if (changed) { loadFromRecords(await allRecords(), S.settingsId); onChange(); }
  } catch (e) {
    S.syncError = String((e && e.message) || e);
    console.warn('sync failed', e);
  } finally { running = false; }
}
export const scheduleSync = debounce(syncNow, 1200);
