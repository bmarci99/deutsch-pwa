// Grammar games — pure logic (screens: screens/spiel-grammatik.js).
//
//   Sortieren  — one card at a time into 2–4 bins: der/die/das · Akk/Dat/Wechsel/Gen · haben/sein · trennbar/untrennbar.
//                Items come from the drill generators, so answers grade the same SRS cards as the drills.
//   Geheimcode — guess one verb form or plural in 6 tries; each letter is marked right / elsewhere / absent.
//                Daily puzzle (same for the day) + free play.
//   Satzbau    — the topics' word-order sentences, built tile by tile against the clock; a tile that cannot come
//                next in any accepted order is rejected on the spot.
import { drillItems } from './drills/index.js';
import { verbPool, wrapRng, makeRng, hashStr } from './drills/util.js';
import { genderWhy } from './drills/gender.js';
import { perfektWhy } from './drills/perfekt.js';
import { prepWhy } from './drills/prep-case.js';
import { verbForms, PERSON_Q, TENSES } from './drills/verbforms.js';
import { cardId, weakness } from './srs.js';
import { DEF_NOM, levelIdx, PREPOSITIONS } from './german.js';
import { normalize } from './checker.js';

// ====================================================================== Sortieren
export const SORT_MODES = {
  genus: { title: 'der · die · das', sub: 'Nomen nach Genus sortieren', bins: ['der', 'die', 'das'], drill: 'gender' },
  kasus: { title: 'Präposition + Kasus', sub: 'Welcher Fall folgt?', bins: ['Akk', 'Dat', 'Wechsel', 'Gen'], drill: 'prep-case' },
  hilfsverb: { title: 'haben oder sein?', sub: 'Perfekt-Hilfsverb', bins: ['haben', 'sein'], drill: 'perfekt' },
  trennbar: { title: 'trennbar?', sub: 'Trennbares oder untrennbares Verb', bins: ['trennbar', 'untrennbar'], drill: null },
};
const CASE_BIN = { akk: 'Akk', dat: 'Dat', wechsel: 'Wechsel', gen: 'Gen' };
const INSEP = /^(be|emp|ent|er|ge|miss|ver|zer|hinter|wider)/;

/**
 * All sortable items for a mode at a level → [{key, card|null, prompt, sub, bin, why}].
 * card = the drill's SRS card id, so a sort answer counts like a drill answer.
 */
export function sortItems(mode, { content, level = 'B2' } = {}) {
  // prepositions and Perfekt start at A2 (A1 alone has too few items for a round)
  if ((mode === 'kasus' || mode === 'hilfsverb') && levelIdx(level) < levelIdx('A2')) level = 'A2';
  const ctx = { content, level };
  if (mode === 'genus') {
    return drillItems('gender', ctx).map(({ key, w }) => ({ key, card: cardId.drill('gender', key), prompt: w.de, sub: w.en.split(/[,;]/)[0], bin: DEF_NOM[w.g], why: genderWhy(w), audio: `${DEF_NOM[w.g]} ${w.de}` }));
  }
  if (mode === 'kasus') {
    return drillItems('prep-case', ctx).filter((it) => it.kind === 'case')
      .map(({ key, p, group }) => ({ key, card: cardId.drill('prep-case', key), prompt: p, sub: PREPOSITIONS[p]?.en || '', bin: CASE_BIN[group], why: prepWhy(p) }));
  }
  if (mode === 'hilfsverb') {
    return drillItems('perfekt', ctx).filter(({ v }) => v.aux === 'haben' || v.aux === 'sein')
      .map(({ key, v }) => ({ key, card: cardId.drill('perfekt', key), prompt: v.refl ? `sich ${v.inf}` : v.inf, sub: v.en, bin: v.aux, why: perfektWhy(v) }));
  }
  if (mode === 'trennbar') {
    return verbPool(ctx, (v) => !!v.sep || (INSEP.test(v.inf) && !/^(geben|gehen|gewinnen|gelten|genießen|geschehen|gefallen|gehören)$/.test(v.inf) && v.pp && !v.pp.startsWith('ge')))
      .map((v) => {
        const sep = !!v.sep;
        const pres = v.pres?.[2] || '';
        const why = sep
          ? `**${v.sep}-** is separable: **er ${pres}** · Perfekt **${v.pp}** (ge- inside).`
          : `**${(INSEP.exec(v.inf) || [''])[0]}-** is never separated: **er ${pres}** · Perfekt **${v.pp}** (no ge-).`;
        return { key: v.inf, card: null, prompt: v.refl ? `sich ${v.inf}` : v.inf, sub: v.en, bin: sep ? 'trennbar' : 'untrennbar', why };
      });
  }
  return [];
}

