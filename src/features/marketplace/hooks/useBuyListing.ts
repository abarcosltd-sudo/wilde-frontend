import { useCheckout } from './useCheckout';
import { GhostwriterListing } from '@/types';
import { formatCurrency } from '@/utils';

/**
 * Commissions a service listing.
 *
 * Unlike a work, nothing is delivered at the moment of payment — the seller
 * still owes the work. So the order settles as `active` rather than `completed`
 * and appears under Orders for both parties until one of them marks it
 * delivered. The confirmation says so, because paying for something that does
 * not arrive immediately is otherwise alarming.
 */
export const useBuyListing = () => {
  const { start, isStarting } = useCheckout();

  const buy = (listing: GhostwriterListing) => start('listing', listing.id, {
    title: `Commission "${listing.title}"?`,
    text: `${formatCurrency(listing.pricePerProject, listing.currency)} for one project. `
        + 'It will appear under Orders, where you can confirm delivery once the work arrives.',
  });

  return { buy, isBuying: isStarting };
};
