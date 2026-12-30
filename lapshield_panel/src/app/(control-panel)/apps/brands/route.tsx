import React, { useState } from 'react';
import { clsx } from 'clsx';
import { CatalogTabs } from '../products/components/CatalogTabs';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Filter, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  FormField,
  ListingHeader,
  SortableHeader,
  Switch,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  status: number;
}
interface BrandsPage {
  results: AdminBrand[];
  page: number;
  limit: number;
  total_pages: number;
  total_results: number;
}

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export default function BrandsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('name:asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBrand | null>(null);
  const [name, setName] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminBrand | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [statusTarget, setStatusTarget] = useState<AdminBrand | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const parsedAliases = aliasesText
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const nameError = !name.trim()
    ? 'Brand name is required.'
    : name.trim().length > 80
      ? 'Brand name must be 80 characters or less.'
      : '';
  const aliasesError =
    parsedAliases.length > 30
      ? `Add at most 30 aliases (currently ${parsedAliases.length}).`
      : parsedAliases.some((a) => a.length > 60)
        ? 'Each alias must be 60 characters or less.'
        : '';
  const show = (key: string) => submitted || !!touched[key];

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const brandsQuery = useQuery({
    queryKey: ['admin-brands', { q: debouncedQ, statusFilter, sortBy, page, limit }],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set('q', debouncedQ);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      qs.set('sortBy', sortBy);
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      const res = await apiFetch<{ data: BrandsPage }>(`/brands?${qs.toString()}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const data = brandsQuery.data;
  const brands = data?.results || [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-brands'] });

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void brandsQuery.refetch();
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setAliasesText('');
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (b: AdminBrand) => {
    setEditing(b);
    setName(b.name);
    setAliasesText((b.aliases || []).join(', '));
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (nameError || aliasesError) return;
    setSaving(true);
    try {
      const payload = { name: name.trim(), aliases: parsedAliases };
      if (editing) {
        await apiFetch(`/brands/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        toast.success('Brand updated.');
      } else {
        await apiFetch('/brands', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Brand created.');
      }
      setDrawerOpen(false);
      await invalidate();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (b: AdminBrand) => {
    setStatusTarget(b);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === 1 ? 0 : 1;
    setStatusLoading(true);
    try {
      await apiFetch(`/brands/${statusTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setStatusTarget(null);
      await invalidate();
      toast.success(next === 1 ? 'Brand activated.' : 'Brand deactivated.');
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
      await apiFetch(`/brands/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      await invalidate();
      toast.success('Brand deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete brand.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<Award size={19} />}
        title="Brands"
        subtitle="Manage device brands & aliases"
        tabs={<CatalogTabs active="brands" />}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={brandsQuery.isFetching ? 'animate-spin' : ''} />
            </button>
            <Button size="sm" onClick={openCreate}>
              <Plus size={15} /> Add Brand
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search brands"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search brand name, slug or alias..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | '1' | '0');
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

      {brandsQuery.error && <Alert tone="error" message={(brandsQuery.error as Error).message} />}

      <TableShell
        page={brandsQuery.isLoading ? undefined : data?.page}
        totalPages={brandsQuery.isLoading ? undefined : data?.total_pages}
        totalResults={brandsQuery.isLoading ? undefined : data?.total_results}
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
                label="Brand"
                field="name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5 py-3"
              />
              <th className="px-4 py-3">Search Aliases</th>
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
            {brandsQuery.isLoading ? (
              <TableSkeletonRows columns={4} rows={6} />
            ) : brands.length === 0 ? (
              <tr>
                <td colSpan={4}>
                  <EmptyState
                    title="No brands found"
                    description={
                      debouncedQ || statusFilter !== 'all'
                        ? 'Try adjusting your search or filters.'
                        : 'Add brands like Apple, Dell, HP, Lenovo, Asus, Acer, Samsung.'
                    }
                    action={
                      debouncedQ || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button onClick={openCreate}>
                          <Plus size={15} /> Add Brand
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              brands.map((b) => (
                <tr key={b.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-5 py-2.5 whitespace-nowrap">
                    <p className="text-xs font-semibold text-foreground">{b.name}</p>
                    <p className="text-[11px] font-mono text-muted-foreground">{b.slug}</p>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {(b.aliases || []).join(', ') || '—'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Switch checked={b.status === 1} onChange={() => void handleToggleStatus(b)} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent"
                        title="Edit brand"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(b)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-red-50"
                        title="Delete brand"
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
        title={editing ? 'Edit Brand' : 'Add Brand'}
        subtitle="Brands drive product catalog filters and search synonyms."
      >
        <form noValidate onSubmit={handleSave} className="space-y-5">
          {formError && <Alert tone="error" message={formError} />}
          <FormField label="Brand Name" required error={show('name') ? nameError : undefined}>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError('');
              }}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              aria-invalid={(show('name') && !!nameError) || undefined}
              className={controlClass(show('name') && !!nameError)}
              placeholder="Apple"
            />
          </FormField>
          <FormField
            label="Search Aliases"
            hint="Comma-separated (max 30 aliases, 60 characters each). Example: mac, macbook, apple"
            error={show('aliases') ? aliasesError : undefined}
          >
            <input
              value={aliasesText}
              onChange={(e) => {
                setAliasesText(e.target.value);
                if (formError) setFormError('');
              }}
              onBlur={() => setTouched((t) => ({ ...t, aliases: true }))}
              aria-invalid={(show('aliases') && !!aliasesError) || undefined}
              className={controlClass(show('aliases') && !!aliasesError)}
              placeholder="mac, macbook"
            />
          </FormField>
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
              {saving ? 'Saving...' : 'Save Brand'}
            </Button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Brand"
        message={deleting ? `Delete "${deleting.name}"? This is blocked when products use it.` : ''}
        confirmLabel="Delete"
        danger
        loading={deleteLoading}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={!!statusTarget}
        title={statusTarget?.status === 1 ? 'Deactivate Brand' : 'Activate Brand'}
        message={
          statusTarget
            ? statusTarget.status === 1
              ? `Deactivate "${statusTarget.name}"? All products and devices under this brand will be hidden from the website until the brand is reactivated.`
              : `Activate "${statusTarget.name}"? Active products and devices linked to this brand will become visible on the website.`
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
