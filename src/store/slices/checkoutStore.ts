import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PremiumPlan, PurchaseKind } from '@/services/payment.service';

export interface CheckoutItem {
  kind: PurchaseKind;
  /** The work or listing being bought. Premium has none. */
  targetId?: string;
  plan?: PremiumPlan;
  title: string;
  detail: string;
  /** For display only. The server decides what is actually charged. */
  amount: number;
  currency: 'NGN' | 'USD';
}

/**
 * What is on the checkout screen. Kept for the browser tab, so a reload, coming
 * back from the provider's page, or "Try again" finds the same order.
 */
export const useCheckoutStore = create<{
  item: CheckoutItem | null;
  setItem: (item: CheckoutItem) => void;
}>()(
  persist(
    set => ({ item: null, setItem: item => set({ item }) }),
    { name: 'wilde-checkout', storage: createJSONStorage(() => sessionStorage) },
  ),
);
