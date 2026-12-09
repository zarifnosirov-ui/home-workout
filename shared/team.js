// "Together" tab shared by both programs: pair up with a partner, see each other's progress,
// nudge and cheer each other. Also the profile section (name, language, program) for Settings.
// Each program calls HW.team.boot({ summary }) once, HW.team.publish() after saving a workout,
// HW.team.render(el) for the tab, and HW.team.profileHTML() / bindProfile(el) in Settings.
(function () {
  'use strict';
  const HW = window.HW;
  const tr = (ru, en) => HW.tr(ru, en);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CFG = window.HW_FIREBASE || {};
  // For local testing against the Firebase emulator: localStorage.hw_emulator = 'localhost'
  const EMU = (() => { try { return localStorage.getItem('hw_emulator'); } catch { return null; } })();
  const configured = !!(CFG.apiKey || EMU);
  const pushConfigured = !!(CFG.vapidKey && !EMU);
  const localTeam = () => { try { return JSON.parse(localStorage.getItem('hw_team')) || {}; } catch { return {}; } };

  let S = null, starting = null, err = null, lastErr = null;
  let members = null, inbox = [], rewards = null;
  let team = null;             // uids in my pair right now (null = not loaded yet)
  let unsubM = null, unsubI = null, unsubR = null, unsubT = null;
  const paired = () => !!(team && S && team.some(u => u !== S.state().uid));
  const notes = [];            // one-off banners: new prize, task done, prize handed over
  const marking = new Set();   // rewards we are already marking as done
  let getSummary = null, el = null, pubTimer = null, busy = false;

  // ---------- connection ----------
  // A clear reason instead of "check the internet" for every failure.
  function errText(e) {
    const c = String((e && e.code) || '');
    if (c.endsWith('permission-denied')) return tr('База Firebase закрыта: не загружены правила Firestore. Открой в Firebase «Firestore → Rules», вставь текст из firestore.rules и нажми Publish.', 'The Firebase database is locked: Firestore rules are not deployed. In Firebase open "Firestore → Rules", paste firestore.rules and press Publish.');
    if (c.includes('operation-not-allowed') || c.includes('admin-restricted')) return tr('В Firebase не включён анонимный вход: Authentication → Sign-in method → Anonymous.', 'Anonymous sign-in is off in Firebase: Authentication → Sign-in method → Anonymous.');
    if (c.includes('unauthorized-domain')) return tr('Этот сайт не разрешён в Firebase: Authentication → Settings → Authorized domains.', 'This site is not allowed in Firebase: Authentication → Settings → Authorized domains.');
    if (!navigator.onLine || c === 'unavailable' || c.includes('network-request-failed')) return tr('Нет интернета. Проверь подключение и попробуй ещё раз.', 'No internet. Check the connection and try again.');
    return tr('Не получилось', "Didn't work") + (c ? ` (${c})` : '') + '.';
  }
  function start() {
    if (!configured) return Promise.resolve(null);
    if (!starting) {
      err = null;
      starting = import(HW.ROOT + 'shared/sync.js').then(async m => {
        const cfg = EMU ? { apiKey: 'demo-key', projectId: 'demo-hw', appId: 'demo-app' } : CFG;
        await m.start(cfg, { emulator: EMU, appName: HW.profile && HW.profile.fbApp });
        S = m;
        subscribe();
        publishNow();
        draw();
        return m;
      }).catch(e => { console.warn('sync', e); err = e; starting = null; draw(); return null; });
    }
    return starting;
  }

  function subscribe() {
    if (unsubM) unsubM(); if (unsubI) unsubI(); if (unsubR) unsubR(); if (unsubT) unsubT();
    members = null; inbox = []; rewards = null; team = null;
    if (!S || !S.state().teamId) return;
    unsubT = S.watchTeam(list => {
      if (list === null) { subscribe(); draw(); return; } // I was removed from the pair
      const was = paired();
      team = list;
      if (members) members = members.filter(m => m.me || list.includes(m.uid));
      if (paired() !== was || !el || !el.querySelector('.tm-state-' + (paired() ? 'paired' : 'waiting'))) {
        if (paired() && !was && members !== null) toast(tr('🤝 Партнёр подключился!', '🤝 Your partner joined!'));
        draw();
      }
    }, e => { console.warn(e); lastErr = e; });
    unsubM = S.watchMembers(list => {
      const before = (members || []).filter(m => !m.me).map(m => m.uid).join();
      members = team ? list.filter(m => m.me || team.includes(m.uid)) : list;
      drawMembers(); checkRewards(); drawRewards(); showBanner();
      if (list.filter(m => !m.me).map(m => m.uid).join() !== before) drawRewardForm(); // partner joined/left
    }, e => { console.warn(e); lastErr = e; });
    unsubI = S.watchInbox(list => { inbox = list; showBanner(); }, e => console.warn(e));
    unsubR = S.watchRewards(list => { rewards = list; checkRewards(); drawRewards(); drawRewardForm(); }, e => console.warn(e));
  }

  function fullSummary() {
    const p = HW.profile || {};
    const s = getSummary ? getSummary() : {};
    return { ...s, name: p.name || '', lang: HW.lang, gender: p.gender || '', program: p.program || '', kegel: !!p.kegel };
  }
  function publishNow() {
    if (!S || !S.state().teamId) return;
    S.publish(fullSummary()).catch(e => console.warn('publish', e));
    checkRewards();
  }

  // ---------- helpers ----------
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const L = v => (v && typeof v === 'object') ? (v[HW.lang] || v.ru || v.en || '') : (v || '');
  function ago(ms) {
    if (!ms) return '';
    const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return tr('только что', 'just now');
    if (m < 60) return tr(`${m} мин назад`, `${m} min ago`);
    const h = Math.round(m / 60);
    if (h < 24) return tr(`${h} ${HW.plural(h, 'час', 'часа', 'часов')} назад`, `${h} ${HW.plural(h, 'hour', 'hours')} ago`);
    const d = Math.round(h / 24);
    if (d === 1) return tr('вчера', 'yesterday');
    return tr(`${d} ${HW.plural(d, 'день', 'дня', 'дней')} назад`, `${d} days ago`);
  }
  function toast(msg) {
    for (const x of document.querySelectorAll('.tm-toast')) x.remove(); // a new message replaces the old one
    const t = document.createElement('div');
    t.className = 'tm-toast'; t.textContent = msg; t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), Math.min(9000, 2200 + msg.length * 45));
  }
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const verb = (g, m, f) => (g === 'f' ? f : m);
  const nameOf = uid => { const m = (members || []).find(x => x.uid === uid); return (m && m.name) || tr('Партнёр', 'Your partner'); };

  // ---------- incoming nudges ----------
  function showBanner() {
    const old = document.querySelector('.tm-banner');
    const n = inbox[0];
    if (!n) {
      const note = notes[0];
      if (!note) { if (old) old.remove(); return; }
      const b = old || document.createElement('div');
      b.className = 'tm tm-banner'; b.setAttribute('role', 'alert');
      b.innerHTML = `<div class="tm-banner-in"><b>${esc(note.title)}</b><p>${esc(note.body)}</p><button type="button" class="tm-btn" data-ok>${esc(note.btn || 'OK')}</button></div>`;
      if (!old) document.body.appendChild(b);
      b.querySelector('[data-ok]').onclick = () => { notes.shift(); showBanner(); };
      return;
    }
    const who = nameOf(n.from);
    const title = n.kind === 'cheer'
      ? tr(`${who} хвалит тебя 👏`, `${who} cheered you 👏`)
      : tr(`${who} толкает тебя на тренировку 👊`, `${who} nudged you to train 👊`);
    const body = n.text || (n.kind === 'cheer' ? tr('Так держать!', 'Keep it up!') : tr('Пора тренироваться! Ты сможешь 💪', 'Time to train! You can do it 💪'));
    const html = `<div class="tm-banner-in"><b>${esc(title)}</b><p>${esc(body)}</p>
      <button type="button" class="tm-btn" data-ok>${n.kind === 'cheer' ? tr('Спасибо ❤️', 'Thanks ❤️') : tr('Иду тренироваться 💪', "I'm on it 💪")}</button></div>`;
    const b = old || document.createElement('div');
    b.className = 'tm tm-banner'; b.setAttribute('role', 'alert');
    b.innerHTML = html;
    if (!old) document.body.appendChild(b);
    b.querySelector('[data-ok]').onclick = () => {
      inbox = inbox.filter(x => x.id !== n.id);
      S.markSeen(n.id).catch(() => {});
      showBanner();
    };
  }

  // ---------- Together tab ----------
  // Three clear states: not in a pair → waiting for the partner → paired.
  function draw() {
    if (!el || !el.isConnected) return;
    const p = HW.profile || {};
    let html = `<div class="tm"><section class="tm-head"><h1>${tr('Вместе', 'Together')}</h1></section>`;
    const nameField = p.name ? '' : `<label class="tm-label" for="tmName">${tr('Твоё имя (так тебя увидит партнёр)', 'Your name (your partner sees it)')}</label>
        <input class="tm-input" id="tmName" maxlength="30" autocomplete="given-name" placeholder="${tr('Имя', 'Name')}">`;
    const joinBox = (title, hint) => `<div class="tm-card"><h2>${title}</h2>${hint ? `<p class="tm-muted">${hint}</p>` : ''}
        <div class="tm-row"><input class="tm-input tm-code" id="tmCode" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC234">
        <button class="tm-btn" data-act="join">${tr('Подключиться', 'Join')}</button></div></div>`;
    let state = 'off';

    if (!configured) {
      html += `<div class="tm-card"><h2>${tr('Синхронизация ещё не настроена', 'Sync is not set up yet')}</h2>
        <p class="tm-muted">${tr('Чтобы видеть прогресс партнёра, нужно один раз подключить бесплатный проект Firebase (инструкция в файле SETUP.md). Пока всё работает только на этом телефоне.', 'To see your partner\'s progress, connect a free Firebase project once (see SETUP.md). Until then everything works on this phone only.')}</p></div>`;
    } else if (err) {
      state = 'error';
      html += `<div class="tm-card"><h2>${tr('Не удалось подключиться', "Couldn't connect")}</h2>
        <p class="tm-muted">${esc(errText(err))}</p>
        <button class="tm-btn" data-act="retry">${tr('Повторить', 'Try again')}</button></div>`;
    } else if (!S || (S.state().teamId && team === null)) {
      state = 'loading';
      html += `<div class="tm-card tm-muted">${tr('Подключаюсь…', 'Connecting…')}</div>`;
    } else if (!S.state().teamId) {
      // 1) not in a pair
      state = 'none';
      html += `<div class="tm-card tm-intro">
        <h2>${tr('Тренируйтесь вдвоём', 'Train together')}</h2>
        <ol class="tm-steps">
          <li>${tr('Один нажимает <b>«Пригласить»</b> и отправляет код.', 'One of you taps <b>Invite</b> and sends the code.')}</li>
          <li>${tr('Второй вводит этот код <b>ниже</b> у себя.', 'The other enters that code <b>below</b>.')}</li>
          <li>${tr('Готово: вы видите прогресс друг друга и можете толкать на тренировку.', "Done: you see each other's progress and can nudge each other.")}</li>
        </ol>
        ${nameField}
        <button class="tm-btn" data-act="create">${tr('Пригласить партнёра', 'Invite your partner')}</button></div>
        <div class="tm-or">${tr('или', 'or')}</div>
        ${joinBox(tr('Партнёр уже прислал код?', 'Got a code from your partner?'), '')}`;
    } else if (!paired()) {
      // 2) I made a pair, nobody joined yet
      state = 'waiting';
      html += `<div class="tm-card tm-invite">
        <p class="tm-muted">${tr('Код для партнёра', 'Code for your partner')}</p>
        <div class="tm-codebox tm-big">${esc(S.state().code || '—')}</div>
        <button class="tm-btn" data-act="share">${tr('Отправить код', 'Send the code')}</button>
        <p class="tm-wait">⏳ ${tr('Ждём, пока партнёр введёт код у себя: вкладка «Вместе» → поле «Партнёр уже прислал код?». Экран обновится сам.', 'Waiting for your partner to enter it: Together tab → "Got a code from your partner?". This screen updates by itself.')}</p>
        </div>
        ${joinBox(tr('Партнёр тоже создал код?', 'Did your partner make a code too?'), tr('Тогда введи его код здесь, и вы окажетесь в одной паре. Достаточно одного кода.', "Then enter their code here and you'll be in one pair. One code is enough."))}
        <button class="tm-link" data-act="leave">${tr('Отменить приглашение', 'Cancel the invite')}</button>`;
    } else {
      // 3) paired
      state = 'paired';
      html += `<div id="tmMembers"></div>
        <div class="tm-card"><h2>${tr('Сообщение к толчку', 'Message with your nudge')}</h2>
        <input class="tm-input" id="tmMsg" maxlength="140" placeholder="${tr('Необязательно, напр. «Жду тебя на коврике!»', 'Optional, e.g. "See you on the mat!"')}"></div>
        <div id="tmRewards"></div>
        <div id="tmRewardForm"></div>
        ${notifHTML()}
        <details class="tm-card tm-more"><summary>${tr('Как тебя видит партнёр', 'What your partner sees')}</summary><div id="tmMe"></div></details>
        <details class="tm-card tm-more"><summary>${tr('Пара', 'Pair')}</summary>
          <p class="tm-muted">${tr('Код пары (например, для второго телефона):', 'Pair code (e.g. for another phone):')} <b class="tm-code">${esc(S.state().code || '—')}</b></p>
          <div class="tm-row"><button class="tm-btn tm-ghost" data-act="share">${tr('Отправить код', 'Send the code')}</button>
          <button class="tm-link" data-act="leave">${tr('Выйти из пары', 'Leave the pair')}</button></div>
        </details>`;
    }
    if (configured && state !== 'off') html += diagHTML(state);
    html += '</div>';
    el.innerHTML = `<div class="tm-state-${state}">${html}</div>`;
    drawMembers();
    drawRewards();
    drawRewardForm();
    bind();
    const ci = el.querySelector('#tmCode');
    if (ci) ci.oninput = () => { const v = ci.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== ci.value) ci.value = v; };
  }

  // "Something not working?": facts to send in a screenshot
  function diagHTML(state) {
    const st = S ? S.state() : {};
    const short = v => (v ? String(v).slice(0, 6) : '—');
    const rows = [
      [tr('Состояние', 'State'), state],
      [tr('Мой ID', 'My ID'), short(st.uid)],
      [tr('Пара', 'Pair'), st.teamId ? `${short(st.teamId)} · ${st.code || '—'}` : '—'],
      [tr('Людей в паре', 'People in the pair'), team ? team.length : '—'],
      [tr('Сеть', 'Network'), navigator.onLine ? tr('есть', 'online') : tr('нет', 'offline')],
      [tr('Версия', 'Version'), 'together-2'],
    ];
    const e = err || lastErr;
    if (e) rows.push([tr('Последняя ошибка', 'Last error'), (e.code || '') + ' ' + errText(e)]);
    return `<details class="tm-diag"><summary>${tr('Что-то не работает?', 'Something not working?')}</summary>
      <p class="tm-small tm-muted">${tr('Сделай скриншот этого блока на обоих телефонах и пришли разработчику.', 'Take a screenshot of this on both phones and send it to the developer.')}</p>
      <table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      <button class="tm-btn tm-ghost tm-sm" data-act="reconnect">${tr('Переподключиться', 'Reconnect')}</button></details>`;
  }

  function notifHTML() {
    let inner;
    if (!pushConfigured) inner = `<p class="tm-muted">${tr('Push-уведомления ещё не настроены (ключ VAPID в firebase-config.js). Толчки всё равно видны при открытии приложения.', 'Push notifications are not set up yet (VAPID key in firebase-config.js). Nudges still show when you open the app.')}</p>`;
    else if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      inner = isIOS() && !isInstalled()
        ? `<p class="tm-muted">${tr('На iPhone уведомления работают, только если приложение добавлено на экран «Домой»: Safari → Поделиться ⎙ → «На экран Домой». Потом открой его оттуда.', 'On iPhone, notifications only work when the app is on the home screen: Safari → Share ⎙ → Add to Home Screen. Then open it from there.')}</p>`
        : `<p class="tm-muted">${tr('Этот браузер не поддерживает уведомления.', "This browser doesn't support notifications.")}</p>`;
    } else if (Notification.permission === 'denied') inner = `<p class="tm-muted">${tr('Уведомления запрещены. Разреши их в настройках телефона для этого приложения.', 'Notifications are blocked. Allow them for this app in the phone settings.')}</p>`;
    else if (Notification.permission === 'granted' && S && S.pushEnabled()) inner = `<p>🔔 ${tr('Уведомления включены. Ты узнаешь, когда партнёр тебя толкнёт или закончит тренировку.', "Notifications are on. You'll know when your partner nudges you or finishes a workout.")}</p>`;
    else inner = `<p class="tm-muted">${tr('Узнавай сразу, когда партнёр тебя толкнёт или закончит тренировку.', 'Know right away when your partner nudges you or finishes a workout.')}</p>
      <button class="tm-btn" data-act="push">🔔 ${tr('Включить уведомления', 'Turn on notifications')}</button>`;
    return `<div class="tm-card"><h2>${tr('Уведомления', 'Notifications')}</h2>${inner}</div>`;
  }

  function memberCard(m) {
    const t = ymd(new Date());
    const days = m.days || {};
    const d = days[t] || {};
    const g = m.gender;
    let status;
    if (d.w) status = `✅ ${tr('Сегодня тренировка сделана', 'Trained today')}${d.t ? ': ' + esc(L(d.t)) : ''}${d.w > 1 ? ` · ${d.w} ${tr('мин', 'min')}` : ''}`;
    else if (m.today && m.today.planned === 'rest') status = `😌 ${tr('Сегодня день отдыха', 'Rest day today')}`;
    else status = `⏳ ${tr(`Сегодня ещё не ${verb(g, 'тренировался', 'тренировалась')}`, 'Not trained yet today')}${m.today && m.today.title ? ` · ${tr('в плане', 'plan')}: ${esc(L(m.today.title))}` : ''}`;
    const kegel = m.kegel ? `<p>${d.k ? '✅' : '⏳'} ${d.k ? tr('Кегель сделан', 'Kegel done') : tr('Кегель ещё не сделан', 'Kegel not done yet')}</p>` : '';
    // Monday-first week
    const now = new Date(); const ws = new Date(now); ws.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const DN = HW.lang === 'en' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    let week = '';
    for (let i = 0; i < 7; i++) {
      const x = new Date(ws); x.setDate(ws.getDate() + i); const k = ymd(x); const v = days[k] || {};
      week += `<div class="tm-day${k === t ? ' tm-today' : ''}${k > t ? ' tm-future' : ''}"><span>${DN[i]}</span><i class="${v.w ? 'w' : ''}"></i>${m.kegel ? `<i class="k${v.k ? ' on' : ''}"></i>` : ''}</div>`;
    }
    const stats = `<div class="tm-stats">
      <div><b>${m.streak || 0}</b><span>${m.streakUnit === 'workouts'
        ? tr(HW.plural(m.streak || 0, 'тренировка подряд', 'тренировки подряд', 'тренировок подряд'), HW.plural(m.streak || 0, 'workout in a row', 'workouts in a row'))
        : tr(HW.plural(m.streak || 0, 'день подряд', 'дня подряд', 'дней подряд'), 'day streak')}</span></div>
      <div><b>${m.weekWorkouts || 0}${m.weekGoal ? '<small>/' + m.weekGoal + '</small>' : ''}</b><span>${tr('за неделю', 'this week')}</span></div>
      <div><b>${m.totalWorkouts || 0}</b><span>${tr('всего', 'total')}</span></div></div>`;
    const last = m.lastWorkout ? `<p class="tm-muted tm-small">${tr('Последняя тренировка', 'Last workout')}: ${esc(L(m.lastWorkout.title))} · ${ago(Date.parse(m.lastWorkout.date))}</p>` : '';
    const prog = HW.programName(m.program) + (m.program === 'calisthenics' && m.kegel ? ' + ' + tr('Кегель', 'Kegel') : '');
    const actions = m.me ? '' : `<div class="tm-row tm-actions">
      <button class="tm-btn" data-nudge="${esc(m.uid)}" data-kind="nudge">👊 ${tr('Толкнуть', 'Nudge')}</button>
      <button class="tm-btn tm-ghost" data-nudge="${esc(m.uid)}" data-kind="cheer">👏 ${tr('Похвалить', 'Cheer')}</button></div>`;
    return `<div class="tm-card tm-member${m.me ? ' tm-me' : ''}">
      <div class="tm-row tm-spread"><h2>${esc(m.name || tr('Без имени', 'No name'))}${m.me ? ` <span class="tm-chip">${tr('это ты', 'you')}</span>` : ''}</h2>
      ${m.me ? '' : `<button class="tm-link tm-small" data-remove="${esc(m.uid)}" aria-label="${tr('Убрать из пары', 'Remove from pair')}">✕</button>`}</div>
      <p class="tm-muted tm-small">${esc(prog)}${m.updatedAt ? ' · ' + tr('обновлено', 'updated') + ' ' + ago(m.updatedAt) : ''}</p>
      <p class="tm-status">${status}</p>${kegel}
      <div class="tm-week">${week}</div>${stats}${last}${actions}</div>`;
  }

  function drawMembers() {
    const box = el && el.isConnected && el.querySelector('#tmMembers');
    if (!box) return;
    if (members === null) { box.innerHTML = `<div class="tm-card tm-muted">${tr('Загружаю…', 'Loading…')}</div>`; return; }
    const others = members.filter(m => !m.me), me = members.filter(m => m.me);
    let html = others.map(memberCard).join('');
    if (!others.length) html += `<div class="tm-card"><h2>🤝 ${tr('Партнёр подключился', 'Your partner joined')}</h2>
      <p class="tm-muted">${tr('Его прогресс появится, как только он откроет приложение.', 'Their progress shows up once they open the app.')}</p></div>`;
    box.innerHTML = html;
    const meBox = el.querySelector('#tmMe');
    if (meBox) meBox.innerHTML = me.length ? me.map(memberCard).join('') : `<p class="tm-muted">${tr('Пока нет данных.', 'No data yet.')}</p>`;
    for (const b of box.querySelectorAll('[data-nudge]')) b.onclick = () => nudge(b.dataset.nudge, b.dataset.kind);
    for (const b of box.querySelectorAll('[data-remove]')) b.onclick = async () => {
      if (!confirm(tr(`Убрать ${nameOf(b.dataset.remove)} из пары?`, `Remove ${nameOf(b.dataset.remove)} from the pair?`))) return;
      try { await S.removeMember(b.dataset.remove); } catch (e) { toast(tr('Не получилось', 'Something went wrong')); }
    };
    for (const b of box.querySelectorAll('[data-act="share"]')) b.onclick = share;
  }

  // ---------- prizes: "do N workouts by <date> → prize" ----------
  const today = () => ymd(new Date());
  const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  const meUid = () => S && S.state().uid;
  const others = () => (members || []).filter(m => !m.me);
  function daysOf(uid) {
    if (uid === meUid()) return fullSummary().days || {}; // my own: fresher than the published copy
    const m = (members || []).find(x => x.uid === uid); return (m && m.days) || {};
  }
  function progressOf(r) {
    const d = daysOf(r.to); let n = 0;
    for (const k in d) if (k >= r.start && k <= r.until && d[k] && d[k].w) n++;
    return n;
  }
  const stateOf = r => (r.status === 'active' && today() > r.until ? 'expired' : r.status);
  function prizeText(r) {
    const parts = [];
    if (r.amount) parts.push(`${r.amount} ${tr('сомони', 'somoni')}`);
    if (r.prize && r.prize !== '💰') parts.push(r.prize);
    return parts.join(' + ') || '🎁';
  }
  function dayText(k) {
    if (k === today()) return tr('сегодня', 'today');
    if (k === addDays(today(), 1)) return tr('завтра', 'tomorrow');
    return new Date(k + 'T12:00:00').toLocaleDateString(HW.lang === 'en' ? 'en-GB' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function goalText(r) {
    const n = r.count;
    const w = tr(`${n} ${HW.plural(n, 'тренировка', 'тренировки', 'тренировок')}`, `${n} ${HW.plural(n, 'workout', 'workouts')}`);
    return r.start === r.until && r.until === today() ? tr(`${w} сегодня`, `${w} today`) : tr(`${w} до ${dayText(r.until)} включительно`, `${w} by ${dayText(r.until)}`);
  }
  const seen = (() => { try { return JSON.parse(localStorage.getItem('hw_rewards_seen')) || {}; } catch { return {}; } })();
  function once(key) { if (seen[key]) return false; seen[key] = 1; try { localStorage.setItem('hw_rewards_seen', JSON.stringify(seen)); } catch {} return true; }

  // Runs whenever progress or prizes change: marks my finished tasks as done and queues banners.
  function checkRewards() {
    if (!S || !rewards || members === null) return;
    const me = meUid();
    let added = false;
    for (const r of rewards) {
      const giver = nameOf(r.from), taker = nameOf(r.to), gf = (members.find(m => m.uid === r.from) || {}).gender, tf = (members.find(m => m.uid === r.to) || {}).gender;
      if (r.to === me && r.status === 'active' && progressOf(r) >= r.count && !marking.has(r.id)) {
        marking.add(r.id);
        S.setRewardStatus(r.id, 'done').then(() => {
          if (once('mydone:' + r.id)) { notes.push({ title: tr('🎉 Задание выполнено!', '🎉 Task complete!'), body: tr(`Приз: ${prizeText(r)}. ${giver} уже знает — жди вручения.`, `Prize: ${prizeText(r)}. ${giver} has been told — wait for it.`), btn: tr('Ура!', 'Yay!') }); showBanner(); }
        }).catch(e => { console.warn(e); marking.delete(r.id); });
        continue;
      }
      if (r.to === me && stateOf(r) === 'active' && once('new:' + r.id)) { added = true; notes.push({ title: tr(`🎁 ${giver} обещает тебе приз`, `🎁 ${giver} offers you a prize`), body: `${prizeText(r)} — ${goalText(r)}`, btn: tr('Принято! 💪', "Deal! 💪") }); }
      if (r.from === me && r.status === 'done' && once('done:' + r.id)) { added = true; notes.push({ title: tr(`🎉 ${taker} ${verb(tf, 'выполнил', 'выполнила')} задание!`, `🎉 ${taker} completed the task!`), body: tr(`Пора вручить приз: ${prizeText(r)}. Потом отметь во вкладке «Вместе».`, `Time to hand over the prize: ${prizeText(r)}. Then mark it in the Together tab.`), btn: tr('Понятно', 'Got it') }); }
      if (r.to === me && r.status === 'paid' && once('paid:' + r.id)) { added = true; notes.push({ title: tr(`❤️ ${giver} ${verb(gf, 'вручил', 'вручила')} приз`, `❤️ ${giver} handed over the prize`), body: prizeText(r), btn: tr('Спасибо ❤️', 'Thanks ❤️') }); }
    }
    if (added) showBanner();
  }

  function rewardCard(r) {
    const me = meUid(), st = stateOf(r), p = Math.min(progressOf(r), r.count);
    const head = r.to === me ? tr(`Тебе от ${nameOf(r.from)}`, `For you from ${nameOf(r.from)}`) : r.from === me ? tr(`Ты → ${nameOf(r.to)}`, `You → ${nameOf(r.to)}`) : `${nameOf(r.from)} → ${nameOf(r.to)}`;
    const chip = {
      active: tr(`Осталось ${r.count - p}`, `${r.count - p} to go`),
      expired: tr('Время вышло', 'Time is up'),
      done: tr('Выполнено! Ждёт вручения', 'Done! Waiting for the prize'),
      paid: tr('Приз вручён ✓', 'Prize handed over ✓'),
    }[st] || '';
    let actions = '';
    if (r.from === me && st === 'done') actions = `<button class="tm-btn" data-rw="paid" data-id="${esc(r.id)}">🎁 ${tr('Приз вручён', 'Prize handed over')}</button>`;
    else if (r.from === me && st === 'active') actions = `<button class="tm-link tm-small" data-rw="cancel" data-id="${esc(r.id)}">${tr('Отменить', 'Cancel')}</button>`;
    else if (r.from === me && (st === 'paid' || st === 'expired' || st === 'cancelled')) actions = `<button class="tm-link tm-small" data-rw="delete" data-id="${esc(r.id)}">${tr('Убрать', 'Remove')}</button>`;
    return `<div class="tm-reward tm-rw-${st}">
      <div class="tm-row tm-spread"><span class="tm-muted tm-small">${esc(head)}</span><span class="tm-chip">${esc(chip)}</span></div>
      <p class="tm-prize">🎁 ${esc(prizeText(r))}</p>
      <p class="tm-small">${esc(goalText(r))}</p>
      <div class="tm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${r.count}" aria-valuenow="${p}"><i style="width:${Math.round(p / r.count * 100)}%"></i></div>
      <p class="tm-small tm-muted">${p} / ${r.count}</p>
      ${actions}</div>`;
  }

  function drawRewards() {
    const box = el && el.isConnected && el.querySelector('#tmRewards');
    if (!box) return;
    if (!rewards || members === null) { box.innerHTML = ''; return; }
    const me = meUid(), t = today();
    const visible = rewards.filter(r => {
      const st = stateOf(r);
      if (st === 'cancelled') return false;
      if (st === 'expired') return addDays(r.until, 3) >= t;
      if (st === 'paid') return !r.paidAt || Date.now() - r.paidAt < 7 * 864e5;
      return true;
    });
    const got = rewards.filter(r => r.to === me && r.status === 'paid');
    const sum = got.reduce((a, r) => a + (r.amount || 0), 0);
    const total = got.length ? `<p class="tm-small">🏆 ${tr(`Получено призов: ${got.length}`, `Prizes won: ${got.length}`)}${sum ? ` · ${sum} ${tr('сомони', 'somoni')}` : ''}</p>` : '';
    box.innerHTML = `<div class="tm-card"><h2>🎁 ${tr('Призы', 'Prizes')}</h2>
      ${visible.length ? visible.map(rewardCard).join('') : `<p class="tm-muted">${tr('Пообещай приз за тренировки: деньги, ужин, поездку — что угодно. Приложение само посчитает, когда задание выполнено.', 'Promise a prize for workouts: money, dinner, a trip — anything. The app checks by itself when the task is done.')}</p>`}
      ${total}</div>`;
    for (const b of box.querySelectorAll('[data-rw]')) b.onclick = async () => {
      const id = b.dataset.id, act = b.dataset.rw;
      if (act === 'cancel' && !confirm(tr('Отменить этот приз?', 'Cancel this prize?'))) return;
      b.disabled = true;
      try {
        if (act === 'paid') { await S.setRewardStatus(id, 'paid'); toast(tr('Отлично! Партнёр получит уведомление ❤️', 'Great! Your partner will be notified ❤️')); }
        else if (act === 'cancel') await S.setRewardStatus(id, 'cancelled');
        else await S.deleteReward(id);
      } catch (e) { console.warn(e); toast(errText(e)); b.disabled = false; }
    };
  }

  // form: who, goal, prize
  const RF = { to: null, goal: 'week', count: 3, days: 7, amount: '', text: '', open: false };
  function goalRange() {
    const t = today();
    if (RF.goal === 'today') return { count: 1, start: t, until: t };
    if (RF.goal === 'week') { const d = new Date(); const toSun = (7 - d.getDay()) % 7 || 7; return { count: Math.max(1, Math.min(RF.count, toSun + 1)), start: t, until: addDays(t, toSun) }; }
    const days = Math.max(1, Math.min(30, Number(RF.days) || 7));
    return { count: Math.max(1, Math.min(days, Number(RF.count) || 1)), start: t, until: addDays(t, days - 1) };
  }
  function drawRewardForm() {
    const box = el && el.isConnected && el.querySelector('#tmRewardForm');
    if (!box) return;
    const os = others();
    if (!os.length) { box.innerHTML = ''; return; }
    if (!RF.to || !os.some(o => o.uid === RF.to)) RF.to = os[0].uid;
    const chip = (key, val, label) => `<button type="button" class="tm-pill" data-rf="${key}" data-v="${esc(val)}" aria-pressed="${String(RF[key]) === String(val)}">${esc(label)}</button>`;
    const g = goalRange();
    const amounts = [50, 100, 200, 500];
    const ideas = HW.lang === 'en' ? ['🍽 Dinner out', '🎬 Cinema', '🌳 A trip to the park', '🎁 A gift', '💐 Flowers'] : ['🍽 Ужин в ресторане', '🎬 Кино', '🌳 Поездка в парк', '🎁 Подарок', '💐 Цветы'];
    box.innerHTML = `<details class="tm-card tm-more tm-rf"${RF.open ? ' open' : ''}><summary>🎁 ${tr('Пообещать приз', 'Promise a prize')}</summary>
      ${os.length > 1 ? `<select class="tm-input" id="rfTo">${os.map(o => `<option value="${esc(o.uid)}"${o.uid === RF.to ? ' selected' : ''}>${esc(o.name || '—')}</option>`).join('')}</select>` : `<p class="tm-muted">${tr('Для', 'For')} <b>${esc(os[0].name || tr('партнёра', 'your partner'))}</b></p>`}
      <span class="tm-label">${tr('Задание', 'Task')}</span>
      <div class="tm-pills">${chip('goal', 'today', tr('Тренировка сегодня', 'Workout today'))}${chip('goal', 'week', tr('До воскресенья', 'By Sunday'))}${chip('goal', 'custom', tr('Своё', 'Custom'))}</div>
      ${RF.goal === 'today' ? '' : `<div class="tm-row"><label class="tm-grow"><span class="tm-label">${tr('Тренировок', 'Workouts')}</span><input class="tm-input" id="rfCount" type="number" inputmode="numeric" min="1" max="30" value="${esc(RF.count)}"></label>
        ${RF.goal === 'custom' ? `<label class="tm-grow"><span class="tm-label">${tr('За сколько дней', 'Within days')}</span><input class="tm-input" id="rfDays" type="number" inputmode="numeric" min="1" max="30" value="${esc(RF.days)}"></label>` : ''}</div>`}
      <p class="tm-small tm-muted" id="rfGoalText">${esc(goalText(g))}</p>
      <span class="tm-label">${tr('Приз', 'Prize')}</span>
      <div class="tm-pills">${amounts.map(a => chip('amount', a, `${a} ${tr('сомони', 'somoni')}`)).join('')}</div>
      <div class="tm-row"><input class="tm-input" id="rfAmount" type="number" inputmode="numeric" min="0" max="100000" placeholder="${tr('Сумма, сомони', 'Amount, somoni')}" value="${esc(RF.amount)}"></div>
      <div class="tm-pills">${ideas.map(i => chip('text', i, i)).join('')}</div>
      <input class="tm-input" id="rfText" maxlength="80" placeholder="${tr('Или своё: «отвезу на Искандеркуль»', 'Or your own: "a weekend trip"')}" value="${esc(RF.text)}">
      <button class="tm-btn" id="rfGo">🎁 ${tr('Пообещать', 'Promise it')}</button></details>`;
    box.querySelector('details').ontoggle = e => { RF.open = e.target.open; };
    const sync = () => {
      const c = box.querySelector('#rfCount'), d = box.querySelector('#rfDays');
      if (c) RF.count = c.value; if (d) RF.days = d.value;
      RF.amount = box.querySelector('#rfAmount').value; RF.text = box.querySelector('#rfText').value;
      const gt = box.querySelector('#rfGoalText'); if (gt) gt.textContent = goalText(goalRange());
    };
    for (const i of box.querySelectorAll('input')) i.oninput = sync;
    const to = box.querySelector('#rfTo'); if (to) to.onchange = () => { RF.to = to.value; };
    for (const b of box.querySelectorAll('[data-rf]')) b.onclick = () => {
      sync();
      const k = b.dataset.rf, v = b.dataset.v;
      RF[k] = String(RF[k]) === v && k !== 'goal' ? '' : v; // tap again to clear a prize chip
      if (k === 'goal' && v === 'week' && !(Number(RF.count) > 0)) RF.count = 3;
      drawRewardForm();
    };
    box.querySelector('#rfGo').onclick = async () => {
      sync();
      const amount = Math.max(0, Math.min(100000, Math.round(Number(RF.amount) || 0)));
      const text = RF.text.trim();
      if (!amount && !text) return toast(tr('Выбери приз: сумму или что-то своё', 'Pick a prize: an amount or something else'));
      const g = goalRange();
      const btn = box.querySelector('#rfGo'); btn.disabled = true;
      try {
        await S.createReward({ to: RF.to, prize: text || '💰', amount, count: g.count, start: g.start, until: g.until });
        Object.assign(RF, { amount: '', text: '', open: false });
        toast(tr('Приз обещан 🎁 Партнёр получит уведомление', 'Prize promised 🎁 Your partner will be notified'));
        drawRewardForm();
      } catch (e) { console.warn(e); toast(errText(e)); btn.disabled = false; }
    };
  }

  async function nudge(to, kind) {
    const key = 'hw_nudged';
    let sent = {}; try { sent = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
    const k = to + ':' + kind;
    if (kind === 'nudge' && sent[k] && Date.now() - sent[k] < 10 * 60000) return toast(tr('Уже толкнул(а). Дай партнёру 10 минут 🙂', 'Already nudged. Give them 10 minutes 🙂'));
    const msg = el.querySelector('#tmMsg');
    try {
      await S.sendNudge(to, kind, msg ? msg.value.trim() : '');
      sent[k] = Date.now(); try { localStorage.setItem(key, JSON.stringify(sent)); } catch {}
      if (msg) msg.value = '';
      toast(kind === 'cheer' ? tr('Похвала отправлена 👏', 'Cheer sent 👏') : tr('Толчок отправлен 👊', 'Nudge sent 👊'));
    } catch (e) { console.warn(e); toast(errText(e)); }
  }

  async function share() {
    const code = S && S.state().code; if (!code) return;
    const text = tr(`Давай тренироваться вместе! 💪\nКод пары: ${code}\nОткрой наше приложение → вкладка «Вместе» → «Партнёр уже прислал код?» → введи код.\nЕсли приложения ещё нет: ${HW.ROOT}`,
      `Let's train together! 💪\nPair code: ${code}\nOpen our app → Together tab → "Got a code from your partner?" → enter the code.\nNo app yet? ${HW.ROOT}`);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast(tr('Скопировано', 'Copied')); } catch { prompt(tr('Скопируй и отправь:', 'Copy and send:'), text); }
  }

  function saveNameFromInput() {
    const n = el.querySelector('#tmName');
    const name = n ? n.value.trim() : (HW.profile && HW.profile.name) || '';
    if (!name) { toast(tr('Сначала напиши имя', 'Enter your name first')); if (n) n.focus(); return false; }
    HW.save({ name });
    return true;
  }

  function bind() {
    const on = (act, fn) => { for (const b of el.querySelectorAll(`[data-act="${act}"]`)) b.onclick = async () => { if (busy) return; busy = true; b.disabled = true; try { await fn(); } finally { busy = false; b.disabled = false; } }; };
    on('retry', () => { start(); draw(); });
    on('reconnect', () => { location.reload(); });
    on('create', async () => {
      if (!saveNameFromInput()) return;
      try { await S.createTeam(); lastErr = null; subscribe(); publishNow(); draw(); } catch (e) { console.warn(e); lastErr = e; toast(errText(e)); draw(); }
    });
    on('join', async () => {
      if (!saveNameFromInput()) return;
      const code = el.querySelector('#tmCode').value;
      if (!code.trim()) return toast(tr('Введи код партнёра', "Enter your partner's code"));
      try { await S.joinTeam(code); lastErr = null; subscribe(); publishNow(); draw(); toast(tr('Готово! Вы в паре 🤝', "Done! You're paired 🤝")); }
      catch (e) {
        console.warn(e); lastErr = e;
        const m = { 'bad-code': tr('Такого кода нет. Проверь буквы: код из 6 знаков, например ABC234.', 'No such code. Check the letters: 6 characters, like ABC234.'),
          'own-code': tr('Это твой собственный код. Его нужно отправить партнёру, а ввести — его код.', "That's your own code. Send it to your partner; enter theirs here."),
          'dead-code': tr('Этот код больше не действует. Попроси партнёра прислать новый.', 'This code no longer works. Ask your partner for a new one.') }[e.code];
        toast(m || errText(e)); draw();
      }
    });
    on('share', share);
    on('leave', async () => {
      if (paired() && !confirm(tr('Выйти из пары? Партнёр перестанет видеть твой прогресс.', 'Leave the pair? Your partner will stop seeing your progress.'))) return;
      await S.leaveTeam(); subscribe(); draw();
    });
    on('push', async () => {
      let perm = Notification.permission;
      if (perm !== 'granted') perm = await Notification.requestPermission(); // must run straight from the tap
      if (perm !== 'granted') { draw(); return; }
      try {
        const r = await S.enablePush(CFG.vapidKey);
        if (!r.ok) toast(tr('Уведомления не поддерживаются здесь', 'Notifications are not supported here'));
        else toast(tr('Уведомления включены 🔔', 'Notifications on 🔔'));
      } catch (e) { console.warn(e); toast(tr('Не получилось включить уведомления', "Couldn't turn on notifications")); }
      draw();
    });
  }

  // ---------- profile section for Settings ----------
  // ---------- profile block for Settings (both programs) ----------
  const progLabel = p => HW.programName(p.program) + (p.program === 'calisthenics' && p.kegel ? ' + ' + tr('Кегель', 'Kegel') : '');
  const avatar = p => `<span class="tm-avatar" aria-hidden="true">${esc((p.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`;
  function profileHTML() {
    const p = HW.profile || {};
    const prog = p.program || 'calisthenics';
    const others = HW.profiles ? HW.profiles.stashed() : [];
    const seg = (attr, items, cur) => `<div class="tm-seg tm-seg-sm" role="group">${items.map(([v, l]) => `<button type="button" ${attr}="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
    return `<div class="tm"><div class="tm-card tm-profile">
      <div class="tm-row tm-spread">
        <div class="tm-row">${avatar(p)}<div><b>${esc(p.name || tr('Без имени', 'No name'))}</b><div class="tm-muted tm-small">${esc(progLabel(p))}</div></div></div>
        <button type="button" class="tm-btn tm-ghost tm-sm" id="pfSwitchBtn" aria-expanded="false">${tr('Сменить', 'Switch')}</button>
      </div>
      <div id="pfSwitch" class="tm-switchlist" hidden>
        ${others.map(o => `<div class="tm-row tm-spread tm-person"><button type="button" class="tm-row tm-plain" data-pf-open="${esc(o.id)}">${avatar(o)}<span><b>${esc(o.name || tr('Без имени', 'No name'))}</b><span class="tm-muted tm-small" style="display:block">${esc(progLabel(o))}</span></span></button>
          <button type="button" class="tm-link tm-small" data-pf-del="${esc(o.id)}" aria-label="${tr('Удалить профиль', 'Delete profile')}">${tr('Удалить', 'Delete')}</button></div>`).join('')}
        <button type="button" class="tm-btn tm-ghost" id="pfAdd">＋ ${tr('Новый профиль', 'New profile')}</button>
        <p class="tm-muted tm-small">${tr('Профили на этом телефоне хранятся отдельно: свои тренировки, своя пара.', 'Profiles on this phone are kept apart: own workouts, own pairing.')}</p>
      </div>
      <div class="set-list">
        <label class="set-row"><span>${tr('Имя', 'Name')}</span><input class="tm-input" id="pfName" maxlength="30" value="${esc(p.name || '')}"></label>
        <div class="set-row"><span>${tr('Язык', 'Language')}</span>${seg('data-pf-lang', [['ru', 'RU'], ['en', 'EN']], HW.lang)}</div>
        <div class="set-row"><span>${tr('Тема', 'Theme')}</span>${seg('data-pf-theme', [['auto', tr('Авто', 'Auto')], ['light', '☀️'], ['dark', '🌙']], p.theme || 'auto')}</div>
        <label class="set-row"><span>${tr('Программа', 'Program')}</span><select class="tm-input" id="pfProg">${Object.keys(HW.PROGRAMS).map(k => `<option value="${k}"${k === prog ? ' selected' : ''}>${esc(HW.programName(k))}</option>`).join('')}</select></label>
        ${prog === 'calisthenics' ? `<label class="set-row"><span>${tr('Упражнения Кегеля', 'Kegel exercises')}</span><input type="checkbox" class="switch" id="pfKegel"${p.kegel ? ' checked' : ''}></label>` : ''}
      </div>
    </div></div>`;
  }
  function bindProfile(root) {
    const n = root.querySelector('#pfName');
    if (n) n.onchange = () => { HW.save({ name: n.value.trim() }); HW.team.publish(); toast(tr('Сохранено', 'Saved')); };
    for (const b of root.querySelectorAll('[data-pf-lang]')) b.onclick = () => { HW.save({ lang: b.dataset.pfLang }); HW.team.publish(); setTimeout(() => location.reload(), 50); };
    for (const b of root.querySelectorAll('[data-pf-theme]')) b.onclick = () => {
      HW.save({ theme: b.dataset.pfTheme }); HW.applyTheme();
      for (const x of root.querySelectorAll('[data-pf-theme]')) x.setAttribute('aria-pressed', String(x === b));
    };
    const pr = root.querySelector('#pfProg');
    if (pr) pr.onchange = () => {
      const program = pr.value;
      HW.save({ program, kegel: program === 'calisthenics' ? (HW.profile.kegel ?? true) : false });
      location.href = HW.programUrl(program);
    };
    const k = root.querySelector('#pfKegel');
    if (k) k.onchange = () => { HW.save({ kegel: k.checked }); HW.team.publish(); setTimeout(() => location.reload(), 50); };
    const sw = root.querySelector('#pfSwitchBtn'), list = root.querySelector('#pfSwitch');
    if (sw) sw.onclick = () => { list.hidden = !list.hidden; sw.setAttribute('aria-expanded', String(!list.hidden)); };
    for (const b of root.querySelectorAll('[data-pf-open]')) b.onclick = () => HW.profiles.switchTo(b.dataset.pfOpen);
    for (const b of root.querySelectorAll('[data-pf-del]')) b.onclick = () => {
      if (!confirm(tr('Удалить этот профиль и все его тренировки с телефона?', 'Delete this profile and all its workouts from this phone?'))) return;
      HW.profiles.remove(b.dataset.pfDel); b.closest('.tm-person').remove();
    };
    const add = root.querySelector('#pfAdd');
    if (add) add.onclick = () => HW.profiles.add();
  }

  HW.team = {
    configured,
    // summary: () => object describing my progress (see calisthenics/app.js or postpartum/app.js)
    boot(opts) {
      getSummary = opts.summary;
      // connect in the background only if already paired (shows incoming nudges, shares progress)
      if (configured && localTeam().teamId) setTimeout(start, 800);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S) publishNow(); });
    },
    publish() { clearTimeout(pubTimer); pubTimer = setTimeout(() => { if (S) publishNow(); else if (configured && localTeam().teamId) start(); }, 600); },
    render(target) { el = target; draw(); start(); },
    profileHTML, bindProfile,
    label: () => tr('Вместе', 'Together'),
  };
})();
