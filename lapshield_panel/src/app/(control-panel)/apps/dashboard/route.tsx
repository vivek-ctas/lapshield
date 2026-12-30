import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Clock,
  CreditCard,
  IndianRupee,
  LayoutDashboard,
  MessageSquare,
  Package,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Alert,
  ChartSkeleton,
  DateText,
  KpiCard,
  ListCardSkeleton,
  ListingHeader,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { STATUS_TONE } from '../orders/components/OrderDetailDrawer';
import type { OrderStatus } from '../orders/api/orders.api';

interface DashboardSummary {
  totalOrders: number;
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  totalRevenue: number;
  todayOrders: number;
  publishedProducts: number;
  publishedBlogPosts: number;
  newLeads: number;
  lowStockCount: number;
  topProducts: Array<{ _id: string; name: string; units: number; revenue: number }>;
  ordersByStatus: Record<OrderStatus, number>;
  recentOrders: Array<{
    id: string;
    order_code: string;
    customer_name: string;
    total: number;
    status: OrderStatus;
    payment_status: string;
    created_at: string;
  }>;
  recentLeads: Array<{
    id: string;
    name: string;
    email: string;
    status: 'new' | 'contacted' | 'closed';
    created_at: string;
  }>;
}

interface TrendPoint {
  date: string;
  orders: number;
  revenue: number;
}

const STATUS_CHART_META: Array<{ key: OrderStatus; label: string; color: string }> = [
  { key: 'pending_payment', label: 'Pending Payment', color: '#F59E0B' },
  { key: 'payment_verified', label: 'Verified', color: '#3B82F6' },
  { key: 'shipped', label: 'Shipped', color: '#6366F1' },
  { key: 'delivered', label: 'Delivered', color: '#10B981' },
  { key: 'cancelled', label: 'Cancelled', color: '#EF4444' },
];

const LEAD_TONE: Record<'new' | 'contacted' | 'closed', 'warning' | 'info' | 'success'> = {
  new: 'warning',
  contacted: 'info',
  closed: 'success',
};

function shortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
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
      const res = await apiFetch<{ data: { trend: TrendPoint[] } }>(
        `/dashboard/sales-trend?range=${range}`,
      );
      return res.data.trend;
    },
    refetchInterval: 30000,
  });

  const s = summaryQuery.data;
  const trend = (trendQuery.data || []).map((pt) => ({
    ...pt,
    label: shortDate(pt.date),
  }));

  const statusData = STATUS_CHART_META.map((item) => ({
    name: item.label,
    value: s?.ordersByStatus?.[item.key] || 0,
    color: item.color,
  })).filter((d) => d.value > 0);

  const topProductsChart = (s?.topProducts || []).map((tp) => ({
    name: tp.name.length > 22 ? `${tp.name.slice(0, 22)}…` : tp.name,
    fullName: tp.name,
    units: tp.units,
    revenue: tp.revenue,
  }));

  const handleRefresh = () => {
    void summaryQuery.refetch();
    void trendQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <ListingHeader
        icon={<LayoutDashboard size={19} />}
        title="Dashboard"
        subtitle="Live overview of Lapshield orders, payments, products, and enquiries"
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 p-0.5">
              {(['7d', '30d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    range === r
                      ? 'bg-gradient-to-r from-[#2D4DE0] to-[#4C2CE8] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw
                size={15}
                className={summaryQuery.isFetching || trendQuery.isFetching ? 'animate-spin' : ''}
              />
            </button>
          </div>
        }
      />

      {summaryQuery.error && <Alert tone="error" message={(summaryQuery.error as Error).message} />}
      {trendQuery.error && <Alert tone="error" message={(trendQuery.error as Error).message} />}

      {/* KPI Snapshot Grid */}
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
            hint={`₹${Number(s?.pendingPaymentsAmount || 0).toLocaleString('en-IN')} awaiting verification`}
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
            hint={
              s?.lowStockCount
                ? `${s.lowStockCount} low stock`
                : `${s?.publishedBlogPosts ?? 0} published blog post(s)`
            }
            icon={<Package size={20} />}
            to="/products"
            tone="neutral"
          />
          <KpiCard
            label="New Enquiries"
            value={s?.newLeads ?? 0}
            hint="From website contact form"
            icon={<MessageSquare size={20} />}
            to="/leads"
            tone={s?.newLeads ? 'danger' : 'neutral'}
          />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {trendQuery.isLoading ? (
          <div className="lg:col-span-2">
            <ChartSkeleton height="h-64" />
          </div>
        ) : (
          <div className="lg:col-span-2 rounded-2xl border border-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-foreground">
                  Revenue &amp; Orders Trend
                </h2>
                <p className="text-xs text-muted-foreground">
                  Daily non-cancelled order revenue (
                  {range === '30d' ? 'Last 30 days' : 'Last 7 days'})
                </p>
              </div>
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-primary">
                {trend.reduce((acc, p) => acc + p.orders, 0)} orders
              </span>
            </div>

            {trend.every((p) => p.revenue === 0 && p.orders === 0) ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No order activity in the last {range === '30d' ? '30' : '7'} days.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2D4DE0" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#2D4DE0" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B172A',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                      formatter={(value: any, name: any) =>
                        name === 'revenue'
                          ? [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']
                          : [value, 'Orders']
                      }
                      labelFormatter={(_label, payload) => payload?.[0]?.payload?.date || _label}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#2D4DE0"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#revenueFill)"
                      activeDot={{ r: 5, fill: '#4C2CE8' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {summaryQuery.isLoading ? (
          <ChartSkeleton height="h-64" />
        ) : (
          <div className="rounded-2xl border border-border bg-white p-5 shadow-sm flex flex-col">
            <div className="mb-3">
              <h2 className="font-display text-base font-semibold text-foreground">
                Order Status Breakdown
              </h2>
              <p className="text-xs text-muted-foreground">Live distribution across all orders</p>
            </div>

            {statusData.length === 0 ? (
              <div className="flex flex-1 min-h-[220px] items-center justify-center text-sm text-muted-foreground">
                No orders placed yet.
              </div>
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B172A',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '10px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  {statusData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground truncate">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-semibold text-foreground">{item.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Snapshots Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {summaryQuery.isLoading ? (
          <>
            <ListCardSkeleton rows={4} />
            <ListCardSkeleton rows={4} />
            <ListCardSkeleton rows={4} />
          </>
        ) : (
          <>
            {/* Top Products Bar Chart */}
            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Top Products
                  </h2>
                  <p className="text-xs text-muted-foreground">By units sold</p>
                </div>
                <Link to="/products" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </div>
              {topProductsChart.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No product sales yet.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topProductsChart}
                      layout="vertical"
                      margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 11, fill: '#334155' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B172A',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '10px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                        formatter={(value: any, _name: any, props: any) => [
                          `${value} unit(s) · ₹${Number(props?.payload?.revenue || 0).toLocaleString('en-IN')}`,
                          props?.payload?.fullName || 'Product',
                        ]}
                      />
                      <Bar dataKey="units" fill="#2D4DE0" radius={[0, 6, 6, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Recent Orders Snapshot */}
            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Recent Orders
                  </h2>
                  <p className="text-xs text-muted-foreground">Latest 5 customer orders</p>
                </div>
                <Link to="/orders" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </div>
              {!s?.recentOrders?.length ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No orders placed yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {s.recentOrders.map((order) => (
                    <Link
                      key={order.id}
                      to="/orders"
                      className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0 last:pb-0 hover:bg-slate-50/70 rounded-lg px-1.5 py-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {order.order_code}
                          </span>
                          <StatusBadge
                            label={order.status.replace('_', ' ')}
                            tone={STATUS_TONE[order.status]}
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground truncate">
                          {order.customer_name} ·{' '}
                          <DateText value={order.created_at} showTime inline />
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-foreground whitespace-nowrap">
                        ₹{Number(order.total).toLocaleString('en-IN')}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Enquiries Snapshot */}
            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Recent Enquiries
                  </h2>
                  <p className="text-xs text-muted-foreground">Latest 5 contact submissions</p>
                </div>
                <Link to="/leads" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </div>
              {!s?.recentLeads?.length ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No enquiries yet.</p>
              ) : (
                <div className="space-y-3">
                  {s.recentLeads.map((lead) => (
                    <Link
                      key={lead.id}
                      to="/leads"
                      className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0 last:pb-0 hover:bg-slate-50/70 rounded-lg px-1.5 py-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {lead.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {lead.email} · <DateText value={lead.created_at} showTime inline />
                        </p>
                      </div>
                      <StatusBadge label={lead.status} tone={LEAD_TONE[lead.status]} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
