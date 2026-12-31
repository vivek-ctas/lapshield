import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { CatalogTabs } from './components/CatalogTabs';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  GripVertical,
  ImageOff,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ListingHeader,
  Select,
  SortableHeader,
  StatusBadge,
  Switch,
  TableShell,
  TableSkeletonRows,
  inputClass,
} from '@/components/ui';
import { resolveAssetUrl } from '@/utils/api';
import { apiFetch } from '@/utils/apiFetch';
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

type MiddleColKey =
  'brand' | 'category' | 'devices' | 'size' | 'product_type' | 'price' | 'is_available' | 'status';

const DEFAULT_MIDDLE_COLS: MiddleColKey[] = [
  'brand',
  'category',
  'devices',
  'size',
  'product_type',
  'price',
  'is_available',
  'status',
];

const COL_STORAGE_KEY = 'lapshield_product_cols_order';

function loadSavedColOrder(): MiddleColKey[] {
  try {
    const raw = localStorage.getItem(COL_STORAGE_KEY);
    if (!raw) return DEFAULT_MIDDLE_COLS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_MIDDLE_COLS;
    const valid = parsed.filter((k): k is MiddleColKey =>
      DEFAULT_MIDDLE_COLS.includes(k as MiddleColKey),
    );
    const missing = DEFAULT_MIDDLE_COLS.filter((k) => !valid.includes(k));
    const merged = [...valid, ...missing];
    return merged.length === DEFAULT_MIDDLE_COLS.length ? merged : DEFAULT_MIDDLE_COLS;
  } catch {
    return DEFAULT_MIDDLE_COLS;
  }
}

