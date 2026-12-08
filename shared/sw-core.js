// Service worker logic shared by every entry point (root app and the older /rukhshona/ install).
// The importing file sets self.HW_CACHE (cache name, e.g. 'hw-v3') and self.HW_APP_ROOT
// (URL of the app's root folder) before importScripts.
// - caches the app so it opens instantly and works without internet (network first, cache when offline)
// - shows push notifications ("Rukhshona nudged you", "Zarif finished a workout")
// Workout data is NOT here: it is stored on the phone in localStorage.
const APP_ROOT = self.HW_APP_ROOT;
const CACHE = self.HW_CACHE;
const PREFIX = CACHE.split('-')[0] + '-';
const SHELL = [
  '', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'shared/profile.js', 'shared/team.js', 'shared/team.css', 'shared/hub.css', 'shared/theme.css', 'shared/sync.js',
  'shared/firebase-config.js', 'shared/vendor/firebase.js',
  'calisthenics/', 'calisthenics/index.html', 'calisthenics/app.js', 'calisthenics/program.js', 'calisthenics/styles.css',
  'postpartum/', 'postpartum/index.html', 'postpartum/app.js', 'postpartum/app.css', 'postpartum/en.js',
  'rukhshona/', 'rukhshona/index.html',
].map(p => new URL(p, APP_ROOT).href);

self.addEventListener('install', e => {
  // add one by one so a single missing file does not break offline mode
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  // only remove OUR old caches: the other entry point keeps its own
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(r => r || caches.match(new URL('index.html', e.request.url).href))
    .then(r => r || caches.match(new URL('index.html', APP_ROOT).href))));
});

// Push messages are sent by the Cloud Function in functions/index.js (via Firebase Cloud Messaging).
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { data: { body: e.data && e.data.text() } }; }
  const n = d.notification || {}, data = d.data || {};
  const title = data.title || n.title || 'Workout';
  const body = data.body || n.body || '';
  e.waitUntil(self.registration.showNotification(title, {
    body, tag: data.tag || 'hw', renotify: true,
    icon: new URL('icon-192.png', APP_ROOT).href, badge: new URL('icon-192.png', APP_ROOT).href,
    data: { url: self.registration.scope },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
