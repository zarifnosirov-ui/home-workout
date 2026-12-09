// Online part of the app: lets partners see each other's progress and nudge each other.
// Loaded on demand by shared/team.js only when Firebase is configured.
//
// Firestore layout (rules in firestore.rules, push sending in functions/index.js):
//   users/{uid}                  { teamId, tokens: [push tokens] }        — private to the user
//   invites/{code}               { teamId, createdBy, createdAt }         — 6-letter pairing code
//   teams/{teamId}               { members: [uid…], code, createdAt }
//   teams/{teamId}/members/{uid} { name, lang, gender, program, kegel, days, today, … } — progress summary
//   teams/{teamId}/nudges/{id}   { from, to, kind: 'nudge'|'cheer', text, at, seen }
//
// Only a summary is shared (which days you trained, streaks, last workout) — never body measurements.
import * as F from './vendor/firebase.js';

let auth, db, uid = null, teamId = null, messaging = null;
const LOCAL = 'hw_team';
const local = () => { try { return JSON.parse(localStorage.getItem(LOCAL)) || {}; } catch { return {}; } };
const setLocal = patch => { try { localStorage.setItem(LOCAL, JSON.stringify({ ...local(), ...patch })); } catch {} };

export async function start(cfg, opts = {}) {
  // each profile on this phone has its own Firebase app name → its own anonymous account
  const app = opts.appName ? F.initializeApp(cfg, opts.appName) : F.initializeApp(cfg);
  auth = F.getAuth(app);
  if (opts.emulator) F.connectAuthEmulator(auth, `http://${opts.emulator}:9099`, { disableWarnings: true });
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch {
    db = F.initializeFirestore(app, { localCache: F.memoryLocalCache() });
  }
  if (opts.emulator) F.connectFirestoreEmulator(db, opts.emulator, 8080);

  // anonymous account: no email or password; the identity lives in this app on this phone
  uid = await new Promise((resolve, reject) => {
    const stop = F.onAuthStateChanged(auth, user => {
      if (user) { stop(); resolve(user.uid); }
      else F.signInAnonymously(auth).catch(err => { stop(); reject(err); });
    });
  });
  teamId = local().teamId || null;
  try {
    const u = await F.getDoc(F.doc(db, 'users', uid));
    if (u.exists()) teamId = u.data().teamId || null;
    setLocal({ teamId });
  } catch { /* offline: keep the cached team */ }
  if (teamId) {
    // if someone removed us from the team, forget it
    try {
      const t = await F.getDoc(F.doc(db, 'teams', teamId));
      if (t.exists() && !(t.data().members || []).includes(uid)) await forgetTeam();
      else if (t.exists()) setLocal({ code: t.data().code });
    } catch (e) { if (e.code === 'permission-denied') await forgetTeam(); }
  }
  return { uid, teamId };
}

export const state = () => ({ uid, teamId, code: local().code || null });

async function forgetTeam() {
  teamId = null;
  setLocal({ teamId: null, code: null, lastPublished: null });
  try { await F.setDoc(F.doc(db, 'users', uid), { teamId: null }, { merge: true }); } catch {}
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
function newCode() {
  const a = new Uint32Array(6); crypto.getRandomValues(a);
  return Array.from(a, n => ALPHABET[n % ALPHABET.length]).join('');
}

export async function createTeam() {
  const ref = F.doc(F.collection(db, 'teams'));
  const code = newCode();
  const b = F.writeBatch(db);
  b.set(ref, { members: [uid], code, createdAt: F.serverTimestamp() });
  b.set(F.doc(db, 'invites', code), { teamId: ref.id, createdBy: uid, createdAt: F.serverTimestamp() });
  b.set(F.doc(db, 'users', uid), { teamId: ref.id }, { merge: true });
  await b.commit();
  teamId = ref.id;
  setLocal({ teamId, code, lastPublished: null });
  return { teamId, code };
}

const err = code => { const e = new Error(code); e.code = code; return e; };

// Join the pair behind a partner's code. Works even if I already made my own (empty) pair:
// that one is left first, so "we both pressed Create" fixes itself.
export async function joinTeam(rawCode) {
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) throw err('bad-code');
  const inv = await F.getDoc(F.doc(db, 'invites', code));
  if (!inv.exists()) throw err('bad-code');
  const id = inv.data().teamId;
  if (id === teamId) throw err('own-code');
  const old = teamId;
  await F.updateDoc(F.doc(db, 'teams', id), { members: F.arrayUnion(uid) });
  // a code whose pair is empty (everyone left) would leave me waiting forever
  const t = await F.getDoc(F.doc(db, 'teams', id));
  const others = (t.data().members || []).filter(m => m !== uid);
  if (!others.length) {
    try { await F.updateDoc(F.doc(db, 'teams', id), { members: F.arrayRemove(uid) }); } catch {}
    throw err('dead-code');
  }
  if (old) { // leave my previous pair
    try { await F.deleteDoc(F.doc(db, 'teams', old, 'members', uid)); } catch {}
    try { await F.updateDoc(F.doc(db, 'teams', old), { members: F.arrayRemove(uid) }); } catch {}
  }
  await F.setDoc(F.doc(db, 'users', uid), { teamId: id }, { merge: true });
  teamId = id;
  setLocal({ teamId, code: t.data().code || code, lastPublished: null });
  return { teamId, code };
}

