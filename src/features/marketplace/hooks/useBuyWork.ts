import { useCheckout } from './useCheckout';
import { Work } from '@/types';
import { formatCurrency } from '@/utils';

/**
 * Buys permanent access to a paywalled work.
 *
 * This used to write a `completed` Order straight to Firestore, which unlocked
 * the work without any money moving. The order is now created by the backend
 * off a server-resolved price and only reaches `completed` when the payment
 * provider confirms it.
 *
 * `buy` does not resolve to a result: it hands the browser to the provider's
 * hosted checkout, and the purchase lands on `PaymentCallbackPage`.
 */
export const useBuyWork = () => {
  const { start, isStarting } = useCheckout();

  const buy = (work: Work) => start('work', work.id, {
    title: `Unlock "${work.title}"?`,
    text: `Buy full access for ${formatCurrency(work.price ?? 0, work.currency)}.`,
  });

  return { buy, isBuying: isStarting };
};
