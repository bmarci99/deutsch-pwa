// Conan track helpers: word registration (so SRS cards for Conan words resolve everywhere), card keys, and
// per-episode progress ("watched"), kept in this device's localStorage (it is not part of the cloud sync).
//
//   import { conan } from './conan.js';
//   conan.registerWords(content, await content.getFile('conan/words.json'));  // once at boot
//   conan.wordKey(content, w) → key for srs.cardId.word(key, dir)

const LS = 'dd.conan.v1';

/** Add Conan-only words to the content word index (lookup only — they don't join the main vocab lists). */
function registerWords(content, file) {
  if (!content || !file || !Array.isArray(file.words) || !content._wordByKey) return 0;
  let n = 0;
  for (const w of file.words) {
    if (!w || !w.key || content._wordByKey.has(w.key)) continue;
    content._wordByKey.set(w.key, w);
    n++;
  }
  return n;
}

/** Card key for an episode word: the main-vocab word if it exists (same gender), else the Conan key. */
function wordKey(content, w) {
  const base = `${w.de}|${w.pos}`;
  const main = content.wordByKey(base);
  if (main && main.shard !== 'conan' && (main.g || '') === (w.g || '')) return main.key;
  const qualified = w.g ? content.wordByKey(`${base}.${w.g}`) : null;
  if (qualified) return qualified.key;
  return main && main.shard === 'conan' ? main.key : base;
}

/** The word object the rest of the app knows for this key (falls back to the episode's own entry). */
function resolve(content, w) {
  const key = wordKey(content, w);
  const known = content.wordByKey(key);
  return known ? known : { ...w, key };
}

function read() {
  try { return JSON.parse(localStorage.getItem(LS)) || { watched: {} }; } catch { return { watched: {} }; }
}
function write(s) { try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* private mode */ } }

const progress = {
  watched(ep) { return !!read().watched[ep]; },
  setWatched(ep, on) { const s = read(); if (on) s.watched[ep] = Date.now(); else delete s.watched[ep]; write(s); },
  watchedCount() { return Object.keys(read().watched).length; },
  /** First episode not yet marked as watched (1-based), or null when all are done. */
  next(total = 100) { const w = read().watched; for (let i = 1; i <= total; i++) if (!w[i]) return i; return null; },
};

export const conan = { registerWords, wordKey, resolve, progress };
