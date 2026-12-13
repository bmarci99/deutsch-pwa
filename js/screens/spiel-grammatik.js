// Grammar games — Sortieren, Geheimcode, Satzbau (#/spiel?game=sort|code|satz). Logic in ../grammargames.js.
// Unlike the word games these grade SRS cards: a sort answer counts like the same drill item, a code like the
// conjugation/plural drill, a built sentence like the topic's order exercise.
import { h, md, esc, icon, pageHeader, empty, haptic, speak, num, segmented } from '../ui.js';
import { makeRng } from '../drills/index.js';
import { blitzPoints, multiplier, loadBest, saveBest } from '../wordgames.js';
import {
  SORT_MODES, sortItems, sortDeck, activeBins, CODE_TRIES, codePuzzles, pickPuzzle, dailyPuzzle, scoreGuess, dayKey,
  satzItems, nextOk, displayTiles, satzPoints, SATZ,
} from '../grammargames.js';
import { solutionText } from '../exercises/index.js';
import { readyScreen, countdown, gameTop, timeBar, floatPts, recordGame, endScreen, missList, practiseCards, loadGames, saveGames } from '../games-ui.js';
import { GAMES, gameTitle } from './spiel.js';

export function run(root, ctx, game) {
  if (game === 'sort') return runSort(root, ctx);
  if (game === 'code') return runCode(root, ctx);
  return runSatz(root, ctx);
}
const level = (store) => store.settings.level || 'B2';

/** Record a graded game answer on its SRS card (or as a plain game answer without one). */
function recordCard(store, a) {
  if (!a.card) return recordGame(store, a);
  try { return store.recordAttempt({ id: a.card, ...a }).xp || 0; } catch (e) { console.error(e); return 0; }
}

