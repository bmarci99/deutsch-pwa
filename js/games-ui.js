// Shared UI pieces of the games (screens/spiel.js, screens/spiel-grammatik.js): ready screen, 3-2-1, top bar,
// result screen, attempt recording, practice-the-misses.
import { h, icon, haptic, reducedMotion, isDetektiv, num, toast } from './ui.js';
import { startCustomSession } from './sources.js';
import { itemForCard } from './srs.js';
import { makeRng } from './drills/index.js';
import { confetti } from './screens/session.js';

export const fmtTime = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Ready screen with a big start button (the tap also unlocks audio on iOS). extra: node shown above the button. */
export function readyScreen(stage, { game, title, ic, sub, info = '', extra = null, onStart, startLabel = 'Los!' }) {
  stage.replaceChildren(h('div.card.game-ready',
    h('div.game-ic.big', { class: `gi-${game}`, html: icon(ic, { size: 40 }) }),
    h('h2', { text: title }),
    h('p.muted', { text: sub }),
    info ? h('p.small.muted', { text: info }) : null,
    extra,
    h('button.btn.btn-primary.btn-lg.btn-block', { type: 'button', html: `${icon('play', { size: 18, fill: true })} ${startLabel}`, onclick: onStart })));
}

/** 3-2-1, then cb — unless the screen was left meanwhile (alive() false). */
export function countdown(stage, cb, alive) {
  if (reducedMotion()) return cb();
  const el = h('div.game-count');
  stage.replaceChildren(el);
  let n = 3;
  const tick = () => {
    if (!alive()) return;
    if (n === 0) return cb();
    el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    haptic(); n--; setTimeout(tick, 650);
  };
  tick();
}

export function gameTop(onClose, ...mid) {
  return h('div.sess-top.game-top', h('button.icon-btn.sess-close', { type: 'button', 'aria-label': 'Beenden', html: icon('close'), onclick: onClose }), ...mid);
}

/** Countdown bar + seconds for timed games. → {el, txt, draw(msLeft, msTotal), pop(deltaMs)} */
export function timeBar() {
  const el = h('div.blitz-time', h('i'));
  const txt = h('b.blitz-sec');
  return {
    el, txt,
    draw(left, total) {
      el.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, left) / total)})`;
      txt.textContent = String(Math.max(0, Math.ceil(left / 1000)));
      const low = left < 10000;
      el.classList.toggle('low', low); txt.classList.toggle('low', low);
    },
    pop(delta) {
      const p = h('span.time-pop', { class: delta > 0 ? 'up' : 'down', text: `${delta > 0 ? '+' : '−'}${Math.abs(delta / 1000)}s` });
      txt.after(p); setTimeout(() => p.remove(), 800);
    },
  };
}

/** Floating "+120" over an element. */
export function floatPts(anchor, txt) {
  const r = anchor.getBoundingClientRect();
  const el = h('div.pts-pop', { text: txt, style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } });
  document.body.appendChild(el); setTimeout(() => el.remove(), 900);
}

/** Count a game answer (XP + daily stats). Without card/id the SRS and the mistakes notebook stay untouched. */
export function recordGame(store, a) {
  try { return store.recordAttempt({ kind: 'game', ...a }).xp || 0; } catch (e) { console.error(e); return 0; }
}

/**
 * Result screen. r = {record, headline, big, bigLabel, bestTxt, stats:[[value,label]], again(), practise?: {label, run()},
 * other(), extra: node (e.g. list of misses)}
 */
export function endScreen(stage, r) {
  if (r.record && !reducedMotion()) confetti();
  stage.replaceChildren(h('div.card.flash-sum.game-sum',
    r.record ? h('div.game-record', { html: `${icon('trophy', { size: 18 })} Rekord` }) : null,
    h('h2', { text: r.headline }),
    r.big != null ? h('div.game-big', h('b', { text: r.big }), h('span', { text: r.bigLabel || '' })) : null,
    !r.record && r.bestTxt ? h('div.muted.small', { text: r.bestTxt }) : null,
    r.stats?.length ? h('div.sum-stats', r.stats.map(([b, s]) => h('div.sum-stat', h('b', { text: b }), h('span', { text: s })))) : null,
    h('div.sum-actions',
      h('button.btn.btn-primary.btn-lg', { type: 'button', html: `${icon('repeat', { size: 18 })} Nochmal`, onclick: r.again }),
      r.practise ? h('button.btn.btn-secondary.btn-lg', { type: 'button', html: `${icon('target', { size: 18 })} ${r.practise.label}`, onclick: r.practise.run }) : null,
      h('button.btn.btn-ghost', { type: 'button', text: isDetektiv() ? 'Zurück zur Zentrale' : 'Anderes Spiel', onclick: r.other }))),
  r.extra || null);
  window.scrollTo({ top: 0 });
}

/** A normal practice session (SRS-graded) over the cards missed in a game. */
export async function practiseCards(ctx, cardIds, { title, back = 'spiel' } = {}) {
  const rng = makeRng(Date.now());
  const items = (await Promise.all([...new Set(cardIds)].map((id) => itemForCard(id, { content: ctx.content, rng })))).filter(Boolean);
  if (!items.length) { toast('Dazu gibt es gerade keine Übung.'); return; }
  startCustomSession({ title, kicker: `${items.length} ${items.length === 1 ? 'Aufgabe' : 'Aufgaben'} aus dem Spiel`, items, back, streak: true }, ctx.nav);
}

/** Small list of misses: German text (html), explanation line. */
export function missList(title, rows) {
  if (!rows.length) return null;
  return h('div.card.game-missed', h('div.kicker', { text: `${title} · ${num(rows.length)}` }), ...rows);
}

// ---------------------------------------------------------------- per-device records + daily state
const BEST_KEY = 'dd.ui.games';
export function loadGames() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { return {}; } }
export function saveGames(patch) { try { localStorage.setItem(BEST_KEY, JSON.stringify({ ...loadGames(), ...patch })); } catch { /* ignore */ } }
