export type OrderStatus = 'pending' | 'active' | 'completed' | 'cancelled' | 'disputed';
export type ExportFormat = 'pdf' | 'docx' | 'epub';

export interface GhostwriterListing {
  id: string;
  userId: string;
  title: string;
  description: string;
  specialties: string[];
  pricePerProject: number;
  currency: 'NGN' | 'USD';
  rating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
}

export type PurchaseKind = 'work' | 'listing' | 'premium';

/**
 * Created server-side at checkout, never by the client.
 *
 * `status` carries the delivery lifecycle, not just the payment:
 * - `pending`   — checkout started, provider hasn't confirmed
 * - `active`    — a service order paid for but not yet delivered
 * - `completed` — a work unlocked, premium applied, or a service delivered
 * - `cancelled` — payment failed; nothing was charged
 * - `disputed`  — the amount received didn't match the order
 */
export interface Order {
  id: string;
  buyerId: string;
  /** The platform sentinel (`'platform'`) on a premium order. */
  sellerId: string;
  kind?: PurchaseKind;
  listingId?: string | null;
  workId?: string | null;
  /** Written at checkout, e.g. `Unlock "Title"` — what the buyer paid for. */
  description?: string;
  amount: number;
  currency: 'NGN' | 'USD';
  status: OrderStatus;
  paymentRef?: string;
  provider?: 'paystack' | 'flutterwave';
  createdAt: string;
  updatedAt: string;
  paidAt?: string | null;
  completedAt?: string | null;
  /** Whichever party marked a service order delivered. */
  completedBy?: string;
}

/**
 * An in-app approach from one creative to another. Replaces the old `mailto:`
 * Hire links, which only worked by exposing the recipient's email address.
 */
export interface HireRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  /** What they're being approached about — a service listing or their profile. */
  subject: string;
  message: string;
  createdAt: string;
}

export interface Review {
  id: string;
  creatorId: string;
  reviewerId: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Job {
  id: string;
  posterId: string;
  title: string;
  description: string;
  neededRole: string;
  budget: number;
  currency: 'NGN' | 'USD';
  deadline?: string;
  applicantCount: number;
  createdAt: string;
}
