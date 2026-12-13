// German text-to-speech via the Web Speech API (offline voices on iOS).
// import { tts } from './tts.js'; tts.speak('der Tisch'); tts.setRate(0.9);
import { VOICES, cleanSpeech, voiceKey } from './voice.js';

const PREFERRED = ['anna', 'helena', 'petra', 'markus', 'yannick', 'viktor', 'martin', 'katja', 'conrad', 'amala', 'seraphina', 'florian', 'google deutsch'];

const synth = () => (typeof window !== 'undefined' && window.speechSynthesis) || null;

function voiceScore(v) {
  const name = (v.name || '').toLowerCase();
  const uri = (v.voiceURI || '').toLowerCase();
  let s = 0;
  if (/^de[-_]de/i.test(v.lang)) s += 100; else if (/^de/i.test(v.lang)) s += 60; else return -1;
  if (/premium/.test(name + uri)) s += 40;
  if (/enhanced|erweitert|natural|neural/.test(name + uri)) s += 30;
  const i = PREFERRED.findIndex((p) => name.includes(p));
  if (i >= 0) s += 20 - i;
  if (v.localService) s += 5; // works offline
  if (/compact/.test(name + uri)) s -= 25;
  return s;
}

// Apple's Eloquence/novelty voices sound robotic and mispronounce German — never offer them.
const NOVELTY = /eloquence|grandma|grandpa|rocko|shelley|sandy|\bflo\b|\breed\b|\beddy\b|bahh|bells|boing|bubbles|jester|organ|superstar|trinoids|whisper|wobble|zarvox|cellos|albert|bad news|good news/;

/** All German voices, best first: [{voice, name, lang, uri, score, quality}] (quality: premium | enhanced | standard) */
export function germanVoices() {
  const s = synth();
  if (!s) return [];
  return s.getVoices()
    .filter((v) => !NOVELTY.test(`${v.name} ${v.voiceURI}`.toLowerCase()))
    .map((v) => {
      const id = `${v.name} ${v.voiceURI}`.toLowerCase();
      const quality = /premium/.test(id) ? 'premium' : /enhanced|erweitert|natural|neural/.test(id) ? 'enhanced' : 'standard';
      return { voice: v, name: v.name, lang: v.lang, uri: v.voiceURI, score: voiceScore(v), quality };
    })
    .filter((x) => x.score >= 0).sort((a, b) => b.score - a.score);
}

/** true when only basic voices exist — the UI should suggest downloading an Enhanced/Premium German voice. */
export function needsBetterVoice() {
  const list = germanVoices();
  return !list.length || list[0].quality === 'standard';
}

// Per-character voice colouring for the Detektiv cast: pitch (0–2, 1 = normal) and a rate multiplier.
// The Web Speech API can only shift pitch/tempo of the installed voice — these are original takes, not imitations.
// Note: some iOS Premium/Siri voices ignore pitch; Enhanced/Standard voices honour it.
export const CHARACTER_VOICES = {
  conan:     { pitch: 1.45, rate: 1.08 },
  shinichi:  { pitch: 1.05, rate: 1.04 },
  ran:       { pitch: 1.25, rate: 1.0 },
  kogoro:    { pitch: 0.7,  rate: 0.95 },
  agasa:     { pitch: 0.75, rate: 0.88 },
  ai:        { pitch: 1.15, rate: 0.94 },
  genta:     { pitch: 1.3,  rate: 0.95 },
  mitsuhiko: { pitch: 1.5,  rate: 1.06 },
  ayumi:     { pitch: 1.7,  rate: 1.05 },
  boys:      { pitch: 1.5,  rate: 1.05 },
  megure:    { pitch: 0.65, rate: 0.92 },
  takagi:    { pitch: 1.0,  rate: 1.06 },
  gin:       { pitch: 0.6,  rate: 0.88 },
  vodka:     { pitch: 0.55, rate: 0.9 },
  sonoko:    { pitch: 1.35, rate: 1.1 },
  yusaku:    { pitch: 0.8,  rate: 0.92 },
  yukiko:    { pitch: 1.3,  rate: 1.04 },
  eri:       { pitch: 1.1,  rate: 0.96 },
  yokomizo:  { pitch: 0.75, rate: 0.98 },
  heiji:     { pitch: 0.95, rate: 1.1 },
  taeter:    { pitch: 0.6,  rate: 0.9 },
  kid:       { pitch: 0.9,  rate: 0.98 },
};


// 0.1 s of silent 8-bit WAV — played inside the first tap so iOS lets the shared <audio> play later without a gesture.
function silentWav() {
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const str = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}

