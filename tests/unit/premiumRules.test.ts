import {
  canChangeWords, countWords, hasLifetimePremium, isPremiumActive,
} from '@/features/premium/premiumRules';

const NOW = new Date('2026-03-10T12:00:00Z');

describe('isPremiumActive', () => {
  it('follows the expiry date of a plan', () => {
    expect(isPremiumActive({ isPremium: false, premiumUntil: '2026-03-11T00:00:00Z' }, NOW)).toBe(true);
    expect(isPremiumActive({ isPremium: false, premiumUntil: '2026-03-09T00:00:00Z' }, NOW)).toBe(false);
  });

  it('never lapses for the old one-off purchase', () => {
    expect(isPremiumActive({ isPremium: true }, NOW)).toBe(true);
    expect(hasLifetimePremium({ isPremium: true })).toBe(true);
  });

  it('is false for a free account, no account, or a broken date', () => {
    expect(isPremiumActive({ isPremium: false }, NOW)).toBe(false);
    expect(isPremiumActive(null, NOW)).toBe(false);
    expect(isPremiumActive({ isPremium: false, premiumUntil: 'soon' }, NOW)).toBe(false);
  });
});

describe('countWords', () => {
  it('counts plain text across lines', () => {
    expect(countWords('  Roses are red,\n\nviolets are blue  ', false)).toBe(6);
    expect(countWords('', false)).toBe(0);
  });

  it('keeps angle brackets in plain formats', () => {
    expect(countWords('a < b > c', false)).toBe(5);
  });

  it('separates words at block boundaries but not inside them', () => {
    expect(countWords('<div>one</div><div>two</div>three<br>four', true)).toBe(4);
    expect(countWords('<b>un</b>believable&nbsp;news', true)).toBe(2);
    expect(countWords('<div><br></div>', true)).toBe(0);
  });
});

describe('canChangeWords', () => {
  it('allows anything when no limit applies', () => {
    expect(canChangeWords(20_000, 90_000, null)).toBe(true);
  });

  it('allows writing up to the limit and stops there', () => {
    expect(canChangeWords(14_999, 15_000, 15_000)).toBe(true);
    expect(canChangeWords(15_000, 15_001, 15_000)).toBe(false);
    expect(canChangeWords(100, 20_000, 15_000)).toBe(false);
  });

  // Premium lapsed, or written before limits existed.
  it('lets an over-limit work be edited and cut, but not grow', () => {
    expect(canChangeWords(20_000, 20_000, 15_000)).toBe(true);
    expect(canChangeWords(20_000, 19_000, 15_000)).toBe(true);
    expect(canChangeWords(20_000, 20_001, 15_000)).toBe(false);
  });
});
