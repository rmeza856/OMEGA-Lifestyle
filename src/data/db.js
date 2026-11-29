import Dexie from 'dexie';

// Everything the user logs is a "record": { id, kind, data, deleted, dirty, mtime }.
// dirty = 1 means it still has to be sent to the account (sync.js).
// Internal name from the app's earlier name, kept so the log already saved on phones stays. Users never see it.
export const db = new Dexie('omega');
db.version(1).stores({ records: 'id, kind, dirty', kv: 'k' });

export async function kvGet(k, fallback = null) { try { const r = await db.kv.get(k); return r ? r.v : fallback; } catch { return fallback; } }
export async function kvSet(k, v) { try { await db.kv.put({ k, v }); } catch (e) { console.warn('kv', e); } }
export async function kvDel(k) { try { await db.kv.delete(k); } catch { /* ignore */ } }

export async function allRecords() { return db.records.toArray(); }
export async function putRecord(kind, id, data, { dirty = 1 } = {}) {
  const rec = { id, kind, data, deleted: 0, dirty, mtime: Date.now() };
  await db.records.put(rec);
  return rec;
}
export async function deleteRecord(id) {
  const r = await db.records.get(id);
  if (r) await db.records.put({ ...r, deleted: 1, dirty: 1, mtime: Date.now() });
}
export async function dirtyRecords() { return db.records.where('dirty').equals(1).toArray(); }
export async function markClean(recs) {
  await db.transaction('rw', db.records, async () => {
    for (const r of recs) { const cur = await db.records.get(r.id); if (cur && cur.mtime === r.mtime) await db.records.update(r.id, { dirty: 0 }); }
  });
}
// Rows coming from the account. Local edits that haven't been sent yet win.
export async function applyRemote(rows) {
  let changed = 0;
  await db.transaction('rw', db.records, async () => {
    for (const row of rows) {
      const cur = await db.records.get(row.id);
      if (cur && cur.dirty) continue;
      await db.records.put({ id: row.id, kind: row.kind, data: row.data, deleted: row.deleted ? 1 : 0, dirty: 0, mtime: Date.parse(row.updated_at) || Date.now() });
      changed++;
    }
  });
  return changed;
}
export async function wipeLocal() { await db.records.clear(); await db.kv.clear(); }
