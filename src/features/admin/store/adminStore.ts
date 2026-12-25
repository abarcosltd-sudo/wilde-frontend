import { create } from 'zustand';

import type { AdminIdentity } from '../types/admin.types';

export type AdminStatus = 'loading' | 'authorised' | 'forbidden' | 'signed-out';

interface AdminState {
  identity: AdminIdentity | null;
  status: AdminStatus;
  /** Days of history the analytics screens look back over. */
  range: 7 | 30 | 90;
  /**
   * The mobile nav drawer. It lives here because the button that opens it is in
   * each page's header, while the drawer itself belongs to `AdminLayout`, which
   * sits outside the router outlet so it survives navigation.
   */
  navOpen: boolean;
  setIdentity: (identity: AdminIdentity | null) => void;
  setStatus: (status: AdminStatus) => void;
  setRange: (range: 7 | 30 | 90) => void;
  setNavOpen: (navOpen: boolean) => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  identity: null,
  status: 'loading',
  range: 30,
  navOpen: false,
  setIdentity: (identity) => set({ identity }),
  setStatus: (status) => set({ status }),
  setRange: (range) => set({ range }),
  setNavOpen: (navOpen) => set({ navOpen }),
}));
