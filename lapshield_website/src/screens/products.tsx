import { useEffect, useMemo, useState } from "react";

import { Link } from "react-router-dom";
import { Search, ChevronLeft, ChevronRight, ShoppingBag, ShieldCheck } from "lucide-react";
import { mapApiProduct, Product, useBrand } from "@/data/site-data";
import { fetchWithTimeout } from "@/lib/api";
import { useCart } from "@/cart";

const SIZE_FILTERS = ["ALL", "13.3", "13.6", "14.2", "15.3", "15.4", "16"];

export default function ProductsScreen() {
  const { addToCart } = useCart();
  const BRAND = useBrand();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sizeFilter, setSizeFilter] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchWithTimeout<{ data: { products?: any[] } | any[] }>("/public/products", { cache: "no-store" }, 12000)
      .then((res) => {
        if (!active) return;
        const raw = Array.isArray(res?.data) ? res.data : res?.data?.products;
        const list = Array.isArray(raw) ? raw.map((p, idx) => mapApiProduct(p, idx)) : [];
        setProducts(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load products");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      const okSize = sizeFilter === "ALL" || p.size === sizeFilter;
      const okQuery = !q || p.name.toLowerCase().includes(q) || (p.subtitle || "").toLowerCase().includes(q) || String(p.size || "").includes(q);
      return okSize && okQuery;
    });
    if (sortBy === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "name-asc") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [products, sizeFilter, query, sortBy]);

  const perPage = 4;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  return (
    <div className="pt-28 pb-20">
      <section className="container-wide">
        <div className="grid lg:grid-cols-2 gap-10 items-center rounded-3xl border border-border bg-muted/30 p-8 lg:p-10">
          <div>
            <p className="section-label mb-3">Millimeter-exact</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground leading-tight">
              Precision Screen Guards for <span className="text-primary">Every Laptop</span>
            </h1>
            <p className="mt-5 text-muted-foreground leading-7 max-w-xl">
              Privacy, matte anti-glare, and blue-light blocking films. Factory-direct for 11-inch to 18-inch displays.
            </p>
          </div>
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-white border border-border">
            <img src={BRAND.privacyImage} alt={"Lapshield privacy screen guard"} className="absolute inset-0 h-full w-full object-contain p-4" loading="lazy" />
          </div>
        </div>

        <div className="mt-8 overflow-hidden rounded-full border border-border bg-primary/5 px-4 py-3">
          <p className="text-center text-sm text-foreground">
            Standard sizes don&apos;t fit your screen? No problem — we specialize in <span className="font-semibold text-primary">precision custom cuts</span>.
          </p>
        </div>
      </section>

      <section className="container-wide mt-10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setShowFilters((s) => !s)} className="rounded-full border border-border bg-white px-4 py-2.5 text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors">
              Filter by laptop size
            </button>
            {showFilters && SIZE_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { setSizeFilter(s); setPage(1); }}
                className={`rounded-full px-4 py-2 text-sm border transition-colors ${sizeFilter === s ? "bg-primary text-white border-primary" : "bg-white border-border text-foreground hover:border-primary/40"}`}
              >
                {s === "ALL" ? "All Sizes" : `${s}"`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search products..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                className="w-64 rounded-full border border-border bg-white pl-9 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
            </div>
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
              className="rounded-full border border-border bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="default">Sort: Default</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-white overflow-hidden animate-pulse">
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
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : paged.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-12 text-center">
            <p className="text-muted-foreground mb-5">
              Standard sizes don&apos;t fit your screen? No problem! We specialize in precision custom cuts.
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Send Sizing Inquiry
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            {paged.map((product) => (
              <article key={product.id} className="group rounded-2xl border border-border bg-white overflow-hidden hover:shadow-stripe-xl transition-shadow">
                <Link to={`/products/${product.slug}`} className="block relative aspect-[4/3] bg-muted">
                  <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-contain p-4 group-hover:scale-[1.02] transition-transform duration-300" loading="lazy" />
                  {product.ribbon && <span className="absolute top-3 left-3 rounded-full bg-white/95 border border-border px-3 py-1 text-[11px] font-medium text-foreground">{product.ribbon}</span>}
                </Link>
                <div className="p-5">
                  <Link to={`/products/${product.slug}`} className="block">
                    <h3 className="text-sm font-semibold text-foreground line-clamp-2 min-h-[40px] hover:text-primary transition-colors">{product.name}</h3>
                  </Link>
                  <p className="mt-2 text-xs text-muted-foreground line-clamp-2 min-h-[32px]">{product.subtitle}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-lg font-bold text-foreground">₹{Number(product.price).toFixed(2)}</span>
                    <button
                      onClick={() => addToCart({ id: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image, size: product.size, type: product.type })}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 transition-colors"
                    >
                      <ShoppingBag size={14} /> Add
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2.5">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40" aria-label="Previous page"><ChevronLeft size={16} /></button>
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPage(idx + 1)}
                className={`h-10 min-w-10 px-3 rounded-lg text-sm font-semibold transition-colors ${
                  safePage === idx + 1
                    ? "bg-accent text-primary border border-primary/30"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {idx + 1}
              </button>
            ))}
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40" aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}

        <div className="mt-12 rounded-2xl border border-border bg-white p-7 text-center flex flex-col items-center gap-2 shadow-sm">
          <ShieldCheck size={24} className="text-primary" />
          <p className="section-label">Our Commitment</p>
          <p className="text-base font-semibold text-foreground max-w-2xl">
            Guaranteed Unbreakable application and millimeter-exact fitment. Precision engineered, shipped with alignment tools.
          </p>
          <span className="text-xs text-muted-foreground">Lapshield Quality Promise</span>
        </div>
      </section>
    </div>
  );
}
