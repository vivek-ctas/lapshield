import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { CatalogTabs } from '../products/components/CatalogTabs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Filter,
  FolderPlus,
  FolderTree,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  DetailGrid,
  Drawer,
  DrawerSection,
  EmptyState,
  FormField,
  ListingHeader,
  Select,
  SortableHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
  Tabs,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { slugify } from '@/lib/slugify';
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
  status: number;
  product_count: number;
  rule: CategoryRule;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const controlClass = (invalid = false) =>
  clsx(
    inputClass,
    invalid
      ? 'border-destructive focus:border-destructive focus:ring-destructive/20'
      : 'border-input focus:border-primary focus:ring-primary/20',
  );

export default function CategoriesRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('name:asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'view' | 'edit'>('edit');
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [parentId, setParentId] = useState('');
  const [ruleDevice, setRuleDevice] = useState<string>('');
  const [ruleBrand, setRuleBrand] = useState('');
  const [rulePrivacy, setRulePrivacy] = useState<string>('any');
  const [ruleOther, setRuleOther] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recomputing, setRecomputing] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [statusTarget, setStatusTarget] = useState<AdminCategory | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const debouncedQ = useDebouncedValue(search.trim(), 300);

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

  const allCategoriesQuery = useQuery({
    queryKey: ['admin-categories-all'],
    queryFn: async () => {
      const first = await apiFetch<{
        data: { results?: AdminCategory[]; categories?: AdminCategory[]; total_pages?: number };
      }>('/categories?limit=100&sortBy=name:asc&page=1');
      const all = [...(first.data.results || first.data.categories || [])];
      const totalPages = Math.min(first.data.total_pages || 1, 50);
      for (let p = 2; p <= totalPages; p++) {
        const next = await apiFetch<{
          data: { results?: AdminCategory[]; categories?: AdminCategory[] };
        }>(`/categories?limit=100&sortBy=name:asc&page=${p}`);
        all.push(...(next.data.results || next.data.categories || []));
      }
      return all as AdminCategory[];
    },
  });

  const allCategories = allCategoriesQuery.data || [];
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories-all'] });
  };

  const childrenMap = useMemo(() => {
    const map = new Map<string, AdminCategory[]>();
    for (const c of allCategories) {
      const pid = c.parent_id || '__root__';
      const arr = map.get(pid) || [];
      arr.push(c);
      map.set(pid, arr);
    }
    const [field, dir] = sortBy.split(':');
    const mult = dir === 'desc' ? -1 : 1;
    for (const arr of map.values()) {
      arr.sort((a, b) => {
        if (field === 'status')
          return ((a.status ?? 0) - (b.status ?? 0)) * mult || a.name.localeCompare(b.name);
        return a.name.localeCompare(b.name) * mult;
      });
    }
    return map;
  }, [allCategories, sortBy]);

  const isFiltered = Boolean(debouncedQ) || statusFilter !== 'all';

  const { visibleCategories, totalResults, totalPages, safePage } = useMemo(() => {
    if (isFiltered) {
      const q = debouncedQ.toLowerCase();
      const filtered = allCategories.filter((c) => {
        if (statusFilter !== 'all' && String(c.status) !== statusFilter) return false;
        if (q) {
          const hit = c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
      const total = filtered.length;
      const pages = Math.max(1, Math.ceil(total / limit));
      const safe = Math.min(page, pages);
      const start = (safe - 1) * limit;
      const rows = filtered.slice(start, start + limit).map((cat) => ({
        cat,
        depth: cat.level || 0,
        hasChildren: (childrenMap.get(cat.id)?.length || 0) > 0,
      }));
      return { visibleCategories: rows, totalResults: total, totalPages: pages, safePage: safe };
    }

    // Tree view: paginate by root categories so hierarchy stays intact.
    const roots = childrenMap.get('__root__') || [];
    const total = roots.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const safe = Math.min(page, pages);
    const start = (safe - 1) * limit;
    const pagedRoots = roots.slice(start, start + limit);

    const out: Array<{ cat: AdminCategory; depth: number; hasChildren: boolean }> = [];
    const walk = (parentId: string, depth: number) => {
      const list = childrenMap.get(parentId) || [];
      for (const cat of list) {
        const kids = childrenMap.get(cat.id) || [];
        const hasChildren = kids.length > 0;
        out.push({ cat, depth, hasChildren });
        if (hasChildren && expandedIds[cat.id]) {
          walk(cat.id, depth + 1);
        }
      }
    };
    for (const root of pagedRoots) {
      const kids = childrenMap.get(root.id) || [];
      const hasChildren = kids.length > 0;
      out.push({ cat: root, depth: 0, hasChildren });
      if (hasChildren && expandedIds[root.id]) walk(root.id, 1);
    }
    return { visibleCategories: out, totalResults: total, totalPages: pages, safePage: safe };
  }, [allCategories, childrenMap, debouncedQ, expandedIds, isFiltered, limit, page, statusFilter]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Expand the first root node once on initial load so the hierarchy is visible
  // by default (instead of a fully collapsed tree). Runs a single time and never
  // overrides manual expand/collapse afterwards.
  const defaultExpandDone = useRef(false);
  useEffect(() => {
    if (defaultExpandDone.current || !allCategories.length) return;
    defaultExpandDone.current = true;
    const roots = childrenMap.get('__root__') || [];
    const firstRoot = roots[0];
    if (firstRoot) {
      setExpandedIds((prev) => ({ ...prev, [firstRoot.id]: true }));
    }
  }, [allCategories, childrenMap]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };
  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void allCategoriesQuery.refetch();
  };

  const openCreate = () => {
    setEditing(null);
    setDrawerTab('edit');
    setName('');
    setSlug('');
    setSlugManual(false);
    setParentId('');
    setRuleDevice('');
    setRuleBrand('');
    setRulePrivacy('any');
    setRuleOther(false);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };
  const openCreateSub = (parent: AdminCategory) => {
    setEditing(null);
    setDrawerTab('edit');
    setName('');
    setSlug('');
    setSlugManual(false);
    setParentId(parent.id);
    setRuleDevice(parent.rule?.device_type || '');
    setRuleBrand('');
    setRulePrivacy(
      parent.rule?.privacy === true ? 'true' : parent.rule?.privacy === false ? 'false' : 'any',
    );
    setRuleOther(false);
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };
  const openEdit = (cat: AdminCategory, tab: 'view' | 'edit' = 'edit') => {
    setEditing(cat);
    setDrawerTab(tab);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugManual(true);
    setParentId(cat.parent_id || '');
    setRuleDevice(cat.rule?.device_type || '');
    setRuleBrand(cat.rule?.brand || '');
    setRulePrivacy(
      cat.rule?.privacy === true ? 'true' : cat.rule?.privacy === false ? 'false' : 'any',
    );
    setRuleOther(Boolean(cat.rule?.other));
    setTouched({});
    setSubmitted(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const descendantIds = useMemo(() => {
    const set = new Set<string>();
    if (!editing) return set;
    const queue = [editing.id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const kid of childrenMap.get(curr) || []) {
        if (!set.has(kid.id)) {
          set.add(kid.id);
          queue.push(kid.id);
        }
      }
    }
    return set;
  }, [childrenMap, editing]);

  const editingHasChildren = editing ? (childrenMap.get(editing.id) || []).length > 0 : false;
  const slugLocked = Boolean(editing && (editing.product_count ?? 0) > 0);
  const nameError = !name.trim()
    ? 'Category name is required.'
    : name.trim().length > 120
      ? 'Category name must be 120 characters or less.'
      : '';
  const slugTrim = slug.trim().toLowerCase();
  const slugError = slugLocked
    ? ''
    : slugTrim
      ? slugTrim.length > 140
        ? 'Slug must be 140 characters or less.'
        : !SLUG_RE.test(slugTrim)
          ? 'Use lowercase letters, numbers, and single hyphens (no leading/trailing hyphens).'
          : ''
      : !editing && !slugify(name, 140)
        ? 'Enter a slug or use a name with English letters/numbers.'
        : '';
  const parentError = (() => {
    if (!parentId) return '';
    const parentCat = allCategories.find((c) => c.id === parentId);
    if (!parentCat) {
      return editing && parentId === (editing.parent_id || '')
        ? ''
        : 'Selected parent category is not available.';
    }
    if (editing && (parentId === editing.id || descendantIds.has(parentId))) {
      return 'A category cannot be placed under itself or its own subcategory.';
    }
    const nextLevel = (parentCat.level ?? 0) + 1;
    if (nextLevel > 2) return 'Maximum 3 hierarchy levels allowed (Root → Group → Subcategory).';
    if (editingHasChildren && nextLevel > 1) {
      return 'A category with subcategories must stay at Root or Level 1.';
    }
    return '';
  })();
  const show = (key: string) => submitted || !!touched[key];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    if (nameError || slugError || parentError) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        ...(!slugLocked && slugTrim ? { slug: slugTrim } : {}),
        parent_id: parentId || null,
        rule: {
          device_type: ruleDevice || null,
          brand: ruleOther ? null : ruleBrand.trim() || null,
          privacy: rulePrivacy === 'true' ? true : rulePrivacy === 'false' ? false : null,
          other: ruleOther,
        },
      };
      if (editing) {
        await apiFetch(`/categories/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Category updated.');
      } else {
        await apiFetch('/categories', { method: 'POST', body: JSON.stringify(payload) });
        toast.success('Category created.');
      }
      setDrawerOpen(false);
      await invalidate();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleRecompute = async () => {
    setRecomputing(true);
    try {
      const res = await apiFetch<{ message: string }>('/categories/recompute', { method: 'POST' });
      await invalidate();
      toast.success(res.message || 'Categories recomputed.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to recompute categories.');
    } finally {
      setRecomputing(false);
    }
  };

  const handleToggleStatus = (cat: AdminCategory) => {
    setStatusTarget(cat);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === 1 ? 0 : 1;
    setStatusLoading(true);
    try {
      await apiFetch(`/categories/${statusTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setStatusTarget(null);
      await invalidate();
      toast.success(next === 1 ? 'Category activated.' : 'Category deactivated.');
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
      await apiFetch(`/categories/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      await invalidate();
      toast.success('Category deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete category.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const treeParentOptions = useMemo(() => {
    const out: Array<{ cat: AdminCategory; depth: number }> = [];
    const maxParentDepth = editingHasChildren ? 0 : 1; // Max category level is 2 (Root 0 -> Group 1 -> Leaf 2)
    const walk = (pid: string, depth: number) => {
      if (depth > maxParentDepth) return;
      const list = childrenMap.get(pid) || [];
      for (const c of list) {
        if (c.id === editing?.id || descendantIds.has(c.id)) continue;
        out.push({ cat: c, depth });
        walk(c.id, depth + 1);
      }
    };
    walk('__root__', 0);
    return out;
  }, [childrenMap, editing, descendantIds, editingHasChildren]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<FolderTree size={19} />}
        title="Categories"
        subtitle="Manage category tree & auto-rules"
        tabs={<CatalogTabs active="categories" />}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw
                size={15}
                className={allCategoriesQuery.isFetching ? 'animate-spin' : ''}
              />
            </button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleRecompute()}
              disabled={recomputing}
            >
              <Sparkles size={15} className={recomputing ? 'animate-pulse' : ''} />{' '}
              {recomputing ? 'Recomputing...' : 'Recompute'}
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus size={15} /> Add Category
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search categories"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search category name or slug..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              variant="toolbar"
              ariaLabel="Filter by status"
              icon={<Filter size={13} className="text-blue-300" />}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as any);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: '1', label: 'Active' },
                { value: '0', label: 'Inactive' },
              ]}
            />
          </div>
        }
      />

      {allCategoriesQuery.error && (
        <Alert tone="error" message={(allCategoriesQuery.error as Error).message} />
      )}

      <TableShell
        page={allCategoriesQuery.isLoading ? undefined : safePage}
        totalPages={allCategoriesQuery.isLoading ? undefined : totalPages}
        totalResults={allCategoriesQuery.isLoading ? undefined : totalResults}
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
                label="Category"
                field="name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5 py-3"
              />
              <th className="px-4 py-3">Rule</th>
              <th className="px-4 py-3">Products</th>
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
            {allCategoriesQuery.isLoading ? (
              <TableSkeletonRows columns={5} rows={6} />
            ) : visibleCategories.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="No categories found"
                    description={
                      debouncedQ || statusFilter !== 'all'
                        ? 'Try adjusting your search or filters.'
                        : 'Create categories to organize products by device type, brand and privacy.'
                    }
                    action={
                      debouncedQ || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button onClick={openCreate}>
                          <Plus size={15} /> Add Category
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              visibleCategories.map((entry) => {
                const cat = 'cat' in entry ? entry.cat : entry;
                const depth = 'depth' in entry ? entry.depth : cat.level || 0;
                const hasChildren =
                  'hasChildren' in entry
                    ? entry.hasChildren
                    : (childrenMap.get(cat.id)?.length || 0) > 0;
                const isExpanded = Boolean(expandedIds[cat.id]);
                return (
                  <tr key={cat.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-5 py-2.5">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${depth * 20}px` }}
                      >
                        {!isFiltered && hasChildren ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(cat.id)}
                            aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
                            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border/80 bg-white text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
                          >
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                        ) : (
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-muted-foreground/50">
                            {depth > 0 ? '↳' : '•'}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">{cat.name}</p>
                          <p className="text-[11px] font-mono text-muted-foreground truncate">
                            {cat.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                      {[
                        cat.rule?.device_type,
                        cat.rule?.other ? 'Other brands' : cat.rule?.brand || null,
                        cat.rule?.privacy === true
                          ? 'Privacy'
                          : cat.rule?.privacy === false
                            ? 'Non-privacy'
                            : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      {(cat.product_count ?? 0) > 0 ? (
                        <Link
                          to={`/products?category_id=${cat.id}`}
                          className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20 transition-colors"
                          title={`View ${cat.product_count} product(s) in ${cat.name}`}
                        >
                          {cat.product_count}
                        </Link>
                      ) : (
                        <span>0</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Switch
                        checked={cat.status === 1}
                        onChange={() => void handleToggleStatus(cat)}
                      />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {(cat.level || 0) < 2 && (
                          <button
                            type="button"
                            onClick={() => openCreateSub(cat)}
                            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-emerald-600 hover:bg-emerald-50"
                            title={`Add subcategory under ${cat.name}`}
                          >
                            <FolderPlus size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(cat, 'view')}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-primary"
                          title="View category"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(cat, 'edit')}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent"
                          title="Edit category"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(cat)}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-red-50"
                          title="Delete category"
                        >
                          <Trash2 size={14} />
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
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          editing ? (drawerTab === 'view' ? 'Category Details' : 'Edit Category') : 'Add Category'
        }
        subtitle="Auto-assignment rules map products into this category."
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
          <DetailGrid
            items={[
              { label: 'Category Name', value: editing.name, full: true },
              {
                label: 'Slug',
                value: editing.slug,
                mono: true,
                copyValue: editing.slug,
                full: true,
              },
              {
                label: 'Parent Category',
                value:
                  allCategories.find((c) => c.id === editing.parent_id)?.name || 'Root (Top Level)',
              },
              { label: 'Level', value: `Level ${editing.level ?? 0}` },
              { label: 'Linked Products', value: String(editing.product_count ?? 0) },
              {
                label: 'Status',
                value: (
                  <StatusBadge
                    label={editing.status === 1 ? 'Active' : 'Inactive'}
                    tone={editing.status === 1 ? 'success' : 'neutral'}
                  />
                ),
              },
              { label: 'Rule: Device Type', value: editing.rule?.device_type || 'Any' },
              {
                label: 'Rule: Brand',
                value: editing.rule?.other ? 'Other brands' : editing.rule?.brand || 'Any',
              },
              {
                label: 'Rule: Privacy',
                value:
                  editing.rule?.privacy === true
                    ? 'Privacy only'
                    : editing.rule?.privacy === false
                      ? 'Non-privacy only'
                      : 'Any',
              },
            ]}
          />
        ) : (
          <form noValidate onSubmit={handleSave} className="space-y-5">
            {formError && <Alert tone="error" message={formError} />}
            <DrawerSection title="Basic">
              <FormField label="Name" required error={show('name') ? nameError : undefined}>
                <input
                  value={name}
                  onChange={(e) => {
                    const v = e.target.value;
                    setName(v);
                    if (!slugManual) setSlug(slugify(v, 140));
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  aria-invalid={(show('name') && !!nameError) || undefined}
                  className={controlClass(show('name') && !!nameError)}
                  placeholder="Laptop Screen Protectors"
                />
              </FormField>
              <FormField
                label="Slug"
                hint={
                  slugLocked
                    ? 'Slug cannot be changed once products belong to this category.'
                    : 'Auto-generated from name; editable if needed.'
                }
                error={show('slug') ? slugError : undefined}
              >
                <input
                  value={slug}
                  disabled={slugLocked}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSlug(v);
                    setSlugManual(v.trim().length > 0);
                    if (formError) setFormError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, slug: true }))}
                  aria-invalid={(show('slug') && !!slugError) || undefined}
                  className={clsx(controlClass(show('slug') && !!slugError), 'font-mono text-xs')}
                  placeholder="laptop-screen-protectors"
                />
              </FormField>
              <FormField
                label="Parent Category"
                hint="Select where this category sits in the hierarchy."
                error={show('parent') ? parentError : undefined}
              >
                <div
                  className={clsx(
                    'max-h-52 overflow-y-auto rounded-xl border bg-slate-50/70 p-2 space-y-1',
                    show('parent') && parentError ? 'border-destructive' : 'border-border',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setParentId('');
                      setTouched((t) => ({ ...t, parent: true }));
                      if (formError) setFormError('');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      parentId === ''
                        ? 'bg-[#0B172A] text-white shadow-sm'
                        : 'text-foreground hover:bg-white'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${parentId === '' ? 'bg-blue-500/30 text-blue-200' : 'bg-slate-200 text-slate-600'}`}
                      >
                        Top
                      </span>
                      <span>None (Root Category)</span>
                    </span>
                    {parentId === '' && <Check size={14} className="text-blue-300 shrink-0" />}
                  </button>

                  {treeParentOptions.map(({ cat: c, depth }) => {
                    const selected = parentId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setParentId(c.id);
                          setTouched((t) => ({ ...t, parent: true }));
                          if (formError) setFormError('');
                        }}
                        style={{ paddingLeft: `${12 + depth * 18}px` }}
                        className={`flex w-full items-center justify-between rounded-lg pr-3 py-1.5 text-left text-xs transition-colors ${
                          selected
                            ? 'bg-primary/10 text-primary font-semibold ring-1 ring-primary/30'
                            : 'text-foreground hover:bg-white'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {depth > 0 && (
                            <span className="text-muted-foreground/60 shrink-0">↳</span>
                          )}
                          <span
                            className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              depth === 0
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {depth === 0 ? 'L0' : 'L1'}
                          </span>
                          <span className="truncate">{c.name}</span>
                        </span>
                        {selected && <Check size={14} className="text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </FormField>
            </DrawerSection>
            <DrawerSection
              title="Auto-assignment Rule"
              description="Products matching this rule are auto-assigned (plus manual overrides on products)."
            >
              <FormField label="Device Type">
                <Select
                  ariaLabel="Device type"
                  value={ruleDevice}
                  onChange={setRuleDevice}
                  options={[
                    { value: '', label: 'Any' },
                    { value: 'laptop', label: 'Laptop' },
                    { value: 'tablet', label: 'Tablet' },
                    { value: 'mobile', label: 'Mobile' },
                  ]}
                />
              </FormField>
              <FormField label="Brand (exact match)">
                <Select
                  ariaLabel="Brand rule"
                  value={ruleBrand}
                  onChange={setRuleBrand}
                  disabled={ruleOther}
                  options={[
                    { value: '', label: 'Any Brand' },
                    ...activeBrands.map((b) => ({ value: b.name, label: b.name })),
                    ...(ruleBrand &&
                    !activeBrands.some((b) => b.name.toLowerCase() === ruleBrand.toLowerCase())
                      ? [{ value: ruleBrand, label: ruleBrand }]
                      : []),
                  ]}
                />
              </FormField>
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={ruleOther}
                  onChange={(e) => setRuleOther(e.target.checked)}
                  className="rounded border-border text-primary"
                />{' '}
                “Other brands” bucket (matches brands outside named brand categories)
              </label>
              <FormField label="Privacy">
                <Select
                  ariaLabel="Privacy rule"
                  value={rulePrivacy}
                  onChange={setRulePrivacy}
                  options={[
                    { value: 'any', label: 'Any' },
                    { value: 'true', label: 'Privacy only' },
                    { value: 'false', label: 'Non-privacy only' },
                  ]}
                />
              </FormField>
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
                {saving ? 'Saving...' : 'Save Category'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        title="Delete Category"
        message={
          deleting
            ? `Delete "${deleting.name}"? This is blocked when products or subcategories use it.`
            : ''
        }
        confirmLabel="Delete"
        danger
        loading={deleteLoading}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={!!statusTarget}
        title={statusTarget?.status === 1 ? 'Deactivate Category' : 'Activate Category'}
        message={
          statusTarget
            ? statusTarget.status === 1
              ? `Deactivate "${statusTarget.name}"? This category and its subcategories will be deactivated. Deactivation will be blocked if any linked products are using it.`
              : `Activate "${statusTarget.name}"? This category and its subcategories will be activated. If the parent category is inactive, please activate the parent first.`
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
