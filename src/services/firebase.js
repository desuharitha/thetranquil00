import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Object.values(config).every(Boolean);
const app = firebaseConfigured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export function accountError(error) {
  const messages = {
    'auth/popup-blocked': 'Allow the Google sign-in popup, then try again.',
    'auth/unauthorized-domain': 'This website domain needs to be authorized in Firebase Authentication.',
    'auth/operation-not-allowed': 'Enable Google sign-in in Firebase Authentication.',
    'auth/network-request-failed': 'Check your connection, then try Google sign-in again.',
    'permission-denied': 'Library access was denied. Check the Firestore security rules.',
    'resource-exhausted': 'The library storage quota has been reached. Try again later.',
    'unavailable': 'Cloud sync is unavailable. Check your connection and retry.',
  };
  return messages[error.code] ?? 'The account service could not complete this request. Please retry.';
}
