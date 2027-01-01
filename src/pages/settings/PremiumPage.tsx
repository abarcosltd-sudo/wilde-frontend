import React, { useState } from 'react';
import { PAGE_CLASS } from '@/components/layout/Page';
import { IonPage, IonContent, IonIcon } from '@ionic/react';
import { chevronBackOutline, checkmarkCircle, star } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { format } from 'date-fns';
import { PremiumPlan, PremiumPricing } from '@/services/payment.service';
import { useCheckout } from '@/features/marketplace/hooks/useCheckout';
import { usePremium } from '@/features/premium/hooks/usePremium';
import { formatCurrency } from '@/utils';
import { apiErrorMessage } from '@/utils/apiError';
import IconButton from '@/components/ui/IconButton';
import Button from '@/components/ui/Button';
import { EXPORT_ENABLED } from '@/features/featureFlags';

/**
 * Only what is built — and, now, only what is switched on. Export is still
 * written and still sold once EXPORT_ENABLED is true, but while it is hidden
 * the line has to come out too: charging for a plan and listing a benefit the
 * buyer cannot find is worse than leaving it unmentioned.
 *
 * The numbers come from the server that enforces them.
 */
const benefits = ({ limits }: PremiumPricing) => [
  `No word limit (free: ${limits.freeWordsPerWork.toLocaleString()} words per work)`,
  `Up to ${limits.promptsPerHour} AI writing prompts an hour (free: ${limits.freePromptsPerDay} a day)`,
  ...(EXPORT_ENABLED ? ['Export your work to PDF, Word and plain text'] : []),
  'A Premium star beside your name',
];

const PLAN_LABELS: Record<PremiumPlan, { name: string; per: string }> = {
  monthly: { name: 'Monthly', per: 'a month' },
  yearly:  { name: 'Yearly',  per: 'a year' },
};

const choiceClass = (chosen: boolean) =>
  'flex-1 rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-brand-strong ' +
  (chosen ? 'bg-wilde-black text-wilde-on-ink border-wilde-black' : 'bg-wilde-subtle border-wilde-border');

const PremiumPage: React.FC = () => {
  const history = useHistory();
  const { isPremium, isLifetime, premiumUntil, pricing, pricingError } = usePremium();
  const { start } = useCheckout();
  const [plan, setPlan] = useState<PremiumPlan>('yearly');

  const amountOf = (id: PremiumPlan) => pricing?.plans.find(p => p.id === id)?.amount ?? 0;
  const yearlySaving = amountOf('monthly') * 12 - amountOf('yearly');

  const checkout = () => start({
    kind: 'premium',
    plan,
    title: 'Wilde Premium',
    detail: `${PLAN_LABELS[plan].name} plan. No automatic charges: you renew when you choose${
      isPremium ? ', and time left is kept' : ''}.`,
    amount: amountOf(plan),
    currency: pricing!.currency,
  });

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <div className="mx-auto w-full max-w-xl">
            <div className="flex items-center gap-2 mb-6 -ml-2">
              <IconButton icon={chevronBackOutline} label="Go back" onClick={() => history.goBack()} />
              <h1 className="text-[28px] font-bold tracking-tight leading-none">Premium</h1>
            </div>

            {isPremium && (
              <div role="status" className="flex items-center gap-3 rounded-2xl bg-wilde-subtle p-4 mb-6">
                <IonIcon icon={star} aria-hidden="true" className="text-2xl text-brand shrink-0" />
                <div>
                  <h2 className="font-semibold">You're on Premium</h2>
                  <p className="text-[13px] text-wilde-muted">
                    {isLifetime
                      ? 'Yours for good. There is nothing to renew.'
                      : `Until ${format(new Date(premiumUntil!), 'd MMMM yyyy')}`}
                  </p>
                </div>
              </div>
            )}

            {pricingError && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-4">
                {apiErrorMessage(pricingError)}
              </p>
            )}

            {!pricing && !pricingError && (
              <p role="status" className="text-sm text-wilde-muted">Loading prices…</p>
            )}

            {pricing && (
              <>
                <ul className="flex flex-col gap-3 mb-6">
                  {benefits(pricing).map(benefit => (
                    <li key={benefit} className="flex items-start gap-2 text-[15px] leading-snug">
                      <IonIcon icon={checkmarkCircle} aria-hidden="true"
                        className="text-brand mt-0.5 shrink-0" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>

                {!pricing.limits.enabled && !isPremium && (
                  <p className="text-[13px] text-wilde-muted mb-6">
                    The free limits are not switched on yet, so free accounts can still write and
                    export without them for now.
                  </p>
                )}

                {!isLifetime && (
                  <>
                    <fieldset className="mb-5">
                      <legend className="text-[13px] text-wilde-muted mb-2">Choose a plan</legend>
                      <div className="flex gap-3">
                        {pricing.plans.map(p => (
                          <button key={p.id} type="button" onClick={() => setPlan(p.id)}
                            aria-pressed={plan === p.id}
                            className={`${choiceClass(plan === p.id)} p-4 text-left`}>
                            <span className="block text-[13px] font-medium">{PLAN_LABELS[p.id].name}</span>
                            <span className="block text-xl font-bold mt-1">
                              {formatCurrency(p.amount, pricing.currency)}
                            </span>
                            <span className="block text-[13px] opacity-75">{PLAN_LABELS[p.id].per}</span>
                            {p.id === 'yearly' && yearlySaving > 0 && (
                              <span className="block text-[13px] font-semibold mt-1">
                                Save {formatCurrency(yearlySaving, pricing.currency)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </fieldset>

                    <Button expand="block" onClick={checkout}>
                      {isPremium ? 'Add more time' : 'Get Premium'}
                    </Button>
                    <p className="text-[13px] text-wilde-muted text-center mt-3 text-pretty">
                      You'll choose how to pay on the next screen. No automatic charges.
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default PremiumPage;