export default function ProductsRoute() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '1' | '0'>('all');
  const [needsDetails, setNeedsDetails] = useState(false);
  const [brandFilter, setBrandFilter] = useState(() => searchParams.get('brand') || '');
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category_id') || '');
  const [deviceTypeFilter, setDeviceTypeFilter] = useState('');
  const [productTypeFilter, setProductTypeFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'true' | 'false'>('all');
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
  const [colOrder, setColOrder] = useState<MiddleColKey[]>(loadSavedColOrder);
  const [dragCol, setDragCol] = useState<MiddleColKey | null>(null);
  const [dragOverCol, setDragOverCol] = useState<MiddleColKey | null>(null);
  const [imagePreview, setImagePreview] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);

  const handleColDrop = (targetCol: MiddleColKey) => {
    if (!dragCol || dragCol === targetCol) {
      setDragCol(null);
      setDragOverCol(null);
      return;
    }
    setColOrder((prev) => {
      const next = [...prev];
      const fromIdx = next.indexOf(dragCol);
      const toIdx = next.indexOf(targetCol);
      if (fromIdx === -1 || toIdx === -1) return prev;
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, dragCol);
      try {
        localStorage.setItem(COL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    setDragCol(null);
    setDragOverCol(null);
  };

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
      {
        search: debouncedQ,
        statusFilter,
        needsDetails,
        brandFilter,
        categoryFilter,
        deviceTypeFilter,
        productTypeFilter,
        stockFilter,
        sortBy,
        page,
        limit,
      },
    ],
    queryFn: () =>
      listProducts({
        search: debouncedQ,
        status: statusFilter,
        needs_details: needsDetails,
        brand: brandFilter || undefined,
        category_id: categoryFilter || undefined,
        device_type: deviceTypeFilter || undefined,
        product_type: productTypeFilter || undefined,
        is_available: stockFilter !== 'all' ? stockFilter : undefined,
        sortBy,
        page,
        limit,
      }),
    placeholderData: keepPreviousData,
  });

  const brandsQuery = useQuery({
    queryKey: ['admin-brands-filter-options'],
    queryFn: async () => {
      const res = await apiFetch<{ data: { results?: Array<{ id: string; name: string }> } }>(
        '/brands?limit=100&sortBy=name:asc',
      );
      return res.data.results || [];
    },
    staleTime: 60_000,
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
    setBrandFilter('');
    setCategoryFilter('');
    setDeviceTypeFilter('');
    setProductTypeFilter('');
    setStockFilter('all');
    setPage(1);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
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
    const alreadyClear =
      !search &&
      statusFilter === 'all' &&
      !needsDetails &&
      !brandFilter &&
      !categoryFilter &&
      !deviceTypeFilter &&
      !productTypeFilter &&
      stockFilter === 'all' &&
      page === 1;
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
            <Select
              variant="toolbar"
              ariaLabel="Filter by brand"
              icon={<Filter size={13} className="text-blue-300" />}
              value={brandFilter}
              onChange={(val) => {
                setBrandFilter(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Brands' },
                ...(brandsQuery.data || []).map((b) => ({
                  value: b.name,
                  label: b.name,
                })),
              ]}
            />
            <Select
              variant="toolbar"
              ariaLabel="Filter by category"
              className="max-w-[175px]"
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Categories' },
                ...(categoriesQuery.data || []).map((c) => ({
                  value: c.id,
                  label: c.name,
                })),
              ]}
            />
            <Select
              variant="toolbar"
              ariaLabel="Filter by device type"
              value={deviceTypeFilter}
              onChange={(val) => {
                setDeviceTypeFilter(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Devices' },
                { value: 'laptop', label: 'Laptop' },
                { value: 'tablet', label: 'Tablet' },
                { value: 'mobile', label: 'Mobile' },
              ]}
            />
            <Select
              variant="toolbar"
              ariaLabel="Filter by protection type"
              value={productTypeFilter}
              onChange={(val) => {
                setProductTypeFilter(val);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Types' },
                { value: 'PRIVACY', label: 'PRIVACY' },
                { value: 'SCREEN_PROTECTOR', label: 'SCREEN PROTECTOR' },
                { value: 'MATTE', label: 'MATTE' },
                { value: 'GLOSSY', label: 'GLOSSY' },
                { value: 'BLUE_LIGHT', label: 'BLUE LIGHT' },
                { value: 'CLEAR', label: 'CLEAR' },
              ]}
            />
            <Select
              variant="toolbar"
              ariaLabel="Filter by stock availability"
              value={stockFilter}
              onChange={(val) => {
                setStockFilter(val as 'all' | 'true' | 'false');
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Stock' },
                { value: 'true', label: 'In Stock' },
                { value: 'false', label: 'Out of Stock' },
              ]}
            />
            <Select
              variant="toolbar"
              ariaLabel="Filter by product status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as 'all' | '1' | '0');
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: '1', label: 'Published' },
                { value: '0', label: 'Drafts' },
              ]}
            />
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
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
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
          <thead className="sticky top-0 z-20 border-b border-border bg-slate-100 text-[13px] font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <SortableHeader
                label="Product"
                field="name"
                sortBy={sortBy}
                onSort={(next) => {
                  setSortBy(next);
                  setPage(1);
                }}
                className="sticky left-0 z-30 bg-slate-100 px-5 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]"
              />
              {colOrder.map((col) => {
                const dragProps = {
                  draggable: true,
                  onDragStart: () => setDragCol(col),
                  onDragOver: (e: React.DragEvent) => {
                    e.preventDefault();
                    if (dragCol && dragCol !== col) setDragOverCol(col);
                  },
                  onDrop: (e: React.DragEvent) => {
                    e.preventDefault();
                    handleColDrop(col);
                  },
                  onDragEnd: () => {
                    setDragCol(null);
                    setDragOverCol(null);
                  },
                };
                const dragHighlight = dragOverCol === col ? 'bg-blue-50/80' : '';
                const handleSort = (next: string) => {
                  setSortBy(next);
                  setPage(1);
                };
                switch (col) {
                  case 'brand':
                    return (
                      <SortableHeader
                        key={col}
                        label="Brand"
                        field="brand"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                  case 'category':
                    return (
                      <th
                        key={col}
                        className={`px-4 py-3.5 cursor-grab active:cursor-grabbing select-none ${dragHighlight}`}
                        {...dragProps}
                      >
                        <span className="inline-flex items-center gap-1">
                          <GripVertical
                            size={13}
                            className="shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          Category
                        </span>
                      </th>
                    );
                  case 'devices':
                    return (
                      <th
                        key={col}
                        className={`px-4 py-3.5 cursor-grab active:cursor-grabbing select-none ${dragHighlight}`}
                        {...dragProps}
                      >
                        <span className="inline-flex items-center gap-1">
                          <GripVertical
                            size={13}
                            className="shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          Devices
                        </span>
                      </th>
                    );
                  case 'size':
                    return (
                      <SortableHeader
                        key={col}
                        label="Size"
                        field="size"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                  case 'product_type':
                    return (
                      <SortableHeader
                        key={col}
                        label="Type"
                        field="product_type"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                  case 'price':
                    return (
                      <SortableHeader
                        key={col}
                        label="Price"
                        field="price"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                  case 'is_available':
                    return (
                      <SortableHeader
                        key={col}
                        label="Stock"
                        field="is_available"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                  case 'status':
                    return (
                      <SortableHeader
                        key={col}
                        label="Status"
                        field="status"
                        sortBy={sortBy}
                        onSort={handleSort}
                        className={`cursor-grab active:cursor-grabbing ${dragHighlight}`}
                        {...dragProps}
                      />
                    );
                }
              })}
              <th className="sticky right-0 z-30 bg-slate-100 px-5 py-3.5 text-right shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)]">
                Actions
              </th>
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
                const productImgs = (p.images || [])
                  .map((img) => resolveAssetUrl(img.url))
                  .filter(Boolean);

                const renderMiddleCell = (col: MiddleColKey) => {
                  switch (col) {
                    case 'brand':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs whitespace-nowrap"
                          title={p.brand || 'Needs details'}
                        >
                          {p.brand ? (
                            <span className="inline-block max-w-[140px] truncate font-medium text-foreground">
                              {p.brand}
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">Needs details</span>
                          )}
                        </td>
                      );
                    case 'category':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs whitespace-nowrap"
                          title={cats.map((c) => c.name).join(', ') || undefined}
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
                      );
                    case 'devices':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs whitespace-nowrap"
                          title={
                            linkedDevs.length > 0
                              ? linkedDevs
                                  .map((d) => `${d.device_name} (${d.model_number})`)
                                  .join(', ')
                              : p.device_name || undefined
                          }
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
                            <span className="inline-block max-w-[150px] truncate text-muted-foreground">
                              {p.device_name ||
                                (p.device_type
                                  ? p.device_type.charAt(0).toUpperCase() + p.device_type.slice(1)
                                  : '—')}
                            </span>
                          )}
                        </td>
                      );
                    case 'size':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs font-medium text-foreground whitespace-nowrap"
                          title={p.size ? `${p.size}"` : undefined}
                        >
                          {p.size}&quot;
                        </td>
                      );
                    case 'product_type':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap"
                          title={p.product_type || 'PRIVACY'}
                        >
                          {p.product_type || 'PRIVACY'}
                        </td>
                      );
                    case 'price':
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 text-xs font-semibold text-foreground whitespace-nowrap"
                        >
                          <div>₹{Number(p.price).toFixed(2)}</div>
                          {p.compare_at_price != null && p.compare_at_price > p.price && (
                            <div className="text-[11px] font-normal text-muted-foreground line-through">
                              ₹{Number(p.compare_at_price).toFixed(0)}
                            </div>
                          )}
                        </td>
                      );
                    case 'is_available':
                      return (
                        <td key={col} className="px-4 py-2.5 whitespace-nowrap">
                          <StatusBadge
                            label={p.is_available ? 'In stock' : 'Out of stock'}
                            tone={p.is_available ? 'success' : 'warning'}
                          />
                        </td>
                      );
                    case 'status':
                      return (
                        <td key={col} className="px-4 py-2.5 whitespace-nowrap">
                          <Switch
                            checked={p.status === 1}
                            disabled={togglingId === p.id}
                            onChange={() => handleToggleStatus(p)}
                            ariaLabel={`Set ${p.name} ${p.status === 1 ? 'draft' : 'published'}`}
                          />
                        </td>
                      );
                  }
                };

                return (
                  <tr key={p.id} className="group hover:bg-blue-50/40 transition-colors">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-[#f4f8ff] px-5 py-2.5 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (productImgs.length > 0) {
                                setImagePreview({
                                  images: productImgs,
                                  index: 0,
                                  title: p.name,
                                });
                              }
                            }}
                            disabled={productImgs.length === 0}
                            title={
                              productImgs.length > 0
                                ? `${productImgs.length} ${productImgs.length === 1 ? 'image' : 'images'} — click to preview`
                                : 'No image'
                            }
                            className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-white p-1 overflow-hidden ${
                              productImgs.length > 0
                                ? 'cursor-zoom-in hover:border-primary/60 transition-colors'
                                : 'cursor-default bg-slate-50'
                            }`}
                          >
                            {productImgs.length > 0 ? (
                              <img
                                src={productImgs[0]}
                                alt={p.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <ImageOff size={15} className="text-slate-300" aria-hidden="true" />
                            )}
                          </button>
                          {productImgs.length > 1 && (
                            <span
                              className="pointer-events-none absolute -bottom-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0B172A] px-1 text-[9px] font-bold text-white shadow-sm ring-1 ring-white"
                              aria-hidden="true"
                            >
                              {productImgs.length}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-xs font-semibold text-foreground line-clamp-1 max-w-[220px]"
                          title={p.name}
                        >
                          {p.name}
                        </p>
                      </div>
                    </td>
                    {colOrder.map(renderMiddleCell)}
                    <td className="sticky right-0 z-10 bg-white group-hover:bg-[#f4f8ff] px-5 py-3.5 text-right shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)] transition-colors">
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

      {imagePreview && imagePreview.images.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(13,27,42,0.45)] p-4 backdrop-blur-[2px] transition-opacity duration-200"
          onClick={() => setImagePreview(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Preview images for ${imagePreview.title}`}
        >
          <div
            className="relative flex max-h-[90vh] max-w-3xl w-full flex-col items-center justify-center rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between gap-4 border-b border-border pb-2.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-foreground">
                  {imagePreview.title}
                </h3>
                {imagePreview.images.length > 1 && (
                  <p className="text-xs text-muted-foreground">
                    Image {imagePreview.index + 1} of {imagePreview.images.length}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-foreground transition-colors"
                aria-label="Close image preview"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-xl bg-slate-50 min-h-[320px] max-h-[70vh]">
              {imagePreview.images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setImagePreview((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.images.length) % prev.images.length,
                          }
                        : null,
                    )
                  }
                  className="absolute left-3 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-white/90 text-foreground shadow-sm hover:bg-white transition-colors"
                  aria-label="Previous image"
                >
                  <ChevronLeft size={18} />
                </button>
              )}

              <img
                src={imagePreview.images[imagePreview.index]}
                alt={`${imagePreview.title} (${imagePreview.index + 1})`}
                className="max-h-[68vh] max-w-full object-contain p-4"
              />

              {imagePreview.images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setImagePreview((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index + 1) % prev.images.length,
                          }
                        : null,
                    )
                  }
                  className="absolute right-3 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-white/90 text-foreground shadow-sm hover:bg-white transition-colors"
                  aria-label="Next image"
                >
                  <ChevronRight size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
