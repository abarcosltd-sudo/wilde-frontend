import { useQuery } from '@tanstack/react-query';
import { getPremiumPricing } from '@/services/payment.service';
import { useAuthStore } from '@/store/slices/authStore';
import { hasLifetimePremium, isPremiumActive } from '../premiumRules';

/**
 * Membership, prices and free limits. Paying happens on the checkout screen.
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

  const pricing = useQuery({
    queryKey: ['premium-pricing'],
    queryFn: async () => (await getPremiumPricing()).data.data,
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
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
  };
};
