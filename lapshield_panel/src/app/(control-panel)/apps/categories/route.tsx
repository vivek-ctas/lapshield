import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  FolderTree,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  DrawerSection,
  EmptyState,
  FormField,
  ListingHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';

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

export default function CategoriesRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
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

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { categories: AdminCategory[] } }>('/categories');
      return res.data.categories;
    },
  });

  const categories = useMemo(() => data || [], [data]);

  // Contiguous tree order: each parent immediately followed by its sorted children.
  const treeCategories = useMemo(() => {
    const byParent = new Map<string, AdminCategory[]>();
    for (const c of categories) {
      const key = c.parent_id || 'root';
      const arr = byParent.get(key) || [];
      arr.push(c);
      byParent.set(key, arr);
    }
    for (const arr of byParent.values()) {
      arr.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));
    }
    const out: AdminCategory[] = [];
    const visit = (key: string, depth: number) => {
      if (depth > 3) return;
      for (const c of byParent.get(key) || []) {
        out.push(c);
        visit(c.id, depth + 1);
      }
    };
    visit('root', 0);
    return out;
  }, [categories]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-categories'] });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setParentId('');
    setSortOrder('0');
    setDescription('');
    setImage('');
    setRuleDevice('');
    setRuleBrand('');
    setRulePrivacy('any');
    setRuleOther(false);
    setDrawerOpen(true);
  };

  const openEdit = (cat: AdminCategory) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setParentId(cat.parent_id || '');
    setSortOrder(String(cat.sort_order ?? 0));
    setDescription(cat.description || '');
    setImage(cat.image || '');
    setRuleDevice(cat.rule?.device_type || '');
    setRuleBrand(cat.rule?.brand || '');
    setRulePrivacy(
      cat.rule?.privacy === true ? 'true' : cat.rule?.privacy === false ? 'false' : 'any',
    );
    setRuleOther(Boolean(cat.rule?.other));
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Category name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        parent_id: parentId || null,
        sort_order: Number(sortOrder) || 0,
        description: description.trim(),
        image: image.trim(),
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
        await apiFetch('/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Category created.');
      }
      setDrawerOpen(false);
      await invalidate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const getSiblings = (cat: AdminCategory) =>
    categories
      .filter((c) => (c.parent_id || '') === (cat.parent_id || ''))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));

  const handleMove = async (cat: AdminCategory, direction: -1 | 1) => {
    const siblings = getSiblings(cat);
    const idx = siblings.findIndex((s) => s.id === cat.id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= siblings.length || reordering) return;

    const reordered = [...siblings];
    [reordered[idx], reordered[target]] = [reordered[target]!, reordered[idx]!];

    setReordering(true);
    try {
      await apiFetch('/categories/reorder', {
        method: 'POST',
        body: JSON.stringify({ ordered_ids: reordered.map((s) => s.id) }),
      });
      await invalidate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reorder categories.');
    } finally {
      setReordering(false);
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

  const handleToggleStatus = async (cat: AdminCategory) => {
    try {
      const next = cat.status === 1 ? 0 : 1;
      await apiFetch(`/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      await invalidate();
      toast.success(next === 1 ? 'Category activated.' : 'Category deactivated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status.');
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

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<FolderTree size={19} />}
        title="Categories"
        subtitle="Manage Screen Protectors hierarchy and auto-assignment rules"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleRecompute} loading={recomputing}>
              <Sparkles size={14} /> Recompute
            </Button>
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={() => void refetch()}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            </button>
            <Button size="sm" onClick={openCreate}>
              <Plus size={15} /> Add Category
            </Button>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      <TableShell>
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-5 py-3">Category</th>
              <th className="px-4 py-3">Level</th>
              <th className="px-4 py-3">Rule</th>
              <th className="px-4 py-3">Products</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : treeCategories.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="No categories yet"
                    description="Run seed-categories or add categories manually."
                    action={
                      <Button onClick={openCreate}>
                        <Plus size={15} /> Add Category
                      </Button>
                    }
                  />
                </td>
              </tr>
            ) : (
              treeCategories.map((cat) => {
                const siblings = getSiblings(cat);
                const sibIdx = siblings.findIndex((s) => s.id === cat.id);
                return (
                <tr key={cat.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-5 py-2.5 whitespace-nowrap">
                    <div style={{ paddingLeft: `${cat.level * 18}px` }}>
                      <p className="text-xs font-semibold text-foreground">{cat.name}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{cat.slug}</p>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <StatusBadge
                      label={cat.level === 0 ? 'Main' : cat.level === 1 ? 'Group' : 'Subcategory'}
                      tone={cat.level === 0 ? 'info' : cat.level === 1 ? 'neutral' : 'success'}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {[
                      cat.rule?.device_type,
                      cat.rule?.other ? 'other' : cat.rule?.brand,
                      cat.rule?.privacy === true ? 'privacy' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'All'}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-semibold text-foreground whitespace-nowrap">
                    {cat.product_count}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Switch
                      checked={cat.status === 1}
                      onChange={() => void handleToggleStatus(cat)}
                      ariaLabel={`Toggle ${cat.name} status`}
                    />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <div className="inline-flex items-center">
                        <button
                          type="button"
                          disabled={sibIdx <= 0 || reordering}
                          onClick={() => void handleMove(cat, -1)}
                          aria-label={`Move ${cat.name} up`}
                          title="Move up"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={sibIdx < 0 || sibIdx >= siblings.length - 1 || reordering}
                          onClick={() => void handleMove(cat, 1)}
                          aria-label={`Move ${cat.name} down`}
                          title="Move down"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ChevronDown size={14} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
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
        title={editing ? 'Edit Category' : 'Add Category'}
        subtitle="Configure category hierarchy and automatic product matching rule"
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="category-form" loading={saving} disabled={saving}>
              {editing ? 'Save changes' : 'Create Category'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-4">
          <DrawerSection title="Category Details">
            <div className="space-y-3">
              <FormField label="Name" required>
                <input
                  aria-label="Category name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="MacBook Screen Protectors"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Slug" hint="Leave blank to auto-generate">
                <input
                  aria-label="Category slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  disabled={Boolean(editing && editing.product_count > 0)}
                  placeholder="macbook-screen-protectors"
                  className={`${inputClass} font-mono text-xs`}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Parent Category">
                  <select
                    aria-label="Parent category"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">None (Main)</option>
                    {categories
                      .filter((c) => c.level < 2 && c.id !== editing?.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {'— '.repeat(c.level)}
                          {c.name}
                        </option>
                      ))}
                  </select>
                </FormField>
                <FormField label="Sort Order">
                  <input
                    type="number"
                    aria-label="Category sort order"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className={inputClass}
                  />
                </FormField>
              </div>
              <FormField label="Description">
                <textarea
                  rows={3}
                  aria-label="Category description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of this category"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Image URL">
                <input
                  type="text"
                  aria-label="Category image URL"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://... or /uploads/..."
                  className={inputClass}
                />
              </FormField>
            </div>
          </DrawerSection>

          <DrawerSection title="Auto-Membership Rule">
            <div className="space-y-3">
              <FormField label="Device Type">
                <select
                  value={ruleDevice}
                  onChange={(e) => setRuleDevice(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Any Device</option>
                  <option value="laptop">Laptop</option>
                  <option value="tablet">Tablet</option>
                  <option value="mobile">Mobile</option>
                </select>
              </FormField>
              <FormField label="Brand">
                <input
                  value={ruleBrand}
                  onChange={(e) => setRuleBrand(e.target.value)}
                  disabled={ruleOther}
                  placeholder="Apple, Dell, HP..."
                  className={inputClass}
                />
              </FormField>
              <FormField label="Privacy Filter">
                <select
                  value={rulePrivacy}
                  onChange={(e) => setRulePrivacy(e.target.value)}
                  className={inputClass}
                >
                  <option value="any">Any</option>
                  <option value="true">Privacy Only</option>
                  <option value="false">Non-Privacy Only</option>
                </select>
              </FormField>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-foreground">
                  Match &ldquo;Other&rdquo; unmatched brands
                </span>
                <Switch checked={ruleOther} onChange={setRuleOther} />
              </div>
            </div>
          </DrawerSection>
        </form>
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete category?"
        message={`Delete "${deleting?.name}"? Categories with children or products cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
