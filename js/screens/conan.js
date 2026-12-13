// Conan-Folgen: prepare for each Detektiv Conan episode (1–100).
//   #/folgen        → episode list (next episode, progress, level filter)
//   #/folge/<ep>    → one episode: Wörter (learn + SRS) · Grammatik (links to lessons) · Szene (original recap dialogue)
// Content: content/conan/index.json + ep-NNN.json (docs/CONAN_SPEC.md). Word cards use the normal SRS card ids, so they
// show up in the daily review; Conan-only words are registered at boot (conan.registerWords).
import { h, md, esc, icon, pageHeader, segmented, speakBtn, speak, genderClass, toast, isDetektiv, bar } from '../ui.js';
import { wordExercise, makeRng } from '../drills/index.js';
import { startCustomSession } from '../sources.js';
import * as srs from '../srs.js';
import * as G from '../german.js';
import { cast } from '../cast.js';
import { conan } from '../conan.js';

let indexCache = null;
const epCache = new Map();
const pad = (n) => String(n).padStart(3, '0');
const CASE = { 'kein-Verbrechen': 'Kein Verbrechen' };
const caseLabel = (c) => CASE[c] || c;
const titleOf = (e) => e.titleDe || e.titleEn;

async function loadIndex(content) {
  if (!indexCache) indexCache = await content.getFile('conan/index.json');
  return indexCache;
}
async function loadEpisode(content, ep) {
  if (!epCache.has(ep)) epCache.set(ep, await content.getFile(`conan/ep-${pad(ep)}.json`));
  return epCache.get(ep);
}

export async function render(root, ctx) {
  injectCSS();
  if (ctx.path.startsWith('folge/')) return renderEpisode(root, ctx, parseInt(ctx.params.ep, 10));
  return renderList(root, ctx);
}

// ---------------------------------------------------------------- list
async function renderList(root, ctx) {
  const { content } = ctx;
  const idx = await loadIndex(content);
  if (!ctx.token()) return;
  if (!idx || !Array.isArray(idx.episodes)) { root.appendChild(h('div.empty', h('p', { text: 'Die Conan-Folgen konnten nicht geladen werden.' }))); return; }
  const eps = idx.episodes;

  // next episode + progress
  const nextEp = conan.progress.next(eps.length);
  const watched = conan.progress.watchedCount();
  const next = eps.find((e) => e.ep === nextEp);
  root.appendChild(pageHeader({ title: 'Conan-Folgen', sub: `${watched} von ${eps.length} gesehen`, back: 'more' }));
  root.appendChild(h('div.cn-prog', { html: bar(watched / eps.length, { cls: 'thin' }) }));

  const hero = h('a.card.tap.cn-hero', { href: next ? `#/folge/${next.ep}` : '#/folgen' });
  if (next) {
    hero.append(
      h('div.cn-hero-kicker', { text: `Nächste Folge · ${next.ep}` }),
      h('div.cn-hero-title', { text: titleOf(next) }),
      h('div.cn-hero-sub', { text: `${next.level} · ${caseLabel(next.caseType)} · ${next.newWords} Wörter` }),
      h('span.btn.btn-primary.btn-block', { html: `${icon('play', { size: 18, fill: true })} Vorbereiten` }));
  } else {
    hero.append(h('div.cn-hero-title', { text: 'Alle 100 Folgen gesehen — Fall abgeschlossen!' }));
  }
  root.appendChild(hero);

  // routine: tucked away, it is only needed once
  root.appendChild(h('details.cn-routine', h('summary', { text: 'So bereitest du eine Folge vor' }),
    h('ol', ...['**Wörter** lernen – sie kommen danach in deine tägliche Wiederholung.', '**Grammatik** der Folge ansehen und kurz üben.', 'Die **Folge** auf Deutsch anschauen.', 'Die **Szene** nachlesen und anhören – erst nach dem Anschauen (Spoiler!).'].map((s) => h('li', { html: md(s) })))));

  // filter + list
  const levels = ['alle', 'A2', 'B1', 'B2'];
  let lv = 'alle';
  const list = h('div.list.cn-list');
  const draw = () => {
    list.replaceChildren(...eps.filter((e) => lv === 'alle' || e.level === lv).map((e) => {
      const seen = conan.progress.watched(e.ep);
      return h('a.row.cn-row', { href: `#/folge/${e.ep}`, class: seen ? 'cn-seen' : '' },
        seen ? h('span.cn-num.cn-check', { html: icon('check', { size: 16 }), 'aria-label': `Folge ${e.ep}, gesehen` }) : h('span.cn-num', { text: String(e.ep) }),
        h('div.grow', h('div.row-title', { text: titleOf(e) }), h('div.row-sub', { text: `${e.level} · ${caseLabel(e.caseType)}` })));
    }));
  };
  root.appendChild(segmented(levels.map((l) => ({ value: l, label: l === 'alle' ? 'Alle' : l })), lv, (v) => { lv = v; draw(); }, { cls: 'cn-seg' }));
  root.appendChild(list);
  draw();
  root.appendChild(h('p.muted.small.cn-foot', { text: 'Nummern wie im Original (japanische Zählung). Die Szenen sind eigene Texte.' }));
}

