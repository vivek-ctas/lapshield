'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Laptop,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { useCart } from '@/cart';
import { useProductDetail } from '@/hooks/use-products';
import { useWhatsAppUrl } from '@/components/site-settings/SiteSettingsProvider';
import { apiFetch } from '@/lib/api';
import FaqSection from '@/components/ui/faq-section';
import { ProductCard } from '@/components/ui/product-card';
import { PageSection, SectionHeader } from '@/components/ui/section';
import type { ApiEnvelope, Product } from '@/types';
import { mapApiProduct } from '@/services/products.service';

interface DeviceCheckMatch {
  id: string;
  brand: string;
  device_name: string;
  series?: string;
  model_number: string;
  model_years: number[];
  screen_size: number;
  aspect_ratio?: string;
}

/** Hover zoom is desktop-only (touch devices can fire mouseenter without mouseleave). */
function isDesktopHoverZoom(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)').matches
  );
}

const PDP_FAQS = [
  {
    q: 'Will this leave bubbles or adhesive residue?',
    a: 'No. Lapshield uses an optical-grade silicone adhesive layer that self-expels air during installation and peels off cleanly without leaving any residue.',
  },
  {
    q: 'Does it affect touchscreen or display sharpness?',
    a: 'All Lapshield guards maintain 99%+ optical clarity (or crisp anti-glare diffusion on Matte) and preserve full touch and stylus responsiveness.',
  },
  {
    q: 'What if my laptop size or model number is slightly different?',
    a: 'Use the compatibility checker above or message us on WhatsApp with your laptop model number — we custom laser-cut any size from 11" to 18" at no extra delay.',
  },
];

