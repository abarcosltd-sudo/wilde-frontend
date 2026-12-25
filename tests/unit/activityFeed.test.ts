import { vi, describe, it, expect, beforeEach } from 'vitest';

/**
 * The activity feed reads the recent tail of nine collections and merges them
 * into one timeline. The merge is where it can quietly go wrong: an event
 * placed in the wrong order, an undated document crashing the sort, or one
 * unreadable collection blanking the whole screen.
 *
 * `adminData` is mocked so these run against the merge logic alone, with no
 * Firestore and no network.
 */
const list = vi.fn();

vi.mock('@/features/admin/services/adminData.service', () => ({
  adminData: { list: (...args: unknown[]) => list(...args) },
}));

const { activityService } = await import('@/features/admin/services/activity.service');

/** An empty page in the shape the repository returns. */
const empty = { items: [], cursor: null, hasMore: false };

const page = (items: Record<string, unknown>[]) => ({ items, cursor: null, hasMore: false });

const hoursAgo = (n: number) => new Date(Date.now() - n * 3600_000).toISOString();

/**
 * Answers one named collection with the given documents and every other
 * collection with nothing, so each test states only the data it cares about.
 */
const only = (collection: string, items: Record<string, unknown>[]) => {
  list.mockImplementation((q: { collection: string }) =>
    Promise.resolve(q.collection === collection ? page(items) : empty));
};

/**
 * Braced on purpose. `mockReset()` returns the mock, and a hook that returns a
 * function hands Vitest a teardown callback — so `() => list.mockReset()`
 * makes Vitest call `list()` with no arguments after every test, which lands
 * inside whatever implementation the test just installed.
 */
beforeEach(() => { list.mockReset(); });

describe('activityService.recent', () => {
  it('reads every source collection once', async () => {
    list.mockResolvedValue(empty);
    await activityService.recent(30);

    const collections = list.mock.calls.map((c) => c[0].collection);
    expect(collections).toContain('Users');
    expect(collections).toContain('Works');
    expect(collections).toContain('Orders');
    // One read per source, not one per source per day.
    expect(new Set(collections).size).toBe(collections.length);
  });

  it('orders merged events newest first across collections', async () => {
    list.mockImplementation((q: { collection: string }) => {
      if (q.collection === 'Users') return Promise.resolve(page([{ id: 'u1', createdAt: hoursAgo(5) }]));
      if (q.collection === 'Works') return Promise.resolve(page([{ id: 'w1', authorId: 'u1', createdAt: hoursAgo(1) }]));
      if (q.collection === 'Posts') return Promise.resolve(page([{ id: 'p1', authorId: 'u1', createdAt: hoursAgo(3) }]));
      return Promise.resolve(empty);
    });

    const feed = await activityService.recent(30);
    expect(feed.events.map((e) => e.recordId)).toEqual(['w1', 'p1', 'u1']);
  });

  it('drops events older than the requested window', async () => {
    only('Users', [
      { id: 'recent', createdAt: hoursAgo(2) },
      { id: 'ancient', createdAt: hoursAgo(24 * 60) },
    ]);

    const feed = await activityService.recent(7);
    expect(feed.events.map((e) => e.recordId)).toEqual(['recent']);
  });

  it('skips undated documents rather than placing them arbitrarily', async () => {
    only('Users', [
      { id: 'dated', createdAt: hoursAgo(1) },
      { id: 'undated' },
      { id: 'unparseable', createdAt: 'not a date' },
    ]);

    const feed = await activityService.recent(30);
    expect(feed.events.map((e) => e.recordId)).toEqual(['dated']);
  });

  it('keeps the readable collections when one is refused', async () => {
    list.mockImplementation((q: { collection: string }) => {
      if (q.collection === 'Orders') return Promise.reject(new Error('permission-denied'));
      if (q.collection === 'Users') return Promise.resolve(page([{ id: 'u1', createdAt: hoursAgo(1) }]));
      return Promise.resolve(empty);
    });

    const feed = await activityService.recent(30);
    expect(feed.events.map((e) => e.recordId)).toEqual(['u1']);
    expect(feed.unavailable).toEqual(['Orders']);
  });

  it('counts distinct actors, not events', async () => {
    only('Posts', [
      { id: 'p1', authorId: 'u1', createdAt: hoursAgo(1) },
      { id: 'p2', authorId: 'u1', createdAt: hoursAgo(2) },
      { id: 'p3', authorId: 'u2', createdAt: hoursAgo(3) },
    ]);

    const feed = await activityService.recent(30);
    expect(feed.events).toHaveLength(3);
    expect(feed.activeUsers).toBe(2);
  });

  it('counts only the last 24 hours as today', async () => {
    only('Posts', [
      { id: 'p1', authorId: 'u1', createdAt: hoursAgo(2) },
      { id: 'p2', authorId: 'u1', createdAt: hoursAgo(40) },
    ]);

    const feed = await activityService.recent(30);
    expect(feed.events).toHaveLength(2);
    expect(feed.today).toBe(1);
  });

  it('takes a signup\'s actor from the document id, not a field', async () => {
    only('Users', [{ id: 'uid-123', createdAt: hoursAgo(1) }]);

    const feed = await activityService.recent(30);
    expect(feed.events[0].actorId).toBe('uid-123');
    expect(feed.events[0].kind).toBe('signup');
  });

  it('groups per-kind counts for the filter chips', async () => {
    list.mockImplementation((q: { collection: string }) => {
      if (q.collection === 'Posts') return Promise.resolve(page([
        { id: 'p1', authorId: 'u1', createdAt: hoursAgo(1) },
        { id: 'p2', authorId: 'u1', createdAt: hoursAgo(2) },
      ]));
      if (q.collection === 'Comments') return Promise.resolve(page([
        { id: 'c1', authorId: 'u2', createdAt: hoursAgo(3) },
      ]));
      return Promise.resolve(empty);
    });

    const feed = await activityService.recent(30);
    expect(feed.byKind).toEqual({ post: 2, comment: 1 });
  });

  it('distinguishes a published work from a started one', async () => {
    only('Works', [
      { id: 'w1', authorId: 'u1', status: 'published', title: 'Dusk', createdAt: hoursAgo(1) },
      { id: 'w2', authorId: 'u1', status: 'draft', title: 'Untitled', createdAt: hoursAgo(2) },
    ]);

    const feed = await activityService.recent(30);
    expect(feed.events[0].summary).toBe('published a work');
    expect(feed.events[0].detail).toBe('Dusk');
    expect(feed.events[1].summary).toBe('started a work');
  });

  it('gives each event a key unique across collections', async () => {
    // Two documents sharing an id in different collections is ordinary —
    // a React list keyed on the raw id would collide.
    list.mockImplementation((q: { collection: string }) => {
      if (q.collection === 'Posts') return Promise.resolve(page([{ id: 'same', authorId: 'u1', createdAt: hoursAgo(1) }]));
      if (q.collection === 'Comments') return Promise.resolve(page([{ id: 'same', authorId: 'u1', createdAt: hoursAgo(2) }]));
      return Promise.resolve(empty);
    });

    const feed = await activityService.recent(30);
    expect(new Set(feed.events.map((e) => e.id)).size).toBe(2);
  });
});
