import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { CatalogTabs } from './components/CatalogTabs';
import {
  Download,
  Eye,
  Filter,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ListingHeader,
  SortableHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { useToast } from '@/contexts/ToastContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  deleteProduct,
  downloadProductsCsv,
  importProductsCsv,
  listAdminCategories,
  listAdminDevices,
  listProducts,
  updateProductStatus,
  type AdminCategoryOption,
  type AdminDeviceOption,
  type AdminProduct,
} from './api/products.api';
import { ProductDrawer } from './components/ProductDrawer';

export default function ProductsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [needsDetails, setNeedsDetails] = useState(false);
  const [sortBy, setSortBy] = useState('created_at:desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'view' | 'edit'>('view');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminProduct | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importPreview, setImportPreview] = useState<Array<{
    row: number;
    slug: string;
    name: string;
    status: string;
    error?: string;
  }> | null>(null);
  const [importing, setImporting] = useState(false);
  const [csvError, setCsvError] = useState('');

  const openCsvImport = () => {
    setCsvError('');
    setImportOpen(true);
  };

  const closeCsvImport = () => {
    if (importing) return;
    setCsvError('');
    setImportOpen(false);
  };

  const debouncedQ = useDebouncedValue(search.trim(), 300);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'admin-products',
      { search: debouncedQ, statusFilter, needsDetails, sortBy, page, limit },
    ],
    queryFn: () =>
      listProducts({
        search: debouncedQ,
        status: statusFilter,
        needs_details: needsDetails,
        sortBy,
        page,
        limit,
      }),
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: listAdminCategories,
  });
  const devicesQuery = useQuery({
    queryKey: ['admin-devices-for-product'],
    queryFn: listAdminDevices,
  });

  const catById = useMemo(() => {
    const map = new Map<string, AdminCategoryOption>();
    for (const c of categoriesQuery.data || []) map.set(c.id, c);
    return map;
  }, [categoriesQuery.data]);

  const devicesByProductId = useMemo(() => {
    const map = new Map<string, AdminDeviceOption[]>();
    for (const d of devicesQuery.data || []) {
      for (const pid of d.compatible_product_ids || []) {
        const arr = map.get(pid) || [];
        arr.push(d);
        map.set(pid, arr);
      }
    }
    return map;
  }, [devicesQuery.data]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setNeedsDetails(false);
    setPage(1);
  };

  const handleDownloadDemoCsv = () => {
    const demoCsv = [
      'slug,name,subtitle,ribbon,price,compare_at_price,size,screen_size,device_type,brand,device_name,series,model_numbers,model_years,aspect_ratio,product_type,finish,is_available,track_stock,stock_quantity,status,category_overrides,description,features,specs,search_keywords,meta_title,meta_description,images',
      '"13-3-inch-laptop-privacy-screen-filter","13.3 inch Laptop Privacy Screen Filter","30° Anti-Spy & Matte Anti-Glare Guard","Best Seller",1299,1799,13.3,13.3,laptop,Apple,"MacBook Pro 13","MacBook Pro","A2338|A2289","2020|2022",16:10,PRIVACY,Matte,true,false,,1,"","Precision laser-cut 13.3-inch privacy screen filter with matte anti-glare finish.","30° Anti-Spy Privacy|Matte Anti-Glare|Bubble-Free Silicone Grip|Scratch-Resistant Hard Coat|Reusable & Washable","Material:Premium PET|Thickness:0.4mm|Viewing Angle:±30° Privacy|Finish:Matte Anti-Glare","macbook pro 13 privacy|a2338 privacy screen|13.3 inch anti spy filter","13.3 inch MacBook Pro Privacy Screen Filter | LapShield","Buy 13.3 inch MacBook Pro privacy screen filter with 30° anti-spy and matte anti-glare protection.","/assets/products/14-inch-privacy-screen.webp|/assets/products/16-inch-privacy-screen.webp"',
      '"custom-new-product-slug","15.6 inch Laptop Privacy Screen Filter","Custom subtitle for a new product","New",1499,1999,15.6,15.6,laptop,HP,"HP Pavilion 15","Pavilion","15-eg2000|15-eh2000","2022|2023",16:9,PRIVACY,Matte,true,false,,1,"","Add product description here. Use a new slug to create a new product.","Feature one|Feature two|Feature three","Material:Premium PET|Finish:Matte","hp pavilion 15 privacy|15.6 inch privacy screen","15.6 inch HP Privacy Screen | LapShield","Custom meta description for the new product.","/assets/products/15-inch-privacy-screen.webp"',
    ].join('\n');
    const blob = new Blob([demoCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lapshield-products-demo.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePreviewCsv = async () => {
    setCsvError('');
    if (!csvText.trim()) {
      setCsvError('Paste CSV content or choose a CSV file before previewing.');
      return;
    }
    setImporting(true);
    try {
      const res = await importProductsCsv(csvText, true);
      setImportPreview(res.preview);
      setCsvError('');
    } catch (err: any) {
      setCsvError(err?.message || 'Failed to preview CSV.');
    } finally {
      setImporting(false);
    }
  };

  const handleApplyCsv = async () => {
    setCsvError('');
    if (!csvText.trim()) {
      setCsvError('Paste CSV content or choose a CSV file before applying import.');
      return;
    }
    setImporting(true);
    try {
      const res = await importProductsCsv(csvText, false);
      toast.success(`Imported ${res.updated} product(s).`);
      setImportOpen(false);
      setCsvText('');
      setImportPreview(null);
      setCsvError('');
      invalidate();
    } catch (err: any) {
      setCsvError(err?.message || 'Failed to import CSV.');
    } finally {
      setImporting(false);
    }
  };

  const handleRefresh = () => {
    const alreadyClear = !search && statusFilter === 'all' && !needsDetails && page === 1;
    clearFilters();
    if (alreadyClear) void refetch();
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-products'] });

  const handleToggleStatus = (p: AdminProduct) => {
    setStatusTarget(p);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === 1 ? 0 : 1;
    setTogglingId(statusTarget.id);
    try {
      await updateProductStatus(statusTarget.id, next);
      setStatusTarget(null);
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
        subtitle="Manage screen guards & pricing"
        tabs={<CatalogTabs active="products" />}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void downloadProductsCsv()}>
              <Download size={14} /> Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setImportPreview(null);
                openCsvImport();
              }}
            >
              <Upload size={14} /> Import CSV
            </Button>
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
            <button
              type="button"
              onClick={() => {
                setNeedsDetails((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                needsDetails
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              Needs Details
              {data?.needsDetailsCount !== undefined && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-bold">
                  {data.needsDetailsCount}
                </span>
              )}
            </button>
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
                label="Brand"
                field="brand"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Devices</th>
              <SortableHeader
                label="Size"
                field="size"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
              />
              <SortableHeader
                label="Type"
                field="product_type"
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
              <TableSkeletonRows columns={10} rows={8} />
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={10}>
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
              products.map((p) => {
                const cats = (p.category_ids || [])
                  .map((id) => catById.get(id))
                  .filter((c): c is AdminCategoryOption => Boolean(c))
                  .sort((a, b) => b.level - a.level);
                const leafCats = cats.filter((c) => c.level === 2);
                const displayCats = leafCats.length > 0 ? leafCats : cats;
                const linkedDevs = devicesByProductId.get(p.id) || [];
                return (
                  <tr key={p.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveAssetUrl(p.images?.[0]?.url)}
                          alt={p.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1"
                        />
                        <p className="text-xs font-semibold text-foreground line-clamp-1 max-w-[220px]">
                          {p.name}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                      {p.brand ? (
                        <span className="font-medium text-foreground">{p.brand}</span>
                      ) : (
                        <span className="text-amber-600 font-medium">Needs details</span>
                      )}
                    </td>
                    <td
                      className="px-4 py-2.5 text-xs whitespace-nowrap"
                      title={cats.map((c) => c.name).join(', ')}
                    >
                      {displayCats.length > 0 ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="inline-block max-w-[150px] truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-foreground">
                            {displayCats[0]!.name}
                          </span>
                          {displayCats.length > 1 && (
                            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                              +{displayCats.length - 1}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td
                      className="px-4 py-2.5 text-xs whitespace-nowrap"
                      title={linkedDevs
                        .map((d) => `${d.device_name} (${d.model_number})`)
                        .join(', ')}
                    >
                      {linkedDevs.length > 0 ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="inline-block max-w-[150px] truncate text-foreground font-medium">
                            {linkedDevs[0]!.device_name}
                          </span>
                          {linkedDevs.length > 1 && (
                            <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              +{linkedDevs.length - 1}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          {p.device_name ||
                            (p.device_type
                              ? p.device_type.charAt(0).toUpperCase() + p.device_type.slice(1)
                              : '—')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-foreground whitespace-nowrap">
                      {p.size}&quot;
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      {p.product_type || 'PRIVACY'}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-foreground whitespace-nowrap">
                      ₹{Number(p.price).toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <StatusBadge
                        label={p.is_available ? 'In stock' : 'Out of stock'}
                        tone={p.is_available ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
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
                            setDrawerTab('view');
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-transparent bg-transparent text-slate-600 transition-colors hover:bg-slate-100 hover:text-primary"
                          title="View product"
                          aria-label={`View ${p.name}`}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setDrawerTab('edit');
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
                );
              })
            )}
          </tbody>
        </table>
      </TableShell>

      <ProductDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        product={editing}
        initialTab={drawerTab}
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

      <ConfirmDialog
        open={!!statusTarget}
        onClose={() => {
          if (togglingId === null) setStatusTarget(null);
        }}
        onConfirm={() => void handleConfirmStatus()}
        loading={togglingId !== null}
        title={statusTarget?.status === 1 ? 'Move Product to Draft' : 'Publish Product'}
        message={
          statusTarget
            ? statusTarget.status === 1
              ? `Move "${statusTarget.name}" to draft? This product will be hidden from the website.`
              : `Publish "${statusTarget.name}"? This product will be visible on the website (if its brand and category are active).`
            : ''
        }
        confirmLabel={statusTarget?.status === 1 ? 'Move to Draft' : 'Publish'}
        danger={statusTarget?.status === 1}
      />

      <Drawer
        open={importOpen}
        onClose={closeCsvImport}
        title="Bulk Import Products CSV"
        subtitle="Download demo CSV or export existing products, edit fields, then preview & apply"
        footer={
          <>
            <Button variant="outline" onClick={closeCsvImport} disabled={importing}>
              Close
            </Button>
            <Button variant="outline" onClick={handlePreviewCsv} loading={importing}>
              Preview Dry-Run
            </Button>
            <Button
              onClick={handleApplyCsv}
              loading={importing}
              disabled={!importPreview || importPreview.every((r) => r.status === 'error')}
            >
              Apply Import
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-slate-50/80 p-3.5">
            <div className="text-xs text-muted-foreground leading-5">
              <p className="font-semibold text-foreground">Need a template?</p>
              <p>
                Download the demo CSV to create or update products. Leave{' '}
                <code className="font-mono text-primary">slug</code> matching an existing product to
                update it, or use a new slug to create one. Separate multi-values with{' '}
                <code className="font-mono">|</code>.
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={handleDownloadDemoCsv}>
              <Download size={14} /> Download Demo CSV
            </Button>
          </div>

          <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-white p-4 text-center cursor-pointer hover:border-primary/50 hover:bg-slate-50/50 transition-colors">
            <Upload size={18} className="text-primary" />
            <span className="text-xs font-semibold text-foreground">
              Choose a CSV file to upload
            </span>
            <span className="text-[11px] text-muted-foreground">
              Accepts <code className="font-mono">.csv</code> files or paste CSV text below
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => {
                  setCsvText(txt);
                  setImportPreview(null);
                  setCsvError('');
                });
              }}
              className="sr-only"
            />
          </label>
          <textarea
            rows={8}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setImportPreview(null);
              if (csvError) setCsvError('');
            }}
            aria-label="CSV content"
            aria-invalid={!!csvError || undefined}
            placeholder="Paste exported CSV content here..."
            className={`${inputClass} font-mono text-xs ${csvError ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : ''}`}
          />
          {csvError && <p className="text-xs text-destructive">{csvError}</p>}
          {importPreview && (
            <div className="rounded-xl border border-border bg-white p-3 max-h-60 overflow-y-auto space-y-1.5 text-xs">
              {importPreview.map((r) => (
                <div
                  key={r.row}
                  className="flex items-center justify-between gap-2 border-b border-border/50 pb-1"
                >
                  <span className="font-mono truncate">
                    Row {r.row}: {r.slug}
                  </span>
                  <span
                    className={
                      r.status === 'error'
                        ? 'text-destructive font-semibold'
                        : r.status === 'create'
                          ? 'text-primary font-semibold'
                          : 'text-emerald-600 font-semibold'
                    }
                  >
                    {r.error || (r.status === 'create' ? 'Ready (Create)' : 'Ready (Update)')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
