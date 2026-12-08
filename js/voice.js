// Recorded voice: shared between the app (tts.js) and the build-time renderer (tools/render-voice.mjs).
// Every spoken text maps to audio/<key>.mp3, key = hash(voice id + normalised text). No DOM, no network.
//
//   import { VOICE, cleanSpeech, voiceKey } from './voice.js';
//   voiceKey('der Tisch') → 'k3x9…'   (same in Node and the browser)

/** Conan's Fish Audio voice (the default for all app speech when "Sprecher: Conan" is on). */
export const VOICE = { id: '7812490ab8114e42953134bd9de55a17', name: 'Junger Deutschsprecher' };

// Fish Audio's own AI-designed German voices ("Sicher nutzbar" — not clones of anyone).
const FISH = {
  lukas: 'c1e7cc926aa5469aa966c353094d4b0b', amelie: 'b5b77e8422b948efbf13be1e567a406c', melanie: 'd979e92f9c8a489fa581f55f6b9e48da',
  valentina: 'e5fb46af69e0481fa0d2d0f209b07ae2', markus: '164f91694aef42509dc9ba1b7f8e2c7e', jonas: '44f1ec96a51e429f8b87776cbc55a997',
  leon: '7b7c88bf825a4ab3bca27d55c26ddf16', lena: '3937b44b604249f18b94913daef94043', stefan: '86a132379c9e497785d53a4d1e05a2c1',
  nico: 'a3f28343dfac42358e1f4fdf7562a773', emma: '3235abc9a84b407d92f73539a5651720',
};

/**
 * Recorded voice per cast id. fx = pitch/tempo shift applied by ffmpeg at render time (for roles no designed voice fits).
 * Characters missing here keep their synthesised CHARACTER_VOICES (tts.js). 'erzaehler' = episode narration.
 */
export const VOICES = {
  conan: VOICE, shinichi: VOICE,
  erzaehler: { id: FISH.lukas, name: 'Lukas' },
  ran: { id: FISH.amelie, name: 'Amelie' },
  ai: { id: FISH.melanie, name: 'Melanie' },
  sonoko: { id: FISH.valentina, name: 'Valentina' },
  kogoro: { id: FISH.markus, name: 'Markus' },
  megure: { id: FISH.jonas, name: 'Jonas' },
  heiji: { id: FISH.leon, name: 'Leon' },
  takagi: { id: FISH.nico, name: 'Nico' },
  yokomizo: { id: FISH.stefan, name: 'Stefan' },
  yukiko: { id: FISH.emma, name: 'Emma' },
  eri: { id: FISH.lena, name: 'Lena' },
  // pitch-shifted (ffmpeg at render time) for roles no designed voice fits — owner listened to gin + ayumi and approved
  gin: { id: FISH.stefan, name: 'Stefan (tiefer)', fx: { pitch: 0.84, tempo: 0.95 } },
  vodka: { id: FISH.jonas, name: 'Jonas (tiefer)', fx: { pitch: 0.82, tempo: 0.95 } },
  agasa: { id: FISH.markus, name: 'Markus (älter)', fx: { pitch: 0.9, tempo: 0.9 } },
  yusaku: { id: FISH.markus, name: 'Markus (ruhiger)', fx: { pitch: 0.95, tempo: 0.95 } },
  kid: { id: FISH.nico, name: 'Nico (verschmitzt)', fx: { pitch: 1.05, tempo: 1.03 } },
  ayumi: { id: FISH.lena, name: 'Lena (Kind)', fx: { pitch: 1.3, tempo: 1.0 } },
  genta: { id: FISH.leon, name: 'Leon (Kind)', fx: { pitch: 1.2, tempo: 0.97 } },
  mitsuhiko: { id: FISH.nico, name: 'Nico (Kind)', fx: { pitch: 1.28, tempo: 1.03 } },
  boys: { id: FISH.leon, name: 'Leon (Kinder)', fx: { pitch: 1.25, tempo: 1.0 } },
};

/**
 * Voices for the people in the Alltagsdeutsch feed (web/content/extra/feed-*.json: authors[].voice names one of these).
 * Plain Fish voices plus a few gently shifted variants, so that people in one thread never sound alike.
 */
export const PEOPLE = {
  lukas: { id: FISH.lukas, name: 'Lukas' }, markus: { id: FISH.markus, name: 'Markus' }, jonas: { id: FISH.jonas, name: 'Jonas' },
  leon: { id: FISH.leon, name: 'Leon' }, stefan: { id: FISH.stefan, name: 'Stefan' }, nico: { id: FISH.nico, name: 'Nico' },
  amelie: { id: FISH.amelie, name: 'Amelie' }, melanie: { id: FISH.melanie, name: 'Melanie' }, valentina: { id: FISH.valentina, name: 'Valentina' },
  lena: { id: FISH.lena, name: 'Lena' }, emma: { id: FISH.emma, name: 'Emma' },
  'markus-alt': VOICES.agasa, // older man (same slot as Agasa → shared recordings stay consistent)
  'lena-ruhig': { id: FISH.lena, name: 'Lena (ruhiger)', fx: { pitch: 0.94, tempo: 0.95 } },
  'emma-hell': { id: FISH.emma, name: 'Emma (heller)', fx: { pitch: 1.06, tempo: 1.0 } },
};

/** Stable identity of a voice slot (id + effect) — part of every file key. */
export const voiceSig = (v) => (typeof v === 'string' ? v : `${v.id}${v.fx ? `|${v.fx.pitch},${v.fx.tempo}` : ''}`);

/** Strip inline markup (**bold**, ==hl==, _it_) and gap markers — exactly what gets spoken. */
export function cleanSpeech(t) {
  return String(t || '').replace(/_{3,}/g, ' … ').replace(/\*\*|==|(^|\s)_|_(\s|$)/g, '$1$2').replace(/\s+/g, ' ').trim();
}

// cyrb53: small, fast 53-bit string hash (public domain, bryc) — collision-safe enough for ~20k texts.
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** File key for a text spoken by a voice (VOICES entry or bare voice id; default Conan). '' for empty text. */
export function voiceKey(text, voice = VOICE) {
  const t = cleanSpeech(text);
  return t ? cyrb53(`${voiceSig(voice)}\n${t}`).toString(36) : '';
}
