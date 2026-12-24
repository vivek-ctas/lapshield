import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ShoppingBag, CreditCard, IndianRupee, Clock, Package, MessageSquare } from 'lucide-react';
import { Alert, KpiCard, ListingHeader, Skeleton } from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';

interface DashboardSummary {
  totalOrders: number;
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  totalRevenue: number;
  todayOrders: number;
  publishedProducts: number;
  newLeads: number;
  lowStockCount: number;
  topProducts: Array<{ _id: string; name: string; units: number; revenue: number }>;
}

interface TrendPoint {
  date: string;
  orders: number;
  revenue: number;
}

export default function DashboardRoute() {
  const [range, setRange] = useState<'7d' | '30d'>('7d');

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await apiFetch<{ data: DashboardSummary }>('/dashboard/summary');
      return res.data;
    },
    refetchInterval: 30000,
  });

  const trendQuery = useQuery({
    queryKey: ['dashboard-trend', range],
    queryFn: async () => {
      const res = await apiFetch<{ data: { trend: TrendPoint[] } }>(`/dashboard/sales-trend?range=${range}`);
      return res.data.trend;
    },
  });

  const s = summaryQuery.data;
  const trend = trendQuery.data || [];
  const maxRev = Math.max(1, ...trend.map((t) => t.revenue));

  return (
    <div className="space-y-6">
      <ListingHeader title="Dashboard" subtitle="Live overview of Lapshield orders, payments, products, and enquiries" />

      {summaryQuery.error && <Alert tone="error" message={(summaryQuery.error as Error).message} />}

      {summaryQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <KpiCard
            label="Pending Payments"
            value={s?.pendingPaymentsCount ?? 0}
            hint={`₹${Number(s?.pendingPaymentsAmount || 0).toFixed(0)} awaiting verification`}
            icon={<CreditCard size={20} />}
            to="/orders?status=pending_payment"
            tone="warning"
          />
          <KpiCard
            label="Verified Revenue"
            value={`₹${Number(s?.totalRevenue || 0).toLocaleString('en-IN')}`}
            hint="Verified, shipped & delivered"
            icon={<IndianRupee size={20} />}
            to="/orders?status=payment_verified"
            tone="success"
          />
          <KpiCard
            label="Total Orders"
            value={s?.totalOrders ?? 0}
            hint={`${s?.todayOrders ?? 0} placed today`}
            icon={<ShoppingBag size={20} />}
            to="/orders"
            tone="primary"
          />
          <KpiCard
            label="Today's Orders"
            value={s?.todayOrders ?? 0}
            hint="Since midnight"
            icon={<Clock size={20} />}
            to="/orders"
            tone="info"
          />
          <KpiCard
            label="Published Products"
            value={s?.publishedProducts ?? 0}
            hint={s?.lowStockCount ? `${s.lowStockCount} low stock` : 'Active on storefront'}
            icon={<Package size={20} />}
            to="/products"
            tone="neutral"
          />
          <KpiCard
            label="New Enquiries"
            value={s?.newLeads ?? 0}
            hint="From contact form"
            icon={<MessageSquare size={20} />}
            to="/leads"
            tone={s?.newLeads ? 'danger' : 'neutral'}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-white p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-foreground">Sales Trend</h2>
              <p className="text-xs text-muted-foreground">Non-cancelled order revenue</p>
            </div>
            <div className="flex gap-1.5">
              {(['7d', '30d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    range === r ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {trend.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No order data for this period yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-44 pt-4 overflow-x-auto">
              {trend.map((pt) => {
                const pct = Math.max(8, Math.round((pt.revenue / maxRev) * 100));
                return (
                  <div key={pt.date} className="flex-1 min-w-[28px] flex flex-col items-center gap-2 group">
                    <div className="w-full flex items-end justify-center h-32">
                      <div
                        className="w-full max-w-[34px] rounded-t-lg bg-primary/80 group-hover:bg-primary transition-colors"
                        style={{ height: `${pct}%` }}
                        title={`${pt.date}: ₹${pt.revenue} (${pt.orders} orders)`}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">{pt.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-foreground">Top Products</h2>
            <Link to="/products" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {!s?.topProducts?.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No product sales yet.</p>
          ) : (
            <div className="space-y-3">
              {s.topProducts.map((tp) => (
                <div key={tp._id} className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground line-clamp-1">{tp.name}</p>
                    <p className="text-xs text-muted-foreground">{tp.units} unit(s) sold</p>
                  </div>
                  <span className="text-sm font-semibold text-foreground whitespace-nowrap">
                    ₹{Number(tp.revenue).toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
