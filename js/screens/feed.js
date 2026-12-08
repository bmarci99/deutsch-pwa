// Alltagsdeutsch (#/feed): short social-media-style posts + comments in real everyday German (Frankfurt & co.).
// Tap any word → meaning (the post's own gloss first, then the slang/Kultur lists, the vocabulary and verb forms),
// with audio and ★ Lernwort. Per post: read aloud, translation, comments. ?lesson=1 = today's lesson step (3 posts).
import { h, md, esc, icon, pageHeader, speak, speakBtn, levelBadge, sheet, toast, haptic, empty, isDetektiv } from '../ui.js';
import { extra, REG_LABEL, speakable, authorVoice } from '../extra.js';
import { displayWord } from '../drills/index.js';
import { regBadge } from './liste.js';

const READ_KEY = 'dd.feed.read';
const UI_KEY = 'dd.ui.feed';
const PAGE = 12;
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]')); } catch { return new Set(); } };
const markRead = (id) => { try { const s = readSet(); s.add(id); localStorage.setItem(READ_KEY, JSON.stringify([...s].slice(-500))); } catch { /* ignore */ } };
const loadUi = () => { try { return JSON.parse(localStorage.getItem(UI_KEY) || '{}'); } catch { return {}; } };
const saveUi = (o) => { try { localStorage.setItem(UI_KEY, JSON.stringify({ ...loadUi(), ...o })); } catch { /* ignore */ } };

export { speakable };

/** Split text into word tokens and the rest; words inside a gloss phrase are flagged. → [{t, word, gl}] */
export function tokenize(text, gloss = []) {
  const ranges = [];
  const low = text.toLowerCase();
  for (const g of gloss) {
    const p = g.de.toLowerCase();
    let i = low.indexOf(p);
    while (i >= 0) { ranges.push([i, i + p.length]); i = low.indexOf(p, i + p.length); }
  }
  const out = [];
  const re = /\p{L}[\p{L}\p{M}\p{N}'’-]*/gu;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    const gl = ranges.some(([a, b]) => m.index >= a && m.index < b);
    out.push({ t: m[0], word: true, gl });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

export async function render(root, ctx) {
  const { content, store, query, nav } = ctx;
  const lesson = query.lesson === '1';
  root.appendChild(pageHeader({ title: 'Alltagsdeutsch', sub: lesson ? 'Lektion: 3 Posts lesen — tipp auf Wörter, die du nicht kennst' : 'Echte Sprache aus dem Alltag — tipp auf jedes Wort', back: lesson ? 'lektion' : 'ueben' }));
  const holder = h('div', h('div.empty', h('p', { text: 'Lädt …' })));
  root.appendChild(holder);
  const feed = await extra.feed(content);
  if (!ctx.token()) return;
  if (!feed.posts.length) { holder.replaceChildren(empty('Der Feed ist noch nicht geladen. Bist du offline? Dann später nochmal.', { ic: 'feed' })); return; }

  const ui = loadUi();
  let tag = lesson ? '' : ui.tag || '';
  let shown = PAGE;
  const read = readSet();
  const lv = store.settings.level || 'B2';
  const order = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };

  // tags by frequency
  const freq = new Map();
  for (const p of feed.posts) for (const t of p.tags || []) freq.set(t, (freq.get(t) || 0) + 1);
  const tags = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 18);

  const chips = h('div.chips', { role: 'group', 'aria-label': 'Themen' });
  const list = h('div.feed');
  const more = h('button.btn.btn-secondary.btn-block', { type: 'button', text: 'Mehr laden', onclick: () => { shown += PAGE; draw(); } });
  holder.replaceChildren(...[lesson ? null : chips, list, lesson ? null : more].filter(Boolean));

  const drawChips = () => chips.replaceChildren(...['', ...tags].map((t) => h('button.chip', { type: 'button', 'aria-pressed': String(t === tag), text: t || 'Alle', onclick: () => { tag = t; shown = PAGE; saveUi({ tag }); drawChips(); draw(); } })));

  function posts() {
    if (lesson) {
      // three unread posts at or below the learner's level (the newest-numbered ones first would repeat; take in order)
      const fit = feed.posts.filter((p) => (order[p.lvl] ?? 2) <= (order[lv] ?? 3));
      const unread = fit.filter((p) => !read.has(p.id));
      return (unread.length >= 3 ? unread : fit).slice(0, 3);
    }
    return feed.posts.filter((p) => !tag || (p.tags || []).includes(tag));
  }

  function draw() {
    const ps = posts();
    list.replaceChildren(...ps.slice(0, shown).map((p) => postCard(ctx, feed, p)));
    more.hidden = lesson || ps.length <= shown;
    if (lesson) {
      list.appendChild(h('button.btn.btn-primary.btn-lg.btn-block', {
        type: 'button', style: { marginTop: '8px' }, html: `${icon('check', { size: 18 })} Gelesen — weiter in der Lektion`,
        onclick: () => { ps.forEach((p) => markRead(p.id)); store.markLessonStep('feed'); nav('lektion', { auto: '1' }); },
      }));
    }
  }
  drawChips();
  draw();
}

