// Special word lists (Umgangssprache & Slang, Kultur & Alltag) and the Alltagsdeutsch feed.
//
//   await extra.load(content)        // at boot: lists → registered in content._wordByKey (lookup only, like Conan words)
//   extra.lists()                    // [{id, title, words}]
//   extra.list('slang')              // one list (or null)
//   await extra.feed(content)        // {authors: Map, posts: [...]}, loaded lazily on first use
//   extra.lookup(content, token, ctx)// meaning of a tapped word in the feed → {de, en, word?, src} | null
//
// List words keep the SRS key '<list>:<de>|<pos>' (docs/CONTENT_SPEC.md §5), so a list word never collides with the
// same lemma in the core vocabulary (e.g. slang "Kohle" = money vs. core "Kohle" = coal).
import { fold } from './checker.js';
import { PEOPLE } from './voice.js';

export const LIST_IDS = ['slang', 'kultur'];

/** Feed text for speech (and for the recordings): no emoji, hashtags read as words. */
export const speakable = (s) => String(s || '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/#(\p{L})/gu, '$1').replace(/\s+/g, ' ').trim();
/** Recorded voice slot of a feed author (authors[].voice → voice.js PEOPLE), or undefined (→ device voice). */
export const authorVoice = (a) => (a && PEOPLE[a.voice]) || undefined;
const FEED_FILES = ['extra/feed-1.json', 'extra/feed-2.json'];

export const REG_LABEL = {
  ugs: { label: 'ugs.', title: 'umgangssprachlich', en: 'casual — fine with friends, colleagues you know well', cls: 'r-ugs' },
  salopp: { label: 'salopp', title: 'sehr locker', en: 'very casual — only with friends', cls: 'r-salopp' },
  jugend: { label: 'Jugend', title: 'Jugendsprache', en: 'youth slang — sounds odd from adults unless ironic', cls: 'r-jugend' },
  derb: { label: 'derb', title: 'derb / vulgär', en: 'crude — understand it, use it with care', cls: 'r-derb' },
  regional: { label: 'regional', title: 'regional', en: 'regional — e.g. Hessian / Frankfurt or southern', cls: 'r-regional' },
  neutral: { label: 'neutral', title: 'neutral', en: 'neutral — fine everywhere', cls: 'r-neutral' },
};

const state = { lists: new Map(), feed: null, feedPending: null, forms: null, adj: null, pl: null };

function register(content, file) {
  if (!file || !Array.isArray(file.words) || !file.list) return null;
  const id = file.list;
  const words = [];
  for (const w of file.words) {
    if (!w || typeof w.de !== 'string' || !w.pos) continue;
    const key = `${id}:${w.de}|${w.pos}`;
    const word = { ...w, key, shard: id, list: id, lvl: w.lvl || 'B1', topic: w.cat || 'Sonstiges' };
    words.push(word);
    if (content?._wordByKey && !content._wordByKey.has(key)) content._wordByKey.set(key, word);
  }
  const cats = [...new Set(words.map((w) => w.cat).filter(Boolean))];
  const list = { id, title: file.title || id, en: file.en || '', words, cats };
  state.lists.set(id, list);
  return list;
}

async function load(content) {
  const files = await Promise.all(LIST_IDS.map((id) => content.getFile(`extra/${id}.json`).catch(() => null)));
  files.forEach((f) => register(content, f));
  return lists();
}

function lists() { return LIST_IDS.map((id) => state.lists.get(id)).filter(Boolean); }
function list(id) { return state.lists.get(id) || null; }
function isListKey(key) { return /^[a-z]+:/.test(String(key || '')) && LIST_IDS.includes(String(key).split(':')[0]); }

// ---------------------------------------------------------------------------------------------- feed
async function feed(content) {
  if (state.feed) return state.feed;
  if (!state.feedPending) {
    state.feedPending = Promise.all(FEED_FILES.map((p) => content.getFile(p).catch(() => null))).then((files) => {
      const authors = new Map();
      const posts = [];
      for (const f of files) {
        if (!f) continue;
        for (const a of f.authors || []) authors.set(a.id, a);
        for (const p of f.posts || []) posts.push(p);
      }
      // interleave the two files so neither "batch" dominates the top of the feed
      const a = posts.filter((p) => /^p/.test(p.id)), b = posts.filter((p) => !/^p/.test(p.id));
      const mixed = [];
      for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) mixed.push(a[i]); if (b[i]) mixed.push(b[i]); }
      state.feed = { authors, posts: mixed };
      return state.feed;
    });
  }
  return state.feedPending;
}
/** For tests: inject feed data directly. */
function setFeed(f) { state.feed = f; }

