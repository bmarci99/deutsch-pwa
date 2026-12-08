// Durable key-value storage for the big items (progress 'dd.v1', the sync base 'dd.syncBase').
// localStorage is only ~5 MB per ORIGIN on iOS Safari (shared with every app on bmarci99.github.io), and progress plus
// the sync base outgrow it after ~1,000 sorted words — writes then fail silently and sync appears to "not work".
// IndexedDB has a far larger quota. Values are mirrored in memory so the API stays synchronous
// (getItem / setItem / removeItem, like localStorage); writes go to IndexedDB in the background.
// The keys are loaded once before the app starts (top-level await), and any copy still in localStorage is moved over.
// Without IndexedDB (Node tests, very old browsers) every call goes straight to localStorage.

const DB = 'dd-data', OS = 'kv';
export const KV_KEYS = ['dd.v1', 'dd.syncBase'];

let db = null;
const mem = new Map();
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };

function openDb() {
  return new Promise((res) => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(OS);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
      r.onsuccess = () => res(r.result);
    } catch { res(null); }
  });
}

function tx(mode, fn) {
  return new Promise((res, rej) => {
    try {
      const t = db.transaction(OS, mode);
      const req = fn(t.objectStore(OS));
      t.oncomplete = () => res(req?.result);
      t.onerror = t.onabort = () => rej(t.error || new Error('IndexedDB transaction failed'));
    } catch (e) { rej(e); }
  });
}

async function load() {
  db = await openDb();
  if (!db) return;
  try {
    for (const k of KV_KEYS) {
      let v = await tx('readonly', (s) => s.get(k));
      const old = ls()?.getItem(k);
      const stamp = (x) => { try { return JSON.parse(x)?.updatedAt || 0; } catch { return 0; } };
      if (old != null && (v == null || stamp(old) > stamp(v))) {
        // first start with IndexedDB (or an older app version wrote here since): move the localStorage copy over,
        // and only then free its space
        await tx('readwrite', (s) => s.put(old, k));
        v = old;
      }
      if (old != null && v != null) { try { ls().removeItem(k); } catch { /* ignore */ } }
      if (v != null) mem.set(k, v);
    }
  } catch (e) {
    console.warn('IndexedDB unavailable, using localStorage', e);
    db = null; mem.clear();
  }
}

// Writes are coalesced per key: only the newest value is written, one transaction at a time.
const pending = new Map();
let writing = null;
function flushWrites() {
  if (writing || !pending.size) return writing;
  const batch = new Map(pending); pending.clear();
  writing = tx('readwrite', (s) => { for (const [k, v] of batch) { if (v == null) s.delete(k); else s.put(v, k); } })
    .catch((e) => {
      console.error('IndexedDB write failed', e);
      for (const [k, v] of batch) { try { if (v == null) ls()?.removeItem(k); else ls()?.setItem(k, v); } catch { /* ignore */ } }
      kv.onError?.(e);
    })
    .finally(() => { writing = null; if (pending.size) flushWrites(); });
  return writing;
}

export const kv = {
  get idb() { return !!db; },
  onError: null,
  getItem(k) { return db ? (mem.has(k) ? mem.get(k) : null) : (ls()?.getItem(k) ?? null); },
  setItem(k, v) {
    v = String(v);
    if (!db) return ls()?.setItem(k, v);
    mem.set(k, v); pending.set(k, v); flushWrites();
  },
  removeItem(k) {
    if (!db) return ls()?.removeItem(k);
    mem.delete(k); pending.set(k, null); flushWrites();
  },
  /** Resolves when every write so far has reached IndexedDB. */
  async settled() { while (writing || pending.size) await (writing || flushWrites()); },
};

await load();
