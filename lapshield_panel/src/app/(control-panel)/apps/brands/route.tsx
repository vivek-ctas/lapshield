import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  DrawerSection,
  EmptyState,
  FormField,
  ListingHeader,
  Switch,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { apiFetch } from '@/utils/apiFetch';
import { useToast } from '@/contexts/ToastContext';

interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  sort_order: number;
  status: number;
}

export default function BrandsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBrand | null>(null);
  const [name, setName] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminBrand | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { brands: AdminBrand[] } }>('/brands');
      return res.data.brands;
    },
  });

  const brands = data || [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-brands'] });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setAliasesText('');
    setSortOrder('0');
    setDrawerOpen(true);
  };

  const openEdit = (b: AdminBrand) => {
    setEditing(b);
    setName(b.name);
    setAliasesText((b.aliases || []).join(', '));
    setSortOrder(String(b.sort_order ?? 0));
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Brand name is required.');
      return;
    }
    setSaving(true);
    try {
      const aliases = aliasesText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const payload = {
        name: name.trim(),
        aliases,
        sort_order: Number(sortOrder) || 0,
      };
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
      toast.error(err?.message || 'Failed to save brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (b: AdminBrand) => {
    try {
      const next = b.status === 1 ? 0 : 1;
      await apiFetch(`/brands/${b.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await invalidate();
      toast.success(next === 1 ? 'Brand activated.' : 'Brand deactivated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status.');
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
        subtitle="Manage canonical device brands and search aliases"
        actions={
          <div className="flex items-center gap-2">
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
              <Plus size={15} /> Add Brand
            </Button>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      <TableShell>
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-5 py-3">Brand</th>
              <th className="px-4 py-3">Search Aliases</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={4} rows={6} />
            ) : brands.length === 0 ? (
              <tr>
                <td colSpan={4}>
                  <EmptyState
                    title="No brands found"
                    description="Add brands like Apple, Dell, HP, Lenovo, Asus, Acer, Samsung."
                    action={
                      <Button onClick={openCreate}>
                        <Plus size={15} /> Add Brand
                      </Button>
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
        subtitle="Manage brand name and search aliases"
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="brand-form" loading={saving} disabled={saving}>
              {editing ? 'Save changes' : 'Create Brand'}
            </Button>
          </>
        }
      >
        <form id="brand-form" onSubmit={handleSave} className="space-y-4">
          <DrawerSection title="Brand Details">
            <div className="space-y-3">
              <FormField label="Brand Name" required>
                <input
                  aria-label="Brand name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Apple"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Search Aliases (comma-separated)" hint="e.g. mac, macbook, ipad">
                <input
                  aria-label="Brand aliases"
                  value={aliasesText}
                  onChange={(e) => setAliasesText(e.target.value)}
                  placeholder="mac, macbook"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Sort Order">
                <input
                  aria-label="Brand sort order"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={inputClass}
                />
              </FormField>
            </div>
          </DrawerSection>
        </form>
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete brand?"
        message={`Delete "${deleting?.name}"? Brands linked to products cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
