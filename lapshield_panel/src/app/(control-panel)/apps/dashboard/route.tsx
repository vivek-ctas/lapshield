import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  ChevronRight,
  CreditCard,
  FolderTree,
  IndianRupee,
  Laptop,
  LayoutDashboard,
  MessageSquare,
  Package,
  RefreshCw,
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
  catalogStats?: {
    draftProducts: number;
    outOfStockProducts: number;
    activeBrands: number;
    totalBrands: number;
    activeCategories: number;
    totalCategories: number;
    activeDevices: number;
    totalDevices: number;
  };
  productsByDeviceType?: Array<{ type: string; count: number }>;
  productsByBrand?: Array<{ brand: string; count: number }>;
  systemHealth?: {
    logs24h: number;
    failed24h: number;
  };
  recentLogs?: Array<{
    id: string;
    operation: string;
    action: string | null;
    key: string;
    user_email: string | null;
    success: boolean;
    message: string | null;
    created_at: string;
  }>;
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

const DEVICE_TYPE_COLORS: Record<string, { label: string; color: string }> = {
  laptop: { label: 'Laptop', color: '#2D4DE0' },
  tablet: { label: 'Tablet', color: '#6366F1' },
  mobile: { label: 'Mobile', color: '#0EA5E9' },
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

  const deviceTypeChart = (s?.productsByDeviceType || [])
    .filter((d) => d.count > 0)
    .map((d) => {
      const meta = DEVICE_TYPE_COLORS[d.type] || {
        label: d.type.charAt(0).toUpperCase() + d.type.slice(1),
        color: '#64748B',
      };
      return {
        name: meta.label,
        value: d.count,
        color: meta.color,
      };
    });

  const brandDistributionChart = (s?.productsByBrand || []).map((b) => ({
    brand: b.brand.length > 14 ? `${b.brand.slice(0, 14)}…` : b.brand,
    fullBrand: b.brand,
    count: b.count,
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
        subtitle="Live overview of Lapshield orders, payments, catalog, enquiries, and system health"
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

      {/* Primary KPI Row (4 essential metrics) */}
      {summaryQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Verified Revenue"
            value={`₹${Number(s?.totalRevenue || 0).toLocaleString('en-IN')}`}
            hint={`${s?.totalOrders ?? 0} total orders · ${s?.todayOrders ?? 0} today`}
            icon={<IndianRupee size={20} />}
            to="/orders?status=payment_verified"
            tone="success"
          />
          <KpiCard
            label="Pending Payments"
            value={s?.pendingPaymentsCount ?? 0}
            hint={`₹${Number(s?.pendingPaymentsAmount || 0).toLocaleString('en-IN')} awaiting verification`}
            icon={<CreditCard size={20} />}
            to="/orders?status=pending_payment"
            tone="warning"
          />
          <KpiCard
            label="Published Products"
            value={s?.publishedProducts ?? 0}
            hint={
              s?.catalogStats
                ? `${s.catalogStats.draftProducts} draft · ${s.catalogStats.outOfStockProducts} out of stock`
                : `${s?.publishedBlogPosts ?? 0} published blog post(s)`
            }
            icon={<Package size={20} />}
            to="/products"
            tone="primary"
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

      {/* Compact Catalog & System Health Strip */}
      {summaryQuery.isLoading ? (
        <Skeleton className="h-16 w-full rounded-2xl" />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
          <Link
            to="/brands"
            className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-primary">
                <Award size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Brands
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {s?.catalogStats?.activeBrands ?? 0}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    active / {s?.catalogStats?.totalBrands ?? 0} total
                  </span>
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="shrink-0 text-slate-400" />
          </Link>

          <Link
            to="/categories"
            className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <FolderTree size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Categories
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {s?.catalogStats?.activeCategories ?? 0}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    active / {s?.catalogStats?.totalCategories ?? 0} total
                  </span>
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="shrink-0 text-slate-400" />
          </Link>

          <Link
            to="/devices"
            className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Laptop size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Devices
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {s?.catalogStats?.activeDevices ?? 0}
                  <span className="text-xs font-normal text-muted-foreground">
                    {' '}
                    active / {s?.catalogStats?.totalDevices ?? 0} models
                  </span>
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="shrink-0 text-slate-400" />
          </Link>

          <Link
            to="/system-logs"
            className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  (s?.systemHealth?.failed24h ?? 0) > 0
                    ? 'bg-red-50 text-destructive'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <Activity size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  System Logs (24h)
                </p>
                <p className="text-sm font-bold text-foreground truncate">
                  {s?.systemHealth?.logs24h ?? 0}
                  <span
                    className={`text-xs font-normal ${
                      (s?.systemHealth?.failed24h ?? 0) > 0
                        ? 'text-destructive font-medium'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {' '}
                    ·{' '}
                    {(s?.systemHealth?.failed24h ?? 0) > 0
                      ? `${s?.systemHealth?.failed24h} failed`
                      : 'Healthy'}
                  </span>
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="shrink-0 text-slate-400" />
          </Link>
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

      {/* Catalog Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {summaryQuery.isLoading ? (
          <>
            <ChartSkeleton height="h-56" />
            <ChartSkeleton height="h-56" />
            <ChartSkeleton height="h-56" />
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

            {/* Catalog by Brand */}
            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Catalog by Brand
                  </h2>
                  <p className="text-xs text-muted-foreground">Published products per brand</p>
                </div>
                <Link to="/brands" className="text-xs font-semibold text-primary hover:underline">
                  Manage
                </Link>
              </div>
              {brandDistributionChart.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No published products assigned to brands yet.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={brandDistributionChart}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} hide />
                      <YAxis
                        type="category"
                        dataKey="brand"
                        width={96}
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
                          `${value} product(s)`,
                          props?.payload?.fullBrand || 'Brand',
                        ]}
                      />
                      <Bar dataKey="count" fill="#4C2CE8" radius={[0, 6, 6, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Catalog by Device Type */}
            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Catalog by Device Type
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Laptop, Tablet &amp; Mobile coverage
                  </p>
                </div>
                <Link to="/devices" className="text-xs font-semibold text-primary hover:underline">
                  Devices
                </Link>
              </div>
              {deviceTypeChart.length === 0 ? (
                <div className="flex flex-1 min-h-[200px] items-center justify-center text-sm text-muted-foreground">
                  No published products yet.
                </div>
              ) : (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={deviceTypeChart}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={44}
                          outerRadius={68}
                          paddingAngle={3}
                        >
                          {deviceTypeChart.map((entry, idx) => (
                            <Cell key={`dev-${idx}`} fill={entry.color} />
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
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    {deviceTypeChart.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5"
                      >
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
          </>
        )}
      </div>

      {/* Live Activity Snapshots Row (fixed height with internal scroll) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {summaryQuery.isLoading ? (
          <>
            <ListCardSkeleton rows={4} />
            <ListCardSkeleton rows={4} />
            <ListCardSkeleton rows={4} />
          </>
        ) : (
          <>
            {/* Recent Orders Snapshot */}
            <div className="flex h-[320px] flex-col rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex shrink-0 items-center justify-between mb-3">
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
                <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                  No orders placed yet.
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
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
            <div className="flex h-[320px] flex-col rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex shrink-0 items-center justify-between mb-3">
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
                <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                  No enquiries yet.
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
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

            {/* Recent System Logs Snapshot */}
            <div className="flex h-[320px] flex-col rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="flex shrink-0 items-center justify-between mb-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Recent System Logs
                  </h2>
                  <p className="text-xs text-muted-foreground">Latest 5 audit events</p>
                </div>
                <Link
                  to="/system-logs"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View all
                </Link>
              </div>
              {!s?.recentLogs?.length ? (
                <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                  No audit activity recorded yet.
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
                  {s.recentLogs.map((log) => (
                    <Link
                      key={log.id}
                      to="/system-logs"
                      className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0 last:pb-0 hover:bg-slate-50/70 rounded-lg px-1.5 py-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {log.operation}
                          </span>
                          <span className="text-xs font-semibold text-foreground truncate">
                            {log.key}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                          {log.user_email || 'system'} ·{' '}
                          <DateText value={log.created_at} showTime inline />
                        </p>
                      </div>
                      <StatusBadge
                        label={log.success ? 'Success' : 'Failed'}
                        tone={log.success ? 'success' : 'danger'}
                      />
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
