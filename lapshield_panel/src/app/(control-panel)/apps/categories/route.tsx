import React, { useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Filter, FolderTree, Pencil, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  DrawerSection,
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

interface CategoryRule {
  device_type?: 'laptop' | 'tablet' | 'mobile' | null;
  brand?: string | null;
  privacy?: boolean | null;
  other?: boolean;
}
interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  level: number;
  description?: string;
  image?: string;
  sort_order: number;
  status: number;
  product_count: number;
  rule: CategoryRule;
}
interface CategoriesPage {
  results: AdminCategory[];
  page: number;
  limit: number;
  total_pages: number;
  total_results: number;
}

export default function CategoriesRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('sort_order:asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [ruleDevice, setRuleDevice] = useState<string>('');
  const [ruleBrand, setRuleBrand] = useState('');
  const [rulePrivacy, setRulePrivacy] = useState<string>('any');
  const [ruleOther, setRuleOther] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recomputing, setRecomputing] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [reordering, setReordering] = useState(false);

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories', { q: debouncedQ, statusFilter, sortBy, page, limit }],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set('q', debouncedQ);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      qs.set('sortBy', sortBy);
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      const res = await apiFetch<{ data: CategoriesPage }>(`/categories?${qs.toString()}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  // Full list (for parent selector / reorder sibling lookup) - small dataset.
  const allCategoriesQuery = useQuery({
    queryKey: ['admin-categories-all'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { results?: AdminCategory[]; categories?: AdminCategory[] } }>('/categories?limit=100&sortBy=sort_order:asc');
      return (res.data.results || res.data.categories || []) as AdminCategory[];
    },
  });

  const data = categoriesQuery.data;
  const categories = data?.results || [];
  const allCategories = allCategoriesQuery.data || categories;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    queryClient.invalidateQueries({ queryKey: ['admin-categories-all'] });
  };

  const clearFilters = () => { setSearch(''); setStatusFilter('all'); setPage(1); };
  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void categoriesQuery.refetch();
  };

  const openCreate = () => {
    setEditing(null); setName(''); setSlug(''); setParentId(''); setSortOrder('0'); setDescription(''); setImage('');
    setRuleDevice(''); setRuleBrand(''); setRulePrivacy('any'); setRuleOther(false); setDrawerOpen(true);
  };
  const openEdit = (cat: AdminCategory) => {
    setEditing(cat); setName(cat.name); setSlug(cat.slug); setParentId(cat.parent_id || ''); setSortOrder(String(cat.sort_order ?? 0));
    setDescription(cat.description || ''); setImage(cat.image || ''); setRuleDevice(cat.rule?.device_type || ''); setRuleBrand(cat.rule?.brand || '');
    setRulePrivacy(cat.rule?.privacy === true ? 'true' : cat.rule?.privacy === false ? 'false' : 'any'); setRuleOther(Boolean(cat.rule?.other)); setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Category name is required.'); return; }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(), ...(slug.trim() ? { slug: slug.trim() } : {}), parent_id: parentId || null, sort_order: Number(sortOrder) || 0,
        description: description.trim(), image: image.trim(),
        rule: { device_type: ruleDevice || null, brand: ruleOther ? null : ruleBrand.trim() || null, privacy: rulePrivacy === 'true' ? true : rulePrivacy === 'false' ? false : null, other: ruleOther },
      };
      if (editing) {
        await apiFetch(`/categories/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        toast.success('Category updated.');
      } else {
        await apiFetch('/categories', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Category created.');
      }
      setDrawerOpen(false); await invalidate();
    } catch (err: any) { toast.error(err?.message || 'Failed to save category.'); } finally { setSaving(false); }
  };

  const getSiblings = (cat: AdminCategory) =>
    allCategories.filter((c) => (c.parent_id || '') === (cat.parent_id || '')).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));

  const canReorder = !debouncedQ && statusFilter === 'all' && sortBy === 'sort_order:asc';

  const handleMove = async (cat: AdminCategory, direction: -1 | 1) => {
    const siblings = getSiblings(cat);
    const idx = siblings.findIndex((s) => s.id === cat.id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= siblings.length || reordering || !canReorder) return;
    const reordered = [...siblings];
    [reordered[idx], reordered[target]] = [reordered[target]!, reordered[idx]!];
    setReordering(true);
    try {
      await apiFetch('/categories/reorder', { method: 'POST', body: JSON.stringify({ ordered_ids: reordered.map((s) => s.id) }) });
      await invalidate();
    } catch (err: any) { toast.error(err?.message || 'Failed to reorder categories.'); } finally { setReordering(false); }
  };

  const handleRecompute = async () => {
    setRecomputing(true);
    try {
      const res = await apiFetch<{ message: string }>('/categories/recompute', { method: 'POST' });
      await invalidate(); toast.success(res.message || 'Categories recomputed.');
    } catch (err: any) { toast.error(err?.message || 'Failed to recompute categories.'); } finally { setRecomputing(false); }
  };

  const handleToggleStatus = async (cat: AdminCategory) => {
    try {
      const next = cat.status === 1 ? 0 : 1;
      await apiFetch(`/categories/${cat.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await invalidate(); toast.success(next === 1 ? 'Category activated.' : 'Category deactivated.');
    } catch (err: any) { toast.error(err?.message || 'Failed to update status.'); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/categories/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null); await invalidate(); toast.success('Category deleted.');
    } catch (err: any) { toast.error(err?.message || 'Failed to delete category.'); } finally { setDeleteLoading(false); }
  };

  const parentOptions = useMemo(() => allCategories.filter((c) => c.id !== editing?.id), [allCategories, editing]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<FolderTree size={19} />}
        title="Categories"
        subtitle="Manage Screen Protectors hierarchy and auto-assignment rules"
        actions={
          <div className="flex items-center gap-2">
            <button type="button" title="Refresh" aria-label="Refresh" onClick={handleRefresh} className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]">
              <RefreshCw size={15} className={categoriesQuery.isFetching ? 'animate-spin' : ''} />
            </button>
            <Button size="sm" variant="outline" onClick={() => void handleRecompute()} disabled={recomputing}>
              <Sparkles size={15} className={recomputing ? 'animate-pulse' : ''} /> {recomputing ? 'Recomputing...' : 'Recompute'}
            </Button>
            <Button size="sm" onClick={openCreate}><Plus size={15} /> Add Category</Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input type="text" aria-label="Search categories" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search category name, slug or description..." className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs" />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1); }} className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white">
                <option value="all">All Statuses</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
          </div>
        }
      />

      {categoriesQuery.error && <Alert tone="error" message={(categoriesQuery.error as Error).message} />}

      <TableShell
        page={categoriesQuery.isLoading ? undefined : data?.page}
        totalPages={categoriesQuery.isLoading ? undefined : data?.total_pages}
        totalResults={categoriesQuery.isLoading ? undefined : data?.total_results}
        limit={data?.limit ?? limit}
        onLimitChange={(nextLimit) => { setLimit(nextLimit); setPage(1); }}
        onPageChange={setPage}
      >
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-[13px] font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <SortableHeader label="Category" field="name" sortBy={sortBy} onSort={(next) => { setSortBy(next); setPage(1); }} className="px-5 py-3" />
              <th className="px-4 py-3">Rule</th>
              <SortableHeader label="Order" field="sort_order" sortBy={sortBy} onSort={(next) => { setSortBy(next); setPage(1); }} className="px-4 py-3" />
              <th className="px-4 py-3">Products</th>
              <SortableHeader label="Status" field="status" sortBy={sortBy} onSort={(next) => { setSortBy(next); setPage(1); }} className="px-4 py-3" />
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categoriesQuery.isLoading ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="No categories found"
                    description={debouncedQ || statusFilter !== 'all' ? 'Try adjusting your search or filters.' : 'Create categories to organize products by device type, brand and privacy.'}
                    action={debouncedQ || statusFilter !== 'all' ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : <Button onClick={openCreate}><Plus size={15} /> Add Category</Button>}
                  />
                </td>
              </tr>
            ) : (
              categories.map((cat) => {
                const siblings = getSiblings(cat);
                const siblingIdx = siblings.findIndex((s) => s.id === cat.id);
                return (
                  <tr key={cat.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground/60 shrink-0" style={{ marginLeft: `${(cat.level || 0) * 16}px` }}>{cat.level > 0 ? '↳' : '•'}</span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">{cat.name}</p>
                          <p className="text-[11px] font-mono text-muted-foreground truncate">{cat.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                      {[cat.rule?.device_type, cat.rule?.other ? 'Other brands' : cat.rule?.brand || null, cat.rule?.privacy === true ? 'Privacy' : cat.rule?.privacy === false ? 'Non-privacy' : null].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground w-5 text-right">{cat.sort_order ?? 0}</span>
                        <div className="inline-flex flex-col">
                          <button type="button" aria-label={`Move ${cat.name} up`} onClick={() => void handleMove(cat, -1)} disabled={!canReorder || reordering || siblingIdx <= 0} className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"><ChevronUp size={13} /></button>
                          <button type="button" aria-label={`Move ${cat.name} down`} onClick={() => void handleMove(cat, 1)} disabled={!canReorder || reordering || siblingIdx < 0 || siblingIdx >= siblings.length - 1} className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"><ChevronDown size={13} /></button>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{cat.product_count ?? 0}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap"><Switch checked={cat.status === 1} onChange={() => void handleToggleStatus(cat)} /></td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button type="button" onClick={() => openEdit(cat)} className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent" title="Edit category"><Pencil size={14} /></button>
                        <button type="button" onClick={() => setDeleting(cat)} className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-red-50" title="Delete category"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableShell>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Category' : 'Add Category'} subtitle="Auto-assignment rules map products into this category.">
        <form onSubmit={handleSave} className="space-y-5">
          <DrawerSection title="Basic">
            <FormField label="Name *"><input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Laptop Screen Protectors" required /></FormField>
            <FormField label="Slug" hint="Leave blank to auto-generate from name."><input value={slug} onChange={(e) => setSlug(e.target.value)} className={inputClass} placeholder="laptop-screen-protectors" /></FormField>
            <FormField label="Parent Category">
              <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={inputClass}>
                <option value="">(None — top level)</option>
                {parentOptions.map((c) => (<option key={c.id} value={c.id}>{'— '.repeat(c.level || 0)}{c.name}</option>))}
              </select>
            </FormField>
            <FormField label="Sort Order"><input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={inputClass} /></FormField>
            <FormField label="Description"><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={inputClass} placeholder="Optional description shown on category landing sections." /></FormField>
            <FormField label="Image URL"><input value={image} onChange={(e) => setImage(e.target.value)} className={inputClass} placeholder="https://..." /></FormField>
          </DrawerSection>
          <DrawerSection title="Auto-assignment Rule" description="Products matching this rule are auto-assigned (plus manual overrides on products).">
            <FormField label="Device Type">
              <select value={ruleDevice} onChange={(e) => setRuleDevice(e.target.value)} className={inputClass}>
                <option value="">Any</option>
                <option value="laptop">Laptop</option>
                <option value="tablet">Tablet</option>
                <option value="mobile">Mobile</option>
              </select>
            </FormField>
            <FormField label="Brand (exact match)"><input value={ruleBrand} onChange={(e) => setRuleBrand(e.target.value)} className={inputClass} placeholder="Apple / Dell / HP..." disabled={ruleOther} /></FormField>
            <label className="flex items-center gap-2 text-xs text-foreground"><input type="checkbox" checked={ruleOther} onChange={(e) => setRuleOther(e.target.checked)} className="rounded border-border text-primary" /> “Other brands” bucket (matches brands outside named brand categories)</label>
            <FormField label="Privacy">
              <select value={rulePrivacy} onChange={(e) => setRulePrivacy(e.target.value)} className={inputClass}>
                <option value="any">Any</option>
                <option value="true">Privacy only</option>
                <option value="false">Non-privacy only</option>
              </select>
            </FormField>
          </DrawerSection>
          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Category'}</Button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog open={!!deleting} title="Delete Category" message={deleting ? `Delete "${deleting.name}"? This is blocked when products or subcategories use it.` : ''} confirmLabel="Delete" danger loading={deleteLoading} onClose={() => setDeleting(null)} onConfirm={() => void handleDelete()} />
    </div>
  );
}