export default function ProductDetailScreen({
  slug,
  initialProduct = null,
  initialSimilarProducts,
}: {
  slug: string;
  initialProduct?: Product | null;
  initialSimilarProducts?: Product[];
}) {
  const { product, similarProducts, loading, error } = useProductDetail(
    slug,
    initialProduct,
    initialSimilarProducts,
  );
  const { addToCart } = useCart();
  const buildWhatsAppUrl = useWhatsAppUrl();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [qty, setQty] = useState(1);
  const [compatQuery, setCompatQuery] = useState('');
  const [compatLoading, setCompatLoading] = useState(false);
  const [compatResult, setCompatResult] = useState<{
    checked: boolean;
    matched: boolean;
    compatibleWithProduct: boolean;
    devices: DeviceCheckMatch[];
    products: Product[];
  } | null>(null);

  if (loading && !product) {
    return (
      <div className="pt-[calc(var(--header-h)+1.25rem)] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-12 items-start animate-pulse">
          <div className="rounded-3xl bg-white border border-border p-4 shadow-sm">
            <div className="aspect-[16/11] rounded-2xl bg-slate-200/70" />
          </div>
          <div className="space-y-4 py-4">
            <div className="h-4 w-32 bg-slate-200/70 rounded" />
            <div className="h-9 w-3/4 bg-slate-200/70 rounded" />
            <div className="h-10 w-40 bg-slate-200/70 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="pt-[calc(var(--header-h)+2rem)] max-w-3xl mx-auto px-4 pb-20 text-center space-y-4">
        <h1 className="text-3xl font-extrabold text-foreground">
          {error ? 'Could not load product' : 'Product not found'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {error || 'This screen guard may have moved or is no longer available.'}
        </p>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} /> Back to All Products
        </Link>
      </div>
    );
  }

  const galleryImages =
    product.images && product.images.length > 0
      ? product.images
      : product.image
        ? [{ url: product.image, alt: product.name }]
        : [];
  const activeImg = galleryImages[selectedImageIdx] || galleryImages[0];

  // API returns specs as [{ label, value }]; tolerate legacy record shape too.
  const specEntries: Array<{ label: string; value: string }> = Array.isArray(product.specs)
    ? (product.specs as unknown as Array<{ label: string; value: string }>)
    : product.specs
      ? Object.entries(product.specs as Record<string, string>).map(([label, value]) => ({
          label,
          value,
        }))
      : [];
  const featureList = (product.features || []).filter((f) => f && f.trim());

  const handleCheckCompatibility = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = compatQuery.trim();
    if (q.length < 2) return;
    setCompatLoading(true);
    try {
      const { data } = await apiFetch<
        ApiEnvelope<{
          matched: boolean;
          compatible_with_product: boolean;
          devices: DeviceCheckMatch[];
          products: any[];
        }>
      >(
        `/public/devices/check?q=${encodeURIComponent(q)}&product_id=${encodeURIComponent(
          String(product.id),
        )}`,
      );
      if (data?.data) {
        setCompatResult({
          checked: true,
          matched: data.data.matched,
          compatibleWithProduct: data.data.compatible_with_product,
          devices: data.data.devices || [],
          products: (data.data.products || []).map((p, idx) => mapApiProduct(p, idx)),
        });
      }
    } finally {
      setCompatLoading(false);
    }
  };

  const discountPercent =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round(((product.compare_at_price - product.price) / product.compare_at_price) * 100)
      : 0;

  return (
    <div className="pt-[calc(var(--header-h)+1.25rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 space-y-6">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link href="/" className="hover:text-primary transition-colors">
            Home
          </Link>
          <ChevronRight size={13} />
          <Link href="/products" className="hover:text-primary transition-colors">
            Products
          </Link>
          {product.brand && (
            <>
              <ChevronRight size={13} />
              <Link
                href={`/products?brand=${encodeURIComponent(product.brand)}`}
                className="hover:text-primary transition-colors"
              >
                {product.brand}
              </Link>
            </>
          )}
          <ChevronRight size={13} />
          <span className="font-semibold text-foreground truncate max-w-[260px] sm:max-w-none">
            {product.name}
          </span>
        </nav>

        {/* Hero Product Grid */}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
          <div className="space-y-3 lg:sticky lg:top-[calc(var(--header-h)+1rem)]">
            <div className="relative rounded-3xl bg-white border border-border p-4 shadow-sm">
              <div
                className={`relative aspect-[16/11] rounded-2xl overflow-hidden bg-slate-50/80 flex items-center justify-center ${
                  activeImg?.url ? 'lg:cursor-zoom-in' : ''
                }`}
                onMouseEnter={() => {
                  if (activeImg?.url && isDesktopHoverZoom()) setZoomActive(true);
                }}
                onMouseLeave={() => setZoomActive(false)}
                onMouseMove={(e) => {
                  if (!activeImg?.url || !isDesktopHoverZoom()) {
                    setZoomActive(false);
                    return;
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(
                    0,
                    Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
                  );
                  const y = Math.max(
                    0,
                    Math.min(100, ((e.clientY - rect.top) / rect.height) * 100),
                  );
                  setZoomPos({ x, y });
                }}
              >
                {activeImg?.url ? (
                  <img
                    src={activeImg.url}
                    alt={activeImg.alt || product.name}
                    style={
                      zoomActive
                        ? {
                            transform: 'scale(2.25)',
                            transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                          }
                        : undefined
                    }
                    className={`w-full h-full object-contain p-3 select-none transition-transform duration-150 ease-out ${
                      zoomActive ? 'lg:bg-white' : ''
                    }`}
                  />
                ) : (
                  <ShieldCheck size={48} className="text-muted-foreground/40" />
                )}
                {product.ribbon && !zoomActive && (
                  <span className="absolute top-3 left-3 rounded-full bg-white/95 border border-border px-3 py-1 text-[11px] font-bold text-primary shadow-sm">
                    {product.ribbon}
                  </span>
                )}
                {activeImg?.url && (
                  <span className="hidden lg:inline-flex items-center gap-1 absolute bottom-3 left-3 rounded-lg bg-white/90 border border-border px-2.5 py-1 text-[11px] font-medium text-slate-600 shadow-sm pointer-events-none">
                    <ZoomIn size={12} /> {zoomActive ? 'Move cursor to inspect' : 'Hover to zoom'}
                  </span>
                )}
                {product.size && !zoomActive && (
                  <span className="absolute bottom-3 right-3 rounded-lg bg-[#0B172A]/85 px-2.5 py-1 text-xs font-bold text-white">
                    {product.size}&quot;
                  </span>
                )}
              </div>
            </div>

            {galleryImages.length > 1 && (
              <div className="flex flex-wrap gap-2.5">
                {galleryImages.map((img, idx) => (
                  <button
                    key={`${img.url}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedImageIdx(idx);
                      setZoomActive(false);
                    }}
                    className={`h-16 w-20 rounded-xl border overflow-hidden bg-white p-1 transition-all ${
                      idx === selectedImageIdx
                        ? 'border-primary ring-2 ring-primary/20'
                        : 'border-border hover:border-primary/40'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.alt || `${product.name} view ${idx + 1}`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {product.brand && (
                <span className="inline-flex rounded-full bg-[#0B172A] px-3 py-1 text-[11px] font-bold text-white">
                  {product.brand}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                  product.is_available === false
                    ? 'bg-red-50 text-red-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {product.is_available === false ? 'Out of Stock' : 'In Stock — Ready to Ship'}
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
                {product.name}
              </h1>
              {product.subtitle && (
                <p className="mt-2 text-sm sm:text-base text-muted-foreground">
                  {product.subtitle}
                </p>
              )}
            </div>

            {/* Price Box */}
            <div className="rounded-2xl border border-border bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-extrabold text-foreground">
                  ₹{product.price.toFixed(0)}
                </span>
                {product.compare_at_price && product.compare_at_price > product.price && (
                  <span className="text-base text-muted-foreground line-through">
                    ₹{product.compare_at_price.toFixed(0)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Save {discountPercent}%
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold text-emerald-700">
                Free Pan-India shipping on 3+ units
              </span>
            </div>

            {/* Quantity + CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center rounded-full border border-border bg-white p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-slate-100 transition-colors"
                >
                  <Minus size={14} />
                </button>
                <span className="w-8 text-center text-sm font-bold text-foreground">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-slate-100 transition-colors"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                type="button"
                disabled={product.is_available === false}
                onClick={() =>
                  addToCart(
                    {
                      id: product.id,
                      slug: product.slug,
                      name: product.name,
                      price: product.price,
                      image: product.image,
                      size: product.size,
                      type: product.type,
                    },
                    qty,
                  )
                }
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ShoppingBag size={16} />
                {product.is_available === false ? 'Out of Stock' : 'Add to Cart'}
              </button>

              <a
                href={buildWhatsAppUrl(
                  `Hi Lapshield, I have a question about ${product.name} (₹${product.price})`,
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-5 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors"
              >
                <MessageCircle size={16} /> Ask on WhatsApp
              </a>
            </div>

            {/* Technical Specs Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Size
                </div>
                <div className="text-xs font-bold text-foreground mt-0.5">{product.size}&quot;</div>
              </div>
              {product.brand && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Brand
                  </div>
                  <div className="text-xs font-bold text-foreground mt-0.5">{product.brand}</div>
                </div>
              )}
              {product.aspect_ratio && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Aspect Ratio
                  </div>
                  <div className="text-xs font-bold text-foreground mt-0.5">
                    {product.aspect_ratio}
                  </div>
                </div>
              )}
              {product.finish && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Finish
                  </div>
                  <div className="text-xs font-bold text-foreground mt-0.5">{product.finish}</div>
                </div>
              )}
              {product.type && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Protection
                  </div>
                  <div className="text-xs font-bold text-foreground mt-0.5">{product.type}</div>
                </div>
              )}
              {product.model_numbers && product.model_numbers.length > 0 && (
                <div className="col-span-2 sm:col-span-3 pt-2.5 border-t border-border/60">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Compatible Model Numbers
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {product.model_numbers.map((m) => (
                      <Link
                        key={m}
                        href={`/products?q=${encodeURIComponent(m)}`}
                        className="rounded-md bg-[#0B172A]/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B172A] hover:bg-primary hover:text-white transition-colors"
                      >
                        {m}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Device Compatibility Checker */}
            <div className="rounded-2xl border border-primary/20 bg-accent/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                <Laptop size={15} /> Check Your Device Compatibility
              </div>
              <form onSubmit={handleCheckCompatibility} className="flex gap-2">
                <div className="relative flex-1">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="text"
                    value={compatQuery}
                    onChange={(e) => setCompatQuery(e.target.value)}
                    placeholder="Enter laptop model or code (e.g., A3241, XPS 13, ThinkPad)..."
                    className="w-full rounded-xl border border-border bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-primary/50"
                  />
                </div>
                <button
                  type="submit"
                  disabled={compatLoading || compatQuery.trim().length < 2}
                  className="rounded-xl bg-[#0B172A] px-4 py-2 text-xs font-semibold text-white hover:bg-primary transition-colors disabled:opacity-50"
                >
                  {compatLoading ? 'Checking...' : 'Check'}
                </button>
              </form>

              {compatResult?.checked && (
                <div className="rounded-xl bg-white border border-border p-3 text-xs space-y-2">
                  {compatResult.matched ? (
                    <>
                      <div className="flex items-start gap-2">
                        {compatResult.compatibleWithProduct ? (
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold text-foreground">
                            {compatResult.compatibleWithProduct
                              ? `Exact Fit Confirmed for ${compatResult.devices[0]?.device_name} (${compatResult.devices[0]?.model_number})`
                              : `Found ${compatResult.devices[0]?.device_name} (${compatResult.devices[0]?.model_number}) — see exact-fit guards below:`}
                          </p>
                          <p className="text-muted-foreground mt-0.5">
                            Screen: {compatResult.devices[0]?.screen_size}&quot;{' '}
                            {compatResult.devices[0]?.aspect_ratio
                              ? `(${compatResult.devices[0]?.aspect_ratio})`
                              : ''}
                          </p>
                        </div>
                      </div>
                      {!compatResult.compatibleWithProduct && compatResult.products.length > 0 && (
                        <div className="pt-2 border-t border-border/60 flex flex-wrap gap-2">
                          {compatResult.products.slice(0, 3).map((cp) => (
                            <Link
                              key={cp.slug}
                              href={`/products/${cp.slug}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-accent/50 px-2.5 py-1.5 font-semibold text-primary hover:bg-accent"
                            >
                              {cp.name} — ₹{cp.price}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-muted-foreground">
                      No exact match found in our device database for &quot;{compatQuery}&quot;. We
                      still laser-cut custom sizes —{' '}
                      <Link href="/contact" className="text-primary font-semibold hover:underline">
                        send us your dimensions
                      </Link>
                      .
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground pt-1">
              <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-white px-3 py-2">
                <ShieldCheck size={15} className="text-primary shrink-0" />
                0.34mm laser-cut precision
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-white px-3 py-2">
                <Truck size={15} className="text-primary shrink-0" />
                Pan-India tracked delivery
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Description & Package Contents */}
      <PageSection tone="tint" compact>
        <div className="grid lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 rounded-3xl border border-border bg-white p-6 md:p-7 space-y-6 shadow-sm">
            <h2 className="font-display text-xl font-bold text-foreground">Product Details</h2>
            {product.fullHtml ? (
              /<[a-z][\s\S]*>/i.test(product.fullHtml) ? (
                <div
                  className="prose prose-sm max-w-none text-foreground/85 [&>p]:my-2 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0"
                  dangerouslySetInnerHTML={{ __html: product.fullHtml }}
                />
              ) : (
                <p className="text-sm leading-7 text-foreground/85 whitespace-pre-line">
                  {product.fullHtml.trim().replace(/\n{3,}/g, '\n\n')}
                </p>
              )
            ) : (
              <p className="text-sm text-muted-foreground">
                Precision laser-cut {product.size}&quot; laptop screen guard engineered for optical
                clarity and bubble-free installation.
              </p>
            )}

            {/* Product Features */}
            {featureList.length > 0 && (
              <div className="pt-4 border-t border-border/70">
                <h3 className="text-base font-bold text-foreground mb-3">Product Features</h3>
                <ul className="grid sm:grid-cols-2 gap-2.5 text-xs text-muted-foreground">
                  {featureList.map((f, idx) => (
                    <li key={`${f}-${idx}`} className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Product Specifications */}
            {specEntries.length > 0 && (
              <div className="pt-4 border-t border-border/70">
                <h3 className="text-base font-bold text-foreground mb-3">Specifications</h3>
                <dl className="divide-y divide-border/60 text-xs">
                  {specEntries.map((s, idx) => (
                    <div
                      key={`${s.label}-${idx}`}
                      className="flex items-center justify-between gap-4 py-2.5"
                    >
                      <dt className="text-muted-foreground">{s.label}</dt>
                      <dd className="font-semibold text-foreground text-right">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* 3-Step Installation */}
            <div className="pt-4 border-t border-border/70">
              <h3 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
                <Sparkles size={16} className="text-primary" /> Bubble-Free 3-Step Installation
              </h3>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-2xl bg-slate-50 border border-border/70 p-4">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0B172A] text-[10px] font-bold text-white mb-2">
                    01
                  </span>
                  <div className="font-bold text-primary mb-1">Clean &amp; Dust-Free</div>
                  <p className="text-muted-foreground">
                    Wipe the display with the included alcohol pad, microfiber cloth, and
                    dust-absorber sticker.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-border/70 p-4">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0B172A] text-[10px] font-bold text-white mb-2">
                    02
                  </span>
                  <div className="font-bold text-primary mb-1">Align with Hinges</div>
                  <p className="text-muted-foreground">
                    Position the guard along your webcam and bezels using the alignment stickers
                    before peeling.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-border/70 p-4">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0B172A] text-[10px] font-bold text-white mb-2">
                    03
                  </span>
                  <div className="font-bold text-primary mb-1">Peel &amp; Squeegee</div>
                  <p className="text-muted-foreground">
                    Peel Layer 1 slowly while gliding the included squeegee card outward for zero
                    bubbles.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Package Contents & Reviews Summary */}
          <div className="space-y-4">
            <div className="rounded-3xl border border-border bg-white p-6 space-y-3 shadow-sm">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Package size={16} className="text-primary" /> What&apos;s in the Box
              </h3>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  1× Precision Laser-Cut Lapshield Screen Guard
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  1× Microfiber Cleaning Cloth &amp; Wet Wipe
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  Dust Absorber &amp; Alignment Hinge Stickers
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  1× Bubble-Removal Squeegee Card
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-border bg-white p-6 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground">Customer Rating</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                  <Star size={13} fill="currentColor" /> 4.9 / 5.0
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-5">
                Rated 4.9 stars across 1,400+ verified laptop owners in India for exact edge-to-edge
                fit and zero-glare comfort.
              </p>
              <Link
                href="/reviews"
                className="inline-block text-xs font-semibold text-primary hover:underline"
              >
                Read all customer reviews →
              </Link>
            </div>
          </div>
        </div>
      </PageSection>

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <PageSection tone="tint" compact>
          <div className="space-y-6">
            <SectionHeader
              eyebrow="RECOMMENDED FOR YOU"
              title="Similar"
              highlight="Screen Guards"
              description="Precision guards matching your device type, brand, or screen size."
              actionLabel="View all"
              actionHref={
                product.device_type
                  ? `/products?device_type=${encodeURIComponent(product.device_type)}`
                  : '/products'
              }
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similarProducts.map((sim) => (
                <ProductCard
                  key={sim.id || sim.slug}
                  product={sim}
                  onAdd={(p) => addToCart(p, 1)}
                />
              ))}
            </div>
          </div>
        </PageSection>
      )}

      {/* Product FAQs */}
      <PageSection tone="white" compact>
        <FaqSection
          items={PDP_FAQS}
          embedded
          subtitle="Answers about bubble-free installation, display clarity, touchscreen response, and custom sizing."
        />
      </PageSection>
    </div>
  );
}
