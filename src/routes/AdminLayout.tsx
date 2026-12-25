import React, { useEffect } from 'react';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import { closeOutline } from 'ionicons/icons';

import { AdminSidebar } from '@/features/admin/components/AdminShell';
import { useAdminStore } from '@/features/admin/store/adminStore';
import AdminSections, { prefetchAdminSections } from './AdminRoutes';

/**
 * The whole of /admin, as one page.
 *
 * Each of the six screens used to be its own route in the root
 * `IonRouterOutlet`, carrying its own copy of the sidebar. Every nav click
 * therefore mounted a complete new page — chrome, queries and all — and Ionic
 * slid it in over the last one; revisiting a section already on the view stack
 * animated backwards through the pages in between. That is what looked like
 * the page reloading on each click.
 *
 * Now the outlet sees a single route for /admin and this one `IonPage`. The
 * sidebar lives here, outside what changes, so it is mounted once and keeps its
 * scroll position; only the `<main>` column re-renders, via a plain
 * `Switch` in `AdminSections`. Ionic runs no transition at all between
 * sections, because as far as the outlet is concerned the page never changed.
 */
const AdminLayout: React.FC = () => {
  const navOpen = useAdminStore((s) => s.navOpen);
  const setNavOpen = useAdminStore((s) => s.setNavOpen);

  /**
   * Pull in the other five sections once the first one is on screen.
   *
   * Without this, the structural fix above removed the page transition but not
   * the wait: each section is a separate chunk, so the first click on a sidebar
   * item still paid for a fetch and showed the Suspense spinner. Staff move
   * between these screens constantly, and the six chunks together are small —
   * downloading them up front is the right trade here, where it would not be
   * for a reader-facing page.
   *
   * Idle time, not mount: the section the user actually opened is fetching its
   * own data, and that should have the connection to itself first.
   */
  useEffect(() => {
    const idle = window.requestIdleCallback;
    if (idle) {
      // The timeout stops it being deferred indefinitely on a busy tab.
      const handle = idle(() => prefetchAdminSections(), { timeout: 2500 });
      return () => window.cancelIdleCallback?.(handle);
    }
    // Safari has no requestIdleCallback; a plain delay is close enough.
    const timer = window.setTimeout(prefetchAdminSections, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <IonPage>
      <IonContent className="admin-content" color="light">
        <div className="flex min-h-full">
          <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
            <AdminSidebar onNavigate={() => undefined} />
          </aside>

          {navOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="absolute inset-0 bg-slate-900/40"
                onClick={() => setNavOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-10 h-full w-64 bg-white shadow-xl">
                <button
                  onClick={() => setNavOpen(false)}
                  className="absolute right-2 top-2 rounded p-1 text-slate-500"
                  aria-label="Close admin navigation"
                >
                  <IonIcon icon={closeOutline} className="text-xl" />
                </button>
                <AdminSidebar onNavigate={() => setNavOpen(false)} />
              </div>
            </div>
          )}

          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
            <AdminSections />
          </main>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default AdminLayout;