// ---------------------------------------------------------------- episode
async function renderEpisode(root, ctx, epNum) {
  const { content, store } = ctx;
  const e = Number.isInteger(epNum) ? await loadEpisode(content, epNum) : null;
  if (!ctx.token()) return;
  if (!e) {
    root.appendChild(pageHeader({ title: 'Folge nicht gefunden', back: 'folgen' }));
    root.appendChild(h('div.empty', h('a.btn.btn-secondary', { href: '#/folgen', text: 'Zur Folgenliste' })));
    return;
  }
  const words = (e.words || []).map((w) => ({ src: w, word: conan.resolve(content, w) }));
  root.appendChild(pageHeader({
    kicker: `Folge ${e.ep} · ${esc(e.level)}`,
    title: titleOf(e),
    sub: e.titleDe ? e.titleEn : '',
    back: 'folgen',
  }));

  // learned-word progress
  const learnedCount = () => words.filter(({ word }) => { const c = store.getCard(srs.cardId.word(word.key, 'de-en')); return c && c.state !== 'new'; }).length;
  const learned = learnedCount();
  root.appendChild(h('div.cn-status',
    h('div.grow', h('div.muted.small', { text: `${learned} von ${words.length} Wörtern gelernt` }), h('div', { html: bar(words.length ? learned / words.length : 0, { cls: 'thin' }) })),
    watchedToggle(e.ep)));

  // tabs
  const body = h('div.cn-body');
  let tab = learned >= words.length && words.length ? 'grammatik' : 'woerter';
  const draw = () => {
    body.replaceChildren();
    if (tab === 'woerter') drawWords(body, ctx, e, words);
    else if (tab === 'grammatik') drawGrammar(body, ctx, e);
    else drawScene(body, ctx, e);
  };
  root.appendChild(segmented([{ value: 'woerter', label: 'Wörter' }, { value: 'grammatik', label: 'Grammatik' }, { value: 'szene', label: 'Szene' }], tab, (v) => { tab = v; draw(); }, { cls: 'cn-tabs' }));
  root.appendChild(body);
  draw();

  // prev / next
  root.appendChild(h('div.cn-pager',
    e.ep > 1 ? h('a.btn.btn-secondary', { href: `#/folge/${e.ep - 1}`, html: `${icon('back', { size: 16 })} Folge ${e.ep - 1}` }) : h('span'),
    e.ep < 100 ? h('a.btn.btn-secondary', { href: `#/folge/${e.ep + 1}`, html: `Folge ${e.ep + 1} ${icon('chevron', { size: 16 })}` }) : h('span')));

}

function watchedToggle(ep) {
  const b = h('button.btn.cn-watch', { type: 'button' });
  const sync = () => {
    const on = conan.progress.watched(ep);
    b.classList.toggle('on', on);
    b.innerHTML = on ? `${icon('check', { size: 16 })} Gesehen` : `${icon('play', { size: 16 })} Gesehen?`;
    b.setAttribute('aria-pressed', String(on));
  };
  b.addEventListener('click', () => {
    const on = !conan.progress.watched(ep);
    conan.progress.setWatched(ep, on);
    sync();
    if (on) toast(isDetektiv() ? `Folge ${ep} – Fall abgeschlossen!` : `Folge ${ep} als gesehen markiert`, { type: 'good', icon: 'check' });
  });
  sync();
  return b;
}

