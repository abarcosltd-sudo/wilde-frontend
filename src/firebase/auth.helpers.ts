import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  onAuthStateChanged,
  deleteUser,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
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

/* ------------------------------------------------------------------ *
 * Sign-in links (passwordless)
 * ------------------------------------------------------------------ */

/**
 * Where a sign-in link lands. Must be an authorised domain in the Firebase
 * console or the send is rejected with `auth/unauthorized-continue-uri`, and
 * note that projects created after 28 April 2025 do not get localhost for
 * free — it has to be added by hand.
 */
const linkSettings = () => ({
  url: `${window.location.origin}${FINISH_SIGN_IN_PATH}`,
  // Required by Firebase, and true is the only accepted value: the link has to
  // open in the app to be completed.
  handleCodeInApp: true,
});

/** Kept in step with ROUTES.FINISH_SIGN_IN; imported here to avoid a cycle. */
const FINISH_SIGN_IN_PATH = '/auth/finish';

/**
 * The address the link was sent to, remembered so the landing page can
 * complete the sign-in without asking again.
 *
 * Firebase needs the email back when the link is used, to stop a forwarded
 * link being redeemed by whoever received it. Stored locally rather than put in
 * the link's own query string: an address in the URL would travel through
 * browser history, server logs and referrers, and Firebase explicitly warns
 * that reusing it from there invites session injection.
 */
const PENDING_EMAIL_KEY = 'wilde.signInEmail';

export const sendSignInLink = async (email: string) => {
  const address = email.trim().toLowerCase();
  await sendSignInLinkToEmail(auth, address, linkSettings());
  try {
    window.localStorage.setItem(PENDING_EMAIL_KEY, address);
  } catch {
    // Private browsing can refuse storage. Not fatal: the landing page asks
    // for the address when it finds none.
  }
};

/** Whether this URL is a sign-in link Firebase will accept. */
export const isEmailSignInLink = (url: string) => isSignInWithEmailLink(auth, url);

/** Who is signed in right now, without waiting on the auth listener. */
export const currentUser = () => auth.currentUser;

/** The address `sendSignInLink` stored, if this is the same browser. */
export const pendingSignInEmail = () => {
  try {
    return window.localStorage.getItem(PENDING_EMAIL_KEY);
  } catch {
    return null;
  }
};

/**
 * Finish a sign-in from the link in the URL.
 *
 * `email` has to match the address the link was sent to. When the link is
 * opened on a different device from the one that asked for it — requested on a
 * laptop, opened on a phone — there is nothing in local storage and the caller
 * has to ask for it, which is why this takes the address rather than reading it
 * itself.
 */
export const completeSignInFromLink = async (email: string, url: string) => {
  const cred = await signInWithEmailLink(auth, email.trim().toLowerCase(), url);
  try {
    window.localStorage.removeItem(PENDING_EMAIL_KEY);
  } catch { /* nothing to clean up */ }
  return cred;
};
