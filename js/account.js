// Accounts + cloud sync via Firebase REST APIs (no SDK): Identity Toolkit for email/password auth, Firestore for one
// document per user (users/<uid>: gzip+base64 progress JSON). Access = verified email on the invite list
// (enforced by Firestore rules). Free Spark plan; syncing is deliberately sparse (≈1 write per 15 s of practice).
//
//   import { account } from './account.js';
//   account.enabled            // false until web/js/firebase-config.js has a config
//   account.on('change', fn)   // status changed: {status, email, lastSync, error}
//   await account.signIn(email, pw) / signUp / resetPassword / signOut / syncNow()
import { FIREBASE } from './firebase-config.js';
import { mergeStates, cloudCopy } from './sync-merge.js';
import { kv } from './kv.js';

const AUTH_KEY = 'dd.auth';        // {uid, email, idToken, refreshToken, exp, verified}
const BASE_KEY = 'dd.syncBase';    // merged state at the last successful sync (3-way merge base)
const META_KEY = 'dd.syncMeta';    // {owner: uid, lastSync, remoteUpdate}
const PUSH_EVERY_MS = 15_000;      // at most one cloud write per 15 s while practising (well inside the free tier;
                                   // short enough that a change reaches the cloud before iOS suspends the app)
const PULL_EVERY_MS = 5 * 60_000;  // re-check the cloud every 5 min while the app is open

