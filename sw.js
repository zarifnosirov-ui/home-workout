// Service worker for the whole app. Logic lives in shared/sw-core.js.
// Bump the version when you want phones to re-download everything for offline use.
self.HW_CACHE = 'hw-v4';
self.HW_APP_ROOT = new URL('./', self.location.href).href;
importScripts('shared/sw-core.js');
