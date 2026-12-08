// Shared profile for both programs: language, name, gender, chosen program, Kegel on/off, theme.
// Also keeps several profiles on one phone (HW.profiles) and applies the light/dark theme.
// Loaded as a classic script before each program's own code. Exposes window.HW.
(function () {
  'use strict';
  const KEY = 'hw_profile';
  const script = document.currentScript;
  const ROOT = new URL('../', script ? script.src : location.href).href; // app root, e.g. https://…/home-workout/

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
  function has(k) { try { return localStorage.getItem(k) != null; } catch { return false; } }
  const navLang = () => (/^ru|^tg|^uz|^kk|^ky|^be|^uk/i.test(navigator.language || '') ? 'ru' : 'en');

  const HW = window.HW = {
    ROOT,
    profile: read(),
    get lang() { return (HW.profile && HW.profile.lang) || navLang(); },
    // tr('Русский', 'English')
    tr(ru, en) { return HW.lang === 'en' ? en : ru; },
    // Russian plural: plural(5, 'день', 'дня', 'дней'); English: plural(5, 'day', 'days')
    plural(n, a, b, c) {
      n = Math.abs(n);
      if (c === undefined) return n === 1 ? a : b;
      const m = n % 100, m1 = n % 10;
      if (m > 10 && m < 20) return c;
      if (m1 > 1 && m1 < 5) return b;
      if (m1 === 1) return a;
      return c;
    },
    save(patch) {
      HW.profile = Object.assign({}, HW.profile || {}, patch);
      try { localStorage.setItem(KEY, JSON.stringify(HW.profile)); } catch {}
      document.documentElement.lang = HW.lang;
      return HW.profile;
    },
    programUrl(program) { return ROOT + (program === 'postpartum' ? 'postpartum/' : 'calisthenics/'); },
    PROGRAMS: {
      calisthenics: { ru: 'Калистеника', en: 'Calisthenics' },
      postpartum: { ru: 'Восстановление после родов', en: 'Postpartum recovery' },
    },
    programName(p, lang) { const x = HW.PROGRAMS[p] || HW.PROGRAMS.calisthenics; return x[lang || HW.lang]; },
    // Called by a program page on load. Makes sure a profile exists for people who used
    // the app before profiles existed (their data is kept). Returns false if the page should
    // send the person to the start screen instead.
    ensureProfile(program) {
      if (HW.profile && HW.profile.program) return true;
      if (program === 'calisthenics' && has('hw_data')) {
        HW.save({ program, gender: 'm', lang: 'en', kegel: true, name: '' });
        return true;
      }
      if (program === 'postpartum') {
        const legacy = has('mamin-tonus-v1');
        // the postpartum app was first made for Rukhshona; keep greeting her by name
        HW.save({ program, gender: 'f', lang: legacy ? 'ru' : navLang(), kegel: false, name: legacy ? 'Рухшона' : '' });
        return true;
      }
      return false;
    },
    // where the profile's program lives; used by pages to redirect if the person switched program
    goToProgram() { location.replace(HW.programUrl(HW.profile.program)); },
  };
  // ---------- theme: 'auto' (follow the phone), 'light' or 'dark' ----------
  HW.applyTheme = function () {
    const t = HW.profile && HW.profile.theme, root = document.documentElement;
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    for (const m of document.querySelectorAll('meta[name="theme-color"]')) { m.removeAttribute('media'); m.content = dark ? '#121212' : '#ffffff'; }
  };

  // ---------- several profiles on one phone ----------
  // The active profile's data lives in the usual keys, so the programs need no changes.
  // Switching moves those keys into a stash under the old profile's id and brings the other back.
  // Each extra profile gets its own Firebase app name (fbApp), i.e. its own anonymous account,
  // so two profiles on one phone can pair with each other.
  const PROFILE_KEYS = ['hw_profile', 'hw_data', 'mamin-tonus-v1', 'hw_team', 'hw_rewards_seen', 'hw_nudged'];
  const SET = 'hw_profiles';
  const readSet = () => { try { return JSON.parse(localStorage.getItem(SET)) || { stash: {} }; } catch { return { stash: {} }; } };
  const writeSet = v => { try { localStorage.setItem(SET, JSON.stringify(v)); } catch (e) { alert(e.message); throw e; } };
  const newId = () => Math.random().toString(36).slice(2, 10);
  const snapshot = () => { const o = {}; for (const k of PROFILE_KEYS) { const v = localStorage.getItem(k); if (v != null) o[k] = v; } return o; };
  const clearKeys = () => { for (const k of PROFILE_KEYS) localStorage.removeItem(k); };
  const card = (p, active) => ({ id: p.id, name: p.name || '', program: p.program, kegel: !!p.kegel, active });
  if (HW.profile && !HW.profile.id) HW.save({ id: newId() }); // the first profile keeps the default Firebase account

  HW.profiles = {
    list() {
      const out = [];
      if (HW.profile && HW.profile.setupDone) out.push(card(HW.profile, true));
      for (const [id, data] of Object.entries(readSet().stash)) {
        try { out.push(card(Object.assign(JSON.parse(data.hw_profile), { id }), false)); } catch {}
      }
      return out;
    },
    // put the current profile away (if it is finished) and open another one
    switchTo(id) {
      const set = readSet(), target = set.stash[id];
      if (!target) return;
      if (HW.profile && HW.profile.setupDone) set.stash[HW.profile.id] = snapshot();
      delete set.stash[id];
      writeSet(set);
      clearKeys();
      for (const [k, v] of Object.entries(target)) localStorage.setItem(k, v);
      HW.profile = read();
      HW.goToProgram();
    },
    // start a new person from the start screen
    add() {
      const set = readSet();
      if (HW.profile && HW.profile.setupDone) set.stash[HW.profile.id] = snapshot();
      writeSet(set);
      clearKeys();
      const id = newId(), keep = { lang: HW.lang, theme: HW.profile && HW.profile.theme };
      HW.profile = null; // a clean profile: only language and theme carry over
      HW.save({ id, fbApp: 'p-' + id, ...keep });
      location.href = ROOT;
    },
    remove(id) { const set = readSet(); delete set.stash[id]; writeSet(set); },
    // profiles that are put away (used by the start screen to offer "go back")
    stashed() { return HW.profiles.list().filter(p => !p.active); },
  };

  document.documentElement.lang = HW.lang;
  HW.applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', HW.applyTheme);
})();
