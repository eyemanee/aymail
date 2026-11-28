// Local cache (IndexedDB, falls back to memory). Stores message summaries and folder lists only,
// never passwords or full message bodies. Cleared on disconnect or from Settings.

const DB = 'aymail';
const STORE = 'kv';
const mem = new Map();
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      if (!globalThis.indexedDB) return resolve(null);
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function run(mode, fn) {
  return open().then((db) => new Promise((resolve) => {
    if (!db) return resolve(fn(null));
    try {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => resolve(undefined);
      tx.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  }));
}

export function get(key) {
  return run('readonly', (s) => (s ? s.get(key) : { result: mem.get(key) }));
}

export function set(key, value) {
  return run('readwrite', (s) => (s ? s.put(value, key) : mem.set(key, value) && null));
}

export function del(key) {
  return run('readwrite', (s) => (s ? s.delete(key) : mem.delete(key) && null));
}

export function clear() {
  mem.clear();
  return run('readwrite', (s) => (s ? s.clear() : null));
}
