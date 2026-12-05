// AI conversation partner for the Verhör tab: Gemini via Firebase AI Logic (free Spark plan, no API key in the app —
// Firebase holds the Gemini key; App Check proves requests come from this site). The Firebase SDK is loaded from
// Google's CDN only when the chat is opened — the rest of the app stays offline and dependency-free.
//
//   import { ai } from './ai.js';
//   ai.status()                                 // {ready, reason}  reason: 'config' | null
//   await ai.turn({ scenario, history, text })  // → {data, entry}  data = parsed reply, entry = model history entry
//   await ai.evaluate({ scenario, history })    // → summary {verdict, strengths[], focus[{topic, why}], words[{de,en}]}
//
// Pure helpers (buildSystem, parseTurn, parseSummary, mockTurn) are exported for tests.
import { FIREBASE, AI_CONFIG } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
const USAGE_KEY = 'dd.ai.usage';     // {day, n} — messages sent today (the free tier is limited per day)
const SKIP_KEY = 'dd.ai.skip';       // {model: untilTs} — a model that hit its limit is skipped for a while
const MAX_HISTORY = 24;              // entries sent to the model (≈12 exchanges) — keeps requests small

const ls = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
const today = () => new Date().toISOString().slice(0, 10);

// ------------------------------------------------------------------ prompt
const LEVEL = {
  B1: 'Speak B1 German: natural everyday sentences; subordinate clauses (weil, dass, wenn, als), Perfekt and Präteritum of common verbs are fine. Avoid rare idioms.',
  B2: 'Speak natural B2 German like a friendly native speaker: Konjunktiv II, Passiv, Nebensätze and common idioms are fine; avoid slang and very rare words.',
};

/** Compact grammar catalogue so the model can tag every mistake with one of the app's topic ids. */
export function topicCatalogue(topics) {
  return topics.map((t) => `${t.id} — ${t.title}`).join('\n');
}

/** System instruction for one scenario. scenario: see chat-scenarios.js. */
export function buildSystem(scenario, { topics = [], level = scenario.level || 'B1' } = {}) {
  const missions = (scenario.missions || []).map((m, i) => `${i}: ${m}`).join('\n');
  const secret = scenario.secret ? `\nSECRET (never reveal it unless the learner has worked it out or gives up and asks for the solution): ${scenario.secret}\n` : '';
  return `You are a German conversation partner inside a German-learning app. The learner is an adult (native Hungarian, fluent English) living in Frankfurt and preparing for B2. Address the learner with "du" unless your role clearly requires "Sie".

ROLE
${scenario.ai}
The learner plays: ${scenario.user}
Scene goal: ${scenario.goal}
${secret}
Stay in character at all times. Keep the scene moving: react to what the learner actually said, add one new detail or problem when it fits, and usually end with a question. Never lecture inside "reply".

LANGUAGE LEVEL
${LEVEL[level] || LEVEL.B1}
"reply": 1–3 short sentences (max ~45 words). Never put corrections, English or explanations in "reply".
"reply_en": a natural English translation of "reply".

CORRECTING THE LEARNER (every message)
Check grammar (case, gender, adjective endings, verb forms, tense, word order, separable verbs, prepositions), vocabulary, spelling (umlauts, noun capitalisation) and clear unnaturalness.
- "corrected": the learner's whole message as correct, natural German with their meaning. Unchanged if it was correct.
- "corrections": one entry per real mistake: "wrong" = the exact wrong fragment, "right" = the fix, "why" = ONE short English sentence with the rule (e.g. "mit always takes the dative: mit meinem Freund."), "topic" = the best-matching topic id from the catalogue below, or "" if none fits.
- Ignore missing final punctuation and a lowercase first letter of the message. Do not flag correct sentences just because another phrasing exists.
- If the learner writes English (or mixes it in), they don't know how to say it: put the natural German in "corrected", add one correction with "wrong" = the English part, "right" = the German, "why" = a short note on the key word or structure, topic "". Then reply as if they had said it in German.
- "praise": if the message was correct AND used something good (a Nebensatz, Konjunktiv, a nice idiom), a 2–5 word German compliment like "Schöner weil-Satz!"; otherwise "".

HINTS
"hints": two short example answers (German, learner level, max 12 words each) the learner could say next. Vary them.

MISSIONS
${missions ? `Mission list (index: task):\n${missions}\n"missions_done": indexes of ALL missions the learner has completed so far in the whole conversation (cumulative).` : '"missions_done": [] (this scene has no missions).'}
"finished": true only when the scene has reached its natural end (e.g. all missions done and you said goodbye); otherwise false.

${scenario.clueIds && scenario.clueIds.length ? `CLUES
"clues_found": the ids (from YOUR KNOWLEDGE list) of the clues your "reply" actually reveals in THIS message — usually [] or one id. Never list a clue you did not reveal.
` : '"clues_found": [].\n'}
GRAMMAR CATALOGUE (topic ids)
${topicCatalogue(topics)}

When the learner message is exactly "[START]", there is nothing to correct (corrected "", corrections []): open the scene in character.
Answer only with the JSON object.`;
}

