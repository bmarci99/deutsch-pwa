// Sonderlisten (#/liste/slang, #/liste/kultur): spoken German & slang, culture & everyday-life words.
// Browse by category, see register + standard equivalent + usage note, star words into "Meine Lernwörter",
// practise (new words with intro card, then recognise/produce) or take a test (#/exam/words?list=…).
import { h, md, esc, icon, pageHeader, speakBtn, levelBadge, genderClass, toast, haptic, num, empty, sectionHead, sheet } from '../ui.js';
import { displayWord, makeRng } from '../drills/index.js';
import * as srs from '../srs.js';
import * as G from '../german.js';
import { extra, REG_LABEL } from '../extra.js';
import { wordQuestion } from '../wordtest.js';
import { startCustomSession } from '../sources.js';

const ICON = { slang: 'chat', kultur: 'globe' };
const SUB = {
  slang: 'Wie man wirklich redet — mit Stilebene und dem neutralen Wort dazu',
  kultur: 'Feiertage, Behörden, Essen, Frankfurt — Wörter, die man zum Mitreden braucht',
};

function status(cards, key) {
  const c = cards[srs.cardId.word(key, 'de-en')];
  if (!c || c.state === 'new') return 'new';
  return c.state === 'review' && c.s >= 4 ? 'known' : 'learning';
}

export function wordLabelHtml(w) {
  if (w.pos === 'noun' && w.g) {
    const art = w.g === 'pl' ? 'die' : G.DEF_NOM[w.g] || '';
    return `<span class="art ${genderClass(w.g)}">${esc(art)}</span> ${esc(w.de)}`;
  }
  return esc(w.de);
}
export const regBadge = (reg) => (reg && REG_LABEL[reg] ? `<span class="reg ${REG_LABEL[reg].cls}" title="${esc(REG_LABEL[reg].title)}">${esc(REG_LABEL[reg].label)}</span>` : '');

export function render(root, ctx) {
  const { store, nav, params } = ctx;
  const list = extra.list(params.id);
  if (!list) {
    root.appendChild(pageHeader({ title: 'Liste nicht gefunden', back: 'vocab' }));
    root.appendChild(empty('Diese Wortliste ist (noch) nicht geladen. Bist du offline und die App wurde gerade aktualisiert? Dann einmal neu öffnen.', { ic: 'vocab' }));
    return;
  }
  const cards = store.state.cards;
  const started = list.words.filter((w) => status(cards, w.key) !== 'new').length;
  root.appendChild(pageHeader({ title: list.title, sub: `${num(list.words.length)} Wörter & Wendungen · ${num(started)} angefangen`, back: 'vocab' }));

  // ---- actions
  root.appendChild(h('div.card.list-hero',
    h('div.card-row', h('div.deck-ic', { html: icon(ICON[list.id] || 'vocab', { size: 20 }) }), h('div.grow', h('div.card-sub', { text: SUB[list.id] || '' }))),
    h('div.btn-row',
      h('button.btn.btn-primary', { type: 'button', html: `${icon('play', { size: 18, fill: true })} Üben`, onclick: () => practise(ctx, list, cat) }),
      h('a.btn.btn-secondary', { href: `#/exam/words?list=${list.id}&n=20`, html: `${icon('target', { size: 18 })} Test` })),
    list.id === 'slang' ? h('button.link-btn', { type: 'button', html: `${icon('info', { size: 15 })} Was bedeuten ugs., salopp, derb …?`, onclick: legend }) : null));

  // ---- category chips
  let cat = '';
  const chips = h('div.chips', { role: 'group', 'aria-label': 'Kategorien' });
  const drawChips = () => {
    chips.replaceChildren(...['', ...list.cats].map((c) => h('button.chip', {
      type: 'button', 'aria-pressed': String(c === cat),
      text: c ? `${c} · ${list.words.filter((w) => w.cat === c).length}` : `Alle · ${list.words.length}`,
      onclick: () => { cat = c; drawChips(); drawRows(); },
    })));
  };
  root.appendChild(chips);

  // ---- rows
  const rows = h('div.list.xlist');
  root.appendChild(rows);
  const drawRows = () => {
    const ws = list.words.filter((w) => !cat || w.cat === cat);
    rows.replaceChildren(...ws.map((w) => row(ctx, w)));
  };
  drawChips(); drawRows();
}

function row(ctx, w) {
  const { store } = ctx;
  const st = status(store.state.cards, w.key);
  const det = h('div.xrow-det', { hidden: true });
  const head = h('button.xrow-head', { type: 'button', 'aria-expanded': 'false' },
    h('div.grow',
      h('div.xrow-de', { lang: 'de', html: `${wordLabelHtml(w)} ${regBadge(w.reg)}` }),
      h('div.xrow-en', { text: w.en })),
    h('span.xrow-st', { class: `st-${st}`, title: st === 'known' ? 'gelernt' : st === 'learning' ? 'in Arbeit' : 'neu' }),
    store.isLater(w.key) ? h('span.xrow-star', { html: icon('star', { size: 14, fill: true }) }) : null);
  head.onclick = () => {
    const open = det.hidden;
    det.hidden = !open;
    head.setAttribute('aria-expanded', String(open));
    if (open && !det.childElementCount) fillDetail(ctx, w, det, head);
  };
  return h('div.xrow', head, det);
}

