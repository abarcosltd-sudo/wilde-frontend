import { useState } from 'react';
import { initiatePayment, PurchaseKind } from '@/services/payment.service';
import { apiErrorMessage } from '@/utils/apiError';
import Swal from '@/utils/swal';

interface Confirmation {
  title: string;
  text: string;
  confirmButtonText?: string;
}

/**
 * The front half of every purchase: confirm, ask the backend to create the
 * order, then hand the browser to the provider's hosted checkout.
 *
 * Shared by works and service listings because the interesting part — that the
 * price is resolved server-side and the flow leaves the app entirely — is
 * identical for both. What differs is only the wording.
 */
export const useCheckout = () => {
  const [isStarting, setStarting] = useState(false);

  const start = async (
    kind: PurchaseKind,
    targetId: string | undefined,
    confirmation: Confirmation,
  ) => {
    const confirmed = await Swal.fire({
      icon: 'question',
      title: confirmation.title,
      text: confirmation.text,
      showCancelButton: true,
      confirmButtonText: confirmation.confirmButtonText ?? 'Continue to payment',
      cancelButtonText: 'Cancel',
    });
    if (!confirmed.isConfirmed) return;

    setStarting(true);
    try {
      const { data } = await initiatePayment(kind, targetId);
      // Full-page navigation, not a router push — checkout is on the provider's
      // own domain. `isStarting` stays true: this page is going away, and
      // clearing it would flash the button enabled on the way out.
      window.location.href = data.data.paymentUrl;
    } catch (err) {
      setStarting(false);
      await Swal.fire({
        icon: 'error',
        title: "Couldn't start checkout",
        text: apiErrorMessage(err),
      });
    }
  };

  return { start, isStarting };
};
