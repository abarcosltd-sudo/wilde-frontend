import type { QueryClient } from '@tanstack/react-query';

import { adminData } from './services/adminData.service';
import { analyticsService } from './services/analytics.service';
import { activityService } from './services/activity.service';
import { contentTypeById } from './config/contentTypes';
import { QUEUES, QUEUE_PAGE_SIZE, USER_TYPE, USERS_PAGE_SIZE } from './config/queues';
import type { ContentTypeDef } from './types/admin.types';

/**
 * Warm a section's data from the sidebar, on hover.
 *
 * Prefetching the section's *module* removed one of the two waits on a first
 * click; this removes the other, which is the larger one — the module is a
 * local file, the data is a round-trip to Firestore.
 *
 * Hover rather than on mount, deliberately. Warming all nine-plus sections
 * when the panel opens would spend a great many Firestore reads on screens
 * nobody asked for, and reads are billed. A pointer resting on a link is a
 * genuine signal of intent, and it arrives a few hundred milliseconds before
 * the click — usually enough.
 *
 * Nothing here imports a page. A static import of one would pull it into the
 * shared bundle and undo the code splitting the panel relies on, which is why
 * the queue and user-table definitions were moved into `config/queues`.
 *
 * Every key below must match what the page itself builds, or the prefetch
 * fills a cache entry the page never reads and the hover costs reads while
 * saving nothing.
 */

/** `useAdminCollection`'s initial state, which forms part of its query key. */
const initialTableState = (type: ContentTypeDef) => ({
  search: '',
  filters: {},
  orderByField: type.createdField,
  direction: 'desc' as const,
});

/**
 * `prefetchQuery` resolves when the fetch does and rejects if it fails. A
 * speculative fetch must do neither loudly: swallow it, and let the real query
 * report the problem if the user does click through.
 */
const quietly = (p: Promise<unknown>) => { void p.catch(() => {}); };

const prefetchCollection = (qc: QueryClient, type: ContentTypeDef, pageSize: number) =>
  quietly(qc.prefetchInfiniteQuery({
    queryKey: ['admin', type.collection, initialTableState(type)],
    initialPageParam: null as unknown,
    queryFn: () => adminData.list({
      collection: type.collection,
      pageSize,
      orderByField: type.createdField,
      direction: 'desc',
      filters: {},
      search: undefined,
      searchField: undefined,
      cursor: null,
    }),
  }));

/** The four analytics reads behind Overview, Analytics and Market. */
const prefetchAnalytics = (qc: QueryClient, range: number) => {
  quietly(qc.prefetchQuery({
    queryKey: ['admin', 'analytics', 'overview'],
    queryFn: () => analyticsService.overview(),
    staleTime: 60_000,
  }));
  quietly(qc.prefetchQuery({
    queryKey: ['admin', 'analytics', 'growth', range],
    queryFn: () => analyticsService.growth(range),
    staleTime: 60_000,
  }));
  quietly(qc.prefetchQuery({
    queryKey: ['admin', 'analytics', 'market', range],
    queryFn: () => analyticsService.market(range),
    staleTime: 60_000,
  }));
  quietly(qc.prefetchQuery({
    queryKey: ['admin', 'analytics', 'creators', range],
    queryFn: () => analyticsService.topCreators(range),
    staleTime: 300_000,
  }));
};

const prefetchQueues = (qc: QueryClient) => {
  QUEUES.forEach((queue) => {
    const type = contentTypeById(queue.typeId);
    if (!type) return;
    quietly(qc.prefetchQuery({
      queryKey: ['admin', 'queue', queue.id],
      queryFn: () => adminData.list({
        collection: type.collection,
        filters: queue.filters,
        orderByField: queue.orderBy,
        direction: 'asc',
        pageSize: QUEUE_PAGE_SIZE,
      }),
    }));
  });
};

/**
 * Warm whatever sits behind one sidebar href. Unknown hrefs do nothing, so a
 * new link that nobody has taught this about costs nothing and breaks nothing
 * — it simply loads as it did before.
 */
export const prefetchQueriesForHref = (qc: QueryClient, href: string, range: number) => {
  if (href === '/admin' || href === '/admin/analytics') {
    prefetchAnalytics(qc, range);
    return;
  }
  if (href === '/admin/users') {
    prefetchCollection(qc, USER_TYPE, USERS_PAGE_SIZE);
    return;
  }
  if (href === '/admin/activity') {
    quietly(qc.prefetchQuery({
      queryKey: ['admin', 'activity', range],
      queryFn: () => activityService.recent(range),
      staleTime: 30_000,
    }));
    return;
  }
  if (href === '/admin/market') {
    prefetchAnalytics(qc, range);
    const listings = contentTypeById('listings');
    if (listings) prefetchCollection(qc, listings, 25);
    return;
  }
  if (href === '/admin/moderation') {
    prefetchQueues(qc);
    return;
  }
  if (href.startsWith('/admin/c/')) {
    const type = contentTypeById(href.slice('/admin/c/'.length));
    if (type) prefetchCollection(qc, type, 25);
  }
};