function fillDetail(ctx, w, det, head) {
  const { store } = ctx;
  const info = [];
  if (w.pos === 'noun' && w.pl) info.push(w.pl === '-' ? 'kein Plural' : `Pl. ${w.pl}`);
  if (w.pos === 'verb' && w.pp) info.push([w.p3, w.prt, `${w.aux === 'sein' ? 'ist' : 'hat'} ${w.pp}`].filter(Boolean).join(' – '));
  const star = h('button.btn.btn-secondary.btn-sm', { type: 'button' });
  const drawStar = () => { const on = store.isLater(w.key); star.innerHTML = `${icon('star', { size: 16, fill: on })} ${on ? 'Lernwort' : 'Merken'}`; star.classList.toggle('on', on); };
  star.onclick = (e) => {
    e.stopPropagation();
    if (store.isLater(w.key)) { store.unmarkLater(w.key); toast('Aus den Lernwörtern entfernt.'); } else { store.markLater(w.key); toast('In „Meine Lernwörter“ — kommt jede Woche wieder.', { icon: 'star' }); }
    haptic('light'); drawStar();
    head.querySelector('.xrow-star')?.remove();
    if (store.isLater(w.key)) head.appendChild(h('span.xrow-star', { html: icon('star', { size: 14, fill: true }) }));
  };
  drawStar();
  det.append(
    h('div.xrow-line', h('span.muted.small', { text: [w.lvl, info.join(' · ')].filter(Boolean).join(' · ') }), speakBtn(displayWord(w), { size: 18 })),
    w.std ? h('div.xrow-std', { html: `${icon('swap', { size: 14 })} Neutral: <b lang="de">${esc(w.std)}</b>` }) : null,
    w.note ? h('div.xrow-note', { html: md(w.note) }) : null,
    w.ex ? h('div.wh-ex', h('div.grow', h('div', { lang: 'de', text: w.ex }), w.exEn ? h('div.muted.small', { text: w.exEn }) : null), speakBtn(w.ex, { size: 18 }), speakBtn(w.ex, { size: 18, slow: true })) : null,
    h('div.xrow-actions', star, h('a.btn.btn-ghost.btn-sm', { href: `#/vocab/${encodeURIComponent(w.key)}`, html: `Details ${icon('chevron', { size: 14 })}` })));
}

/** Practice: up to 5 new words (intro card) + the weakest started ones; recognise first, then produce. */
export function listItems({ content, store, list, cat = '', n = 12, rng = makeRng(Date.now()), now = Date.now() }) {
  const cards = store.state.cards;
  const ws = list.words.filter((w) => !cat || w.cat === cat);
  const c = (w, d) => cards[srs.cardId.word(w.key, d)];
  const fresh = ws.filter((w) => !c(w, 'de-en') || c(w, 'de-en').state === 'new');
  const met = ws.filter((w) => !fresh.includes(w))
    .map((w) => ({ w, r: (c(w, 'de-en') ? srs.retrievability(c(w, 'de-en'), now) : 0) + rng.random() * 0.05 }))
    .sort((a, b) => a.r - b.r).map((x) => x.w);
  const nNew = Math.min(fresh.length, met.length >= n - 3 ? 3 : 5);
  const pick = [...rng.shuffle([...fresh]).slice(0, nNew), ...met.slice(0, n - nNew)];
  if (pick.length < n) pick.push(...rng.shuffle(fresh.filter((w) => !pick.includes(w))).slice(0, n - pick.length));
  const item = (w, d, kind, extra = {}) => ({ cardId: srs.cardId.word(w.key, d), kind: 'word', word: w, dir: d, source: 'list', exercise: wordQuestion(w, kind, { content, set: list.words, rng }), ...extra });
  const isNew = (w) => fresh.includes(w);
  const pass1 = pick.map((w) => item(w, 'de-en', 'de-en', isNew(w) ? { intro: true, source: 'new' } : {}));
  const pass2 = rng.shuffle([...pick]).map((w) => item(w, 'en-de', rng.random() < 0.6 ? 'en-de' : 'type'));
  return [...pass1, ...pass2].filter((x) => x.exercise);
}

function practise(ctx, list, cat) {
  const items = listItems({ content: ctx.content, store: ctx.store, list, cat });
  if (!items.length) { toast('Keine Wörter in dieser Auswahl.'); return; }
  startCustomSession({ title: list.title, kicker: `${new Set(items.map((i) => i.word.key)).size} Wörter${cat ? ` · ${cat}` : ''}`, items, back: `liste/${list.id}` }, ctx.nav);
}

function legend() {
  const body = h('div.list', Object.entries(REG_LABEL).map(([k, r]) => h('div.row',
    h('div', { html: regBadge(k) }),
    h('div.grow', h('div.row-title', { text: r.title }), h('div.row-sub', { text: r.en })))));
  sheet({ title: 'Stilebenen', body: h('div', body, h('p.muted.small', { style: { marginTop: '12px' }, text: 'Rule of thumb: what you hear from friends is not what you write to your landlord, your boss or the Ausländerbehörde. "Neutral" shows the safe standard word.' })), actions: [{ label: 'OK', primary: true }] });
}
void sectionHead;
