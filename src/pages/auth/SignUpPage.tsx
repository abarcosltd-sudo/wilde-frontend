import React, { useState } from 'react';
import { IonPage, IonContent } from '@ionic/react';
import { useHistory, Link } from 'react-router-dom';
import { signUp, deleteJustCreatedUser } from '@/firebase/auth.helpers';
import { createDocument } from '@/firebase/firestore.helpers';
import { ROUTES, legalRoute } from '@/constants';
import { Collections } from '@/firebase/firestore.helpers';
import Button from '@/components/ui/Button';
import PasswordInput from '@/components/ui/PasswordInput';
import { AUTH_INPUT_CLASS } from '@/pages/auth/authInput';
import { useUiStore } from '@/store/slices/uiStore';
import { OPERATOR, LEGAL_LAST_UPDATED } from '@/features/legal/operator';
import { createProfileOrRollback } from '@/features/auth/createProfileOrRollback';

const SignUpPage: React.FC = () => {
  const history = useHistory();
  const showToast = useUiStore(s => s.showToast);
  /**
   * Starts false and is never pre-ticked. Consent that arrives by default is
   * not consent, and a box the user had to find and click is the only record
   * we have that they were shown the Terms at all.
   */
  const [accepted, setAccepted] = useState(false);

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const get = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
    if (!accepted) {
      showToast('Please accept the Terms and Privacy Policy to continue', 'warning');
      return;
    }
    try {
      const cred = await signUp(get('email'), get('password'));

      /**
       * The account exists from here on, so the profile write needs its own
       * rollback. Without one, a failed profile write leaves an account with
       * no profile: the person is told sign-up failed, but their email is now
       * taken, so trying again returns "email already in use" and they are
       * stuck. Firebase has no transaction spanning Auth and Firestore, so
       * undoing the first write by hand is the only way to keep the two in
       * step.
       */
      const outcome = await createProfileOrRollback({
        writeProfile: () => createDocument(Collections.USERS, {
          displayName: get('displayName'),
          username: get('username'),
          // Email is intentionally not stored here — see the note on `User`.
          roles: [], isPremium: false,
          followersCount: 0, followingCount: 0, worksCount: 0, totalSales: 0, streakCount: 0,
          /**
           * Which version of the Terms this account agreed to, and when. Without
           * it we could not show, later, that a given user ever saw them — and a
           * consent you cannot evidence is one you do not have.
           */
          termsAcceptedAt: new Date().toISOString(),
          termsVersion: LEGAL_LAST_UPDATED,
        }, cred.user.uid),
        deleteAccount: () => deleteJustCreatedUser(cred.user),
      });

      if (outcome.status === 'orphaned') {
        /**
         * Account created, profile not, and the rollback failed too. "Try
         * again" would be wrong — the email is taken, so a second attempt
         * cannot succeed — so say what is true and give them a way out.
         */
        showToast(
          'Your account was created but your profile could not be saved, and we could '
          + `not undo it. Please contact ${OPERATOR.supportEmail} — signing up again with `
          + 'this email will not work.',
          'danger',
        );
        return;
      }
      if (outcome.status === 'rolled-back') {
        // Nothing was left behind, so the ordinary message is accurate and
        // trying again will work.
        throw outcome.error;
      }

      showToast('Welcome to WILDE! Your account has been created.', 'success');
      history.replace(ROUTES.ONBOARDING);
    } catch (err: any) {
      showToast(`Sign up failed. ${err?.message || 'Something went wrong. Please try again.'}`, 'danger');
    }
  };

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div className="flex flex-col gap-3 max-w-sm mx-auto pt-12">
          <img src="/wilde_logo2.png" alt="WILDE" className="w-20 h-20 mx-auto object-contain" />
          <form onSubmit={handleSignUp} className="flex flex-col gap-3">
            <label htmlFor="displayName" className="text-xs text-wilde-muted">Full name</label>
            <input id="displayName" name="displayName" placeholder="Your full name" autoComplete="name"
              className={AUTH_INPUT_CLASS} />
            <label htmlFor="username" className="text-xs text-wilde-muted">Username</label>
            <input id="username" name="username" placeholder="@yourhandle" autoComplete="username"
              className={AUTH_INPUT_CLASS} />
            <label htmlFor="signup-email" className="text-xs text-wilde-muted">Email</label>
            <input id="signup-email" name="email" type="email" placeholder="you@example.com" autoComplete="email"
              className={AUTH_INPUT_CLASS} />
            <label htmlFor="signup-password" className="text-xs text-wilde-muted">Password</label>
            <PasswordInput id="signup-password" name="password" placeholder="••••••••" autoComplete="new-password"
              className={AUTH_INPUT_CLASS} />
            <label htmlFor="accept-terms" className="flex items-start gap-2.5 cursor-pointer py-1">
              <input
                id="accept-terms"
                name="acceptTerms"
                type="checkbox"
                checked={accepted}
                onChange={e => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong
                  focus-visible:ring-offset-1 focus-visible:ring-offset-wilde-surface" />
              <span className="text-xs leading-snug text-wilde-muted">
                {`I'm at least ${OPERATOR.minimumAge} and I agree to the `}
                <Link to={legalRoute('terms')} className="font-semibold text-brand underline underline-offset-2">
                  Terms of Service
                </Link>
                {' and the '}
                <Link to={legalRoute('privacy')} className="font-semibold text-brand underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {/* Disabled rather than hidden, so the reason the button won't work
                is visible next to it instead of being discovered by clicking. */}
            <Button type="submit" expand="block" disabled={!accepted}>Create Account</Button>
          </form>
          <p className="text-center text-sm text-wilde-muted">
            {'Already have an account? '}
            <button className="underline" onClick={() => history.push(ROUTES.SIGN_IN)}>Sign In</button>
          </p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SignUpPage;
