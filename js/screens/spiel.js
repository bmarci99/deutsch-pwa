// Spiele (#/spiel): hub + word games. Logic in ../wordgames.js; grammar games in ./spiel-grammatik.js.
//   #/spiel?scope=learned|focus|lvl&lvl=A1                → hub (word set for the word games)
//   #/spiel?game=blitz|paare&scope=…                       → word games
//   #/spiel?game=sort&mode=genus|kasus|hilfsverb|trennbar  → Sortieren
//   #/spiel?game=code[&daily=1]                            → Geheimcode
//   #/spiel?game=satz                                      → Satzbau
// Word games never grade SRS cards (fast multiple choice says little about recall); missed words are offered as a
// normal practice session. Grammar games grade the drill / exercise cards they come from.
import { h, esc, icon, pageHeader, empty, toast, haptic, speak, speakBtn, num, isDetektiv, levelBadge } from '../ui.js';
import { LEVELS, levelIdx } from '../german.js';
import { makeRng } from '../drills/index.js';
import { startCustomSession } from '../sources.js';
import { BLITZ, PAIRS, blitzStream, blitzPoints, multiplier, pairsWords, pairsScore, shortEn, loadBest, saveBest } from '../wordgames.js';
import { dayKey } from '../grammargames.js';
import { readyScreen, countdown, gameTop, timeBar, floatPts, recordGame, endScreen, missList, fmtTime, loadGames } from '../games-ui.js';
import { learnedWords, buildWordItems, wordHtml } from './vocab.js';

export const GAMES = {
  blitz: { group: 'wort', title: 'Blitzrunde', det: 'Blitzverhör', ic: 'bolt', sub: '60 Sekunden, so viele Treffer wie möglich. Serien geben ×2, ×3, ×4.', min: 4 },
  paare: { group: 'wort', title: 'Paare', det: 'Spurensuche', ic: 'grid', sub: `${PAIRS.words} Wörter: Deutsch und Englisch zusammenbringen — gegen die Uhr.`, min: PAIRS.board },
  sort: { group: 'gram', title: 'Sortieren', det: 'Beweise sortieren', ic: 'layers', sub: 'der/die/das, Kasus, haben/sein, trennbar — wischen oder tippen, 60 Sekunden.' },
  code: { group: 'gram', title: 'Geheimcode', det: 'Geheimcode', ic: 'key', sub: 'Eine Verbform oder einen Plural in 6 Versuchen knacken.' },
  satz: { group: 'gram', title: 'Satzbau', det: 'Tathergang', ic: 'order', sub: 'Sätze Wort für Wort bauen — falsche Wörter prallen ab. 90 Sekunden.' },
};
export const gameTitle = (id) => (isDetektiv() ? GAMES[id].det : GAMES[id].title);

/** Word set for a scope → {label, words, scope, lvl}. */
function wordScope(ctx) {
  const { content, store, query } = ctx;
  const scope = query.scope || 'learned';
  if (scope === 'focus') return { scope, label: 'Meine Lernwörter', words: store.laterKeys().map((k) => content.wordByKey(k)).filter(Boolean) };
  if (scope === 'lvl') {
    const lvl = LEVELS.includes(query.lvl) ? query.lvl : (store.settings.level || 'A1');
    return { scope, lvl, label: `Niveau ${lvl}`, words: content.wordsByLevel[lvl] || [] };
  }
  return { scope: 'learned', label: 'Gelernte Wörter', words: learnedWords(content, store) };
}
const scopeQuery = (set) => ({ scope: set.scope, ...(set.lvl ? { lvl: set.lvl } : {}) });

export async function render(root, ctx) {
  const game = GAMES[ctx.query.game] ? ctx.query.game : null;
  if (game && GAMES[game].group === 'gram') {
    const g = await import('./spiel-grammatik.js');
    return g.run(root, ctx, game);
  }
  const set = wordScope(ctx);
  if (!game) return renderHub(root, ctx, set);
  if (set.words.length < GAMES[game].min) {
    root.appendChild(pageHeader({ title: gameTitle(game), back: 'spiel' }));
    root.appendChild(empty(set.scope === 'learned' ? 'Du hast noch zu wenige Wörter gelernt. Lerne erst ein paar neue — dann geht das Spiel los.' : 'Zu wenige Wörter in dieser Auswahl.', {
      ic: 'sparkles', action: h('a.btn.btn-primary', { href: '#/spiel', text: 'Andere Auswahl' }),
    }));
    return;
  }
  return game === 'blitz' ? runBlitz(root, ctx, set) : runPairs(root, ctx, set);
}

