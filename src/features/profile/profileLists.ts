import { toMillis } from '@/utils/format';
import type { Work } from '@/types';

/**
 * What belongs on a profile. Works holds what the person made or worked on;
 * other people's work they liked or reposted is listed apart, so the two never
 * mix.
 */

/** How many liked or reposted works a profile lists, newest first. */
export const PROFILE_LIST_SIZE = 60;

type Saved = { workId: string; createdAt?: string };

/** The works behind a person's Like or Repost rows, most recent action first. */
export const latestWorkIds = (rows: Saved[], max = PROFILE_LIST_SIZE) =>
  [...rows]
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
    .slice(0, max)
    .map(row => row.workId);

/**
 * Only what is live and by someone else: an unpublished or deleted work drops
 * off, and a person's own work is already under Works.
 */
export const othersPublished = (works: (Work | null)[], profileId: string) =>
  works.filter((w): w is Work => !!w && w.status === 'published' && w.authorId !== profileId);

/** Own published works and published collaborations, as one list, newest first. */
export const portfolio = (own: Work[], collaborations: Work[]) => {
  const byId = new Map(
    [...own, ...collaborations].filter(w => w.status === 'published').map(w => [w.id, w]),
  );
  return [...byId.values()].sort((a, b) =>
    toMillis(b.updatedAt ?? b.createdAt) - toMillis(a.updatedAt ?? a.createdAt));
};
