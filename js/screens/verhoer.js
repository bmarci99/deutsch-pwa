// Verhör: talk German with Conan (AI, online). Hub #/verhoer · chat #/verhoer/<scenario id>.
// Every message is corrected (English explanations, linked to the grammar topic) and mistakes go into the Fehlerheft,
// whose practice pulls exercises from that topic. Conversations are kept on the device (resume any time); the
// evaluation at the end is cached with the conversation, so it never costs a second request.
import { h, md, esc, icon, pageHeader, answerInput, toast, xpBurst, haptic, sheet, confirmSheet, reducedMotion } from '../ui.js';
import { ai } from '../ai.js';
import { SCENARIOS, GROUPS, mysteryScenario, scenarioById, MYSTERY_COUNT } from '../chat-scenarios.js';
import { cast } from '../cast.js';
import { tts } from '../tts.js';
import { AI_CONFIG } from '../firebase-config.js';
import { CASES, caseById, notebook, saveNotebook, resetCase, picKey } from '../mord-cases.js';
import { suspectPortrait } from '../portraits.js';
import { tokenize, wordSheet } from './feed.js';
import { extra } from '../extra.js';

const CONV = (id) => `dd.chat.v1.${id}`;
const DONE_KEY = 'dd.chat.done';     // {scenarioId: {at, n}}
const UI_KEY = 'dd.ui.verhoer';      // {voice, showEn}
const ls = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } },
};
const prefs = () => ({ voice: true, showEn: false, ...ls.get(UI_KEY, {}) });
const setPref = (o) => ls.set(UI_KEY, { ...prefs(), ...o });

export function render(root, ctx) {
  if (ctx.path.startsWith('mord/')) return renderCase(root, ctx);
  return ctx.params.id ? renderChat(root, ctx) : renderHub(root, ctx);
}