/** The mode's bins that can actually be right for these items (no Genitiv bin below B1). */
export const activeBins = (mode, items) => SORT_MODES[mode].bins.filter((b) => items.some((it) => it.bin === b));

/**
 * n items, weakest drill cards first (unseen count as weak), no repeats. Bins are balanced: a rare bin (sein, das)
 * comes up about as often as a common one, otherwise "always haben" would score 88 %.
 */
export function sortDeck(items, { cards = {}, n = 200, rng, now = Date.now() } = {}) {
  const r = wrapRng(rng || Math.random);
  const perBin = {};
  for (const it of items) perBin[it.bin] = (perBin[it.bin] || 0) + 1;
  const bins = Object.keys(perBin).length || 1;
  const balance = (it) => items.length / bins / perBin[it.bin];
  return items
    .map((it) => ({ it, k: Math.pow(r.random(), 1 / ((it.card ? weakness(cards[it.card], now, 1) || 0.05 : 1) * balance(it))) }))
    .sort((a, b) => b.k - a.k).slice(0, n).map((x) => x.it);
}

// ====================================================================== Geheimcode
export const CODE_TRIES = 6;
const TENSE_CLUE = { pres: 'Präsens', prt: 'Präteritum', k2: 'Konjunktiv II', pp: 'Partizip II', pl: 'Plural' };
const ok = (s) => typeof s === 'string' && /^[a-zA-ZäöüÄÖÜß]{4,11}$/.test(s);

/**
 * Candidate puzzles at a level → [{answer, clue, sub, why, card|null}]. One-word answers of 4–11 letters:
 * strong/irregular Präteritum and Konjunktiv II forms, Partizip II, stem-changing Präsens, noun plurals.
 */
export function codePuzzles({ content, level = 'B2' } = {}) {
  const li = levelIdx(level);
  const out = [];
  const seen = new Set();
  const add = (p) => { const k = p.answer.toLowerCase(); if (!ok(p.answer) || seen.has(k)) return; seen.add(k); out.push(p); };
  for (const v of verbPool({ content, level }, (x) => !x.refl && !x.sep)) {
    const strong = v.type && v.type !== 'weak';
    const pick = (t, p) => {
      if (t === 'pp') return v.pp;
      const f = verbForms(v, t, p)[0];
      return f && !f.includes(' ') ? f : null;
    };
    const cl = (t, p) => (t === 'pp' ? `${v.inf} → Partizip II` : `${v.inf} · ${TENSE_CLUE[t]} · ${PERSON_Q[p] === 'sie' ? 'sie (Pl.)' : PERSON_Q[p]}`);
    const mk = (t, p) => {
      const a = pick(t, p);
      if (!a) return;
      add({ answer: a, clue: cl(t, p), sub: v.en, kind: t, card: t === 'pp' ? cardId.drill('perfekt', v.inf) : cardId.drill('conjugation', `${v.inf}|${t}|${p}`),
        why: t === 'pp' ? `**${v.inf}** → Perfekt **${v.aux === 'sein' ? 'ist' : 'hat'} ${v.pp}**.` : `**${v.inf}**, ${TENSES[t].name}: **${PERSON_Q[p]} ${a}**.` });
    };
    if (strong) { mk('prt', 0); mk('prt', 3); mk('pp'); }
    // Konjunktiv II only where the one-word form is everyday German (hätte, wäre, könnte, käme, ginge, wüsste …)
    if (li >= levelIdx('B1') && (['aux', 'modal'].includes(v.type) || K2_EVERYDAY.has(v.inf))) mk('k2', 0);
    if (v.pres && v.pres[1] && v.pres[2] && stemChange(v)) mk('pres', 2);
  }
  if (content?.words) {
    for (const w of content.words) {
      if (w.pos !== 'noun' || !['m', 'f', 'n'].includes(w.g) || !w.pl || w.pl === '-' || levelIdx(w.lvl) > li) continue;
      if (w.pl === w.de) continue; // no visible change — not a puzzle
      add({ answer: w.pl, clue: `${DEF_NOM[w.g]} ${w.de} → Plural`, sub: w.en.split(/[,;]/)[0], kind: 'pl', card: cardId.drill('plural', w.key || w.de), why: `**${DEF_NOM[w.g]} ${w.de}** → **die ${w.pl}**.` });
    }
  }
  return out;
}
const K2_EVERYDAY = new Set(['kommen', 'gehen', 'geben', 'wissen', 'bleiben', 'lassen', 'halten', 'finden', 'liegen', 'sitzen', 'stehen', 'tun', 'brauchen', 'werden', 'haben', 'sein']);
/** Präsens er-form differs from the regular stem (fahren → fährt, sehen → sieht, nehmen → nimmt). */
function stemChange(v) {
  const stem = v.inf.replace(/e?n$/, '');
  const er = v.pres[2];
  return !er.startsWith(stem) && !er.includes(' ');
}