// ---- Wörter
function wordHtml(w) {
  if (w.pos === 'noun') {
    const art = w.g === 'pl' ? 'die' : G.DEF_NOM[w.g] || '';
    return `<span class="art ${genderClass(w.g)}">${esc(art)}</span> ${esc(w.de)}`;
  }
  if (w.pos === 'verb' && w.refl && !w.de.startsWith('sich ')) return `<span class="muted">sich</span> ${esc(w.de)}`;
  return esc(w.de);
}
const sayable = (w) => (w.pos === 'noun' ? `${w.g === 'pl' ? 'die' : G.DEF_NOM[w.g] || ''} ${w.de}` : w.de);

function drawWords(body, ctx, e, words) {
  const { content, store, nav } = ctx;
  const fresh = words.filter(({ word }) => !store.getCard(srs.cardId.word(word.key, 'de-en')));
  const start = (onlyKrimi = false) => {
    const rng = makeRng(Date.now());
    const pick = words.filter(({ src }) => !onlyKrimi || src.krimi);
    const items = pick.map(({ word }) => {
      const id = srs.cardId.word(word.key, 'de-en');
      const isNew = !store.getCard(id);
      return { cardId: id, kind: 'word', word, dir: 'de-en', intro: isNew, source: isNew ? 'new' : null, exercise: wordExercise(word, 'de-en', { content, rng }) };
    }).filter((i) => i.exercise);
    if (!items.length) { toast('Keine Wörter zum Üben.'); return; }
    startCustomSession({ title: `Folge ${e.ep}: Wörter`, kicker: `${items.length} Wörter · ${items.filter((i) => i.intro).length} neu`, items: rng.shuffle(items), back: `folge/${e.ep}` }, nav);
  };
  body.append(
    h('button.btn.btn-primary.btn-block.btn-lg', { type: 'button', html: `${icon('play', { size: 18, fill: true })} Wörter lernen${fresh.length ? ` (${fresh.length} neu)` : ''}`, onclick: () => start(false) }),
    h('button.btn.btn-ghost.btn-block.cn-krimi-btn', { type: 'button', text: `Nur die ${words.filter((x) => x.src.krimi).length} Krimi-Wörter`, onclick: () => start(true) }));
  const list = h('div.list.cn-words');
  for (const { src, word } of words) {
    const c = store.getCard(srs.cardId.word(word.key, 'de-en'));
    const known = c && c.state !== 'new';
    const ex = h('div.cn-ex', h('div', { lang: 'de', text: src.ex }), h('div.muted', { text: src.exEn }));
    const row = h('div.row.cn-word', { class: known ? 'known' : '' },
      h('div.grow',
        h('div.row-title', { lang: 'de', html: `${wordHtml(src)}${src.krimi ? ' <span class="cn-krimi" title="Krimi-Wort" aria-label="Krimi-Wort"></span>' : ''}` }),
        h('div.row-sub', { text: `${src.en}${src.pos === 'noun' && src.pl && src.pl !== '-' ? ` · Pl. ${src.pl}` : ''}${src.pos === 'verb' ? ` · ${src.p3}, ${src.prt}, ${src.aux === 'sein' ? 'ist' : 'hat'} ${src.pp}` : ''}` }),
        ex),
      speakBtn(sayable(src), { size: 18, cls: 'quiet' }));
    row.addEventListener('click', () => row.classList.toggle('open'));
    list.appendChild(row);
  }
  body.appendChild(list);
  body.appendChild(h('p.muted.small.cn-hint', { text: 'Tippe auf ein Wort für das Beispiel. Gelernte Wörter kommen in deine tägliche Wiederholung.' }));
}

// ---- Grammatik
function drawGrammar(body, ctx, e) {
  const { content } = ctx;
  for (const g of e.grammar || []) {
    const meta = content.topicMeta(g.topic);
    body.appendChild(h('div.card.cn-gram',
      h('div.card-title', { html: md(meta ? meta.title : g.topic) }),
      h('p.cn-note', { html: md(g.note || '') }),
      meta ? h('div.cn-gram-btns',
        h('a.btn.btn-secondary', { href: `#/topic/${g.topic}`, html: `${icon('book', { size: 16 })} Lektion` }),
        h('a.btn.btn-secondary', { href: `#/practice/${g.topic}?m=10`, html: `${icon('bolt', { size: 16 })} Üben` })) : null));
  }
}

