// Only the Firebase pieces the app uses. Bundled into shared/vendor/firebase.js.
export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, connectFirestoreEmulator,
  doc, collection, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, onSnapshot, query, where, orderBy, limit,
  serverTimestamp, arrayUnion, arrayRemove, deleteField, Timestamp,
} from 'firebase/firestore';
export { getMessaging, getToken, deleteToken, isSupported as messagingSupported } from 'firebase/messaging';