export const EVAL_PROMPT = `[AUSWERTUNG] The conversation is over. Step out of the role and evaluate the learner's German in this conversation as a friendly tutor.
Return JSON: "verdict": one or two encouraging German sentences in the voice of your character; "strengths": 1–3 short English points about what went well;
"focus": up to 3 objects {"topic": topic id from the catalogue, "why": one short English sentence naming the recurring problem with an example from the chat};
"words": up to 6 useful German words or phrases from this conversation the learner should learn, as {"de": with article for nouns, "en": English};
"level": your estimate of the learner's level in this chat ("A2", "B1", "B1+", "B2" …).`;

// ------------------------------------------------------------------ response parsing
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const strip = (t) => String(t || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '');

/** Validate/normalise a turn reply. knownTopic(id) → bool drops invented topic ids. */
export function parseTurn(text, { knownTopic = () => true, missions = 0, clueIds = [] } = {}) {
  let d;
  try { d = JSON.parse(strip(text)); } catch { throw err('PARSE', 'Die Antwort war unlesbar. Bitte nochmal senden.'); }
  if (!d || typeof d.reply !== 'string' || !d.reply.trim()) throw err('PARSE', 'Die Antwort war unvollständig. Bitte nochmal senden.');
  const corrections = (Array.isArray(d.corrections) ? d.corrections : [])
    .map((c) => ({ wrong: str(c?.wrong), right: str(c?.right), why: str(c?.why), topic: knownTopic(str(c?.topic)) ? str(c?.topic) : '' }))
    .filter((c) => c.right && c.wrong && c.wrong !== c.right);
  const done = [...new Set((Array.isArray(d.missions_done) ? d.missions_done : []).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < missions))];
  return {
    corrected: str(d.corrected), corrections, praise: str(d.praise),
    reply: d.reply.trim(), reply_en: str(d.reply_en),
    hints: (Array.isArray(d.hints) ? d.hints : []).map(str).filter(Boolean).slice(0, 3),
    missions_done: done, finished: d.finished === true,
    clues_found: [...new Set((Array.isArray(d.clues_found) ? d.clues_found : []).map(str).filter((id) => clueIds.includes(id)))],
  };
}

export function parseSummary(text, { knownTopic = () => true } = {}) {
  let d;
  try { d = JSON.parse(strip(text)); } catch { throw err('PARSE', 'Die Auswertung war unlesbar. Bitte nochmal versuchen.'); }
  return {
    verdict: str(d?.verdict), level: str(d?.level),
    strengths: (Array.isArray(d?.strengths) ? d.strengths : []).map(str).filter(Boolean).slice(0, 3),
    focus: (Array.isArray(d?.focus) ? d.focus : []).map((f) => ({ topic: str(f?.topic), why: str(f?.why) })).filter((f) => f.why && knownTopic(f.topic)).slice(0, 3),
    words: (Array.isArray(d?.words) ? d.words : []).map((w) => ({ de: str(w?.de), en: str(w?.en) })).filter((w) => w.de).slice(0, 6),
  };
}

function err(code, message) { const e = new Error(message); e.code = code; return e; }

