import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listOrders, completeOrder } from '@/features/marketplace/services/orders.service';
import { useAuthStore } from '@/store/slices/authStore';
import { useUiStore } from '@/store/slices/uiStore';
import { apiErrorMessage } from '@/utils/apiError';

export const useOrders = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const showToast = useUiStore(s => s.showToast);
  const ordersKey = ['orders', user?.uid];

  const { data, isPending } = useQuery({
    queryKey: ordersKey,
    queryFn: async () => (await listOrders()).data.data,
    enabled: !!user,
  });

  const { mutate: markDelivered, isPending: isCompleting } = useMutation({
    mutationFn: async (orderId: string) => (await completeOrder(orderId)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ordersKey });
      // Completing a service order is what makes its buyer eligible to review
      // the seller, so the cached eligibility answer is now stale.
      queryClient.invalidateQueries({ queryKey: ['review-eligibility'] });
      showToast('Order marked delivered', 'success');
    },
    onError: (err) => showToast(apiErrorMessage(err), 'danger'),
  });

  return {
    purchases: data?.purchases ?? [],
    sales:     data?.sales ?? [],
    isLoading: isPending,
    markDelivered,
    isCompleting,
  };
};
