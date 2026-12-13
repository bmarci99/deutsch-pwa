// Heutige Lektion (#/lektion): today's ~30-minute course, step by step. ?auto=1 starts the next open step directly
// (used by the "Weiter in der Lektion" button at the end of each step's session).
import { h, esc, icon, ring, pageHeader, isDetektiv, toast } from '../ui.js';
import { lessonPlan, buildStep } from '../lesson.js';
import { startCustomSession } from '../sources.js';

export function render(root, ctx) {
  const { store, nav, query } = ctx;
  let busy = false;

  async function start(step) {
    if (busy) return;
    if (step.href) { location.hash = step.href; return; }
    busy = true;
    try {
      const src = await buildStep(step.id, ctx);
      if (!ctx.token()) return;
      if (src.href) { location.hash = src.href; return; }
      if (!src.items?.length) {
        store.markLessonStep(step.id);
        toast(src.empty || 'Nichts zu tun — Schritt erledigt.', { icon: 'check' });
        draw();
        return;
      }
      startCustomSession(src, nav);
    } catch (e) {
      console.error(e);
      toast(`Konnte den Schritt nicht starten: ${e.message}`, { type: 'bad' });
    } finally { busy = false; }
  }

  function draw() {
    const steps = lessonPlan(ctx);
    const active = steps.filter((s) => !s.skip);
    const doneN = active.filter((s) => s.done).length;
    const next = active.find((s) => !s.done);
    const minLeft = active.filter((s) => !s.done).reduce((a, s) => a + s.min, 0);
    const det = isDetektiv();
    root.replaceChildren();
    root.appendChild(pageHeader({
      title: det ? 'Tagesakte' : 'Heutige Lektion',
      sub: new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }),
      back: 'home',
    }));
    root.appendChild(h('div.card.lesson-head',
      h('div.card-row',
        h('div', { html: ring(active.length ? doneN / active.length : 1, { size: 64, stroke: 7, label: `${doneN}/${active.length}`, color: 'var(--accent)' }) }),
        h('div.grow',
          h('div.card-title', { text: next ? `Noch ca. ${minLeft} Minuten` : (det ? 'Akte für heute geschlossen!' : 'Lektion geschafft!') }),
          h('div.card-sub', { text: next ? 'Einfach der Reihe nach — die App wählt aus, was heute dran ist.' : 'Stark. Wenn du noch Lust hast: unten gibt es Extras.' }))),
      next ? h('button.btn.btn-primary.btn-lg.btn-block', { type: 'button', style: { marginTop: '14px' }, html: `${icon('play', { size: 18, fill: true })} ${doneN ? 'Weiter' : 'Starten'}: ${esc(next.title)}`, onclick: () => start(next) }) : null));

    const list = h('div.lesson-steps');
    steps.forEach((s, i) => {
      const isNext = s === next;
      list.appendChild(h('div.lstep', { class: [s.done ? 'done' : '', s.skip ? 'skip' : '', isNext ? 'next' : ''].join(' ') },
        h('div.lstep-num', { html: s.done ? icon('check', { size: 18 }) : String(i + 1) }),
        h('div.grow',
          h('div.lstep-title', { html: `${icon(s.ic, { size: 16 })} ${esc(s.title)}` }),
          h('div.lstep-sub', { text: s.skip ? s.sub : `${s.min} Min · ${s.sub}` }),
          s.id === 'grammar' && s.topic && s.lessonUnread && !s.done ? h('a.lstep-link', { href: `#/topic/${s.topic.id}`, html: `${icon('book', { size: 14 })} Erst die Lektion lesen` }) : null),
        s.skip ? null : h('button.btn.btn-sm', { type: 'button', class: isNext ? 'btn-primary' : 'btn-secondary', text: s.done ? 'Nochmal' : 'Start', onclick: () => start(s) })));
    });
    root.appendChild(list);

    if (!next) {
      root.appendChild(h('div.grid2', { style: { marginTop: '16px' } },
        h('a.card.tap', { href: '#/verhoer', html: `<div class="kicker">${icon('chat', { size: 14 })} Verhör</div><div class="card-title">Mit Conan reden</div><div class="card-sub">Freies Gespräch oder Rollenspiel</div>` }),
        h('a.card.tap', { href: '#/exam/words?list=learned&n=20', html: `<div class="kicker">${icon('target', { size: 14 })} Test</div><div class="card-title">20 Wörter</div><div class="card-sub">Was sitzt schon?</div>` })));
    }
  }

  draw();
  if (query.auto === '1') {
    history.replaceState(null, '', '#/lektion');
    const next = lessonPlan(ctx).find((s) => !s.skip && !s.done);
    if (next) setTimeout(() => { if (ctx.token()) start(next); }, 150);
  }
  const off = store.on('change', (what) => { if (what === 'import' || what === 'lesson') draw(); });
  return () => off();
}
