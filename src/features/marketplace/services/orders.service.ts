import api from '@/services/api.service';
import { ApiResponse, Order } from '@/types';

export interface OrderLists {
  /** Orders the caller placed. */
  purchases: Order[];
  /** Orders placed with the caller. */
  sales: Order[];
}

/**
 * Both sides in one call. Served by the backend rather than read from Firestore
 * because it needs a query on `buyerId` and another on `sellerId` — Firestore
 * cannot OR across two fields in one query.
 */
export const listOrders = () => api.get<ApiResponse<OrderLists>>('/orders');

/** Marks a paid service order delivered. Either party may call it. */
export const completeOrder = (orderId: string) =>
  api.patch<ApiResponse<{ id: string; status: Order['status'] }>>(`/orders/${orderId}/complete`);