// ---------------------------------------------------------------------------------------------- lookup
const strip = (s) => String(s || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** Reverse index of conjugated forms → infinitive (from verbs.json), built once. */
function verbForms(content) {
  if (state.forms) return state.forms;
  const m = new Map();
  const add = (form, inf) => {
    if (!form) return;
    const first = form.split(' ')[0].toLowerCase(); // "hole ab" → "hole" (separable verbs: prefix is elsewhere)
    if (!m.has(first)) m.set(first, inf);
  };
  for (const v of content.verbs || []) {
    for (const k of ['pres', 'prt', 'k2', 'k1', 'imp']) for (const f of v[k] || []) add(f, v.inf);
    add(v.pp, v.inf);
    m.set(v.inf.toLowerCase(), v.inf);
  }
  state.forms = m;
  return m;
}

const ART = (form, info) => [form, info];
const FUNCTION_WORDS = {
  der: ART('der', 'the (masc. nom. / fem. dat. & gen. / plural gen.)'), die: ART('die', 'the (fem. / plural, nom. & acc.)'),
  das: ART('das', 'the (neuter, nom. & acc.); also: that'), den: ART('den', 'the (masc. acc. / plural dat.)'),
  dem: ART('dem', 'the (masc. & neuter dative)'), des: ART('des', 'of the (masc. & neuter genitive)'),
  ein: ART('ein', 'a, an (masc. nom. / neuter nom. & acc.)'), eine: ART('eine', 'a, an (fem. nom. & acc.)'),
  einen: ART('einen', 'a, an (masc. accusative)'), einem: ART('einem', 'a, an (masc. & neuter dative)'),
  einer: ART('einer', 'a, an (fem. dative & genitive); also: one (of them)'), eines: ART('eines', 'of a (masc. & neuter genitive)'),
  jeder: ART('jeder', 'every, each'), jede: ART('jede', 'every, each (fem.)'), jedes: ART('jedes', 'every, each (neuter)'),
  jeden: ART('jeden', 'every, each (masc. acc.: jeden Tag = every day)'), jedem: ART('jedem', 'every, each (dative)'),
  dieser: ART('dieser', 'this'), diese: ART('diese', 'this (fem.) / these'), dieses: ART('dieses', 'this (neuter)'),
  diesen: ART('diesen', 'this (masc. acc.) / these (dat.)'), diesem: ART('diesem', 'this (dative)'),
  "is'": ART('ist', 'is (spoken: is\')'), 'is': ART('ist', 'is (spoken)'), "'ne": ART('eine', 'a (spoken: \'ne = eine)'),
  "'nen": ART('einen', 'a (spoken: \'nen = einen)'), "'n": ART('ein / einen', 'a (spoken)'), 'nen': ART('einen', 'a (spoken: \'nen = einen)'),
  'ne': ART('eine', 'a (spoken: \'ne = eine); also: right? (tag question)'), 'ner': ART('einer', 'a (spoken: \'ner = einer)'),
  'nem': ART('einem', 'a (spoken: \'nem = einem)'), 'un': ART('und', 'and (Hessian/spoken)'), 'heut': ART('heute', 'today (spoken)'),
  'mer': ART('wir / man', 'we / one (Hessian, spoken)'), 'net': ART('nicht', 'not (Hessian, southern)'), 'nix': ART('nichts', 'nothing (spoken)'),
  'bisschen': ART('ein bisschen', 'a bit, a little'), 'hallo': ART('hallo', 'hello'), 'willkommen': ART('willkommen', 'welcome'),
  'drin': ART('drin (= darin)', 'in it, inside (spoken)'), 'oh': ART('oh', 'oh'), 'ah': ART('ah', 'ah'), 'ach': ART('ach', 'oh (resigned, surprised: "ach so" = I see)'),
  'allem': ART('alles (dat.: mit allem)', 'everything'), 'vorm': ART('vor dem', 'in front of the / before the (vorm = vor dem)'),
  'okay': ART('okay', 'okay'), 'ok': ART('okay', 'okay'), 'haha': ART('haha', 'laughing'), 'hahaha': ART('haha', 'laughing'),
};

/** Reverse index of noun plurals → noun (+ dative plural with -n), built once. */
function plurals(content) {
  if (state.pl) return state.pl;
  const m = new Map();
  for (const w of content.words) {
    if (w.pos !== 'noun' || !w.pl || w.pl === '-' || /\s/.test(w.pl)) continue;
    const p = w.pl.toLowerCase();
    if (!m.has(p)) m.set(p, w);
    if (!/[ns]$/.test(p) && !m.has(`${p}n`)) m.set(`${p}n`, w);
  }
  state.pl = m;
  return m;
}

/** Reverse index of comparatives/superlatives (+ adjective endings) → adjective word, built once. */
function adjForms(content) {
  if (state.adj) return state.adj;
  const m = new Map();
  const add = (form, w) => { if (form && !m.has(form)) m.set(form, w); };
  for (const w of content.words) {
    if (w.pos !== 'adj' || !w.comp) continue;
    const comp = String(w.comp).toLowerCase();                                   // besser
    const sup = String(w.sup || '').toLowerCase().replace(/^am\s+/, '').replace(/en$/, ''); // am besten → best
    for (const e of ['', 'e', 'en', 'er', 'es', 'em']) { add(comp + e, w); if (sup) add(sup + (e || 'e'), w); }
    if (sup) add(`${sup}en`, w);
  }
  state.adj = m;
  return m;
}

/** Candidate lemmas for an inflected form (adjective / noun endings). */
function stems(t) {
  const out = [t];
  for (const suf of ['en', 'em', 'er', 'es', 'e', 'n', 's']) if (t.length > suf.length + 2 && t.endsWith(suf)) out.push(t.slice(0, -suf.length));
  return out;
}

/**
 * Meaning of a token in a feed post.
 * ctx: {post} — the post's own gloss entries win (they explain the phrase as used there).
 * ctx.inGloss: false when the tapped word is outside every glossed phrase of the post.
 * Returns {de, en, word?, src:'gloss'|'grammar'|'list'|'vocab'|'verb', form?} or null.
 */
function lookup(content, token, ctx = {}) {
  let raw = strip(token);
  if (!raw) return null;
  // spoken contractions with an apostrophe: hat's → hat, nach'm → nach, geht's → geht
  if (/['’](s|m|n|ne|nen)$/i.test(raw) && !FUNCTION_WORDS[raw.toLowerCase()]) {
    const r0 = lookup(content, raw.replace(/['’](s|m|n|ne|nen)$/i, ''), { ...ctx, inGloss: ctx.inGloss });
    if (r0) return { ...r0, form: raw };
  }
  const low = raw.toLowerCase();
  // 1. a gloss of this post containing the token (only when the tapped word sits inside that glossed phrase —
  //    otherwise "ich" anywhere would show the meaning of some long glossed phrase)
  for (const g of ctx.inGloss === false ? [] : ctx.post?.gloss || []) {
    const words = g.de.toLowerCase().split(/[\s,.!?…'’-]+/).map(strip).filter(Boolean);
    if (words.includes(low)) return { de: g.de, en: g.en, src: 'gloss' };
  }
  // 1b. articles, determiners and spoken contractions (not lemmas in the vocabulary)
  const fw = FUNCTION_WORDS[low];
  if (fw) return { de: fw[0], en: fw[1], src: 'grammar', form: raw };
  // 2. special lists (slang first: the feed is casual speech)
  for (const l of lists()) {
    const w = l.words.find((x) => fold(x.de) === fold(raw));
    if (w) return { de: w.de, en: w.en, word: w, src: 'list' };
  }
  // 3. core vocabulary: exact, then nouns (capitalised), then stripped endings
  // A capitalised word is most likely a noun (or sentence-initial): nouns and noun plurals first (Tagen → Tag, not tagen).
  const cap = /^\p{Lu}/u.test(raw);
  const exact = (de) => content.words.find((w) => w.de === de);
  const exactNoun = (de) => content.words.find((w) => w.de === de && w.pos === 'noun');
  const loose = (de) => content.words.find((w) => w.de.toLowerCase() === de.toLowerCase());
  const pl = plurals(content).get(low);
  let w = cap ? exactNoun(raw) || (pl ? null : exact(raw)) : exact(raw);
  if (!w && cap && pl) return { de: pl.de, en: pl.en, word: pl, src: 'vocab', form: raw };
  if (!w) w = loose(raw);
  if (!w) for (const st of stems(raw).slice(1)) { w = (cap && exactNoun(st)) || exact(st) || loose(st); if (w) break; }
  if (w) return { de: w.de, en: w.en, word: w, src: 'vocab', form: w.de.toLowerCase() === low ? undefined : raw };
  // 3a. noun plurals (Wörter → Wort, dative plural Wörtern too)
  if (pl) return { de: pl.de, en: pl.en, word: pl, src: 'vocab', form: raw };
  // 3b. comparative / superlative forms (besser → gut)
  const adj = adjForms(content).get(low);
  if (adj) return { de: adj.de, en: adj.en, word: adj, src: 'vocab', form: raw };
  // 4. conjugated verb forms
  const inf = verbForms(content).get(low);
  if (!inf) {
    // regular participles of verbs without a full table: gefilmt → filmen, aufgeräumt → aufräumen
    const m = /^(.*?)ge(\p{L}+?)(e?t)$/u.exec(low);
    if (m && m[2].length >= 2) {
      const cand = `${m[1]}${m[2]}en`, cand2 = `${m[1]}${m[2]}n`;
      const vw = content.words.find((w) => w.pos === 'verb' && (w.de.toLowerCase() === cand || w.de.toLowerCase() === cand2));
      if (vw) return { de: vw.de, en: vw.en, word: vw, src: 'verb', form: raw };
    }
  }
  if (inf) {
    const vw = content.word(inf, 'verb');
    const v = content.verb(inf);
    return { de: inf, en: vw?.en || v?.en || '', word: vw || null, src: 'verb', form: raw };
  }
  // 4b. a content word inside a multi-word list phrase (Bock → keinen Bock haben)
  if (raw.length >= 3 && !FUNCTION_WORDS[low]) {
    for (const l of lists()) {
      const lw = l.words.find((x) => /\s/.test(x.de) && x.de.toLowerCase().split(/[\s,.!?']+/).includes(low));
      if (lw) return { de: lw.de, en: lw.en, word: lw, src: 'list' };
    }
  }
  // 5. compound nouns: the longest known noun at the end (Weihnachtsfeier → … + Feier, WG-Meeting → … + Meeting)
  if (/^\p{Lu}/u.test(raw) && raw.length >= 7) {
    const parts = raw.split('-');
    const tail = parts.length > 1 ? parts.pop() : raw;
    for (let i = parts.length > 1 ? 0 : 2; i <= tail.length - 4; i++) {
      const part = tail.slice(i);
      const cap = part[0].toUpperCase() + part.slice(1);
      const w = content.words.find((x) => x.pos === 'noun' && x.de === cap) || plurals(content).get(part.toLowerCase());
      if (w) {
        const head = raw.slice(0, raw.length - part.length).replace(/-$/, '');
        return { de: raw, en: `${head} + ${w.de}: ${w.en}`, word: null, src: 'compound', part: w };
      }
    }
  }
  return null;
}

export const extra = { load, lists, list, isListKey, feed, setFeed, lookup, register };
