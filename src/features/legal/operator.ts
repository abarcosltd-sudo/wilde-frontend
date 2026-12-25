/**
 * Who operates WILDE, in one place.
 *
 * Every legal page reads these values, so the business details appear
 * identically on all of them and are corrected in a single edit. Nigerian
 * law (and the payment providers' own onboarding rules) require a trading
 * entity to be identifiable to the people it sells to — a support email on
 * its own is not enough once money changes hands.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * These are now the real registered details. If you ever edit them and cannot
 * confirm a value, write it as a `TODO:` string rather than guessing: those
 * render on the page as visible placeholders and trip `hasPlaceholders`
 * below, which puts a warning banner on every legal page. A
 * wrong-but-plausible company name or address is worse than an obvious gap,
 * and `npm run build` will not catch it for you.
 * ─────────────────────────────────────────────────────────────────────────
 */
interface Operator {
  legalName: string;
  tradingName: string;
  registrationNumber: string;
  address: string[];
  supportEmail: string;
  privacyEmail: string;
  copyrightEmail: string;
  jurisdiction: string;
  courts: string;
  minimumAge: number;
}

/**
 * Typed as `Operator` rather than left to `as const`: the values are meant to
 * be edited, and literal types would make a comparison like
 * `legalName !== tradingName` a compile error on today's placeholder strings.
 */
export const OPERATOR: Operator = {
  /** Registered company name, as filed with the CAC. Not the product name. */
  legalName: 'Abarcos Technologies Ltd',

  /** The product/trading name people know. Safe to leave as-is. */
  tradingName: 'WILDE',

  /** CAC registration number, e.g. "RC 1234567". */
  registrationNumber: 'RC8153385',

  /** Registered address, one line per element. */
  address: [
    "Opposite St Monica's Church Junction",
    'Statelowcost, Jos',
    'Plateau State',
    'Nigeria',
  ],

  /** Reaches a person. Already used by the Help page. */
  supportEmail: 'abarcosltd@gmail.com',

  /**
   * Where privacy requests go. May be the same as support — but it must be
   * monitored, because the NDPA puts a clock on these (see the policy).
   */
  privacyEmail: 'abarcosltd@gmail.com',

  /** Where copyright complaints and counter-notices go. */
  copyrightEmail: 'abarcosltd@gmail.com',

  /** Governing law and the courts that hear disputes. */
  jurisdiction: 'Nigeria',
  courts: 'the courts of Nigeria',

  /**
   * Minimum age to hold an account. 13 is the floor set by the NDPA's
   * treatment of children's data; the sign-up form states it and the Terms
   * make it a condition of the contract.
   */
  minimumAge: 13,
};

/** Rendered on every legal page, so one edit re-dates them all. */
export const LEGAL_LAST_UPDATED = '25 December 2026';

/** True while any `TODO:` remains, which puts a warning banner on the pages. */
export const hasPlaceholders =
  JSON.stringify(OPERATOR).includes('TODO:');

/** The address as a single display string, blank lines dropped. */
export const addressLine = OPERATOR.address.join(', ');
