// copy (Abschreiben): the German sentence is shown (and can be played) → type it exactly. Trains spelling,
// umlauts, capitalisation and punctuation-free accuracy. Shape (UI-made, not in content files):
// {id, type:'copy', answers:[sentence], en?, why?, d, word?}
import { h, speakBtn, answerInput, md } from '../ui.js';

export default function copy(ex, api) {
  const text = ex.answers[0];
  const inp = answerInput({ multiline: true, placeholder: 'Genau abschreiben …' });
  inp.addEventListener('input', () => api.changed());
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); api.submit(); } });
  // no copy-paste shortcut: the point is to type it
  inp.addEventListener('paste', (e) => e.preventDefault());
  const src = h('div.ex-source.copy-src', h('div.grow', { html: md(`**${text}**`), lang: 'de' }), speakBtn(text, { size: 22 }));
  const el = h('div.ex.ex-copy',
    h('div.ex-instr', { text: 'Schreib den Satz genau ab — mit Groß-/Kleinschreibung und Umlauten.' }),
    src,
    ex.en ? h('p.ex-en', { text: ex.en }) : null,
    h('div.answer-wrap', inp));
  return {
    el,
    focus() { inp.focus(); },
    canSubmit: () => !!inp.value.trim(),
    response: () => inp.value,
    reveal(res) {
      inp.readOnly = true; inp.blur();
      inp.classList.add(res.result === 'correct' ? 'ok' : res.result === 'almost' ? 'almost' : 'no');
    },
  };
}