// ====================================================================== hub
function renderHub(root, ctx, set) {
  const { content, store, nav } = ctx;
  const det = isDetektiv();
  const best = loadBest();
  const games = loadGames();
  root.appendChild(pageHeader({ title: det ? 'Ermittlerspiele' : 'Spiele', sub: 'Kurz, schnell, mit Highscore', back: ctx.query.back || 'vocab' }));

  const gameCard = (id, bestTxt, opts = {}) => {
    const g = GAMES[id];
    const ok = opts.ok !== false;
    return h('button.card.tap.game-card', { type: 'button', disabled: !ok, onclick: opts.onclick || (() => nav('spiel', { game: id, ...(opts.query || {}) })) },
      h('div.card-row',
        h('div.game-ic', { class: `gi-${id}`, html: icon(g.ic, { size: 28 }) }),
        h('div.grow',
          h('div.card-title', { text: gameTitle(id) }),
          h('div.card-sub', { text: ok ? g.sub : opts.why }),
          bestTxt ? h('div.game-best', { html: `${icon('trophy', { size: 14 })} ${esc(bestTxt)}` }) : null),
        h('span', { html: icon('chevron', { size: 18 }) })));
  };

  // ---- word games
  root.appendChild(h('h2.game-sec', { html: `${icon('vocab', { size: 20 })} Wörter` }));
  const counts = { learned: learnedWords(content, store).length, focus: store.laterKeys().length };
  const chip = (label, on, onclick) => h('button.chip', { type: 'button', class: on ? 'on' : '', html: label, onclick });
  root.appendChild(h('div.game-scope',
    h('div.chip-wrap',
      chip(`Gelernt · ${num(counts.learned)}`, set.scope === 'learned', () => nav('spiel', { scope: 'learned' }, { replace: true })),
      counts.focus ? chip(`★ Lernwörter · ${num(counts.focus)}`, set.scope === 'focus', () => nav('spiel', { scope: 'focus' }, { replace: true })) : null,
      ...LEVELS.filter((l) => levelIdx(l) <= levelIdx(store.settings.level || 'B2') && content.wordsByLevel[l]?.length)
        .map((l) => chip(levelBadge(l), set.scope === 'lvl' && set.lvl === l, () => nav('spiel', { scope: 'lvl', lvl: l }, { replace: true })))),
    set.scope === 'learned' ? h('p.muted.small', { text: 'Wörter, die du hier gelernt hast — ohne die, die du beim Sortieren als bekannt markiert hast.' }) : null));
  for (const id of ['blitz', 'paare']) {
    const b = best[id];
    const ok = set.words.length >= GAMES[id].min;
    root.appendChild(gameCard(id, b == null ? 'Noch kein Rekord' : id === 'blitz' ? `Rekord: ${num(b)} Punkte` : `Rekord: ${fmtTime(b)}`,
      { ok, why: `Mindestens ${GAMES[id].min} Wörter nötig.`, query: scopeQuery(set) }));
  }

  // ---- grammar games
  root.appendChild(h('h2.game-sec', { html: `${icon('book', { size: 20 })} Grammatik` }));
  root.appendChild(h('p.muted.small.game-note', { text: `Bis Niveau ${store.settings.level || 'B2'} · Fehler landen in deinen Wiederholungen wie bei den Drills.` }));
  const sortBest = Object.entries(best).filter(([k]) => k.startsWith('sort:')).sort((a, b) => b[1] - a[1])[0];
  root.appendChild(gameCard('sort', sortBest ? `Rekord: ${num(sortBest[1])} Punkte` : 'Noch kein Rekord'));
  const solvedToday = games.codeDay?.day === dayKey();
  const codeCard = gameCard('code', games.codeStreak ? `Serie: ${games.codeStreak} ${games.codeStreak === 1 ? 'Tag' : 'Tage'}` : null, { onclick: () => nav('spiel', { game: 'code', daily: '1' }) });
  root.appendChild(codeCard);
  codeCard.querySelector('.grow').appendChild(h('div.code-btns',
    h('span.badge', { class: solvedToday ? (games.codeDay.won ? 'good' : 'bad') : '', html: solvedToday ? `${icon(games.codeDay.won ? 'check' : 'x', { size: 13 })} Heute erledigt` : `${icon('calendar', { size: 13 })} Rätsel des Tages` }),
    h('span.badge.code-free', { text: 'Freies Spiel', onclick: (e) => { e.stopPropagation(); nav('spiel', { game: 'code' }); } })));
  root.appendChild(gameCard('satz', best.satz ? `Rekord: ${num(best.satz)} Punkte` : 'Noch kein Rekord'));
}

