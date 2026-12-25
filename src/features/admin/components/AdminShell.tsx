import React, { useEffect, useRef } from 'react';
import { IonIcon } from '@ionic/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import * as ionIcons from 'ionicons/icons';
import {
  analyticsOutline,
  gridOutline,
  logOutOutline,
  menuOutline,
  peopleOutline,
  pulseOutline,
  shieldHalfOutline,
  storefrontOutline,
} from 'ionicons/icons';
import { getAuth, signOut } from 'firebase/auth';

import { CONTENT_TYPES, GROUP_LABELS } from '../config/contentTypes';
import { useAdminStore } from '../store/adminStore';
// Static import, but no cycle: AdminRoutes reaches the pages (which import this
// file) only through `lazy`, i.e. a dynamic import evaluated on demand.
import { prefetchAdminSection } from '@/routes/AdminRoutes';

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

const PRIMARY: NavItem[] = [
  { label: 'Overview', href: '/admin', icon: gridOutline },
  { label: 'Analytics', href: '/admin/analytics', icon: analyticsOutline },
  { label: 'Users', href: '/admin/users', icon: peopleOutline },
  { label: 'Activity', href: '/admin/activity', icon: pulseOutline },
  { label: 'Market', href: '/admin/market', icon: storefrontOutline },
  { label: 'Moderation', href: '/admin/moderation', icon: shieldHalfOutline },
];

const icon = (name: string) => (ionIcons as Record<string, string>)[name] ?? gridOutline;

/**
 * A plain `<Link>` is right again now that /admin is a single Ionic page: the
 * push changes the URL, the `Switch` in `AdminSections` swaps the main column,
 * and the router outlet sees no page change — so there is no transition to
 * animate and nothing to stack up. Back and forward work normally.
 */
/**
 * How long the pointer must rest on a link before its data is fetched.
 *
 * The module prefetch fires immediately — it is a local file and costs
 * nothing. The *queries* are billed Firestore reads, and sweeping the pointer
 * down a sidebar of fifteen links on the way to somewhere else should not
 * spend fifteen sections' worth of them. A short dwell separates "heading
 * there" from "passing over", and still lands well before the click.
 */
const HOVER_INTENT_MS = 120;

const NavLink: React.FC<{ item: NavItem; active: boolean; onNavigate: () => void }> = ({
  item, active, onNavigate,
}) => {
  const qc = useQueryClient();
  const range = useAdminStore((s) => s.range);
  const dwell = useRef<number | undefined>(undefined);

  /**
   * The chunk right away; the data once the pointer has settled. Both are
   * cheap to repeat — `lazy` resolves an already-loaded module from memory,
   * and React Query treats a prefetch of fresh data as a no-op.
   *
   * `prefetchQueries` is imported dynamically rather than at the top of this
   * file, and that is not incidental. This component is reached statically
   * from `AdminLayout`, so it lives in the entry bundle every reader
   * downloads; a static import here pulled the admin data services in with it
   * and cost 3.9 kB gzip on the reader's first load — undoing a slice of the
   * very code splitting this prefetch exists to compensate for. Deferring it
   * to the dwell costs nothing, since by then we are already doing async work.
   */
  const warm = () => {
    prefetchAdminSection(item.href);
    window.clearTimeout(dwell.current);
    dwell.current = window.setTimeout(() => {
      void import('../prefetchQueries')
        .then((m) => m.prefetchQueriesForHref(qc, item.href, range))
        .catch(() => {});
    }, HOVER_INTENT_MS);
  };

  const cancel = () => window.clearTimeout(dwell.current);

  // Nothing should be left running after the sidebar closes on mobile.
  useEffect(() => cancel, []);

  return (
  <Link
    to={item.href}
    onClick={onNavigate}
    onPointerEnter={warm}
    onPointerLeave={cancel}
    // Keyboard users get the same treatment: arrowing onto a link is at least
    // as deliberate as hovering it.
    onFocus={warm}
    onBlur={cancel}
    aria-current={active ? 'page' : undefined}
    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
      active
        ? 'bg-indigo-50 font-semibold text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <IonIcon icon={item.icon} className="text-lg" aria-hidden="true" />
    <span className="truncate">{item.label}</span>
  </Link>
  );
};

/**
 * Rendered once by `AdminLayout`, outside the router outlet — so it keeps its
 * scroll position and does not re-mount when the section changes.
 */
export const AdminSidebar: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const { pathname } = useLocation();
  const identity = useAdminStore((s) => s.identity);

  const grouped = CONTENT_TYPES.filter((t) => !t.hidden).reduce<Record<string, NavItem[]>>(
    (acc, type) => {
      const item = { label: type.plural, href: `/admin/c/${type.id}`, icon: icon(type.icon) };
      (acc[type.group] ??= []).push(item);
      return acc;
    },
    {},
  );

  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto p-4" aria-label="Admin sections">
      <div>
        <p className="px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">WILDE</p>
        <p className="px-3 text-xs text-slate-500">Admin</p>
      </div>

      <div className="space-y-1">
        {PRIMARY.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      {Object.entries(grouped).map(([group, items]) => (
        <div key={group} className="space-y-1">
          <p className="px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
            {GROUP_LABELS[group] ?? group}
          </p>
          {items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={pathname === item.href}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}

      <div className="mt-auto border-t border-slate-200 pt-3">
        <p className="truncate px-3 text-xs text-slate-500">{identity?.email}</p>
        <p className="px-3 text-xs capitalize text-slate-400">{identity?.role}</p>
        <button
          onClick={() => signOut(getAuth())}
          className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
        >
          <IonIcon icon={logOutOutline} className="text-lg" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </nav>
  );
};

/**
 * One admin section's content — and nothing around it.
 *
 * This used to be a whole `IonPage`: its own header bar, its own copy of the
 * sidebar, its own scroll container. That is why clicking the sidebar looked
 * like the page reloading — it was. The page and the sidebar now belong to
 * `AdminLayout`, mounted once for all of /admin, and only what this renders
 * changes when the section does.
 *
 * The title bar is gone by request. `title` is kept as a screen-reader heading
 * so each section still announces itself and the document keeps one `h1`; the
 * sidebar's highlight is what shows the current section visually.
 */
export const AdminShell: React.FC<{
  title: string;
  subtitle?: string;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, toolbar, children }) => {
  const setNavOpen = useAdminStore((s) => s.setNavOpen);

  const hasIntro = !!subtitle || !!toolbar;

  return (
    <>
      <h1 className="sr-only">{title}</h1>

      {/* The sidebar is off-screen below `lg`, so the only way back to it is
          this button. It sits with the section's own controls rather than in a
          header bar. */}
      <div className={`flex items-start gap-3 lg:hidden ${hasIntro ? '' : 'mb-4'}`}>
        <button
          onClick={() => setNavOpen(true)}
          aria-label="Open admin navigation"
          className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          <IonIcon icon={menuOutline} className="text-xl" aria-hidden="true" />
        </button>
      </div>

      {hasIntro && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          {subtitle
            ? <p className="min-w-0 flex-1 text-sm text-slate-500">{subtitle}</p>
            : <span className="flex-1" />}
          {toolbar && <div className="flex shrink-0 items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {children}
    </>
  );
};
