export type CreativeRole =
  | 'writer'
  | 'screenwriter'
  | 'playwright'
  | 'painter'
  | 'designer'
  | 'musician'
  | 'other';

export interface User {
  id: string;
  uid: string;
  displayName: string;
  username: string;
  /**
   * Deliberately absent. The Users document is world-readable (profiles have to
   * be), and Firestore rules cannot hide individual fields — so anything stored
   * here is public. Email lives in Firebase Auth, which is the source of truth
   * for identity; read the signed-in user's own address from
   * `auth.currentUser.email` if it is ever needed.
   */
  photoURL?: string;
  bio?: string;
  roles: CreativeRole[];
  /**
   * The old one-off purchase, which never lapses. Server-written, like the two
   * fields below; use `isPremiumActive` rather than reading it directly.
   */
  isPremium: boolean;
  /** When the current plan runs out. */
  premiumUntil?: string;
  premiumPlan?: 'monthly' | 'yearly';
  followersCount: number;
  followingCount: number;
  worksCount: number;
  totalSales: number;
  streakCount: number;
  /**
   * When this account ticked the consent box on the sign-up form, and which
   * dated version of the Terms it was shown. Proof of consent has to outlive
   * the click that gave it, or there is nothing to point at later.
   *
   * Absent on accounts created before the box existed — treat `undefined` as
   * "not recorded", not as "refused".
   *
   * Both are world-readable like every other field here. That is acceptable:
   * a consent timestamp says nothing a signup date does not already.
   */
  termsAcceptedAt?: string;
  termsVersion?: string;
  /**
   * When this account finished onboarding.
   *
   * Holding a profile is not the same as having been through onboarding:
   * someone who signs up through the form gets a profile first and is then
   * sent here to pick their creative roles, so "has a profile" cannot be the
   * test for whether onboarding is done. This field is that test, and nothing
   * else sets it.
   *
   * Absent on accounts that predate it — treat `undefined` as "not recorded".
   * Those accounts see onboarding once more and are then marked.
   */
  onboardedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: string;
}
