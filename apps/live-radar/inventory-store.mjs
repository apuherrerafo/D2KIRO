import { Database } from 'bun:sqlite';

// Stores only provider IDs and first-observed timestamps, never raw match data.
export function createInventoryStore(path) {
  const db = new Database(path, {create:true});
  db.run('CREATE TABLE IF NOT EXISTS first_seen (id TEXT PRIMARY KEY, first_seen TEXT NOT NULL)');
  db.run('CREATE TABLE IF NOT EXISTS inventory_meta (id INTEGER PRIMARY KEY CHECK(id = 1), acquired_at INTEGER NOT NULL)');
  const replace = db.transaction((entries, acquiredAt) => {
    const acquired = acquiredAt === undefined ? null : Date.parse(acquiredAt);
    if (acquiredAt !== undefined && !Number.isFinite(acquired)) throw Error('invalid_timestamp');
    const latest = db.query('SELECT acquired_at FROM inventory_meta WHERE id = 1').get()?.acquired_at;
    if (acquired !== null && latest !== undefined && acquired < latest) throw Error('stale_snapshot');
    const existing = db.query('SELECT id, first_seen AS firstSeenAt FROM first_seen LIMIT 501').all();
    const unique = new Set(entries.map(item => item.id));
    if (unique.size !== entries.length) throw Error('duplicate_id');
    const previous = new Map(existing.map(item => [item.id, item.firstSeenAt]));
    const merged = entries.map(item => ({...item,firstSeenAt:previous.has(item.id) && previous.get(item.id) < item.firstSeenAt ? previous.get(item.id) : item.firstSeenAt}));
    const changed = existing.length !== merged.length || merged.some(item => previous.get(item.id) !== item.firstSeenAt);
    if (acquired !== null && acquired === latest && changed) throw Error('conflicting_snapshot');
    if (changed) {
      db.run('DELETE FROM first_seen');
      const insert = db.prepare('INSERT INTO first_seen (id, first_seen) VALUES (?, ?)');
      for (const item of merged) insert.run(item.id, item.firstSeenAt);
    }
    if (acquired !== null && acquired !== latest) db.query('INSERT INTO inventory_meta (id, acquired_at) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET acquired_at=excluded.acquired_at').run(acquired);
    return changed;
  });
  return {load:()=>db.query('SELECT id, first_seen AS firstSeenAt FROM first_seen LIMIT 501').all(),save:(entries,acquiredAt)=>replace.immediate(entries,acquiredAt),close:()=>db.close(true)};
}
