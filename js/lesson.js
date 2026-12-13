// Heutige Lektion: a ~30-minute course for the day, so you never have to decide what to practise.
//
//   lessonPlan({content, store})          → [{id, title, sub, min, ic, done, skip, href?}]
//   await buildStep(id, {content, store}) → session source (sources.js shape) | {href} for non-session steps
//
// Steps (in order): Wiederholung → Grammatik → Neue Wörter → Hören & Abschreiben → Lernwörter / Slang → Alltagsdeutsch.
// A step counts as done when its session is finished (store.markLessonStep, synced across devices per day).
import * as srs from './srs.js';
import { makeRng } from './drills/index.js';
import { recommendedTopic, lastTopic, noteTopic } from './progress.js';
import { topicSource, mistakesSource, dailyCounts } from './sources.js';
import { sentencePool, copyItems, listenItems } from './sentences.js';
import { buildFocusItems } from './screens/vocab.js';
import { listItems } from './screens/liste.js';
import { extra } from './extra.js';

const rng = () => makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));

function grammarTopic() {
  const last = lastTopic();
  return last && last.mastery < 0.85 ? last : recommendedTopic();
}

export function lessonPlan({ content, store }) {
  const done = store.lessonSteps();
  const counts = dailyCounts({ content, store });
  const mistakes = store.mistakes().filter((m) => m.card).length;
  const topic = grammarTopic();
  const newLeft = Math.max(0, (store.settings.newWordsPerDay ?? 10) - (store.today().newWords || 0));
  const focusN = store.laterKeys().length;
  const slang = extra.list('slang');
  const steps = [
    {
      id: 'review', title: 'Wiederholung', ic: 'repeat', min: 6,
      sub: counts.due ? `${Math.min(counts.due, 25)} fällige Karten${mistakes ? ' + Fehler' : ''}` : mistakes ? `${Math.min(mistakes, 12)} offene Fehler` : 'Nichts fällig — übersprungen',
      skip: !counts.due && !mistakes,
    },
    {
      id: 'grammar', title: 'Grammatik', ic: 'book', min: 8,
      sub: topic ? `${topic.title} · 12 Aufgaben` : 'Alle Themen gemeistert!',
      topic: topic || null, skip: !topic,
      lessonUnread: topic ? !store.topicStats(topic.id)?.lessonRead : false,
    },
    { id: 'words', title: 'Neue Wörter', ic: 'sparkles', min: 6, sub: `${Math.max(5, Math.min(8, newLeft || 5))} Wörter: ansehen, anhören, abfragen`, skip: !content.words.length },
    { id: 'ear', title: 'Hören & Abschreiben', ic: 'headphones', min: 4, sub: '4 Sätze verstehen, 4 Sätze genau abschreiben' },
    focusN >= 4
      ? { id: 'extra', title: 'Meine Lernwörter', ic: 'star', min: 3, sub: `8 Aufgaben aus deinen ${focusN} Lernwörtern` }
      : { id: 'extra', title: 'Slang & Umgangssprache', ic: 'chat', min: 3, sub: 'Wie man wirklich redet — 6 Wendungen', skip: !slang },
    { id: 'feed', title: 'Alltagsdeutsch lesen', ic: 'feed', min: 3, sub: '3 Posts mit echtem Alltagsdeutsch', href: '#/feed?lesson=1' },
  ];
  for (const s of steps) s.done = !!done[s.id];
  return steps;
}

/** Summary for the home card. */
export function lessonSummary(ctx) {
  const steps = lessonPlan(ctx).filter((s) => !s.skip);
  const doneN = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done) || null;
  const minLeft = steps.filter((s) => !s.done).reduce((a, s) => a + s.min, 0);
  return { steps, doneN, total: steps.length, next, minLeft, complete: !next };
}

/** Session source for one step (or {href} for the feed step). */
export async function buildStep(id, { content, store }) {
  const r = rng();
  const base = { lessonStep: id, back: 'lektion' };
  if (id === 'review') {
    const { items } = await srs.buildDailySession({ content, store, rng: r, maxReviews: 25, newWords: 0, weakExercises: 0 });
    if (items.length < 12) {
      const mist = await mistakesSource({ content, store });
      const have = new Set(items.map((i) => i.cardId));
      items.push(...mist.items.filter((i) => !have.has(i.cardId)).slice(0, 12 - Math.min(items.length, 12)));
    }
    return { ...base, title: 'Wiederholung', kicker: 'Lektion · Schritt 1', items, empty: 'Nichts zu wiederholen — sauber!' };
  }
  if (id === 'grammar') {
    const t = grammarTopic();
    if (!t) return { ...base, title: 'Grammatik', items: [], empty: 'Alle Themen gemeistert!' };
    const src = await topicSource({ content, store, topicId: t.id, mode: '20' });
    const tp = await content.getTopic(t.id);
    if (tp) noteTopic(tp);
    return { ...src, ...base, kicker: 'Lektion · Grammatik', items: src.items.slice(0, 12) };
  }
  if (id === 'words') {
    const left = Math.max(0, (store.settings.newWordsPerDay ?? 10) - (store.today().newWords || 0));
    const { items } = await srs.buildDailySession({ content, store, rng: r, maxReviews: 0, weakExercises: 0, newWords: Math.max(5, Math.min(8, left || 5)) });
    // a second pass: produce the new words (en→de) after meeting them
    const again = items.filter((i) => i.intro).map((i) => ({ ...i, intro: false, cardId: srs.cardId.word(i.word.key, 'en-de'), dir: 'en-de', source: 'new', exercise: null }));
    const { wordExercise } = await import('./drills/index.js');
    for (const a of again) a.exercise = wordExercise(a.word, 'en-de', { content, rng: r });
    return { ...base, title: 'Neue Wörter', kicker: 'Lektion · Wortschatz', items: [...items, ...r.shuffle(again)] };
  }
  if (id === 'ear') {
    let pool = sentencePool({ content, store, scope: 'known' });
    if (pool.length < 20) pool = sentencePool({ content, store, scope: 'level' });
    const ls = listenItems(pool, r, 4), cs = copyItems(pool, r, 4);
    const items = [];
    for (let i = 0; i < 4; i++) { if (ls[i]) items.push(ls[i]); if (cs[i]) items.push(cs[i]); }
    return { ...base, title: 'Hören & Abschreiben', kicker: 'Lektion · Hören', items };
  }
  if (id === 'extra') {
    if (store.laterKeys().length >= 4) return { ...base, title: 'Meine Lernwörter', kicker: 'Lektion · Lernwörter', items: buildFocusItems({ content, store, n: 6, rng: r }).slice(0, 10) };
    const list = extra.list('slang');
    return { ...base, title: list?.title || 'Slang', kicker: 'Lektion · Umgangssprache', items: list ? listItems({ content, store, list, n: 6, rng: r }) : [] };
  }
  if (id === 'feed') return { href: '#/feed?lesson=1' };
  return { ...base, title: 'Lektion', items: [] };
}

export const LESSON_STEP_IDS = ['review', 'grammar', 'words', 'ear', 'extra', 'feed'];