function createTTS() {
  let rate = 0.9;
  let narrator = null; // character id whose voice colours all app speech (settings "Sprecher"), or null
  let voiceURI = null;
  let unlocked = false;
  let voicesReady = null;
  // recorded voice
  let fetchFn = (u) => fetch(u);   // replaced by the decrypting fetch on the locked site
  let recIndex = null;             // Promise<Set<key>>
  let audioEl = null, audioUrl = null, audioDone = null;

  function waitVoices() {
    if (voicesReady) return voicesReady;
    voicesReady = new Promise((resolve) => {
      const s = synth();
      if (!s) return resolve([]);
      if (s.getVoices().length) return resolve(s.getVoices());
      const done = () => resolve(s.getVoices());
      s.addEventListener?.('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
    return voicesReady;
  }

  function pickVoice() {
    const list = germanVoices();
    if (voiceURI) { const m = list.find((x) => x.uri === voiceURI); if (m) return m.voice; }
    return list.length ? list[0].voice : null;
  }

  const hasAudio = () => typeof Audio !== 'undefined';
  function audio() {
    if (!audioEl && hasAudio()) { audioEl = new Audio(); audioEl.preload = 'auto'; }
    return audioEl;
  }

  /** iOS only plays speech/audio started inside a user gesture: call once from the first tap (done automatically below). */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const s = synth();
    if (s) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'de-DE'; s.speak(u); } catch { /* ignore */ } }
    const a = audio();
    if (a) { try { a.src = silentWav(); a.play()?.catch(() => {}); } catch { /* ignore */ } }
  }
  if (typeof document !== 'undefined') {
    const once = () => { unlock(); document.removeEventListener('touchend', once, true); document.removeEventListener('click', once, true); };
    document.addEventListener('touchend', once, true);
    document.addEventListener('click', once, true);
  }

  /** Set of recorded keys (audio/index.json), loaded once; empty when there are no recordings. */
  function recordings() {
    if (!recIndex) {
      recIndex = (async () => {
        try {
          const res = await fetchFn('audio/index.json');
          if (!res || !res.ok) return new Set();
          const idx = await res.json();
          return new Set(idx.keys || []); // keys already encode the voice (voice.js voiceSig)
        } catch { return new Set(); }
      })();
    }
    return recIndex;
  }

  function stopAudio() {
    if (audioEl && !audioEl.paused) audioEl.pause();
    if (audioDone) { const d = audioDone; audioDone = null; d(true); }
  }

  /** Play the recording for text. true = played, false = failed, null = no recording (caller falls back). */
  async function playRecorded(t, voice, r, onstart) {
    if (!hasAudio() || !voice) return null;
    const key = voiceKey(t, voice);
    if (!key || !(await recordings()).has(key)) return null;
    let blob;
    try {
      const res = await fetchFn(`audio/${key}.mp3`);
      if (!res || !res.ok) return null;
      blob = await res.blob();
    } catch { return null; }
    const a = audio();
    stopAudio();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: 'audio/mpeg' }));
    a.src = audioUrl;
    // recordings are natural speed; the default rate 0.9 plays them 1:1
    a.playbackRate = Math.min(1.6, Math.max(0.5, r / 0.9));
    a.preservesPitch = true; a.webkitPreservesPitch = true;
    return new Promise((resolve) => {
      audioDone = resolve;
      const end = (ok) => { if (audioDone === resolve) { audioDone = null; resolve(ok); } };
      a.onended = () => end(true);
      a.onerror = () => end(false);
      a.onplaying = () => onstart && onstart();
      const p = a.play();
      if (p && p.catch) p.catch(() => end(false));
    });
  }

  // ---- offline download of all recordings (Settings → "Alle Aufnahmen laden")
  const AUDIO_CACHE = 'voice-v1'; // same name as sw.template.js
  let dl = null;
  async function cachedKeys() {
    if (typeof caches === 'undefined') return new Set();
    const c = await caches.open(AUDIO_CACHE);
    return new Set((await c.keys()).map((r) => (r.url.match(/\/audio\/([0-9a-z]+)\.(?:mp3|bin)(?:\?|$)/) || [])[1]).filter(Boolean));
  }
  // published site stores encrypted .bin, the dev server plain .mp3
  async function audioExt(key) {
    if (!key) return 'bin';
    try { const r = await fetch(`audio/${key}.bin`, { method: 'HEAD' }); return r.ok ? 'bin' : 'mp3'; } catch { return 'bin'; }
  }

  return {
    get supported() { return !!synth() || hasAudio(); },
    get rate() { return rate; },
    setRate(r) { rate = Math.min(1.5, Math.max(0.5, Number(r) || 0.9)); },
    /** voiceURI from germanVoices(), or null for automatic choice */
    setVoice(uri) { voiceURI = uri || null; },
    /** Character id from CHARACTER_VOICES used for all speech, or null for the plain voice. */
    setNarrator(id) { narrator = CHARACTER_VOICES[id] ? id : null; },
    get narrator() { return narrator; },
    /** fetch used for recordings (the lock's decrypting fetch on the published site). */
    setFetch(fn) { if (fn) { fetchFn = fn; recIndex = null; } },
    /** Number of recorded texts available (0 = none). */
    async recordedCount() { return (await recordings()).size; },
    /** Offline audio: {total, cached} — how many recordings are already stored on the device. */
    async offlineStatus() {
      const keys = [...(await recordings())];
      if (typeof caches === 'undefined' || !keys.length) return { total: keys.length, cached: 0 };
      const have = await cachedKeys();
      return { total: keys.length, cached: keys.filter((k) => have.has(k)).length };
    },
    /** Download every recording into the device cache (resumable; skips what is stored).
     *  onProgress({done, total, failed}); returns the same object. Calling again while running returns the running job. */
    downloadAll(onProgress) {
      if (dl) { if (onProgress) dl.listeners.add(onProgress); return dl.promise; }
      const job = { listeners: new Set(onProgress ? [onProgress] : []), stop: false, state: { done: 0, total: 0, failed: 0 } };
      dl = job;
      job.promise = (async () => {
        try { await navigator.storage?.persist?.(); } catch { /* ignore */ }
        const keys = [...(await recordings())];
        const have = await cachedKeys();
        const todo = keys.filter((k) => !have.has(k));
        const st = job.state;
        st.total = keys.length; st.done = keys.length - todo.length;
        const emit = () => job.listeners.forEach((f) => { try { f({ ...st }); } catch { /* ignore */ } });
        emit();
        const cache = await caches.open(AUDIO_CACHE);
        const ext = await audioExt(todo[0]);
        const viaSW = !!navigator.serviceWorker?.controller;
        let i = 0;
        const worker = async () => {
          while (!job.stop && i < todo.length) {
            const url = `audio/${todo[i++]}.${ext}`;
            try {
              const res = await fetch(url);
              if (!res.ok) throw new Error(String(res.status));
              if (viaSW) await res.arrayBuffer(); // the service worker stores it in voice-v1
              else await cache.put(url, res);
              st.done++;
            } catch { st.failed++; }
            if ((st.done + st.failed) % 25 === 0) emit();
          }
        };
        await Promise.all(Array.from({ length: 6 }, worker));
        emit();
        return { ...st, stopped: job.stop };
      })().finally(() => { if (dl === job) dl = null; });
      return job.promise;
    },
    get downloading() { return !!dl; },
    stopDownload() { if (dl) dl.stop = true; },
    voices: germanVoices,
    ready: waitVoices,
    unlock,
    /** Speak German text. Resolves when finished (or immediately if unsupported).
     *  opts: {rate, onstart, character, voice} — voice = a recorded voice slot to use (feed authors); character overrides the narrator; character: false forces the plain voice.
     *  A recording (voice.js VOICES) is played when one exists for this exact text and speaker; plain speech
     *  (no character) can still find episode narration recorded with VOICES.erzaehler. */
    async speak(text, opts = {}) {
      const t = cleanSpeech(text);
      if (!t) return false;
      // opts.voice: an explicit recorded voice slot (voice.js PEOPLE) — e.g. the author of a feed post
      const who = (opts.voice || opts.character === false) ? null : (opts.character || narrator);
      const r = opts.rate ?? rate;
      const s = synth();
      if (s) s.cancel();
      const rec = (await playRecorded(t, opts.voice || VOICES[who] || (who ? null : VOICES.erzaehler), r, opts.onstart));
      if (rec !== null) return rec;
      stopAudio();
      if (!s) return false;
      await waitVoices();
      s.cancel();
      return new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(t);
        u.lang = 'de-DE';
        const v = pickVoice();
        if (v) u.voice = v;
        const cv = CHARACTER_VOICES[who];
        u.rate = Math.min(2, r * (cv ? cv.rate : 1));
        u.pitch = cv ? cv.pitch : 1;
        u.onstart = () => opts.onstart && opts.onstart();
        u.onend = () => resolve(true);
        u.onerror = () => resolve(false);
        s.speak(u);
        // iOS sometimes pauses the queue
        if (s.paused) s.resume();
      });
    },
    cancel() { const s = synth(); if (s) s.cancel(); stopAudio(); },
    get speaking() { const s = synth(); return !!(s && s.speaking) || !!(audioEl && !audioEl.paused && !audioEl.ended); },
  };
}

export const tts = createTTS();
