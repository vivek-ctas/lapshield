import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Edit2, Filter, Package, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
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
  TableSkeleton,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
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

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-products', { search, statusFilter, sortBy, page, limit }],
    queryFn: () => listProducts({ search, status: statusFilter, sortBy, page, limit }),
  });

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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="border border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </Button>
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
        filters={
          <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Left-most: Search bar */}
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search products by name or slug..."
                className="w-full rounded-xl border border-white/20 bg-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-300/80 outline-none focus:bg-white/15 focus:border-blue-400 transition-colors"
              />
            </div>

            {/* Right-most: Status Filter + Sort + Reset */}
            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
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

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white">
                <ArrowUpDown size={13} className="text-blue-300" />
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent text-xs font-medium text-white outline-none [&>option]:bg-[#0B172A] [&>option]:text-white"
                >
                  <option value="sort_order:asc,created_at:desc">Default Order</option>
                  <option value="created_at:desc">Newest first</option>
                  <option value="price:asc">Price: Low to High</option>
                  <option value="price:desc">Price: High to Low</option>
                  <option value="name:asc">Name: A to Z</option>
                </select>
              </div>

              {(search || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setPage(1);
                  }}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-white/20 hover:text-white transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        }
      />

      {error && <Alert tone="error" message={(error as Error).message} />}

      {isLoading ? (
        <TableSkeleton />
      ) : products.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Add your first screen guard or adjust your search filters."
          action={
            search || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setEditing(null);
                  setDrawerOpen(true);
                }}
              >
                <Plus size={16} /> Add Product
              </Button>
            )
          }
        />
      ) : (
        <TableShell
          page={data?.page}
          totalPages={data?.total_pages}
          totalResults={data?.total_results}
          limit={limit}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          onPageChange={setPage}
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-border bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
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
              {products.map((p) => (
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
                    <div className="inline-flex items-center gap-2">
                      <Switch
                        checked={p.status === 1}
                        disabled={togglingId === p.id}
                        onChange={() => handleToggleStatus(p)}
                      />
                      <span className="text-xs font-medium text-muted-foreground">
                        {p.status === 1 ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(p);
                          setDrawerOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                        title="Edit"
                      >
                        <Edit2 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(p)}
                        className="rounded-lg border border-border bg-white p-1.5 text-muted-foreground hover:border-red-200 hover:bg-red-50 hover:text-destructive"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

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
