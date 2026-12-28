import React, { useEffect, useRef, useState } from 'react';
import { IonPage, IonContent, IonSpinner } from '@ionic/react';
import { useHistory } from 'react-router-dom';

import {
  isEmailSignInLink,
  pendingSignInEmail,
  completeSignInFromLink,
  currentUser,
} from '@/firebase/auth.helpers';
import { ROUTES } from '@/constants';
import Button from '@/components/ui/Button';
import { AUTH_INPUT_CLASS } from '@/pages/auth/authInput';

/**
 * Where a passwordless sign-in link lands.
 *
 * Three things can be true when someone arrives here, and each needs a
 * different screen:
 *
 *  - The link is good and this is the browser that asked for it. Nothing to do
 *    but complete the sign-in, which is the common case and shows a spinner.
 *  - The link is good but the address is not on hand — requested on a laptop,
 *    opened on a phone. Firebase requires the address back before it will
 *    redeem the link, so it has to be asked for. This is a check, not an
 *    obstacle: it is what stops a forwarded link signing in whoever received
 *    it.
 *  - The link is stale or malformed. Links expire, and a second use of one that
 *    already worked is rejected, so this is ordinary rather than exceptional.
 *
 * Signing in is all this page does. Where the person goes next is decided by
 * the guards once a profile is loaded, and by onboarding when there is none —
 * which is every member of the Wilde 100 on their first visit.
 */
type Phase = 'working' | 'need-email' | 'failed';

const FinishSignInPage: React.FC = () => {
  const history = useHistory();
  const [phase, setPhase] = useState<Phase>('working');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');

  const finish = async (address: string) => {
    setPhase('working');
    try {
      await completeSignInFromLink(address, window.location.href);
      /**
       * Deliberately not navigating to Home. A first-time invitee has no
       * profile yet, and the guards send them to onboarding; sending them to
       * Home here would bounce them straight back out again. Splash decides.
       */
      history.replace(ROUTES.SPLASH);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      /**
       * A sign-in link is single use, so a second attempt on the same URL
       * always fails — even though the first one worked. That happens on a
       * refresh of this page, and in development on every load, because
       * StrictMode runs effects twice. Reporting a failure to someone who is
       * now signed in would be both wrong and alarming, so the session is
       * what decides, not the second attempt's error.
       */
      if (currentUser()) {
        history.replace(ROUTES.SPLASH);
        return;
      }
      console.error('Sign-in link failed:', code, err);
      setProblem(
        code === 'auth/invalid-email'
          ? 'That address does not match the one this link was sent to.'
          : code === 'auth/expired-action-code'
            ? 'This link has expired. Ask for a new one and it will work.'
            /**
             * `email-already-in-use` turns up when a spent link is opened a
             * second time: the account it created already exists, so Firebase
             * reports the collision rather than a bad code. Same situation for
             * the person, so it gets the same words.
             */
            : code === 'auth/invalid-action-code' || code === 'auth/email-already-in-use'
              ? 'This link has already been used, or is no longer valid. '
                + 'Ask for a new one.'
              : 'We could not finish signing you in with this link.',
      );
      setPhase('failed');
    }
  };

  // Guards the one-time code against a second redemption attempt. StrictMode
  // runs this effect twice in development, and the second run would otherwise
  // spend a code the first run already used.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!isEmailSignInLink(window.location.href)) {
      setProblem('This is not a sign-in link, or it is no longer valid.');
      setPhase('failed');
      return;
    }
    const known = pendingSignInEmail();
    if (known) void finish(known);
    else setPhase('need-email');
    // Runs once, against the URL the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div className="flex flex-col gap-4 max-w-sm mx-auto pt-16">
          <img src="/wilde_logo2.png" alt="WILDE" className="w-20 h-20 mx-auto object-contain" />

          {phase === 'working' && (
            <div className="flex flex-col items-center gap-3 pt-6">
              <IonSpinner />
              <p className="text-sm text-wilde-muted">Signing you in…</p>
            </div>
          )}

          {phase === 'need-email' && (
            <form
              onSubmit={(e) => { e.preventDefault(); void finish(email); }}
              className="flex flex-col gap-3"
            >
              <p className="text-sm text-wilde-muted">
                Confirm the address this link was sent to. We ask because you opened
                it on a different device from the one that requested it.
              </p>
              <label htmlFor="link-email" className="text-xs text-wilde-muted">Email</label>
              <input
                id="link-email" type="email" autoComplete="email" required
                value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" className={AUTH_INPUT_CLASS}
              />
              <Button type="submit" expand="block">Continue</Button>
            </form>
          )}

          {phase === 'failed' && (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-wilde-black">{problem}</p>
              <Button expand="block" onClick={() => history.replace(ROUTES.SIGN_IN)}>
                Back to sign in
              </Button>
            </div>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default FinishSignInPage;
