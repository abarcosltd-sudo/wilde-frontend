import { connectionIds } from '@/features/home/connections';

const at = (hoursAgo: number) => new Date(Date.UTC(2026, 10, 20, 12) - hoursAgo * 3_600_000).toISOString();

describe('connectionIds', () => {
  it('lists both the people you follow and the people who follow you', () => {
    const ids = connectionIds(
      [{ followingId: 'a', createdAt: at(5) }],
      [{ followerId: 'b', createdAt: at(3) }],
      'me',
    );
    expect(ids.sort()).toEqual(['a', 'b']);
  });

  it('shows someone who is on both sides once', () => {
    const ids = connectionIds(
      [{ followingId: 'a', createdAt: at(9) }],
      [{ followerId: 'a', createdAt: at(2) }],
      'me',
    );
    expect(ids).toEqual(['a']);
  });

  it('puts the newest connection first, using the newer time for a mutual one', () => {
    const ids = connectionIds(
      [{ followingId: 'old', createdAt: at(50) }, { followingId: 'mutual', createdAt: at(40) }],
      [{ followerId: 'new', createdAt: at(1) }, { followerId: 'mutual', createdAt: at(10) }],
      'me',
    );
    expect(ids).toEqual(['new', 'mutual', 'old']);
  });

  it('never includes the user themselves', () => {
    expect(connectionIds([{ followingId: 'me', createdAt: at(1) }], [{ followerId: 'me', createdAt: at(1) }], 'me'))
      .toEqual([]);
  });

  it('is empty for someone with no connections', () => {
    expect(connectionIds([], [], 'me')).toEqual([]);
  });

  it('caps the list', () => {
    const following = Array.from({ length: 30 }, (_, i) => ({ followingId: `u${i}`, createdAt: at(i) }));
    expect(connectionIds(following, [], 'me', 20)).toHaveLength(20);
    expect(connectionIds(following, [], 'me', 20)[0]).toBe('u0');
  });

  it('copes with a follow whose timestamp has not resolved yet', () => {
    const ids = connectionIds([{ followingId: 'a', createdAt: null as unknown as string }], [], 'me');
    expect(ids).toEqual(['a']);
  });

  it('ignores rows with a missing id', () => {
    expect(connectionIds([{ followingId: undefined as unknown as string, createdAt: at(1) }], [], 'me')).toEqual([]);
  });
});