function avatar(a, size = 40) {
  const initials = (a?.name || '?').split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  return h('div.fd-av', { style: { background: a?.color || 'var(--accent)', width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.4)}px` }, text: initials, 'aria-hidden': 'true' });
}

function textEl(ctx, text, post, voice) {
  const el = h('div.fd-text', { lang: 'de' });
  for (const tk of tokenize(text, post.gloss)) {
    if (!tk.word) { el.appendChild(document.createTextNode(tk.t)); continue; }
    const s = h('span.wtok', { class: tk.gl ? 'gl' : '', text: tk.t });
    s.addEventListener('click', (e) => { e.stopPropagation(); wordSheet(ctx, tk.t, post, text, tk.gl, voice); });
    el.appendChild(s);
  }
  return el;
}

function postCard(ctx, feed, p) {
  const a = feed.authors.get(p.author);
  const en = h('div.fd-en', { hidden: true, text: p.en });
  const comments = h('div.fd-comments', { hidden: true });
  const nC = (p.comments || []).length;
  const cBtn = nC ? h('button.fd-act', { type: 'button', html: `${icon('chat', { size: 17 })} ${nC}` }) : null;
  if (cBtn) cBtn.onclick = () => {
    const open = comments.hidden;
    comments.hidden = !open;
    cBtn.classList.toggle('on', open);
    if (open && !comments.childElementCount) {
      for (const c of p.comments) {
        const ca = feed.authors.get(c.author);
        const cen = h('div.fd-en', { hidden: true, text: c.en });
        comments.appendChild(h('div.fd-comment',
          avatar(ca, 30),
          h('div.grow',
            h('div.fd-cname', { text: ca?.name || c.author }),
            textEl(ctx, c.text, p, authorVoice(ca)),
            cen,
            h('div.fd-cacts',
              h('button.fd-act.sm', { type: 'button', html: `${icon('speaker', { size: 15 })}`, 'aria-label': 'Vorlesen', onclick: (e) => speak(speakable(c.text), { btn: e.currentTarget, voice: authorVoice(ca) }) }),
              h('button.fd-act.sm', { type: 'button', html: `${icon('translate', { size: 15 })} EN`, onclick: () => { cen.hidden = !cen.hidden; } })))));
      }
      const cg = chips(restGloss);
      if (cg) comments.appendChild(cg);
    }
  };
  // chips for phrases in the post itself; phrases that only occur in comments appear with the comments
  const inText = (g, t) => t.toLowerCase().includes(g.de.toLowerCase());
  const chips = (list) => list.length ? h('div.fd-gloss', list.map((g) => h('span.fd-gl', { lang: 'de', html: `<b>${esc(g.de)}</b> ${esc(g.en)}` }))) : null;
  const postGloss = (p.gloss || []).filter((g) => inText(g, p.text));
  const restGloss = (p.gloss || []).filter((g) => !inText(g, p.text));
  const gloss = chips(postGloss);
  return h('article.card.fd-post',
    h('div.fd-head',
      avatar(a),
      h('div.grow',
        h('div.fd-name', { html: `${esc(a?.name || p.author)} ${levelBadge(p.lvl)}` }),
        h('div.fd-bio', { text: [a?.bio, p.when].filter(Boolean).join(' · ') }))),
    textEl(ctx, p.text, p, authorVoice(a)),
    en,
    gloss,
    h('div.fd-tags', (p.tags || []).map((t) => h('span', { text: `#${t}` }))),
    h('div.fd-acts',
      h('button.fd-act', { type: 'button', html: `${icon('speaker', { size: 17 })} Vorlesen`, onclick: (e) => { markRead(p.id); speak(speakable(p.text), { btn: e.currentTarget, voice: authorVoice(a) }); } }),
      h('button.fd-act', { type: 'button', html: `${icon('translate', { size: 17 })} Übersetzung`, onclick: (e) => { en.hidden = !en.hidden; e.currentTarget.classList.toggle('on', !en.hidden); markRead(p.id); } }),
      cBtn),
    comments);
}