// ------------------------------------------------------------------ mock (dev/tests: localhost?mock or localStorage dd.ai.mock=1)
const MOCK_REPLIES = [
  ['Interessant! Und was hast du danach gemacht?', 'Interesting! And what did you do after that?'],
  ['Moment mal … das passt nicht zusammen. Erzähl mir mehr!', "Wait a moment … that doesn't add up. Tell me more!"],
  ['Gut kombiniert! Wer könnte das sonst gewusst haben?', 'Well deduced! Who else could have known that?'],
];
let mockN = 0;
/** Deterministic fake reply: flags "mit mein…" (dative) and "gegeht" (Perfekt) so the UI can be tested offline. */
export function mockTurn(text, { missions = 0, done = [], clueIds = [] } = {}) {
  const corrections = [];
  const m = /\bmit (mein|dein|sein|ihr|unser)(e|en)?\b/i.exec(text);
  if (m) corrections.push({ wrong: m[0], right: `mit ${m[1]}em`, why: 'mit always takes the dative: mit meinem/meiner …', topic: 'a2-dative-prepositions' });
  if (/gegeht/.test(text)) corrections.push({ wrong: 'gegeht', right: 'gegangen', why: 'gehen is irregular: Partizip II gegangen (and Perfekt with sein).', topic: 'a2-perfekt' });
  let corrected = text;
  for (const c of corrections) corrected = corrected.replace(c.wrong, c.right);
  const [reply, en] = text === '[START]' ? ['Hallo! Schön, dass du da bist. Was gibt es Neues?', "Hi! Nice that you're here. What's new?"] : MOCK_REPLIES[mockN++ % MOCK_REPLIES.length];
  const next = text === '[START]' ? done : [...new Set([...done, done.length])].filter((i) => i < missions);
  return JSON.stringify({
    corrected: text === '[START]' ? '' : corrected, corrections, praise: corrections.length || text === '[START]' ? '' : 'Schön gesagt!',
    reply, reply_en: en, hints: ['Ich weiß es leider nicht genau.', 'Das war gestern Abend gegen acht.'], missions_done: next, finished: false,
    clues_found: text.includes('?') && clueIds.length ? [clueIds[mockN % clueIds.length]] : [],
  });
}
const MOCK_SUMMARY = JSON.stringify({
  verdict: 'Starke Ermittlungsarbeit! Mit dem Dativ hast du noch kleine Spuren übersehen.', level: 'B1',
  strengths: ['Good use of weil-clauses', 'You kept the conversation going with questions'],
  focus: [{ topic: 'a2-dative-prepositions', why: 'After mit you often used the accusative: "mit meinen Freund" → "mit meinem Freund".' }],
  words: [{ de: 'der Zeuge', en: 'witness' }, { de: 'das Alibi', en: 'alibi' }],
});

