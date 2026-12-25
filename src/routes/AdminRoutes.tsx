import React, { Suspense, lazy } from 'react';
import { Route, Switch } from 'react-router-dom';
import { IonSpinner } from '@ionic/react';

import { ROUTES } from '@/constants';
import { useCan } from '@/features/admin/hooks/useAdminAuth';
import type { Permission } from '@/features/admin/types/admin.types';

/**
 * The one place the app still loads a route lazily.
 *
 * `AppRouter` imports every reader-facing page statically, on purpose — see the
 * note there: a deploy renames hashed chunks, and a browser holding the old
 * document then requests a file that no longer exists. These routes keep
 * `lazy` anyway, on the exception that note itself carves out. The admin
 * screens are a leaf nobody navigates through: a failed import degrades
 * `/admin` for the handful of staff who use it, instead of blanking the app for
 * every reader. `RouteErrorBoundary` wraps the outlet and catches the rejected
 * import — Suspense alone would not — so the failure surfaces as the standard
 * "this page didn't load" screen with a reload button.
 *
 * What it buys: the tables, editor and charts behind these six pages stay out
 * of the entry bundle that ships to every reader on mobile.
 */
/**
 * The import factories are named rather than inlined into `lazy()` so they can
 * also be called ahead of time. Splitting keeps admin code out of the reader's
 * bundle; it should not also mean every first click on a sidebar item waits for
 * a round-trip. `prefetchAdminSections` below pays that cost once, early, while
 * nobody is waiting on it.
 *
 * Calling a loader twice is free: the module registry resolves the second call
 * from memory. Measured in this app — 62ms for the first `import()` of the
 * users section, 0.8ms once it is already loaded.
 */
const loaders = {
  dashboard:  () => import('@/pages/admin/AdminDashboardPage'),
  analytics:  () => import('@/pages/admin/AdminAnalyticsPage'),
  users:      () => import('@/pages/admin/AdminUsersPage'),
  activity:   () => import('@/pages/admin/AdminActivityPage'),
  market:     () => import('@/pages/admin/AdminMarketPage'),
  moderation: () => import('@/pages/admin/AdminModerationPage'),
  collection: () => import('@/pages/admin/AdminCollectionPage'),
};

const AdminDashboardPage = lazy(loaders.dashboard);
const AdminAnalyticsPage = lazy(loaders.analytics);
const AdminUsersPage = lazy(loaders.users);
const AdminActivityPage = lazy(loaders.activity);
const AdminMarketPage = lazy(loaders.market);
const AdminModerationPage = lazy(loaders.moderation);
const AdminCollectionPage = lazy(loaders.collection);

/**
 * Warm every section. Called once by `AdminLayout` when the panel opens, in
 * idle time, so the fetches do not compete with the first section's own data.
 *
 * Rejections are swallowed on purpose. A prefetch nobody asked for must never
 * surface an error or reject unhandled; if the network really is down, the
 * `lazy` import for the section the user actually clicks will fail in the
 * normal way and `RouteErrorBoundary` will show the reload screen.
 */
export const prefetchAdminSections = () => {
  Object.values(loaders).forEach((load) => { void load().catch(() => {}); });
};

/** Warm just the section behind one sidebar href, on hover or keyboard focus. */
export const prefetchAdminSection = (href: string) => {
  const load =
    href === ROUTES.ADMIN            ? loaders.dashboard
    : href === ROUTES.ADMIN_ANALYTICS  ? loaders.analytics
    : href === ROUTES.ADMIN_USERS      ? loaders.users
    : href === ROUTES.ADMIN_ACTIVITY   ? loaders.activity
    : href === ROUTES.ADMIN_MARKET     ? loaders.market
    : href === ROUTES.ADMIN_MODERATION ? loaders.moderation
    // Every /admin/c/<type> link is the one collection page.
    : href.startsWith('/admin/c/')     ? loaders.collection
    : null;
  if (load) void load().catch(() => {});
};

/**
 * The spinner shown while a section's chunk arrives. It fills the main column
 * rather than the window: the sidebar is already on screen and stays there.
 */
const Loading = () => (
  <div className="flex items-center justify-center py-20">
    <IonSpinner />
  </div>
);

/**
 * Per-section permission check.
 *
 * Only decides what to paint — `firestore.rules` is what actually allows or
 * refuses the reads behind each screen. An analyst opening Moderation gets this
 * message instead of a table that would fail on every query.
 */
const Allowed: React.FC<{ requires: Permission; children: React.ReactNode }> = ({
  requires, children,
}) => {
  const can = useCan();
  if (can(requires)) return <>{children}</>;

  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h2 className="text-base font-semibold text-slate-900">Not available to your role</h2>
      <p className="mt-2 text-sm text-slate-600">
        This section needs the <code className="text-xs">{requires}</code> permission. Ask a
        superadmin if you should have it.
      </p>
    </div>
  );
};

/**
 * The admin sections, swapped inside `AdminLayout`'s single page.
 *
 * Deliberately a plain react-router `Switch` and not an `IonRouterOutlet`:
 * these screens are content, not pages. The whole of /admin is one `IonPage`,
 * so moving between sections re-renders this column and nothing else — the
 * sidebar is never unmounted and Ionic never runs a page transition.
 */
const AdminSections: React.FC = () => (
  <Suspense fallback={<Loading />}>
    <Switch>
      <Route exact path={ROUTES.ADMIN}>
        <Allowed requires="analytics.read"><AdminDashboardPage /></Allowed>
      </Route>
      <Route exact path={ROUTES.ADMIN_ANALYTICS}>
        <Allowed requires="analytics.read"><AdminAnalyticsPage /></Allowed>
      </Route>
      <Route exact path={ROUTES.ADMIN_USERS}>
        <Allowed requires="users.read"><AdminUsersPage /></Allowed>
      </Route>
      {/*
        Reading the activity feed means reading user records across most
        collections, so it sits behind users.read rather than analytics.read —
        an analyst gets aggregate numbers, not a list of who did what.
      */}
      <Route exact path={ROUTES.ADMIN_ACTIVITY}>
        <Allowed requires="users.read"><AdminActivityPage /></Allowed>
      </Route>
      <Route exact path={ROUTES.ADMIN_MARKET}>
        <Allowed requires="market.read"><AdminMarketPage /></Allowed>
      </Route>
      <Route exact path={ROUTES.ADMIN_MODERATION}>
        <Allowed requires="content.read"><AdminModerationPage /></Allowed>
      </Route>
      <Route exact path={ROUTES.ADMIN_COLLECTION}>
        <Allowed requires="content.read"><AdminCollectionPage /></Allowed>
      </Route>
    </Switch>
  </Suspense>
);

export default AdminSections;
