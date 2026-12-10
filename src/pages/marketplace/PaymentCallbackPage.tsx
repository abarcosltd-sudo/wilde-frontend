import React, { useEffect } from 'react';
import { IonPage, IonContent, IonIcon, IonSpinner } from '@ionic/react';
import { checkmarkCircle, alertCircle, timeOutline } from 'ionicons/icons';
import { useHistory, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDocument, Collections } from '@/firebase/firestore.helpers';
import { useAuthStore } from '@/store/slices/authStore';
import { userQueryKey } from '@/hooks/useUser';
import { User } from '@/types';
import { verifyPayment } from '@/services/payment.service';
import { apiErrorMessage } from '@/utils/apiError';
import { ROUTES } from '@/constants';
import Button from '@/components/ui/Button';

/**
 * Where the payment provider sends the buyer after checkout.
 *
 * Reached by a full page load, so every cache is cold and a work's unlock state
 * needs no invalidating. The profile is the exception: `useAuth` read it before
 * verification had a chance to grant Premium, so it is re-read afterwards.
 *
 * Verification is a convenience, not the source of truth: the webhook settles
 * the order whether or not the buyer ever lands here. Both paths run the same
 * idempotent fulfilment, so arriving here twice changes nothing.
 */
const PaymentCallbackPage: React.FC = () => {
  const history = useHistory();
  const params = new URLSearchParams(useLocation().search);

  // Paystack returns `reference` (and `trxref`); Flutterwave returns `tx_ref`.
  const reference = params.get('reference') ?? params.get('trxref') ?? params.get('tx_ref');

  const { data, isPending, error, refetch, isRefetching } = useQuery({
    queryKey: ['payment-verify', reference],
    queryFn: async () => (await verifyPayment(reference!)).data.data,
    enabled: !!reference,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const uid = useAuthStore(s => s.user?.uid);
  const qc = useQueryClient();
  const boughtPremium = data?.status === 'completed' && data.kind === 'premium';

  useEffect(() => {
    if (!boughtPremium || !uid) return;
    getDocument<User>(Collections.USERS, uid)
      .then(profile => {
        if (profile) useAuthStore.getState().setUser({ ...profile, uid });
        qc.invalidateQueries({ queryKey: userQueryKey(uid) });
      })
      // The purchase stands either way; the next app load picks it up.
      .catch(() => {});
  }, [boughtPremium, uid, qc]);

  const goOnward = () => {
    if (data?.kind === 'work' && data.workId) history.replace(`/app/read/${data.workId}`);
    else if (data?.kind === 'premium') history.replace(ROUTES.SETTINGS);
    // A commissioned service has nothing to open yet — Orders is where the
    // buyer tracks it and confirms delivery.
    else if (data?.kind === 'listing') history.replace(ROUTES.ORDERS);
    else history.replace(ROUTES.MARKET);
  };

  const testNote = data?.isTest ? ' This was a test, so no money moved.' : '';

  const body = () => {
    if (!reference) {
      return (
        <Status icon={alertCircle} tone="text-red-500 dark:text-red-400" title="Missing payment reference"
          detail="This page was opened without a payment to confirm.">
          <Button onClick={() => history.replace(ROUTES.MARKET)}>Back to Marketplace</Button>
        </Status>
      );
    }

    if (isPending || isRefetching) {
      return (
        <div className="flex flex-col items-center gap-3 text-center">
          <IonSpinner name="crescent" />
          <p className="text-sm text-wilde-muted">Confirming your payment…</p>
        </div>
      );
    }

    if (error) {
      return (
        <Status icon={alertCircle} tone="text-red-500 dark:text-red-400" title="Couldn't confirm payment"
          detail={apiErrorMessage(error)}>
          <Button onClick={() => refetch()}>Try again</Button>
        </Status>
      );
    }

    if (data?.status === 'completed') {
      return (
        <Status icon={checkmarkCircle} tone="text-green-600 dark:text-green-400" title="Payment complete"
          detail={(data.kind === 'premium'
            ? 'Your account is now Premium.'
            : 'You now have full access.') + testNote}>
          <Button onClick={goOnward}>Continue</Button>
        </Status>
      );
    }

    /**
     * A paid service order. Settling as `active` rather than `completed` is
     * correct — the seller still owes the work — but it must be reported as a
     * success, or a buyer who has just been charged is told nothing happened.
     */
    if (data?.status === 'active') {
      return (
        <Status icon={checkmarkCircle} tone="text-green-600 dark:text-green-400"
          title="Payment complete"
          detail={'Your order is with the seller. Track it under Orders and confirm once the work arrives.' + testNote}>
          <Button onClick={goOnward}>View order</Button>
        </Status>
      );
    }

    if (data?.status === 'pending') {
      return (
        <Status icon={timeOutline} tone="text-amber-500" title="Payment still processing"
          detail={data.isTest
            ? 'This test payment was set to stay pending, so nothing will unlock.'
            : "Your bank hasn't confirmed this yet. It will unlock automatically once they do."}>
          <Button onClick={() => refetch()}>Check again</Button>
        </Status>
      );
    }

    if (data?.status === 'disputed') {
      return (
        <Status icon={alertCircle} tone="text-red-500 dark:text-red-400" title="Payment needs review"
          detail="The amount received didn't match this order, so it hasn't been applied. Please contact support."
        >
          <Button onClick={() => history.replace(ROUTES.HELP)}>Get help</Button>
        </Status>
      );
    }

    return (
      <Status icon={alertCircle} tone="text-wilde-muted" title="Payment not completed"
        detail={"Nothing was charged. You can try again whenever you're ready." + testNote}>
        <Button onClick={() => history.replace(ROUTES.CHECKOUT)}>Try again</Button>
      </Status>
    );
  };

  return (
    <IonPage>
      <IonContent>
        <div className="min-h-full flex items-center justify-center p-6">{body()}</div>
      </IonContent>
    </IonPage>
  );
};

const Status: React.FC<{
  icon: string; tone: string; title: string; detail: string; children: React.ReactNode;
}> = ({ icon, tone, title, detail, children }) => (
  <div role="status" className="flex flex-col items-center gap-3 text-center max-w-xs">
    <IonIcon icon={icon} aria-hidden="true" className={`text-5xl ${tone}`} />
    <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
    <p className="text-sm text-wilde-muted">{detail}</p>
    <div className="mt-2 w-full">{children}</div>
  </div>
);

export default PaymentCallbackPage;
