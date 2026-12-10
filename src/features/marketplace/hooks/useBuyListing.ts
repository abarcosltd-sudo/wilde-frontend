import { useCheckout } from './useCheckout';
import { GhostwriterListing } from '@/types';

/**
 * Commissions a service listing.
 *
 * Unlike a work, nothing is delivered at the moment of payment — the seller
 * still owes the work. So the order settles as `active` rather than `completed`
 * and appears under Orders for both parties until one of them marks it
 * delivered. The checkout screen says so, because paying for something that does
 * not arrive immediately is otherwise alarming.
 */
export const useBuyListing = () => {
  const { start } = useCheckout();

  const buy = (listing: GhostwriterListing) => start({
    kind: 'listing',
    targetId: listing.id,
    title: listing.title,
    detail: 'One project. It appears under Orders, where you confirm delivery once the work arrives.',
    amount: listing.pricePerProject,
    currency: listing.currency,
  });

  return { buy };
};
