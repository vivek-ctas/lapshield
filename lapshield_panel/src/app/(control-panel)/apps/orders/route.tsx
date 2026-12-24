import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Download, Eye, Filter, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import {
  Alert,
  Button,
  EmptyState,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  TableShell,
  TableSkeleton,
} from '@/components/ui';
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

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-orders', { statusFilter, search, sortBy, page, limit }],
    queryFn: () => listOrders({ status: statusFilter, search, sortBy, page, limit }),
    refetchInterval: 30000,
  });

  const orders = data?.results || [];
  const counts = data?.statusCounts || {};

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<ShoppingBag size={19} />}
        title="Orders"
        subtitle="Verify UPI payments, update shipping tracking, and manage customer orders"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="border border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={() => downloadOrdersCsv(statusFilter)}>
              <Download size={14} /> Export CSV
            </Button>
          </div>
        }
        filters={
          <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Left-most: Search bar */}
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search code, customer, phone..."
                className="w-full rounded-xl border border-white/20 bg-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors"
              />
            </div>

            {/* Right-most: Status Filter + Sort + Reset */}
            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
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

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
                <ArrowUpDown size={13} className="text-blue-300" />
                <select
                  aria-label="Sort orders"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
                >
                  <option value="created_at:desc">Newest first</option>
                  <option value="created_at:asc">Oldest first</option>
                  <option value="total:desc">Total: High to Low</option>
                  <option value="total:asc">Total: Low to High</option>
                </select>
              </div>

              {(search || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setSearchParams({});
                    setPage(1);
                  }}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-white/20 hover:text-white transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      {isLoading ? (
        <TableSkeleton />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders found"
          description={
            search || statusFilter !== 'all'
              ? 'Try clearing your search or switching status tabs.'
              : 'Orders placed from the website will appear here automatically.'
          }
          action={
            search || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setSearchParams({});
                  setPage(1);
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <TableShell
          page={data?.page}
          totalPages={data?.total_pages}
          totalResults={data?.total_results}
          limit={limit}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          onPageChange={setPage}
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <SortableHeader
                  label="Order"
                  field="created_at"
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
                <th className="px-4 py-3.5">Items &amp; State</th>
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
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const units = order.items.reduce((s, i) => s + i.quantity, 0);
                return (
                  <tr
                    key={order.id}
                    onClick={() => setSelected(order)}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-primary">{order.order_code}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(order.created_at).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-foreground">{order.customer.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{order.customer.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{units} unit(s)</span> ·{' '}
                      {order.shipping_address.state}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-foreground">
                      ₹{Number(order.total).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={order.payment?.status === 'verified' ? 'Verified' : 'Pending'}
                        tone={order.payment?.status === 'verified' ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={order.status.replace('_', ' ')}
                        tone={STATUS_TONE[order.status]}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(order);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                      >
                        <Eye size={13} /> View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
      )}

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