// ====================================================================== Blitzrunde
function runBlitz(root, ctx, set) {
  const { content, store, nav } = ctx;
  const rng = makeRng(Date.now());
  const next = blitzStream(set.words, { content, cards: store.state.cards, rng });
  const stage = h('div.blitz-stage');
  const tb = timeBar();
  const scoreEl = h('div.blitz-score', { html: '<b>0</b>' });
  const comboEl = h('div.blitz-combo', { hidden: true });
  const leave = () => { stop(); nav('spiel', scopeQuery(set)); };
  root.appendChild(h('div.sess.game', gameTop(leave, tb.el, tb.txt), h('div.blitz-hud', scoreEl, comboEl), stage));
  const TOTAL = BLITZ.seconds * 1000;
  tb.draw(TOTAL, TOTAL);

  let score = 0, combo = 0, bestCombo = 0, hits = 0, xp = 0;
  let timeLeft = TOTAL, last = 0, raf = 0, running = false, paused = false, ended = false, alive = true;
  let q = null, shownAt = 0, locked = false, keyFn = null;
  const missed = new Map();

  readyScreen(stage, { game: 'blitz', title: gameTitle('blitz'), ic: 'bolt', sub: GAMES.blitz.sub, info: `${set.label} · ${num(set.words.length)} Wörter`, onStart: () => countdown(stage, start, () => alive) });

  function start() { if (!alive) return; running = true; last = performance.now(); ask(); raf = requestAnimationFrame(loop); }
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

  const LABEL = { 'de-en': 'Was heißt das?', 'en-de': 'Wie heißt das auf Deutsch?', listen: 'Hör zu — was bedeutet das?', g: 'der, die oder das?' };
  function ask() {
    q = next();
    if (!q) return end();
    locked = false;
    const card = h('div.card.blitz-card', { class: `bk-${q.kind}` },
      h('div.blitz-kind', { text: LABEL[q.kind] }),
      q.kind === 'listen'
        ? h('div.blitz-listen', speakBtn(q.audio, { size: 34, cls: 'big', label: 'Nochmal hören' }))
        : h('div.blitz-prompt', { lang: q.kind === 'en-de' ? 'en' : 'de', text: q.prompt }),
      q.kind === 'g' ? h('div.blitz-sub', { text: q.sub }) : null);
    const opts = h('div.blitz-opts', { class: q.options.length === 3 ? 'cols3' : '' }, q.options.map((o, i) => h('button.opt.blitz-opt', {
      type: 'button', class: q.kind === 'g' ? `g-${o}` : '', lang: q.kind === 'en-de' || q.kind === 'g' ? 'de' : 'en', text: o, onclick: () => answer(i),
    })));
    stage.replaceChildren(card, opts);
    if (q.kind === 'listen') speak(q.audio);
    shownAt = performance.now();
    setKeys((e) => { const n = Number(e.key); if (n >= 1 && n <= q.options.length) { e.preventDefault(); answer(n - 1); } });
  }
  function answer(i) {
    if (locked || !running) return;
    locked = true;
    const ms = performance.now() - shownAt;
    const btns = [...stage.querySelectorAll('.blitz-opt')];
    btns[q.answer].classList.add('ok');
    if (i === q.answer) {
      combo++; hits++; bestCombo = Math.max(bestCombo, combo);
      const pts = blitzPoints(ms, combo);
      score += pts;
      timeLeft += BLITZ.hitBonus * 1000; tb.pop(BLITZ.hitBonus * 1000);
      floatPts(btns[i], `+${pts}`);
      haptic('success');
      if (combo % 5 === 0 && combo <= 15) toast(`Serie ${combo}! Jetzt ×${multiplier(combo)}`, { icon: 'flame', type: 'good', ms: 1200 });
      xp += recordGame(store, { result: 'correct', prompt: q.word.de });
      drawHud();
      setTimeout(ask, 260);
    } else {
      btns[i].classList.add('no');
      btns.forEach((b, j) => { if (j !== i && j !== q.answer) b.classList.add('dim'); });
      combo = 0;
      missed.set(q.word.key, q.word);
      timeLeft -= BLITZ.missPenalty * 1000; tb.pop(-BLITZ.missPenalty * 1000);
      haptic('error');
      xp += recordGame(store, { result: 'wrong', prompt: q.word.de });
      drawHud();
      // show the solution briefly; the clock pauses while you read it
      paused = true;
      stage.appendChild(h('div.blitz-sol', { lang: 'de', html: `${wordHtml(q.word)} <span class="muted">— ${esc(shortEn(q.word.en))}</span>` }));
      setTimeout(() => { paused = false; if (running) ask(); }, 1100);
    }
  }
  function end() {
    if (ended) return; ended = true;
    stop();
    timeLeft = 0; tb.draw(0, TOTAL);
    const record = score > 0 && saveBest('blitz', score);
    wordSummary(stage, ctx, set, {
      game: 'blitz', record,
      headline: record ? 'Neuer Rekord!' : hits >= 20 ? 'Blitzschnell!' : 'Zeit ist um!',
      big: `${num(score)}`, bigLabel: 'Punkte',
      stats: [[`${hits}`, 'Treffer'], [`${bestCombo}`, 'beste Serie'], [`+${xp}`, 'XP']],
      missed: [...missed.values()],
    });
  }
  function setKeys(fn) { if (keyFn) document.removeEventListener('keydown', keyFn); keyFn = fn; if (fn) document.addEventListener('keydown', fn); }
  return () => { alive = false; stop(); };
}

