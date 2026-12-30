'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useBrand } from '@/components/site-settings/SiteSettingsProvider';
import { useCart } from '@/cart';
import { ProductCard } from '@/components/ui/product-card';
import { buildCatalogQueryString, fetchCatalog } from '@/services/products.service';
import type { CatalogParams, CatalogResponse, CategoryNode, FacetOption } from '@/types';

function parseCsv(val: string | null): string[] | undefined {
  if (!val) return undefined;
  const arr = val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return arr.length ? arr : undefined;
}

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
  searchable = false,
  defaultOpen = false,
}: {
  title: string;
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  defaultOpen?: boolean;
}) {
  const [filterText, setFilterText] = useState('');
  const [open, setOpen] = useState(defaultOpen || selected.length > 0);
  useEffect(() => {
    if (selected.length > 0) setOpen(true);
  }, [selected.length]);

  if (!options || options.length === 0) return null;

  const visible =
    searchable && filterText.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(filterText.trim().toLowerCase()))
      : options;

  return (
    <div className="border-b border-border/70 pb-3.5 last:border-b-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 py-1 text-left"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
          <span>{title}</span>
          {selected.length > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
              {selected.length}
            </span>
          )}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-muted-foreground transition-transform duration-200 ${
            open ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>
      {open && (
        <div className="mt-2.5">
          {searchable && options.length > 5 && (
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={`Filter ${title.toLowerCase()}...`}
              className="mb-2 w-full rounded-lg border border-border bg-muted/30 px-2.5 py-1.5 text-xs outline-none focus:border-primary/40"
            />
          )}
          <div className="space-y-1 max-h-44 overflow-y-auto pr-1.5 custom-scrollbar">
            {visible.map((opt) => {
              const checked = selected.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className={`flex items-center justify-between gap-2 text-xs rounded-md px-1.5 py-1 ${
                    opt.count === 0 && !checked
                      ? 'opacity-45 cursor-not-allowed'
                      : 'cursor-pointer hover:bg-muted/50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={opt.count === 0 && !checked}
                      onChange={() => onToggle(opt.value)}
                      className="rounded border-border text-primary focus:ring-primary/30 disabled:cursor-not-allowed"
                    />
                    <span className="truncate text-foreground">{opt.label}</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground shrink-0">({opt.count})</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsScreen({
  initialCatalog,
  initialCategories = [],
  initialParams,
  initialError = null,
}: {
  initialCatalog?: CatalogResponse | null;
  initialCategories?: CategoryNode[];
  initialParams?: CatalogParams;
  initialError?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname() || '/products';
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { addToCart } = useCart();
  const BRAND = useBrand();

  const [catalog, setCatalog] = useState<CatalogResponse | null>(initialCatalog ?? null);
  const [loading, setLoading] = useState(!initialCatalog && !initialError);
  const [error, setError] = useState<string | null>(initialError);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [expandedCatGroups, setExpandedCatGroups] = useState<Record<string, boolean>>({});
  const [priceOpen, setPriceOpen] = useState(
    Boolean(initialParams?.min_price || initialParams?.max_price),
  );

  const currentParams: CatalogParams = useMemo(() => {
    const hasSp = searchParams && Array.from(searchParams.keys()).length > 0;
    if (!hasSp && initialParams) return initialParams;
    const sp = searchParams;
    return {
      q: sp?.get('q') || undefined,
      category: sp?.get('category') || undefined,
      brand: parseCsv(sp?.get('brand') ?? null),
      device: parseCsv(sp?.get('device') ?? null),
      model_number: parseCsv(sp?.get('model_number') ?? null),
      series: parseCsv(sp?.get('series') ?? null),
      size: parseCsv(sp?.get('size') ?? null),
      year: parseCsv(sp?.get('year') ?? null),
      aspect_ratio: parseCsv(sp?.get('aspect_ratio') ?? null),
      type: parseCsv(sp?.get('type') ?? null),
      finish: parseCsv(sp?.get('finish') ?? null),
      privacy: sp?.get('privacy') || undefined,
      availability:
        sp?.get('availability') === 'in_stock' || sp?.get('availability') === 'out_of_stock'
          ? (sp.get('availability') as 'in_stock' | 'out_of_stock')
          : undefined,
      device_type: parseCsv(sp?.get('device_type') ?? null),
      min_price: sp?.get('min_price') || undefined,
      max_price: sp?.get('max_price') || undefined,
      sort: sp?.get('sort') || (sp?.get('q') ? 'relevance' : 'default'),
      page: Number(sp?.get('page')) || 1,
      limit: 12,
    };
  }, [searchParams, initialParams]);

  const [localQ, setLocalQ] = useState(currentParams.q || '');
  const [minPriceInput, setMinPriceInput] = useState(currentParams.min_price || '');
  const [maxPriceInput, setMaxPriceInput] = useState(currentParams.max_price || '');

  useEffect(() => {
    setLocalQ(currentParams.q || '');
    setMinPriceInput(currentParams.min_price || '');
    setMaxPriceInput(currentParams.max_price || '');
  }, [currentParams.q, currentParams.min_price, currentParams.max_price]);

  // Debounced price range filter (§6.3); skips push when values already match the URL.
  const priceSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const min = minPriceInput.trim();
    const max = maxPriceInput.trim();
    if (min === (currentParams.min_price || '') && max === (currentParams.max_price || '')) {
      return;
    }
    if (priceSyncTimerRef.current) clearTimeout(priceSyncTimerRef.current);
    priceSyncTimerRef.current = setTimeout(() => {
      priceSyncTimerRef.current = null;
      const live = currentParamsRef.current;
      if (min === (live.min_price || '') && max === (live.max_price || '')) return;
      // Only push if inputs still reflect the user's current draft
      if (min !== minPriceInputRef.current || max !== maxPriceInputRef.current) return;
      pushParams({
        min_price: min || undefined,
        max_price: max || undefined,
      });
    }, 400);
    return () => {
      if (priceSyncTimerRef.current) clearTimeout(priceSyncTimerRef.current);
    };
  }, [minPriceInput, maxPriceInput, currentParams.min_price, currentParams.max_price]);

  const requestSeqRef = useRef(0);

  const loadCatalog = useCallback((p: CatalogParams) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    fetchCatalog(p).then(({ catalog: next, error: err }) => {
      if (seq !== requestSeqRef.current) return;
      if (err) {
        setError(err);
      } else {
        setCatalog(next);
      }
      setLoading(false);
    });
  }, []);

  // SSR catalog (initial render and router.replace navigations) is the single source of truth
  // for URL-driven changes. Client fetch is reserved for Retry or fallback when SSR has no data,
  // avoiding double fetches and preventing SSR props from overwriting client Retry results.
  useEffect(() => {
    requestSeqRef.current += 1;
    if (initialCatalog || initialError) {
      setCatalog(initialCatalog ?? null);
      setError(initialError ?? null);
      setLoading(false);
    } else {
      loadCatalog(currentParamsRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCatalog, initialError]);

  const currentParamsRef = useRef(currentParams);
  currentParamsRef.current = currentParams;
  const minPriceInputRef = useRef(minPriceInput);
  minPriceInputRef.current = minPriceInput;
  const maxPriceInputRef = useRef(maxPriceInput);
  maxPriceInputRef.current = maxPriceInput;

  const pushParams = (patch: Partial<CatalogParams>, resetPage = true) => {
    const base = currentParamsRef.current;
    const next: CatalogParams = {
      ...base,
      ...patch,
      page: resetPage ? 1 : (patch.page ?? base.page ?? 1),
      limit: 12,
    };
    currentParamsRef.current = next;
    const qs = buildCatalogQueryString(next);
    const target = qs ? `${pathname}?${qs}` : pathname;
    startTransition(() => {
      router.replace(target, { scroll: false });
    });
  };

  const toggleMulti = (
    key:
      | 'brand'
      | 'device'
      | 'model_number'
      | 'series'
      | 'size'
      | 'year'
      | 'aspect_ratio'
      | 'type'
      | 'finish'
      | 'device_type',
    value: string,
  ) => {
    const current = currentParams[key] || [];
    const exists = current.includes(value);
    const next = exists ? current.filter((v) => v !== value) : [...current, value];
    pushParams({ [key]: next.length ? next : undefined });
  };

  const clearAllFilters = () => {
    if (priceSyncTimerRef.current) clearTimeout(priceSyncTimerRef.current);
    const resetParams: CatalogParams = { sort: 'default', page: 1, limit: 12 };
    currentParamsRef.current = resetParams;
    setLocalQ('');
    setMinPriceInput('');
    setMaxPriceInput('');
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  };

  const products = catalog?.results || [];
  const facets = catalog?.facets;
  const totalPages = catalog?.total_pages || 1;
  const safePage = catalog?.page || 1;

  const activeChips: Array<{ label: string; onRemove: () => void }> = [];
  if (currentParams.q) {
    activeChips.push({
      label: `Search: "${currentParams.q}"`,
      onRemove: () => pushParams({ q: undefined }),
    });
  }
  if (currentParams.category) {
    activeChips.push({
      label: `Category: ${currentParams.category}`,
      onRemove: () => pushParams({ category: undefined }),
    });
  }
  for (const b of currentParams.brand || []) {
    activeChips.push({ label: `Brand: ${b}`, onRemove: () => toggleMulti('brand', b) });
  }
  for (const d of currentParams.device || []) {
    activeChips.push({ label: `Device: ${d}`, onRemove: () => toggleMulti('device', d) });
  }
  for (const m of currentParams.model_number || []) {
    activeChips.push({ label: `Model: ${m}`, onRemove: () => toggleMulti('model_number', m) });
  }
  for (const s of currentParams.series || []) {
    activeChips.push({ label: `Series: ${s}`, onRemove: () => toggleMulti('series', s) });
  }
  for (const sz of currentParams.size || []) {
    activeChips.push({ label: `Size: ${sz}"`, onRemove: () => toggleMulti('size', sz) });
  }
  for (const y of currentParams.year || []) {
    activeChips.push({ label: `Year: ${y}`, onRemove: () => toggleMulti('year', y) });
  }
  for (const ar of currentParams.aspect_ratio || []) {
    activeChips.push({ label: `Ratio: ${ar}`, onRemove: () => toggleMulti('aspect_ratio', ar) });
  }
  for (const tp of currentParams.type || []) {
    activeChips.push({ label: `Type: ${tp}`, onRemove: () => toggleMulti('type', tp) });
  }
  for (const fn of currentParams.finish || []) {
    activeChips.push({ label: `Finish: ${fn}`, onRemove: () => toggleMulti('finish', fn) });
  }
  if (currentParams.privacy) {
    activeChips.push({
      label: currentParams.privacy === 'true' ? 'Privacy Filter' : 'Non-Privacy',
      onRemove: () => pushParams({ privacy: undefined }),
    });
  }
  if (currentParams.availability) {
    activeChips.push({
      label: currentParams.availability === 'in_stock' ? 'In Stock' : 'Out of Stock',
      onRemove: () => pushParams({ availability: undefined }),
    });
  }
  if (currentParams.min_price || currentParams.max_price) {
    activeChips.push({
      label: `Price: ₹${currentParams.min_price || '0'} – ₹${currentParams.max_price || '∞'}`,
      onRemove: () => pushParams({ min_price: undefined, max_price: undefined }),
    });
  }

  const filterSidebarContent = (
    <div className="space-y-3.5">
      {initialCategories.length > 0 && (
        <div className="border-b border-border/70 pb-3.5">
          <button
            type="button"
            onClick={() => setCategoriesOpen((v) => !v)}
            aria-expanded={categoriesOpen}
            className="flex w-full items-center justify-between gap-2 py-1 text-left"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              Categories
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 text-muted-foreground transition-transform duration-200 ${
                categoriesOpen ? 'rotate-180 text-primary' : ''
              }`}
            />
          </button>
          {categoriesOpen && (
            <div className="mt-2 space-y-1 max-h-64 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => pushParams({ category: undefined })}
                className={`block w-full text-left text-xs py-1.5 px-2 rounded-lg ${
                  !currentParams.category
                    ? 'bg-accent text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                }`}
              >
                All Screen Protectors
              </button>
              {initialCategories
                .flatMap((m) => m.children || [])
                .map((grp) => {
                  const subs = grp.children || [];
                  const hasActiveSub = subs.some((s) => s.slug === currentParams.category);
                  const isGroupOpen = Boolean(
                    expandedCatGroups[grp.id] ??
                    (currentParams.category === grp.slug || hasActiveSub),
                  );
                  return (
                    <div key={grp.id} className="space-y-0.5">
                      <div className="flex items-center gap-1">
                        {subs.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCatGroups((prev) => ({ ...prev, [grp.id]: !isGroupOpen }))
                            }
                            aria-label={isGroupOpen ? `Collapse ${grp.name}` : `Expand ${grp.name}`}
                            className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-primary"
                          >
                            <ChevronRight
                              size={12}
                              className={`transition-transform duration-150 ${isGroupOpen ? 'rotate-90 text-primary' : ''}`}
                            />
                          </button>
                        ) : (
                          <span className="w-5 shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={() => pushParams({ category: grp.slug })}
                          className={`flex flex-1 min-w-0 items-center justify-between text-left text-xs py-1.5 px-2 rounded-lg font-medium ${
                            currentParams.category === grp.slug
                              ? 'bg-accent text-primary font-semibold'
                              : 'text-foreground hover:bg-muted/50'
                          }`}
                        >
                          <span className="truncate">{grp.name}</span>
                          <span className="text-[11px] text-muted-foreground shrink-0 ml-1">
                            ({grp.product_count})
                          </span>
                        </button>
                      </div>
                      {isGroupOpen && subs.length > 0 && (
                        <div className="space-y-0.5 pl-6">
                          {subs.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => pushParams({ category: sub.slug })}
                              className={`flex w-full items-center justify-between text-left text-xs py-1 px-2 rounded-lg ${
                                currentParams.category === sub.slug
                                  ? 'bg-accent text-primary font-semibold'
                                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="text-[11px] shrink-0 ml-1">
                                ({sub.product_count})
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {facets && (
        <>
          <FilterGroup
            title="Brand"
            options={facets.brands}
            selected={currentParams.brand || []}
            onToggle={(v) => toggleMulti('brand', v)}
            defaultOpen
          />
          <FilterGroup
            title="Device Model"
            options={facets.devices}
            selected={currentParams.device || []}
            onToggle={(v) => toggleMulti('device', v)}
            searchable
          />
          <FilterGroup
            title="Model Number"
            options={facets.model_numbers}
            selected={currentParams.model_number || []}
            onToggle={(v) => toggleMulti('model_number', v)}
            searchable
          />
          <FilterGroup
            title="Series"
            options={facets.series}
            selected={currentParams.series || []}
            onToggle={(v) => toggleMulti('series', v)}
            searchable
          />
          <FilterGroup
            title="Screen Size"
            options={facets.sizes.map((s) => ({ ...s, label: `${s.label}"` }))}
            selected={currentParams.size || []}
            onToggle={(v) => toggleMulti('size', v)}
          />
          <FilterGroup
            title="Year"
            options={facets.years}
            selected={currentParams.year || []}
            onToggle={(v) => toggleMulti('year', v)}
          />
          <FilterGroup
            title="Aspect Ratio"
            options={facets.aspect_ratios}
            selected={currentParams.aspect_ratio || []}
            onToggle={(v) => toggleMulti('aspect_ratio', v)}
          />
          <FilterGroup
            title="Product Type"
            options={facets.types}
            selected={currentParams.type || []}
            onToggle={(v) => toggleMulti('type', v)}
          />
          <FilterGroup
            title="Finish"
            options={facets.finishes}
            selected={currentParams.finish || []}
            onToggle={(v) => toggleMulti('finish', v)}
          />
          <FilterGroup
            title="Privacy"
            options={facets.privacy}
            selected={currentParams.privacy ? [currentParams.privacy] : []}
            onToggle={(v) => pushParams({ privacy: currentParams.privacy === v ? undefined : v })}
          />
          {facets.availability && facets.availability.length > 0 && (
            <FilterGroup
              title="Availability"
              options={facets.availability}
              selected={currentParams.availability ? [currentParams.availability] : []}
              onToggle={(v) =>
                pushParams({
                  availability:
                    currentParams.availability === v
                      ? undefined
                      : (v as 'in_stock' | 'out_of_stock'),
                })
              }
            />
          )}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setPriceOpen((v) => !v)}
              aria-expanded={priceOpen}
              className="flex w-full items-center justify-between gap-2 py-1 text-left"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Price Range (₹)
              </span>
              <ChevronDown
                size={14}
                className={`shrink-0 text-muted-foreground transition-transform duration-200 ${
                  priceOpen ? 'rotate-180 text-primary' : ''
                }`}
              />
            </button>
            {priceOpen && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  aria-label="Minimum price"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                  placeholder={String(facets.price.min || 0)}
                  className="w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs outline-none focus:border-primary/40"
                />
                <span className="text-xs text-muted-foreground">–</span>
                <input
                  type="number"
                  min={0}
                  aria-label="Maximum price"
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                  placeholder={String(facets.price.max || 5000)}
                  className="w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs outline-none focus:border-primary/40"
                />
                <button
                  type="button"
                  onClick={() =>
                    pushParams({
                      min_price: minPriceInput.trim() || undefined,
                      max_price: maxPriceInput.trim() || undefined,
                    })
                  }
                  className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-white shrink-0"
                >
                  Go
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="pt-[calc(var(--header-h)+1rem)] pb-16">
      <section className="container-wide">
        <div className="grid lg:grid-cols-[1.35fr_0.65fr] gap-6 items-center rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg overflow-hidden">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300 mb-2">
              Millimeter-exact
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              Precision Screen Guards for <span className="text-blue-400">Every Laptop</span>
            </h1>
            <p className="mt-2.5 text-sm text-slate-300 leading-6 max-w-xl">
              Privacy, matte anti-glare, and blue-light blocking films. Factory-direct for 11-inch
              to 18-inch displays.
            </p>
          </div>
          <div className="hidden sm:block relative aspect-[16/9] rounded-2xl overflow-hidden bg-white/95 border border-white/15">
            {BRAND.privacyImage && (
              <img
                src={BRAND.privacyImage}
                alt="Lapshield privacy screen guard"
                className="absolute inset-0 h-full w-full object-contain p-3"
                loading="lazy"
              />
            )}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-full border border-primary/20 bg-primary/5 px-4 py-2.5">
          <p className="text-center text-xs sm:text-sm text-foreground">
            Standard sizes don&apos;t fit your screen? No problem — we specialize in{' '}
            <span className="font-semibold text-primary">precision custom cuts</span>.
          </p>
        </div>
      </section>

      <section className="container-wide mt-7">
        {/* Top toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2.5 text-sm font-medium hover:border-primary/40 hover:text-primary"
            >
              <SlidersHorizontal size={15} /> Filters
              {activeChips.length > 0 && (
                <span className="rounded-full bg-primary px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {activeChips.length}
                </span>
              )}
            </button>

            <span className="text-sm text-muted-foreground">
              {catalog ? `${catalog.total_results} product(s)` : 'Catalog'}
              {isPending ? ' · Updating...' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                pushParams({ q: localQ.trim() || undefined });
              }}
              className="relative"
            >
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                placeholder="Filter by name, model..."
                value={localQ}
                onChange={(e) => setLocalQ(e.target.value)}
                className="w-60 rounded-full border border-border bg-white pl-9 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            </form>
            <select
              aria-label="Sort products"
              value={currentParams.sort || 'default'}
              onChange={(e) => pushParams({ sort: e.target.value })}
              className="rounded-full border border-border bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/20"
            >
              {currentParams.q && <option value="relevance">Sort: Relevance</option>}
              <option value="default">Sort: Default</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>

        {/* Active filter chips & Did you mean */}
        {(activeChips.length > 0 || catalog?.did_you_mean) && (
          <div className="mb-6 space-y-2">
            {catalog?.did_you_mean && (
              <p className="text-xs text-muted-foreground">
                Showing results including suggestions for{' '}
                <button
                  type="button"
                  onClick={() => pushParams({ q: catalog.did_you_mean! })}
                  className="font-semibold text-primary underline"
                >
                  {catalog.did_you_mean}
                </button>
              </p>
            )}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                  >
                    {chip.label} <X size={12} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground underline ml-1"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid lg:grid-cols-[260px_1fr] gap-8 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block rounded-2xl border border-border bg-white p-5 sticky top-[calc(var(--header-h)+1rem)] max-h-[calc(100vh-var(--header-h)-2rem)] overflow-y-auto custom-scrollbar">
            {filterSidebarContent}
          </aside>

          {/* Product Grid */}
          <div>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-border bg-white overflow-hidden animate-pulse"
                  >
                    <div className="aspect-[4/3] bg-muted" />
                    <div className="p-5 space-y-3">
                      <div className="h-4 bg-muted rounded w-3/4" />
                      <div className="h-3 bg-muted rounded w-full" />
                      <div className="h-8 bg-muted rounded w-1/2 mt-4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-border bg-muted/30 p-12 text-center">
                <p className="text-muted-foreground mb-5">{error}</p>
                <button
                  type="button"
                  onClick={() => loadCatalog(currentParams)}
                  className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-2xl border border-border bg-muted/30 p-12 text-center">
                <p className="text-base font-semibold text-foreground mb-2">
                  No screen guards matched your selection
                </p>
                {catalog?.did_you_mean ? (
                  <p className="text-sm text-muted-foreground mb-2">
                    Did you mean{' '}
                    <button
                      type="button"
                      onClick={() => pushParams({ q: catalog.did_you_mean! })}
                      className="font-semibold text-primary underline"
                    >
                      {catalog.did_you_mean}
                    </button>
                    ?
                  </p>
                ) : null}
                {(currentParams.q || activeChips.length > 0) && (
                  <p className="text-xs text-muted-foreground mb-3">
                    {currentParams.q ? `Searched for "${currentParams.q}". ` : ''}
                    {activeChips.length > 0
                      ? `Active filters: ${activeChips.map((c) => c.label).join(', ')}`
                      : ''}
                  </p>
                )}
                <p className="text-sm text-muted-foreground mb-5">
                  Standard sizes don&apos;t fit your screen? No problem! We specialize in precision
                  custom cuts.
                </p>
                {initialCategories.flatMap((m) => m.children || []).length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                    {initialCategories
                      .flatMap((m) => m.children || [])
                      .slice(0, 6)
                      .map((grp) => (
                        <Link
                          key={grp.id}
                          href={`/products?category=${encodeURIComponent(grp.slug)}`}
                          className="inline-flex items-center rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                        >
                          {grp.name}
                        </Link>
                      ))}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {activeChips.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="inline-flex items-center rounded-full border border-border bg-white px-6 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40"
                    >
                      Clear Filters
                    </button>
                  )}
                  <Link
                    href="/contact"
                    className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
                  >
                    Send Sizing Inquiry
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={(p) =>
                      addToCart({
                        id: p.id,
                        slug: p.slug,
                        name: p.name,
                        price: p.price,
                        image: p.image,
                        size: p.size,
                        type: p.type,
                      })
                    }
                  />
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2.5">
                <button
                  onClick={() => pushParams({ page: Math.max(1, safePage - 1) }, false)}
                  disabled={safePage === 1}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => pushParams({ page: idx + 1 }, false)}
                    className={`h-10 min-w-10 px-3 rounded-lg text-sm font-semibold transition-colors ${
                      safePage === idx + 1
                        ? 'bg-accent text-primary border border-primary/30'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  onClick={() => pushParams({ page: Math.min(totalPages, safePage + 1) }, false)}
                  disabled={safePage === totalPages}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40"
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-border bg-white p-7 text-center flex flex-col items-center gap-2 shadow-sm">
          <ShieldCheck size={24} className="text-primary" />
          <p className="section-label">Our Commitment</p>
          <p className="text-base font-semibold text-foreground max-w-2xl">
            Guaranteed Unbreakable application and millimeter-exact fitment. Precision engineered,
            shipped with alignment tools.
          </p>
          <span className="text-xs text-muted-foreground">Lapshield Quality Promise</span>
        </div>
      </section>

      {/* Mobile Filter Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-[75] lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="absolute bottom-0 left-0 right-0 max-h-[85vh] rounded-t-3xl bg-white flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="font-display text-base font-bold text-foreground">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted text-muted-foreground"
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
              {filterSidebarContent}
            </div>
            <div className="border-t border-border p-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setMobileDrawerOpen(false);
                }}
                className="flex-1 rounded-full border border-border py-2.5 text-sm font-semibold text-foreground"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex-1 rounded-full bg-primary py-2.5 text-sm font-semibold text-white"
              >
                Apply Filters
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