const SRC_LABEL = { gloss: 'in diesem Post', grammar: 'Grammatikwort', compound: 'Zusammengesetztes Wort — Teil aus dem Wortschatz', list: 'Sonderliste', vocab: 'Wortschatz', verb: 'Verbform' };

export function wordSheet(ctx, token, post, sentence, inGloss = false, voice = undefined) {
  const { content, store } = ctx;
  const r = extra.lookup(content, token, { post, inGloss });
  haptic('light');
  const w = r?.word || null;
  const bodyEl = h('div.wsheet');
  const headWord = w ? displayWord(w) : r ? r.de : token;
  bodyEl.appendChild(h('div.ws-top',
    h('div.grow',
      h('div.ws-de', { lang: 'de', html: `${esc(headWord)} ${w?.reg ? regBadge(w.reg) : ''}` }),
      r?.form && r.form.toLowerCase() !== r.de.toLowerCase() ? h('div.muted.small', { text: `„${r.form}“ ist eine Form von ${r.de}` }) : null),
    speakBtn(speakable(headWord), { size: 24 })));
  if (r) {
    bodyEl.appendChild(h('div.ws-en', { text: r.en || '—' }));
    bodyEl.appendChild(h('div.ws-src.muted.small', { text: SRC_LABEL[r.src] || '' }));
    if (w?.std) bodyEl.appendChild(h('div.xrow-std', { html: `${icon('swap', { size: 14 })} Neutral: <b lang="de">${esc(w.std)}</b>` }));
    if (w?.note) bodyEl.appendChild(h('div.xrow-note', { html: md(w.note) }));
    if (w?.reg && REG_LABEL[w.reg]) bodyEl.appendChild(h('div.muted.small', { text: REG_LABEL[w.reg].en }));
  } else {
    bodyEl.appendChild(h('p.muted', { text: 'Dieses Wort steht nicht im Wörterbuch der App (Name, Eigenname oder sehr spezielle Form). Die Übersetzung des ganzen Posts hilft meistens weiter.' }));
  }
  bodyEl.appendChild(h('div.ws-sent', h('div.grow.small', { lang: 'de', text: speakable(sentence).slice(0, 160) }), speakBtn(speakable(sentence), { size: 18, slow: true, voice })));
  const actions = [];
  if (w?.key) {
    const on = store.isLater(w.key);
    actions.push({ label: on ? '★ Lernwort (entfernen)' : '☆ Als Lernwort merken', primary: !on, onClick: (close) => { if (store.isLater(w.key)) { store.unmarkLater(w.key); toast('Entfernt.'); } else { store.markLater(w.key); toast(`**${displayWord(w)}** gemerkt — kommt in die Wiederholung.`, { icon: 'star' }); } close(); } });
    actions.push({ label: 'Details', onClick: (close) => { close(); location.hash = `#/vocab/${encodeURIComponent(w.key)}`; } });
  }
  sheet({ title: isDetektiv() ? 'Spur' : 'Wort', body: bodyEl, actions });
  if (store.settings.autoplayAudio !== false) speak(speakable(headWord));
}
