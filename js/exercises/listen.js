// listen (Hörverstehen): a German sentence is played (text hidden) → pick its English meaning.
// Shape (UI-made): {id, type:'listen', audio:'German sentence', options:[English…], answer, why?, d, word?}
// After answering, the German text is revealed under the play button.
import { h, md, speakBtn, speak } from '../ui.js';
import { store } from '../store.js';
import { tts } from '../tts.js';

export default function listen(ex, api) {
  let picked = null;
  const play = speakBtn(ex.audio, { size: 34, cls: 'big', label: 'Satz abspielen' });
  const slow = speakBtn(ex.audio, { size: 22, slow: true });
  const deText = h('div.listen-de', { lang: 'de', hidden: tts.supported, html: md(`**${ex.audio}**`) });
  const opts = h('div.opts', { role: 'group', 'aria-label': 'Bedeutungen' });
  ex.options.forEach((o, i) => {
    const b = h('button.opt', { type: 'button', html: `<span class="key">${i + 1}</span><span>${md(o)}</span>` });
    b.addEventListener('click', () => { if (picked != null) return; picked = i; b.classList.add('sel'); api.submit(); });
    opts.appendChild(b);
  });
  const el = h('div.ex.ex-listen',
    h('div.ex-instr', { text: tts.supported ? 'Hör zu: Was bedeutet der Satz?' : 'Sprachausgabe nicht verfügbar — lies den Satz: Was bedeutet er?' }),
    h('div.dict-play', play, slow),
    deText,
    opts);
  const onKey = (e) => {
    if (picked != null || e.target.matches?.('input, textarea')) return;
    const n = Number(e.key);
    if (n >= 1 && n <= ex.options.length) opts.children[n - 1].click();
  };
  document.addEventListener('keydown', onKey);
  let played = false;
  return {
    el, auto: true,
    focus() { if (!played && store.settings.autoplayAudio !== false) { played = true; setTimeout(() => speak(ex.audio, { btn: play }), 250); } },
    canSubmit: () => picked != null,
    response: () => picked,
    destroy: () => document.removeEventListener('keydown', onKey),
    reveal() {
      document.removeEventListener('keydown', onKey);
      deText.hidden = false;
      opts.classList.add('done');
      [...opts.children].forEach((b, i) => b.classList.add(i === ex.answer ? 'ok' : i === picked ? 'no' : 'dim'));
    },
  };
}