// ---- Szene
const SPEAKER = { conan: 'conan', shinichi: 'shinichi', ran: 'ran', kogoro: 'kogoro', agasa: 'agasa', 'professor agasa': 'agasa', ai: 'ai', genta: 'genta', mitsuhiko: 'mitsuhiko', ayumi: 'ayumi', 'detective boys': 'boys', megure: 'megure', 'inspektor megure': 'megure', takagi: 'takagi', 'inspektor takagi': 'takagi', gin: 'gin', wodka: 'vodka', vodka: 'vodka', sonoko: 'sonoko', heiji: 'heiji', 'heiji hattori': 'heiji', yokomizo: 'yokomizo', 'inspektor yokomizo': 'yokomizo', yusaku: 'yusaku', yukiko: 'yukiko', eri: 'eri', kid: 'kid', 'kaito kid': 'kid' };
function speakerId(sp) {
  const k = String(sp || '').toLowerCase().replace(/\s*\(.*\)\s*$/, '').trim();
  return SPEAKER[k] || null;
}
const isNarrator = (sp) => /^erzähler/i.test(sp || '');
const thinks = (sp) => /\(denkt\)/i.test(sp || '');

function drawScene(body, ctx, e) {
  const d = e.dialogue || { lines: [] };
  const show = () => {
    body.replaceChildren();
    body.appendChild(h('div.card.cn-summary', h('div.kicker', { text: 'Worum es geht (Englisch)' }), h('p', { text: e.summaryEn })));
    const lines = d.lines || [];
    const els = [];
    let playing = false;
    const play = h('button.btn.btn-secondary.btn-block', { type: 'button', html: `${icon('headphones', { size: 16 })} Szene vorlesen` });
    play.addEventListener('click', async () => {
      if (playing) { playing = false; (await import('../tts.js')).tts.cancel(); return; }
      playing = true;
      play.innerHTML = `${icon('x', { size: 16 })} Stopp`;
      for (let i = 0; i < lines.length && playing && els[i].isConnected; i++) {
        els[i].classList.add('now');
        els[i].scrollIntoView({ block: 'center', behavior: 'smooth' });
        try { await speak(lines[i].de, { character: isNarrator(lines[i].sp) ? false : (speakerId(lines[i].sp) || false) }); } catch { /* ignore */ }
        els[i].classList.remove('now');
      }
      playing = false;
      play.innerHTML = `${icon('headphones', { size: 16 })} Szene vorlesen`;
    });
    body.append(h('div.cn-scene-head', h('div.card-title', { text: d.title || 'Szene' })), play,
      h('p.muted.small', { text: 'Tippe auf eine Zeile für die Übersetzung.' }));
    const wrap = h('div.cn-scene');
    for (const ln of lines) {
      let el;
      if (isNarrator(ln.sp)) {
        el = h('div.cn-line.cn-narr', h('div', { lang: 'de', text: ln.de }), h('div.cn-en', { text: ln.en }), ln.note ? h('div.cn-lnote', { html: md(ln.note) }) : null);
      } else {
        const id = speakerId(ln.sp);
        const av = id ? cast.avatarImg(id, 36) : h('span.cn-av', { text: String(ln.sp || '?').trim().charAt(0).toUpperCase() });
        el = h('div.cn-line', { class: thinks(ln.sp) ? 'cn-think' : '' }, av,
          h('div.cn-bub',
            h('div.cn-sp', { text: ln.sp }),
            h('div', { lang: 'de', text: ln.de }),
            h('div.cn-en', { text: ln.en }),
            ln.note ? h('div.cn-lnote', { html: md(ln.note) }) : null),
          speakBtn(ln.de, { size: 18, character: isNarrator(ln.sp) ? false : (speakerId(ln.sp) || false) }));
      }
      el.addEventListener('click', () => el.classList.toggle('open'));
      els.push(el);
      wrap.appendChild(el);
    }
    body.appendChild(wrap);
  };
  const partOne = /Part 1|\(1\)|Teil 1/i.test(`${e.titleEn} ${e.titleDe || ''}`);
  body.appendChild(h('div.card.cn-spoiler',
    h('div.card-title', { html: `${icon('alert', { size: 18 })} Spoiler-Warnung` }),
    h('p', { text: partOne ? 'Die Szene erzählt die Handlung dieser Folge nach. Der Täter wird erst im nächsten Teil verraten.' : 'Die Szene erzählt den ganzen Fall nach – auch, wer der Täter ist. Am besten liest du sie erst, nachdem du die Folge gesehen hast.' }),
    h('button.btn.btn-primary.btn-block', { type: 'button', text: 'Szene trotzdem zeigen', onclick: show })));
  if (conan.progress.watched(e.ep)) show();
}

