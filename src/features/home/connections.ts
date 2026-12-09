import { toMillis } from '@/utils/format';
import type { Follow } from '@/types';

/** How many people the Home rail shows. It scrolls sideways, so more is clutter. */
export const RAIL_SIZE = 20;

/**
 * The people to show on Home: everyone the user follows and everyone who follows
 * them, as one list of account ids.
 *
 * Each `Follow` row names two people; the one that isn't the user is the
 * connection. Someone who is both followed and a follower appears once, and the
 * user never appears in their own list. Most recent first, because a new
 * connection is the one worth a glance.
 */
export const connectionIds = (
  following: Pick<Follow, 'followingId' | 'createdAt'>[],
  followers: Pick<Follow, 'followerId' | 'createdAt'>[],
  selfId: string,
  max: number = RAIL_SIZE,
): string[] => {
  const latest = new Map<string, number>();
  const note = (id: string | undefined, createdAt: Follow['createdAt']) => {
    if (!id || id === selfId) return;
    // Keep the newest time if the same person is on both sides.
    latest.set(id, Math.max(latest.get(id) ?? 0, toMillis(createdAt)));
  };

  following.forEach(f => note(f.followingId, f.createdAt));
  followers.forEach(f => note(f.followerId, f.createdAt));

  return [...latest.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([id]) => id);
};
