import React, { useMemo, useState } from 'react';
import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { searchOutline } from 'ionicons/icons';
import { useQuery } from '@tanstack/react-query';
import { usePrompt } from '@/hooks/useDialog';
import { useUiStore } from '@/store/slices/uiStore';
import { apiErrorMessage } from '@/utils/apiError';

import { AdminShell } from '../../features/admin/components/AdminShell';
import { EmptyState, Section } from '../../features/admin/components/StatCard';
import { adminData } from '../../features/admin/services/adminData.service';
import { adminApi } from '../../features/admin/services/rest.repository';
import {
  useAdminCollection,
  useAdminMutations,
} from '../../features/admin/hooks/useAdminCollection';
import { useCan } from '../../features/admin/hooks/useAdminAuth';
import { useOrphanedUsers } from '../../features/admin/hooks/useOrphanedUsers';
import {
  formatNumber,
  formatWhen,
  humanise,
  statusTone,
} from '../../features/admin/utils/format';
import { USER_TYPE, USERS_PAGE_SIZE, ROLES } from '../../features/admin/config/queues';
import type { AdminRecord } from '../../features/admin/types/admin.types';

const AdminUsersPage: React.FC = () => {
  const can = useCan();
  // `USER_TYPE` and the page size are shared with the sidebar's hover prefetch,
  // which builds the same query key — see features/admin/config/queues.
  const list = useAdminCollection(USER_TYPE, USERS_PAGE_SIZE);
  const { update } = useAdminMutations('Users');
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState<AdminRecord | null>(null);
  const askFor = usePrompt();
  const showToast = useUiStore((s) => s.showToast);

  /**
   * Rows whose account no longer exists. Asked about the rows actually
   * loaded, so paging further down checks the new ones too.
   */
  const orphans = useOrphanedUsers(useMemo(() => list.rows.map((r) => r.id), [list.rows]));

  const suspend = async (user: AdminRecord) => {
    const reason = await askFor({
      header: `Suspend ${user.displayName ?? user.username ?? 'this user'}?`,
      message: 'Give a reason — the user sees it.',
      placeholder: 'Repeated harassment in group posts',
      confirmText: 'Suspend',
    });
    if (reason === null) return;
    // SweetAlert refused to close on an empty field. IonAlert has no validator,
    // so the check moves here: say why nothing happened rather than suspending
    // someone with a blank reason.
    if (!reason.trim()) {
      showToast('Suspension needs a reason — nothing was changed', 'warning');
      return;
    }

    try {
      await adminApi.suspendUser(user.id, reason);
    } catch {
      // Backend route not live yet: fall back to the status field so the app's
      // own guards still lock the account out.
      await update.mutateAsync({
        id: user.id,
        patch: { status: 'suspended', suspensionReason: reason },
      });
    }
    list.refetch();
  };

  const reinstate = async (user: AdminRecord) => {
    try {
      await adminApi.reinstateUser(user.id);
    } catch {
      await update.mutateAsync({
        id: user.id,
        patch: { status: 'active', suspensionReason: null },
      });
    }
    list.refetch();
  };

  const changeRole = async (user: AdminRecord) => {
    const role = await askFor({
      header: 'Set admin role',
      message: 'The role is written as a signed custom claim by the backend. Firestore rules read that claim, so this is what actually grants access.',
      choices: [
        { value: '', label: 'No admin access' },
        ...ROLES.map((r) => ({ value: r, label: humanise(r) })),
      ],
      selected: user.role ?? '',
      confirmText: 'Set role',
    });
    // `null` is cancel; `''` is the deliberate choice to remove the role.
    if (role === null) return;

    try {
      await adminApi.setUserRole(user.id, role || null);
      await list.refetch();
      // The claim is signed immediately, but the account's current ID token
      // keeps the old one until it refreshes. Saying so beats the operator
      // wondering why the person still cannot open the panel.
      showToast(
        role
          ? `${humanise(role)} granted. Takes effect when they next sign in or refresh.`
          : 'Admin access removed. Takes effect when their token next refreshes.',
        'success',
      );
    } catch (err) {
      // The server's own message is the useful one — "This action needs one of:
      // superadmin", "You cannot change your own role" — so surface it rather
      // than replacing it with a guess about what went wrong.
      showToast(`Role not changed. ${apiErrorMessage(err)}`, 'danger');
    }
  };

  return (
    <AdminShell
      title="Users"
      subtitle="Accounts, admin roles and suspensions."
      toolbar={<IonButton fill="clear" size="small" onClick={() => list.refetch()}>Refresh</IonButton>}
    >
      <div className="space-y-4">
        <form
          className="relative max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            list.setSearch(term.trim());
          }}
        >
          <IonIcon
            icon={searchOutline}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            // The magnifier beside it is decorative, and a placeholder is not a
            // name — it disappears the moment anything is typed.
            aria-label="Search users by username"
            placeholder="Search by username"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </form>

        {/*
          Stated once at the top as well as per row: with thirty rows on a
          page, a badge halfway down is easy to miss, and knowing the count is
          what tells you whether this is one stale record or a pattern.
        */}
        {orphans.count > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-900">
              {orphans.count === 1
                ? '1 profile below has no sign-in account.'
                : `${orphans.count} profiles below have no sign-in account.`}{' '}
              Their accounts were deleted and the records stayed behind, so roles and
              suspension cannot be applied to them. Deleting the record is usually what
              you want.
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white">
          {list.isLoading ? (
            <div className="flex justify-center py-16"><IonSpinner /></div>
          ) : list.rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No users match" body="Try a different username, or clear the search." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Admin role</th>
                    <th className="px-3 py-2 font-medium">Joined</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.rows.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="cursor-pointer px-3 py-2" onClick={() => setSelected(user)}>
                        <p className="font-medium text-slate-800">
                          {user.displayName ?? '—'}
                          {/*
                            Marked on the row rather than discovered on click:
                            this record's account is gone, so Role and Suspend
                            can only fail on it. Text, not just colour.
                          */}
                          {orphans.isOrphan(user.id) && (
                            <span
                              className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900"
                              title="This profile has no sign-in account — the account was deleted and the record stayed behind. Role and suspension cannot be applied to it."
                            >
                              No account
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {user.username ? `@${user.username}` : user.email ?? user.id}
                        </p>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusTone(user.status ?? 'active')}`}>
                          {humanise(user.status ?? 'active')}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs capitalize text-slate-600">
                        {user.role ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {formatWhen(user.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {can('users.role') && (
                          <button
                            onClick={() => changeRole(user)}
                            /**
                             * Disabled rather than hidden: the control belongs
                             * on this row, it just cannot do anything here, and
                             * removing it would read as "you lack permission".
                             */
                            disabled={orphans.isOrphan(user.id)}
                            title={orphans.isOrphan(user.id)
                              ? 'No sign-in account to hold a role'
                              : undefined}
                            className="mr-3 text-xs text-indigo-600 underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                          >
                            Role
                          </button>
                        )}
                        {can('users.suspend') && (
                          user.status === 'suspended' ? (
                            <button
                              onClick={() => reinstate(user)}
                              disabled={orphans.isOrphan(user.id)}
                              className="text-xs text-emerald-600 underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                            >
                              Reinstate
                            </button>
                          ) : (
                            <button
                              onClick={() => suspend(user)}
                              disabled={orphans.isOrphan(user.id)}
                              title={orphans.isOrphan(user.id)
                                ? 'No sign-in account to suspend'
                                : undefined}
                              className="text-xs text-rose-600 underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                            >
                              Suspend
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {list.hasNextPage && (
            <div className="border-t border-slate-200 p-3 text-center">
              <IonButton fill="clear" size="small" onClick={() => list.fetchNextPage()}>
                Load more
              </IonButton>
            </div>
          )}
        </div>

        {selected && <UserActivity user={selected} onClose={() => setSelected(null)} />}
      </div>
    </AdminShell>
  );
};

/** What this account has actually done — the context you need before acting on it. */
const UserActivity: React.FC<{ user: AdminRecord; onClose: () => void }> = ({ user, onClose }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'user-activity', user.id],
    queryFn: async () => {
      const [works, posts, comments, listings, orders, followers] = await Promise.all([
        adminData.count('Works', { authorId: user.id }),
        adminData.count('Posts', { authorId: user.id }),
        adminData.count('Comments', { authorId: user.id }),
        adminData.count('GhostwriterListings', { userId: user.id }),
        adminData.count('Orders', { buyerId: user.id }),
        adminData.count('Follows', { followingId: user.id }),
      ]);
      return { works, posts, comments, listings, orders, followers };
    },
  });

  const stats: [string, number | undefined][] = [
    ['Works', data?.works],
    ['Posts', data?.posts],
    ['Comments', data?.comments],
    ['Listings', data?.listings],
    ['Orders placed', data?.orders],
    ['Followers', data?.followers],
  ];

  return (
    <Section
      title={user.displayName ?? user.username ?? user.id}
      subtitle={`Account ${user.id}`}
      action={<IonButton fill="clear" size="small" onClick={onClose}>Close</IonButton>}
    >
      {isLoading ? (
        <IonSpinner />
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-slate-50 p-3">
              <p className="font-mono text-lg font-semibold text-slate-900">{formatNumber(value)}</p>
              <p className="text-xs text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      )}
      {user.suspensionReason && (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          Suspended: {user.suspensionReason}
        </p>
      )}
    </Section>
  );
};

export default AdminUsersPage;
