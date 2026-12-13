// Konto: sign in / register / forgot password, email verification, invite status, sync status, sign out.
import { h, esc, icon, pageHeader, toast, confirmSheet, answerInput, isDetektiv } from '../ui.js';
import { getAccount } from '../account.js';

const fmtTime = (ts) => (ts ? new Date(ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export function render(root, ctx) {
  const acc = getAccount(ctx.store);
  root.appendChild(pageHeader({ title: 'Konto', sub: 'Fortschritt auf all deinen Geräten', back: 'more' }));
  const body = h('div.account');
  root.appendChild(body);

  if (!acc.enabled) {
    body.appendChild(h('div.card', h('p', { text: 'Konten sind noch nicht eingerichtet.' })));
    return;
  }

  let mode = 'signin'; // signin | signup | reset
  const draw = () => {
    const s = acc.state;
    body.replaceChildren();
    if (s.status === 'signedOut') return drawForm();
    if (s.status === 'unverified') return drawUnverified(s);
    if (s.status === 'notInvited') return drawNotInvited(s);
    return drawSignedIn(s);
  };
  const off = acc.on('change', () => { if (root.isConnected) draw(); else off(); });

  function field(type, placeholder, autocomplete) {
    const el = answerInput({ placeholder, label: placeholder });
    el.type = type;
    el.setAttribute('autocomplete', autocomplete);
    if (type === 'email') el.setAttribute('inputmode', 'email');
    delete el.dataset.umlaut; // no umlaut bar for email/password
    return el;
  }

  function drawForm() {
    const email = field('email', 'E-Mail', 'email');
    const pw = field('password', 'Passwort', mode === 'signup' ? 'new-password' : 'current-password');
    const err = h('p.acc-err', { role: 'alert', hidden: true });
    const btn = h('button.btn.btn-primary.btn-lg', { type: 'submit', text: mode === 'signup' ? 'Konto erstellen' : mode === 'reset' ? 'Link senden' : 'Anmelden' });
    const form = h('form.card.acc-form',
      h('div.acc-intro', { html: `${icon('user', { size: 22 })}<span>${mode === 'reset' ? 'Wir schicken dir einen Link zum Zurücksetzen.' : 'Melde dich an, damit dein Fortschritt auf jedem Gerät gleich ist.'}</span>` }),
      email, mode === 'reset' ? null : pw, err, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      if (!email.value.trim()) return;
      btn.disabled = true;
      try {
        if (mode === 'signup') await acc.signUp(email.value, pw.value);
        else if (mode === 'reset') { await acc.resetPassword(email.value); toast('E-Mail gesendet — schau in dein Postfach.', { type: 'good' }); mode = 'signin'; draw(); }
        else await acc.signIn(email.value, pw.value);
      } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
    });
    body.appendChild(form);
    const links = h('div.acc-links');
    if (mode !== 'signin') links.appendChild(h('button.btn.btn-ghost', { type: 'button', text: 'Ich habe schon ein Konto', onclick: () => { mode = 'signin'; draw(); } }));
    if (mode !== 'signup') links.appendChild(h('button.btn.btn-ghost', { type: 'button', text: 'Neues Konto erstellen', onclick: () => { mode = 'signup'; draw(); } }));
    if (mode === 'signin') links.appendChild(h('button.btn.btn-ghost', { type: 'button', text: 'Passwort vergessen?', onclick: () => { mode = 'reset'; draw(); } }));
    body.appendChild(links);
    body.appendChild(h('p.muted.small.acc-note', { text: 'Nur eingeladene E-Mail-Adressen können synchronisieren. Ohne Konto funktioniert die App weiter — der Fortschritt bleibt dann nur auf diesem Gerät.' }));
  }

  function drawUnverified(s) {
    body.appendChild(h('div.card.acc-state',
      h('div.acc-intro', { html: `${icon('info', { size: 22 })}<span>Bitte bestätige deine E-Mail-Adresse: Wir haben einen Link an <b>${esc(s.email)}</b> geschickt (auch im Spam-Ordner nachsehen).</span>` }),
      h('button.btn.btn-primary.btn-lg', { type: 'button', text: 'Ich habe bestätigt', onclick: async (e) => { e.target.disabled = true; await acc.recheck(); if (acc.state.status === 'unverified') { toast('Noch nicht bestätigt.', { type: 'bad' }); e.target.disabled = false; } } }),
      h('button.btn.btn-secondary', { type: 'button', text: 'Link erneut senden', onclick: async () => { try { await acc.resendVerification(); toast('Link gesendet.', { type: 'good' }); } catch (ex) { toast(ex.message, { type: 'bad' }); } } }),
      h('button.btn.btn-ghost', { type: 'button', text: 'Abmelden', onclick: () => acc.signOut({ clearLocal: false }) })));
  }

  function drawNotInvited(s) {
    body.appendChild(h('div.card.acc-state',
      h('div.acc-intro', { html: `${icon('alert', { size: 22 })}<span><b>${esc(s.email)}</b> ist noch nicht freigeschaltet. Bitte Marci, deine E-Mail-Adresse zur Einladungsliste hinzuzufügen, und tippe dann auf „Erneut prüfen“.</span>` }),
      h('button.btn.btn-primary.btn-lg', { type: 'button', text: 'Erneut prüfen', onclick: () => acc.recheck() }),
      h('button.btn.btn-ghost', { type: 'button', text: 'Abmelden', onclick: () => acc.signOut({ clearLocal: false }) })));
  }

  function drawSignedIn(s) {
    const label = { ok: 'Synchronisiert', syncing: 'Synchronisiere …', offline: 'Offline — wird später synchronisiert', checking: 'Prüfe …', error: `Fehler: ${s.error || ''}` }[s.status] || s.status;
    body.appendChild(h('div.card.acc-state',
      h('div.acc-who', h('div.acc-avatar', { text: (s.email || '?')[0].toUpperCase() }), h('div.grow', h('div.card-title', { text: s.email }), h('div.card-sub', { text: `${label} · zuletzt ${fmtTime(s.lastSync)}` }))),
      h('button.btn.btn-primary', { type: 'button', html: `${icon('repeat', { size: 18 })} Jetzt synchronisieren`, disabled: s.status === 'syncing', onclick: () => acc.syncNow() }),
      h('button.btn.btn-ghost', {
        type: 'button', text: 'Abmelden',
        onclick: async () => {
          const yes = await confirmSheet({
            title: 'Abmelden?', text: 'Dein Fortschritt ist in der Cloud gespeichert. Er wird von diesem Gerät entfernt und ist nach der nächsten Anmeldung wieder da.',
            ok: 'Abmelden', danger: true,
          });
          if (yes) { await acc.signOut(); toast('Abgemeldet.'); }
        },
      })));
    body.appendChild(h('p.muted.small.acc-note', { text: isDetektiv() ? 'Deine Akten sind sicher verwahrt — auf jedem Gerät dieselben Fälle.' : 'Fortschritt, Wiederholungsplan, Fehlerheft, Serie und Einstellungen werden automatisch abgeglichen.' }));
  }

  draw();
}