// ====================================================================== avatar
function avatar(partner, size = 36) {
  if (partner.cast) { const img = cast.avatarImg(partner.cast, size); img.classList.add('vh-av'); return img; }
  const initials = partner.name.replace(/^(Frau|Herr|Dr\.|Inspektor)\s+/g, '').slice(0, 1);
  const hue = [...partner.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const el = h('span.vh-av.vh-av-txt', { 'aria-hidden': 'true' });
  el.style.cssText = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;--h:${hue}`;
  // own on-device picture → licensed default picture → initials
  const show = async () => {
    const own = partner.pic && await cast.customURL(partner.pic);
    const url = own || partner.img;
    el.textContent = '';
    if (url) {
      el.classList.add('has-img');
      // drawn portraits: zoom onto the face at small sizes (own photos are already cropped)
      el.classList.toggle('portrait-sm', !own && size < 64);
      el.appendChild(h('img', { src: url, alt: '', width: size, height: size, decoding: 'async' }));
    }
    else { el.classList.remove('has-img'); el.textContent = initials; }
  };
  if (partner.pic || partner.img) {
    el.textContent = initials;
    show();
    if (partner.pic) { const off = cast.onAvatarChange((k) => { if (!el.isConnected) off(); else if (k === partner.pic) show(); }); }
  } else el.textContent = initials;
  return el;
}

/** Sheet: choose / remove a suspect's picture (stored only on this device). */
function pictureSheet(p) {
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const body = h('div.vh-picsheet',
    h('div.vh-picsheet-av', avatar(p, 96)),
    h('p.muted.small', { text: 'Das Bild bleibt nur auf diesem Gerät – es wird nirgends hochgeladen.' }), input);
  const s = sheet({ title: p.name, body, actions: [
    { label: 'Bild wählen', primary: true, onClick: () => input.click() },
    { label: 'Entfernen', onClick: async (close) => { await cast.clearAvatar(p.pic); close(); toast('Bild entfernt'); } },
  ] });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    try { await cast.setAvatar(p.pic, f); toast('Bild gespeichert'); s.close(); }
    catch { toast('Dieses Bild geht leider nicht – ein anderes?'); }
  });
}

// ====================================================================== hub
function renderHub(root, ctx) {
  const st = ai.status();
  const done = ls.get(DONE_KEY, {});
  root.appendChild(pageHeader({ title: 'Verhör', sub: 'Sprich Deutsch mit Conan – er korrigiert dich nebenbei.', back: 'ueben' }));

  if (!st.ready) root.appendChild(setupCard());

  // ---- Conan hero
  const free = SCENARIOS.find((s) => s.id === 'plaudern');
  const running = [...SCENARIOS, ...Array.from({ length: MYSTERY_COUNT }, (_, i) => scenarioById(`raetsel-${i}`))]
    .map((s) => ({ s, c: ls.get(CONV(s.id)) })).filter((x) => x.c && !x.c.summary && x.c.msgs?.some((m) => m.who === 'me'))
    .sort((a, b) => b.c.updatedAt - a.c.updatedAt)[0];
  const teaser = ['Ich habe Zeit – Onkel Kogoro schläft. Erzähl mir was!', 'Jeder Satz ist eine Spur. Lass uns ermitteln!', 'Na, Partner? Bereit für ein Verhör auf Deutsch?'][new Date().getDate() % 3];
  root.appendChild(h('div.card.vh-hero',
    h('div.vh-hero-top', avatar(free.partner, 58), h('div.vh-hero-bubble', { lang: 'de', text: teaser })),
    h('div.vh-hero-btns',
      h('a.btn.btn-primary.btn-lg', { href: '#/verhoer/plaudern', html: `${icon('chat', { size: 20 })} Plaudern` }),
      running ? h('a.btn.btn-secondary.btn-lg.vh-resume', { href: `#/verhoer/${running.s.id}`, html: `${icon('play', { size: 16, fill: true })} <span>Weiter: ${esc(running.s.title)}</span>` }) : null)));

  // ---- mystery of the day
  const m = mysteryScenario(0);
  const mDone = done[m.id] && new Date(done[m.id].at).toDateString() === new Date().toDateString();
  root.appendChild(h('a.card.tap.vh-mystery', { href: `#/verhoer/${m.id}` },
    h('div.vh-mystery-head', h('span.vh-mystery-kicker', { html: `${icon('magnifier', { size: 15 })} Rätsel des Tages` }), mDone ? h('span.badge.good', { text: 'gelöst' }) : null),
    h('div.vh-mystery-title', { text: m.title }),
    h('p.vh-mystery-text', { lang: 'de', text: m.mystery.de }),
    h('div.vh-mystery-foot', { text: 'Nur Ja/Nein-Fragen erlaubt · B1' })));

  // ---- murder cases
  root.appendChild(h('div.vh-sec', h('h2', { text: 'Mordfälle' }), h('span.muted.small', { text: 'Ermitteln, verhören, überführen' })));
  const grid = h('div.vh-cases');
  for (const c of CASES) {
    const nb = notebook(c.id);
    const total = Object.keys(c.clues).length;
    grid.appendChild(h('a.card.tap.vh-case', { href: `#/mord/${c.id}`, class: nb.solved ? 'solved' : '' },
      h('div.vh-case-top', h('span.vh-case-place', { text: c.place }), nb.solved ? h('span.vh-case-stamp', { text: 'Gelöst' }) : h('span.vh-case-lvl', { text: c.level })),
      h('div.vh-case-title', { text: c.title }),
      h('div.vh-case-teaser', { lang: 'de', text: c.teaser[0] }),
      h('div.vh-case-prog', h('span.vh-usage-bar', h('i', { style: { width: `${(nb.clues.length / total) * 100}%` } })), h('span', { text: `${nb.clues.length}/${total} Spuren` }))));
  }
  root.appendChild(grid);

  // ---- scenario groups
  for (const g of GROUPS) {
    root.appendChild(h('div.vh-sec', h('h2', { text: g.title }), h('span.muted.small', { text: g.sub })));
    const list = h('div.list.vh-list');
    for (const s of SCENARIOS.filter((x) => x.group === g.id)) {
      const c = ls.get(CONV(s.id));
      const state = done[s.id] ? 'done' : c?.msgs?.some((x) => x.who === 'me') ? 'running' : '';
      list.appendChild(h('a.row.vh-row', { href: `#/verhoer/${s.id}` },
        avatar(s.partner, 42),
        h('div.grow', h('div.row-title', { text: s.title }), h('div.row-sub', { text: `${s.level} · ${s.partner.role || s.partner.name} · ${s.sub}` })),
        state === 'done' ? h('span.vh-state.done', { html: icon('check', { size: 16 }), 'aria-label': 'abgeschlossen' })
          : state === 'running' ? h('span.vh-state.running', { 'aria-label': 'läuft' }) : h('span.chev', { html: icon('chevron', { size: 18 }) })));
    }
    root.appendChild(list);
  }
  root.appendChild(usageLine());
}

function setupCard() {
  return h('div.card.vh-setup',
    h('div.card-title', { html: `${icon('info', { size: 18 })} Noch nicht verbunden` }),
    h('p', { text: 'Das Verhör nutzt Gemini über Firebase AI Logic (kostenlos). Einmal im Firebase-Konsole einschalten, dann geht es los.' }),
    h('ol', ...['Firebase-Konsole → Projekt → **AI Logic** → „Get started“ → **Gemini Developer API**.', 'Projekteinstellungen → Web-App → **appId** kopieren.', '**App Check** mit reCAPTCHA einrichten (schützt dein Gratis-Kontingent).'].map((t) => h('li', { html: md(t) }))));
}

function usageLine() {
  const n = ai.usedToday();
  const lim = AI_CONFIG.dailyLimit;
  const el = h('button.vh-usage', { type: 'button' },
    h('span', { html: `${icon('bolt', { size: 14 })} Heute ${n} ${n === 1 ? 'Nachricht' : 'Nachrichten'}${lim ? ` von ca. ${lim}` : ''}` }),
    lim ? h('span.vh-usage-bar', h('i', { style: { width: `${Math.min(100, (n / lim) * 100)}%` } })) : null);
  el.addEventListener('click', () => sheet({
    title: 'Tageslimit',
    body: h('div.vh-sheet-text',
      h('p', { html: md(`Heute gesendet: **${n}** ${lim ? `von etwa **${lim}**` : ''}. Jede Nachricht (und jede Auswertung) ist eine Anfrage an die kostenlose Gemini-Stufe.`) }),
      h('p', { text: 'Das Limit setzt Google und es gilt pro Tag. Wenn es erreicht ist, macht Conan Pause – der Rest der App funktioniert normal, und am nächsten Tag geht es weiter. Kosten entstehen nie.' }),
      h('p.muted', { text: 'Datenschutz: In der kostenlosen Stufe darf Google Eingaben zur Verbesserung nutzen. Schreib keine echten Adressen, Dokumentnummern oder Gesundheitsdaten – erfinde Details einfach.' })),
  }));
  return el;
}

// ====================================================================== chat
function renderChat(root, ctx) {
  const { content, store, nav } = ctx;
  let scenario = scenarioById(ctx.params.id);
  if (!scenario) { nav('verhoer', null, { replace: true }); return; }
  const isMord = scenario.group === 'mord';
  const mcase = isMord ? caseById(scenario.caseId) : null;
  const backTo = isMord ? `mord/${mcase.id}` : 'verhoer';
  const missions = scenario.missions || [];
  const topics = content.topics;
  const knownTopic = (id) => !!content.topicMeta(id);
  ai.warm();

  // ---------- conversation state (saved per scenario)
  let conv = ls.get(CONV(scenario.id));
  const fresh = () => {
    const [de, en] = scenario.openers[Math.floor(Math.random() * scenario.openers.length)];
    // the opener is part of the model's history, so it stays consistent with it (no request needed to start)
    const opener = JSON.stringify({ corrected: '', corrections: [], praise: '', reply: de, reply_en: en, hints: [], missions_done: [], finished: false });
    return { v: 1, level: scenario.level, msgs: [{ who: 'ai', de, en }], history: [{ role: 'user', parts: [{ text: '[START]' }] }, { role: 'model', parts: [{ text: opener }] }], done: [], finished: false, startedAt: Date.now(), updatedAt: Date.now(), hints: [], summary: null };
  };
  if (!conv || conv.v !== 1) conv = fresh();
  const save = () => { conv.updatedAt = Date.now(); conv.msgs = conv.msgs.slice(-200); conv.history = conv.history.slice(-60); ls.set(CONV(scenario.id), conv); };
  let busy = false;
  let pendingFb = null;

  // ---------- chrome
  const p = prefs();
  const statusEl = h('div.vh-top-sub', { text: scenario.partner.role || (scenario.group === 'raetsel' ? 'Rätsel des Tages' : 'online') });
  const levelBtn = h('button.vh-pill', { type: 'button', 'aria-label': 'Sprachniveau', text: conv.level });
  const formalBtn = h('button.vh-pill.vh-formal', { type: 'button', 'aria-label': 'Höflichkeitsmodus (Sie)', 'aria-pressed': String(!!conv.formal), text: conv.formal ? 'Sie' : 'du' });
  const voiceBtn = h('button.icon-btn.vh-voice', { type: 'button', 'aria-label': 'Antworten vorlesen', 'aria-pressed': String(p.voice), html: icon('speaker', { size: 20 }) });
  const menuBtn = h('button.icon-btn', { type: 'button', 'aria-label': 'Menü', html: icon('more', { size: 22 }) });
  const top = h('div.vh-top',
    h('button.icon-btn.vh-back', { type: 'button', 'aria-label': 'Zurück', html: icon('back'), onclick: () => nav(backTo) }),
    avatar(scenario.partner, 38),
    h('div.vh-top-text', h('div.vh-top-name', { text: scenario.partner.name }), statusEl),
    formalBtn, levelBtn, voiceBtn, menuBtn);

  const brief = h('div.vh-brief');
  const log = h('div.vh-log', { role: 'log', 'aria-live': 'polite' });
  const endBox = h('div.vh-endbox');
  const wrap = h('div.vh', top, brief, log, endBox);
  root.replaceChildren(wrap);

  // composer lives outside .screen (its enter animation transform would break position: fixed)
  const input = answerInput({ multiline: true, placeholder: 'Schreib auf Deutsch …', label: 'Nachricht' });
  input.classList.add('vh-input');
  input.setAttribute('enterkeyhint', 'send');
  input.setAttribute('autocapitalize', 'sentences');
  const hintBtn = h('button.icon-btn.vh-hint-btn', { type: 'button', 'aria-label': 'Tipps', html: icon('lightbulb', { size: 21 }) });
  const helpBtn = h('button.icon-btn.vh-hint-btn', { type: 'button', 'aria-label': 'Formulierungshilfe', html: icon('translate', { size: 21 }) });
  const micBtn = h('button.icon-btn.vh-mic', { type: 'button', 'aria-label': 'Sprechen', html: icon('mic', { size: 21 }) });
  const sendBtn = h('button.vh-send', { type: 'button', 'aria-label': 'Senden', html: icon('send', { size: 20 }), disabled: true });
  const chips = h('div.vh-chips');
  const compose = h('div.vh-compose', chips, h('div.vh-compose-row', hintBtn, helpBtn, h('div.vh-field', input, micBtn), sendBtn));
  document.body.appendChild(compose);

  // ---------- brief (goal + missions)
  function drawBrief() {
    if (isMord && scenario.personId !== 'anklage') return drawNotebookBrief();
    const n = conv.done.length;
    if (!missions.length) { brief.replaceChildren(h('p.vh-goal', { text: scenario.goal })); return; }
    const open = brief.classList.contains('open') || !conv.msgs.some((m) => m.who === 'me');
    brief.classList.toggle('open', open);
    brief.replaceChildren(
      h('button.vh-brief-head', { type: 'button', 'aria-expanded': String(open), onclick: () => { brief.classList.toggle('open'); drawBrief(); } },
        h('span.vh-brief-title', { html: `${icon('target', { size: 16 })} Missionen` }),
        h('span.vh-dots', ...missions.map((_, i) => h('i', { class: conv.done.includes(i) ? 'on' : '' }))),
        h('span.vh-brief-count', { text: `${n}/${missions.length}` })),
      h('div.vh-brief-body',
        h('p.vh-goal', { text: scenario.goal }),
        h('ul.vh-missions', ...missions.map((m, i) => h('li', { class: conv.done.includes(i) ? 'on' : '', lang: 'de' }, h('span.vh-mcheck', { html: icon('check', { size: 13 }) }), h('span', { text: m }))))));
  }

  // ---------- murder case: notebook strip + "Beweis vorlegen"
  function drawNotebookBrief() {
    const nb = notebook(mcase.id);
    const total = Object.keys(mcase.clues).length;
    const open = brief.classList.contains('open');
    brief.replaceChildren(
      h('button.vh-brief-head', { type: 'button', 'aria-expanded': String(open), onclick: () => { brief.classList.toggle('open'); drawNotebookBrief(); } },
        h('span.vh-brief-title', { html: `${icon('book', { size: 16 })} Notizbuch` }),
        h('span.vh-dots', ...Object.keys(mcase.clues).map((id) => h('i', { class: nb.clues.includes(id) ? 'on' : '' }))),
        h('span.vh-brief-count', { text: `${nb.clues.length}/${total}` })),
      h('div.vh-brief-body',
        nb.clues.length ? h('ul.vh-notes', ...nb.clues.map((id) => h('li', { lang: 'de', text: mcase.clues[id][0] }))) : h('p.vh-goal', { text: 'Noch keine Spuren. Stell Fragen: Wann? Wo? Wer? Was haben Sie gesehen?' }),
        nb.clues.length ? h('button.btn.btn-secondary.btn-sm.vh-evidence', { type: 'button', html: `${icon('magnifier', { size: 15 })} Beweis vorlegen`, onclick: presentEvidence }) : null));
  }
  function presentEvidence() {
    const nb = notebook(mcase.id);
    const list = h('div.list');
    const s = sheet({ title: 'Beweis vorlegen', body: h('div', h('p.vh-sheet-text.muted', { text: 'Konfrontiere die Person mit einer Spur aus deinem Notizbuch.' }), list) });
    for (const id of nb.clues) {
      list.appendChild(h('button.row', { type: 'button', onclick: () => {
        s.close();
        input.value = `Wie erklären Sie das? ${mcase.clues[id][0]}`;
        input.dispatchEvent(new Event('input'));
        input.focus();
      } }, h('div.grow', h('div.row-title', { lang: 'de', text: mcase.clues[id][0] }), h('div.row-sub', { text: mcase.clues[id][1] }))));
    }
  }
  function addClues(ids) {
    if (!isMord || !ids.length) return;
    const nb = notebook(mcase.id);
    const fresh = ids.filter((id) => !nb.clues.includes(id));
    if (!fresh.length) return;
    nb.clues.push(...fresh);
    saveNotebook(mcase.id, nb);
    haptic('success');
    toast(`Neue Spur: ${mcase.clues[fresh[0]][0]}`, { type: 'good', icon: 'magnifier', ms: 3600 });
    brief.classList.add('flash');
    setTimeout(() => brief.classList.remove('flash'), 900);
  }

  // ---------- messages
  function aiMsg(m, { animate = false } = {}) {
    const showEn = prefs().showEn;
    const en = h('div.vh-en', { text: m.en || '', hidden: !showEn || !m.en });
    // every word is tappable (meaning from the app's dictionary, ★ Lernwort); tapping elsewhere toggles the English
    const deEl = h('div', { lang: 'de' });
    for (const tk of tokenize(m.de)) {
      if (!tk.word) { deEl.appendChild(document.createTextNode(tk.t)); continue; }
      const sp = h('span.wtok', { text: tk.t });
      sp.addEventListener('click', (e) => { e.stopPropagation(); wordSheet(ctx, tk.t, { gloss: [] }, m.de); });
      deEl.appendChild(sp);
    }
    const bubble = h('div.vh-bubble', deEl, en);
    bubble.addEventListener('click', () => { if (m.en) { en.hidden = !en.hidden; haptic(); } });
    const say = h('button.vh-mini', { type: 'button', 'aria-label': 'Anhören', html: icon('speaker', { size: 15 }), onclick: (e) => { e.stopPropagation(); speakNow(m.de, say); } });
    const slow = h('button.vh-mini', { type: 'button', 'aria-label': 'Langsam anhören', html: icon('turtle', { size: 15 }), onclick: (e) => { e.stopPropagation(); speakNow(m.de, slow, true); } });
    const enBtn = m.en ? h('button.vh-mini', { type: 'button', text: 'EN', 'aria-label': 'Übersetzung', onclick: (e) => { e.stopPropagation(); en.hidden = !en.hidden; } }) : null;
    const why = h('button.vh-mini', { type: 'button', text: 'Erklären', 'aria-label': 'Nachricht erklären', onclick: (e) => { e.stopPropagation(); explainSheet(m); } });
    return h('div.vh-row.ai', { class: animate ? 'in' : '' }, avatar(scenario.partner, 30), h('div.vh-col', bubble, h('div.vh-tools', say, slow, enBtn, why)));
  }
  function meMsg(m) {
    const fb = h('div.vh-fbwrap');
    if (m.fb) fb.appendChild(feedback(m.fb, m.de));
    return { el: h('div.vh-row.me', h('div.vh-col', h('div.vh-bubble', { lang: 'de', text: m.de }), fb)), fb };
  }
  function feedback(d, said) {
    const better = h('button.vh-mini.vh-better', { type: 'button', html: `${icon('sparkles', { size: 13 })} ${conv.formal ? 'Höflicher?' : 'Natürlicher?'}`, onclick: () => assistSheet('rephrase', d.corrected || said) });
    if (!d.corrections.length) {
      return h('div.vh-okrow', h('div.vh-ok', { html: `${icon('check', { size: 14 })} ${esc(d.praise || 'Fehlerfrei')}` }), better);
    }
    const card = h('div.vh-fix');
    card.appendChild(h('div.vh-fix-label', { text: 'Besser so' }));
    card.appendChild(h('div.vh-fix-sentence', h('span', { lang: 'de', html: highlight(d.corrected || said, d.corrections) }), d.corrected ? speakMini(d.corrected) : null));
    for (const c of d.corrections) {
      const meta = c.topic ? content.topicMeta(c.topic) : null;
      card.appendChild(h('div.vh-fix-item',
        h('div.vh-fix-pair', { lang: 'de' }, h('s', { text: c.wrong }), h('span.vh-arrow', { text: '→' }), h('b', { text: c.right })),
        c.why ? h('div.vh-fix-why', { text: c.why }) : null,
        meta ? h('a.vh-topic', { href: `#/practice/${c.topic}?m=10`, html: `${icon('book', { size: 13 })} ${esc(meta.title)} <span>· üben</span>` }) : null));
    }
    card.appendChild(h('div.vh-fix-tools', better));
    return card;
  }
  const speakMini = (text) => { const b = h('button.vh-mini', { type: 'button', 'aria-label': 'Anhören', html: icon('speaker', { size: 14 }) }); b.addEventListener('click', () => speakNow(text, b)); return b; };
  function highlight(sentence, corrections) {
    let out = esc(sentence);
    for (const c of corrections) {
      const r = esc(c.right);
      if (r && out.includes(r)) out = out.replace(r, `<mark>${r}</mark>`);
    }
    return out;
  }
  function sysMsg(text, action) {
    return h('div.vh-sys', h('span', { text }), action || null);
  }

  function drawLog() {
    log.replaceChildren();
    for (const m of conv.msgs) {
      if (m.who === 'ai') log.appendChild(aiMsg(m));
      else if (m.who === 'me') log.appendChild(meMsg(m).el);
    }
    drawEnd();
  }

  const typing = h('div.vh-row.ai.vh-typing', avatar(scenario.partner, 30), h('div.vh-bubble', h('span.vh-dotsanim', h('i'), h('i'), h('i'))));
  const scrollDown = () => requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' }));

  async function speakNow(text, btn, slow = false) {
    btn?.classList.add('speaking');
    try { await tts.speak(text, slow ? { rate: 0.65 } : undefined); } catch { /* ignore */ } finally { btn?.classList.remove('speaking'); }
  }

  // ---------- tools: Formulierungshilfe (say it in German), natural/polite rephrasing, explain a reply
  const lastAi = () => [...conv.msgs].reverse().find((m) => m.who === 'ai')?.de || '';
  const STYLE = { locker: 'locker · du', neutral: 'neutral', 'höflich': 'höflich · Sie' };
  function assistSheet(mode, preset = '') {
    const box = h('div.vh-assist');
    const field = answerInput({ multiline: true, placeholder: mode === 'phrase' ? 'Was willst du sagen? (Englisch, Deutsch, egal)' : 'Dein Satz', label: 'Text' });
    field.setAttribute('autocapitalize', 'sentences');
    field.value = preset;
    const out = h('div.vh-assist-out');
    const go = h('button.btn.btn-primary.btn-block', { type: 'button', html: `${icon('sparkles', { size: 16 })} ${mode === 'phrase' ? 'Wie sage ich das?' : 'Zeig mir bessere Versionen'}` });
    const run = async () => {
      const text = field.value.trim();
      if (!text) return;
      if (!ai.status().ready) { toast('Das Verhör ist noch nicht eingerichtet.', { type: 'bad' }); return; }
      go.disabled = true;
      out.replaceChildren(h('div.vh-checking', { text: 'Conan überlegt …' }));
      try {
        const r = await ai.assist({ mode, text, level: conv.level, formal: !!conv.formal, context: lastAi() });
        out.replaceChildren(...r.versions.map((v) => h('div.vh-version',
          h('div.vh-version-head', h('span.vh-style', { class: `st-${v.style.replace('ö', 'o')}`, text: STYLE[v.style] || v.style }), speakMini(v.de)),
          h('div.vh-version-de', { lang: 'de', text: v.de }),
          v.en ? h('div.vh-version-en', { text: v.en }) : null,
          v.note ? h('div.vh-version-note', { text: v.note }) : null,
          h('button.btn.btn-secondary.btn-sm', { type: 'button', text: 'In die Nachricht übernehmen', onclick: () => { s.close(); input.value = v.de; input.dispatchEvent(new Event('input')); input.focus(); } }))));
      } catch (e) {
        out.replaceChildren(h('p.muted', { text: e.message }));
      } finally { go.disabled = false; }
    };
    go.onclick = run;
    box.append(
      h('p.vh-sheet-text.muted', { text: mode === 'phrase' ? `Schreib auf Englisch (oder halb Deutsch), was du sagen willst — du bekommst ${conv.formal ? 'eine höfliche und eine neutrale' : 'eine lockere, eine neutrale und eine höfliche'} Version.` : 'So würde es eine Muttersprachlerin sagen — locker, neutral und höflich.' }),
      field, go, out);
    const s = sheet({ title: mode === 'phrase' ? 'Formulierungshilfe' : (conv.formal ? 'Höflicher sagen' : 'Natürlicher sagen'), body: box, cls: 'tall' });
    if (preset && mode === 'rephrase') run();
    else setTimeout(() => field.focus(), 80);
  }
  async function explainSheet(m) {
    const out = h('div.vh-assist-out', h('div.vh-checking', { text: 'Conan erklärt …' }));
    const s = sheet({ title: 'Erklärung', body: h('div', h('div.vh-version-de', { lang: 'de', text: m.de }), out) });
    if (!ai.status().ready) { out.replaceChildren(h('p.muted', { text: 'Das Verhör ist noch nicht eingerichtet.' })); return; }
    try {
      const r = await ai.assist({ mode: 'explain', text: m.de, level: conv.level });
      out.replaceChildren(
        r.translation ? h('div.vh-version-en', { text: r.translation }) : null,
        ...r.notes.map((n) => {
          const hit = extra.lookup(content, n.de.split(/\s+/).pop(), {})?.word;
          const star = hit ? h('button.icon-btn.star-btn', { type: 'button', 'aria-label': 'Lernwort', html: icon('star', { size: 18, fill: store.isLater(hit.key) }) }) : null;
          if (star) star.onclick = () => { if (store.isLater(hit.key)) store.unmarkLater(hit.key); else { store.markLater(hit.key); toast('Als Lernwort gemerkt.', { icon: 'star' }); } star.innerHTML = icon('star', { size: 18, fill: store.isLater(hit.key) }); };
          return h('div.vh-note', h('div.grow', h('b', { lang: 'de', text: n.de }), n.en ? h('span', { text: ` — ${n.en}` }) : null, n.note ? h('div.muted.small', { text: n.note }) : null), star);
        }));
    } catch (e) { out.replaceChildren(h('p.muted', { text: e.message })); }
    void s;
  }

  // ---------- chips (starters / hints)
  function drawChips(kind = null) {
    chips.replaceChildren();
    const hasMine = conv.msgs.some((m) => m.who === 'me');
    let list = [];
    if (kind === 'hints') list = conv.hints.map((t) => [t, t]);
    else if (!hasMine && scenario.starters) list = scenario.starters;
    chips.hidden = !list.length;
    for (const [label, text] of list) {
      chips.appendChild(h('button.vh-chip', { type: 'button', lang: 'de', text: label, onclick: () => { input.value = text; input.dispatchEvent(new Event('input')); input.focus(); chips.hidden = true; } }));
    }
  }
  hintBtn.addEventListener('click', () => {
    if (!chips.hidden && chips.dataset.kind === 'hints') { chips.hidden = true; return; }
    chips.dataset.kind = 'hints';
    if (!conv.hints.length) { toast(missions.length ? `Tipp: ${missions.find((_, i) => !conv.done.includes(i)) || scenario.goal}` : 'Erzähl einfach, was dir einfällt – Fehler sind erlaubt!', { icon: 'lightbulb', ms: 3200 }); return; }
    drawChips('hints');
  });

  // ---------- end / evaluation
  function drawEnd() {
    endBox.replaceChildren();
    const mine = conv.msgs.filter((m) => m.who === 'me').length;
    compose.hidden = !!conv.summary;
    if (conv.summary) { endBox.appendChild(summaryView(conv.summary)); return; }
    const allDone = missions.length && conv.done.length === missions.length;
    if (conv.finished || allDone) {
      endBox.appendChild(h('div.vh-solved',
        h('div.vh-solved-title', { text: scenario.group === 'raetsel' ? 'Rätsel gelöst!' : isMord ? 'Fall gelöst – Täter überführt!' : allDone ? 'Alle Missionen erfüllt!' : 'Gespräch beendet' }),
        h('button.btn.btn-primary.btn-block', { type: 'button', html: `${icon('stats', { size: 18 })} Auswertung ansehen`, onclick: evaluate })));
    } else if (isMord && scenario.personId !== 'anklage') {
      if (mine >= 3) endBox.appendChild(h('a.btn.btn-ghost.btn-block.vh-endlink', { href: `#/mord/${mcase.id}`, html: `${icon('back', { size: 16 })} Zurück zum Fall – jemand anderen befragen` }));
    } else if (mine >= 4) {
      endBox.appendChild(h('button.btn.btn-ghost.btn-block.vh-endlink', { type: 'button', html: `${icon('stats', { size: 16 })} Gespräch beenden & auswerten`, onclick: evaluate }));
    }
  }

  async function evaluate() {
    if (busy) return;
    busy = true; setBusy(true);
    endBox.replaceChildren(h('div.vh-sys', h('span', { text: 'Conan wertet aus …' })));
    try {
      conv.summary = await ai.evaluate({ scenario: { ...scenario, level: conv.level, formal: !!conv.formal }, history: conv.history, topics, knownTopic });
      conv.summary.at = Date.now();
      save();
      const done = ls.get(DONE_KEY, {});
      done[scenario.id] = { at: Date.now(), n: (done[scenario.id]?.n || 0) + 1 };
      ls.set(DONE_KEY, done);
      drawEnd();
      scrollDown();
    } catch (e) {
      endBox.replaceChildren(sysMsg(e.message, h('button.btn.btn-secondary', { type: 'button', text: 'Nochmal', onclick: evaluate })));
    } finally { busy = false; setBusy(false); }
  }

  function summaryView(s) {
    const mine = conv.msgs.filter((m) => m.who === 'me');
    const clean = mine.filter((m) => m.fb && !m.fb.corrections.length).length;
    const box = h('div.card.vh-summary');
    box.append(
      h('div.vh-sum-head', avatar(scenario.partner, 44), h('div.grow', h('div.vh-sum-kicker', { text: 'Auswertung' }), h('div.vh-sum-verdict', { lang: 'de', text: s.verdict || 'Gut gemacht!' })), s.level ? h('span.vh-sum-level', { text: s.level }) : null),
      h('div.vh-sum-stats',
        stat(mine.length, 'Nachrichten'), stat(mine.length ? `${Math.round((clean / mine.length) * 100)}%` : '–', 'fehlerfrei'),
        missions.length ? stat(`${conv.done.length}/${missions.length}`, 'Missionen') : null));
    if (s.strengths.length) box.append(h('div.vh-sum-label', { text: 'Stark' }), h('ul.vh-sum-list.good', ...s.strengths.map((t) => h('li', { text: t }))));
    if (s.focus.length) {
      box.append(h('div.vh-sum-label', { text: 'Daran arbeiten' }));
      for (const f of s.focus) {
        const meta = f.topic ? content.topicMeta(f.topic) : null;
        box.append(h('div.vh-sum-focus', h('div', { text: f.why }), meta ? h('a.btn.btn-secondary.btn-sm', { href: `#/practice/${f.topic}?m=10`, html: `${icon('bolt', { size: 14 })} ${esc(meta.title)}` }) : null));
      }
    }
    if (s.words.length) {
      box.append(h('div.vh-sum-label', { text: 'Wörter aus dem Gespräch' }), h('div.vh-sum-words', ...s.words.map((w) => {
        const hit = content.searchWords(w.de.replace(/^(der|die|das)\s+/i, ''), 5).find((x) => w.de.toLowerCase().endsWith(x.de.toLowerCase()));
        const el = h(hit ? 'a.vh-word' : 'span.vh-word', hit ? { href: `#/vocab/${encodeURIComponent(hit.key)}` } : {}, h('b', { lang: 'de', text: w.de }), h('span', { text: w.en }));
        if (!hit) return el;
        const star = h('button.icon-btn.star-btn', { type: 'button', 'aria-label': 'Als Lernwort merken', html: icon('star', { size: 16, fill: store.isLater(hit.key) }) });
        star.onclick = () => { if (store.isLater(hit.key)) store.unmarkLater(hit.key); else { store.markLater(hit.key); toast(`${hit.de} gemerkt.`, { icon: 'star' }); } star.innerHTML = icon('star', { size: 16, fill: store.isLater(hit.key) }); };
        return h('div.vh-word-row', el, star);
      })));
    }
    box.append(h('div.vh-sum-btns',
      h('button.btn.btn-primary', { type: 'button', text: 'Neues Gespräch', onclick: restart }),
      h('a.btn.btn-ghost', { href: '#/verhoer', text: 'Fertig' })));
    return box;
  }
  const stat = (v, l) => h('div.vh-stat', h('b', { text: String(v) }), h('span', { text: l }));

  async function restart() {
    if (conv.msgs.some((m) => m.who === 'me') && !conv.summary) {
      if (!(await confirmSheet({ title: 'Neu anfangen?', text: 'Das aktuelle Gespräch wird gelöscht.', ok: 'Neu anfangen', danger: true }))) return;
    }
    conv = fresh(); save(); drawAll();
    if (prefs().voice) setTimeout(() => speakNow(conv.msgs[0].de), 250);
  }

  // ---------- sending
  function setBusy(on) {
    statusEl.textContent = on ? `${scenario.partner.name.split(' ').pop()} schreibt …` : (scenario.partner.role || (scenario.group === 'raetsel' ? 'Rätsel des Tages' : 'online'));
    statusEl.classList.toggle('typing', on);
    updateSend();
  }
  function updateSend() { sendBtn.disabled = busy || !input.value.trim(); }
  input.addEventListener('input', updateSend);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  });
  sendBtn.addEventListener('click', () => send());

  async function send(retryText = null) {
    const text = (retryText ?? input.value).trim();
    if (!text || busy) return;
    if (!ai.status().ready) { toast('Das Verhör ist noch nicht eingerichtet (siehe Verhör-Übersicht).', { type: 'bad', icon: 'alert' }); return; }
    stopListening();
    busy = true;
    if (!retryText) { input.value = ''; input.dispatchEvent(new Event('input')); }
    chips.hidden = true;
    const mine = { who: 'me', de: text, fb: null };
    if (!retryText) conv.msgs.push(mine);
    const { el, fb } = retryText ? { el: null, fb: null } : meMsg(mine);
    if (el) log.appendChild(el);
    pendingFb = fb || pendingFb;
    if (pendingFb) pendingFb.replaceChildren(h('div.vh-checking', { text: 'wird geprüft …' }));
    log.appendChild(typing);
    endBox.replaceChildren();
    setBusy(true);
    scrollDown();
    if (isMord) scenario = scenarioById(scenario.id) || scenario; // prompt includes the evidence found so far
    try {
      const { data, user, entry } = await ai.turn({ scenario: { ...scenario, level: conv.level, formal: !!conv.formal }, history: conv.history, text, topics, knownTopic, done: conv.done });
      conv.history.push(user, entry);
      const target = conv.msgs.filter((m) => m.who === 'me').pop();
      target.fb = { corrected: data.corrected, corrections: data.corrections, praise: data.praise };
      const newly = data.missions_done.filter((i) => !conv.done.includes(i));
      conv.done = data.missions_done;
      conv.finished = conv.finished || data.finished;
      conv.hints = data.hints;
      const reply = { who: 'ai', de: data.reply, en: data.reply_en };
      conv.msgs.push(reply);
      save();
      record(text, data);
      addClues(data.clues_found || []);
      if (isMord && scenario.personId === 'anklage' && (conv.finished || conv.done.length === missions.length)) {
        const nb = notebook(mcase.id);
        if (!nb.solved) { nb.solved = true; saveNotebook(mcase.id, nb); setTimeout(() => toast('Fall gelöst! Der Täter ist überführt.', { type: 'good', icon: 'trophy', ms: 4000 }), 600); }
      }
      typing.remove();
      if (pendingFb) pendingFb.replaceChildren(feedback(target.fb, text));
      pendingFb = null;
      log.appendChild(aiMsg(reply, { animate: true }));
      if (newly.length) { haptic('success'); toast(`Mission erfüllt: ${missions[newly[0]]}`, { type: 'good', icon: 'target', ms: 2600 }); }
      drawBrief();
      drawEnd();
      scrollDown();
      if (prefs().voice) speakNow(reply.de);
    } catch (e) {
      typing.remove();
      if (pendingFb) pendingFb.replaceChildren();
      log.appendChild(sysMsg(e.message, e.code === 'CONFIG' ? null : h('button.btn.btn-secondary.btn-sm', { type: 'button', text: 'Nochmal senden', onclick: (ev) => { ev.currentTarget.closest('.vh-sys').remove(); busy = false; send(text); } })));
      scrollDown();
    } finally {
      busy = false;
      setBusy(false);
    }
  }

  /** Mistakes → Fehlerheft (topic-linked, so practice and the daily review pick them up); clean messages → XP. */
  function record(text, d) {
    const anchor = log.lastElementChild;
    let xp = 0;
    try {
      if (!d.corrections.length) xp += store.recordAttempt({ id: `chat:${scenario.id}:${Date.now()}`, kind: 'chat', result: 'correct', given: text }).xp;
      for (const c of d.corrections.slice(0, 3)) {
        xp += store.recordAttempt({ id: `chat:${c.wrong.toLowerCase()}→${c.right.toLowerCase()}`, kind: 'chat', topic: c.topic || undefined, result: 'wrong', prompt: text, given: c.wrong, expected: c.right, why: c.why }).xp;
      }
    } catch (e) { console.error(e); }
    if (xp) xpBurst(xp, anchor);
  }

  // ---------- speech input (Web Speech API; iOS keyboard dictation works as a fallback)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  if (!SR) micBtn.hidden = true;
  function stopListening() { if (rec) { try { rec.stop(); } catch { /* ignore */ } } }
  micBtn.addEventListener('click', () => {
    if (rec) { stopListening(); return; }
    tts.cancel();
    const base = input.value.trim();
    rec = new SR();
    rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = false;
    micBtn.classList.add('on'); haptic();
    rec.onresult = (e) => {
      const said = [...e.results].map((r) => r[0].transcript).join(' ');
      input.value = (base ? `${base} ` : '') + said;
      input.dispatchEvent(new Event('input'));
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Mikrofon nicht erlaubt – nutze das Mikro der Tastatur.', { icon: 'mic', ms: 3200 }); };
    rec.onend = () => { rec = null; micBtn.classList.remove('on'); };
    try { rec.start(); } catch { rec = null; micBtn.classList.remove('on'); }
  });

  // ---------- header controls
  levelBtn.addEventListener('click', () => {
    conv.level = conv.level === 'B1' ? 'B2' : 'B1';
    levelBtn.textContent = conv.level; save();
    toast(conv.level === 'B2' ? 'B2: natürlicher, mehr Nebensätze' : 'B1: einfacher und langsamer', { icon: 'layers', ms: 1800 });
  });
  formalBtn.addEventListener('click', () => {
    conv.formal = !conv.formal;
    formalBtn.textContent = conv.formal ? 'Sie' : 'du';
    formalBtn.setAttribute('aria-pressed', String(conv.formal));
    save();
    log.appendChild(sysMsg(conv.formal ? 'Höflichkeitsmodus: Ab jetzt siezt ihr euch — Conan achtet auch auf deinen Ton.' : 'Ab jetzt wird wieder geduzt.'));
    scrollDown();
    haptic('light');
  });
  helpBtn.addEventListener('click', () => assistSheet('phrase'));
  voiceBtn.addEventListener('click', () => {
    const on = !prefs().voice; setPref({ voice: on });
    voiceBtn.setAttribute('aria-pressed', String(on));
    if (!on) tts.cancel();
    toast(on ? 'Antworten werden vorgelesen' : 'Vorlesen aus', { icon: 'speaker', ms: 1500 });
  });
  menuBtn.addEventListener('click', () => {
    const showEn = prefs().showEn;
    const row = (ic, label, fn) => h('button.row', { type: 'button', onclick: () => { s.close(); fn(); } }, h('div.row-ic', { html: icon(ic, { size: 18 }) }), h('div.grow.row-title', { text: label }));
    const s = sheet({
      title: scenario.title,
      body: h('div',
        h('p.vh-sheet-text.muted', { text: scenario.goal }),
        h('div.list',
          row('stats', 'Gespräch beenden & auswerten', evaluate),
          row('repeat', 'Neu anfangen', restart),
          row('book', showEn ? 'Übersetzungen ausblenden' : 'Übersetzungen immer zeigen', () => { setPref({ showEn: !showEn }); drawLog(); }),
          row('user', conv.formal ? 'Höflichkeitsmodus aus (du)' : 'Höflichkeitsmodus an (Sie)', () => formalBtn.click()),
          row('translate', 'Formulierungshilfe', () => assistSheet('phrase')),
          scenario.group === 'raetsel' ? row('shuffle', 'Anderes Rätsel', () => { const n = (Number(scenario.id.slice(8)) + 1) % MYSTERY_COUNT; nav(`verhoer/raetsel-${n}`, null, { replace: true }); }) : null),
        usageLine()),
    });
  });

  function drawAll() { levelBtn.textContent = conv.level; drawBrief(); drawLog(); drawChips(); updateSend(); scrollDown(); }
  drawAll();
  const isNew = !conv.msgs.some((m) => m.who === 'me');
  if (isNew && prefs().voice && !conv.summary) setTimeout(() => speakNow(conv.msgs[0].de), 400);
  if (!ai.status().ready) log.appendChild(sysMsg('Das Verhör ist noch nicht mit Gemini verbunden – siehe Verhör-Übersicht.'));

  return () => { stopListening(); tts.cancel(); compose.remove(); };
}

