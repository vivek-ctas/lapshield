import React, { useState } from 'react';
import { clsx } from 'clsx';
import { CatalogTabs } from '../products/components/CatalogTabs';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Filter, Laptop, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  CopyButton,
  DetailGrid,
  Drawer,
  DrawerSection,
  EmptyState,
  FormField,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
  Tabs,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { listProducts } from '../products/api/products.api';

interface AdminDevice {
  id: string;
  brand: string;
  device_name: string;
  series?: string;
  model_number: string;
  model_years: number[];
  screen_size: number;
  aspect_ratio?: string;
  device_type: 'laptop' | 'tablet' | 'mobile';
  compatible_product_ids: string[];
  status: number;
}
interface DevicesPage {
  results: AdminDevice[];
  page: number;
  limit: number;
  total_pages: number;
  total_results: number;
}

const ASPECT_RATIOS = ['16:9', '16:10', '3:2', '4:3', '21:9'];

const normalizeModelNumber = (raw: string) =>
  raw
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, '');

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export default function DevicesRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [deviceTypeFilter, setDeviceTypeFilter] = useState<'all' | 'laptop' | 'tablet' | 'mobile'>(
    'all',
  );
  const [sortBy, setSortBy] = useState('brand:asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'view' | 'edit'>('edit');
  const [editing, setEditing] = useState<AdminDevice | null>(null);
  const [brand, setBrand] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [series, setSeries] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [modelYearsText, setModelYearsText] = useState('');
  const [screenSize, setScreenSize] = useState('14');
  const [aspectRatio, setAspectRatio] = useState('16:10');
  const [deviceType, setDeviceType] = useState<'laptop' | 'tablet' | 'mobile'>('laptop');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminDevice | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [statusTarget, setStatusTarget] = useState<AdminDevice | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const devicesQuery = useQuery({
    queryKey: [
      'admin-devices',
      { q: debouncedQ, statusFilter, deviceTypeFilter, sortBy, page, limit },
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set('q', debouncedQ);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (deviceTypeFilter !== 'all') qs.set('device_type', deviceTypeFilter);
      qs.set('sortBy', sortBy);
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      const res = await apiFetch<{ data: DevicesPage }>(`/devices?${qs.toString()}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const productsQuery = useQuery({
    queryKey: ['admin-products-minimal'],
    queryFn: async () => {
      const first = await listProducts({ limit: 100, page: 1 });
      const all = [...first.results];
      for (let page = 2; page <= first.total_pages && page <= 50; page++) {
        const next = await listProducts({ limit: 100, page });
        all.push(...next.results);
      }
      return { ...first, results: all };
    },
    enabled: drawerOpen,
  });

  const brandsQuery = useQuery({
    queryKey: ['admin-brands'],
    queryFn: async () => {
      const first = await apiFetch<{
        data: { brands: Array<{ id: string; name: string; status: number }>; total_pages?: number };
      }>('/brands?limit=100&sortBy=name:asc&page=1');
      const all = [...(first.data.brands || [])];
      const totalPages = Math.min(first.data.total_pages || 1, 50);
      for (let p = 2; p <= totalPages; p++) {
        const next = await apiFetch<{
          data: { brands: Array<{ id: string; name: string; status: number }> };
        }>(`/brands?limit=100&sortBy=name:asc&page=${p}`);
        all.push(...(next.data.brands || []));
      }
      return all;
    },
    enabled: drawerOpen,
  });
  const activeBrands = (brandsQuery.data || []).filter((b) => b.status === 1);

  const data = devicesQuery.data;
  const devices = data?.results || [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-devices'] });

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setDeviceTypeFilter('all');
    setPage(1);
  };
  const handleRefresh = () => {
    const alreadyClear =
      !search && statusFilter === 'all' && deviceTypeFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void devicesQuery.refetch();
  };

  const resetFormState = () => {
    setTouched({});
    setSubmitted(false);
    setFormError('');
  };

  const openCreate = () => {
    setEditing(null);
    setDrawerTab('edit');
    setBrand('');
    setDeviceName('');
    setSeries('');
    setModelNumber('');
    setModelYearsText('2024, 2025');
    setScreenSize('14');
    setAspectRatio('16:10');
    setDeviceType('laptop');
    setSelectedProductIds([]);
    resetFormState();
    setDrawerOpen(true);
  };

  const openEdit = (d: AdminDevice, tab: 'view' | 'edit' = 'edit') => {
    setEditing(d);
    setDrawerTab(tab);
    setBrand(d.brand);
    setDeviceName(d.device_name);
    setSeries(d.series || '');
    setModelNumber(d.model_number);
    setModelYearsText((d.model_years || []).join(', '));
    setScreenSize(String(d.screen_size ?? 14));
    setAspectRatio(d.aspect_ratio || '');
    setDeviceType(d.device_type || 'laptop');
    setSelectedProductIds(d.compatible_product_ids || []);
    resetFormState();
    setDrawerOpen(true);
  };

  const toggleProduct = (pid: string) => {
    if (formError) setFormError('');
    setSelectedProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid],
    );
  };

  const brandError = !brand.trim()
    ? 'Brand is required.'
    : brand.trim().length > 80
      ? 'Brand must be 80 characters or less.'
      : '';
  const deviceNameError = !deviceName.trim()
    ? 'Device name is required.'
    : deviceName.trim().length > 120
      ? 'Device name must be 120 characters or less.'
      : '';
  const seriesError = series.trim().length > 80 ? 'Series must be 80 characters or less.' : '';
  const modelNumberError = !modelNumber.trim()
    ? 'Model number is required.'
    : modelNumber.trim().length > 40
      ? 'Model number must be 40 characters or less.'
      : !normalizeModelNumber(modelNumber)
        ? 'Model number must include letters or numbers.'
        : devices.some(
              (d) =>
                d.id !== editing?.id &&
                normalizeModelNumber(d.model_number) === normalizeModelNumber(modelNumber),
            )
          ? `Model ${normalizeModelNumber(modelNumber)} already exists in this list.`
          : '';
  const yearTokens = modelYearsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const modelYearsError = yearTokens.some(
    (t) => !/^\d{4}$/.test(t) || Number(t) < 1990 || Number(t) > 2100,
  )
    ? 'Enter valid 4-digit years between 1990 and 2100, separated by commas.'
    : new Set(yearTokens).size > 20
      ? 'Add at most 20 unique model years.'
      : '';
  const screenSizeNum = Number(screenSize);
  const screenSizeError =
    !screenSize.trim() || !Number.isFinite(screenSizeNum) || screenSizeNum < 1 || screenSizeNum > 40
      ? 'Screen size must be a number between 1 and 40 inches.'
      : '';
  const aspectRatioError =
    aspectRatio && !ASPECT_RATIOS.includes(aspectRatio) ? 'Select a valid aspect ratio.' : '';
  const productsError =
    selectedProductIds.length > 100
      ? `Select at most 100 products (currently ${selectedProductIds.length}).`
      : '';
  const show = (key: string) => submitted || !!touched[key];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (
      brandError ||
      deviceNameError ||
      seriesError ||
      modelNumberError ||
      modelYearsError ||
      screenSizeError ||
      aspectRatioError ||
      productsError
    ) {
      return;
    }
    setSaving(true);
    try {
      const model_years = Array.from(new Set(yearTokens.map((t) => Number(t)))).sort(
        (a, b) => a - b,
      );
      const payload = {
        brand: brand.trim(),
        device_name: deviceName.trim(),
        series: series.trim(),
        model_number: modelNumber.trim(),
        model_years,
        screen_size: Number(screenSize),
        aspect_ratio: aspectRatio,
        device_type: deviceType,
        compatible_product_ids: selectedProductIds,
      };
      if (editing) {
        await apiFetch(`/devices/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Device updated.');
      } else {
        await apiFetch('/devices', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Device created.');
      }
      setDrawerOpen(false);
      invalidate();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save device.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (d: AdminDevice) => {
    setStatusTarget(d);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === 1 ? 0 : 1;
    setStatusLoading(true);
    try {
      await apiFetch(`/devices/${statusTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setStatusTarget(null);
      invalidate();
      toast.success(next === 1 ? 'Device activated.' : 'Device deactivated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status.');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/devices/${deleting.id}`, { method: 'DELETE' });
      toast.success('Device deleted.');
      setDeleting(null);
      invalidate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete device.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<Laptop size={19} />}
        title="Device Compatibility"
        subtitle="Manage device compatibility"
        tabs={<CatalogTabs active="devices" />}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={devicesQuery.isFetching ? 'animate-spin' : ''} />
            </button>
            <Button size="sm" onClick={openCreate}>
              <Plus size={15} /> Add Device
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search devices"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search brand, device, series, or model number..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by device type"
                value={deviceTypeFilter}
                onChange={(e) => {
                  setDeviceTypeFilter(e.target.value as any);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Types</option>
                <option value="laptop">Laptop</option>
                <option value="tablet">Tablet</option>
                <option value="mobile">Mobile</option>
              </select>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
          </div>
        }
      />

      {devicesQuery.error && <Alert tone="error" message={(devicesQuery.error as Error).message} />}

      <TableShell
        page={devicesQuery.isLoading ? undefined : data?.page}
        totalPages={devicesQuery.isLoading ? undefined : data?.total_pages}
        totalResults={devicesQuery.isLoading ? undefined : data?.total_results}
        limit={data?.limit ?? limit}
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
                label="Device"
                field="device_name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5 py-3"
              />
              <SortableHeader
                label="Brand"
                field="brand"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-4 py-3"
              />
              <th className="px-4 py-3">Series</th>
              <SortableHeader
                label="Model No."
                field="model_number"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-4 py-3"
              />
              <th className="px-4 py-3">Model Years</th>
              <SortableHeader
                label="Screen"
                field="screen_size"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-4 py-3"
              />
              <th className="px-4 py-3">Guards</th>
              <SortableHeader
                label="Status"
                field="status"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-4 py-3"
              />
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {devicesQuery.isLoading ? (
              <TableSkeletonRows columns={9} rows={6} />
            ) : devices.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    title="No devices found"
                    description={
                      debouncedQ || statusFilter !== 'all' || deviceTypeFilter !== 'all'
                        ? 'Try adjusting your search or filters.'
                        : 'Add device models to power compatibility checking and search autocomplete.'
                    }
                    action={
                      debouncedQ || statusFilter !== 'all' || deviceTypeFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button onClick={openCreate}>
                          <Plus size={15} /> Add Device
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              devices.map((d) => (
                <tr key={d.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-5 py-2.5">
                    <div className="text-xs font-semibold text-foreground">{d.device_name}</div>
                    <div className="text-[11px] capitalize text-muted-foreground">
                      {d.device_type}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs font-medium text-foreground whitespace-nowrap">
                    {d.brand}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {d.series || '—'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {d.model_number}
                      </span>
                      <CopyButton value={d.model_number} label="Model number" iconOnly />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {d.model_years?.length ? d.model_years.join(', ') : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {d.screen_size}&quot; {d.aspect_ratio ? `(${d.aspect_ratio})` : ''}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {d.compatible_product_ids?.length || 0} linked
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Switch checked={d.status === 1} onChange={() => void handleToggleStatus(d)} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(d, 'view')}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-primary"
                        title="View device"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(d, 'edit')}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent"
                        title="Edit device"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(d)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-red-50"
                        title="Delete device"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableShell>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? (drawerTab === 'view' ? 'Device Details' : 'Edit Device') : 'Add Device'}
        subtitle="Device records power the compatibility checker and model-based search suggestions."
        footer={
          editing && drawerTab === 'view' ? (
            <>
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>
                Close
              </Button>
              <Button onClick={() => setDrawerTab('edit')}>
                <Pencil size={14} /> Edit Details
              </Button>
            </>
          ) : undefined
        }
      >
        {editing && (
          <div className="mb-4">
            <Tabs
              stretch
              value={drawerTab}
              onChange={(id) => setDrawerTab(id as 'view' | 'edit')}
              tabs={[
                { id: 'view', label: 'View Details', icon: <Eye size={14} /> },
                { id: 'edit', label: 'Edit Details', icon: <Pencil size={14} /> },
              ]}
            />
          </div>
        )}
        {editing && drawerTab === 'view' ? (
          <div className="space-y-4">
            <DetailGrid
              items={[
                { label: 'Device Name', value: editing.device_name, full: true },
                { label: 'Brand', value: editing.brand },
                {
                  label: 'Model Number',
                  value: editing.model_number,
                  mono: true,
                  copyValue: editing.model_number,
                },
                { label: 'Series', value: editing.series || '—' },
                { label: 'Device Type', value: editing.device_type },
                { label: 'Screen Size', value: `${editing.screen_size}"` },
                { label: 'Aspect Ratio', value: editing.aspect_ratio || '—' },
                { label: 'Model Years', value: (editing.model_years || []).join(', ') || '—' },
                {
                  label: 'Status',
                  value: (
                    <StatusBadge
                      label={editing.status === 1 ? 'Active' : 'Inactive'}
                      tone={editing.status === 1 ? 'success' : 'neutral'}
                    />
                  ),
                },
              ]}
            />
            <DrawerSection title="Compatible Screen Guards">
              {productsQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">Loading linked products...</p>
              ) : (editing.compatible_product_ids || []).length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {(editing.compatible_product_ids || []).map((pid) => {
                    const prod = (productsQuery.data?.results || []).find((p) => p.id === pid);
                    return (
                      <span
                        key={pid}
                        className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                      >
                        {prod ? prod.name : pid}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No compatible screen guards linked yet.
                </p>
              )}
            </DrawerSection>
          </div>
        ) : (
          <form noValidate onSubmit={handleSave} className="space-y-5">
            {formError && <Alert tone="error" message={formError} />}
            <DrawerSection title="Identity">
              <FormField label="Brand" required error={show('brand') ? brandError : undefined}>
                <select
                  aria-label="Device brand"
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, brand: true }))}
                  aria-invalid={(show('brand') && !!brandError) || undefined}
                  className={controlClass(show('brand') && !!brandError)}
                >
                  <option value="">Select brand...</option>
                  {activeBrands.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                  {brand &&
                    !activeBrands.some((b) => b.name.toLowerCase() === brand.toLowerCase()) && (
                      <option value={brand}>{brand}</option>
                    )}
                </select>
              </FormField>
              <FormField
                label="Device Name"
                required
                error={show('deviceName') ? deviceNameError : undefined}
              >
                <input
                  value={deviceName}
                  onChange={(e) => {
                    setDeviceName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, deviceName: true }))}
                  aria-invalid={(show('deviceName') && !!deviceNameError) || undefined}
                  className={controlClass(show('deviceName') && !!deviceNameError)}
                  placeholder="MacBook Air 15-inch M4"
                />
              </FormField>
              <FormField label="Series" error={show('series') ? seriesError : undefined}>
                <input
                  value={series}
                  onChange={(e) => {
                    setSeries(e.target.value);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, series: true }))}
                  aria-invalid={(show('series') && !!seriesError) || undefined}
                  className={controlClass(show('series') && !!seriesError)}
                  placeholder="MacBook Air"
                />
              </FormField>
              <FormField
                label="Model Number"
                required
                error={show('modelNumber') ? modelNumberError : undefined}
              >
                <input
                  value={modelNumber}
                  onChange={(e) => {
                    setModelNumber(e.target.value);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, modelNumber: true }))}
                  aria-invalid={(show('modelNumber') && !!modelNumberError) || undefined}
                  className={clsx(
                    controlClass(show('modelNumber') && !!modelNumberError),
                    'font-mono uppercase',
                  )}
                  placeholder="A3241"
                />
              </FormField>
              <FormField
                label="Model Years"
                hint="Comma separated (1990–2100, max 20). Example: 2024, 2025"
                error={show('modelYears') ? modelYearsError : undefined}
              >
                <input
                  value={modelYearsText}
                  onChange={(e) => {
                    setModelYearsText(e.target.value);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, modelYears: true }))}
                  aria-invalid={(show('modelYears') && !!modelYearsError) || undefined}
                  className={controlClass(show('modelYears') && !!modelYearsError)}
                  placeholder="2024, 2025"
                />
              </FormField>
            </DrawerSection>
            <DrawerSection title="Display Specs">
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  label="Screen Size (in)"
                  required
                  error={show('screenSize') ? screenSizeError : undefined}
                >
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    max={40}
                    value={screenSize}
                    onChange={(e) => {
                      setScreenSize(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, screenSize: true }))}
                    aria-invalid={(show('screenSize') && !!screenSizeError) || undefined}
                    className={controlClass(show('screenSize') && !!screenSizeError)}
                  />
                </FormField>
                <FormField
                  label="Aspect Ratio"
                  error={show('aspectRatio') ? aspectRatioError : undefined}
                >
                  <select
                    value={aspectRatio}
                    onChange={(e) => {
                      setAspectRatio(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, aspectRatio: true }))}
                    aria-invalid={(show('aspectRatio') && !!aspectRatioError) || undefined}
                    className={controlClass(show('aspectRatio') && !!aspectRatioError)}
                  >
                    <option value="">Not specified</option>
                    {ASPECT_RATIOS.map((ratio) => (
                      <option key={ratio} value={ratio}>
                        {ratio}
                      </option>
                    ))}
                    {aspectRatio && !ASPECT_RATIOS.includes(aspectRatio) && (
                      <option value={aspectRatio}>{aspectRatio}</option>
                    )}
                  </select>
                </FormField>
              </div>
              <FormField label="Device Type">
                <select
                  value={deviceType}
                  onChange={(e) => setDeviceType(e.target.value as any)}
                  className={controlClass()}
                >
                  <option value="laptop">Laptop</option>
                  <option value="tablet">Tablet</option>
                  <option value="mobile">Mobile</option>
                </select>
              </FormField>
            </DrawerSection>
            <DrawerSection
              title="Compatible Screen Guards"
              description="Link one or more products to this device model."
            >
              <div
                className={clsx(
                  'max-h-56 overflow-y-auto rounded-xl border divide-y divide-border/60',
                  show('products') && productsError ? 'border-destructive' : 'border-border',
                )}
              >
                {productsQuery.isLoading ? (
                  <p className="p-3 text-xs text-muted-foreground">Loading products…</p>
                ) : (productsQuery.data?.results || []).length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">No products found.</p>
                ) : (
                  (productsQuery.data?.results || []).map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        checked={selectedProductIds.includes(p.id)}
                        onChange={() => toggleProduct(p.id)}
                        onBlur={() => setTouched((t) => ({ ...t, products: true }))}
                        className="rounded border-border text-primary focus:ring-primary/30"
                      />
                      <span className="flex-1 min-w-0 truncate text-foreground">{p.name}</span>
                      <span className="shrink-0 text-muted-foreground">{p.size}&quot;</span>
                    </label>
                  ))
                )}
              </div>
              {show('products') && productsError ? (
                <p className="mt-1.5 text-xs text-destructive">{productsError}</p>
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {selectedProductIds.length} product(s) selected (max 100)
                </p>
              )}
            </DrawerSection>
            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDrawerOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Device'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Device"
        message={deleting ? `Delete "${deleting.device_name} (${deleting.model_number})"?` : ''}
        confirmLabel="Delete"
        danger
        loading={deleteLoading}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={!!statusTarget}
        title={statusTarget?.status === 1 ? 'Deactivate Device' : 'Activate Device'}
        message={
          statusTarget
            ? statusTarget.status === 1
              ? `Deactivate "${statusTarget.device_name}"? This device will be hidden from website search and compatibility checks.`
              : `Activate "${statusTarget.device_name}"? This device will be visible in website search and compatibility checks.`
            : ''
        }
        confirmLabel={statusTarget?.status === 1 ? 'Deactivate' : 'Activate'}
        danger={statusTarget?.status === 1}
        loading={statusLoading}
        onClose={() => {
          if (!statusLoading) setStatusTarget(null);
        }}
        onConfirm={() => void handleConfirmStatus()}
      />
    </div>
  );
}
