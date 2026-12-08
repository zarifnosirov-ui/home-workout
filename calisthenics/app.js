'use strict';
const P = window.PROGRAM;
const HWP = window.HW;
if (!HWP.profile || HWP.profile.program !== 'calisthenics') throw new Error('redirecting to the start screen / other program');
const $app = document.getElementById('app');
const $tabs = document.getElementById('tabs');

// ---------- language ----------
const RU = HWP.lang === 'ru';
const t = (en, ru) => (RU ? ru : en);           // t('English', 'Русский')
const L = v => (v && typeof v === 'object') ? (v[HWP.lang] || v.en) : v; // program text { en, ru }
const LOCALE = RU ? 'ru-RU' : undefined;
const pl = (n, en1, enN, ru1, ru2, ru5) => (RU ? HWP.plural(n, ru1, ru2, ru5) : HWP.plural(n, en1, enN));
const KEGEL = HWP.profile.kegel !== false; // Kegel part can be switched off in Settings

let DATA = null;
let tab = 'home';
let player = null; // active workout or kegel session
let timerHandle = null;

// ---------- utils ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).replace(/[^A-Za-z0-9_-]/g, '');
const dayKey = d => new Date(d).toLocaleDateString('en-CA'); // YYYY-MM-DD local
const today = () => dayKey(new Date());
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
const fmtDate = d => new Date(d).toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' });
const shortDate = d => new Date(d).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
const unitLabel = l => (l.unit === 'sec' ? t('s', ' с') : t(' reps', ' повт.')) + (l.side ? t(' / side', ' / сторона') : '');
const level = trackId => P.tracks[trackId].levels[DATA.levels[trackId]];

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

// ---------- sound / haptics ----------
let audioCtx = null;
function beep(freq = 880, ms = 150) {
  if (!DATA?.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + ms / 1000);
  } catch {}
}
function buzz(pattern) { if (DATA?.settings.vibrate && navigator.vibrate) navigator.vibrate(pattern); }

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request('screen');
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}

// ---------- storage: everything lives on this device ----------
const STORE_KEY = 'hw_data';

function emptyData() {
  return {
    version: 1, createdAt: new Date().toISOString(), lastBackup: null,
    levels: null, kegelLevel: 0,
    settings: { restSeconds: 75, sound: true, vibrate: true },
    workouts: [], kegel: [], body: [],
  };
}

function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(DATA)); }
  catch (e) { toast(t('Could not save: ', 'Не удалось сохранить: ') + e.message); }
  HWP.team.publish(); // share the updated summary with the partner (if paired)
}
const saveState = persist;

function load() {
  try { DATA = JSON.parse(localStorage.getItem(STORE_KEY)); } catch {}
  DATA = { ...emptyData(), ...(DATA || {}) };
  if (!DATA.levels) DATA.levels = {};
  for (const [k, tr] of Object.entries(P.tracks)) if (DATA.levels[k] == null) DATA.levels[k] = tr.start;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(DATA)); } catch {}
  // ask the browser not to clear our data when the phone is low on space
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  $tabs.hidden = false;
  render();
}

// Backup = a JSON file you save to iCloud Drive / Files / Google Drive, or AirDrop to your laptop.
async function backup() {
  const name = `workout-backup-${today()}.json`;
  const file = new File([JSON.stringify(DATA, null, 2)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: t('Workout backup', 'Резервная копия тренировок') }); }
    catch (e) { if (e.name === 'AbortError') return; toast(t('Backup failed: ', 'Не получилось: ') + e.message); return; }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  DATA.lastBackup = new Date().toISOString();
  persist();
  toast(t('Backup saved', 'Копия сохранена'));
  render();
}

function restore(file) {
  file.text().then(text => {
    const b = JSON.parse(text);
    if (!Array.isArray(b.workouts) || !Array.isArray(b.kegel)) throw new Error(t('Not a workout backup file', 'Это не файл резервной копии'));
    if (!confirm(t(`Replace ALL current data with this backup (${b.workouts.length} workouts, ${b.kegel.length} Kegel sessions)?`,
      `Заменить ВСЕ текущие данные этой копией (${b.workouts.length} тренировок, ${b.kegel.length} сессий Кегеля)?`))) return;
    DATA = { ...emptyData(), ...b };
    persist();
    toast(t('Backup restored', 'Копия восстановлена'));
    load();
  }).catch(err => toast(t('Restore failed: ', 'Не получилось восстановить: ') + err.message));
}

const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// tab labels in the chosen language; the Kegel tab only when Kegel is on
const TAB_LABEL = { home: t('Today', 'Сегодня'), kegel: t('Kegel', 'Кегель'), progress: t('Progress', 'Прогресс'), together: HWP.team.label(), settings: t('Settings', 'Настройки') };
for (const b of $tabs.querySelectorAll('button')) {
  b.querySelector('em').textContent = TAB_LABEL[b.dataset.tab];
  if (b.dataset.tab === 'kegel' && !KEGEL) b.remove();
}

$tabs.addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  if (player && !confirm(t('Leave the current session? Progress in this session will be lost.', 'Выйти из текущей сессии? Её прогресс не сохранится.'))) return;
  stopPlayer();
  tab = b.dataset.tab;
  render();
});

function render() {
  for (const b of $tabs.querySelectorAll('button')) b.classList.toggle('active', b.dataset.tab === tab && !player);
  if (player) return player.render();
  ({ home: renderHome, kegel: renderKegelHome, progress: renderProgress, together: renderTogether, settings: renderSettings })[tab]();
  window.scrollTo(0, 0);
}

