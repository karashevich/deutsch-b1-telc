import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

import { firebaseConfig } from './firebase-config.mjs';

const auth = getAuth(initializeApp(firebaseConfig));

export function watchGoogleProfile(onChange) {
  return onAuthStateChanged(auth, onChange);
}

export function signInWithGoogle() {
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export function signOutFromGoogleProfile() {
  return signOut(auth);
}
