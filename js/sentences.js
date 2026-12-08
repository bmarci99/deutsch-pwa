// Sentence practice from the example sentences of the vocabulary (and the special lists):
//   copy   — Abschreiben: see (and hear) the sentence, type it exactly
//   listen — Hörverstehen: hear the sentence, pick its English meaning
//
//   const pool = sentencePool({ content, store, scope });   // [{de, en, lvl, topic, key, known}]
//   copyItems(pool, rng, 10) / listenItems(pool, rng, 10)   // session items (sources.js shape)
// Distractors for 'listen' come from sentences of the same word field and similar length, so the options are
// about the same kind of situation and the learner has to actually understand the sentence.
import * as srs from './srs.js';
import { levelIdx } from './german.js';
import { extra } from './extra.js';
import { wrapRng } from './drills/util.js';

const wc = (s) => String(s).split(/\s+/).filter(Boolean).length;
const okSentence = (s) => { const n = wc(s); return n >= 4 && n <= 14 && /[.!?…]$/.test(String(s).trim()); };

/**
 * scope: 'level' (≤ the learner's level, default) | 'known' (words already studied) | 'slang' | 'kultur' | 'focus'
 * Each entry remembers whether its word is already studied (known) — those are preferred.
 */
export function sentencePool({ content, store, scope = 'level' }) {
  const cards = store?.state?.cards || {};
  const studied = (w) => { const c = cards[srs.cardId.word(w.key, 'de-en')]; return !!c && c.state !== 'new'; };
  let words;
  if (scope === 'slang' || scope === 'kultur') words = extra.list(scope)?.words || [];
  else if (scope === 'focus') words = (store?.laterKeys?.() || []).map((k) => content.wordByKey(k)).filter(Boolean);
  else {
    const lv = store?.settings?.level || 'B2';
    words = content.words.filter((w) => levelIdx(w.lvl) <= levelIdx(lv));
    if (scope === 'known') words = words.filter(studied);
  }
  const seen = new Set();
  const out = [];
  for (const w of words) {
    if (!w.ex || !w.exEn || !okSentence(w.ex) || seen.has(w.ex)) continue;
    seen.add(w.ex);
    out.push({ de: w.ex.trim(), en: w.exEn.trim(), lvl: w.lvl, topic: w.topic || w.cat || '', key: w.key, known: studied(w) });
  }
  return out;
}

/** Prefer sentences of studied words (≈70 %), the rest from the pool, no repeats. */
function choose(pool, r, n) {
  const known = r.shuffle(pool.filter((s) => s.known));
  const other = r.shuffle(pool.filter((s) => !s.known));
  const k = Math.min(known.length, Math.round(n * 0.7));
  return r.shuffle([...known.slice(0, k), ...other.slice(0, n - k), ...known.slice(k)].slice(0, n));
}

export function copyItems(pool, rng, n = 10) {
  const r = wrapRng(rng || Math.random);
  return choose(pool, r, n).map((s) => ({
    cardId: null, kind: 'copy', source: 'copy',
    exercise: { id: `copy-${s.key}`, type: 'copy', answers: [s.de], en: s.en, why: 'Watch capitals (all nouns!), umlauts, ß and word order.', d: 1, level: s.lvl },
  }));
}

/** Up to 3 distractor meanings for sentence s: same field first, then similar length; never the same meaning. */
export function listenDistractors(s, pool, r, n = 3) {
  const len = wc(s.de);
  const differs = (o) => o.de !== s.de && o.en !== s.en && o.en.toLowerCase() !== s.en.toLowerCase();
  const same = r.shuffle(pool.filter((o) => differs(o) && o.topic && o.topic === s.topic));
  const close = r.shuffle(pool.filter((o) => differs(o) && Math.abs(wc(o.de) - len) <= 3)).slice(0, 30);
  const out = [];
  for (const o of [...same, ...close]) { if (out.length >= n) break; if (!out.some((x) => x.en === o.en)) out.push(o); }
  return out.map((o) => o.en);
}

export function listenItems(pool, rng, n = 10) {
  const r = wrapRng(rng || Math.random);
  return choose(pool, r, n).map((s) => {
    const ds = listenDistractors(s, pool, r);
    if (ds.length < 2) return null;
    const options = r.shuffle([s.en, ...ds]);
    return {
      cardId: null, kind: 'listen', source: 'listen',
      exercise: { id: `listen-${s.key}`, type: 'listen', audio: s.de, options, answer: options.indexOf(s.en), why: `**${s.de}** — ${s.en}`, d: 2, level: s.lvl },
    };
  }).filter(Boolean);
}
