import { useEffect } from 'react';
import { subscribeToAuth, signOut } from '@/firebase/auth.helpers';
import { getDocument, createDocument } from '@/firebase/firestore.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { Collections } from '@/firebase/firestore.helpers';
import { generateUsername } from '@/utils/username';
import { User } from '@/types';

export const useAuth = () => {
  const store = useAuthStore();

  useEffect(() => {
    const unsub = subscribeToAuth(async (fbUser) => {
      /**
       * Back to loading on *every* auth change, not just the first.
       *
       * `isLoading` starts true, so the first resolution is covered: the guards
       * render nothing until the profile read below finishes. But it was only
       * ever set false, never true again — so on a second sign-in within the
       * same page session (sign out, sign back in) the guards were live while
       * the read was still in flight. They saw a session with no profile, which
       * is precisely the signal for "needs onboarding", and sent a fully
       * onboarded member back to onboarding. A page refresh appeared to fix it
       * because that took the cold-load path again.
       *
       * Setting it here makes the window closed on every transition instead of
       * only the first one.
       */
      store.setLoading(true);
      store.setFirebaseUser(fbUser);
      try {
        if (fbUser) {
          let profile = await getDocument<User>(Collections.USERS, fbUser.uid);
          const isOAuth = fbUser.providerData.some(p => p.providerId !== 'password');
          if (!profile && isOAuth) {
            try {
              await createDocument(Collections.USERS, {
                displayName: fbUser.displayName || 'New Creative',
                // Never derived from the email address: the Users document is
                // world-readable, so email stays in Firebase Auth only.
                username:    generateUsername(fbUser.displayName, fbUser.uid),
                // Omitted when absent: Firestore rejects an undefined value
                // outright. Google accounts nearly always carry a photo, which
                // is why this never bit here — a provider without one would
                // have failed the whole write.
                ...(fbUser.photoURL ? { photoURL: fbUser.photoURL } : {}),
                roles: [], isPremium: false,
                followersCount: 0, followingCount: 0, worksCount: 0, totalSales: 0, streakCount: 0,
              }, fbUser.uid);
            } catch (err) {
              /**
               * A denied write here means the closed-beta gate in
               * firestore.rules turned them away, not that anything broke. They
               * keep the session and fall through with no profile, which the
               * guards read as "go to onboarding" — and onboarding is what
               * tells them WILDE is invite-only. Signing them out with an error
               * would send an uninvited person round the same loop forever, and
               * tell an invited one their account was broken when it is not.
               */
              const code = (err as { code?: string })?.code;
              if (code === 'permission-denied') {
                store.setUser(null);
                return;
              }
              // Anything else is a real failure. Left alone that is a dead end:
              // Firebase says signed in, the app says nobody is, and the
              // sign-in screen stays up with no explanation. Say so and sign
              // out, so the next attempt starts clean.
              console.error('Failed to create profile for new Google user:', err);
              useUiStore.getState().showToast(
                "We couldn't finish setting up your account. Please try signing in again.", 'danger');
              await signOut();
              store.setUser(null);
              return;
            }
            profile = await getDocument<User>(Collections.USERS, fbUser.uid);
          }
          store.setUser(profile ? { ...profile, uid: fbUser.uid } : null);
        } else {
          store.clear();
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
        store.setUser(null);
      } finally {
        store.setLoading(false);
      }
    });
    return unsub;
  }, []);

  return {
    user: store.user,
    isLoading: store.isLoading,
    isAuthenticated: !!store.user,
  };
};
