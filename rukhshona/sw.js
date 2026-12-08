// Service worker for the older "Мамин тонус" home-screen icon (/rukhshona/).
// Same logic as the main app: shared/sw-core.js.
self.HW_CACHE = 'mt-v2';
self.HW_APP_ROOT = new URL('../', self.location.href).href;
importScripts('../shared/sw-core.js');
