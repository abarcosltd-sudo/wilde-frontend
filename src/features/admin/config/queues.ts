/**
 * Moderation queues and the Users table definition.
 *
 * These were declared inside their pages, which was fine until the sidebar
 * needed to prefetch their data on hover. A prefetch helper that imported a
 * page would pull that page into the shared bundle and quietly undo the code
 * splitting the admin panel depends on — so the shapes the queries are built
 * from live here instead, where both the page and the prefetch can read them
 * without either importing the other.
 */
import type { ContentTypeDef } from '../types/admin.types';

export interface QueueDef {
  id: string;
  typeId: string;
  title: string;
  subtitle: string;
  filters: Record<string, unknown>;
  orderBy: string;
  resolve: { label: string; patch: Record<string, unknown> }[];
}

/** Everything waiting on a human decision, in the order it should be handled. */
export const QUEUES: QueueDef[] = [
  {
    id: 'flagged-posts',
    typeId: 'posts',
    title: 'Flagged posts',
    subtitle: 'Reported by readers, still visible',
    filters: { status: 'flagged' },
    orderBy: 'createdAt',
    resolve: [
      { label: 'Keep up', patch: { status: 'visible', reportCount: 0 } },
      { label: 'Take down', patch: { status: 'hidden' } },
    ],
  },
  {
    id: 'flagged-comments',
    typeId: 'comments',
    title: 'Flagged comments',
    subtitle: 'Reported by readers, still visible',
    filters: { status: 'flagged' },
    orderBy: 'createdAt',
    resolve: [
      { label: 'Keep up', patch: { status: 'visible', reportCount: 0 } },
      { label: 'Take down', patch: { status: 'hidden' } },
    ],
  },
  {
    id: 'pending-listings',
    typeId: 'listings',
    title: 'Listings awaiting approval',
    subtitle: 'Sellers cannot trade until these clear',
    filters: { status: 'pending' },
    orderBy: 'createdAt',
    resolve: [
      { label: 'Approve', patch: { status: 'active' } },
      { label: 'Reject', patch: { status: 'rejected' } },
    ],
  },
  {
    id: 'disputed-orders',
    typeId: 'orders',
    title: 'Disputed orders',
    subtitle: 'Money is held until someone decides',
    filters: { status: 'disputed' },
    orderBy: 'createdAt',
    resolve: [
      { label: 'Side with seller', patch: { status: 'completed' } },
      { label: 'Cancel order', patch: { status: 'cancelled' } },
    ],
  },
];

/** How many rows a moderation queue shows. Must match the page's query. */
export const QUEUE_PAGE_SIZE = 10;

/**
 * Users get their own screen — roles and suspension are not ordinary field
 * edits — so this type is not in `CONTENT_TYPES` and has no `/admin/c/users`
 * route. It still describes a collection, which is why it lives here.
 */
export const USER_TYPE: ContentTypeDef = {
  id: 'users',
  collection: 'Users',
  label: 'User',
  plural: 'Users',
  group: 'system',
  icon: 'peopleOutline',
  titleField: 'displayName',
  createdField: 'createdAt',
  statusField: 'status',
  searchFields: ['username', 'displayName', 'email'],
  fields: [
    { key: 'displayName', label: 'Name', kind: 'string', column: true, editable: true },
    { key: 'username', label: 'Username', kind: 'string', column: true },
    { key: 'email', label: 'Email', kind: 'string', column: true },
    { key: 'status', label: 'Status', kind: 'enum', column: true,
      options: ['active', 'suspended', 'deactivated'] },
    { key: 'role', label: 'Role', kind: 'enum', column: true,
      options: ['', 'analyst', 'moderator', 'admin', 'superadmin'] },
    { key: 'createdAt', label: 'Joined', kind: 'timestamp', column: true },
  ],
};

/** The staff roles that can be granted, in increasing order of power. */
export const ROLES = ['analyst', 'moderator', 'admin', 'superadmin'] as const;

/** Rows per page on the Users screen. Must match the page's query. */
export const USERS_PAGE_SIZE = 30;