// ====================================================================== Paare
function runPairs(root, ctx, set) {
  const { store, nav } = ctx;
  const rng = makeRng(Date.now());
  const words = pairsWords(set.words, store.state.cards, PAIRS.words, { rng });
  const total = words.length;
  const stage = h('div.pairs-stage');
  const progEl = h('div.pairs-prog');
  const timeEl = h('b.pairs-time', { text: '0:00' });
  root.appendChild(h('div.sess.game', gameTop(() => { stop(); nav('spiel', scopeQuery(set)); }, progEl, timeEl), stage));

  const queue = [...words];
  const left = new Array(PAIRS.board).fill(null);   // word per slot
  const right = new Array(PAIRS.board).fill(null);
  let sel = null;                 // {side, slot}
  let matched = 0, misses = 0, xp = 0, t0 = 0, timer = 0, ended = false, busy = false, alive = true;
  const missed = new Map();
  const autoplay = store.settings.autoplayAudio !== false;
  const colL = h('div.pairs-col'), colR = h('div.pairs-col');

  readyScreen(stage, { game: 'paare', title: gameTitle('paare'), ic: 'grid', sub: GAMES.paare.sub, info: `${set.label} · ${num(set.words.length)} Wörter`, onStart: () => countdown(stage, start, () => alive) });

  function start() {
    if (!alive) return;
    stage.replaceChildren(h('div.pairs-board', colL, colR), h('p.muted.small.center', { text: 'Tipp ein deutsches Wort, dann seine Bedeutung.' }));
    refill();
    t0 = Date.now();
    timer = setInterval(() => { timeEl.textContent = fmtTime(Date.now() - t0); }, 250);
    drawProg();
  }
  function stop() { clearInterval(timer); }
  function drawProg() { progEl.innerHTML = `<span>${matched}/${total}</span>${misses ? `<span class="pairs-miss">${icon('x', { size: 14 })} ${misses}</span>` : ''}`; }

  /** Fill empty slots in waves of ≥ 3 (a single new pair alone would give the answer away). */
  function refill() {
    const empties = left.map((w, i) => (w ? -1 : i)).filter((i) => i >= 0);
    const open = PAIRS.board - empties.length;
    if (queue.length && open <= PAIRS.board - 3) {
      const add = queue.splice(0, empties.length);
      const rEmpty = right.map((w, i) => (w ? -1 : i)).filter((i) => i >= 0);
      const lSlots = rng.shuffle(empties), rSlots = rng.shuffle(rEmpty);
      add.forEach((w, k) => { left[lSlots[k]] = w; right[rSlots[k]] = w; });
    }
    colL.replaceChildren(...left.map((w, i) => tile('L', i, w)));
    colR.replaceChildren(...right.map((w, i) => tile('R', i, w)));
  }
  function tile(side, slot, w) {
    if (!w) return h('div.pair-tile.empty');
    const t = h('button.pair-tile', { type: 'button', class: side === 'L' ? 'de' : 'en', lang: side === 'L' ? 'de' : 'en', onclick: () => pick(side, slot) });
    if (side === 'L') t.innerHTML = wordHtml(w); else t.textContent = shortEn(w.en);
    t.dataset.side = side; t.dataset.slot = slot;
    return t;
  }
  const tileEl = (side, slot) => (side === 'L' ? colL : colR).children[slot];
  function pick(side, slot) {
    if (busy || ended) return;
    const w = side === 'L' ? left[slot] : right[slot];
    if (!w) return;
    if (side === 'L' && autoplay) speak(w.de.replace(/ \(Pl\.\)$/, ''));
    if (!sel || sel.side === side) {
      sel = sel && sel.side === side && sel.slot === slot ? null : { side, slot };
      [...colL.children, ...colR.children].forEach((el) => el.classList.toggle('sel', !!sel && el.dataset.side === sel.side && Number(el.dataset.slot) === sel.slot));
      haptic();
      return;
    }
    const a = sel; sel = null;
    const lSlot = a.side === 'L' ? a.slot : slot, rSlot = a.side === 'R' ? a.slot : slot;
    const lw = left[lSlot], rw = right[rSlot];
    const lEl = tileEl('L', lSlot), rEl = tileEl('R', rSlot);
    if (lw === rw) {
      matched++;
      lEl.classList.add('ok'); rEl.classList.add('ok');
      haptic('success');
      xp += recordGame(store, { result: missed.has(lw.key) ? 'almost' : 'correct', prompt: lw.de });
      busy = true;
      setTimeout(() => {
        left[lSlot] = null; right[rSlot] = null;
        busy = false;
        drawProg();
        if (matched >= total) return end();
        refill();
      }, 320);
    } else {
      misses++;
      missed.set(lw.key, lw); missed.set(rw.key, rw);
      lEl.classList.remove('sel'); rEl.classList.remove('sel');
      lEl.classList.add('no'); rEl.classList.add('no');
      haptic('error');
      setTimeout(() => { lEl.classList.remove('no'); rEl.classList.remove('no'); }, 450);
      drawProg();
    }
  }
  function end() {
    if (ended) return; ended = true;
    stop();
    const final = pairsScore(Date.now() - t0, misses);
    const record = total >= PAIRS.words && saveBest('paare', final, { lowerIsBetter: true });
    wordSummary(stage, ctx, set, {
      game: 'paare', record,
      headline: record ? 'Neuer Rekord!' : misses === 0 ? 'Fehlerfrei!' : 'Alle Paare gefunden!',
      big: fmtTime(final), bigLabel: misses ? `Zeit inkl. ${misses * PAIRS.missPenalty} s Strafe` : 'Zeit',
      stats: [[`${total}`, 'Paare'], [`${misses}`, 'Fehler'], [`+${xp}`, 'XP']],
      missed: [...missed.values()],
    });
  }
  return () => { alive = false; stop(); };
}

