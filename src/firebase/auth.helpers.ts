import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  onAuthStateChanged,
  deleteUser,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth } from './config';

export const signIn = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email, password);

export const signUp = (email: string, password: string) =>
  createUserWithEmailAndPassword(auth, email, password);

export const signOut = () => fbSignOut(auth);

/**
 * Undo an account that was just created.
 *
 * Sign-up is two writes — the Auth account, then the Users profile — and only
 * the first is atomic. When the profile write fails there is an account with
 * no profile: the person is told sign-up failed, but the email is taken, so
 * retrying it returns "email already in use" and there is no way forward. One
 * such account already exists in this project.
 *
 * Deleting needs a recent sign-in, which creating the account just provided,
 * so this only works promptly after `signUp` — it is a rollback, not a
 * general "delete my account".
 */
export const deleteJustCreatedUser = (user: FirebaseUser) => deleteUser(user);

export const signInWithGoogle = () =>
  signInWithPopup(auth, new GoogleAuthProvider());

export const resetPassword = (email: string) =>
  sendPasswordResetEmail(auth, email);

export const subscribeToAuth = (cb: (user: FirebaseUser | null) => void) =>
  onAuthStateChanged(auth, cb);
