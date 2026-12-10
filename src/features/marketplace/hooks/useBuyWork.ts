import { useCheckout } from './useCheckout';
import { Work } from '@/types';

/**
 * Buys permanent access to a paywalled work.
 *
 * This used to write a `completed` Order straight to Firestore, which unlocked
 * the work without any money moving. The order is now created by the backend
 * off a server-resolved price and only reaches `completed` when the payment
 * provider confirms it.
 *
 * `buy` only opens the checkout screen; the purchase lands on
 * `PaymentCallbackPage` once paid.
 */
export const useBuyWork = () => {
  const { start } = useCheckout();

  const buy = (work: Work) => start({
    kind: 'work',
    targetId: work.id,
    title: work.title,
    detail: 'Full access to this work. Yours to keep.',
    amount: work.price ?? 0,
    currency: work.currency ?? 'NGN',
  });

  return { buy };
};
