import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, Filter, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import {
  Alert,
  Button,
  CopyButton,
  DateText,
  EmptyState,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  TableShell,
  TableSkeletonRows,
} from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { downloadOrdersCsv, listOrders, type AdminOrder } from './api/orders.api';
import { OrderDetailDrawer, STATUS_TONE } from './components/OrderDetailDrawer';

const STATUS_OPTIONS = [
  { id: 'all', label: 'All Statuses' },
  { id: 'pending_payment', label: 'Pending Payment' },
  { id: 'payment_verified', label: 'Payment Verified' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

export default function OrdersRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus) setStatusFilter(paramStatus);
  }, [searchParams]);

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-orders', { statusFilter, search: debouncedQ, sortBy, page, limit }],
    queryFn: () => listOrders({ status: statusFilter, search: debouncedQ, sortBy, page, limit }),
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
  });

  const orders = data?.results || [];
  const counts = data?.statusCounts || {};

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSearchParams({});
    setPage(1);
  };

  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void refetch();
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<ShoppingBag size={19} />}
        title="Orders"
        subtitle="Verify UPI payments, update shipping tracking, and manage customer orders"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            </button>
            <Button variant="primary" size="sm" onClick={() => downloadOrdersCsv(statusFilter)}>
              <Download size={14} /> Export CSV
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search orders"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code, customer, phone..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by order status"
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStatusFilter(next);
                  setPage(1);
                  setSearchParams(next === 'all' ? {} : { status: next });
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const count = opt.id === 'all' ? undefined : counts[opt.id];
                  return (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                      {count !== undefined && count > 0 ? ` (${count})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      <TableShell
        page={isLoading ? undefined : data?.page}
        totalPages={isLoading ? undefined : data?.total_pages}
        totalResults={isLoading ? undefined : data?.total_results}
        limit={limit}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onPageChange={setPage}
      >
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-[13px] font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <SortableHeader
                label="Order"
                field="order_code"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <SortableHeader
                label="Customer"
                field="customer.name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Email"
                field="customer.email"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-4 py-3">Items &amp; State</th>
              <SortableHeader
                label="Total"
                field="total"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Date"
                field="created_at"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Payment"
                field="payment.status"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Status"
                field="status"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={9} rows={8} />
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    title="No orders found"
                    description={
                      search || statusFilter !== 'all'
                        ? 'Try clearing your search or status filter.'
                        : 'Orders placed from the website will appear here automatically.'
                    }
                    action={
                      search || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Reset Filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const units = order.items.reduce((s, i) => s + i.quantity, 0);
                return (
                  <tr
                    key={order.id}
                    onClick={() => setSelected(order)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <td
                      className="px-5 py-2.5 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-primary">
                          {order.order_code}
                        </span>
                        <CopyButton value={order.order_code} label="order code" iconOnly />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <p className="text-xs font-semibold text-foreground leading-tight">
                        {order.customer.name}
                      </p>
                      <div
                        className="mt-0.5 inline-flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {order.customer.phone}
                        </span>
                        {order.customer.phone && (
                          <CopyButton
                            value={order.customer.phone}
                            label="phone"
                            iconOnly
                            className="h-4 w-4"
                          />
                        )}
                      </div>
                    </td>
                    <td
                      className="px-4 py-2.5 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {order.customer.email ? (
                        <div className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="text-xs text-muted-foreground truncate max-w-[190px]">
                            {order.customer.email}
                          </span>
                          <CopyButton
                            value={order.customer.email}
                            label="email"
                            iconOnly
                            className="h-5 w-5 shrink-0"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      <span className="font-medium text-foreground">{units} unit(s)</span> ·{' '}
                      {order.shipping_address.state}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-foreground whitespace-nowrap">
                      ₹{Number(order.total).toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <DateText value={order.created_at} showTime inline />
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <StatusBadge
                        label={order.payment?.status === 'verified' ? 'Verified' : 'Pending'}
                        tone={order.payment?.status === 'verified' ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <StatusBadge
                        label={order.status.replace('_', ' ')}
                        tone={STATUS_TONE[order.status]}
                      />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(order);
                        }}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                        title="View order"
                        aria-label={`View order ${order.order_code}`}
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableShell>

      <OrderDetailDrawer
        open={!!selected}
        onClose={() => setSelected(null)}
        order={selected}
        onUpdated={(updated) => {
          setSelected(updated);
          queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        }}
      />
    </div>
  );
}
