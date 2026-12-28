import React from 'react';
import { Route, Redirect, RouteProps } from 'react-router-dom';
import { useAuthStore } from '@/store/slices/authStore';
import { ROUTES } from '@/constants';

/**
 * There are three states here, not two.
 *
 * Signed out is a redirect to sign-in, and signed in with a profile passes
 * through. The third is signed in *without* a profile: Firebase has a session
 * but no Users document exists for it, so the app has nobody to show. That
 * happens to every passwordless invitee on their first visit — the account is
 * created by the sign-in link, and nothing has asked them their name yet.
 *
 * Sending them to sign-in would be a loop: they are already signed in, so they
 * would ask for another link, redeem it, and arrive back here unchanged. They
 * go to onboarding, which is where a profile gets made.
 */
const AuthGuard: React.FC<RouteProps> = ({ children, ...rest }) => {
  const { user, firebaseUser, isLoading } = useAuthStore();
  if (isLoading) return null;
  return (
    <Route {...rest}>
      {user
        ? children
        : <Redirect to={firebaseUser ? ROUTES.ONBOARDING : ROUTES.SIGN_IN} />}
    </Route>
  );
};

export default AuthGuard;
