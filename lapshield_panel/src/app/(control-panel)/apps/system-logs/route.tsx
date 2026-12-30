import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Filter,
  List,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  Alert,
  Button,
  CopyButton,
  DateText,
  DetailGrid,
  Drawer,
  DrawerSection,
  EmptyState,
  KpiCard,
  ListingHeader,
  Skeleton,
  SortableHeader,
  StatusBadge,
  TableShell,
  TableSkeletonRows,
  Tabs,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

type SystemLogOperation = 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'CRON';

interface SystemLogChange {
  field: string;
  from: unknown;
  to: unknown;
}

interface SystemLogItem {
  id: string;
  operation: SystemLogOperation;
  action?: string | null;
  key: string;
  actor_role?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  method?: string | null;
  path?: string | null;
  route_pattern?: string | null;
  entity_collection?: string | null;
  entity_id?: string | null;
  status_code?: number;
  success?: boolean;
  message?: string | null;
  error?: string | null;
  duration_ms?: number | null;
  operation_data?: unknown[];
  params?: Record<string, unknown> | null;
  query?: Record<string, unknown> | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  changes?: SystemLogChange[];
  meta?: Record<string, unknown> | null;
  created_at: string;
  actor?: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

interface SystemLogListResponse {
  results: SystemLogItem[];
  page: number;
  limit: number;
  total_pages: number;
  total_results: number;
}

interface SystemLogStatsResponse {
  total: number;
  succeeded: number;
  failed: number;
  byOperation: Record<string, number>;
  byKey: Record<string, number>;
  byAction: Record<string, number>;
}

const OPERATION_TONES: Record<
  SystemLogOperation,
  'success' | 'info' | 'danger' | 'warning' | 'neutral'
> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'danger',
  LOGIN: 'info',
  LOGOUT: 'neutral',
  CRON: 'warning',
};

const ACTION_OPTIONS = [
  'create',
  'update',
  'delete',
  'import',
  'export',
  'recompute',
  'resend_email',
  'login',
  'logout',
];

type DetailTab = 'db' | 'api';

function formatPretty(value: unknown): { text: string; isMultiline: boolean } {
  if (value === null || value === undefined) return { text: 'null', isMultiline: false };
  if (typeof value === 'object') {
    return { text: JSON.stringify(value, null, 2), isMultiline: true };
  }
  const str = String(value);
  return { text: str, isMultiline: str.length > 64 || str.includes('\n') };
}

function changeKind(
  from: unknown,
  to: unknown,
): { label: string; tone: 'success' | 'warning' | 'danger' } {
  const emptyFrom = from === null || from === undefined || from === '';
  const emptyTo = to === null || to === undefined || to === '';
  if (emptyFrom && !emptyTo) return { label: 'Added', tone: 'success' };
  if (!emptyFrom && emptyTo) return { label: 'Removed', tone: 'danger' };
  return { label: 'Modified', tone: 'warning' };
}

function JsonBlock({ json, label }: { json: string; label: string }) {
  const lineCount = json ? json.split('\n').length : 0;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-inner">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          {label}
        </span>
        <span className="font-mono text-[11px] text-slate-500">{lineCount} lines</span>
      </div>
      <pre className="m-0 max-h-[300px] overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[12px] leading-relaxed text-slate-100">
        {json}
      </pre>
    </div>
  );
}

