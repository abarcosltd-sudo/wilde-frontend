import React, { useEffect, useState } from 'react';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { chevronBackOutline, lockClosedOutline } from 'ionicons/icons';
import { useHistory, Link } from 'react-router-dom';
import { initiatePayment, PaymentProvider, TestOutcome } from '@/services/payment.service';
import { useCheckoutStore } from '@/store/slices/checkoutStore';
import { usePremium } from '@/features/premium/hooks/usePremium';
import { PAGE_CLASS } from '@/components/layout/Page';
import IconButton from '@/components/ui/IconButton';
import Button from '@/components/ui/Button';
import { apiErrorMessage } from '@/utils/apiError';
import { formatCurrency } from '@/utils';
import { ROUTES, legalRoute } from '@/constants';

const METHODS: { value: PaymentProvider; label: string; detail: string }[] = [
  { value: 'paystack',    label: 'Paystack',     detail: 'Card or bank transfer' },
  { value: 'flutterwave', label: 'Flutterwave',  detail: 'Card or bank transfer' },
  { value: 'test',        label: 'Test payment', detail: 'No money moves. For testing only.' },
];

const OUTCOMES: { value: TestOutcome; label: string; detail: string }[] = [
  { value: 'success',  label: 'Payment succeeds',       detail: 'You get what you are buying' },
  { value: 'declined', label: 'Card is declined',       detail: 'Nothing is unlocked' },
  { value: 'pending',  label: 'Payment is still pending', detail: 'As with a slow bank transfer' },
];

interface ChoiceProps {
  name: string;
  label: string;
  detail: string;
  tag?: string;
  checked: boolean;
  onChange: () => void;
}

const Choice: React.FC<ChoiceProps> = ({ name, label, detail, tag, checked, onChange }) => (
  <label className={'flex items-center gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ' +
    (checked ? 'border-wilde-black bg-wilde-subtle' : 'border-wilde-border')}>
    <input type="radio" name={name} checked={checked} onChange={onChange}
      className="h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" />
    <span className="flex-1">
      <span className="flex items-center gap-2 text-[15px] font-semibold">
        {label}
        {tag && (
          <span className="rounded-full bg-fmt-stage-bg text-fmt-stage px-2 py-0.5 text-[11px] font-bold uppercase">
            {tag}
          </span>
        )}
      </span>
      <span className="block text-[13px] text-wilde-muted">{detail}</span>
    </span>
  </label>
);

/**
 * The step between "Buy" and paying: what is being bought, for how much, and how.
 *
 * Paystack and Flutterwave take the buyer to their own page, so card details
 * never pass through this app. "Test payment" appears only for accounts the
 * server lists as testers, and goes straight to the result screen.
 */
const CheckoutPage: React.FC = () => {
  const history = useHistory();
  const item = useCheckoutStore(s => s.item);
  const { pricing } = usePremium();
  const canTest = !!pricing?.testPayments;

  const [method, setMethod] = useState<PaymentProvider>('paystack');
  const [outcome, setOutcome] = useState<TestOutcome>('success');
  const [isPaying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // This page stays mounted between visits, so a new order starts clean.
  useEffect(() => { setPaying(false); setError(null); }, [item]);

  // Pressing Back on the provider's page can restore this one as it was left,
  // with the button still spinning.
  useEffect(() => {
    const reset = () => setPaying(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const isTest = method === 'test' && canTest;
  const provider: PaymentProvider = method === 'test' && !canTest ? 'paystack' : method;
  const providerName = METHODS.find(m => m.value === provider)!.label;

  const pay = async () => {
    if (!item) return;
    setPaying(true);
    setError(null);
    try {
      const { data } = await initiatePayment(
        item.kind, item.targetId, provider, item.plan, isTest ? outcome : undefined);
      // A full page load either way: to the provider's checkout, or for a test
      // payment to the result screen. `isPaying` stays set as this page leaves.
      window.location.href = data.data.paymentUrl;
    } catch (err) {
      setPaying(false);
      setError(apiErrorMessage(err));
    }
  };

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <div className="mx-auto w-full max-w-xl">
            <div className="flex items-center gap-2 mb-6 -ml-2">
              <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
              <h1 className="text-[28px] font-bold tracking-tight leading-none">Checkout</h1>
            </div>

            {!item ? (
              <div className="text-center py-12">
                <p className="text-sm text-wilde-muted mb-4">There is nothing to pay for yet.</p>
                <Button onClick={() => history.replace(ROUTES.MARKET)}>Go to Marketplace</Button>
              </div>
            ) : (
              <>
                <section aria-label="Your order" className="rounded-2xl bg-wilde-subtle p-4 mb-6">
                  <h2 className="font-semibold text-[17px] leading-snug">{item.title}</h2>
                  <p className="text-[13px] text-wilde-muted mt-1 text-pretty">{item.detail}</p>
                  <div className="flex items-baseline justify-between border-t border-wilde-border mt-3 pt-3">
                    <span className="text-[15px]">Total</span>
                    <span className="text-2xl font-bold">{formatCurrency(item.amount, item.currency)}</span>
                  </div>
                </section>

                <fieldset className="flex flex-col gap-2 mb-6">
                  <legend className="text-[13px] text-wilde-muted mb-2">Pay with</legend>
                  {METHODS.filter(m => m.value !== 'test' || canTest).map(m => (
                    <Choice key={m.value} name="method" label={m.label} detail={m.detail}
                      tag={m.value === 'test' ? 'Test' : undefined}
                      checked={provider === m.value} onChange={() => setMethod(m.value)} />
                  ))}
                </fieldset>

                {isTest && (
                  <fieldset className="flex flex-col gap-2 mb-6">
                    <legend className="text-[13px] text-wilde-muted mb-2">What should happen?</legend>
                    {OUTCOMES.map(o => (
                      <Choice key={o.value} name="outcome" label={o.label} detail={o.detail}
                        checked={outcome === o.value} onChange={() => setOutcome(o.value)} />
                    ))}
                  </fieldset>
                )}

                {error && (
                  <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
                )}

                <Button expand="block" isLoading={isPaying} onClick={pay}>
                  {isTest ? 'Run test payment' : `Pay ${formatCurrency(item.amount, item.currency)}`}
                </Button>
                <p className="text-[13px] text-wilde-muted text-center mt-3 text-pretty">
                  <IonIcon icon={lockClosedOutline} aria-hidden="true" className="inline mr-1.5 align-[-2px]" />
                  {isTest
                    ? 'Test mode: you will not be charged.'
                    : `You'll finish on ${providerName}'s secure page. Wilde never sees your card details.`}
                </p>
                {/* Shown before payment, not after. A buyer is entitled to know
                    that a written work cannot be returned once unlocked while
                    they can still change their mind — telling them on the
                    receipt would be too late to be worth anything. */}
                {!isTest && (
                  <p className="text-[12px] leading-snug text-wilde-muted text-center mt-2 text-pretty">
                    {item.kind === 'premium'
                      ? 'Premium does not renew automatically. Refundable within 14 days if unused — see the '
                      : 'A work cannot be returned once unlocked, so this purchase is final except in the cases in the '}
                    <Link to={legalRoute('refunds')}
                      className="font-semibold text-brand underline underline-offset-2">
                      Refund Policy
                    </Link>
                    .
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default CheckoutPage;
