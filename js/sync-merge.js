// Pure three-way merge of progress states for cloud sync (no DOM, no network — unit-tested in tests/sync.test.mjs).
//
// mergeStates(base, local, remote) → merged
//   base   = the merged state at the last successful sync on THIS device (null on first sync)
//   local  = this device's current state
//   remote = the state currently stored in the cloud (null if none yet)
// Counters (XP, answers, attempts …) are combined as remote + (local − base), so practice done on two devices is
// added up rather than overwritten, and re-running a sync never double-counts. Everything else is "latest wins"
// (SRS cards by last review, mistakes/topics by lastAt, settings by settingsAt).
import { migrate, dayKey, MAX_ATTEMPTS } from './store.js';

export const CLOUD_ATTEMPTS = 2000; // attempts log kept in the cloud copy (the device keeps up to MAX_ATTEMPTS)

const DAY_COUNTERS = ['xp', 'answers', 'correct', 'almost', 'wrong', 'newWords', 'ms'];
const TOPIC_COUNTERS = ['attempts', 'correct', 'sessions'];
const DRILL_COUNTERS = ['attempts', 'correct'];
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const clone = (o) => JSON.parse(JSON.stringify(o));

/** remote + (local − base), never below the larger of the two sides' "known" minimum (0). */
function counter(b, l, r) {
  return Math.max(0, num(r) + (num(l) - num(b)));
}

function mergeCounters(keys, b = {}, l = {}, r = {}) {
  const out = {};
  for (const k of keys) out[k] = counter(b?.[k], l?.[k], r?.[k]);
  return out;
}

function mergeDays(b = {}, l = {}, r = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const d = mergeCounters(DAY_COUNTERS, b[k], l[k], r[k]);
    d.goalMet = !!(l[k]?.goalMet || r[k]?.goalMet);
    // today's lesson: steps finished on either device stay finished (earliest time wins)
    const ls = l[k]?.steps, rs = r[k]?.steps;
    if (ls || rs) {
      d.steps = {};
      for (const [id, t] of [...Object.entries(rs || {}), ...Object.entries(ls || {})]) d.steps[id] = d.steps[id] ? Math.min(d.steps[id], t) : t;
    }
    out[k] = d;
  }
  return out;
}

function mergeTopics(b = {}, l = {}, r = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const lt = l[k], rt = r[k];
    const newer = !rt ? lt : !lt ? rt : (num(lt.lastAt) >= num(rt.lastAt) ? lt : rt);
    const older = newer === lt ? rt : lt;
    const t = { ...clone(newer), ...mergeCounters(TOPIC_COUNTERS, b[k], lt, rt) };
    t.acc = t.attempts ? t.correct / t.attempts : 0;
    t.ex = { ...(older?.ex || {}), ...(newer?.ex || {}) };
    t.lessonRead = !!(lt?.lessonRead || rt?.lessonRead);
    t.best = Math.max(num(lt?.best), num(rt?.best));
    t.lastAt = Math.max(num(lt?.lastAt), num(rt?.lastAt));
    out[k] = t;
  }
  return out;
}

function mergeDrills(b = {}, l = {}, r = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    out[k] = { ...mergeCounters(DRILL_COUNTERS, b[k], l[k], r[k]), lastAt: Math.max(num(l[k]?.lastAt), num(r[k]?.lastAt)) };
  }
  return out;
}

function mergeCards(l = {}, r = {}) {
  const out = { ...r };
  for (const [id, c] of Object.entries(l)) {
    const o = r[id];
    if (!o || num(c.last) > num(o.last) || (num(c.last) === num(o.last) && num(c.reps) > num(o.reps))) out[id] = c;
  }
  return out;
}

/** Mistakes: latest version wins; a mistake deleted on one device stays deleted (it was in base, now gone). */
function mergeMistakes(b = {}, l = {}, r = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const lm = l[id], rm = r[id];
    if (!lm && b[id] && rm && num(rm.lastAt) <= num(b[id].lastAt)) continue; // deleted here, unchanged there
    if (!rm && b[id] && lm && num(lm.lastAt) <= num(b[id].lastAt)) continue; // deleted there, unchanged here
    out[id] = !rm ? lm : !lm ? rm : (num(lm.lastAt) >= num(rm.lastAt) ? lm : rm);
  }
  return out;
}

/** "Lernen" marks from Wörter sortieren: union of both sides; a mark removed on one device (it was in base) stays removed
 *  unless the other device set it again after the base. */
function mergeLater(b = {}, l = {}, r = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    if (!(k in l) && k in b && num(r[k]) <= num(b[k])) continue;
    if (!(k in r) && k in b && num(l[k]) <= num(b[k])) continue;
    out[k] = Math.max(num(l[k]), num(r[k]));
  }
  return out;
}

function mergeAttempts(l = [], r = []) {
  const seen = new Set();
  const all = [];
  for (const a of [...r, ...l]) {
    const k = `${a.t}|${a.id}|${a.result}`;
    if (seen.has(k)) continue;
    seen.add(k);
    all.push(a);
  }
  return all.sort((x, y) => num(x.t) - num(y.t)).slice(-MAX_ATTEMPTS);
}

/** Streak from the merged day log: consecutive practice days ending today (or yesterday). */
export function streakFromDays(days, best = 0, now = Date.now()) {
  const active = (k) => num(days[k]?.answers) > 0 || num(days[k]?.xp) > 0;
  const keys = Object.keys(days).filter(active).sort();
  const lastDay = keys.length ? keys[keys.length - 1] : null;
  const prev = (k) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12).getTime()); };
  const today = dayKey(now);
  let current = 0;
  if (lastDay && (lastDay === today || lastDay === prev(today))) {
    for (let k = lastDay; active(k); k = prev(k)) current++;
  }
  // longest run anywhere in the log
  let run = 0, longest = 0, last = null;
  for (const k of keys) { run = last && prev(k) === last ? run + 1 : 1; longest = Math.max(longest, run); last = k; }
  return { current, best: Math.max(num(best), longest, current), lastDay };
}

export function mergeStates(base, local, remote, now = Date.now()) {
  const L = migrate(local, now);
  if (!remote) return L;
  const R = migrate(remote, now);
  const B = base ? migrate(base, now) : migrate(null, now);
  if (!base) { B.xp = 0; } // first sync: everything local is new
  const m = migrate(null, now);
  m.createdAt = Math.min(num(L.createdAt) || now, num(R.createdAt) || now);
  m.settings = num(L.settingsAt) >= num(R.settingsAt) ? { ...R.settings, ...L.settings } : { ...L.settings, ...R.settings };
  m.settingsAt = Math.max(num(L.settingsAt), num(R.settingsAt));
  m.xp = counter(B.xp, L.xp, R.xp);
  m.days = mergeDays(B.days, L.days, R.days);
  m.topics = mergeTopics(B.topics, L.topics, R.topics);
  m.drills = mergeDrills(B.drills, L.drills, R.drills);
  m.cards = mergeCards(L.cards, R.cards);
  m.mistakes = mergeMistakes(B.mistakes, L.mistakes, R.mistakes);
  m.later = mergeLater(B.later, L.later, R.later);
  m.attempts = mergeAttempts(L.attempts, R.attempts);
  m.streak = streakFromDays(m.days, Math.max(num(L.streak?.best), num(R.streak?.best)), now);
  m.updatedAt = now;
  return m;
}

/** What goes to the cloud (attempts log trimmed to keep the document small). */
export function cloudCopy(state) {
  const s = { ...state, attempts: (state.attempts || []).slice(-CLOUD_ATTEMPTS) };
  return s;
}