// ====================================================================== murder case (#/mord/<id>)
function renderCase(root, ctx) {
  const { nav } = ctx;
  const c = caseById(ctx.params.id);
  if (!c) { nav('verhoer', null, { replace: true }); return; }
  const nb = notebook(c.id);
  const total = Object.keys(c.clues).length;
  const talked = (pid) => (ls.get(CONV(`mord-${c.id}-${pid}`))?.msgs || []).filter((m) => m.who === 'me').length;

  root.appendChild(pageHeader({ kicker: `${esc(c.place)} · ${c.level}`, title: c.title, back: 'verhoer' }));

  if (nb.solved) {
    const culprit = c.people.find((p) => p.id === c.solution.culprit);
    root.appendChild(h('div.vh-solvedcase', h('span.vh-case-stamp.big', { text: 'Gelöst' }), h('div', h('b', { text: `Täter: ${culprit.name}` }), h('div.muted.small', { text: c.solution.motive }))));
  }

  // briefing by Megure
  const en = h('div.vh-en', { text: c.briefing[1], hidden: true });
  const brief = h('div.card.vh-briefing',
    h('div.vh-briefing-head', avatar({ name: 'Inspektor Megure', cast: 'megure' }, 40), h('div.grow', h('div.vh-sum-kicker', { text: 'Tatort-Bericht' }), h('div.vh-top-name', { text: 'Inspektor Megure' })),
      h('button.vh-mini', { type: 'button', 'aria-label': 'Anhören', html: icon('speaker', { size: 16 }), onclick: (e) => { e.stopPropagation(); tts.speak(c.briefing[0]); } }),
      h('button.vh-mini', { type: 'button', text: 'EN', onclick: (e) => { e.stopPropagation(); en.hidden = !en.hidden; } })),
    h('p.vh-briefing-text', { lang: 'de', text: c.briefing[0] }), en);
  root.appendChild(brief);

  // people
  root.appendChild(h('div.vh-sec', h('h2', { text: 'Befragen' }), h('span.muted.small', { text: 'Tippe auf eine Person' })));
  const list = h('div.list.vh-list');
  for (const p of c.people) {
    const n = talked(p.id);
    const clues = p.knows.filter((id) => nb.clues.includes(id)).length;
    const partner = { name: p.name, pic: picKey(c.id, p.id), img: suspectPortrait(c.id, p.id) };
    list.appendChild(h('a.row.vh-row', { href: `#/verhoer/mord-${c.id}-${p.id}` },
      h('button.vh-avbtn', { type: 'button', 'aria-label': `Bild für ${p.name} wählen`, onclick: (e) => { e.preventDefault(); e.stopPropagation(); pictureSheet(partner); } },
        avatar(partner, 44), h('span.vh-avbtn-cam', { 'aria-hidden': 'true', html: icon('camera', { size: 11 }) })),
      h('div.grow', h('div.row-title', { text: p.name }), h('div.row-sub', { text: p.role + (n ? ` · befragt${clues ? ` · ${clues} ${clues === 1 ? 'Spur' : 'Spuren'}` : ''}` : '') })),
      n ? h('span.vh-state.running', { 'aria-label': 'befragt' }) : h('span.chev', { html: icon('chevron', { size: 18 }) })));
  }
  root.appendChild(list);

  // notebook
  root.appendChild(h('div.vh-sec', h('h2', { text: 'Notizbuch' }), h('span.muted.small', { text: `${nb.clues.length} von ${total} Spuren` })));
  const notes = h('div.card.vh-notebook');
  if (!nb.clues.length) notes.appendChild(h('p.muted', { text: 'Noch leer. Jede Spur, die du in einem Verhör entdeckst, landet automatisch hier.' }));
  else notes.appendChild(h('ol.vh-notes', ...nb.clues.map((id) => h('li', h('div', { lang: 'de', text: c.clues[id][0] }), h('div.muted.small', { text: c.clues[id][1] })))));
  const left = total - nb.clues.length;
  if (left > 0) notes.appendChild(h('div.vh-notes-left', { text: `${left} ${left === 1 ? 'Spur fehlt' : 'Spuren fehlen'} noch` }));
  root.appendChild(notes);

  // actions
  const canAccuse = nb.clues.length >= 3;
  root.appendChild(h('div.vh-case-actions',
    h('a.btn.btn-secondary.btn-lg', { href: `#/verhoer/mord-${c.id}-conan`, html: `${icon('lightbulb', { size: 18 })} Conan fragen` }),
    canAccuse ? h('a.btn.btn-primary.btn-lg', { href: `#/verhoer/mord-${c.id}-anklage`, html: `${icon('target', { size: 18 })} Anklagen` })
      : h('button.btn.btn-primary.btn-lg', { type: 'button', disabled: true, html: `${icon('target', { size: 18 })} Anklagen` })));
  if (!canAccuse) root.appendChild(h('p.muted.small.vh-center', { text: 'Sammle mindestens 3 Spuren, bevor du jemanden anklagst.' }));
  root.appendChild(h('button.btn.btn-ghost.btn-block.vh-reset', { type: 'button', text: 'Fall neu starten', onclick: async () => {
    if (await confirmSheet({ title: 'Fall neu starten?', text: 'Notizbuch und alle Verhöre dieses Falls werden gelöscht.', ok: 'Neu starten', danger: true })) { resetCase(c.id); nav(`mord/${c.id}`, null, { replace: true }); }
  } }));
}
