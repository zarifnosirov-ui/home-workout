// Cloud Functions: turn events in Firestore into push notifications on the partner's phone.
//  - a nudge or cheer is created  → push to the person it was sent to
//  - someone saves a workout       → push to the others in the pair ("Zarif finished a workout")
//  - a prize is promised / the task is done / the prize is handed over → push to the other side
// Deploy with: firebase deploy --only functions   (needs the Blaze plan; this usage stays inside the free quota)
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const admin = require('firebase-admin');

admin.initializeApp();
// Firestore triggers must run in the database's region. Create the database in nam5 (United States)
// as SETUP.md says, or change this to match your database location.
setGlobalOptions({ region: 'us-central1', maxInstances: 3 });
const db = admin.firestore();

const T = {
  ru: {
    partner: 'Партнёр',
    nudgeTitle: n => `${n} толкает тебя на тренировку 👊`,
    nudgeBody: 'Пора тренироваться! Ты сможешь 💪',
    cheerTitle: n => `${n} хвалит тебя 👏`,
    cheerBody: 'Так держать!',
    doneTitle: (n, g) => `${n} ${g === 'f' ? 'закончила' : 'закончил'} тренировку 💪`,
    doneBody: (title, min) => `${title}${min ? ` · ${min} мин` : ''}. Похвали или присоединяйся!`,
    somoni: 'сомони',
    workouts: n => `${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}`,
    by: d => `до ${d}`,
    rwNewTitle: n => `🎁 ${n} обещает тебе приз`,
    rwDoneTitle: (n, g) => `🎉 ${n} ${g === 'f' ? 'выполнила' : 'выполнил'} задание!`,
    rwDoneBody: p => `Пора вручить приз: ${p}`,
    rwPaidTitle: (n, g) => `❤️ ${n} ${g === 'f' ? 'вручила' : 'вручил'} приз`,
  },
  en: {
    partner: 'Your partner',
    nudgeTitle: n => `${n} nudged you to train 👊`,
    nudgeBody: 'Time to train! You can do it 💪',
    cheerTitle: n => `${n} cheered you 👏`,
    cheerBody: 'Keep it up!',
    doneTitle: n => `${n} finished a workout 💪`,
    doneBody: (title, min) => `${title}${min ? ` · ${min} min` : ''}. Send a cheer or join in!`,
    somoni: 'somoni',
    workouts: n => `${n} workout${n === 1 ? '' : 's'}`,
    by: d => `by ${d}`,
    rwNewTitle: n => `🎁 ${n} offers you a prize`,
    rwDoneTitle: n => `🎉 ${n} completed the task!`,
    rwDoneBody: p => `Time to hand over the prize: ${p}`,
    rwPaidTitle: n => `❤️ ${n} handed over the prize`,
  },
};
function plural(n, a, b, c) { const m = n % 100, m1 = n % 10; if (m > 10 && m < 20) return c; if (m1 > 1 && m1 < 5) return b; if (m1 === 1) return a; return c; }
const pick = (v, lang) => (v && typeof v === 'object') ? (v[lang] || v.ru || v.en || '') : (v || '');

async function member(teamId, uid) {
  const s = await db.doc(`teams/${teamId}/members/${uid}`).get();
  return s.exists ? s.data() : {};
}

// Sends a notification to every phone of one person; forgets tokens of uninstalled apps.
async function pushTo(uid, { title, body, tag }) {
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  const tokens = (snap.exists && snap.data().tokens) || [];
  if (!tokens.length) return 0;
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title, body, tag },
    webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) } },
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(tokens[i]);
    else if (r.error) logger.warn('push failed', code);
  });
  if (dead.length) await ref.update({ tokens: admin.firestore.FieldValue.arrayRemove(...dead) });
  return res.successCount;
}

exports.onNudge = onDocumentCreated('teams/{teamId}/nudges/{id}', async event => {
  const n = event.data && event.data.data();
  if (!n || !n.to || !n.from) return;
  const { teamId } = event.params;
  const [from, to] = await Promise.all([member(teamId, n.from), member(teamId, n.to)]);
  const lang = to.lang === 'en' ? 'en' : 'ru';
  const t = T[lang];
  const name = from.name || t.partner;
  const cheer = n.kind === 'cheer';
  await pushTo(n.to, {
    title: cheer ? t.cheerTitle(name) : t.nudgeTitle(name),
    body: n.text || (cheer ? t.cheerBody : t.nudgeBody),
    tag: cheer ? 'cheer' : 'nudge',
  });
});

exports.onWorkoutSaved = onDocumentWritten('teams/{teamId}/members/{uid}', async event => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  // only a NEW workout: not the first summary after pairing, not deletes, not other changes
  if (!before || !after || !after.lastWorkout) return;
  if (before.lastWorkout && before.lastWorkout.date === after.lastWorkout.date) return;
  const at = Date.parse(after.lastWorkout.date);
  if (!at || Date.now() - at > 3 * 3600 * 1000) return; // an old workout restored from a backup
  const { teamId, uid } = event.params;
  const team = await db.doc(`teams/${teamId}`).get();
  const others = ((team.exists && team.data().members) || []).filter(m => m !== uid);
  await Promise.all(others.map(async other => {
    const o = await member(teamId, other);
    const lang = o.lang === 'en' ? 'en' : 'ru';
    const t = T[lang];
    await pushTo(other, {
      title: t.doneTitle(after.name || t.partner, after.gender),
      body: t.doneBody(pick(after.lastWorkout.title, lang), after.lastWorkout.min),
      tag: 'done-' + uid,
    });
  }));
});

exports.onReward = onDocumentWritten('teams/{teamId}/rewards/{id}', async event => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const r = event.data.after.exists ? event.data.after.data() : null;
  if (!r) return;
  const { teamId } = event.params;
  const [from, to] = await Promise.all([member(teamId, r.from), member(teamId, r.to)]);
  const prize = lang => [r.amount ? `${r.amount} ${T[lang].somoni}` : null, r.prize && r.prize !== '💰' ? r.prize : null].filter(Boolean).join(' + ') || '🎁';
  const date = r.until ? r.until.slice(8, 10) + '.' + r.until.slice(5, 7) : '';
  if (!before && r.status === 'active') {
    const lang = to.lang === 'en' ? 'en' : 'ru', t = T[lang];
    await pushTo(r.to, { title: t.rwNewTitle(from.name || t.partner), body: `${prize(lang)} — ${t.workouts(r.count)} ${t.by(date)}`, tag: 'reward-' + event.params.id });
  } else if (before && before.status === 'active' && r.status === 'done') {
    const lang = from.lang === 'en' ? 'en' : 'ru', t = T[lang];
    await pushTo(r.from, { title: t.rwDoneTitle(to.name || t.partner, to.gender), body: t.rwDoneBody(prize(lang)), tag: 'reward-' + event.params.id });
  } else if (before && before.status === 'done' && r.status === 'paid') {
    const lang = to.lang === 'en' ? 'en' : 'ru', t = T[lang];
    await pushTo(r.to, { title: t.rwPaidTitle(from.name || t.partner, from.gender), body: prize(lang), tag: 'reward-' + event.params.id });
  }
});
