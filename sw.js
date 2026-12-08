// Service worker (generated into dist/sw.js by tools/build.mjs — do not edit dist/sw.js).
// Cache-first, versioned. A new version installs in the background and waits; the page asks it to
// take over with postMessage({type: 'SKIP_WAITING'}) (or the string 'skipWaiting').
const VERSION = "a207a68e41";
const CACHE = `dd-${VERSION}`;
// voice recordings are content-addressed (audio/<hash>.bin|mp3): one cache that survives app updates
const AUDIO_CACHE = 'voice-v1';
const EXT_CACHE = 'ext-v1'; // third-party, versioned files (Firebase SDK for the Verhör chat)
const isAudio = (url) => /\/audio\/[0-9a-z]+\.(mp3|bin)$/.test(url.pathname);
const PRECACHE = [
 "./",
 "./audio/index.json",
 "./content/bundle.bin",
 "./content/conan/avatars.bin",
 "./content/conan/ep-001.bin",
 "./content/conan/ep-002.bin",
 "./content/conan/ep-003.bin",
 "./content/conan/ep-004.bin",
 "./content/conan/ep-005.bin",
 "./content/conan/ep-006.bin",
 "./content/conan/ep-007.bin",
 "./content/conan/ep-008.bin",
 "./content/conan/ep-009.bin",
 "./content/conan/ep-010.bin",
 "./content/conan/ep-011.bin",
 "./content/conan/ep-012.bin",
 "./content/conan/ep-013.bin",
 "./content/conan/ep-014.bin",
 "./content/conan/ep-015.bin",
 "./content/conan/ep-016.bin",
 "./content/conan/ep-017.bin",
 "./content/conan/ep-018.bin",
 "./content/conan/ep-019.bin",
 "./content/conan/ep-020.bin",
 "./content/conan/ep-021.bin",
 "./content/conan/ep-022.bin",
 "./content/conan/ep-023.bin",
 "./content/conan/ep-024.bin",
 "./content/conan/ep-025.bin",
 "./content/conan/ep-026.bin",
 "./content/conan/ep-027.bin",
 "./content/conan/ep-028.bin",
 "./content/conan/ep-029.bin",
 "./content/conan/ep-030.bin",
 "./content/conan/ep-031.bin",
 "./content/conan/ep-032.bin",
 "./content/conan/ep-033.bin",
 "./content/conan/ep-034.bin",
 "./content/conan/ep-035.bin",
 "./content/conan/ep-036.bin",
 "./content/conan/ep-037.bin",
 "./content/conan/ep-038.bin",
 "./content/conan/ep-039.bin",
 "./content/conan/ep-040.bin",
 "./content/conan/ep-041.bin",
 "./content/conan/ep-042.bin",
 "./content/conan/ep-043.bin",
 "./content/conan/ep-044.bin",
 "./content/conan/ep-045.bin",
 "./content/conan/ep-046.bin",
 "./content/conan/ep-047.bin",
 "./content/conan/ep-048.bin",
 "./content/conan/ep-049.bin",
 "./content/conan/ep-050.bin",
 "./content/conan/ep-051.bin",
 "./content/conan/ep-052.bin",
 "./content/conan/ep-053.bin",
 "./content/conan/ep-054.bin",
 "./content/conan/ep-055.bin",
 "./content/conan/ep-056.bin",
 "./content/conan/ep-057.bin",
 "./content/conan/ep-058.bin",
 "./content/conan/ep-059.bin",
 "./content/conan/ep-060.bin",
 "./content/conan/ep-061.bin",
 "./content/conan/ep-062.bin",
 "./content/conan/ep-063.bin",
 "./content/conan/ep-064.bin",
 "./content/conan/ep-065.bin",
 "./content/conan/ep-066.bin",
 "./content/conan/ep-067.bin",
 "./content/conan/ep-068.bin",
 "./content/conan/ep-069.bin",
 "./content/conan/ep-070.bin",
 "./content/conan/ep-071.bin",
 "./content/conan/ep-072.bin",
 "./content/conan/ep-073.bin",
 "./content/conan/ep-074.bin",
 "./content/conan/ep-075.bin",
 "./content/conan/ep-076.bin",
 "./content/conan/ep-077.bin",
 "./content/conan/ep-078.bin",
 "./content/conan/ep-079.bin",
 "./content/conan/ep-080.bin",
 "./content/conan/ep-081.bin",
 "./content/conan/ep-082.bin",
 "./content/conan/ep-083.bin",
 "./content/conan/ep-084.bin",
 "./content/conan/ep-085.bin",
 "./content/conan/ep-086.bin",
 "./content/conan/ep-087.bin",
 "./content/conan/ep-088.bin",
 "./content/conan/ep-089.bin",
 "./content/conan/ep-090.bin",
 "./content/conan/ep-091.bin",
 "./content/conan/ep-092.bin",
 "./content/conan/ep-093.bin",
 "./content/conan/ep-094.bin",
 "./content/conan/ep-095.bin",
 "./content/conan/ep-096.bin",
 "./content/conan/ep-097.bin",
 "./content/conan/ep-098.bin",
 "./content/conan/ep-099.bin",
 "./content/conan/ep-100.bin",
 "./content/conan/index.bin",
 "./content/conan/words.bin",
 "./content/extra/feed-1.bin",
 "./content/extra/feed-2.bin",
 "./content/extra/kultur.bin",
 "./content/extra/slang.bin",
 "./content/lock.json",
 "./content/topics/a1-accusative-prepositions.bin",
 "./content/topics/a1-accusative.bin",
 "./content/topics/a1-articles-gender.bin",
 "./content/topics/a1-imperative.bin",
 "./content/topics/a1-modal-verbs.bin",
 "./content/topics/a1-negation.bin",
 "./content/topics/a1-plural.bin",
 "./content/topics/a1-possessives.bin",
 "./content/topics/a1-present-regular.bin",
 "./content/topics/a1-present-stem-change.bin",
 "./content/topics/a1-pronouns-accusative.bin",
 "./content/topics/a1-pronouns-sein-haben.bin",
 "./content/topics/a1-questions.bin",
 "./content/topics/a1-separable-verbs.bin",
 "./content/topics/a1-time-expressions.bin",
 "./content/topics/a1-word-order-v2.bin",
 "./content/topics/a2-adjective-endings-definite.bin",
 "./content/topics/a2-adjective-endings-indefinite.bin",
 "./content/topics/a2-comparison.bin",
 "./content/topics/a2-coordinating-conjunctions.bin",
 "./content/topics/a2-dative-prepositions.bin",
 "./content/topics/a2-dative-verbs-pronouns.bin",
 "./content/topics/a2-dative.bin",
 "./content/topics/a2-futur-i.bin",
 "./content/topics/a2-indefinite-pronouns.bin",
 "./content/topics/a2-konjunktiv-ii-polite.bin",
 "./content/topics/a2-object-order.bin",
 "./content/topics/a2-partizip-ii.bin",
 "./content/topics/a2-perfekt.bin",
 "./content/topics/a2-positional-verbs.bin",
 "./content/topics/a2-praeteritum-basic.bin",
 "./content/topics/a2-reflexive-verbs.bin",
 "./content/topics/a2-subordinate-clauses.bin",
 "./content/topics/a2-two-way-prepositions.bin",
 "./content/topics/b1-adjectival-nouns.bin",
 "./content/topics/b1-adjective-endings-zero.bin",
 "./content/topics/b1-da-wo-compounds.bin",
 "./content/topics/b1-genitive.bin",
 "./content/topics/b1-indirect-questions.bin",
 "./content/topics/b1-infinitive-zu.bin",
 "./content/topics/b1-konjunktiv-ii-past.bin",
 "./content/topics/b1-konjunktiv-ii.bin",
 "./content/topics/b1-lassen.bin",
 "./content/topics/b1-middle-field-order.bin",
 "./content/topics/b1-n-declension.bin",
 "./content/topics/b1-passive-perfect-modal.bin",
 "./content/topics/b1-passive.bin",
 "./content/topics/b1-plusquamperfekt.bin",
 "./content/topics/b1-praeteritum.bin",
 "./content/topics/b1-relative-clauses-prep-genitive.bin",
 "./content/topics/b1-relative-clauses.bin",
 "./content/topics/b1-temporal-clauses.bin",
 "./content/topics/b1-two-part-conjunctions.bin",
 "./content/topics/b1-verbs-with-prepositions.bin",
 "./content/topics/b2-adjectives-with-prepositions.bin",
 "./content/topics/b2-als-ob.bin",
 "./content/topics/b2-concessive-consecutive.bin",
 "./content/topics/b2-es-correlate.bin",
 "./content/topics/b2-extended-attributes.bin",
 "./content/topics/b2-futur-ii.bin",
 "./content/topics/b2-genitive-prepositions-advanced.bin",
 "./content/topics/b2-konjunktiv-i.bin",
 "./content/topics/b2-modal-instrumental-clauses.bin",
 "./content/topics/b2-modal-perfect-double-infinitive.bin",
 "./content/topics/b2-nomen-verb-verbindungen.bin",
 "./content/topics/b2-nominalisation.bin",
 "./content/topics/b2-participles-attributive.bin",
 "./content/topics/b2-particles.bin",
 "./content/topics/b2-passive-alternatives.bin",
 "./content/topics/b2-relative-advanced.bin",
 "./content/topics/b2-subjective-modals.bin",
 "./content/topics/b2-word-formation.bin",
 "./content/topics/b2-zustandspassiv.bin",
 "./content/topics/c1-connectors-argumentation.bin",
 "./content/topics/c1-formal-prepositions.bin",
 "./content/topics/c1-genitive-verbs-adjectives.bin",
 "./content/topics/c1-gerundive-attributes.bin",
 "./content/topics/c1-idioms-collocations.bin",
 "./content/topics/c1-infinitive-constructions.bin",
 "./content/topics/c1-konjunktiv-ii-advanced.bin",
 "./content/topics/c1-nominal-style-advanced.bin",
 "./content/topics/c1-participle-clauses.bin",
 "./content/topics/c1-passive-advanced.bin",
 "./content/topics/c1-prefix-verbs-variable.bin",
 "./content/topics/c1-reported-speech-text.bin",
 "./content/topics/c1-word-formation-advanced.bin",
 "./content/topics/c1-word-order-midfield.bin",
 "./css/app.css",
 "./icons/apple-touch-icon.png",
 "./icons/favicon-32.png",
 "./icons/icon-180.png",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/maskable-512.png",
 "./img/suspects/hotel-ahmet.webp",
 "./img/suspects/hotel-clara.webp",
 "./img/suspects/hotel-lena.webp",
 "./img/suspects/hotel-paul.webp",
 "./img/suspects/museum-bernd.webp",
 "./img/suspects/museum-markus.webp",
 "./img/suspects/museum-stein.webp",
 "./img/suspects/museum-viktor.webp",
 "./img/suspects/schiff-dietrich.webp",
 "./img/suspects/schiff-luca.webp",
 "./img/suspects/schiff-mia.webp",
 "./img/suspects/schiff-selin.webp",
 "./img/suspects/stadion-kevin.webp",
 "./img/suspects/stadion-nina.webp",
 "./img/suspects/stadion-rossi.webp",
 "./img/suspects/stadion-tom.webp",
 "./img/suspects/villa-helene.webp",
 "./img/suspects/villa-kraemer.webp",
 "./img/suspects/villa-malik.webp",
 "./img/suspects/villa-robert.webp",
 "./img/suspects/weihnachtsmarkt-monika.webp",
 "./img/suspects/weihnachtsmarkt-petrov.webp",
 "./img/suspects/weihnachtsmarkt-sabine.webp",
 "./img/suspects/weihnachtsmarkt-timo.webp",
 "./index.html",
 "./js/account.js",
 "./js/ai.js",
 "./js/cast.js",
 "./js/chat-scenarios.js",
 "./js/checker.js",
 "./js/conan.js",
 "./js/content.js",
 "./js/drills/adj-endings.js",
 "./js/drills/case-articles.js",
 "./js/drills/comparison.js",
 "./js/drills/conjugation.js",
 "./js/drills/fallback.js",
 "./js/drills/gender.js",
 "./js/drills/index.js",
 "./js/drills/perfekt.js",
 "./js/drills/plural.js",
 "./js/drills/prep-case.js",
 "./js/drills/util.js",
 "./js/drills/verb-prep.js",
 "./js/drills/verbforms.js",
 "./js/drills/vocab.js",
 "./js/drills/weak-nouns.js",
 "./js/exercises/choice.js",
 "./js/exercises/copy.js",
 "./js/exercises/dictation.js",
 "./js/exercises/error.js",
 "./js/exercises/gap.js",
 "./js/exercises/index.js",
 "./js/exercises/listen.js",
 "./js/exercises/match.js",
 "./js/exercises/order.js",
 "./js/exercises/sentence.js",
 "./js/exercises/table.js",
 "./js/exercises/transform.js",
 "./js/exercises/translate.js",
 "./js/extra.js",
 "./js/firebase-config.js",
 "./js/german.js",
 "./js/i18n.js",
 "./js/kv.js",
 "./js/lesson.js",
 "./js/lock.js",
 "./js/main.js",
 "./js/mord-cases.js",
 "./js/portraits.js",
 "./js/progress.js",
 "./js/router.js",
 "./js/screens/_stub.js",
 "./js/screens/account.js",
 "./js/screens/conan.js",
 "./js/screens/exam.js",
 "./js/screens/feed.js",
 "./js/screens/home.js",
 "./js/screens/lektion.js",
 "./js/screens/liste.js",
 "./js/screens/more.js",
 "./js/screens/path.js",
 "./js/screens/practice.js",
 "./js/screens/reference.js",
 "./js/screens/review.js",
 "./js/screens/session.js",
 "./js/screens/settings.js",
 "./js/screens/stats.js",
 "./js/screens/topic.js",
 "./js/screens/verhoer.js",
 "./js/screens/vocab.js",
 "./js/sentences.js",
 "./js/sources.js",
 "./js/srs.js",
 "./js/store.js",
 "./js/sync-merge.js",
 "./js/tts.js",
 "./js/ui.js",
 "./js/voice.js",
 "./js/wordtest.js",
 "./manifest.webmanifest"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((p) => new Request(p, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('dd-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const d = event.data;
  if (d === 'skipWaiting' || (d && d.type === 'SKIP_WAITING')) self.skipWaiting();
  if (d && d.type === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'VERSION', version: VERSION });
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase SDK for the Verhör chat: versioned, immutable URLs → cache-first in a cache that survives app updates
  if (url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    event.respondWith((async () => {
      const cache = await caches.open(EXT_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (isAudio(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(AUDIO_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html') || await cache.match('./');
      if (shell) return shell;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (e) {
      if (req.mode === 'navigate') { const shell = await cache.match('./index.html'); if (shell) return shell; }
      throw e;
    }
  })());
});
