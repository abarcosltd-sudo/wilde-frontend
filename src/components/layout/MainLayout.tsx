import React from 'react';
import {
  IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonRouterOutlet,
} from '@ionic/react';
import {
  home, homeOutline, bag, bagOutline, add, notifications, notificationsOutline,
} from 'ionicons/icons';
import { useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants';
import CreateMenuModal from '@/features/writing/components/CreateMenuModal';
import SideMenu from '@/components/layout/SideMenu';
import CommentsSheet from '@/features/comments/components/CommentsSheet';
import { useUiStore } from '@/store/slices/uiStore';
import { useAuthStore } from '@/store/slices/authStore';
import { useNotifications } from '@/features/notifications/hooks/useNotifications';
import Avatar from '@/components/ui/Avatar';
import CrossfadeIcon from '@/components/ui/CrossfadeIcon';

/**
 * Five slots, Create in the middle. Create is the one filled colour in the
 * chrome; the current tab is marked with a filled icon and a heavier label
 * rather than an accent, so the bar stays quiet.
 *
 * Explore has no tab of its own: it is reached from the search icon on Home.
 */
const MainLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { openCreateMenu, isCreateMenuOpen, closeCreateMenu } = useUiStore();
  const { user } = useAuthStore();
  const { unreadCount } = useNotifications();
  const { pathname } = useLocation();

  const on = (route: string) => pathname === route || pathname.startsWith(`${route}/`);

  return (
    <>
      <IonTabs>
        <IonRouterOutlet>{children}</IonRouterOutlet>
        <IonTabBar slot="bottom">
          {/* 30px and the 2px margins reproduce by hand what Ionic's own
              `::slotted(ion-icon) { font-size: 30px; margin: 2px 0 }` gave
              these when they were direct children. CrossfadeIcon puts a span
              in between, and ::slotted only matches what is slotted, so
              without this the icons would silently drop to the inherited size.

              `pulse` is off throughout the bar: a tab becoming current is a
              consequence of navigating, not an action to confirm, and five
              pulsing tabs would be a fairground. */}
          <IonTabButton tab="home" href={ROUTES.HOME}>
            <CrossfadeIcon activeIcon={home} idleIcon={homeOutline}
              active={on(ROUTES.HOME)} pulse={false}
              className="text-[30px]" wrapperClassName="my-[2px]" />
            <IonLabel>Home</IonLabel>
          </IonTabButton>
          <IonTabButton tab="market" href={ROUTES.MARKET}>
            <CrossfadeIcon activeIcon={bag} idleIcon={bagOutline}
              active={on(ROUTES.MARKET)} pulse={false}
              className="text-[30px]" wrapperClassName="my-[2px]" />
            <IonLabel>Market</IonLabel>
          </IonTabButton>
          <IonTabButton tab="create" className="tab-create" onClick={openCreateMenu}
            aria-label="Create">
            <span className="create-pill"><IonIcon icon={add} aria-hidden="true" /></span>
            <IonLabel>Create</IonLabel>
          </IonTabButton>
          <IonTabButton tab="activity" href={ROUTES.NOTIFICATIONS}>
            <span className="relative inline-flex my-[2px]">
              {/* Wrapped for the badge, so Ionic's own icon sizing (direct children
                  only) does not reach it — hence the same explicit 30px the other
                  tabs restore. This sat at 24px for as long as the badge has
                  existed, which is why Activity read smaller than its neighbours.

                  The margin is on this span rather than the icon: the badge is
                  positioned against it, and margins on the icon inside would
                  move the icon out from under the badge's anchor. */}
              <CrossfadeIcon
                activeIcon={notifications} idleIcon={notificationsOutline}
                active={on(ROUTES.NOTIFICATIONS)} pulse={false} className="text-[30px]" />
              {unreadCount > 0 && (
                <span aria-label={`${unreadCount} unread`}
                  className="absolute -top-1 -right-2 min-w-4 h-4 px-1 flex items-center justify-center
                    rounded-full bg-fmt-artwork text-white text-[10px] font-bold leading-none">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </span>
            <IonLabel>Activity</IonLabel>
          </IonTabButton>
          <IonTabButton tab="profile" href={ROUTES.PROFILE}>
            <Avatar src={user?.photoURL} name={user?.displayName} size="sm"
              className={'!w-7 !h-7 ' + (on(ROUTES.PROFILE) ? 'ring-2 ring-wilde-black' : '')} />
            <IonLabel>Profile</IonLabel>
          </IonTabButton>
        </IonTabBar>
      </IonTabs>
      <CreateMenuModal isOpen={isCreateMenuOpen} onClose={closeCreateMenu} />
      <SideMenu />
      <CommentsSheet />
    </>
  );
};

export default MainLayout;
