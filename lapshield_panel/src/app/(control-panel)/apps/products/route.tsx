import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, Package, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  deleteProduct,
  listProducts,
  updateProductStatus,
  type AdminProduct,
} from './api/products.api';
import { ProductDrawer } from './components/ProductDrawer';

export default function ProductsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [sortBy, setSortBy] = useState('sort_order:asc,created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-products', { search: debouncedQ, statusFilter, sortBy, page, limit }],
    queryFn: () => listProducts({ search: debouncedQ, status: statusFilter, sortBy, page, limit }),
    placeholderData: keepPreviousData,
  });

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && page === 1;
    clearFilters();
    if (alreadyClear) void refetch();
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-products'] });

  const handleToggleStatus = async (p: AdminProduct) => {
    setTogglingId(p.id);
    try {
      const next = p.status === 1 ? 0 : 1;
      await updateProductStatus(p.id, next);
      invalidate();
      toast.success(next === 1 ? 'Product published.' : 'Product moved to draft.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update product status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteProduct(deleting.id);
      setDeleting(null);
      invalidate();
      toast.success('Product deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete product.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const products = data?.results || [];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <ListingHeader
        icon={<Package size={19} />}
        title="Products"
        subtitle="Manage screen guards, pricing, availability, and publish status"
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Refresh"
              aria-label="Refresh"
              onClick={handleRefresh}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 sm:h-[38px] sm:w-[38px]"
            >
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            </button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
            >
              <Plus size={15} /> Add Product
            </Button>
          </div>
        }
        searchControl={
          <div className="relative w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              type="text"
              aria-label="Search products"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search products by name or slug..."
              className="h-10 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors sm:h-[38px] sm:text-xs"
            />
          </div>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <Filter size={13} className="text-blue-300" />
              <select
                aria-label="Filter by product status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | '1' | '0');
                  setPage(1);
                }}
                className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="1">Published</option>
                <option value="0">Drafts</option>
              </select>
            </div>
            {(search || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-[34px] items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-semibold text-blue-200 hover:bg-white/20 hover:text-white transition-colors"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      <TableShell
        page={isLoading ? undefined : data?.page}
        totalPages={isLoading ? undefined : data?.total_pages}
        totalResults={isLoading ? undefined : data?.total_results}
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
                label="Product"
                field="name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="px-5"
              />
              <SortableHeader
                label="Size / Type"
                field="size"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Price"
                field="price"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Stock"
                field="is_available"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Status"
                field="status"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <TableSkeletonRows columns={6} rows={8} />
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    title="No products found"
                    description="Add your first screen guard or adjust your search filters."
                    action={
                      search || statusFilter !== 'all' ? (
                        <Button variant="outline" onClick={clearFilters}>
                          Reset Filters
                        </Button>
                      ) : (
                        <Button
                          onClick={() => {
                            setEditing(null);
                            setDrawerOpen(true);
                          }}
                        >
                          <Plus size={15} /> Add Product
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveAssetUrl(p.images?.[0]?.url)}
                        alt={p.name}
                        className="h-11 w-11 shrink-0 rounded-lg border border-border bg-white object-contain p-1"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground line-clamp-1">{p.name}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{p.size}&quot;</span> · {p.product_type || 'PRIVACY'}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-foreground">
                    ₹{Number(p.price).toFixed(2)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={p.is_available ? 'In stock' : 'Out of stock'}
                      tone={p.is_available ? 'success' : 'warning'}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <Switch
                      checked={p.status === 1}
                      disabled={togglingId === p.id}
                      onChange={() => handleToggleStatus(p)}
                      ariaLabel={`Set ${p.name} ${p.status === 1 ? 'draft' : 'published'}`}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(p);
                          setDrawerOpen(true);
                        }}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-primary transition-colors hover:bg-accent"
                        title="Edit product"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(p)}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-destructive transition-colors hover:bg-red-50"
                        title="Delete product"
                        aria-label={`Delete ${p.name}`}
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

      <ProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        product={editing}
        onSaved={invalidate}
      />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete product?"
        message={`Are you sure you want to delete "${deleting?.name}"? Existing orders will keep their snapshot.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
