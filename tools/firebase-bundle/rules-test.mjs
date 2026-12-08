// Checks firestore.rules against the local emulator. Run: firebase emulators:start --project demo-hw --only auth,firestore
// then: node rules-test.mjs
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, collection, writeBatch, deleteDoc, serverTimestamp, arrayUnion, arrayRemove, query, where } from 'firebase/firestore';

let n = 0, failed = 0;
async function user() {
  const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-hw', appId: 'x' }, 'u' + (n++));
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const { user } = await signInAnonymously(auth);
  return { app, db, uid: user.uid };
}
async function expect(name, allowed, fn) {
  let ok;
  try { await fn(); ok = true; } catch (e) { ok = false; if (e.code !== 'permission-denied') console.log('   (', e.code, e.message.slice(0, 80), ')'); }
  const pass = ok === allowed;
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${allowed ? 'allow' : 'deny '}  ${name}`);
}

const A = await user(), B = await user(), X = await user();
const teamRef = doc(collection(A.db, 'teams')); const T = teamRef.id; const CODE = 'QWE234';
await expect('A creates a team + invite', true, async () => {
  const b = writeBatch(A.db);
  b.set(teamRef, { members: [A.uid], code: CODE, createdAt: serverTimestamp() });
  b.set(doc(A.db, 'invites', CODE), { teamId: T, createdBy: A.uid, createdAt: serverTimestamp() });
  b.set(doc(A.db, 'users', A.uid), { teamId: T }, { merge: true });
  await b.commit();
});
await expect('X cannot create an invite for a team it is not in', false, () => setDoc(doc(X.db, 'invites', 'ZZZ222'), { teamId: T, createdBy: X.uid, createdAt: serverTimestamp() }));
await expect('X cannot list invites', false, () => getDocs(collection(X.db, 'invites')));
await expect('B reads the invite by code', true, () => getDoc(doc(B.db, 'invites', CODE)));
await expect('X cannot read the team before joining', false, () => getDoc(doc(X.db, 'teams', T)));
await expect('X cannot add someone else to the team', false, () => updateDoc(doc(X.db, 'teams', T), { members: arrayUnion('someone-else') }));
await expect('X cannot replace the member list', false, () => updateDoc(doc(X.db, 'teams', T), { members: [X.uid] }));
await expect('B joins with the code', true, () => updateDoc(doc(B.db, 'teams', T), { members: arrayUnion(B.uid) }));
await expect('B cannot change the team code', false, () => updateDoc(doc(B.db, 'teams', T), { code: 'AAAAAA' }));
await expect('A writes own summary', true, () => setDoc(doc(A.db, 'teams', T, 'members', A.uid), { name: 'A', days: {} }));
await expect('B writes own summary', true, () => setDoc(doc(B.db, 'teams', T, 'members', B.uid), { name: 'B', days: {} }));
await expect("B cannot overwrite A's summary", false, () => setDoc(doc(B.db, 'teams', T, 'members', A.uid), { name: 'hacked' }));
await expect("B reads A's summary", true, () => getDoc(doc(B.db, 'teams', T, 'members', A.uid)));
await expect('X cannot read summaries', false, () => getDocs(collection(X.db, 'teams', T, 'members')));
await expect('X cannot read A private doc', false, () => getDoc(doc(X.db, 'users', A.uid)));
await expect('B nudges A', true, () => setDoc(doc(collection(B.db, 'teams', T, 'nudges')), { from: B.uid, to: A.uid, kind: 'nudge', at: serverTimestamp(), seen: false, text: 'go' }));
await expect('B cannot send a nudge pretending to be A', false, () => setDoc(doc(collection(B.db, 'teams', T, 'nudges')), { from: A.uid, to: B.uid, kind: 'nudge', at: serverTimestamp(), seen: false }));
await expect('X cannot nudge into the team', false, () => setDoc(doc(collection(X.db, 'teams', T, 'nudges')), { from: X.uid, to: A.uid, kind: 'nudge', at: serverTimestamp(), seen: false }));
await expect('B cannot nudge someone outside the team', false, () => setDoc(doc(collection(B.db, 'teams', T, 'nudges')), { from: B.uid, to: X.uid, kind: 'nudge', at: serverTimestamp(), seen: false }));
await expect('B cannot send an over-long message', false, () => setDoc(doc(collection(B.db, 'teams', T, 'nudges')), { from: B.uid, to: A.uid, kind: 'nudge', at: serverTimestamp(), seen: false, text: 'x'.repeat(200) }));
await expect('A reads own inbox', true, () => getDocs(query(collection(A.db, 'teams', T, 'nudges'), where('to', '==', A.uid), where('seen', '==', false))));
await expect("X cannot read A's inbox", false, () => getDocs(query(collection(X.db, 'teams', T, 'nudges'), where('to', '==', A.uid))));
const inbox = await getDocs(query(collection(A.db, 'teams', T, 'nudges'), where('to', '==', A.uid), where('seen', '==', false)));
await expect('A marks the nudge seen', true, () => updateDoc(inbox.docs[0].ref, { seen: true }));
await expect('A cannot change the nudge text', false, () => updateDoc(inbox.docs[0].ref, { text: 'changed' }));
await expect('A saves a push token', true, () => setDoc(doc(A.db, 'users', A.uid), { tokens: arrayUnion('tok') }, { merge: true }));
const RW = () => collection(A.db, 'teams', T, 'rewards');
const rw = (o = {}) => ({ from: A.uid, to: B.uid, prize: 'Кино', amount: 100, count: 3, start: '2026-12-01', until: '2026-12-07', status: 'active', createdAt: serverTimestamp(), ...o });
const r1 = doc(RW());
await expect('A promises B a prize', true, () => setDoc(r1, rw()));
await expect('A cannot promise a prize to self', false, () => setDoc(doc(RW()), rw({ to: A.uid })));
await expect('A cannot promise to an outsider', false, () => setDoc(doc(RW()), rw({ to: X.uid })));
await expect('B cannot create a prize pretending to be A', false, () => setDoc(doc(collection(B.db, 'teams', T, 'rewards')), rw({ from: A.uid, to: A.uid })));
await expect('A cannot create an already-done prize', false, () => setDoc(doc(RW()), rw({ status: 'done' })));
await expect('A cannot set count 0', false, () => setDoc(doc(RW()), rw({ count: 0 })));
await expect('A cannot set until < start', false, () => setDoc(doc(RW()), rw({ until: '2026-11-01' })));
await expect('A cannot add extra fields', false, () => setDoc(doc(RW()), rw({ hack: 1 })));
await expect('X cannot read prizes', false, () => getDocs(collection(X.db, 'teams', T, 'rewards')));
await expect('B reads prizes', true, () => getDocs(collection(B.db, 'teams', T, 'rewards')));
await expect('A (giver) cannot mark it done', false, () => updateDoc(r1, { status: 'done', doneAt: serverTimestamp() }));
await expect('B cannot mark it paid before done', false, () => updateDoc(doc(B.db, 'teams', T, 'rewards', r1.id), { status: 'paid', paidAt: serverTimestamp() }));
await expect('B cannot raise the amount', false, () => updateDoc(doc(B.db, 'teams', T, 'rewards', r1.id), { amount: 99999 }));
await expect('B (recipient) marks it done', true, () => updateDoc(doc(B.db, 'teams', T, 'rewards', r1.id), { status: 'done', doneAt: serverTimestamp() }));
await expect('A cannot delete a done prize', false, () => deleteDoc(r1));
await expect('B cannot mark it paid', false, () => updateDoc(doc(B.db, 'teams', T, 'rewards', r1.id), { status: 'paid', paidAt: serverTimestamp() }));
await expect('A marks it paid', true, () => updateDoc(r1, { status: 'paid', paidAt: serverTimestamp() }));
await expect('B cannot delete A prize', false, () => deleteDoc(doc(B.db, 'teams', T, 'rewards', r1.id)));
await expect('A deletes a paid prize', true, () => deleteDoc(r1));
const r2 = doc(RW()); const { amount: _a, ...noAmount } = rw(); await setDoc(r2, noAmount);
await expect('A cancels an active prize', true, () => updateDoc(r2, { status: 'cancelled' }));
await expect('B leaves the team', true, () => updateDoc(doc(B.db, 'teams', T), { members: arrayRemove(B.uid) }));
await expect('B can no longer read summaries', false, () => getDoc(doc(B.db, 'teams', T, 'members', A.uid)));
for (const u of [A, B, X]) await deleteApp(u.app);
console.log(failed ? `${failed} FAILED` : 'all rules checks passed');
process.exit(failed ? 1 : 0);
