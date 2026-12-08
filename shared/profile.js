// Shared profile for both programs: language, name, gender, chosen program, Kegel on/off.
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
  document.documentElement.lang = HW.lang;
})();
