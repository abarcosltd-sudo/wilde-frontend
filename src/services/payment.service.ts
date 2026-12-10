import api from './api.service';
import { ApiResponse } from '@/types';

export type PurchaseKind = 'work' | 'listing' | 'premium';
/** `test` moves no money, and the server only allows it for listed testers. */
export type PaymentProvider = 'paystack' | 'flutterwave' | 'test';
export type TestOutcome = 'success' | 'declined' | 'pending';
export type PremiumPlan = 'monthly' | 'yearly';

export interface InitiatedPayment {
  paymentUrl: string;
  reference: string;
  orderId: string;
  amount: number;
  currency: 'NGN' | 'USD';
}

export interface VerifiedPayment {
  /**
   * `active` is a *successful* service purchase: paid for, but the seller still
   * owes the work, so it completes under Orders rather than here.
   * `pending` means the provider hasn't settled yet (a bank transfer awaiting
   * confirmation) — the order is untouched and a later webhook will finish it.
   * `disputed` means the amount received didn't match the order.
   */
  status: 'completed' | 'active' | 'cancelled' | 'disputed' | 'pending';
  orderId: string;
  kind?: PurchaseKind;
  workId?: string | null;
  isTest?: boolean;
}

/** A sleeping server can take most of a minute to answer the first request. */
const PAYMENT_TIMEOUT = 60_000;

/**
 * Sends only *what* is being bought. The price is resolved server-side from the
 * Work / listing document — a client-supplied amount would be a client-supplied
 * discount.
 */
export const initiatePayment = (
  kind: PurchaseKind,
  targetId?: string,
  provider: PaymentProvider = 'paystack',
  plan?: PremiumPlan,
  testOutcome?: TestOutcome,
) => api.post<ApiResponse<InitiatedPayment>>(
  '/payments/initiate', { kind, targetId, provider, plan, testOutcome }, { timeout: PAYMENT_TIMEOUT });

export const verifyPayment = (reference: string) =>
  api.get<ApiResponse<VerifiedPayment>>(`/payments/verify/${reference}`, { timeout: PAYMENT_TIMEOUT });

export interface PremiumPricing {
  currency: 'NGN' | 'USD';
  plans: { id: PremiumPlan; amount: number }[];
  /** True when this account may use the test payment method. */
  testPayments?: boolean;
  limits: {
    /** False until the operator switches the free limits on. */
    enabled: boolean;
    freeWordsPerWork: number;
    freePromptsPerDay: number;
    promptsPerHour: number;
  };
}

/** Quoted by the server so the displayed price can't drift from the charged one. */
export const getPremiumPricing = () =>
  api.get<ApiResponse<PremiumPricing>>('/payments/pricing/premium');