// ====================================================================== word-game summary
function wordSummary(stage, ctx, set, r) {
  const { store, nav } = ctx;
  const q = scopeQuery(set);
  const rows = r.missed.map((w) => {
    const star = h('button.icon-btn.star-btn', {
      type: 'button', 'aria-label': 'Zu Meine Lernwörter', 'aria-pressed': String(store.isLater(w.key)),
      html: icon('star', { size: 20, fill: store.isLater(w.key) }),
      onclick: () => {
        if (store.isLater(w.key)) store.unmarkLater(w.key); else store.markLater(w.key);
        const on = store.isLater(w.key);
        star.setAttribute('aria-pressed', String(on)); star.innerHTML = icon('star', { size: 20, fill: on });
        toast(on ? 'Zu Meine Lernwörter hinzugefügt' : 'Aus Meine Lernwörter entfernt', { icon: 'star', ms: 1400 });
      },
    });
    return h('div.missed-row',
      h('div.grow', h('div', { lang: 'de', html: wordHtml(w) }), h('div.muted.small', { text: shortEn(w.en) })),
      speakBtn(w.de.replace(/ \(Pl\.\)$/, ''), { size: 18 }), star);
  });
  const best = loadBest()[r.game];
  endScreen(stage, {
    ...r,
    bestTxt: best != null ? `Rekord: ${r.game === 'blitz' ? `${num(best)} Punkte` : fmtTime(best)}` : '',
    again: () => nav('spiel', { game: r.game, ...q, t: Date.now() }, { replace: true }),
    other: () => nav('spiel', q),
    practise: r.missed.length ? {
      label: 'Verpasste Wörter richtig üben',
      run: () => {
        const items = buildWordItems({ ...ctx, words: r.missed, n: r.missed.length, source: 'game' });
        if (items.length) startCustomSession({ title: 'Verpasste Wörter', kicker: `${r.missed.length} Wörter aus dem Spiel`, items, back: 'spiel', streak: true }, nav);
      },
    } : null,
    extra: missList('Verpasst', rows),
  });
}
