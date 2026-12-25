import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { adminApi } from '../services/rest.repository';

/**
 * Which rows in the Users table have no sign-in account behind them.
 *
 * A Users document can outlive the account it describes — deleting the account
 * in the Auth console leaves the Firestore document untouched — and the table
 * reads Firestore, so such a row looks entirely ordinary. The first sign
 * anything is wrong is a 404 when someone tries to change its role. This asks
 * the backend, which is the only side that can see the Auth directory.
 *
 * Failures are deliberately silent. This is an annotation on a table that
 * worked before it existed: if the endpoint is not deployed, or the caller is
 * not staff, or the network is down, the right outcome is the table as it was
 * — not an error banner over a list that is otherwise fine.
 */

/** `getUsers` resolves at most 100 identifiers per call. */
const BATCH = 100;

const chunk = <T>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

export function useOrphanedUsers(uids: string[]) {
  /**
   * Deduped and sorted so the query key is stable: the table re-renders on
   * every keystroke in its search box, and an unsorted key would refetch each
   * time the same ids arrived in a different order.
   */
  const wanted = useMemo(
    () => [...new Set(uids.filter(Boolean))].sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uids.join(',')],
  );

  const query = useQuery({
    queryKey: ['admin', 'users', 'authStatus', wanted],
    enabled: wanted.length > 0,
    // An account's existence changes rarely, and the answer is only an
    // annotation — a stale one for a few minutes costs nothing.
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const pages = await Promise.all(
        chunk(wanted, BATCH).map((batch) => adminApi.usersAuthStatus(batch)),
      );
      return pages.flatMap((p) => p.missing);
    },
  });

  const missing = useMemo(() => new Set(query.data ?? []), [query.data]);

  return {
    /** True only when the backend confirmed this id has no account. */
    isOrphan: (uid: string) => missing.has(uid),
    /** How many of the rows asked about are orphaned. */
    count: missing.size,
    /**
     * False while loading or after a failure, so callers never present an
     * unchecked row as verified.
     */
    checked: query.isSuccess,
  };
}
