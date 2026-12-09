import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getPremiumPricing, initiatePayment, PaymentProvider, PremiumPlan,
} from '@/services/payment.service';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { apiErrorMessage } from '@/utils/apiError';
import { hasLifetimePremium, isPremiumActive } from '../premiumRules';

/**
 * Membership, prices, free limits, and starting a payment.
 *
 * Prices and limits come from the server, so what is shown is what is charged
 * and enforced. Membership is written by the backend when the provider confirms
 * payment, never by the client.
 *
 * Until the server has answered, no limit applies. If it cannot be reached
 * nobody can upgrade either, so holding people to a limit would strand them.
 */
export const usePremium = () => {
  const { user } = useAuthStore();
  const showToast = useUiStore(s => s.showToast);

  const pricing = useQuery({
    queryKey: ['premium-pricing'],
    queryFn: async () => (await getPremiumPricing()).data.data,
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });

  const { mutate: upgrade, isPending } = useMutation({
    mutationFn: async ({ plan, provider }: { plan: PremiumPlan; provider: PaymentProvider }) => {
      const { data } = await initiatePayment('premium', undefined, provider, plan);
      return data.data;
    },
    onSuccess: (payment) => { window.location.href = payment.paymentUrl; },
    onError: (err) => showToast(apiErrorMessage(err), 'danger'),
  });

  const isPremium = isPremiumActive(user);
  const limits = pricing.data?.limits;
  /** True only for a free account once the limits are switched on. */
  const isLimited = !isPremium && !!limits?.enabled;

  return {
    isPremium,
    isLifetime: hasLifetimePremium(user),
    premiumUntil: user?.premiumUntil,
    pricing: pricing.data,
    pricingError: pricing.error,
    isLimited,
    wordLimit: isLimited ? limits!.freeWordsPerWork : null,
    upgrade,
    isPending,
  };
};
