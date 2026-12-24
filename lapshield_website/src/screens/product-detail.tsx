import { useEffect, useState } from "react";

import { Link } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus, ShoppingBag } from "lucide-react";
import { mapApiProduct, Product, useWhatsAppUrl } from "@/data/site-data";
import { fetchWithTimeout } from "@/lib/api";
import { useCart } from "@/cart";

export default function ProductDetailScreen({ slug }: { slug: string }) {
  const { addToCart } = useCart();
  const buildWhatsAppUrl = useWhatsAppUrl();
  const [product, setProduct] = useState<Product | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [qty, setQty] = useState(1);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchWithTimeout<{ data: { product?: any } | any }>(`/public/products/${encodeURIComponent(slug)}`, { cache: "no-store" }, 12000),
      fetchWithTimeout<{ data: { products?: any[] } | any[] }>("/public/products", { cache: "no-store" }, 12000).catch(() => ({ data: [] })),
    ])
      .then(([detailRes, listRes]) => {
        if (!active) return;
        const rawProduct = detailRes?.data?.product ?? detailRes?.data;
        const rawList = Array.isArray(listRes?.data) ? listRes.data : listRes?.data?.products;
        setProduct(rawProduct ? mapApiProduct(rawProduct, 0) : null);
        setAllProducts(
          Array.isArray(rawList) ? rawList.map((p, idx) => mapApiProduct(p, idx)) : []
        );
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setProduct(null);
        setError(err instanceof Error ? err.message : "Failed to load product");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, reloadKey]);

  const perPage = 4;
  const totalPages = Math.max(1, Math.ceil(allProducts.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = allProducts.slice((safePage - 1) * perPage, safePage * perPage);

  if (loading) {
    return (
      <div className="pt-28 pb-20 container-wide animate-pulse">
        <div className="h-4 w-32 bg-muted rounded mb-8" />
        <div className="grid lg:grid-cols-2 gap-10 items-start">
          <div className="aspect-[4/3] rounded-3xl bg-muted" />
          <div className="space-y-4">
            <div className="h-4 w-28 bg-muted rounded" />
            <div className="h-10 w-3/4 bg-muted rounded" />
            <div className="h-5 w-full bg-muted rounded" />
            <div className="h-8 w-36 bg-muted rounded mt-6" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-32 pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Unable to load product</h1>
        <p className="mt-3 text-muted-foreground">{error}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white"
          >
            Retry
          </button>
          <Link to="/products" className="inline-flex rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground">
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="pt-32 pb-20 container-wide text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">Product not found</h1>
        <p className="mt-3 text-muted-foreground">The product you&apos;re looking for doesn&apos;t exist.</p>
        <Link to="/products" className="inline-flex mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white">Back to products</Link>
      </div>
    );
  }

  const handleAdd = () => {
    for (let i = 0; i < qty; i += 1) {
      addToCart({ id: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image, size: product.size, type: product.type });
    }
  };

  return (
    <div className="pt-28 pb-20">
      <div className="container-wide">
        <Link to="/products" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline mb-8">
          <ArrowLeft size={16} /> Back to products
        </Link>

        <div className="grid lg:grid-cols-2 gap-10 items-start">
          <div className="rounded-3xl border border-border bg-muted/30 p-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
              <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-contain p-6" />
            </div>
          </div>

          <div>
            <p className="section-label mb-3">{product.type || "Screen Guard"}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground leading-tight">{product.name}</h1>
            {product.subtitle && <p className="mt-4 text-base text-muted-foreground">{product.subtitle}</p>}
            <div className="mt-6 text-3xl font-bold text-primary">₹{Number(product.price).toFixed(2)}</div>

            <div className="mt-8 flex items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-border bg-white">
                <button type="button" className="p-3 hover:text-primary" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity"><Minus size={16} /></button>
                <span className="w-10 text-center text-sm font-semibold">{qty}</span>
                <button type="button" className="p-3 hover:text-primary" onClick={() => setQty((q) => q + 1)} aria-label="Increase quantity"><Plus size={16} /></button>
              </div>
              <button type="button" onClick={handleAdd} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
                <ShoppingBag size={16} /> Add to bag
              </button>
            </div>

            <a
              href={buildWhatsAppUrl(`Hi Lapshield! I want to order: ${product.name} x${qty} (₹${(product.price * qty).toFixed(2)}).`)}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-green-300 bg-green-50 px-6 py-3 text-sm font-semibold text-green-700 hover:bg-green-100 transition-colors"
            >
              Chat on WhatsApp
            </a>

            {product.fullHtml && (
              <div className="mt-8 border-t border-border pt-6">
                <h2 className="font-display text-lg font-semibold text-foreground mb-4">Product details</h2>
                <div
                  className="prose prose-sm max-w-none text-muted-foreground [&_h2]:text-foreground [&_h3]:text-foreground [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1"
                  dangerouslySetInnerHTML={{ __html: product.fullHtml }}
                />
              </div>
            )}
          </div>
        </div>

        {pagedProducts.length > 0 && (
          <div className="mt-20">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground mb-8">Complete Your Screen Setup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
              {pagedProducts.map((rp) => (
                <article key={rp.id} className="group rounded-2xl border border-border bg-white overflow-hidden hover:shadow-stripe-xl transition-shadow">
                  <Link to={`/products/${rp.slug}`} className="block relative aspect-[4/3] bg-muted">
                    <img src={rp.image} alt={rp.name} className="absolute inset-0 h-full w-full object-contain p-4" loading="lazy" />
                    {rp.ribbon && <span className="absolute top-3 left-3 rounded-full bg-white/95 border border-border px-3 py-1 text-[11px] font-medium text-foreground">{rp.ribbon}</span>}
                  </Link>
                  <div className="p-5">
                    <Link to={`/products/${rp.slug}`} className="block text-sm font-semibold text-foreground line-clamp-2 hover:text-primary">{rp.name}</Link>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-base font-bold text-foreground">₹{Number(rp.price).toFixed(2)}</span>
                      <button onClick={() => addToCart({ id: rp.id, slug: rp.slug, name: rp.name, price: rp.price, image: rp.image, size: rp.size, type: rp.type })} className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90">Add</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2.5">
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40" aria-label="Previous page"><ChevronLeft size={15} /></button>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPage(idx + 1)}
                    className={`h-9 min-w-9 px-2.5 rounded-lg text-sm font-semibold transition-colors ${
                      safePage === idx + 1 ? "text-primary bg-accent border border-primary/30" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border disabled:opacity-40 hover:border-primary/40" aria-label="Next page"><ChevronRight size={15} /></button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
