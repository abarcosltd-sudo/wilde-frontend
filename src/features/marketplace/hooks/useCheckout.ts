import { useHistory } from 'react-router-dom';
import { CheckoutItem, useCheckoutStore } from '@/store/slices/checkoutStore';
import { ROUTES } from '@/constants';

/**
 * The front half of every purchase: take the buyer to the checkout screen,
 * where they see the order, choose how to pay, and start the payment.
 *
 * Shared by works, service listings and Premium; only the order differs.
 */
export const useCheckout = () => {
  const history = useHistory();
  const setItem = useCheckoutStore(s => s.setItem);

  const start = (item: CheckoutItem) => {
    setItem(item);
    history.push(ROUTES.CHECKOUT);
  };

  return { start };
};
