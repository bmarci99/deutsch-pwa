// Word tests (#/exam/words): mixed question kinds over a chosen word set, without feedback per item.
//
//   const items = buildWordTest({ content, store, words, n: 50, rng });
//   item = { cardId|null, kind:'word', word, level, unit: <kind label>, qkind, exercise }
//
// Question kinds: 'de-en' (pick the meaning), 'en-de' (pick the German word), 'listen' (hear it, pick the meaning),
// 'g' (der/die/das), 'type' (type the German, nouns with article). Distractors come from the same part of speech
// and, where possible, a similar level and the same word set, so options are plausible rather than random.
import { displayWord, wordExercise } from './drills/index.js';
import { wrapRng } from './drills/util.js';
import { levelIdx } from './german.js';
import * as srs from './srs.js';

export const QKIND_LABEL = { 'de-en': 'Bedeutung', 'en-de': 'Deutsch wählen', listen: 'Hören', g: 'Artikel', type: 'Schreiben' };
const MIX = [['de-en', 0.33], ['en-de', 0.24], ['listen', 0.15], ['g', 0.12], ['type', 0.16]];

const audioOf = (w) => displayWord(w).replace(/ \(Pl\.\)$/, '');
const firstSense = (en) => String(en || '').split(/[,;(]/)[0].trim().toLowerCase();

/** Plausible distractor words for w: same pos, different meaning and form, closest level first; set words preferred. */
export function distractors(w, { content, set = [], rng, n = 3 }) {
  const r = wrapRng(rng || Math.random);
  const li = levelIdx(w.lvl || 'B1');
  const fs = firstSense(w.en);
  const ok = (o) => o && o !== w && o.pos === w.pos && o.de !== w.de && o.en && o.en !== w.en && firstSense(o.en) !== fs && !String(w.en).toLowerCase().includes(firstSense(o.en));
  const fromSet = r.shuffle(set.filter(ok)).slice(0, 30);
  const core = (content?.wordsByPos?.[w.pos] || []).filter((o) => ok(o) && Math.abs(levelIdx(o.lvl) - li) <= 1);
  const near = r.shuffle(core).slice(0, 40);
  const out = [];
  const seenDe = new Set(), seenEn = new Set([w.en]);
  for (const o of [...fromSet, ...near]) {
    if (out.length >= n) break;
    if (seenDe.has(o.de) || seenEn.has(o.en)) continue;
    seenDe.add(o.de); seenEn.add(o.en);
    out.push(o);
  }
  return out;
}

function options(correct, others, r) {
  const options = r.shuffle([correct, ...others]);
  return { options, answer: options.indexOf(correct) };
}

const why = (w) => {
  let s = `**${displayWord(w)}** — ${w.en}.`;
  if (w.std) s += ` Standard: **${w.std}**.`;
  if (w.ex) s += ` _${w.ex}_${w.exEn ? ` — ${w.exEn}` : ''}`;
  return s;
};

/** One question of a given kind for word w (falls back to 'de-en' when the kind does not fit). */
export function wordQuestion(w, kind, { content, set = [], rng } = {}) {
  const r = wrapRng(rng || Math.random);
  const key = w.key || `${w.de}|${w.pos}`;
  if (kind === 'g' && !(w.pos === 'noun' && ['m', 'f', 'n'].includes(w.g))) kind = 'de-en';
  // typing is fair for single core words; idioms and slang phrases are asked as German multiple choice instead
  if (kind === 'type' && (w.list || !['noun', 'verb', 'adj', 'adv'].includes(w.pos) || /\s/.test(w.de))) kind = 'en-de';
  if (kind === 'type') return { ...wordExercise(w, 'en-de', { content, rng: r }), why: why(w) };
  if (kind === 'g') return wordExercise(w, 'g', { content, rng: r });
  const ds = distractors(w, { content, set, rng: r });
  if (ds.length < 2) return { ...wordExercise(w, 'de-en', { content, rng: r }), why: why(w) };
  if (kind === 'en-de') {
    return { id: `wt-${key}-en-de`, type: 'choice', q: w.en, ...options(displayWord(w), ds.map(displayWord), r), why: why(w), d: 2, word: key }; // no audio: it would give the answer away
  }
  if (kind === 'listen') {
    return { id: `wt-${key}-listen`, type: 'listen', audio: audioOf(w), ...options(w.en, ds.map((o) => o.en), r), why: why(w), d: 2, word: key };
  }
  return { id: `wt-${key}-de-en`, type: 'choice', q: displayWord(w), ...options(w.en, ds.map((o) => o.en), r), why: why(w), d: 1, word: key, audio: audioOf(w) };
}

/** Kinds for n questions in the MIX proportions, shuffled (gender only as often as there are nouns). */
export function kindPlan(n, r) {
  const plan = [];
  for (const [k, p] of MIX) for (let i = 0; i < Math.round(n * p); i++) plan.push(k);
  while (plan.length < n) plan.push('de-en');
  return r.shuffle(plan.slice(0, n));
}

/**
 * Build a word test. words: candidate words (any set — level, topic, special list, Lernwörter).
 * Words are drawn without repetition; weak/forgotten words of the set are slightly preferred over unseen ones so the
 * test says something about what you studied. Returns items for exam.js runExam.
 */
export function buildWordTest({ content, store, words, n = 50, rng, now = Date.now() }) {
  const r = wrapRng(rng || Math.random);
  const cards = store?.state?.cards || {};
  const pool = words.filter((w) => w && w.de && w.en);
  const weight = (w) => {
    const c = cards[srs.cardId.word(w.key, 'de-en')];
    if (!c || c.state === 'new') return 1;
    return 1.2 + (1 - srs.retrievability(c, now)); // seen words a bit more often, forgotten ones most
  };
  const chosen = [];
  const left = pool.map((w) => ({ w, k: Math.pow(r.random(), 1 / weight(w)) })); // weighted sampling (Efraimidis–Spirakis)
  left.sort((a, b) => b.k - a.k);
  for (const { w } of left) { if (chosen.length >= n) break; chosen.push(w); }
  const plan = kindPlan(chosen.length, r);
  // gender questions only for nouns: swap kinds so 'g' lands on nouns where possible
  const nouns = chosen.map((w, i) => (w.pos === 'noun' && ['m', 'f', 'n'].includes(w.g) ? i : -1)).filter((i) => i >= 0);
  const gIdx = plan.map((k, i) => (k === 'g' ? i : -1)).filter((i) => i >= 0);
  for (const gi of gIdx) {
    if (nouns.includes(gi)) continue;
    const swap = nouns.find((ni) => plan[ni] !== 'g');
    if (swap != null) { [plan[gi], plan[swap]] = [plan[swap], plan[gi]]; }
  }
  return chosen.map((w, i) => {
    const exercise = wordQuestion(w, plan[i], { content, set: pool, rng: r });
    const qkind = exercise.type === 'listen' ? 'listen' : exercise.drill === 'gender' || /-g$/.test(exercise.id) ? 'g' : exercise.type === 'gap' ? 'type' : /en-de$/.test(exercise.id) ? 'en-de' : 'de-en';
    const dir = qkind === 'g' ? 'g' : qkind === 'type' || qkind === 'en-de' ? 'en-de' : 'de-en';
    const card = cards[srs.cardId.word(w.key, dir)];
    // only words you already study feed back into the SRS (a test must not flood the review queue with new cards)
    return { cardId: card && card.state !== 'new' ? srs.cardId.word(w.key, dir) : null, kind: 'word', word: w, level: w.lvl, unit: QKIND_LABEL[qkind], qkind, exercise };
  }).filter((x) => x.exercise);
}