// The pair itself: who is in it right now (cb gets an array of uids).
export function watchTeam(cb, onError) {
  if (!teamId) return () => {};
  return F.onSnapshot(F.doc(db, 'teams', teamId), snap => {
    if (!snap.exists()) return cb([]);
    const d = snap.data();
    if (d.code) setLocal({ code: d.code });
    cb(d.members || []);
  }, e => {
    // removed from the pair by the other person: reading it is no longer allowed
    if (e.code === 'permission-denied') { forgetTeam().then(() => cb(null)); return; }
    if (onError) onError(e);
  });
}

export async function leaveTeam() {
  if (!teamId) return;
  try { await F.deleteDoc(F.doc(db, 'teams', teamId, 'members', uid)); } catch {}
  try { await F.updateDoc(F.doc(db, 'teams', teamId), { members: F.arrayRemove(uid) }); } catch {}
  await forgetTeam();
}

// remove someone else (for example an old phone that no longer exists)
export async function removeMember(otherUid) {
  if (!teamId) return;
  await F.updateDoc(F.doc(db, 'teams', teamId), { members: F.arrayRemove(otherUid) });
  try { await F.deleteDoc(F.doc(db, 'teams', teamId, 'members', otherUid)); } catch {}
}

// Writes my progress summary. Skips the write when nothing changed since last time.
export async function publish(summary) {
  if (!teamId) return false;
  const json = JSON.stringify(summary);
  if (local().lastPublished === json) return false;
  await F.setDoc(F.doc(db, 'teams', teamId, 'members', uid), { ...summary, updatedAt: F.serverTimestamp() });
  setLocal({ lastPublished: json });
  return true;
}

export function watchMembers(cb, onError) {
  if (!teamId) return () => {};
  return F.onSnapshot(F.collection(db, 'teams', teamId, 'members'), snap => {
    cb(snap.docs.map(d => {
      const x = d.data({ serverTimestamps: 'estimate' });
      return { uid: d.id, me: d.id === uid, ...x, updatedAt: x.updatedAt ? x.updatedAt.toMillis() : null };
    }));
  }, onError);
}

// nudges sent to me that I have not dismissed yet
export function watchInbox(cb, onError) {
  if (!teamId) return () => {};
  const q = F.query(F.collection(db, 'teams', teamId, 'nudges'), F.where('to', '==', uid), F.where('seen', '==', false));
  return F.onSnapshot(q, snap => {
    cb(snap.docs.map(d => {
      const x = d.data({ serverTimestamps: 'estimate' });
      return { id: d.id, ...x, at: x.at ? x.at.toMillis() : Date.now() };
    }).sort((a, b) => a.at - b.at));
  }, onError);
}

export async function sendNudge(to, kind, text) {
  if (!teamId) return;
  const data = { from: uid, to, kind, at: F.serverTimestamp(), seen: false };
  if (text) data.text = String(text).slice(0, 140);
  await F.setDoc(F.doc(F.collection(db, 'teams', teamId, 'nudges')), data);
}

export async function markSeen(id) {
  await F.updateDoc(F.doc(db, 'teams', teamId, 'nudges', id), { seen: true });
}

// Call right after Notification.requestPermission() returned 'granted'.
export async function enablePush(vapidKey) {
  if (!(await F.messagingSupported())) return { ok: false, reason: 'unsupported' };
  if (Notification.permission !== 'granted') return { ok: false, reason: 'denied' };
  messaging = messaging || F.getMessaging();
  const reg = await navigator.serviceWorker.ready;
  const token = await F.getToken(messaging, { vapidKey, serviceWorkerRegistration: reg });
  if (!token) return { ok: false, reason: 'no-token' };
  await F.setDoc(F.doc(db, 'users', uid), { tokens: F.arrayUnion(token) }, { merge: true });
  setLocal({ pushToken: token });
  return { ok: true };
}
export const pushEnabled = () => !!local().pushToken && typeof Notification !== 'undefined' && Notification.permission === 'granted';

// ---------- rewards: "do N workouts by <date> → prize" ----------
// teams/{teamId}/rewards/{id} { from, to, prize, amount?, count, start, until (YYYY-MM-DD),
//   status: 'active' → 'done' (set by the person doing the workouts) → 'paid' (set by the giver) | 'cancelled' }
export function watchRewards(cb, onError) {
  if (!teamId) return () => {};
  return F.onSnapshot(F.collection(db, 'teams', teamId, 'rewards'), snap => {
    cb(snap.docs.map(d => {
      const x = d.data({ serverTimestamps: 'estimate' });
      const ms = v => (v && v.toMillis ? v.toMillis() : null);
      return { id: d.id, ...x, createdAt: ms(x.createdAt), doneAt: ms(x.doneAt), paidAt: ms(x.paidAt) };
    }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
  }, onError);
}

export async function createReward({ to, prize, amount, count, start, until }) {
  const data = { from: uid, to, prize: String(prize).slice(0, 80), count, start, until, status: 'active', createdAt: F.serverTimestamp() };
  if (amount > 0) data.amount = amount;
  await F.setDoc(F.doc(F.collection(db, 'teams', teamId, 'rewards')), data);
}

export async function setRewardStatus(id, status) {
  const patch = { status };
  if (status === 'done') patch.doneAt = F.serverTimestamp();
  if (status === 'paid') patch.paidAt = F.serverTimestamp();
  await F.updateDoc(F.doc(db, 'teams', teamId, 'rewards', id), patch);
}

export async function deleteReward(id) {
  await F.deleteDoc(F.doc(db, 'teams', teamId, 'rewards', id));
}
