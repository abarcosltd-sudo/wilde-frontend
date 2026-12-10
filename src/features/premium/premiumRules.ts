import { User } from '@/types';

/**
 * Who counts as Premium, and what the free word limit allows. Pure functions, so
 * the rules can be tested without the editor. The backend holds the same
 * membership rule for the AI prompt allowance.
 */

type Membership = Pick<User, 'isPremium' | 'premiumUntil'> | null | undefined;

/**
 * `isPremium` with no end date is the old one-off purchase, which never lapses.
 * Plans set `premiumUntil`.
 */
export const hasLifetimePremium = (user: Membership) =>
  !!user?.isPremium && !user.premiumUntil;

export const isPremiumActive = (user: Membership, now = new Date()) => {
  if (hasLifetimePremium(user)) return true;
  // An unparseable date gives NaN, which is never greater than anything.
  return !!user?.premiumUntil && new Date(user.premiumUntil).getTime() > now.getTime();
};

/**
 * Words in a piece of writing. Rich-text formats are stored as HTML, where a
 * block boundary separates words but bold or italic inside a word must not.
 * Plain formats are left alone: a "<" in a screenplay is just a character.
 */
export const countWords = (body: string, isHtml: boolean): number => {
  const text = isHtml
    ? body
        .replace(/<\/?(p|div|li|ul|ol|h[1-6]|br|blockquote)\b[^>]*>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
    : body;
  return text.split(/\s+/).filter(Boolean).length;
};

/**
 * Whether an edit may go ahead. A limit only ever stops a work growing past it:
 * someone already over it (Premium lapsed, or written before limits existed) can
 * still edit and cut. `limit` is null when no limit applies.
 */
export const canChangeWords = (before: number, after: number, limit: number | null) =>
  limit === null || after <= limit || after <= before;
