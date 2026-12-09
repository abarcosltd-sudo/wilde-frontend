import React, { useState } from 'react';
import { IonPage, IonContent } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { PAGE_CLASS } from '@/components/layout/Page';
import { useOrders } from '@/features/marketplace/hooks/useOrders';
import { useUser } from '@/hooks/useUser';
import Avatar from '@/components/ui/Avatar';
import FilterChips, { Chip } from '@/components/ui/FilterChips';
import { SkeletonScreen, ListRowSkeleton } from '@/components/ui/Skeleton';
import { ROUTES } from '@/constants';
import { formatCurrency, formatTimeAgo } from '@/utils';
import { Order } from '@/types';

const TABS: Chip[] = [
  { id: 'purchases', label: 'Purchases' },
  { id: 'sales',     label: 'Sales' },
];

const STATUS_LABELS: Record<Order['status'], { label: string; className: string }> = {
  pending:   { label: 'Awaiting payment', className: 'bg-wilde-subtle text-wilde-muted' },
  active:    { label: 'In progress',      className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  completed: { label: 'Completed',        className: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200' },
  cancelled: { label: 'Payment failed',   className: 'bg-wilde-subtle text-wilde-muted' },
  disputed:  { label: 'Needs review',     className: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' },
};

const StatusChip: React.FC<{ status: Order['status'] }> = ({ status }) => {
  const { label, className } = STATUS_LABELS[status];
  return (
    <span className={`shrink-0 text-[11px] font-medium rounded-full px-2 py-0.5 ${className}`}>
      {label}
    </span>
  );
};

interface RowProps {
  order: Order;
  /** Whose side of the order this row is being shown from. */
  viewpoint: 'buyer' | 'seller';
  onMarkDelivered: (orderId: string) => void;
  isCompleting: boolean;
}

const OrderRow: React.FC<RowProps> = ({ order, viewpoint, onMarkDelivered, isCompleting }) => {
  const history = useHistory();
  // Premium is bought from the platform, which has no profile to resolve.
  const counterpartyId = viewpoint === 'buyer' ? order.sellerId : order.buyerId;
  const { user: counterparty } = useUser(
    order.kind === 'premium' ? undefined : counterpartyId,
  );

  // Only a paid service order needs a human to close it; a work unlocks and
  // premium applies on payment, so those arrive already completed.
  const needsDelivery = order.kind === 'listing' && order.status === 'active';

  const counterpartyLabel = order.kind === 'premium'
    ? 'WILDE'
    : counterparty?.displayName ?? '…';

  return (
    <div className="border border-wilde-border rounded-xl p-4">
      <div className="flex items-start gap-3">
        {order.kind !== 'premium' && (
          <Avatar src={counterparty?.photoURL} name={counterparty?.displayName} size="md" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[15px] font-semibold leading-tight">
              {order.description ?? 'Purchase'}
            </p>
            <StatusChip status={order.status} />
          </div>
          <p className="text-[13px] text-wilde-muted mt-0.5">
            {viewpoint === 'buyer' ? 'from' : 'for'} {counterpartyLabel}
            {' · '}{formatCurrency(order.amount, order.currency)}
            {' · '}{formatTimeAgo(order.createdAt)}
          </p>
        </div>
      </div>

      {(needsDelivery || (order.status === 'completed' && order.workId)) && (
        <div className="flex items-center gap-2 mt-3">
          {needsDelivery && (
            <button onClick={() => onMarkDelivered(order.id)} disabled={isCompleting}
              className="text-xs bg-wilde-black text-wilde-on-ink rounded-md px-3 py-1.5
                transition-opacity disabled:opacity-50">
              {viewpoint === 'seller' ? 'Mark delivered' : 'Confirm received'}
            </button>
          )}
          {order.status === 'completed' && order.workId && (
            <button onClick={() => history.push(ROUTES.READ_WORK.replace(':workId', order.workId!))}
              className="text-xs border border-wilde-border rounded-md px-3 py-1.5 active:bg-wilde-subtle">
              Read it
            </button>
          )}
        </div>
      )}

      {needsDelivery && (
        <p className="text-xs text-wilde-muted mt-2">
          {viewpoint === 'seller'
            ? 'Paid. Mark it delivered once you have handed the work over.'
            : 'Paid. Confirm once you have received the work.'}
        </p>
      )}
    </div>
  );
};

/**
 * What a buyer has paid for and what a seller owes.
 *
 * Before this, a service purchase left no trace the buyer could see — the money
 * moved, the seller got a notification, and that was the whole of it.
 */
const OrdersPage: React.FC = () => {
  const [tab, setTab] = useState('purchases');
  const { purchases, sales, isLoading, markDelivered, isCompleting } = useOrders();

  const isPurchases = tab === 'purchases';
  const orders = isPurchases ? purchases : sales;

  return (
    <IonPage>
      <IonContent>
        <div className={PAGE_CLASS}>
          <h1 className="font-display text-2xl font-bold tracking-tight mb-4">Orders</h1>

          <FilterChips chips={TABS} value={tab} onChange={setTab}
            label="Show purchases or sales" className="mb-5" />

          {isLoading ? (
            <SkeletonScreen label="orders"><ListRowSkeleton count={3} thumb={false} /></SkeletonScreen>
          ) : orders.length === 0 ? (
            <div className="text-center mt-12">
              <p className="text-wilde-muted text-sm">
                {isPurchases ? 'Nothing bought yet' : 'No sales yet'}
              </p>
              <p className="text-xs text-wilde-muted mt-1">
                {isPurchases
                  ? 'Works and services you buy will appear here.'
                  : 'When someone buys your work or commissions a service, it lands here.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 animate-fade-in">
              {orders.map(order => (
                <OrderRow key={order.id} order={order}
                  viewpoint={isPurchases ? 'buyer' : 'seller'}
                  onMarkDelivered={markDelivered}
                  isCompleting={isCompleting} />
              ))}
            </div>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default OrdersPage;
