import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IonSpinner } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';

import { AdminShell } from '../../features/admin/components/AdminShell';
import { EmptyState, Section, StatCard } from '../../features/admin/components/StatCard';
import {
  activityService,
  ACTIVITY_LABELS,
  type ActivityEvent,
  type ActivityKind,
} from '../../features/admin/services/activity.service';
import { useReferenceLabels } from '../../features/admin/hooks/useReferenceLabels';
import { useAdminStore } from '../../features/admin/store/adminStore';
import { formatNumber, formatWhen, shortId } from '../../features/admin/utils/format';
import { contentTypeByCollection } from '../../features/admin/config/contentTypes';

/**
 * What users are doing on the platform, as one timeline.
 *
 * Every other screen in the panel is a table of one collection. This is the
 * only one that answers "what is happening", which is the question you
 * actually have when you open an admin panel in the morning.
 */

/** Dots carry the event kind at a glance; colour is never the only cue. */
const KIND_DOT: Record<ActivityKind, string> = {
  signup: 'bg-emerald-500',
  work: 'bg-indigo-500',
  chapter: 'bg-indigo-300',
  post: 'bg-sky-500',
  comment: 'bg-sky-300',
  follow: 'bg-violet-400',
  listing: 'bg-amber-500',
  order: 'bg-rose-500',
  job: 'bg-teal-500',
};

const Row: React.FC<{
  event: ActivityEvent;
  actorName?: string;
  onOpen: () => void;
}> = ({ event, actorName, onOpen }) => (
  <li className="flex items-start gap-3 border-b border-slate-100 py-3 last:border-0">
    <span
      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND_DOT[event.kind]}`}
      aria-hidden="true"
    />
    <div className="min-w-0 flex-1">
      <p className="text-sm text-slate-800">
        <button
          onClick={onOpen}
          className="font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
        >
          {actorName ?? (event.actorId ? shortId(event.actorId) : 'Someone')}
        </button>{' '}
        {event.summary}
      </p>
      {event.detail && (
        <p className="mt-0.5 truncate text-xs text-slate-500">{event.detail}</p>
      )}
    </div>
    {/*
      A timeline reads better relative ("3h ago") than absolute, but the exact
      time still matters when you are reconstructing what happened — so it is
      the title and the machine-readable `dateTime`.
    */}
    <time
      dateTime={event.at.toISOString()}
      className="shrink-0 pt-0.5 text-xs text-slate-400"
      title={formatWhen(event.at)}
    >
      {formatDistanceToNowStrict(event.at, { addSuffix: true })}
    </time>
  </li>
);

const AdminActivityPage: React.FC = () => {
  const history = useHistory();
  const range = useAdminStore((s) => s.range);
  const { setRange } = useAdminStore();
  const [kind, setKind] = useState<ActivityKind | 'all'>('all');

  const feed = useQuery({
    queryKey: ['admin', 'activity', range],
    queryFn: () => activityService.recent(range),
    // Activity is the one screen where being a minute stale is the point —
    // it is read to see what just happened.
    staleTime: 30_000,
    refetchInterval: 120_000,
  });

  const events = useMemo(
    () => (kind === 'all'
      ? feed.data?.events ?? []
      : (feed.data?.events ?? []).filter((e) => e.kind === kind)),
    [feed.data, kind],
  );

  // Only the rows on screen need names resolved, and the hook caches across
  // screens, so paging the filter does not re-read the same Users documents.
  const shown = useMemo(() => events.slice(0, 200), [events]);
  const labelFor = useReferenceLabels(
    useMemo(
      () => shown.filter((e) => e.actorId).map((e) => ({ collection: 'Users', id: e.actorId })),
      [shown],
    ),
  );

  /** Jump to the record behind an event, in whichever screen owns it. */
  const open = (event: ActivityEvent) => {
    if (event.collection === 'Users') {
      history.push('/admin/users');
      return;
    }
    const type = contentTypeByCollection(event.collection);
    if (type) history.push(`/admin/c/${type.id}`);
  };

  const counts = feed.data?.byKind ?? {};
  const kinds = (Object.keys(ACTIVITY_LABELS) as ActivityKind[])
    .filter((k) => (counts[k] ?? 0) > 0);

  return (
    <AdminShell
      title="Activity"
      subtitle={`What users have been doing over the last ${range} days.`}
      toolbar={(
        <div
          className="flex rounded-lg border border-slate-200 bg-white p-0.5"
          role="group"
          aria-label="Date range"
        >
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              onClick={() => setRange(days)}
              aria-pressed={range === days}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                range === days ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      )}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            label="Events"
            value={formatNumber(feed.data?.events.length)}
            hint={`Last ${range} days`}
            loading={feed.isLoading}
          />
          <StatCard
            label="In the last 24h"
            value={formatNumber(feed.data?.today)}
            loading={feed.isLoading}
          />
          <StatCard
            label="Active users"
            value={formatNumber(feed.data?.activeUsers)}
            hint="Did at least one thing"
            loading={feed.isLoading}
          />
        </div>

        {/*
          Say which sources did not load rather than silently showing a
          thinner feed — a missing collection looks exactly like a quiet week.
        */}
        {!!feed.data?.unavailable.length && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-900">
              Could not read {feed.data.unavailable.join(', ')}. Those events are missing from
              the feed below — usually a rules change or a database index that has not been
              created yet.
            </p>
          </div>
        )}

        <Section
          title="Timeline"
          subtitle={
            kind === 'all'
              ? `${formatNumber(events.length)} events, newest first`
              : `${formatNumber(events.length)} ${ACTIVITY_LABELS[kind].toLowerCase()}`
          }
          action={
            kinds.length > 0 ? (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by activity">
                <button
                  onClick={() => setKind('all')}
                  aria-pressed={kind === 'all'}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    kind === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All
                </button>
                {kinds.map((k) => (
                  <button
                    key={k}
                    onClick={() => setKind(k)}
                    aria-pressed={kind === k}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      kind === k
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {ACTIVITY_LABELS[k]} {counts[k]}
                  </button>
                ))}
              </div>
            ) : undefined
          }
        >
          {feed.isLoading ? (
            <div className="flex justify-center py-10"><IonSpinner /></div>
          ) : shown.length === 0 ? (
            <EmptyState
              title="Nothing yet"
              body={
                kind === 'all'
                  ? `No user activity in the last ${range} days. Try a longer range.`
                  : `No ${ACTIVITY_LABELS[kind].toLowerCase()} in the last ${range} days.`
              }
            />
          ) : (
            <>
              <ul className="-my-1">
                {shown.map((event) => (
                  <Row
                    key={event.id}
                    event={event}
                    actorName={labelFor('Users', event.actorId)}
                    onOpen={() => open(event)}
                  />
                ))}
              </ul>
              {events.length > shown.length && (
                <p className="pt-3 text-xs text-slate-500">
                  Showing the most recent {shown.length} of {formatNumber(events.length)}.
                  Narrow the range or pick a type to see further back.
                </p>
              )}
            </>
          )}
        </Section>
      </div>
    </AdminShell>
  );
};

export default AdminActivityPage;
