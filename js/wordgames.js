// Word sets and word games (pure logic — the screen is screens/spiel.js).
//
// "Gelernt" vs. "kannte ich schon": a word marked in Wörter sortieren ("Kenne ich") gets cards with known:true
// (store.markKnown). As long as it was never missed afterwards it counts as *already known* and is left out of
// "practise what I learned" — those words were never learned here, so drilling them wastes time. Once you miss one
// (a lapse), it is a normal learned word again.
//
// Games:
//   Blitzrunde — 60 s of rapid multiple choice (meaning, German word, listening, der/die/das); combo multiplier,
//                speed bonus, +1 s per hit, −3 s per miss.
//   Paare      — match German ↔ English on a board of 5 pairs; matched pairs are refilled until all words are done.
// Games do not touch the SRS (fast multiple choice under time pressure says little about recall); missed words are
// offered as a proper practice session afterwards.
import * as srs from './srs.js';
import { displayWord } from './drills/index.js';
import { wrapRng } from './drills/util.js';
import { distractors } from './wordtest.js';
import { DEF_NOM } from './german.js';

const deEn = (cards, key) => cards[srs.cardId.word(key, 'de-en')];

/** Marked "Kenne ich" and never missed since. */
export function knewAlready(cards, key) {
  const c = deEn(cards, key);
  return !!(c && c.known && !c.lapses);
}
/** Studied here (de→en card started) and not one of the already-known words. */
export function isLearned(cards, key) {
  const c = deEn(cards, key);
  return !!c && c.state !== 'new' && !knewAlready(cards, key);
}

/**
 * n words from `words`, weak and overdue ones first but still varied (weighted sampling, Efraimidis–Spirakis):
 * weight 1 for unseen, 1 + 3·(1 − retrievability) for studied words.
 */
export function pickWords(words, cards, n, { rng, now = Date.now() } = {}) {
  const r = wrapRng(rng || Math.random);
  const weight = (w) => {
    const c = deEn(cards, w.key);
    return !c || c.state === 'new' ? 1 : 1 + 3 * (1 - srs.retrievability(c, now));
  };
  return words.filter((w) => w && w.de && w.en)
    .map((w) => ({ w, k: Math.pow(r.random(), 1 / weight(w)) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map((x) => x.w);
}

export const hasGender = (w) => w.pos === 'noun' && ['m', 'f', 'n'].includes(w.g);
const audioOf = (w) => displayWord(w).replace(/ \(Pl\.\)$/, '');
/** Short English for tiles: up to two senses, ≤ 38 chars. */
export function shortEn(en) {
  const senses = String(en || '').split(/\s*[;,]\s*/).filter(Boolean);
  let s = senses[0] || '';
  if (senses[1] && (s + ', ' + senses[1]).length <= 38) s += ', ' + senses[1];
  return s.length > 38 ? s.slice(0, 36).trimEnd() + '…' : s;
}

// ------------------------------------------------------------------ Blitzrunde
export const BLITZ = { seconds: 60, hitBonus: 1, missPenalty: 3, base: 100, speedMs: 5000 };

/** Combo multiplier: ×1, ×2 from 5 in a row, ×3 from 10, ×4 from 15. */
export const multiplier = (combo) => Math.min(4, 1 + Math.floor(combo / 5));
/** Points for a hit: base + up to 100 speed bonus (0 after 5 s), times the multiplier of the combo *including* this hit. */
export function blitzPoints(ms, combo) {
  const speed = Math.max(0, Math.round(100 * (1 - Math.min(ms, BLITZ.speedMs) / BLITZ.speedMs)));
  return (BLITZ.base + speed) * multiplier(combo);
}

/**
 * One Blitz question for w: {word, kind, prompt, audio, options[], answer}.
 * kind: 'de-en' | 'en-de' | 'listen' | 'g'. Falls back to der/die/das (nouns) or null when no distractors exist.
 */
export function blitzQuestion(w, { content, set = [], rng, kind } = {}) {
  const r = wrapRng(rng || Math.random);
  if (!kind) {
    const kinds = ['de-en', 'de-en', 'en-de', 'en-de', 'listen'];
    if (hasGender(w)) kinds.push('g', 'g');
    kind = r.pick(kinds);
  }
  if (kind === 'g' && hasGender(w)) {
    return { word: w, kind, prompt: w.de, sub: shortEn(w.en), audio: null, options: ['der', 'die', 'das'], answer: ['der', 'die', 'das'].indexOf(DEF_NOM[w.g]) };
  }
  const ds = distractors(w, { content, set, rng: r });
  if (ds.length < 3) return hasGender(w) ? blitzQuestion(w, { content, set, rng: r, kind: 'g' }) : null;
  const shuffle = (correct, others) => { const options = r.shuffle([correct, ...others]); return { options, answer: options.indexOf(correct) }; };
  if (kind === 'en-de') return { word: w, kind, prompt: shortEn(w.en), audio: null, ...shuffle(displayWord(w), ds.map(displayWord)) };
  if (kind === 'listen') return { word: w, kind, prompt: null, audio: audioOf(w), ...shuffle(shortEn(w.en), ds.map((o) => shortEn(o.en))) };
  return { word: w, kind: 'de-en', prompt: displayWord(w), audio: audioOf(w), ...shuffle(shortEn(w.en), ds.map((o) => shortEn(o.en))) };
}

/** Endless question stream over `words`: weakest first, reshuffled when exhausted, never the same word twice in a row. */
export function blitzStream(words, { content, cards = {}, rng, now = Date.now() } = {}) {
  const r = wrapRng(rng || Math.random);
  let queue = [];
  let last = null;
  return function next() {
    for (let guard = 0; guard < 50; guard++) {
      if (!queue.length) queue = pickWords(words, cards, words.length, { rng: r, now });
      const w = queue.shift();
      if (!w || (w === last && words.length > 1)) continue;
      const q = blitzQuestion(w, { content, set: words, rng: r });
      if (q) { last = w; return q; }
    }
    return null;
  };
}

// ------------------------------------------------------------------ Paare
export const PAIRS = { board: 5, words: 15, missPenalty: 3 };

/** Words for a Paare game: n distinct words, no two with the same German or the same short English. */
export function pairsWords(words, cards, n = PAIRS.words, { rng, now } = {}) {
  const out = [];
  const de = new Set(), en = new Set();
  for (const w of pickWords(words, cards, words.length, { rng, now })) {
    const e = shortEn(w.en).toLowerCase();
    if (de.has(w.de) || en.has(e)) continue;
    de.add(w.de); en.add(e); out.push(w);
    if (out.length >= n) break;
  }
  return out;
}
/** Final Paare time in ms with penalties. */
export const pairsScore = (ms, misses) => ms + misses * PAIRS.missPenalty * 1000;

// ------------------------------------------------------------------ best scores (per device)
const BEST_KEY = 'dd.ui.games';
export function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { return {}; } }
/** Save a result; returns true when it is a new record. lowerIsBetter for times. */
export function saveBest(game, value, { lowerIsBetter = false } = {}) {
  const all = loadBest();
  const old = all[game];
  const better = old == null || (lowerIsBetter ? value < old : value > old);
  if (better) { all[game] = value; try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch { /* ignore */ } }
  return better;
}
