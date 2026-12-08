// Firebase settings for syncing progress between partners.
// Fill these in once (see SETUP.md). These values are not secret: they only identify
// the project; access is controlled by firestore.rules.
// While apiKey is empty, the app works fully offline and the "Together" tab explains setup.
window.HW_FIREBASE = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
  // Project settings → Cloud Messaging → Web Push certificates → Key pair
  vapidKey: '',
};
