import { describe, expect, it } from 'vitest';
import { latestWorkIds, othersPublished, portfolio } from '@/features/profile/profileLists';
import type { Work } from '@/types';

const work = (id: string, authorId: string, status = 'published', updatedAt = '2026-01-01') =>
  ({ id, authorId, status, updatedAt, createdAt: updatedAt }) as Work;

describe('latestWorkIds', () => {
  it('puts the most recent like or repost first, and stops at the cap', () => {
    const rows = [
      { workId: 'old', createdAt: '2026-01-01' },
      { workId: 'new', createdAt: '2026-03-01' },
      { workId: 'mid', createdAt: '2026-02-01' },
    ];
    expect(latestWorkIds(rows, 2)).toEqual(['new', 'mid']);
  });
});

describe('othersPublished', () => {
  it("drops the person's own work, drafts and deleted works", () => {
    const kept = othersPublished(
      [work('a', 'them'), work('b', 'me'), work('c', 'them', 'draft'), null], 'me');
    expect(kept.map(w => w.id)).toEqual(['a']);
  });
});

describe('portfolio', () => {
  it('joins own works and collaborations, published only, newest first, without repeats', () => {
    const own = [work('mine', 'me', 'published', '2026-01-01'), work('wip', 'me', 'draft')];
    const shared = [work('joint', 'them', 'published', '2026-05-01'), work('mine', 'me')];
    expect(portfolio(own, shared).map(w => w.id)).toEqual(['joint', 'mine']);
  });
});
