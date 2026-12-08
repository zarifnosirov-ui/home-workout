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

  let S = null, starting = null, err = null;
  let members = null, inbox = [];
  let unsubM = null, unsubI = null;
  let getSummary = null, el = null, pubTimer = null, busy = false;

  // ---------- connection ----------
  function start() {
    if (!configured) return Promise.resolve(null);
    if (!starting) {
      err = null;
      starting = import(HW.ROOT + 'shared/sync.js').then(async m => {
        const cfg = EMU ? { apiKey: 'demo-key', projectId: 'demo-hw', appId: 'demo-app' } : CFG;
        await m.start(cfg, { emulator: EMU });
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
    if (unsubM) unsubM(); if (unsubI) unsubI();
    members = null; inbox = [];
    if (!S || !S.state().teamId) return;
    unsubM = S.watchMembers(list => { members = list; drawMembers(); showBanner(); }, e => console.warn(e));
    unsubI = S.watchInbox(list => { inbox = list; showBanner(); }, e => console.warn(e));
  }

  function fullSummary() {
    const p = HW.profile || {};
    const s = getSummary ? getSummary() : {};
    return { ...s, name: p.name || '', lang: HW.lang, gender: p.gender || '', program: p.program || '', kegel: !!p.kegel };
  }
  function publishNow() {
    if (!S || !S.state().teamId) return;
    S.publish(fullSummary()).catch(e => console.warn('publish', e));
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
    const t = document.createElement('div');
    t.className = 'tm-toast'; t.textContent = msg; t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const verb = (g, m, f) => (g === 'f' ? f : m);
  const nameOf = uid => { const m = (members || []).find(x => x.uid === uid); return (m && m.name) || tr('Партнёр', 'Your partner'); };

  // ---------- incoming nudges ----------
  function showBanner() {
    const old = document.querySelector('.tm-banner');
    const n = inbox[0];
    if (!n) { if (old) old.remove(); return; }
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
  function draw() {
    if (!el || !el.isConnected) return;
    const p = HW.profile || {};
    let html = `<div class="tm"><section class="tm-head"><h1>${tr('Вместе', 'Together')}</h1>
      <p class="tm-muted">${tr('Следите за прогрессом друг друга и подбадривайте, чтобы никто не пропускал тренировки.', "See each other's progress and give a push so nobody skips a workout.")}</p></section>`;

    if (!configured) {
      html += `<div class="tm-card"><h2>${tr('Синхронизация ещё не настроена', 'Sync is not set up yet')}</h2>
        <p class="tm-muted">${tr('Чтобы видеть прогресс партнёра, нужно один раз подключить бесплатный проект Firebase (инструкция в файле SETUP.md). Пока всё работает только на этом телефоне.', 'To see your partner\'s progress, connect a free Firebase project once (see SETUP.md). Until then everything works on this phone only.')}</p></div>`;
    } else if (err) {
      html += `<div class="tm-card"><h2>${tr('Нет связи', 'No connection')}</h2>
        <p class="tm-muted">${tr('Не получилось подключиться. Проверь интернет и попробуй ещё раз.', 'Could not connect. Check the internet and try again.')}</p>
        <button class="tm-btn" data-act="retry">${tr('Повторить', 'Try again')}</button></div>`;
    } else if (!S) {
      html += `<div class="tm-card tm-muted">${tr('Подключаюсь…', 'Connecting…')}</div>`;
    } else if (!S.state().teamId) {
      html += `<div class="tm-card"><h2>${tr('Как тебя зовут?', "What's your name?")}</h2>
        <p class="tm-muted">${tr('Так тебя увидит партнёр.', 'This is how your partner will see you.')}</p>
        <input class="tm-input" id="tmName" maxlength="30" autocomplete="given-name" value="${esc(p.name || '')}" placeholder="${tr('Имя', 'Name')}"></div>
        <div class="tm-card"><h2>${tr('Создать пару', 'Start a pair')}</h2>
        <p class="tm-muted">${tr('Получишь код из 6 букв. Отправь его партнёру.', "You'll get a 6-letter code. Send it to your partner.")}</p>
        <button class="tm-btn" data-act="create">${tr('Создать и получить код', 'Create and get a code')}</button></div>
        <div class="tm-card"><h2>${tr('У меня есть код', 'I have a code')}</h2>
        <div class="tm-row"><input class="tm-input tm-code" id="tmCode" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC234">
        <button class="tm-btn" data-act="join">${tr('Присоединиться', 'Join')}</button></div></div>`;
    } else {
      html += `<div id="tmMembers"></div>
        <div class="tm-card"><h2>${tr('Сообщение к толчку', 'Message with your nudge')}</h2>
        <input class="tm-input" id="tmMsg" maxlength="140" placeholder="${tr('Необязательно, напр. «Жду тебя на коврике!»', 'Optional, e.g. "See you on the mat!"')}"></div>
        <div id="tmMe"></div>
        ${notifHTML()}
        <div class="tm-card"><h2>${tr('Код пары', 'Pair code')}</h2>
        <p class="tm-muted">${tr('Партнёр вводит этот код во вкладке «Вместе».', 'Your partner enters this code in the Together tab.')}</p>
        <div class="tm-row"><span class="tm-codebox">${esc(S.state().code || '—')}</span><button class="tm-btn tm-ghost" data-act="share">${tr('Отправить', 'Share')}</button></div>
        <button class="tm-link" data-act="leave">${tr('Выйти из пары', 'Leave the pair')}</button></div>`;
    }
    html += '</div>';
    el.innerHTML = html;
    drawMembers();
    bind();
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
    if (!others.length) html += `<div class="tm-card"><h2>${tr('Ждём партнёра', 'Waiting for your partner')}</h2>
      <p class="tm-muted">${tr('Отправь код пары (ниже). Когда партнёр присоединится, его прогресс появится здесь.', "Send the pair code (below). Once your partner joins, their progress shows up here.")}</p>
      <button class="tm-btn" data-act="share">${tr('Отправить код', 'Send the code')}</button></div>`;
    box.innerHTML = html;
    const meBox = el.querySelector('#tmMe');
    if (meBox) meBox.innerHTML = me.length ? `<p class="tm-muted tm-small" style="margin:6px 0">${tr('Так тебя видит партнёр:', 'This is what your partner sees:')}</p>` + me.map(memberCard).join('') : '';
    for (const b of box.querySelectorAll('[data-nudge]')) b.onclick = () => nudge(b.dataset.nudge, b.dataset.kind);
    for (const b of box.querySelectorAll('[data-remove]')) b.onclick = async () => {
      if (!confirm(tr(`Убрать ${nameOf(b.dataset.remove)} из пары?`, `Remove ${nameOf(b.dataset.remove)} from the pair?`))) return;
      try { await S.removeMember(b.dataset.remove); } catch (e) { toast(tr('Не получилось', 'Something went wrong')); }
    };
    for (const b of box.querySelectorAll('[data-act="share"]')) b.onclick = share;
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
    } catch (e) { console.warn(e); toast(tr('Не отправилось. Проверь интернет.', "Didn't send. Check the internet.")); }
  }

  async function share() {
    const code = S && S.state().code; if (!code) return;
    const text = tr(`Давай тренироваться вместе! Открой ${HW.ROOT}, вкладка «Вместе» → «У меня есть код», код: ${code}`,
      `Let's train together! Open ${HW.ROOT}, Together tab → "I have a code", code: ${code}`);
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
    on('create', async () => {
      if (!saveNameFromInput()) return;
      try { await S.createTeam(); subscribe(); publishNow(); draw(); } catch (e) { console.warn(e); toast(tr('Не получилось. Проверь интернет.', "Didn't work. Check the internet.")); }
    });
    on('join', async () => {
      if (!saveNameFromInput()) return;
      const code = el.querySelector('#tmCode').value;
      if (!code.trim()) return toast(tr('Введи код партнёра', "Enter your partner's code"));
      try { await S.joinTeam(code); subscribe(); publishNow(); draw(); toast(tr('Готово! Вы в паре 🤝', "Done! You're paired 🤝")); }
      catch (e) { console.warn(e); toast(e.code === 'bad-code' ? tr('Такого кода нет. Проверь буквы.', 'No such code. Check the letters.') : tr('Не получилось. Проверь интернет.', "Didn't work. Check the internet.")); }
    });
    on('share', share);
    on('leave', async () => {
      if (!confirm(tr('Выйти из пары? Партнёр перестанет видеть твой прогресс.', 'Leave the pair? Your partner will stop seeing your progress.'))) return;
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
  function profileHTML() {
    const p = HW.profile || {};
    const prog = p.program || 'calisthenics';
    return `<div class="tm"><div class="tm-card">
      <h2>${tr('Профиль', 'Profile')}</h2>
      <label class="tm-label" for="pfName">${tr('Имя', 'Name')}</label>
      <input class="tm-input" id="pfName" maxlength="30" value="${esc(p.name || '')}">
      <span class="tm-label">${tr('Язык', 'Language')}</span>
      <div class="tm-seg" role="group">${['ru', 'en'].map(l => `<button type="button" data-pf-lang="${l}" aria-pressed="${HW.lang === l}">${l === 'ru' ? 'Русский' : 'English'}</button>`).join('')}</div>
      <label class="tm-label" for="pfProg">${tr('Программа', 'Program')}</label>
      <select class="tm-input" id="pfProg">${Object.keys(HW.PROGRAMS).map(k => `<option value="${k}"${k === prog ? ' selected' : ''}>${esc(HW.programName(k))}</option>`).join('')}</select>
      ${prog === 'calisthenics' ? `<label class="tm-check"><input type="checkbox" id="pfKegel"${p.kegel ? ' checked' : ''}> ${tr('Добавить упражнения Кегеля (каждый день)', 'Include Kegel exercises (daily)')}</label>` : ''}
      <p class="tm-muted tm-small">${tr('Прогресс каждой программы сохраняется, даже если переключиться.', 'Progress in each program is kept when you switch.')}</p>
    </div></div>`;
  }
  function bindProfile(root) {
    const n = root.querySelector('#pfName');
    if (n) n.onchange = () => { HW.save({ name: n.value.trim() }); HW.team.publish(); toast(tr('Сохранено', 'Saved')); };
    for (const b of root.querySelectorAll('[data-pf-lang]')) b.onclick = () => { HW.save({ lang: b.dataset.pfLang }); HW.team.publish(); setTimeout(() => location.reload(), 50); };
    const pr = root.querySelector('#pfProg');
    if (pr) pr.onchange = () => {
      const program = pr.value;
      HW.save({ program, kegel: program === 'calisthenics' ? (HW.profile.kegel ?? true) : false });
      location.href = HW.programUrl(program);
    };
    const k = root.querySelector('#pfKegel');
    if (k) k.onchange = () => { HW.save({ kegel: k.checked }); HW.team.publish(); setTimeout(() => location.reload(), 50); };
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