/** Per-letter feedback, duplicates handled: 'hit' | 'near' | 'miss'. Case-insensitive. */
export function scoreGuess(guess, answer) {
  const g = [...guess.toLowerCase()], a = [...answer.toLowerCase()];
  const res = g.map(() => 'miss');
  const left = {};
  a.forEach((ch, i) => { if (g[i] === ch) res[i] = 'hit'; else left[ch] = (left[ch] || 0) + 1; });
  g.forEach((ch, i) => { if (res[i] !== 'hit' && left[ch]) { res[i] = 'near'; left[ch]--; } });
  return res;
}

const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** A random puzzle: verb form or plural with equal chance (there are far more plurals than verb forms). */
export function pickPuzzle(puzzles, rng, { minLen = 4, maxLen = 11, avoid = new Set() } = {}) {
  const r = wrapRng(rng || Math.random);
  const fit = puzzles.filter((p) => p.answer.length >= minLen && p.answer.length <= maxLen && !avoid.has(p.answer));
  const verbs = fit.filter((p) => p.kind !== 'pl'), plurals = fit.filter((p) => p.kind === 'pl');
  const list = verbs.length && (!plurals.length || r.chance(0.5)) ? verbs : plurals;
  return list.length ? list[r.int(list.length)] : null;
}
/** The day's puzzle: deterministic by date (and level), 5–8 letters. */
export function dailyPuzzle(puzzles, { t = Date.now(), level = 'B2' } = {}) {
  const day = dayKey(t);
  const p = pickPuzzle(puzzles, makeRng(hashStr(`${day}|${level}`)), { minLen: 5, maxLen: 8 }) || pickPuzzle(puzzles, makeRng(hashStr(day)));
  return p ? { ...p, day } : null;
}
export { dayKey };

// ====================================================================== Satzbau
const lc = (s) => normalize(s).toLowerCase();
/**
 * Word-order sentences from loaded topics (≤ level) → [{key, topic, ex, card}]. Sentences of 4–12 tiles.
 * topics: {id: topic} (content.loadAllTopics()), meta: curriculum topics [{id, level}].
 */
export function satzItems(topics, meta, level = 'B2') {
  const li = levelIdx(level);
  const out = [];
  for (const m of meta) {
    if (levelIdx(m.level) > li) continue;
    const t = topics[m.id];
    for (const ex of t?.exercises || []) {
      if (ex.type !== 'order' || !Array.isArray(ex.words) || ex.words.length < 4 || ex.words.length > 12) continue;
      out.push({ key: `${m.id}/${ex.id}`, topic: m.id, level: m.level, ex, card: cardId.exercise(m.id, ex.id) });
    }
  }
  return out;
}

/** Can `tile` come next after the tiles placed so far in some accepted order? → the variants still possible. */
export function nextOk(ex, placed, tile) {
  const variants = [ex.words, ...(ex.alts || [])];
  const want = [...placed, tile].map(lc);
  return variants.filter((v) => want.every((w, i) => lc(v[i] ?? '') === w));
}

/** First tile shown lower-case when it is a function word / pronoun (so the capital letter does not give it away). */
export function displayTiles(words, lowerOk) {
  return words.map((w, i) => (i === 0 && lowerOk(w) ? w[0].toLowerCase() + w.slice(1) : w));
}

/** Satzbau points for a finished sentence. */
export const satzPoints = (tiles, mistakes, combo) => Math.max(10, tiles * 25 - mistakes * 30) * Math.min(4, 1 + Math.floor(combo / 3));
export const SATZ = { seconds: 90, finishBonus: 6, missPenalty: 2 };