// ---------------------------------------------------------------- styles (scoped .cn-*)
let cssDone = false;
function injectCSS() {
  if (cssDone) return;
  cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.cn-prog { margin: -4px 2px 18px; }
.cn-hero { display: block; padding: 18px 18px 16px; color: inherit; }
.cn-hero-kicker { font-size: 12.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.cn-hero-title { font-family: var(--font-display); font-size: 22px; font-weight: 700; line-height: 1.2; margin: 4px 0 2px; }
.cn-hero-sub { font-size: 14px; color: var(--muted); }
.cn-hero .btn { margin-top: 14px; }
.cn-routine { margin: 14px 4px 0; font-size: 15px; color: var(--text-2); }
.cn-routine summary { cursor: pointer; color: var(--accent); font-weight: 600; font-size: 14.5px; list-style: none; padding: 6px 0; }
.cn-routine summary::-webkit-details-marker { display: none; }
.cn-routine summary::after { content: " ›"; }
.cn-routine[open] summary::after { content: " ⌄"; }
.cn-routine ol { margin: 4px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; line-height: 1.4; }
.cn-seg, .cn-tabs { margin: 18px 0 12px; }
.cn-row { gap: 14px; }
.cn-num { flex: none; width: 28px; text-align: right; font-weight: 650; font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; display: inline-flex; justify-content: flex-end; }
.cn-check { color: var(--good); }
.cn-list .row.cn-seen .row-title { color: var(--muted); }
.cn-foot { text-align: center; margin: 20px 8px; }
.cn-status { display: flex; align-items: center; gap: 14px; margin: 4px 2px 0; }
.cn-status .grow { display: flex; flex-direction: column; gap: 6px; }
.cn-watch { flex: none; min-height: 36px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line-strong, var(--line)); background: transparent; color: var(--muted); font-weight: 600; font-size: 14px; display: inline-flex; gap: 5px; align-items: center; }
.cn-watch.on { background: var(--good-soft); color: var(--good); border-color: transparent; }
.cn-krimi-btn { margin-top: 2px; font-size: 15px; }
.cn-hint { margin: 12px 4px 0; }
.cn-word .speak-btn.quiet { background: transparent; }
.cn-body > .btn { margin-bottom: 10px; }
.cn-word { align-items: flex-start; gap: 10px; cursor: pointer; }
.cn-word.known .row-title::after { content: " ✓"; color: var(--good); font-size: 14px; }
.cn-krimi { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--bad); vertical-align: middle; margin-left: 4px; }
.cn-ex { display: none; margin-top: 6px; font-size: 14px; line-height: 1.35; }
.cn-word.open .cn-ex { display: block; }
.cn-gram .cn-note { margin: 10px 0 12px; line-height: 1.45; }
.cn-gram-btns { display: flex; gap: 8px; }
.cn-gram-btns .btn { flex: 1; }
.cn-spoiler p { margin: 8px 0 12px; }
.cn-summary p { margin: 6px 0 0; line-height: 1.45; }
.cn-scene-head { display: flex; align-items: center; justify-content: space-between; margin: 18px 2px 10px; }
.cn-scene { display: flex; flex-direction: column; gap: 10px; margin-bottom: 18px; }
.cn-line { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.cn-line .cast-avatar { flex: none; border-radius: 50%; object-fit: cover; background: #fff; }
.cn-av { flex: none; width: 36px; height: 36px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--card-press, #e5e7eb); color: var(--muted); font-weight: 700; }
.cn-bub { flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--card-border); border-radius: 14px; border-top-left-radius: 4px; padding: 8px 12px; line-height: 1.4; }
.cn-think .cn-bub { font-style: italic; background: transparent; border-style: dashed; box-shadow: none; }
.cn-sp { font-size: 12px; font-weight: 700; color: var(--accent); margin-bottom: 2px; }
.cn-en { display: none; color: var(--muted); font-size: 14px; margin-top: 4px; }
.cn-lnote { display: none; font-size: 13px; margin-top: 4px; color: var(--accent); }
.cn-line.open .cn-en, .cn-line.open .cn-lnote { display: block; }
.cn-narr { flex-direction: column; gap: 0; text-align: center; font-style: italic; color: var(--muted); padding: 2px 18px; }
.cn-line.now .cn-bub, .cn-narr.now { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 14px; }
.cn-pager { display: flex; justify-content: space-between; gap: 8px; margin: 20px 0 8px; }
`;
  document.head.appendChild(s);
}
