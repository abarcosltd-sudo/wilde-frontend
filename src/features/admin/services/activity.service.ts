import { startOfDay, subDays } from 'date-fns';

import { adminData } from './adminData.service';
import { toDate } from './analytics.service';
import type { AdminRecord } from '../types/admin.types';

/**
 * What users are doing on the platform, as one timeline.
 *
 * The rest of the panel is organised by collection — Works here, Orders there —
 * which answers "what exists" but never "what happened". This reads the recent
 * tail of each collection that records a user action and merges them into a
 * single feed in time order, so a moderator can see the platform's pulse, and
 * follow one person's trail, without opening eight tables.
 *
 * Note this is user activity, not staff activity. What admins did is already
 * recorded in AdminAudit and has its own screen under Collections → Audit.
 */

export type ActivityKind =
  | 'signup' | 'work' | 'chapter' | 'post' | 'comment'
  | 'follow' | 'listing' | 'order' | 'job';

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  /** The user who did it. Resolved to a name by the page, via reference labels. */
  actorId?: string;
  /** One line, already written for a human. */
  summary: string;
  /** Extra context: a work title, an amount. Optional. */
  detail?: string;
  at: Date;
  /** Where to look it up: the collection and document behind the event. */
  collection: string;
  recordId: string;
}

interface SourceDef {
  kind: ActivityKind;
  collection: string;
  /** The timestamp that means "this happened". */
  dateField: string;
  /** Which field holds the user who acted. */
  actorField?: string;
  summary: (record: AdminRecord) => string;
  detail?: (record: AdminRecord) => string | undefined;
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

/**
 * Every collection that records something a user did.
 *
 * Deliberately not Notifications, Reminders or Streaks: those are things the
 * system did *to* a user, and they would drown the feed. Payments are left out
 * too — an Order already covers the purchase, and Payments carries provider
 * references that do not belong on a general activity screen.
 */
const SOURCES: SourceDef[] = [
  {
    kind: 'signup',
    collection: 'Users',
    dateField: 'createdAt',
    actorField: 'id',
    summary: () => 'joined WILDE',
    detail: (r) => text(r.username) && `@${text(r.username)}`,
  },
  {
    kind: 'work',
    collection: 'Works',
    dateField: 'createdAt',
    actorField: 'authorId',
    summary: (r) => (r.status === 'published' ? 'published a work' : 'started a work'),
    detail: (r) => text(r.title),
  },
  {
    kind: 'chapter',
    collection: 'Chapters',
    dateField: 'createdAt',
    actorField: 'authorId',
    summary: () => 'added a chapter',
    detail: (r) => text(r.title),
  },
  {
    kind: 'post',
    collection: 'Posts',
    dateField: 'createdAt',
    actorField: 'authorId',
    summary: () => 'posted in the community',
    detail: (r) => text(r.content)?.slice(0, 80),
  },
  {
    kind: 'comment',
    collection: 'Comments',
    dateField: 'createdAt',
    actorField: 'authorId',
    summary: () => 'left a comment',
    detail: (r) => text(r.content)?.slice(0, 80),
  },
  {
    kind: 'follow',
    collection: 'Follows',
    dateField: 'createdAt',
    actorField: 'followerId',
    summary: () => 'followed someone',
  },
  {
    kind: 'listing',
    collection: 'GhostwriterListings',
    dateField: 'createdAt',
    actorField: 'userId',
    summary: () => 'listed a service',
    detail: (r) => text(r.title),
  },
  {
    kind: 'order',
    collection: 'Orders',
    dateField: 'createdAt',
    actorField: 'buyerId',
    summary: (r) => `placed an order (${text(r.status) ?? 'unknown'})`,
    detail: (r) => text(r.description),
  },
  {
    kind: 'job',
    collection: 'Jobs',
    dateField: 'createdAt',
    actorField: 'posterId',
    summary: () => 'posted a job',
    detail: (r) => text(r.title),
  },
];

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  signup: 'Signups',
  work: 'Works',
  chapter: 'Chapters',
  post: 'Posts',
  comment: 'Comments',
  follow: 'Follows',
  listing: 'Listings',
  order: 'Orders',
  job: 'Jobs',
};

/**
 * How many recent rows to pull per collection.
 *
 * Each source is a separate read, so this is the knob that decides what the
 * screen costs. Fifty each is enough that the merged feed is dense at the top
 * — which is all anyone scrolls — without turning one page view into thousands
 * of document reads.
 */
const PER_SOURCE = 50;

export interface ActivityFeed {
  events: ActivityEvent[];
  /** Distinct users who did anything in the window. */
  activeUsers: number;
  /** Events in the last 24 hours. */
  today: number;
  /** Per-kind counts, for the filter chips. */
  byKind: Record<string, number>;
  /** Sources that failed to load, by collection name. */
  unavailable: string[];
}

export const activityService = {
  async recent(days: number): Promise<ActivityFeed> {
    const cutoff = startOfDay(subDays(new Date(), days - 1));

    /**
     * `allSettled`, not `all`: a collection that is empty, missing an index, or
     * refused by rules must not blank the whole screen. The ones that did load
     * are shown, and the page says which did not.
     */
    const results = await Promise.allSettled(
      SOURCES.map((source) =>
        adminData.list({
          collection: source.collection,
          pageSize: PER_SOURCE,
          orderByField: source.dateField,
          direction: 'desc',
        }),
      ),
    );

    const events: ActivityEvent[] = [];
    const unavailable: string[] = [];

    results.forEach((result, i) => {
      const source = SOURCES[i];
      if (result.status === 'rejected') {
        unavailable.push(source.collection);
        return;
      }
      for (const record of result.value.items) {
        const at = toDate(record[source.dateField]);
        // Undated documents cannot be placed on a timeline, and guessing a
        // position for them would be worse than leaving them off.
        if (!at || at < cutoff) continue;
        events.push({
          id: `${source.collection}:${record.id}`,
          kind: source.kind,
          actorId: source.actorField === 'id'
            ? record.id
            : text(record[source.actorField ?? '']),
          summary: source.summary(record),
          detail: source.detail?.(record),
          at,
          collection: source.collection,
          recordId: record.id,
        });
      }
    });

    events.sort((a, b) => b.at.getTime() - a.at.getTime());

    const dayAgo = subDays(new Date(), 1);
    const byKind: Record<string, number> = {};
    const actors = new Set<string>();
    for (const event of events) {
      byKind[event.kind] = (byKind[event.kind] ?? 0) + 1;
      if (event.actorId) actors.add(event.actorId);
    }

    return {
      events,
      activeUsers: actors.size,
      today: events.filter((e) => e.at >= dayAgo).length,
      byKind,
      unavailable,
    };
  },
};
