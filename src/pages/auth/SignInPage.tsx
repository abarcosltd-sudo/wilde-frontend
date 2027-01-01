import React, { useState } from 'react';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { logoGoogle, mailOutline } from 'ionicons/icons';
import { useHistory, Link } from 'react-router-dom';
import { signIn, signInWithGoogle, sendSignInLink } from '@/firebase/auth.helpers';
import { ROUTES, legalRoute } from '@/constants';
import Button from '@/components/ui/Button';
import PasswordInput from '@/components/ui/PasswordInput';
import { AUTH_INPUT_CLASS } from '@/pages/auth/authInput';
import { googleSignInError } from '@/utils/authErrors';
import { useUiStore } from '@/store/slices/uiStore';
import { PASSWORDLESS_ONLY } from '@/features/auth/authMode';

const SignInPage: React.FC = () => {
  const history = useHistory();
  const showToast = useUiStore(s => s.showToast);
  const [isGoogleBusy, setGoogleBusy] = useState(false);
  const [isLinkBusy, setLinkBusy] = useState(false);

  /**
   * `signInWithPopup` has to start synchronously inside the tap, or browsers
   * treat the popup as unsolicited and block it. Nothing is awaited before it.
   *
   * Success needs no navigation here: signing in loads the profile, and
   * `GuestGuard` sends anyone with one on to Home. Failure used to be an
   * unhandled promise rejection, so a blocked or closed popup left the button
   * looking dead with nothing on screen.
   */
  const handleGoogle = async () => {
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message = googleSignInError(err);
      if (message) {
        // The code is what support needs; the person sees the plain-words message.
        console.error('Google sign-in failed:', (err as { code?: string })?.code, err);
        // Title and detail are joined: a toast has one line, and the detail is
        // the part that says what to do about it.
        showToast(`${message.title}. ${message.text}`, 'danger');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  /**
   * Sends a passwordless sign-in link to whatever is in the email field.
   *
   * The confirmation is deliberately the same whether or not the address was
   * invited, and whether or not it has an account. Firebase will mail a working
   * link to any address, so a different message for an invited one would let
   * anyone check who is in the Wilde 100 by typing addresses. The allowlist is
   * enforced in firestore.rules.
   */
  const handleEmailLink = async () => {
    // Two things can start this — the button and Enter in the field — so a
    // second call while one is in flight is ignored rather than sending twice.
    if (isLinkBusy) return;
    const field = document.getElementById('email') as HTMLInputElement | null;
    const email = field?.value.trim() ?? '';
    if (!email) {
      showToast('Enter your email address first, then ask for the link.', 'warning');
      field?.focus();
      return;
    }
    setLinkBusy(true);
    try {
      await sendSignInLink(email);
      showToast(
        `If that address can sign in, a link is on its way to ${email}. `
        + 'Open it on this device if you can.', 'success',
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      console.error('Sign-in link request failed:', code, err);
      showToast(
        code === 'auth/invalid-email'
          ? 'That does not look like an email address.'
          : 'We could not send a sign-in link just now. Please try again.',
        'danger',
      );
    } finally {
      setLinkBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = (form.elements.namedItem('email') as HTMLInputElement).value;
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;
    try {
      await signIn(email, password);
      // Navigates immediately rather than waiting out a 1.5s modal: a toast
      // does not block, and it rides along to Home.
      showToast('Welcome to WILDE', 'success');
      history.replace(ROUTES.HOME);
    } catch (err: any) {
      // Keeps the framing the modal's title used to carry. The detail is still
      // Firebase's own wording — see the note in the reply about mapping it.
      showToast(`Sign in failed. ${err?.message || 'Invalid email or password.'}`, 'danger');
    }
  };

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div className="flex flex-col gap-4 max-w-sm mx-auto pt-16">
          <img src="/wilde_logo2.png" alt="WILDE" className="w-20 h-20 mx-auto object-contain" />
          {/*
            With no password field there is nothing for the submit handler to
            read, so the form asks for a link instead. Left on handleSignIn it
            would read the password element and throw on null.
          */}
          <form
            onSubmit={PASSWORDLESS_ONLY
              ? (e => { e.preventDefault(); void handleEmailLink(); })
              : handleSignIn}
            className="flex flex-col gap-3"
          >
            <label htmlFor="email" className="text-xs text-wilde-muted">Email</label>
            {/*
              Enter is wired to the key rather than left to the form. The only
              control here is an ion-button, whose real button sits in shadow
              DOM, so the browser's implicit-submission rule cannot see a
              submit control in this form and never fires one — verified in
              the browser, where neither Enter nor the button reached the
              handler through onSubmit.
            */}
            <input id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email"
              className={AUTH_INPUT_CLASS}
              onKeyDown={PASSWORDLESS_ONLY
                ? (e => { if (e.key === 'Enter') { e.preventDefault(); void handleEmailLink(); } })
                : undefined} />
            {!PASSWORDLESS_ONLY && (
              <>
                <label htmlFor="password" className="text-xs text-wilde-muted">Password</label>
                <PasswordInput id="password" name="password" placeholder="••••••••" autoComplete="current-password"
                  className={AUTH_INPUT_CLASS} />
                <button type="button"
                  onClick={() => history.push(ROUTES.FORGOT_PASSWORD)}
                  className="text-right text-xs text-wilde-muted underline min-h-11">
                  Forgot Password?
                </button>
                <Button type="submit" expand="block">Sign In</Button>
              </>
            )}
            {/*
              Driven by onClick, not by being the form's submit control: an
              ion-button typed submit did not reach onSubmit when clicked.

              Filled rather than outline: an outline button reads as the
              secondary choice, and during the beta there is no primary one.
            */}
            {PASSWORDLESS_ONLY && (
              <Button expand="block" onClick={handleEmailLink} isLoading={isLinkBusy}>
                <IonIcon icon={mailOutline} aria-hidden="true" className="mr-2" />
                Email me a sign-in link
              </Button>
            )}
          </form>
          {!PASSWORDLESS_ONLY && (
            <Button variant="outline" expand="block" onClick={handleGoogle} isLoading={isGoogleBusy}>
              <IonIcon icon={logoGoogle} aria-hidden="true" className="mr-2" />
              Continue with Google
            </Button>
          )}
          {/*
            Reads the email already typed above rather than asking for it twice.
            Deliberately says nothing about whether the address is on the list:
            Firebase sends a link to any address, and telling an untrusted
            caller which ones are invited would turn this into a way to
            enumerate the cohort. The gate is in firestore.rules, where a
            visitor cannot reach it.
          */}
          {!PASSWORDLESS_ONLY && (
            <Button variant="outline" expand="block" onClick={handleEmailLink} isLoading={isLinkBusy}>
              <IonIcon icon={mailOutline} aria-hidden="true" className="mr-2" />
              Email me a sign-in link
            </Button>
          )}
          {/* Both remaining ways in create the account if none exists, so this
              page is a sign-up route whatever it is called. The sign-up form
              has a consent box and these paths cannot: a Google account is
              made inside the popup, and a sign-in link is redeemed before any
              form is shown. Onboarding asks a link user to accept before it
              writes their profile, and stating the terms directly beneath the
              control that accepts them covers the gap in the meantime. */}
          <p className="text-center text-xs leading-snug text-wilde-muted -mt-1">
            {'By continuing you agree to the '}
            <Link to={legalRoute('terms')} className="font-semibold text-brand underline underline-offset-2">
              Terms
            </Link>
            {' and the '}
            <Link to={legalRoute('privacy')} className="font-semibold text-brand underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
          {/* Hidden with the rest of the password flow: it leads to a form
              whose whole purpose is choosing a password, and during the beta
              an account comes from an invite rather than from signing up. */}
          {!PASSWORDLESS_ONLY && (
            <p className="text-center text-sm text-wilde-muted">
              {'Do not have an account? '}
              <button className="underline text-wilde-black"
                onClick={() => history.push(ROUTES.SIGN_UP)}>Create Account</button>
            </p>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SignInPage;