// ====================================================================== Sortieren
function runSort(root, ctx) {
  const { content, store, nav, query } = ctx;
  let mode = SORT_MODES[query.mode] ? query.mode : (SORT_MODES[loadGames().sortMode] ? loadGames().sortMode : 'genus');
  const M = () => SORT_MODES[mode];
  const stage = h('div.sort-stage');
  const tb = timeBar();
  const scoreEl = h('div.blitz-score', { html: '<b>0</b>' });
  const comboEl = h('div.blitz-combo', { hidden: true });
  root.appendChild(h('div.sess.game', gameTop(() => { stop(); nav('spiel'); }, tb.el, tb.txt), h('div.blitz-hud', scoreEl, comboEl), stage));
  const TOTAL = 60000;
  tb.draw(TOTAL, TOTAL);

  let deck = [], bins = [], di = 0, score = 0, combo = 0, bestCombo = 0, hits = 0, xp = 0;
  let timeLeft = TOTAL, last = 0, raf = 0, running = false, paused = false, ended = false, alive = true;
  let cur = null, shownAt = 0, locked = false, keyFn = null;
  const missed = new Map();

  const modePick = h('div.sort-modes', segmented(Object.entries(SORT_MODES).map(([value, m]) => ({ value, label: m.title })), mode, (v) => { mode = v; saveGames({ sortMode: v }); info(); }, { cls: 'sort-seg' }));
  const infoEl = h('p.small.muted');
  const info = () => { infoEl.textContent = `${M().sub} · ${M().bins.join(' / ')}`; };
  info();
  readyScreen(stage, { game: 'sort', title: gameTitle('sort'), ic: 'layers', sub: 'Ziehe die Karte in den richtigen Korb — oder tippe ihn an.', extra: h('div', modePick, infoEl), onStart: () => {
    const all = sortItems(mode, { content, level: level(store) });
    bins = activeBins(mode, all);
    deck = sortDeck(all, { cards: store.state.cards, rng: makeRng(Date.now()) });
    if (deck.length < 4) { stage.replaceChildren(empty('Für dieses Niveau gibt es hier noch zu wenig.')); return; }
    countdown(stage, start, () => alive);
  } });

  function start() { if (!alive) return; running = true; last = performance.now(); show(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); setKeys(null); }
  function loop(t) {
    if (!running) return;
    if (!paused) timeLeft -= t - last;
    last = t;
    tb.draw(timeLeft, TOTAL);
    if (timeLeft <= 0) return end();
    raf = requestAnimationFrame(loop);
  }
  function drawHud() {
    scoreEl.innerHTML = `<b>${num(score)}</b>`;
    const m = multiplier(combo);
    comboEl.hidden = combo < 2;
    comboEl.className = `blitz-combo m${m}`;
    comboEl.innerHTML = `${icon('flame', { size: 16, fill: true })} ${combo}${m > 1 ? ` <b>×${m}</b>` : ''}`;
  }

  let cardEl = null, binsEl = null;
  function show() {
    if (di >= deck.length) { di = 0; deck = sortDeck(deck, { rng: makeRng(Date.now()) }); }
    cur = deck[di++];
    locked = false;
    cardEl = h('div.card.sort-card', h('div.sort-prompt', { lang: 'de', text: cur.prompt }), cur.sub ? h('div.sort-sub', { text: cur.sub }) : null);
    binsEl = h('div.sort-bins', { class: `n${bins.length}` }, bins.map((b, i) => h('button.sort-bin', { type: 'button', class: `b-${b}`, onclick: () => answer(i) },
      h('b', { text: b }), h('small', { text: String(i + 1) }))));
    stage.replaceChildren(h('div.sort-table', cardEl), binsEl);
    dragify(cardEl);
    shownAt = performance.now();
    setKeys((e) => { const n = Number(e.key); if (n >= 1 && n <= bins.length) { e.preventDefault(); answer(n - 1); } });
  }
  /** Drag the card onto a bin (nearest bin under the finger when released low enough); a short tap does nothing. */
  function dragify(el) {
    let sx = 0, sy = 0, id = null;
    el.addEventListener('pointerdown', (e) => { if (locked) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; el.setPointerCapture(id); el.classList.add('drag'); });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 20}deg)`;
      const bin = binAt(e.clientX, e.clientY, dy);
      [...binsEl.children].forEach((b, i) => b.classList.toggle('hover', i === bin));
    });
    const up = (e) => {
      if (e.pointerId !== id) return;
      id = null; el.classList.remove('drag');
      const dx = e.clientX - sx, dy = e.clientY - sy;
      const bin = binAt(e.clientX, e.clientY, dy, dx);
      [...binsEl.children].forEach((b) => b.classList.remove('hover'));
      if (bin != null) answer(bin); else el.style.transform = '';
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  function binAt(x, y, dy, dx = 0) {
    const els = [...binsEl.children];
    if (els.length === 2 && Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 0 : 1; // swipe left/right
    if (dy < 70) return null;
    let best = null, bd = Infinity;
    els.forEach((b, i) => { const r = b.getBoundingClientRect(); const d = Math.abs(x - (r.left + r.width / 2)); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function answer(i) {
    if (locked || !running) return;
    locked = true;
    const ms = performance.now() - shownAt;
    const binEls = [...binsEl.children];
    const right = bins.indexOf(cur.bin);
    const ok = i === right;
    const fly = (to) => { const r = to.getBoundingClientRect(), c = cardEl.getBoundingClientRect(); cardEl.style.transition = 'transform .22s ease-in, opacity .22s'; cardEl.style.transform = `translate(${r.left + r.width / 2 - c.left - c.width / 2}px, ${r.top - c.top}px) scale(.3)`; cardEl.style.opacity = '0'; };
    const rec = { card: cur.card, drill: M().drill, kind: cur.card ? 'drill' : 'game', result: ok ? 'correct' : 'wrong', given: bins[i], expected: `${cur.prompt} → ${cur.bin}`, prompt: cur.prompt, why: cur.why };
    xp += recordCard(store, rec);
    if (ok) {
      combo++; hits++; bestCombo = Math.max(bestCombo, combo);
      const pts = blitzPoints(ms, combo);
      score += pts;
      timeLeft += 1000; tb.pop(1000);
      binEls[i].classList.add('ok');
      floatPts(binEls[i], `+${pts}`);
      fly(binEls[i]);
      haptic('success');
      drawHud();
      setTimeout(show, 240);
    } else {
      combo = 0;
      missed.set(cur.key, cur);
      timeLeft -= 3000; tb.pop(-3000);
      binEls[i].classList.add('no'); binEls[right].classList.add('ok');
      cardEl.style.transform = '';
      cardEl.classList.add('shake');
      haptic('error');
      drawHud();
      paused = true;
      stage.appendChild(h('div.sort-why', { html: md(cur.why) }));
      if (cur.audio) speak(cur.audio);
      setTimeout(() => { paused = false; if (running) show(); }, 1700);
    }
  }
  function end() {
    if (ended) return; ended = true;
    stop();
    timeLeft = 0; tb.draw(0, TOTAL);
    const key = `sort:${mode}`;
    const prev = loadBest()[key];
    const record = score > 0 && saveBest(key, score);
    const miss = [...missed.values()];
    endScreen(stage, {
      record, headline: record ? 'Neuer Rekord!' : hits >= 25 ? 'Sauber sortiert!' : 'Zeit ist um!',
      big: num(score), bigLabel: `Punkte · ${M().title}`,
      bestTxt: prev != null ? `Rekord: ${num(prev)} Punkte` : '',
      stats: [[`${hits}`, 'richtig'], [`${bestCombo}`, 'beste Serie'], [`+${xp}`, 'XP']],
      again: () => nav('spiel', { game: 'sort', mode, t: Date.now() }, { replace: true }),
      other: () => nav('spiel'),
      practise: miss.some((m) => m.card) ? { label: 'Fehler richtig üben', run: () => practiseCards(ctx, miss.map((m) => m.card).filter(Boolean), { title: `Sortieren · ${M().title}` }) } : null,
      extra: missList('Daneben', miss.map((m) => h('div.missed-row', h('div.grow', h('div', { lang: 'de', html: `<b>${esc(m.prompt)}</b> → ${esc(m.bin)}` }), h('div.muted.small', { html: md(m.why) }))))),
    });
  }
  function setKeys(fn) { if (keyFn) document.removeEventListener('keydown', keyFn); keyFn = fn; if (fn) document.addEventListener('keydown', fn); }
  return () => { alive = false; stop(); };
}

// ====================================================================== Geheimcode
const KB = ['qwertzuiopü', 'asdfghjklöä', '⏎yxcvbnmß⌫'];
const up = (ch) => (ch === 'ß' ? 'ß' : ch.toUpperCase());

function runCode(root, ctx) {
  const { content, store, nav, query } = ctx;
  const daily = query.daily === '1';
  const lv = level(store);
  const puzzles = codePuzzles({ content, level: lv });
  root.appendChild(pageHeader({ title: gameTitle('code'), sub: daily ? `Rätsel des Tages · ${new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` : 'Freies Spiel', back: 'spiel', kicker: `${icon('key', { size: 14 })} bis ${lv}` }));
  if (!puzzles.length) { root.appendChild(empty('Keine Rätsel für dieses Niveau.')); return; }
  const games = loadGames();
  const today = dayKey();
  const p = daily ? dailyPuzzle(puzzles, { level: lv }) : pickPuzzle(puzzles, makeRng(Date.now()), { avoid: new Set(games.codeRecent || []) });
  const stage = h('div.code-stage');
  root.appendChild(stage);
  if (daily && games.codeDay?.day === today) return codeDone(games.codeDay.won, games.codeDay.tries, p, true);

  const L = p.answer.length;
  const guesses = [];
  let cur = '', done = false, hinted = new Map(); // pos → letter
  const letterState = {};                           // letter → hit|near|miss (best)
  const grid = h('div.code-grid');
  grid.style.setProperty('--n', String(L));
  const msg = h('div.code-msg');
  const hintBtn = h('button.btn.btn-ghost.btn-sm', { type: 'button', hidden: true, html: `${icon('lightbulb', { size: 16 })} Tipp: einen Buchstaben zeigen`, onclick: hint });
  const kb = h('div.code-kb');
  stage.append(
    h('div.card.code-clue', h('div.kicker', { text: p.kind === 'pl' ? 'Plural' : 'Verbform' }),
      h('div.code-q', { lang: 'de', text: p.clue }), h('div.muted.small', { text: `„${p.sub}“ · ${L} Buchstaben` })),
    grid, msg, hintBtn, kb);
  drawGrid(); drawKb();
  const keyFn = (e) => {
    if (done || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Enter') { e.preventDefault(); press('⏎'); } else if (e.key === 'Backspace') { e.preventDefault(); press('⌫'); } else if (/^[a-zA-ZäöüÄÖÜß]$/.test(e.key)) { e.preventDefault(); press(e.key.toLowerCase()); }
  };
  document.addEventListener('keydown', keyFn);

  function drawGrid() {
    grid.replaceChildren(...Array.from({ length: CODE_TRIES }, (_, r) => {
      const g = guesses[r];
      const row = h('div.code-row', { class: r === guesses.length && !done ? 'cur' : '' });
      for (let i = 0; i < L; i++) {
        let ch = '', cls = '';
        if (g) { ch = g.word[i]; cls = g.res[i]; } else if (r === guesses.length) { ch = cur[i] || ''; if (!ch && hinted.has(i)) { ch = hinted.get(i); cls = 'hint'; } }
        row.appendChild(h('div.code-cell', { class: `${cls}${ch && !g ? ' filled' : ''}`, style: g ? { animationDelay: `${i * 70}ms` } : null, text: ch ? up(ch) : '' }));
      }
      return row;
    }));
  }
  function drawKb() {
    kb.replaceChildren(...KB.map((row) => h('div.kb-row', [...row].map((k) => h('button.kb-key', {
      type: 'button', class: `${letterState[k] || ''}${k === '⏎' || k === '⌫' ? ' wide' : ''}`, 'aria-label': k === '⏎' ? 'Prüfen' : k === '⌫' ? 'Löschen' : k,
      html: k === '⏎' ? icon('check', { size: 20 }) : k === '⌫' ? icon('backspace', { size: 20 }) : esc(up(k)), onclick: () => press(k),
    })))));
  }
  function press(k) {
    if (done) return;
    if (k === '⌫') cur = cur.slice(0, -1);
    else if (k === '⏎') return submit();
    else if (cur.length < L) cur += k;
    haptic(); msg.textContent = ''; drawGrid();
  }
  function submit() {
    if (cur.length < L) { msg.textContent = `${L} Buchstaben, bitte.`; grid.children[guesses.length]?.classList.add('shake'); setTimeout(() => grid.children[guesses.length]?.classList.remove('shake'), 400); return; }
    const res = scoreGuess(cur, p.answer);
    guesses.push({ word: cur, res });
    const rank = { miss: 0, near: 1, hit: 2 };
    [...cur].forEach((ch, i) => { if (!letterState[ch] || rank[res[i]] > rank[letterState[ch]]) letterState[ch] = res[i]; });
    const won = res.every((r) => r === 'hit');
    cur = '';
    drawGrid(); drawKb();
    if (won) { haptic('success'); return finish(true); }
    haptic('error');
    if (guesses.length >= CODE_TRIES) return finish(false);
    if (guesses.length >= 2 && hinted.size < Math.floor(L / 3)) hintBtn.hidden = false;
  }
  function hint() {
    const known = new Set(guesses.flatMap((g) => g.res.map((r, i) => (r === 'hit' ? i : -1))));
    const free = [...p.answer.toLowerCase()].map((_, i) => i).filter((i) => !known.has(i) && !hinted.has(i));
    if (!free.length) return;
    const i = free[Math.floor(free.length / 2)];
    hinted.set(i, p.answer[i].toLowerCase());
    if (hinted.size >= Math.floor(L / 3)) hintBtn.hidden = true;
    drawGrid();
  }
  function finish(won) {
    done = true;
    document.removeEventListener('keydown', keyFn);
    hintBtn.hidden = true;
    const tries = guesses.length;
    const result = won ? (tries <= 3 && !hinted.size ? 'correct' : 'almost') : 'wrong';
    recordCard(store, { card: p.card, drill: p.card?.split(':')[1], kind: 'drill', result, given: guesses.at(-1)?.word, expected: p.answer, prompt: p.clue, why: p.why });
    const g = loadGames();
    const recent = [p.answer, ...(g.codeRecent || [])].slice(0, 40);
    const patch = { codeRecent: recent };
    if (daily) {
      const y = dayKey(Date.now() - 86400e3);
      patch.codeDay = { day: today, won, tries };
      patch.codeStreak = won ? (g.codeDay?.day === y && g.codeDay.won ? (g.codeStreak || 0) + 1 : 1) : 0;
    }
    saveGames(patch);
    setTimeout(() => codeDone(won, tries, p, false), 900);
  }
  function codeDone(won, tries, puzzle, already) {
    const g = loadGames();
    const box = h('div.card.code-done', { class: won ? 'won' : 'lost' },
      h('h2', { text: won ? (tries === 1 ? 'Unglaublich — erster Versuch!' : tries <= 3 ? 'Code geknackt!' : 'Geknackt!') : 'Nicht geknackt' }),
      h('div.code-answer', { lang: 'de' }, h('b', { text: puzzle.answer }), h('button.icon-btn', { type: 'button', 'aria-label': 'Anhören', html: icon('speaker', { size: 20 }), onclick: () => speak(puzzle.answer) })),
      h('div.fb-why', { html: md(puzzle.why) }),
      won ? h('p.muted.small', { text: `${tries} von ${CODE_TRIES} Versuchen${daily && g.codeStreak ? ` · Serie: ${g.codeStreak} ${g.codeStreak === 1 ? 'Tag' : 'Tage'}` : ''}` }) : null,
      already ? h('p.muted.small', { text: 'Das heutige Rätsel hast du schon gespielt. Morgen gibt es ein neues.' }) : null,
      h('div.sum-actions',
        h('button.btn.btn-primary.btn-lg', { type: 'button', html: `${icon('repeat', { size: 18 })} ${daily ? 'Freies Spiel' : 'Nächster Code'}`, onclick: () => nav('spiel', { game: 'code', t: Date.now() }, { replace: true }) }),
        h('button.btn.btn-ghost', { type: 'button', text: 'Andere Spiele', onclick: () => nav('spiel') })));
    if (already) stage.replaceChildren(box); else { stage.appendChild(box); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); kb.remove(); }
    if (!already) speak(puzzle.answer);
  }
  return () => document.removeEventListener('keydown', keyFn);
}

// ====================================================================== Satzbau
function runSatz(root, ctx) {
  const { content, store, nav } = ctx;
  const stage = h('div.satz-stage');
  const tb = timeBar();
  const scoreEl = h('div.blitz-score', { html: '<b>0</b>' });
  const comboEl = h('div.blitz-combo', { hidden: true });
  root.appendChild(h('div.sess.game', gameTop(() => { stop(); nav('spiel'); }, tb.el, tb.txt), h('div.blitz-hud', scoreEl, comboEl), stage));
  const TOTAL = SATZ.seconds * 1000;
  tb.draw(TOTAL, TOTAL);
  let alive = true, deck = [], di = 0;
  let score = 0, combo = 0, bestCombo = 0, built = 0, xp = 0;
  let timeLeft = TOTAL, last = 0, raf = 0, running = false, paused = false, ended = false;
  const missed = [];

  // function words may start lower-case on their tile (a capital would give the first word away)
  const nonNoun = new Set(content.words.filter((w) => w.pos !== 'noun').map((w) => w.de.toLowerCase()));
  const lowerOk = (w) => { const b = w.replace(/[.,!?;:]+$/, ''); return /^[A-ZÄÖÜ]/.test(b) && nonNoun.has(b.toLowerCase()); };

  stage.appendChild(h('div.card.game-ready', h('p.muted', { text: 'Sätze werden geladen …' })));
  content.loadAllTopics().then((topics) => {
    if (!alive) return;
    const items = satzItems(topics, content.topics, level(store));
    if (items.length < 5) { stage.replaceChildren(empty('Noch keine Satzbau-Aufgaben für dein Niveau.')); return; }
    deck = sortDeck(items.map((it) => ({ ...it, bin: 'x' })), { cards: store.state.cards, rng: makeRng(Date.now()) });
    readyScreen(stage, { game: 'satz', title: gameTitle('satz'), ic: 'order', sub: GAMES.satz.sub, info: `${num(items.length)} Sätze bis ${level(store)} · fertiger Satz +${SATZ.finishBonus} s, falsches Wort −${SATZ.missPenalty} s`, onStart: () => countdown(stage, start, () => alive) });
  });

  function start() { if (!alive) return; running = true; last = performance.now(); show(); raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function loop(t) {
    if (!running) return;
    if (!paused) timeLeft -= t - last;
    last = t;
    tb.draw(timeLeft, TOTAL);
    if (timeLeft <= 0) return end();
    raf = requestAnimationFrame(loop);
  }
  function drawHud() {
    scoreEl.innerHTML = `<b>${num(score)}</b>`;
    const m = Math.min(4, 1 + Math.floor(combo / 3));
    comboEl.hidden = combo < 2;
    comboEl.className = `blitz-combo m${m}`;
    comboEl.innerHTML = `${icon('flame', { size: 16, fill: true })} ${combo}${m > 1 ? ` <b>×${m}</b>` : ''}`;
  }

  function show() {
    if (di >= deck.length) di = 0;
    const it = deck[di++];
    const ex = it.ex;
    const shown = displayTiles(ex.words, lowerOk);
    const placed = [];          // texts in order
    let mistakes = 0, locked = false;
    const line = h('div.satz-line', h('span.satz-caret'));
    const order = ex.words.map((_, i) => i);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    const bank = h('div.satz-bank', order.map((i) => h('button.tile.satz-tile', { type: 'button', lang: 'de', text: shown[i], onclick: (e) => tap(e.currentTarget, i) })));
    const topic = content.topicMeta?.(it.topic);
    const skip = h('button.btn.btn-ghost.btn-sm', { type: 'button', text: 'Überspringen', onclick: () => { if (!locked) finishSentence(false); } });
    stage.replaceChildren(
      h('div.card.satz-card', h('div.blitz-kind', { text: topic?.title || 'Satzbau' }), h('div.satz-en', { text: ex.en || '' })),
      line, bank, h('div.satz-foot', skip));

    function tap(btn, i) {
      if (locked || !running || btn.disabled) return;
      const word = ex.words[i];
      if (nextOk(ex, placed, word).length) {
        placed.push(word);
        btn.disabled = true; btn.classList.add('used');
        line.insertBefore(h('span.tile.satz-placed', { lang: 'de', text: placed.length === 1 ? ex.words[i] : shown[i] }), line.lastChild);
        haptic();
        if (placed.length === ex.words.length) finishSentence(true);
      } else {
        mistakes++; combo = 0;
        timeLeft -= SATZ.missPenalty * 1000; tb.pop(-SATZ.missPenalty * 1000);
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake', 'no');
        setTimeout(() => btn.classList.remove('no'), 400);
        haptic('error'); drawHud();
      }
    }
    function finishSentence(done) {
      locked = true;
      const sentence = solutionText(ex) || ex.words.join(' ') + (ex.punct || '');
      const result = !done ? 'wrong' : mistakes === 0 ? 'correct' : mistakes === 1 ? 'almost' : 'wrong';
      xp += recordCard(store, { card: it.card, topic: it.topic, exId: ex.id, kind: 'exercise', result, given: placed.join(' '), expected: sentence, prompt: ex.en ? `Satzbau: ${ex.en}` : 'Satzbau', why: ex.why });
      if (result !== 'correct') missed.push({ it, sentence });
      if (done) {
        built++;
        if (!mistakes) { combo++; bestCombo = Math.max(bestCombo, combo); }
        const pts = satzPoints(ex.words.length, mistakes, combo);
        score += pts;
        timeLeft += SATZ.finishBonus * 1000; tb.pop(SATZ.finishBonus * 1000);
        line.classList.add('ok');
        floatPts(line, `+${pts}`);
        haptic('success');
      } else {
        combo = 0;
        line.replaceChildren(h('span', { lang: 'de', text: sentence }));
        line.classList.add('shown');
      }
      drawHud();
      paused = true;
      if (store.settings.autoplayAudio !== false) speak(sentence);
      const why = ex.why && mistakes ? h('div.sort-why', { html: md(ex.why) }) : null;
      if (why) stage.appendChild(why);
      setTimeout(() => { paused = false; if (running) show(); }, why ? 2200 : done ? 900 : 1800);
    }
  }
  function end() {
    if (ended) return; ended = true;
    stop();
    timeLeft = 0; tb.draw(0, TOTAL);
    const prev = loadBest().satz;
    const record = score > 0 && saveBest('satz', score);
    endScreen(stage, {
      record, headline: record ? 'Neuer Rekord!' : built >= 8 ? 'Wortstellung sitzt!' : 'Zeit ist um!',
      big: num(score), bigLabel: 'Punkte',
      bestTxt: prev != null ? `Rekord: ${num(prev)} Punkte` : '',
      stats: [[`${built}`, 'Sätze'], [`${bestCombo}`, 'fehlerfrei in Folge'], [`+${xp}`, 'XP']],
      again: () => nav('spiel', { game: 'satz', t: Date.now() }, { replace: true }),
      other: () => nav('spiel'),
      practise: missed.length ? { label: 'Diese Sätze nochmal üben', run: () => practiseCards(ctx, missed.map((m) => m.it.card), { title: 'Satzbau' }) } : null,
      extra: missList('Mit Fehlern', missed.map((m) => h('div.missed-row', h('div.grow', h('div', { lang: 'de', text: m.sentence }), m.it.ex.en ? h('div.muted.small', { text: m.it.ex.en }) : null)))),
    });
  }
  return () => { alive = false; stop(); };
}