// ------------------------------------------------------------------ Firebase AI Logic client
let client = null;
async function getClient() {
  const cfg = FIREBASE && FIREBASE.appId ? FIREBASE : null;
  if (!cfg) throw err('CONFIG', 'Die KI ist noch nicht eingerichtet (Firebase AI Logic).');
  if (client) return client;
  let appMod, aiMod;
  try { [appMod, aiMod] = await Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-ai.js`)]); }
  catch { throw err('NETWORK', 'Keine Verbindung — das Verhör braucht Internet.'); }
  const app = appMod.initializeApp(cfg, 'verhoer');
  if (AI_CONFIG.recaptchaSiteKey) {
    const ac = await import(`${SDK}firebase-app-check.js`);
    const Provider = AI_CONFIG.recaptchaEnterprise ? ac.ReCaptchaEnterpriseProvider : ac.ReCaptchaV3Provider; // v3: free, no billing
    ac.initializeAppCheck(app, { provider: new Provider(AI_CONFIG.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
  }
  const gen = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend() });
  client = { mod: aiMod, gen };
  return client;
}

function mapError(e) {
  if (e && e.code && /^[A-Z]+$/.test(e.code)) return e;
  const m = String((e && (e.message || e.code)) || e);
  console.warn('[ai]', m);
  if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit|too many/i.test(m)) return err('RATE', 'Tageslimit der kostenlosen KI erreicht — morgen geht das Verhör weiter.');
  if (/app.?check|attestation|unauthenticated|401/i.test(m)) return err('APPCHECK', 'App Check hat die Anfrage blockiert (Einrichtung prüfen).');
  if (/genai config not found|SERVICE_DISABLED|not enabled|PERMISSION_DENIED|403|api-not-enabled/i.test(m)) return err('CONFIG', 'Firebase AI Logic ist noch nicht aktiviert.');
  if (/not found|404|model/i.test(m)) return err('MODEL', 'Dieses KI-Modell ist nicht verfügbar.');
  if (/SAFETY|blocked/i.test(m)) return err('SAFETY', 'Darauf darf die KI nicht antworten — versuch es anders.');
  if (/fetch|network|offline/i.test(m)) return err('NETWORK', 'Keine Verbindung — das Verhör braucht Internet.');
  return err('UNKNOWN', `KI-Fehler: ${m.slice(0, 140)}`);
}

/** Alternate user/model strictly, starting with a user entry (Gemini rejects anything else). */
export function tidyHistory(h) {
  const out = [];
  for (const m of h) { if (out.length && out[out.length - 1].role === m.role) out[out.length - 1] = m; else out.push(m); }
  while (out.length && out[0].role !== 'user') out.shift();
  const tail = out.slice(-MAX_HISTORY);
  while (tail.length && tail[0].role !== 'user') tail.shift();
  return tail;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(err('TIMEOUT', 'Die KI antwortet gerade nicht. Bitte nochmal senden.')), ms))]);

async function generate({ system, contents }) {
  const { mod, gen } = await getClient();
  const models = AI_CONFIG.models || [];
  const skip = ls.get(SKIP_KEY, {});
  const now = Date.now();
  const order = models.filter((m) => !(skip[m] > now));
  let last;
  for (const name of order.length ? order : models) {
    try {
      const model = mod.getGenerativeModel(gen, { model: name, systemInstruction: system, generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } });
      const res = await withTimeout(model.generateContent({ contents }), 25000);
      return res.response.text();
    } catch (e) {
      last = mapError(e);
      if (!['RATE', 'MODEL', 'TIMEOUT', 'UNKNOWN'].includes(last.code)) throw last;
      skip[name] = Date.now() + (last.code === 'RATE' ? 60 : 3) * 60000;
      ls.set(SKIP_KEY, skip);
    }
  }
  throw last || err('CONFIG', 'Kein KI-Modell konfiguriert.');
}

const mockOn = () => {
  try { return localStorage.getItem('dd.ai.mock') === '1' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]mock\b/.test(location.search)); } catch { return false; }
};

function countUse() {
  const u = ls.get(USAGE_KEY, {});
  const n = u.day === today() ? (u.n || 0) + 1 : 1;
  ls.set(USAGE_KEY, { day: today(), n });
}

export const ai = {
  get mock() { return mockOn(); },
  status() {
    if (mockOn()) return { ready: true, reason: null };
    return FIREBASE && FIREBASE.appId && (AI_CONFIG.models || []).length ? { ready: true, reason: null } : { ready: false, reason: 'config' };
  },
  usedToday() { const u = ls.get(USAGE_KEY, {}); return u.day === today() ? u.n || 0 : 0; },
  /** Pre-load the SDK while the user reads the scene intro. */
  warm() { if (!mockOn() && ai.status().ready) getClient().catch(() => {}); },

  /** One exchange. history: [{role:'user'|'model', parts:[{text}]}] (without the new message). */
  async turn({ scenario, history, text, topics, knownTopic, done = [] }) {
    const user = { role: 'user', parts: [{ text }] };
    const missions = (scenario.missions || []).length;
    let raw;
    if (mockOn()) { await new Promise((r) => setTimeout(r, 450)); raw = mockTurn(text, { missions, done, clueIds: scenario.clueIds || [] }); }
    else {
      try { raw = await generate({ system: buildSystem(scenario, { topics }), contents: tidyHistory([...history, user]) }); }
      catch (e) { throw mapError(e); }
    }
    countUse();
    const data = parseTurn(raw, { knownTopic, missions, clueIds: scenario.clueIds || [] });
    data.missions_done = [...new Set([...done, ...data.missions_done])];
    return { data, user, entry: { role: 'model', parts: [{ text: raw }] } };
  },

  async evaluate({ scenario, history, topics, knownTopic }) {
    let raw;
    if (mockOn()) { await new Promise((r) => setTimeout(r, 450)); raw = MOCK_SUMMARY; }
    else {
      try { raw = await generate({ system: buildSystem(scenario, { topics }), contents: tidyHistory([...history, { role: 'user', parts: [{ text: EVAL_PROMPT }] }]) }); }
      catch (e) { throw mapError(e); }
    }
    countUse();
    return parseSummary(raw, { knownTopic });
  },
};