// ---------- schedule ----------
function lastWorkout() { return DATA.workouts[DATA.workouts.length - 1]; }
function nextWorkoutType() { const l = lastWorkout(); return l ? (l.type === 'A' ? 'B' : 'A') : 'A'; }
function daysUntilDue() {
  const l = lastWorkout();
  if (!l) return 0;
  return 2 - daysBetween(dayKey(l.date), today());
}
function kegelDoneToday() { return DATA.kegel.some(k => dayKey(k.date) === today()); }
function kegelStreak() {
  const days = new Set(DATA.kegel.map(k => dayKey(k.date)));
  let n = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not done yet doesn't break the streak
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function workoutsLast7() {
  return DATA.workouts.filter(w => daysBetween(dayKey(w.date), today()) < 7).length;
}
function sessionsAtKegelLevel() { return DATA.kegel.filter(k => k.level === DATA.kegelLevel).length; }

// workouts in a row with no more than 2 rest days between them (the plan is every other day)
function workoutStreak() {
  const days = [...new Set(DATA.workouts.map(w => dayKey(w.date)))].sort();
  if (!days.length || daysBetween(days[days.length - 1], today()) > 3) return 0;
  let n = 1;
  for (let i = days.length - 1; i > 0 && daysBetween(days[i - 1], days[i]) <= 3; i--) n++;
  return n;
}

// What the partner sees in the Together tab. Only a summary, never body weight.
function summary() {
  const days = {};
  const from = new Date(); from.setDate(from.getDate() - 34);
  const fromKey = dayKey(from);
  for (const w of DATA.workouts) {
    const k = dayKey(w.date); if (k < fromKey) continue;
    const d = days[k] = days[k] || {};
    d.w = (d.w || 0) + Math.max(1, Math.round((w.durationSec || 60) / 60));
    d.t = P.workouts[w.type]?.name || null;
  }
  if (KEGEL) for (const s of DATA.kegel) {
    const k = dayKey(s.date); if (k < fromKey) continue;
    const d = days[k] = days[k] || {};
    d.k = (d.k || 0) + 1;
  }
  const monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const lw = lastWorkout();
  return {
    days,
    today: { planned: daysUntilDue() <= 0 ? 'workout' : 'rest', title: P.workouts[nextWorkoutType()].name },
    streak: KEGEL ? Math.max(kegelStreak(), workoutStreak()) : workoutStreak(),
    streakUnit: KEGEL && kegelStreak() >= workoutStreak() ? 'days' : 'workouts',
    weekWorkouts: DATA.workouts.filter(w => dayKey(w.date) >= dayKey(monday)).length,
    weekGoal: 3,
    totalWorkouts: DATA.workouts.length,
    lastWorkout: lw ? { date: lw.date, title: P.workouts[lw.type]?.name || null, min: Math.round((lw.durationSec || 0) / 60) } : null,
  };
}

// ---------- HOME ----------
function notices() {
  let out = '';
  let hidden = false;
  try { hidden = localStorage.getItem('hw_hide_install') === '1'; } catch {}
  if (!isInstalled() && !hidden) {
    const how = isIOS()
      ? t('In Safari, tap the <b>Share</b> button <b>⎙</b>, then <b>Add to Home Screen</b>.', 'В Safari нажмите <b>Поделиться</b> <b>⎙</b>, затем <b>На экран «Домой»</b>.')
      : t('In Chrome, tap <b>⋮</b> then <b>Add to Home screen</b> / <b>Install app</b>.', 'В Chrome нажмите <b>⋮</b>, затем <b>Добавить на главный экран</b> / <b>Установить приложение</b>.');
    out += `<div class="card stack"><h3 style="margin:0">📲 ${t('Put this on your home screen', 'Добавьте на главный экран')}</h3>
      <p class="small" style="margin:0">${how} ${t('It then opens like a normal app, full screen, and works offline.', 'Тогда приложение откроется как обычное, на весь экран, и будет работать без интернета.')}</p>
      <button class="ghost small" id="ninst" style="align-self:flex-start;padding:0;min-height:auto">${t('Got it, hide this', 'Понятно, скрыть')}</button></div>`;
  }
  const entries = DATA.workouts.length + DATA.kegel.length;
  const since = DATA.lastBackup ? daysBetween(dayKey(DATA.lastBackup), today()) : Infinity;
  if (entries >= 3 && since >= 7) {
    out += `<div class="card stack"><h3 style="margin:0">💾 ${t('Time for a backup', 'Пора сделать резервную копию')}</h3>
      <p class="small muted" style="margin:0">${DATA.lastBackup ? t(`Last one was ${since} days ago.`, `Последняя была ${since} ${HWP.plural(since, 'день', 'дня', 'дней')} назад.`) : t("You haven't saved one yet.", 'Вы ещё ни разу её не сохраняли.')} ${t('Your data only lives on this phone — save a copy to iCloud Drive / Files.', 'Данные хранятся только на этом телефоне — сохраните копию в iCloud Drive / Файлы.')}</p>
      <button id="nbak">${t('Save backup', 'Сохранить копию')}</button></div>`;
  }
  return out;
}

function renderHome() {
  const type = nextWorkoutType();
  const w = P.workouts[type];
  const due = daysUntilDue();
  const last = lastWorkout();
  const doneToday = !!last && dayKey(last.date) === today();
  const kDone = KEGEL && kegelDoneToday();
  const kl = P.kegel.levels[DATA.kegelLevel];
  const hour = new Date().getHours();
  const greet = hour < 12 ? t('Good morning', 'Доброе утро') : hour < 18 ? t('Good afternoon', 'Добрый день') : t('Good evening', 'Добрый вечер');
  const name = HWP.profile.name ? ', ' + esc(HWP.profile.name) : '';
  const dateText = new Date().toLocaleDateString(LOCALE, { weekday: 'short', month: 'long', day: 'numeric' });
  // one clear status line instead of "overdue" warnings
  const status = doneToday ? t('Done today ✓', 'Сегодня уже сделано ✓')
    : due > 0 ? t(`Rest day · next workout in ${due} day${due > 1 ? 's' : ''}`, `День отдыха · следующая через ${due} ${HWP.plural(due, 'день', 'дня', 'дней')}`)
    : `${t('Today', 'Сегодня')} · ${dateText}`;
  const resting = doneToday || due > 0;
  // this week, Monday to Sunday
  const d = new Date(), ws = new Date(d); ws.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const doneDays = new Set(DATA.workouts.map(x => dayKey(x.date)));
  let week = '', weekCount = 0;
  for (let i = 0; i < 7; i++) {
    const x = new Date(ws); x.setDate(ws.getDate() + i); const k = dayKey(x);
    if (doneDays.has(k)) weekCount++;
    week += `<div class="day${doneDays.has(k) ? ' done' : ''}${k === today() ? ' today' : ''}"><span>${x.toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '')}</span><b>${x.getDate()}</b><span class="dot"></span></div>`;
  }

  $app.innerHTML = `
    <h1>${greet}${name}</h1>

    <div class="card hero stack">
      <span class="eyebrow">${status}</span>
      <h2 class="hero-title">${esc(L(w.name))}</h2>
      <p class="muted" style="margin:0">${esc(L(w.focus))}</p>
      <div class="meta"><span>~35 ${t('min', 'мин')}</span><span>${w.tracks.length} ${t('exercises', HWP.plural(w.tracks.length, 'упражнение', 'упражнения', 'упражнений'))}</span><span>${t('warm-up included', 'с разминкой')}</span></div>
      <button class="${resting ? '' : 'primary '}block big" id="start">${resting ? t('Start anyway', 'Всё равно начать') : '▶ ' + t('Start workout', 'Начать тренировку')}</button>
      ${resting ? `<p class="small muted center" style="margin:0">${t('Muscle is built on rest days. A walk or stretching is perfect today.', 'Мышцы растут в дни отдыха. Сегодня идеально подойдёт прогулка или растяжка.')}</p>` : ''}
      <details class="what"><summary>${t("What's in it", 'Что в тренировке')}</summary>
        <ul class="list">
          ${w.tracks.map(tk => { const l = level(tk); return `<li class="row spread"><span>${esc(L(l.name))}</span><span class="muted small">${l.sets}×${l.min}–${l.max}${unitLabel(l)}</span></li>`; }).join('')}
        </ul>
      </details>
    </div>

    ${KEGEL ? `<div class="card kegel row spread">
      <div><h3 style="margin:0">${t('Kegel', 'Кегель')} ${kDone ? '✓' : ''}</h3><p class="muted small" style="margin:0">${kDone ? t('Done today', 'Сегодня сделано') : `~${Math.round(kegelSessionSeconds() / 60)} ${t('min', 'мин')} · ${esc(L(kl.name))}`}</p></div>
      <button class="kegel-btn" id="kegel">${kDone ? t('Again', 'Ещё раз') : t('Start', 'Начать')}</button>
    </div>` : ''}

    <section class="stack">
      <div class="row spread"><h2 style="margin:0">${t('This week', 'Эта неделя')}</h2><span class="tag good">${weekCount} ${t('of', 'из')} 3</span></div>
      <div class="week">${week}</div>
    </section>

    <div class="stats">
      <div class="stat"><b>${DATA.workouts.length}</b><span>${t('workouts total', 'тренировок всего')}</span></div>
      <div class="stat"><b>${workoutStreak()}</b><span>${t('workouts in a row', 'тренировок подряд')}</span></div>
    </div>
    ${notices()}`;
  document.getElementById('start').onclick = () => startWorkout(type);
  const bak = document.getElementById('nbak');
  if (bak) bak.onclick = backup;
  const hide = document.getElementById('ninst');
  if (hide) hide.onclick = () => { try { localStorage.setItem('hw_hide_install', '1'); } catch {} render(); };
  const kb = document.getElementById('kegel');
  if (kb) kb.onclick = () => startKegel(null);
}

// ---------- WORKOUT PLAYER ----------
function lastSetsFor(trackId, lvl) {
  for (let i = DATA.workouts.length - 1; i >= 0; i--) {
    const ex = DATA.workouts[i].exercises.find(e => e.track === trackId && e.level === lvl);
    if (ex) return ex.sets;
  }
  return null;
}

function startWorkout(type) {
  const w = P.workouts[type];
  const p = player = {
    kind: 'workout', type, started: Date.now(),
    phase: 'warmup', idx: 0, // warmup/cooldown item index, or exercise index
    set: 0, remaining: P.warmup[0].sec, paused: false,
    exercises: w.tracks.map(tk => ({ track: tk, level: DATA.levels[tk], sets: [] })),
    value: 0, holding: false,
    render: renderWorkout,
  };
  prefill(p);
  keepAwake(true);
  beep(660);
  startTicker();
  render();
}

function prefill(p) {
  const ex = p.exercises[p.idx];
  if (!ex) return;
  const l = P.tracks[ex.track].levels[ex.level];
  const last = lastSetsFor(ex.track, ex.level);
  p.value = last?.[p.set] ?? (l.unit === 'sec' ? 0 : l.min);
  p.holding = false;
}

let lastTickAt = 0;
function startTicker() {
  clearInterval(timerHandle);
  lastTickAt = Date.now();
  timerHandle = setInterval(() => {
    // count real elapsed seconds, so timers stay correct if the phone throttles or pauses the app
    const now = Date.now();
    const n = Math.min(600, Math.max(1, Math.round((now - lastTickAt) / 1000)));
    lastTickAt = now;
    for (let i = 0; i < n && player && timerHandle; i++) tick();
  }, 1000);
}

function stopPlayer() {
  clearInterval(timerHandle);
  timerHandle = null;
  player = null;
  keepAwake(false);
}

function tick() {
  const p = player;
  if (!p || p.paused) return;
  if (p.kind === 'kegel') return kegelTick();
  if (p.phase === 'exercise' && p.holding) { p.value++; return updateValue(); }
  if (!['warmup', 'rest', 'cooldown'].includes(p.phase)) return;
  p.remaining--;
  if (p.remaining <= 3 && p.remaining > 0) beep(660, 80);
  if (p.remaining <= 0) { beep(990, 300); buzz(300); advanceTimed(); }
  else { const el = document.getElementById('t'); if (el) el.textContent = fmtTime(p.remaining); }
}

function advanceTimed() {
  const p = player;
  if (p.phase === 'warmup') {
    p.idx++;
    if (p.idx < P.warmup.length) p.remaining = P.warmup[p.idx].sec;
    else { p.phase = 'exercise'; p.idx = 0; p.set = 0; prefill(p); }
  } else if (p.phase === 'rest') {
    p.phase = 'exercise';
  } else if (p.phase === 'cooldown') {
    p.idx++;
    if (p.idx < P.cooldown.length) p.remaining = P.cooldown[p.idx].sec;
    else p.phase = 'summary';
  }
  render();
}

function logSet() {
  const p = player;
  const ex = p.exercises[p.idx];
  const l = P.tracks[ex.track].levels[ex.level];
  ex.sets.push(Math.max(0, p.value));
  p.holding = false;
  p.set++;
  if (p.set >= l.sets) { p.idx++; p.set = 0; }
  if (p.idx >= p.exercises.length) { p.phase = 'cooldown'; p.idx = 0; p.remaining = P.cooldown[0].sec; }
  else { p.phase = 'rest'; p.remaining = DATA.settings.restSeconds; prefill(p); }
  beep(770);
  render();
}

function skipExercise() {
  const p = player;
  p.idx++; p.set = 0;
  if (p.idx >= p.exercises.length) { p.phase = 'cooldown'; p.idx = 0; p.remaining = P.cooldown[0].sec; }
  else prefill(p);
  render();
}

function updateValue() {
  const el = document.getElementById('val');
  if (el) el.textContent = player.value;
}

function workoutProgress(p) {
  const totalSets = p.exercises.reduce((n, e) => n + P.tracks[e.track].levels[e.level].sets, 0);
  const done = p.exercises.reduce((n, e) => n + e.sets.length, 0);
  if (p.phase === 'warmup') return 0.1 * p.idx / P.warmup.length;
  if (p.phase === 'cooldown') return 0.9 + 0.1 * p.idx / P.cooldown.length;
  if (p.phase === 'summary') return 1;
  return 0.1 + 0.8 * done / totalSets;
}

function renderWorkout() {
  const p = player;
  const top = `
    <div class="top">
      <button class="ghost" id="quit">✕ ${t('Quit', 'Выйти')}</button>
      <span class="muted small">${esc(L(P.workouts[p.type].name))} · ${fmtTime((Date.now() - p.started) / 1000)}</span>
      <button class="ghost" id="pause">${p.paused ? '▶ ' + t('Resume', 'Дальше') : '❚❚ ' + t('Pause', 'Пауза')}</button>
    </div>
    <div class="progress-bar"><div style="width:${workoutProgress(p) * 100}%"></div></div>`;
  let body = '';

  if (p.phase === 'warmup' || p.phase === 'cooldown') {
    const list = p.phase === 'warmup' ? P.warmup : P.cooldown;
    const item = list[p.idx];
    const next = list[p.idx + 1];
    body = `
      <p class="muted center">${p.phase === 'warmup' ? t('Warm-up', 'Разминка') : t('Cool-down', 'Заминка')} · ${p.idx + 1} ${t('of', 'из')} ${list.length}</p>
      <h1 class="center">${esc(L(item.name))}</h1>
      <div class="timer" id="t">${fmtTime(p.remaining)}</div>
      <p class="muted center">${next ? t('Next: ', 'Далее: ') + esc(L(next.name)) : p.phase === 'warmup' ? t('Next: first exercise', 'Далее: первое упражнение') : t('Last one', 'Последнее')}</p>
      <div class="spacer"></div>
      <div class="row"><button class="block" id="skip">${t('Skip →', 'Пропустить →')}</button>${p.phase === 'warmup' ? `<button class="block ghost" id="skipall">${t('Skip warm-up', 'Без разминки')}</button>` : ''}</div>`;
  } else if (p.phase === 'rest') {
    const ex = p.exercises[p.idx];
    const l = P.tracks[ex.track].levels[ex.level];
    body = `
      <p class="muted center">${t('Rest', 'Отдых')}</p>
      <div class="timer" id="t">${fmtTime(p.remaining)}</div>
      <p class="center">${t('Up next', 'Далее')}: <b>${esc(L(l.name))}</b> — ${t('set', 'подход')} ${p.set + 1} ${t('of', 'из')} ${l.sets}</p>
      <div class="spacer"></div>
      <div class="row"><button class="block" id="plus">+15 ${t('s', 'с')}</button><button class="block primary" id="skip">${t('Start now', 'Начать сейчас')}</button></div>`;
  } else if (p.phase === 'exercise') {
    const ex = p.exercises[p.idx];
    const l = P.tracks[ex.track].levels[ex.level];
    const tk = P.tracks[ex.track];
    const last = lastSetsFor(ex.track, ex.level);
    const isSec = l.unit === 'sec';
    body = `
      <p class="muted small" style="margin:0">${esc(L(tk.title))} · ${t('level', 'уровень')} ${ex.level + 1} ${t('of', 'из')} ${tk.levels.length}</p>
      <h1>${esc(L(l.name))}</h1>
      <p class="muted">${esc(L(l.cue))}</p>
      <p class="center" style="margin:6px 0 0"><b>${t('Set', 'Подход')} ${p.set + 1} ${t('of', 'из')} ${l.sets}</b> · ${t('target', 'цель')} ${l.min}–${l.max}${unitLabel(l)}</p>
      <div class="sets">${Array.from({ length: l.sets }, (_, i) => `<span class="${i < ex.sets.length ? 'done' : ''}">${ex.sets[i] ?? (last?.[i] != null ? `<span class="muted">${last[i]}</span>` : '–')}</span>`).join('')}</div>
      <p class="center small muted" style="margin:0">${last ? t('grey = last time', 'серым — прошлый раз') : ''}</p>
      <div class="counter">
        <button id="minus" aria-label="${t('minus', 'минус')}">−</button>
        <div class="value" id="val">${p.value}</div>
        <button id="plusv" aria-label="${t('plus', 'плюс')}">+</button>
      </div>
      <p class="center muted small" style="margin-top:-12px">${isSec ? t('seconds', 'секунд') : l.side ? t('reps per side', 'повторов на сторону') : t('reps', 'повторов')}</p>
      ${isSec ? `<button class="block big" id="hold">${p.holding ? '■ ' + t('Stop timer', 'Стоп') : '▶ ' + t('Start hold timer', 'Запустить таймер')}</button>` : ''}
      <div class="spacer"></div>
      <button class="primary block big" id="log" style="margin-top:12px">${t('Log set ✓', 'Записать подход ✓')}</button>
      <button class="ghost block" id="skipex">${t('Skip this exercise', 'Пропустить упражнение')}</button>`;
  } else if (p.phase === 'summary') {
    return renderSummary();
  }

  $app.innerHTML = `<div class="player">${top}${body}</div>`;
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('quit', () => { if (confirm(t('Quit workout? It will not be saved.', 'Выйти из тренировки? Она не сохранится.'))) { stopPlayer(); render(); } });
  on('pause', () => { p.paused = !p.paused; render(); });
  on('skip', () => { p.remaining = 0; advanceTimed(); });
  on('skipall', () => { p.idx = P.warmup.length; advanceTimed(); });
  on('plus', () => { p.remaining += 15; document.getElementById('t').textContent = fmtTime(p.remaining); });
  on('minus', () => { p.value = Math.max(0, p.value - 1); updateValue(); });
  on('plusv', () => { p.value++; updateValue(); });
  on('hold', () => {
    if (!p.holding) { p.value = 0; p.holding = true; beep(660); } else { p.holding = false; beep(990); }
    render();
  });
  on('log', logSet);
  on('skipex', skipExercise);
}

function readyToLevelUp(ex) {
  const l = P.tracks[ex.track].levels[ex.level];
  return ex.sets.length >= l.sets && ex.sets.every(v => v >= l.max) && ex.level < P.tracks[ex.track].levels.length - 1;
}

function renderSummary() {
  const p = player;
  const dur = Math.round((Date.now() - p.started) / 1000);
  const done = p.exercises.filter(e => e.sets.length);
  const ups = done.filter(readyToLevelUp);
  clearInterval(timerHandle);
  keepAwake(false);
  $app.innerHTML = `
    <h1>${t('Workout complete', 'Тренировка завершена')} 💪</h1>
    <p class="muted">${esc(L(P.workouts[p.type].name))} · ${fmtTime(dur)}</p>
    <div class="card">
      <ul class="list">
        ${done.map(e => { const l = P.tracks[e.track].levels[e.level]; return `<li class="row spread"><span>${esc(L(l.name))}</span><span class="muted">${e.sets.join(' · ')}${unitLabel(l)}</span></li>`; }).join('') || `<li class="muted">${t('No sets logged', 'Подходы не записаны')}</li>`}
      </ul>
    </div>
    ${ups.length ? `<div class="card hero stack"><h2>${t('Level up!', 'Новый уровень!')} 🎉</h2><p class="muted" style="margin:0">${t('You hit the top of the range on every set. Move to the next variation?', 'Во всех подходах вы дошли до верхней границы. Перейти к следующему варианту?')}</p>
      ${ups.map(e => { const next = P.tracks[e.track].levels[e.level + 1]; return `<label class="row" style="color:var(--text);font-size:1rem"><input type="checkbox" data-up="${e.track}" checked style="min-height:auto;width:22px;height:22px"> ${esc(L(P.tracks[e.track].levels[e.level].name))} → <b>${esc(L(next.name))}</b></label>`; }).join('')}</div>` : ''}
    <div class="card">
      <label for="rpe">${t('How hard was it?', 'Насколько было тяжело?')}</label>
      <select id="rpe" style="width:100%">
        <option value="2">${t('Easy — could do much more', 'Легко — мог(ла) бы гораздо больше')}</option>
        <option value="3" selected>${t('Solid — challenging but good', 'Нормально — тяжело, но хорошо')}</option>
        <option value="4">${t('Hard — near my limit', 'Тяжело — почти на пределе')}</option>
        <option value="5">${t('Too hard — struggled with form', 'Слишком тяжело — страдала техника')}</option>
      </select>
      <label for="note" style="margin-top:10px">${t('Note (optional)', 'Заметка (необязательно)')}</label>
      <input id="note" style="width:100%" placeholder="${t('e.g. left knee felt tight', 'напр. тянуло левое колено')}">
    </div>
    <button class="primary block big" id="save">${t('Save workout', 'Сохранить тренировку')}</button>
    ${KEGEL ? `<button class="kegel-btn block" id="savek" style="margin-top:10px">${t('Save &amp; do Kegel session', 'Сохранить и сделать Кегель')}</button>` : ''}
    <button class="ghost block" id="discard" style="margin-top:6px">${t('Discard', 'Не сохранять')}</button>`;

  const saveIt = () => {
    const w = { id: uid(), date: new Date(p.started).toISOString(), type: p.type, durationSec: dur,
      rpe: Number(document.getElementById('rpe').value), note: document.getElementById('note').value.trim(),
      exercises: done.map(({ track, level, sets }) => ({ track, level, sets })) };
    DATA.workouts.push(w);
    let leveled = false;
    for (const cb of document.querySelectorAll('[data-up]')) if (cb.checked) { DATA.levels[cb.dataset.up]++; leveled = true; }
    stopPlayer();
    persist();
    toast(leveled ? t('Workout saved · level up! 🎉', 'Тренировка сохранена · новый уровень! 🎉') : t('Workout saved', 'Тренировка сохранена'));
  };
  document.getElementById('save').onclick = () => { saveIt(); tab = 'home'; render(); };
  const sk = document.getElementById('savek');
  if (sk) sk.onclick = () => { saveIt(); startKegel(null); };
  document.getElementById('discard').onclick = () => { if (confirm(t('Discard this workout?', 'Удалить эту тренировку?'))) { stopPlayer(); render(); } };
}

// ---------- KEGEL ----------
function kegelSteps(lv) {
  const k = P.kegel, steps = [];
  const rnd = (r) => `${t('Round', 'Круг')} ${r + 1}/${lv.rounds}`;
  for (let r = 0; r < lv.rounds; r++) {
    for (let i = 0; i < lv.holds; i++) {
      const info = `${rnd(r)} · ${t('slow hold', 'медленное удержание')} ${i + 1}/${lv.holds}`;
      steps.push({ phase: 'squeeze', sec: lv.hold, label: t('SQUEEZE & LIFT', 'СОЖМИ И ПОДТЯНИ'), info });
      steps.push({ phase: 'relax', sec: lv.relax, label: t('RELAX FULLY', 'ПОЛНОСТЬЮ РАССЛАБЬ'), info });
    }
    for (let i = 0; i < lv.flicks; i++) {
      const info = `${rnd(r)} · ${t('quick flick', 'быстрое сжатие')} ${i + 1}/${lv.flicks}`;
      steps.push({ phase: 'squeeze flick', sec: 1, label: t('QUICK SQUEEZE', 'БЫСТРО СОЖМИ'), info });
      steps.push({ phase: 'relax flick', sec: 1, label: t('RELEASE', 'ОТПУСТИ'), info });
    }
    if (r < lv.rounds - 1) steps.push({ phase: 'rest', sec: k.roundRest, label: t('REST', 'ОТДЫХ'), info: t('Breathe normally. Next round coming up.', 'Дышите спокойно. Скоро следующий круг.') });
  }
  for (let i = 0; i < k.reverseBreaths; i++) {
    steps.push({ phase: 'inhale', sec: 4, label: t('BREATHE IN · LET GO', 'ВДОХ · ОТПУСТИ'), info: t(`Reverse Kegel ${i + 1}/${k.reverseBreaths} — let the pelvic floor drop and soften`, `Обратный Кегель ${i + 1}/${k.reverseBreaths} — тазовое дно мягко опускается и расслабляется`) });
    steps.push({ phase: 'exhale', sec: 4, label: t('BREATHE OUT', 'ВЫДОХ'), info: t(`Reverse Kegel ${i + 1}/${k.reverseBreaths} — stay relaxed, don't squeeze`, `Обратный Кегель ${i + 1}/${k.reverseBreaths} — оставайтесь расслабленными, не сжимайте`) });
  }
  return steps;
}
function kegelSessionSeconds(lv = P.kegel.levels[DATA.kegelLevel]) { return kegelSteps(lv).reduce((n, s) => n + s.sec, 0); }

function renderKegelHome() {
  if (!KEGEL) { tab = 'home'; return renderHome(); }
  const lv = P.kegel.levels[DATA.kegelLevel];
  const atLevel = sessionsAtKegelLevel();
  const canUp = DATA.kegelLevel < P.kegel.levels.length - 1 && atLevel >= P.kegel.sessionsToLevelUp;
  const female = HWP.profile.gender === 'f';
  $app.innerHTML = `
    <h1>${t('Kegel training', 'Упражнения Кегеля')}</h1>
    <p class="muted">${female
      ? t('Pelvic floor strength for bladder control, core stability and intimate health. Once a day, every day.', 'Сила тазового дна: контроль мочевого пузыря, устойчивость корпуса, интимное здоровье. Один раз в день, каждый день.')
      : t('Pelvic floor strength for bladder control, core stability and sexual health. Once a day, every day.', 'Сила тазового дна: контроль мочевого пузыря, устойчивость корпуса, мужское здоровье. Один раз в день, каждый день.')}</p>
    <div class="card kegel stack">
      <div class="row spread"><h2 style="margin:0">${esc(L(lv.name))}</h2>${kegelDoneToday() ? `<span class="tag good">${t('Done today ✓', 'Сделано ✓')}</span>` : ''}</div>
      <p style="margin:0">${t(`${lv.rounds} rounds of: <b>${lv.holds} slow holds</b> (${lv.hold}s squeeze / ${lv.relax}s relax) + <b>${lv.flicks} quick flicks</b>, then ${P.kegel.reverseBreaths} relaxation breaths.`,
        `${lv.rounds} круга: <b>${lv.holds} медленных удержаний</b> (${lv.hold} с сжатие / ${lv.relax} с расслабление) + <b>${lv.flicks} быстрых сжатий</b>, затем ${P.kegel.reverseBreaths} расслабляющих вдохов.`)}</p>
      <p class="muted small" style="margin:0">~${Math.round(kegelSessionSeconds() / 60)} ${t('min', 'мин')} · ${atLevel}/${P.kegel.sessionsToLevelUp} ${t('sessions at this level', 'сессий на этом уровне')}</p>
      <button class="kegel-btn block big" id="go">${t('Start session', 'Начать сессию')}</button>
    </div>
    ${canUp ? `<div class="card hero stack"><h2>${t('Ready for', 'Готовы к уровню')} ${esc(L(P.kegel.levels[DATA.kegelLevel + 1].name))}?</h2>
      <p class="muted" style="margin:0">${t(`You've done ${atLevel} sessions at this level. If the holds feel easy and you can fully relax between them, move up.`, `Вы сделали ${atLevel} сессий на этом уровне. Если удержания даются легко и между ними получается полностью расслабиться — переходите дальше.`)}</p>
      <button class="primary" id="up">${t('Level up', 'Повысить уровень')}</button></div>` : ''}
    <div class="card">
      <h2>${t('How to do it right', 'Как делать правильно')}</h2>
      <ul style="margin:0;padding-left:18px">
        <li>${t('<b>Find the muscle:</b> squeeze as if stopping urine and holding in gas at the same time — a lift <i>up and in</i>.', '<b>Найдите мышцу:</b> сожмите так, будто одновременно останавливаете мочеиспускание и сдерживаете газы — движение <i>вверх и внутрь</i>.')}</li>
        <li>${t('<b>Isolate it:</b> belly, buttocks and thighs stay relaxed. Keep breathing — never hold your breath.', '<b>Изолируйте:</b> живот, ягодицы и бёдра расслаблены. Дышите — не задерживайте дыхание.')}</li>
        <li>${t('<b>Relaxing matters as much as squeezing.</b> Let go completely between reps. The reverse Kegel breaths at the end train this.', '<b>Расслабление так же важно, как сжатие.</b> Полностью отпускайте между повторами. Этому учат обратные вдохи в конце.')}</li>
        <li>${t("<b>Don't</b> practise while actually urinating — it's only for finding the muscle once.", '<b>Не</b> тренируйтесь во время мочеиспускания — так можно только один раз найти мышцу.')}</li>
        <li>${t('Start lying down; once easy, do sessions sitting, then standing.', 'Начинайте лёжа; когда станет легко — сидя, потом стоя.')}</li>
        <li>${t('Pain, or symptoms that get worse? Stop and see a doctor or pelvic floor physiotherapist.', 'Боль или симптомы усиливаются? Остановитесь и обратитесь к врачу или реабилитологу по тазовому дну.')}</li>
      </ul>
    </div>`;
  document.getElementById('go').onclick = () => startKegel(null);
  const up = document.getElementById('up');
  if (up) up.onclick = () => { DATA.kegelLevel++; saveState(); toast(t('Kegel level up!', 'Новый уровень Кегеля!')); render(); };
}

function startKegel() {
  const lv = P.kegel.levels[DATA.kegelLevel];
  player = {
    kind: 'kegel', started: Date.now(), steps: kegelSteps(lv), i: 0, paused: false,
    render: renderKegelPlayer,
  };
  player.remaining = player.steps[0].sec;
  keepAwake(true);
  startTicker();
  render();
  cue(player.steps[0]);
}

function cue(step) {
  if (step.phase.startsWith('squeeze')) { beep(880, step.sec === 1 ? 60 : 150); buzz(step.sec === 1 ? 40 : 120); }
  else if (step.phase === 'relax') beep(520, 150);
  else if (step.phase === 'rest' || step.phase === 'inhale') beep(440, 200);
}

function kegelTick() {
  const p = player;
  p.remaining--;
  if (p.remaining > 0) { const el = document.getElementById('kt'); if (el) el.textContent = p.remaining; return; }
  p.i++;
  if (p.i >= p.steps.length) return finishKegel(true);
  p.remaining = p.steps[p.i].sec;
  cue(p.steps[p.i]);
  renderKegelPlayer();
}

function renderKegelPlayer() {
  const p = player;
  const s = p.steps[p.i];
  const pct = p.i / p.steps.length * 100;
  $app.innerHTML = `
    <div class="player">
      <div class="top">
        <button class="ghost" id="quit">✕ ${t('Stop', 'Стоп')}</button>
        <span class="muted small">${esc(L(P.kegel.levels[DATA.kegelLevel].name))}</span>
        <button class="ghost" id="pause">${p.paused ? '▶ ' + t('Resume', 'Дальше') : '❚❚ ' + t('Pause', 'Пауза')}</button>
      </div>
      <div class="progress-bar"><div style="width:${pct}%;background:var(--kegel)"></div></div>
      <div class="phase">${p.paused ? t('PAUSED', 'ПАУЗА') : s.label}</div>
      <div class="orb-wrap"><div class="orb ${s.phase}" id="orb"><span id="kt">${p.remaining}</span></div></div>
      <p class="center muted">${esc(s.info)}</p>
      <div class="spacer"></div>
      <p class="center small muted">${t('Keep breathing. Belly, glutes and thighs stay soft.', 'Продолжайте дышать. Живот, ягодицы и бёдра расслаблены.')}</p>
    </div>`;
  document.getElementById('quit').onclick = () => {
    const doneFrac = p.i / p.steps.length;
    if (doneFrac > 0.5 ? confirm(t('Stop now? You did over half — it will be saved.', 'Остановиться? Сделано больше половины — сессия сохранится.')) : confirm(t('Stop session? It will not be saved.', 'Остановить сессию? Она не сохранится.'))) finishKegel(doneFrac > 0.5);
  };
  document.getElementById('pause').onclick = () => { p.paused = !p.paused; renderKegelPlayer(); };
}

async function finishKegel(save) {
  const p = player;
  stopPlayer();
  if (save) {
    const k = { id: uid(), date: new Date(p.started).toISOString(), level: DATA.kegelLevel, durationSec: Math.round((Date.now() - p.started) / 1000), complete: p.i >= p.steps.length };
    DATA.kegel.push(k);
    beep(990, 400); buzz([100, 80, 100]);
    persist();
    const n = kegelStreak();
    toast(t(`Kegel session saved · ${n} day streak`, `Сессия Кегеля сохранена · ${n} ${HWP.plural(n, 'день', 'дня', 'дней')} подряд`));
  }
  tab = 'home';
  render();
}

// ---------- PROGRESS ----------
function lineChart(points, { unit = '', height = 160 } = {}) {
  if (points.length < 2) return `<p class="muted small">${t('Log at least two sessions to see a chart.', 'Запишите хотя бы две тренировки, чтобы увидеть график.')}</p>`;
  const W = 600, H = height, pl = 36, pr = 10, pt = 10, pb = 22;
  const ys = points.map(p => p.y);
  const max = Math.max(...ys), min = Math.min(0, ...ys);
  const x = i => pl + i * (W - pl - pr) / (points.length - 1);
  const y = v => pt + (H - pt - pb) * (1 - (v - min) / ((max - min) || 1));
  const ticks = [min, (min + max) / 2, max].map(Math.round);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    ${ticks.map(tk => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(tk)}" y2="${y(tk)}"/><text x="${pl - 6}" y="${y(tk) + 4}" text-anchor="end">${tk}${unit}</text>`).join('')}
    <polyline class="line" points="${points.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')}"/>
    ${points.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${y(p.y)}" r="${p.mark ? 6 : 3.5}"><title>${esc(p.label)}: ${p.y}${unit}</title></circle>`).join('')}
    <text x="${pl}" y="${H - 4}">${esc(points[0].label)}</text>
    <text x="${W - pr}" y="${H - 4}" text-anchor="end">${esc(points[points.length - 1].label)}</text>
  </svg>`;
}

let progressTrack = 'push';
function renderProgress() {
  // 12-week calendar, Monday-first
  const start = new Date(); start.setDate(start.getDate() - 83 - ((start.getDay() + 6) % 7));
  const wDays = new Set(DATA.workouts.map(w => dayKey(w.date)));
  const kDays = new Set(KEGEL ? DATA.kegel.map(k => dayKey(k.date)) : []);
  const cells = [];
  for (let d = new Date(start), i = 0; i < 84 + 7; i++, d.setDate(d.getDate() + 1)) {
    const k = dayKey(d);
    if (k > today() && cells.length % 7 === 0) break;
    const cls = (wDays.has(k) ? 'w' : '') + (kDays.has(k) ? 'k' : '');
    cells.push(`<div class="${cls === 'wk' ? 'kw' : cls}${k > today() ? ' future' : ''}" title="${k}"></div>`);
  }

  // chart for chosen track: total volume per session (reps or seconds); bigger dot = new level
  const tk = P.tracks[progressTrack];
  let prevLevel = null;
  const pts = DATA.workouts.flatMap(w => w.exercises.filter(e => e.track === progressTrack).map(e => {
    const p = { y: e.sets.reduce((a, b) => a + b, 0), label: shortDate(w.date) + ' · ' + L(tk.levels[e.level].name), mark: prevLevel !== null && e.level !== prevLevel };
    prevLevel = e.level;
    return p;
  }));
  const unit = tk.levels[DATA.levels[progressTrack]].unit === 'sec' ? t('s', 'с') : '';

  const bodyPts = DATA.body.map(b => ({ y: b.weight, label: shortDate(b.date) }));
  const totalMin = Math.round(DATA.workouts.reduce((n, w) => n + (w.durationSec || 0), 0) / 60 + (KEGEL ? DATA.kegel.reduce((n, k) => n + (k.durationSec || 0), 0) / 60 : 0));

  $app.innerHTML = `
    <h1>${t('Progress', 'Прогресс')}</h1>
    <div class="stats">
      <div class="stat"><b>${DATA.workouts.length}</b><span>${t('workouts', 'тренировок')}</span></div>
      ${KEGEL ? `<div class="stat"><b>${DATA.kegel.length}</b><span>${t('Kegel sessions', 'сессий Кегеля')}</span></div>
      <div class="stat"><b>${kegelStreak()}</b><span>${t('Kegel streak', 'дней Кегеля подряд')}</span></div>` : `<div class="stat"><b>${workoutStreak()}</b><span>${t('workouts in a row', 'тренировок подряд')}</span></div>`}
      <div class="stat"><b>${totalMin}</b><span>${t('minutes trained', 'минут тренировок')}</span></div>
    </div>

    <div class="card">
      <h2>${t('Last 12 weeks', 'Последние 12 недель')}</h2>
      <div class="cal">${cells.join('')}</div>
      <div class="legend"><span><i style="background:var(--accent)"></i>${t('Workout', 'Тренировка')}</span>${KEGEL ? `<span><i style="background:var(--kegel)"></i>${t('Kegel', 'Кегель')}</span>` : ''}</div>
    </div>

    <div class="card">
      <div class="row spread wrap"><h2 style="margin:0">${t('Strength', 'Сила')}</h2>
        <select id="track">${Object.entries(P.tracks).map(([k, tr]) => `<option value="${k}" ${k === progressTrack ? 'selected' : ''}>${esc(L(tr.title))}</option>`).join('')}</select></div>
      <p class="muted small">${unit ? t('Total seconds per session.', 'Сумма секунд за тренировку.') : t('Total reps per session.', 'Сумма повторов за тренировку.')} ${t("Big dot = moved to a harder variation (numbers drop, that's normal).", 'Большая точка — переход к более сложному варианту (цифры падают, это нормально).')}</p>
      ${lineChart(pts, { unit })}
      <p class="small" style="margin:8px 0 0">${t('Current', 'Сейчас')}: <b>${esc(L(tk.levels[DATA.levels[progressTrack]].name))}</b> (${t('level', 'уровень')} ${DATA.levels[progressTrack] + 1}/${tk.levels.length})</p>
    </div>

    <div class="card">
      <h2>${t('Body weight', 'Вес тела')}</h2>
      ${lineChart(bodyPts, { unit: '' })}
      <form id="bw" class="row" style="margin-top:10px"><input id="bwv" type="number" step="0.1" min="20" max="400" placeholder="${t('kg', 'кг')}" style="flex:1" required><button class="primary">${t('Log', 'Записать')}</button></form>
    </div>

    <div class="card">
      <h2>${t('History', 'История')}</h2>
      <ul class="list">
        ${[...DATA.workouts.map(w => ({ ...w, kind: 'workouts' })), ...(KEGEL ? DATA.kegel.map(k => ({ ...k, kind: 'kegel' })) : [])]
          .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40).map(item => item.kind === 'workouts'
            ? `<li><div class="row spread"><b>${fmtDate(item.date)} · ${esc(L(P.workouts[item.type]?.name) || t('Workout', 'Тренировка'))}</b><button class="ghost small danger" data-del="workouts/${item.id}">${t('Delete', 'Удалить')}</button></div>
               <div class="small muted">${item.exercises.map(e => `${esc(L(P.tracks[e.track]?.levels[e.level]?.name) || e.track)}: ${e.sets.join('/')}`).join(' · ')}${item.note ? ' — ' + esc(item.note) : ''}</div></li>`
            : `<li><div class="row spread"><span>${fmtDate(item.date)} · <span style="color:var(--kegel)">${t('Kegel', 'Кегель')}</span> <span class="muted small">${esc(L(P.kegel.levels[item.level]?.name) || '')}</span></span><button class="ghost small danger" data-del="kegel/${item.id}">${t('Delete', 'Удалить')}</button></div></li>`
          ).join('') || `<li class="muted">${t('Nothing yet — go do your first workout!', 'Пока пусто — самое время для первой тренировки!')}</li>`}
      </ul>
    </div>`;

  document.getElementById('track').onchange = e => { progressTrack = e.target.value; renderProgress(); };
  document.getElementById('bw').onsubmit = async e => {
    e.preventDefault();
    const b = { id: uid(), date: new Date().toISOString(), weight: Number(document.getElementById('bwv').value) };
    DATA.body.push(b);
    persist();
    renderProgress();
  };
  for (const btn of $app.querySelectorAll('[data-del]')) btn.onclick = async () => {
    if (!confirm(t('Delete this entry?', 'Удалить эту запись?'))) return;
    const [coll, id] = btn.dataset.del.split('/');
    DATA[coll] = DATA[coll].filter(x => x.id !== id);
    persist();
    renderProgress();
  };
}

// ---------- TOGETHER ----------
function renderTogether() { HWP.team.render($app); }

// ---------- SETTINGS ----------
function renderSettings() {
  const s = DATA.settings;
  $app.innerHTML = `
    <h1>${t('Settings', 'Настройки')}</h1>
    <div id="profile">${HWP.team.profileHTML()}</div>
    <div class="card stack">
      <div><label for="rest">${t('Rest between sets (seconds)', 'Отдых между подходами (секунд)')}</label><input id="rest" type="number" min="15" max="300" step="15" value="${s.restSeconds}" style="width:100%"></div>
      <label class="row" style="color:var(--text);font-size:1rem"><input type="checkbox" id="sound" ${s.sound ? 'checked' : ''} style="min-height:auto;width:22px;height:22px"> ${t('Sound cues', 'Звуковые сигналы')}</label>
      <label class="row" style="color:var(--text);font-size:1rem"><input type="checkbox" id="vib" ${s.vibrate ? 'checked' : ''} style="min-height:auto;width:22px;height:22px"> ${t('Vibration (phones)', 'Вибрация (телефоны)')}</label>
    </div>

    <div class="card stack">
      <h2>${t('Exercise levels', 'Уровни упражнений')}</h2>
      <p class="muted small" style="margin:0">${t('The app levels you up automatically. Change here if a variation is too easy or too hard.', 'Приложение повышает уровень само. Меняйте здесь, если вариант слишком лёгкий или тяжёлый.')}</p>
      ${Object.entries(P.tracks).map(([k, tr]) => `<div><label for="lv-${k}">${esc(L(tr.title))}</label>
        <select id="lv-${k}" data-track="${k}" style="width:100%">${tr.levels.map((l, i) => `<option value="${i}" ${i === DATA.levels[k] ? 'selected' : ''}>${i + 1}. ${esc(L(l.name))}</option>`).join('')}</select></div>`).join('')}
      ${KEGEL ? `<div><label for="lv-kegel">${t('Kegel', 'Кегель')}</label>
        <select id="lv-kegel" style="width:100%">${P.kegel.levels.map((l, i) => `<option value="${i}" ${i === DATA.kegelLevel ? 'selected' : ''}>${esc(L(l.name))}</option>`).join('')}</select></div>` : ''}
    </div>

    <div class="card stack">
      <h2>${t('Your data', 'Ваши данные')}</h2>
      <p class="muted small" style="margin:0">${t('Your workouts are stored on this device. If you pair up in the Together tab, only a summary (which days you trained, streaks) is shared — never body weight. Save a backup now and then (to iCloud Drive / Files, or AirDrop it to your laptop).', 'Тренировки хранятся на этом устройстве. Если вы в паре (вкладка «Вместе»), партнёру видна только сводка (в какие дни были тренировки, серии) — вес никогда. Время от времени сохраняйте копию (в iCloud Drive / Файлы или по AirDrop на ноутбук).')}</p>
      <p class="small" style="margin:0">${t('Last backup', 'Последняя копия')}: <b>${DATA.lastBackup ? fmtDate(DATA.lastBackup) : t('never', 'ни разу')}</b></p>
      <div class="row wrap"><button class="primary" id="bak">${t('Save backup', 'Сохранить копию')}</button><button id="imp">${t('Restore from backup…', 'Восстановить из копии…')}</button></div>
      <input type="file" id="file" accept="application/json,.json" hidden>
    </div>
    <p class="center small muted">Home Workout</p>`;

  HWP.team.bindProfile(document.getElementById('profile'));
  const saveSettings = () => {
    s.restSeconds = Math.min(300, Math.max(15, Number(document.getElementById('rest').value) || 75));
    s.sound = document.getElementById('sound').checked;
    s.vibrate = document.getElementById('vib').checked;
    for (const sel of $app.querySelectorAll('[data-track]')) DATA.levels[sel.dataset.track] = Number(sel.value);
    const kl = document.getElementById('lv-kegel');
    if (kl) DATA.kegelLevel = Number(kl.value);
    saveState();
    toast(t('Saved', 'Сохранено'));
  };
  for (const el of $app.querySelectorAll('.card:not(.tm-card) input:not([type=file]), .card:not(.tm-card) select')) el.onchange = saveSettings;
  document.getElementById('bak').onclick = backup;
  document.getElementById('imp').onclick = () => document.getElementById('file').click();
  document.getElementById('file').onchange = e => { if (e.target.files[0]) restore(e.target.files[0]); };
}

// ---------- start ----------
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && player) keepAwake(true); });
HWP.team.boot({ summary });
load();
