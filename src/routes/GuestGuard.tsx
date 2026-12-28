import React from 'react';
import { Route, Redirect, RouteComponentProps } from 'react-router-dom';
import { useAuthStore } from '@/store/slices/authStore';
import { ROUTES } from '@/constants';

interface GuestGuardProps {
  path: string;
  component: React.ComponentType<RouteComponentProps>;
}

/**
 * Someone signed in but without a profile is not a guest, even though `user` is
 * null. Left to fall through they would be shown the sign-in form again and
 * could sit there asking for sign-in links that change nothing, because the
 * session they are missing is not the problem — the profile is. They go to
 * onboarding; see the note in AuthGuard.
 */
const GuestGuard: React.FC<GuestGuardProps> = ({ component: Component, ...rest }) => {
  const { user, firebaseUser } = useAuthStore();
  return (
    <Route
      {...rest}
      render={props => {
        if (user) return <Redirect to={ROUTES.HOME} />;
        if (firebaseUser) return <Redirect to={ROUTES.ONBOARDING} />;
        return <Component {...props} />;
      }}
    />
  );
};

export default GuestGuard;
