/**
 * Closed-beta sign-in mode.
 *
 * The Wilde 100 are invited by a passwordless sign-in link, so during the beta
 * nobody has a password to type, nothing to reset, and no reason to see a
 * Google button that would make an account outside the invite flow. The
 * sign-in page shows the email field and the link request, and nothing else.
 *
 * Set this to `false` to bring the password form, the forgot-password link,
 * Google sign-in and the create-account link back. Nothing is deleted and no
 * route is removed, so flipping it is the whole revert: `/auth/signup` and
 * `/auth/forgot-password` still work if reached directly, they are simply not
 * offered.
 *
 * The allowlist is not enforced here in any case — it lives in
 * firestore.rules, where a visitor cannot reach it. This flag is about what is
 * worth showing, not about who is let in.
 */
export const PASSWORDLESS_ONLY = true;
