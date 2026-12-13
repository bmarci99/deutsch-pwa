// Exercise registry: mount any exercise (8 content types + dictation, copy, listen) and helpers to describe it.
//
//   const ctl = mountExercise(ex, { submit, changed });
//   ctl.el            → element to insert
//   ctl.auto          → true if the exercise submits itself (choice, error tap); no "Prüfen" button needed
//   ctl.canSubmit()   → bool (enable the Prüfen button)
//   ctl.response()    → response in the shape checker.check() expects
//   ctl.reveal(res)   → lock the inputs and paint correct / wrong marks in place
//   ctl.focus()       → focus the first input (no-op for tap types)
//
// The session runner calls checkExercise(ex, response) → checker result, then ctl.reveal(result).
import { check, checkText, diffWords, SCORE } from '../checker.js';
import { stripMd } from '../ui.js';
import choice from './choice.js';
import gap from './gap.js';
import order from './order.js';
import transform from './transform.js';
import translate from './translate.js';
import error from './error.js';
import match from './match.js';
import table from './table.js';
import dictation from './dictation.js';
import copy from './copy.js';
import listen from './listen.js';

const RENDERERS = { choice, gap, order, transform, translate, error, match, table, dictation, copy, listen };

export const TYPE_LABEL = {
  choice: 'Auswahl', gap: 'Lückentext', order: 'Satzbau', transform: 'Umformen', translate: 'Übersetzen',
  error: 'Fehlersuche', match: 'Zuordnen', table: 'Tabelle', dictation: 'Diktat',
  copy: 'Abschreiben', listen: 'Hörverstehen',
};

/**
 * Content files list the correct choice option first in most items, so options are shuffled every time an item is
 * shown (in place: options and answer stay consistent for checkExercise / expectedText on the same object).
 * der/die/das keep their fixed order.
 */
export function shuffleChoice(ex, random = Math.random) {
  if ((ex.type !== 'choice' && ex.type !== 'listen') || !Array.isArray(ex.options) || ex.options.length < 2) return ex;
  if (ex.options.length === 3 && ex.options.every((o) => ['der', 'die', 'das'].includes(o))) return ex;
  const correct = ex.options[ex.answer];
  const opts = [...ex.options];
  for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  ex.options = opts;
  ex.answer = opts.indexOf(correct);
  return ex;
}

/** Mount an exercise. hooks: {submit(): void, changed(): void}. */
export function mountExercise(ex, hooks = {}) {
  const r = RENDERERS[ex.type];
  if (!r) throw new Error(`Unbekannter Aufgabentyp: ${ex.type}`);
  shuffleChoice(ex);
  const api = { submit: hooks.submit || (() => {}), changed: hooks.changed || (() => {}) };
  const ctl = r(ex, api);
  ctl.type = ex.type;
  ctl.focus = ctl.focus || (() => {});
  ctl.auto = !!ctl.auto;
  return ctl;
}

/** Check any exercise (adds dictation to checker.check). */
export function checkExercise(ex, response) {
  if (ex.type === 'dictation') return checkText(response ?? '', ex.answers, { ignoreInitialCase: true, sentence: true });
  // copying is about exact spelling: no "ignore initial capital" leniency
  if (ex.type === 'copy') {
    const r = checkText(response ?? '', ex.answers, { sentence: true });
    if (r.result === 'correct' && r.flags?.case) return { ...r, result: 'almost', score: SCORE.almost, notices: ['Copy it exactly — capitalisation counts here (nouns and sentence starts are capitalised).'], diff: diffWords(response ?? '', r.matched) };
    return r;
  }
  if (ex.type === 'listen') return check({ ...ex, type: 'choice' }, response);
  return check(ex, response);
}

/** Fill the ___ gaps of a question with values (array). */
export function fillGaps(q, values) {
  let i = 0;
  return String(q || '').replace(/_{3,}/g, () => values[i++] ?? '…');
}

/** The complete correct German sentence (for TTS and feedback), or null if there is no single sentence. */
export function solutionText(ex) {
  switch (ex.type) {
    case 'choice': return ex.q?.includes('___') ? fillGaps(ex.q, [ex.options[ex.answer]]) : (ex.audio || null);
    case 'gap': return fillGaps(ex.q, ex.answers.map((a) => a[0]));
    case 'order': return ex.words.join(' ') + (ex.punct || '');
    case 'transform': case 'translate': case 'dictation': case 'copy': return ex.answers[0];
    case 'listen': return ex.audio;
    case 'error': return ex.tokens.map((t, i) => (i === ex.wrong ? keepPunct(t, ex.fix) : t)).join(' ');
    default: return null;
  }
}
const keepPunct = (tok, fix) => { const m = /[.,!?;:…"“”]+$/.exec(tok); return m && !fix.endsWith(m[0]) ? fix + m[0] : fix; };

/** What to speak for this exercise after answering (drill `audio` wins). */
export function audioText(ex) {
  if (ex.audio) return ex.audio;
  const s = solutionText(ex);
  return s ? stripMd(s) : null;
}

/** Plain-text prompt for the mistakes notebook. */
export function promptText(ex) {
  switch (ex.type) {
    case 'choice': case 'gap': return stripMd(ex.q) + (ex.hint ? ` ${ex.hint}` : '');
    case 'order': return ex.en ? `Satzbau: ${ex.en}` : 'Satzbau';
    case 'transform': return `${ex.instruction} ${ex.source}`;
    case 'translate': return ex.en;
    case 'error': return ex.tokens.join(' ');
    case 'match': return ex.instruction || 'Zuordnen';
    case 'table': return ex.caption || 'Tabelle';
    case 'dictation': return `Diktat: ${ex.answers[0]}`;
    case 'copy': return `Abschreiben: ${ex.answers[0]}`;
    case 'listen': return `Hören: ${ex.audio}`;
    default: return '';
  }
}

/** Expected answer as short text. */
export function expectedText(ex) {
  switch (ex.type) {
    case 'choice': case 'listen': return ex.options[ex.answer];
    case 'gap': return ex.answers.map((a) => a[0]).join(' · ');
    case 'error': return `${ex.tokens[ex.wrong]} → ${ex.fix}`;
    case 'match': return ex.pairs.map(([l, r]) => `${l} = ${r}`).join('; ');
    case 'table': return ex.caption || '';
    default: return solutionText(ex) || '';
  }
}

/** The user's response as short text. */
export function givenText(ex, response) {
  if (response == null) return '';
  switch (ex.type) {
    case 'choice': case 'listen': return ex.options[response] ?? '';
    case 'gap': return (Array.isArray(response) ? response : [response]).join(' · ');
    case 'order': return response.join(' ');
    case 'error': return `${ex.tokens[response.index] ?? ''}${response.fix ? ` → ${response.fix}` : ''}`;
    case 'match': return (Array.isArray(response) ? response : Object.entries(response)).map(([l, r]) => `${l} = ${r ?? '?'}`).join('; ');
    case 'table': return Object.values(response).join(' · ');
    default: return String(response);
  }
}

export { dictationFrom, dictationsFromTopic } from './dictation.js';