export default function SystemLogsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const [operation, setOperation] = useState('');
  const [moduleKey, setModuleKey] = useState('');
  const [action, setAction] = useState('');
  const [method, setMethod] = useState('');
  const [successFilter, setSuccessFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [sortBy, setSortBy] = useState('created_at:desc');
  const [exporting, setExporting] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('db');
  const [selected, setSelected] = useState<SystemLogItem | null>(null);

  const [sortField = 'created_at', sortDir = 'desc'] = sortBy.split(':');

  const fromIso = fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : '';
  const toIso = toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : '';

  const buildQuery = (overrides: Record<string, string> = {}) => {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      sortBy: sortField,
      sortDir,
    });
    if (debouncedSearch.trim()) qs.set('q', debouncedSearch.trim());
    if (operation) qs.set('operation', operation);
    if (moduleKey) qs.set('key', moduleKey);
    if (action) qs.set('action', action);
    if (method) qs.set('method', method);
    if (successFilter) qs.set('success', successFilter);
    if (fromIso) qs.set('from', fromIso);
    if (toIso) qs.set('to', toIso);
    for (const [key, value] of Object.entries(overrides)) {
      if (value) qs.set(key, value);
      else qs.delete(key);
    }
    return `/system-logs?${qs.toString()}`;
  };

  const logsQuery = useQuery<SystemLogListResponse>({
    queryKey: [
      'admin-system-logs',
      {
        q: debouncedSearch,
        operation,
        key: moduleKey,
        action,
        method,
        success: successFilter,
        fromIso,
        toIso,
        page,
        limit,
        sortField,
        sortDir,
      },
    ],
    queryFn: async () => {
      const res = await apiFetch<{ data: SystemLogListResponse }>(buildQuery());
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const statsQuery = useQuery<SystemLogStatsResponse>({
    queryKey: ['admin-system-logs-stats', { fromIso, toIso }],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (fromIso) qs.set('from', fromIso);
      if (toIso) qs.set('to', toIso);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const res = await apiFetch<{ data: SystemLogStatsResponse }>(`/system-logs/stats${suffix}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const keysQuery = useQuery<string[]>({
    queryKey: ['admin-system-logs-keys'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { keys: string[] } }>('/system-logs/keys');
      return res.data?.keys || [];
    },
    staleTime: 60_000,
  });

  const logs = logsQuery.data?.results || [];
  const totalResults = logsQuery.data?.total_results || 0;
  const totalPages = logsQuery.data?.total_pages || 1;
  const stats = statsQuery.data;

  const hasActiveFilters = Boolean(
    search || operation || moduleKey || action || method || successFilter || fromDate || toDate,
  );

  const handleResetFilters = () => {
    setSearch('');
    setOperation('');
    setModuleKey('');
    setAction('');
    setMethod('');
    setSuccessFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleRefresh = () => {
    // Same behaviour as the other listings: Refresh clears search + filters, and
    // forces a fresh fetch only when the controls were already reset.
    const alreadyClear =
      !search &&
      !operation &&
      !moduleKey &&
      !action &&
      !method &&
      !successFilter &&
      !fromDate &&
      !toDate &&
      page === 1;
    handleResetFilters();
    if (alreadyClear) {
      void queryClient.invalidateQueries({ queryKey: ['admin-system-logs'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-system-logs-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-system-logs-keys'] });
    }
  };

  const openDetails = (log: SystemLogItem) => {
    const hasDbData = Boolean(log.changes?.length || log.before || log.after);
    setDetailTab(hasDbData ? 'db' : 'api');
    setSelected(log);
  };

  const handleExportCsv = async () => {
    if (totalResults === 0) {
      toast.info('No logs to export.');
      return;
    }
    setExporting(true);
    try {
      let items = logs;
      for (let nextPage = 2; nextPage <= totalPages; nextPage += 1) {
        const res = await apiFetch<{ data: SystemLogListResponse }>(
          buildQuery({ page: String(nextPage) }),
        );
        items = [...items, ...(res.data?.results || [])];
      }

      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const headers = [
        'When',
        'Module',
        'Action',
        'Operation',
        'Method',
        'API Endpoint',
        'Route Pattern',
        'DB Collection',
        'Record ID',
        'User',
        'Email',
        'Role',
        'Status',
        'Duration (ms)',
        'Changed Fields',
        'Payload',
        'DB Before',
        'DB After',
        'Error',
        'IP Address',
        'User Agent',
      ];
      const rows = items.map((log) =>
        [
          esc(log.created_at ? new Date(log.created_at).toISOString() : ''),
          esc(log.key),
          esc(log.action || ''),
          esc(log.operation),
          esc(log.method || ''),
          esc(log.path || ''),
          esc(log.route_pattern || ''),
          esc(log.entity_collection || ''),
          esc(log.entity_id || ''),
          esc(log.actor?.name || log.user_name || 'System'),
          esc(log.actor?.email || log.user_email || ''),
          esc(log.actor_role || log.actor?.role || ''),
          esc(log.status_code ?? (log.success === false ? 'ERR' : 200)),
          esc(log.duration_ms ?? ''),
          esc(
            (log.changes || [])
              .map(
                (c) =>
                  `${c.field}: ${JSON.stringify(c.from ?? null)} -> ${JSON.stringify(c.to ?? null)}`,
              )
              .join(' | '),
          ),
          esc(log.operation_data ? JSON.stringify(log.operation_data) : ''),
          esc(log.before ? JSON.stringify(log.before) : ''),
          esc(log.after ? JSON.stringify(log.after) : ''),
          esc(log.error || ''),
          esc(log.ip_address || ''),
          esc(log.user_agent || ''),
        ].join(','),
      );
      const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lapshield-system-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        `System logs exported (${items.length} record${items.length === 1 ? '' : 's'}).`,
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to export system logs.');
    } finally {
      setExporting(false);
    }
  };

  const beforeJson = selected?.before ? JSON.stringify(selected.before, null, 2) : '';
  const afterJson = selected?.after ? JSON.stringify(selected.after, null, 2) : '';
  const payloadJson = selected?.operation_data
    ? JSON.stringify(selected.operation_data, null, 2)
    : '';
  const paramsJson = selected?.params ? JSON.stringify(selected.params, null, 2) : '';
  const queryJson = selected?.query ? JSON.stringify(selected.query, null, 2) : '';
  const metaJson = selected?.meta ? JSON.stringify(selected.meta, null, 2) : '';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<Activity size={19} />}
        title="System Logs"
        subtitle="Audit trail of admin logins, catalog changes, and system activity"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={logsQuery.isFetching ? 'animate-spin' : ''} />
            </button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleExportCsv()}
              disabled={totalResults === 0 || exporting}
            >
              <Download size={14} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search system logs"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search user, module, path, record, IP..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by operation"
                value={operation}
                onChange={(e) => {
                  setOperation(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="">All Operations</option>
                <option value="CREATE">CREATE</option>
                <option value="UPDATE">UPDATE</option>
                <option value="DELETE">DELETE</option>
                <option value="LOGIN">LOGIN</option>
                <option value="LOGOUT">LOGOUT</option>
                <option value="CRON">CRON</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <select
                aria-label="Filter by module"
                value={moduleKey}
                onChange={(e) => {
                  setModuleKey(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="">All Modules</option>
                {(keysQuery.data || []).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <select
                aria-label="Filter by action"
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="">All Actions</option>
                {ACTION_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <select
                aria-label="Filter by method"
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="">All Methods</option>
                <option value="POST">POST</option>
                <option value="PATCH">PATCH</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <select
                aria-label="Filter by result"
                value={successFilter}
                onChange={(e) => {
                  setSuccessFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="">All Results</option>
                <option value="true">Success</option>
                <option value="false">Failed</option>
              </select>
            </div>

            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs text-white outline-none"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs text-white outline-none"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>
        }
      />

      {/* KPI Strip */}
      {statsQuery.isLoading && !stats ? (
        <div className="grid shrink-0 grid-cols-2 gap-2.5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[88px] rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid shrink-0 grid-cols-2 gap-2.5 lg:grid-cols-4">
          <KpiCard
            label="Total Events"
            value={stats?.total ?? 0}
            tone="info"
            icon={<List size={16} />}
          />
          <KpiCard
            label="Succeeded"
            value={stats?.succeeded ?? 0}
            tone="success"
            icon={<CheckCircle2 size={16} />}
          />
          <KpiCard
            label="Failed"
            value={stats?.failed ?? 0}
            tone="danger"
            icon={<AlertTriangle size={16} />}
          />
          <KpiCard
            label="Modules Audited"
            value={Object.keys(stats?.byKey || {}).length}
            tone="neutral"
            icon={<Shield size={16} />}
          />
        </div>
      )}

      {logsQuery.error && (
        <Alert
          tone="error"
          title="Could not load system logs"
          message={(logsQuery.error as Error)?.message || 'Failed to fetch system logs.'}
        />
      )}

      <TableShell
        page={page}
        totalPages={totalPages}
        totalResults={totalResults}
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
                label="When"
                field="created_at"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <SortableHeader
                label="Module"
                field="key"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Action"
                field="operation"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-4 py-3.5">API Endpoint</th>
              <th className="px-4 py-3.5">DB Record &amp; Changes</th>
              <th className="px-4 py-3.5">User</th>
              <SortableHeader
                label="Status"
                field="status_code"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Time"
                field="duration_ms"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-5 py-3.5 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {logsQuery.isLoading ? (
              <TableSkeletonRows columns={9} rows={8} />
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    title="No system logs found"
                    description={
                      hasActiveFilters
                        ? 'Try adjusting your search or filters.'
                        : 'Perform an admin action to generate audit logs.'
                    }
                    action={
                      hasActiveFilters ? (
                        <Button variant="outline" onClick={handleResetFilters}>
                          Reset Filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const changeCount = log.changes?.length || 0;
                const previewFields = (log.changes || [])
                  .slice(0, 3)
                  .map((c) => c.field)
                  .join(', ');
                const granularAction =
                  log.action && log.action !== log.operation.toLowerCase() ? log.action : null;
                return (
                  <tr
                    key={log.id}
                    onClick={() => openDetails(log)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground">
                      <DateText value={log.created_at} showTime />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge label={log.key} tone="info" />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge
                          label={log.operation}
                          tone={OPERATION_TONES[log.operation] || 'neutral'}
                        />
                        {granularAction && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {granularAction}
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      className="px-4 py-3.5 max-w-[240px]"
                      title={log.path ? `${log.method || ''} ${log.path}` : undefined}
                    >
                      {log.path ? (
                        <div className="inline-flex max-w-full items-center gap-1.5">
                          {log.method && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                              {log.method}
                            </span>
                          )}
                          <span className="truncate font-mono text-[11px] text-muted-foreground">
                            {log.path}
                          </span>
                          <CopyButton
                            value={`${log.method || ''} ${log.path}`.trim()}
                            label="Copy API"
                            iconOnly
                          />
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 max-w-[240px]">
                      {log.entity_collection || changeCount > 0 ? (
                        <div className="flex flex-col gap-0.5" title={log.message || undefined}>
                          {log.entity_collection ? (
                            <span className="truncate font-mono text-[11px] font-semibold text-foreground">
                              {log.entity_collection}
                              {log.entity_id ? `#${log.entity_id.slice(-6)}` : ''}
                            </span>
                          ) : null}
                          {changeCount > 0 ? (
                            <span className="truncate text-[11px] text-muted-foreground">
                              {changeCount} field{changeCount === 1 ? '' : 's'}: {previewFields}
                              {changeCount > 3 ? '…' : ''}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {log.actor || log.user_email || log.user_name ? (
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">
                            {log.actor?.name || log.user_name || log.actor?.email || log.user_email}
                          </div>
                          {(log.actor?.name || log.user_name) &&
                          (log.actor?.email || log.user_email) ? (
                            <div className="truncate text-[11px] text-muted-foreground">
                              {log.actor?.email || log.user_email}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        label={String(log.status_code ?? (log.success === false ? 'ERR' : 200))}
                        tone={log.success === false ? 'danger' : 'success'}
                      />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {log.duration_ms != null ? `${log.duration_ms}ms` : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openDetails(log)}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent"
                          title="View audit details"
                          aria-label={`View log ${log.id}`}
                        >
                          <Eye size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableShell>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Audit Log Details"
        subtitle={
          selected
            ? `${selected.method || ''} ${String(selected.path || '').split('?')[0]} · ${selected.action || selected.operation}`.trim()
            : ''
        }
        maxWidth="max-w-3xl"
        toolbar={
          selected ? (
            <div className="flex w-full flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-slate-50/70 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge label={selected.key} tone="info" />
                  <StatusBadge
                    label={`${selected.status_code ?? (selected.success ? '200' : 'ERR')} · ${selected.success === false ? 'Failed' : 'Success'}`}
                    tone={selected.success === false ? 'danger' : 'success'}
                  />
                  {selected.entity_collection ? (
                    <span className="rounded border border-border bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                      DB: {selected.entity_collection}
                      {selected.entity_id ? `#${selected.entity_id}` : ''}
                    </span>
                  ) : null}
                </div>
                <div className="text-[11.5px] font-medium text-muted-foreground">
                  <DateText value={selected.created_at} showTime inline />
                  {selected.duration_ms != null ? ` · ${selected.duration_ms}ms` : ''}
                </div>
              </div>

              <Tabs
                stretch
                variant="light"
                label="Log inspection sections"
                value={detailTab}
                onChange={(id) => setDetailTab(id as DetailTab)}
                tabs={[
                  {
                    id: 'db',
                    label: `DB Before & After (${selected.changes?.length || 0})`,
                    icon: <ClipboardList size={14} />,
                  },
                  {
                    id: 'api',
                    label: 'API, Payload & Actor',
                    icon: <SlidersHorizontal size={14} />,
                  },
                ]}
              />
            </div>
          ) : null
        }
        footer={
          <Button variant="outline" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <div className="space-y-4">
            {selected.error ? (
              <DrawerSection title="Error Returned">
                <Alert tone="error" message={selected.error} />
              </DrawerSection>
            ) : null}

            {detailTab === 'db' ? (
              <>
                <DrawerSection
                  title="Field-Level Changes (Before → After)"
                  description={
                    selected.changes?.length
                      ? `${selected.changes.length} field(s) changed in the database.`
                      : 'No database field modifications were recorded for this operation.'
                  }
                >
                  {selected.changes?.length ? (
                    <div className="flex flex-col gap-2.5">
                      {selected.changes.map((change) => {
                        const beforeFmt = formatPretty(change.from);
                        const afterFmt = formatPretty(change.to);
                        const kind = changeKind(change.from, change.to);
                        const diffCopy = JSON.stringify(
                          {
                            field: change.field,
                            before: change.from ?? null,
                            after: change.to ?? null,
                          },
                          null,
                          2,
                        );
                        const useStacked = beforeFmt.isMultiline || afterFmt.isMultiline;

                        return (
                          <div
                            key={change.field}
                            className="overflow-hidden rounded-xl border border-border bg-white"
                          >
                            <div className="flex items-center justify-between gap-2 border-b border-border bg-slate-50 px-3 py-1.5">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="truncate font-mono text-[12.5px] font-bold text-foreground">
                                  {change.field}
                                </span>
                                <StatusBadge label={kind.label} tone={kind.tone} />
                              </div>
                              <CopyButton value={diffCopy} label={`Copy ${change.field}`} />
                            </div>

                            <div
                              className={`grid gap-px bg-border ${useStacked ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}
                            >
                              <div className="border-l-4 border-red-300 bg-red-50/60 p-2.5">
                                <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-red-700">
                                  − Before
                                </div>
                                <pre className="m-0 max-h-[220px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-slate-800">
                                  {beforeFmt.text}
                                </pre>
                              </div>
                              <div className="border-l-4 border-emerald-300 bg-emerald-50/60 p-2.5">
                                <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                  + After
                                </div>
                                <pre className="m-0 max-h-[220px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-slate-800">
                                  {afterFmt.text}
                                </pre>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border bg-slate-50 px-3 py-3 text-xs text-muted-foreground">
                      No database record diff was captured (for example an authentication event, or
                      a request that failed before the write). Switch to the{' '}
                      <strong>API, Payload &amp; Actor</strong> tab to inspect the request payload.
                    </div>
                  )}
                </DrawerSection>

                {(selected.before || selected.after || selected.method === 'DELETE') && (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <DrawerSection
                      title="DB Before Snapshot"
                      description="Record state before the API call."
                      action={
                        beforeJson ? (
                          <CopyButton value={beforeJson} label="Copy Before" />
                        ) : undefined
                      }
                    >
                      {beforeJson ? (
                        <JsonBlock json={beforeJson} label="Before · MongoDB" />
                      ) : (
                        <div className="rounded-xl border border-dashed border-border bg-slate-50 p-3 text-xs text-muted-foreground">
                          {selected.operation === 'CREATE'
                            ? 'New record — it did not exist in the database before this request.'
                            : 'No previous database snapshot.'}
                        </div>
                      )}
                    </DrawerSection>

                    <DrawerSection
                      title="DB After Snapshot"
                      description="Record state after the API call."
                      action={
                        afterJson ? <CopyButton value={afterJson} label="Copy After" /> : undefined
                      }
                    >
                      {afterJson ? (
                        <JsonBlock json={afterJson} label="After · MongoDB" />
                      ) : (
                        <div className="rounded-xl border border-dashed border-border bg-slate-50 p-3 text-xs text-muted-foreground">
                          {selected.method === 'DELETE'
                            ? 'Record was deleted from the database.'
                            : 'No post-write database snapshot.'}
                        </div>
                      )}
                    </DrawerSection>
                  </div>
                )}
              </>
            ) : (
              <>
                <DrawerSection
                  title="API & Endpoint"
                  description="Which API endpoint handled this request."
                >
                  <DetailGrid
                    items={[
                      {
                        label: 'HTTP Request',
                        value: `${selected.method || ''} ${selected.path || ''}`.trim() || '—',
                        mono: true,
                        full: true,
                        copyValue:
                          `${selected.method || ''} ${selected.path || ''}`.trim() || undefined,
                      },
                      {
                        label: 'Route Pattern',
                        value:
                          selected.route_pattern ||
                          `${selected.method || ''} ${String(selected.path || '').split('?')[0]}`,
                        mono: true,
                        full: true,
                      },
                      {
                        label: 'Operation',
                        value: selected.operation,
                      },
                      {
                        label: 'Action',
                        value: selected.action || '—',
                      },
                      {
                        label: 'DB Collection',
                        value: selected.entity_collection || '—',
                        mono: Boolean(selected.entity_collection),
                      },
                      {
                        label: 'Record ID',
                        value: selected.entity_id || '—',
                        mono: Boolean(selected.entity_id),
                        copyValue: selected.entity_id || undefined,
                      },
                      {
                        label: 'Summary Message',
                        value: selected.message || '—',
                        full: true,
                      },
                    ]}
                  />
                </DrawerSection>

                <DrawerSection
                  title="Request Payload Sent"
                  description="Sanitized payload captured by the server."
                  action={
                    payloadJson ? (
                      <CopyButton value={payloadJson} label="Copy Payload" />
                    ) : undefined
                  }
                >
                  {payloadJson ? (
                    <JsonBlock json={payloadJson} label="Request Body · JSON" />
                  ) : (
                    <div className="text-xs text-muted-foreground">No request body was sent.</div>
                  )}
                </DrawerSection>

                {(paramsJson || queryJson) && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {paramsJson ? (
                      <DrawerSection
                        title="Route Params"
                        action={<CopyButton value={paramsJson} label="Copy Params" />}
                      >
                        <JsonBlock json={paramsJson} label="Params" />
                      </DrawerSection>
                    ) : null}
                    {queryJson ? (
                      <DrawerSection
                        title="Query Params"
                        action={<CopyButton value={queryJson} label="Copy Query" />}
                      >
                        <JsonBlock json={queryJson} label="Query" />
                      </DrawerSection>
                    ) : null}
                  </div>
                )}

                {metaJson ? (
                  <DrawerSection
                    title="Response Summary"
                    action={<CopyButton value={metaJson} label="Copy Summary" />}
                  >
                    <JsonBlock json={metaJson} label="Meta · JSON" />
                  </DrawerSection>
                ) : null}

                <DrawerSection
                  title="Actor & Client Context"
                  description="Who triggered this operation."
                >
                  <DetailGrid
                    items={[
                      { label: 'User', value: selected.actor?.name || selected.user_name || '—' },
                      {
                        label: 'Email',
                        value: selected.actor?.email || selected.user_email || '—',
                        mono: Boolean(selected.actor?.email || selected.user_email),
                        copyValue: selected.actor?.email || selected.user_email || undefined,
                      },
                      {
                        label: 'Role',
                        value: (
                          <StatusBadge
                            label={selected.actor_role || selected.actor?.role || '—'}
                            tone="neutral"
                          />
                        ),
                      },
                      {
                        label: 'User ID',
                        value: selected.actor?.id || '—',
                        mono: Boolean(selected.actor?.id),
                      },
                      {
                        label: 'IP Address',
                        value: selected.ip_address || '—',
                        mono: Boolean(selected.ip_address),
                      },
                      {
                        label: 'User Agent',
                        value: selected.user_agent || '—',
                        full: true,
                      },
                    ]}
                  />
                </DrawerSection>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