const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// the sync base is a full copy of the progress: it lives in IndexedDB (kv.js), not in the small localStorage
const big = {
  get(k) { try { return JSON.parse(kv.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { if (v == null) kv.removeItem(k); else kv.setItem(k, JSON.stringify(v)); },
};

// ------------------------------------------------------------------ gzip+base64 (fallback: plain base64 JSON)
async function pack(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let out = bytes, enc = 'json';
  if (typeof CompressionStream !== 'undefined') {
    out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    enc = 'gzip';
  }
  let bin = '';
  for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
  return { data: btoa(bin), enc };
}
async function unpack(data, enc) {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const raw = enc === 'gzip' ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : bytes;
  return JSON.parse(new TextDecoder().decode(raw));
}

// ------------------------------------------------------------------ error messages
const AUTH_ERRORS = {
  EMAIL_EXISTS: 'Für diese E-Mail gibt es schon ein Konto — bitte anmelden.',
  EMAIL_NOT_FOUND: 'E-Mail oder Passwort ist falsch.',
  INVALID_PASSWORD: 'E-Mail oder Passwort ist falsch.',
  INVALID_LOGIN_CREDENTIALS: 'E-Mail oder Passwort ist falsch.',
  INVALID_EMAIL: 'Diese E-Mail-Adresse ist ungültig.',
  WEAK_PASSWORD: 'Das Passwort muss mindestens 6 Zeichen haben.',
  MISSING_PASSWORD: 'Bitte ein Passwort eingeben.',
  USER_DISABLED: 'Dieses Konto ist gesperrt.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche — bitte später noch einmal.',
  QUOTA_EXCEEDED: 'Tageslimit erreicht — morgen geht es wieder (kostenloser Tarif).',
};
const friendly = (code = '') => AUTH_ERRORS[String(code).split(' ')[0].split(':')[0]] || 'Das hat nicht geklappt. Bist du online?';

export function createAccount({ config = FIREBASE, store, fetchFn = (...a) => fetch(...a), now = () => Date.now() } = {}) {
  const listeners = new Set();
  let auth = ls.get(AUTH_KEY);
  let status = auth ? 'checking' : 'signedOut'; // signedOut | unverified | notInvited | ok | offline | checking | syncing
  let lastError = null;
  let pushTimer = null, pullTimer = null, syncing = null, dirty = false, applying = false;
  const strip = (st) => (st ? JSON.stringify({ ...st, updatedAt: 0 }) : '');
  const meta = () => ls.get(META_KEY) || {};
  const emit = () => { for (const fn of listeners) { try { fn(api.state); } catch (e) { console.error(e); } } };
  const setStatus = (s, err = null) => { status = s; lastError = err; emit(); };

  // ---------------------------------------------------------------- REST helpers
  async function idt(path, body) {
    const res = await fetchFn(`https://identitytoolkit.googleapis.com/v1/${path}?key=${config.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(friendly(j.error?.message)), { code: j.error?.message });
    return j;
  }
  function saveAuth(j, extra = {}) {
    auth = {
      uid: j.localId || j.user_id || auth?.uid,
      email: (j.email || auth?.email || '').toLowerCase(),
      idToken: j.idToken || j.id_token,
      refreshToken: j.refreshToken || j.refresh_token,
      exp: now() + (Number(j.expiresIn || j.expires_in || 3600) - 120) * 1000,
      verified: extra.verified ?? auth?.verified ?? false,
    };
    ls.set(AUTH_KEY, auth);
  }
  async function token(force = false) {
    if (!auth) throw new Error('signed out');
    if (!force && auth.idToken && now() < auth.exp) return auth.idToken;
    const res = await fetchFn(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(auth.refreshToken)}`,
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (/TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN/.test(j.error?.message || '')) { signOutLocal(); throw new Error('Bitte erneut anmelden.'); }
      throw new Error('offline');
    }
    saveAuth(j);
    return auth.idToken;
  }
  async function refreshVerified() {
    const j = await idt('accounts:lookup', { idToken: await token() });
    const verified = !!j.users?.[0]?.emailVerified;
    if (verified && !auth.verified) { auth.verified = true; ls.set(AUTH_KEY, auth); await token(true); } // new token carries email_verified
    return verified;
  }
  const docUrl = () => `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/users/${auth.uid}`;
  async function fsGet() {
    const res = await fetchFn(docUrl(), { cache: 'no-store', headers: { Authorization: `Bearer ${await token()}` } });
    if (res.status === 404) return { doc: null };
    if (res.status === 403) throw Object.assign(new Error('notInvited'), { code: 'notInvited' });
    if (!res.ok) throw new Error(`Firestore ${res.status}`);
    const j = await res.json();
    const f = j.fields || {};
    return { doc: f.data ? await unpack(f.data.stringValue, f.enc?.stringValue) : null, updateTime: j.updateTime };
  }
  async function fsPut(state, updateTime) {
    const { data, enc } = await pack(cloudCopy(state));
    const pre = updateTime ? `currentDocument.updateTime=${encodeURIComponent(updateTime)}` : 'currentDocument.exists=false';
    const res = await fetchFn(`${docUrl()}?${pre}`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { data: { stringValue: data }, enc: { stringValue: enc }, v: { integerValue: '1' }, savedAt: { timestampValue: new Date(now()).toISOString() } } }),
    });
    if (res.status === 403) throw Object.assign(new Error('notInvited'), { code: 'notInvited' });
    if (res.status === 400 || res.status === 409 || res.status === 412) throw Object.assign(new Error('conflict'), { code: 'conflict' });
    if (!res.ok) throw new Error(`Firestore ${res.status}`);
    return (await res.json()).updateTime;
  }

  // ---------------------------------------------------------------- sync
  /** Pull → 3-way merge → apply locally → push (with an updateTime precondition; retried on conflict). */
  async function sync() {
    if (!config || !auth || !store) return;
    if (syncing) return syncing;
    syncing = (async () => {
      try {
        if (!auth.verified && !(await refreshVerified())) { setStatus('unverified'); return; }
        setStatus('syncing');
        for (let attempt = 0; attempt < 3; attempt++) {
          const { doc, updateTime } = await fsGet();
          const m = meta();
          const local = store.snapshot();
          // progress on this device that belongs to another account is never merged into this one
          const foreign = m.owner && m.owner !== auth.uid;
          const base = foreign ? null : big.get(BASE_KEY);
          const merged = foreign ? (doc || mergeStates(null, null, null, now())) : mergeStates(base, local, doc, now());
          const apply = (st) => { applying = true; try { store.import(st, { mode: 'replace' }); } finally { applying = false; } };
          // nothing practised here since the last sync → download only (no cloud write)
          if (doc && !foreign && base && strip(local) === strip(base)) {
            apply(merged);
            big.set(BASE_KEY, store.snapshot());
            ls.set(META_KEY, { ...m, owner: auth.uid, lastSync: now(), remoteUpdate: updateTime });
            dirty = false;
            setStatus('ok');
            return;
          }
          try {
            const ut = await fsPut(merged, updateTime);
            apply(merged);
            big.set(BASE_KEY, store.snapshot());
            ls.set(META_KEY, { owner: auth.uid, lastSync: now(), remoteUpdate: ut });
            dirty = false;
            setStatus('ok');
            return;
          } catch (e) { if (e.code !== 'conflict') throw e; } // someone else wrote in between: pull again
        }
        throw new Error('Sync-Konflikt — bitte nochmal versuchen.');

      } catch (e) {
        if (e.code === 'notInvited') setStatus('notInvited');
        else if (e.message === 'offline' || e instanceof TypeError) setStatus('offline');
        else if (auth) setStatus('error', e.message);
      } finally { syncing = null; }
    })();
    return syncing;
  }

  function schedulePush() {
    dirty = true;
    if (pushTimer || status === 'signedOut' || status === 'notInvited' || status === 'unverified') return;
    pushTimer = setTimeout(() => { pushTimer = null; if (dirty) sync(); }, PUSH_EVERY_MS);
  }

  function signOutLocal() {
    auth = null;
    ls.set(AUTH_KEY, null);
    clearTimeout(pushTimer); pushTimer = null;
    setStatus('signedOut');
  }

  // ---------------------------------------------------------------- public API
  const api = {
    get enabled() { return !!(config && config.apiKey && config.projectId); },
    get state() { return { status, email: auth?.email || null, lastSync: meta().lastSync || null, error: lastError }; },
    on(ev, fn) { if (ev === 'change') listeners.add(fn); return () => listeners.delete(fn); },

    /** Start background sync (called once at boot, after content is unlocked). */
    start() {
      if (!api.enabled || !store) return;
      store.on('saved', () => { if (auth && !applying) schedulePush(); });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (!auth) return;
          if (document.visibilityState === 'visible') sync();
          else if (dirty) sync(); // leaving the app: push what was practised
        });
      }
      if (typeof window !== 'undefined') window.addEventListener('online', () => auth && sync());
      pullTimer = setInterval(() => { if (auth && (typeof document === 'undefined' || document.visibilityState === 'visible')) sync(); }, PULL_EVERY_MS);
      if (auth) sync(); else setStatus('signedOut');
    },

    async signUp(email, password) {
      const j = await idt('accounts:signUp', { email: email.trim(), password, returnSecureToken: true });
      saveAuth(j, { verified: false });
      await idt('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: auth.idToken }).catch(() => {});
      setStatus('unverified');
    },
    async signIn(email, password) {
      const j = await idt('accounts:signInWithPassword', { email: email.trim(), password, returnSecureToken: true });
      saveAuth(j, { verified: false });
      await sync();
    },
    async resendVerification() { await idt('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await token() }); },
    async resetPassword(email) { await idt('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email: email.trim() }); },
    /** "Ich habe bestätigt": re-check verification and sync. */
    async recheck() { await sync(); },
    syncNow: () => sync(),
    /** Sign out. clearLocal: also wipe this device's progress (it is safe in the cloud). */
    async signOut({ clearLocal = true } = {}) {
      if (dirty && status === 'ok') await sync().catch(() => {});
      signOutLocal();
      big.set(BASE_KEY, null);
      if (clearLocal) { store.reset(); ls.set(META_KEY, null); }
    },
  };
  return api;
}

let singleton = null;
/** App-wide account (needs the store; created lazily so tests can build their own). */
export function getAccount(store) {
  if (!singleton) singleton = createAccount({ store });
  return singleton;
}
