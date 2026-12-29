"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { ArrowRight, ShieldCheck, Eye, Layers, ChevronLeft, ChevronRight, ChevronDown, Truck, CheckCircle2, Ruler, ShoppingBag, Star, Laptop } from "lucide-react";
import { useSiteSettings } from "@/components/site-settings/SiteSettingsProvider";
import { useProductsList } from "@/hooks/use-products";
import { useCart } from "@/cart";
import type { Product } from "@/types";

const PILLAR_ICONS = [Layers, Eye, ShieldCheck];
const TRUST_ITEMS = [
  { icon: Ruler, title: "0.34mm Tolerance", desc: "Laser-cut exact fit" },
  { icon: CheckCircle2, title: "Zero Bubbles", desc: "Alignment tools included" },
  { icon: Truck, title: "Pan-India Shipping", desc: "Delhivery • Amazon • Shiprocket" },
  { icon: ShieldCheck, title: "Factory-Direct", desc: "9H+ unbreakable film" },
];

const SHOP_BY_BRAND = [
  { name: "Apple", sub: "MacBook Air & Pro", href: "/products?brand=Apple" },
  { name: "Dell", sub: "XPS, Inspiron & Latitude", href: "/products?brand=Dell" },
  { name: "HP", sub: "Pavilion, Spectre & Envy", href: "/products?brand=HP" },
  { name: "Lenovo", sub: "ThinkPad & IdeaPad", href: "/products?brand=Lenovo" },
  { name: "Asus", sub: "Zenbook & VivoBook", href: "/products?brand=Asus" },
  { name: "Acer", sub: "Swift & Aspire", href: "/products?brand=Acer" },
  { name: "Samsung", sub: "Galaxy Book", href: "/products?brand=Samsung" },
];

const SHOP_BY_MODEL = [
  { label: "MacBook Air 15\" (A3241 / A3114)", href: "/products?q=A3241" },
  { label: "MacBook Air 13\" (A3240 / A3113)", href: "/products?q=MacBook+Air+13" },
  { label: "MacBook Pro 14\" (A2992)", href: "/products?q=MacBook+Pro+14" },
  { label: "MacBook Pro 16\" (A2991)", href: "/products?q=MacBook+Pro+16" },
  { label: "Dell XPS 13 & 15", href: "/products?brand=Dell&series=XPS" },
  { label: "Lenovo ThinkPad X1", href: "/products?brand=Lenovo&series=ThinkPad" },
  { label: "HP Pavilion 14 & 15", href: "/products?brand=HP&series=Pavilion" },
  { label: "Asus Zenbook 14 OLED", href: "/products?brand=Asus&series=Zenbook" },
];

const SHOP_BY_CATEGORY = [
  { title: "Laptop Screen Protectors", desc: "Precision 11\" to 18\" optical-grade guards", href: "/products?category=laptop-screen-protectors" },
  { title: "Privacy Screen Filters", desc: "30° anti-spy micro-louver protection", href: "/products?category=privacy-screen-filters" },
  { title: "Tablet Screen Protectors", desc: "iPad & Galaxy Tab anti-glare films", href: "/products?category=tablet-screen-protectors" },
  { title: "Mobile Screen Protectors", desc: "iPhone & Samsung precision guards", href: "/products?category=mobile-screen-protectors" },
  { title: "Accessories", desc: "Cleaning kits & installation tools", href: "/products?category=accessories" },
];

const HOME_FAQS = [
  {
    q: "How do I find the exact screen guard for my laptop?",
    a: "Use the top search bar to search by brand (Apple, Dell, HP, Lenovo, Asus, Acer, Samsung), device name, or bottom-case model number (like A3241 or A3114). Every product page also has a live compatibility checker.",
  },
  {
    q: "What is the difference between Privacy, Matte Anti-Glare, and Clear HD?",
    a: "Privacy filters narrow the side viewing angle to ~30° so people beside you see a darkened screen. Matte Anti-Glare diffuses overhead and window reflections for zero glare, while Clear HD preserves maximum glossy vibrancy.",
  },
  {
    q: "Can I order custom sizes for non-standard or workstation laptops?",
    a: "Yes! We laser-cut any screen size from 11\" to 18\" with 0.34mm tolerance. Send us your laptop model or dimensions via the Custom & Bulk Orders page.",
  },
  {
    q: "How fast do you ship across India?",
    a: "Orders ship Pan-India via Delhivery, Amazon, and Shiprocket. Orders with 3 or more units qualify for free shipping.",
  },
];

export default function HomeScreen({ initialProducts }: { initialProducts?: Product[] }) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const { addToCart } = useCart();
  const { sections, refetch } = useSiteSettings();
  const { home_gallery: HOME_GALLERY, pillars: PILLARS, reviews: REVIEWS, stats: STATS, install_steps: INSTALL_STEPS } = sections;
  const { products, loading: productsLoading, error: productsError, refetch: loadProducts } = useProductsList(initialProducts);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const current = HOME_GALLERY[slide % Math.max(1, HOME_GALLERY.length)] || HOME_GALLERY[0];
  const featured = products.slice(0, 4);
  const privacyFeatured = products.filter((p) => p.is_privacy || p.type === "PRIVACY").slice(0, 4);
  const finishFeatured = products.filter((p) => !p.is_privacy && p.type !== "PRIVACY").slice(0, 4);
  // Newest listings first (API returns created_at); falls back to catalog order for legacy rows.
  const newArrivals = [...products]
    .filter((p) => !featured.includes(p))
    .sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
    )
    .slice(0, 4);

  useEffect(() => {
    if (paused || HOME_GALLERY.length === 0) return;
    const timer = window.setInterval(() => setSlide((s) => (s + 1) % HOME_GALLERY.length), 3500);
    return () => window.clearInterval(timer);
  }, [paused, HOME_GALLERY.length]);

  const prev = () => {
    if (!HOME_GALLERY.length) return;
    setSlide((s) => (s - 1 + HOME_GALLERY.length) % HOME_GALLERY.length);
  };
  const next = () => {
    if (!HOME_GALLERY.length) return;
    setSlide((s) => (s + 1) % HOME_GALLERY.length);
  };

  return (
    <>
      {/* Hero */}
      <section className="pt-[calc(var(--header-h)+2rem)] pb-16 bg-muted/40">
        <div className="container-wide">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <p className="section-label mb-4">Factory-direct laptop screen protection</p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground leading-[1.1]">
                The Best Online Store for <span className="text-primary">Laptop Screen Guards</span>
              </h1>
              <p className="mt-6 text-lg text-muted-foreground leading-8 max-w-2xl">
                Millimeter-exact privacy, matte anti-glare, and blue-light protection for every laptop brand and size (11&quot;–18&quot;).
                Built for zero glare, true color, and bubble-free installation.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
                  Shop All Screen Guards <ArrowRight size={16} />
                </Link>
                <Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-6 py-3.5 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors">
                  Custom &amp; Bulk Orders
                </Link>
              </div>
            </div>

            <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
              <div className="rounded-3xl border border-border bg-white p-3 shadow-stripe-xl">
                <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted">
                  {current ? (
                    <img src={current.image} alt={current.title} className="absolute inset-0 h-full w-full object-contain p-4" />
                  ) : (
                    <div className="absolute inset-0 animate-pulse bg-muted" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-4 px-2 pt-4 pb-1">
                  <span className="text-sm font-semibold text-foreground">{current?.title || "Loading..."}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={prev} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border hover:border-primary/40 hover:text-primary" aria-label="Previous image"><ChevronLeft size={16} /></button>
                    <span className="text-xs text-muted-foreground min-w-8 text-center">{HOME_GALLERY.length ? `${slide + 1}/${HOME_GALLERY.length}` : "—"}</span>
                    <button onClick={next} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border hover:border-primary/40 hover:text-primary" aria-label="Next image"><ChevronRight size={16} /></button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Trust strip */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {TRUST_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-center gap-4 rounded-2xl border border-border bg-white p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bestsellers */}
      <section className="py-20">
        <div className="container-wide">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
            <div>
              <p className="section-label mb-3">Bestsellers</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">Shop Popular <span className="text-primary">Screen Guards</span></h2>
            </div>
            <Link href="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
              View all ({products.length}) <ArrowRight size={15} />
            </Link>
          </div>

          {productsLoading ? (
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
          ) : productsError ? (
            <div className="rounded-2xl border border-border bg-muted/30 p-8 text-center">
              <p className="text-sm text-muted-foreground mb-4">{productsError}</p>
              <button type="button" onClick={loadProducts} className="inline-flex items-center rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white">
                Retry
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
              {featured.map((product) => (
              <article key={product.id} className="group rounded-2xl border border-border bg-white overflow-hidden hover:shadow-stripe-xl transition-shadow">
                <Link href={`/products/${product.slug}`} className="block relative aspect-[4/3] bg-muted">
                  <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-contain p-4 group-hover:scale-[1.02] transition-transform duration-300" loading="lazy" />
                  {product.ribbon && <span className="absolute top-3 left-3 rounded-full bg-white/95 border border-border px-3 py-1 text-[11px] font-medium text-foreground">{product.ribbon}</span>}
                </Link>
                <div className="p-5">
                  <Link href={`/products/${product.slug}`} className="block">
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
        </div>
      </section>

      {/* New Arrivals */}
      {!productsLoading && !productsError && newArrivals.length > 0 && (
        <section className="py-20 bg-muted/40">
          <div className="container-wide">
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <p className="section-label mb-2">Just Landed</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
                  New <span className="text-primary">Arrivals</span>
                </h2>
              </div>
              <Link href="/products?sort=newest" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1">
                View all new products <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {newArrivals.map((p) => (
                <div key={p.id} className="group rounded-2xl border border-border bg-white p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                  <div>
                    <Link href={`/products/${p.slug}`} className="block aspect-[16/10] rounded-xl overflow-hidden bg-slate-50 mb-3">
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
                    </Link>
                    <Link href={`/products/${p.slug}`} className="text-sm font-bold text-foreground hover:text-primary line-clamp-2">
                      {p.name}
                    </Link>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-base font-extrabold text-foreground">₹{p.price}</span>
                    <button
                      type="button"
                      onClick={() => addToCart({ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.image })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                    >
                      <ShoppingBag size={13} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Pillars */}
      <section className="py-20 bg-muted/40" id="why-lapshield">
        <div className="container-wide">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <p className="section-label mb-3">Lapshield Advantage</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">Precision-Crafted for <span className="text-primary">Your Display</span></h2>
            <p className="mt-4 text-muted-foreground leading-7">Engineered for daily durability, crystal-clear viewing, and an exact fit across modern thin-bezel laptops.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PILLARS.map((pillar, idx) => {
              const Icon = PILLAR_ICONS[idx] || ShieldCheck;
              return (
                <div key={pillar.id} className="rounded-2xl border border-border bg-white p-7 shadow-sm">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary mb-5">
                    <Icon size={22} />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-foreground">{pillar.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{pillar.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOME_GALLERY.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
                <div className="relative aspect-[16/10] bg-muted/40">
                  <img src={item.image} alt={item.title} className="absolute inset-0 h-full w-full object-contain p-3" loading="lazy" />
                </div>
                <div className="px-4 py-3 text-sm font-semibold text-foreground border-t border-border/60">
                  {item.title}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Uncompromising Standards */}
      <section className="py-16">
        <div className="container-wide">
          <div className="max-w-3xl mx-auto text-center mb-10">
            <p className="section-label mb-3">Our Commitment to Quality</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Uncompromising <span className="text-primary">Standards</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {STATS.slice(0, 3).map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-border bg-white p-7 text-center shadow-sm">
                <strong className="block font-display text-3xl sm:text-4xl font-bold text-primary">{stat.value}</strong>
                <span className="mt-2 block text-sm font-medium text-muted-foreground">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Install steps */}
      <section className="py-20 bg-muted/40" id="how-to-apply">
        <div className="container-wide">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <p className="section-label mb-3">Effortless Application</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">Install in <span className="text-primary">Minutes</span></h2>
            <p className="mt-4 text-muted-foreground leading-7">Clean, align, and smooth your guard in three simple steps for a guaranteed zero-bubble finish.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {INSTALL_STEPS.map((step) => (
              <div key={step.num} className="rounded-2xl border border-border bg-white p-7">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">{step.num}</span>
                <h3 className="mt-5 font-display text-xl font-semibold text-foreground">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{step.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
              Shop All Screen Guards <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section className="py-20 bg-muted/40">
        <div className="container-wide">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
            <div>
              <p className="section-label mb-3">Customer reviews</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">Trusted by <span className="text-primary">Laptop Users</span></h2>
            </div>
            <Link href="/reviews" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">See all reviews <ArrowRight size={15} /></Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {REVIEWS.map((review) => (
              <div key={review.id} className="rounded-2xl border border-border bg-white p-7">
                <div className="flex gap-1 text-amber-400 mb-4">
                  {Array.from({ length: review.rating || 5 }).map((_, i) => <Star key={i} size={15} fill="currentColor" />)}
                </div>
                <p className="text-sm leading-7 text-muted-foreground">“{review.quote}”</p>
                <div className="mt-5">
                  <p className="text-sm font-semibold text-foreground">{review.author}</p>
                  <p className="text-xs text-muted-foreground">{review.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Shop by Device Brand & Laptop Model */}
      <section className="py-16 bg-muted/30 border-b border-border/60">
        <div className="container-wide space-y-12">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="section-label mb-2">Find by device</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                  Shop by <span className="text-primary">Device Brand</span>
                </h2>
              </div>
              <Link href="/products" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1">
                Browse all brands <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {SHOP_BY_BRAND.map((b) => (
                <Link
                  key={b.name}
                  href={b.href}
                  className="rounded-2xl border border-border bg-white p-4 text-center hover:border-primary/40 hover:shadow-sm transition-all"
                >
                  <div className="text-sm font-bold text-foreground">{b.name}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{b.sub}</div>
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-foreground mb-4 flex items-center gap-2">
              <Laptop size={18} className="text-primary" /> Popular Laptop Models
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {SHOP_BY_MODEL.map((m) => (
                <Link
                  key={m.label}
                  href={m.href}
                  className="rounded-full border border-border bg-white px-4 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                >
                  {m.label}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-foreground mb-4">
              Shop by Product Category
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {SHOP_BY_CATEGORY.map((cat) => (
                <Link
                  key={cat.title}
                  href={cat.href}
                  className="rounded-2xl border border-border bg-white p-5 hover:border-primary/40 hover:shadow-sm transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="text-sm font-bold text-foreground">{cat.title}</div>
                    <p className="text-xs text-muted-foreground mt-1.5">{cat.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    Explore <ArrowRight size={13} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Filters & Matte/Clear Showcase */}
      {(privacyFeatured.length > 0 || finishFeatured.length > 0) && (
        <section className="py-16">
          <div className="container-wide space-y-12">
            {privacyFeatured.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <p className="section-label mb-1">Anti-Spy Protection</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                      Privacy <span className="text-primary">Screen Filters</span>
                    </h2>
                  </div>
                  <Link href="/products?privacy=true" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1">
                    All Privacy Filters <ArrowRight size={14} />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {privacyFeatured.map((p) => (
                    <div key={p.id} className="group rounded-2xl border border-border bg-white p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div>
                        <Link href={`/products/${p.slug}`} className="block aspect-[16/10] rounded-xl overflow-hidden bg-slate-50 mb-3">
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        </Link>
                        <Link href={`/products/${p.slug}`} className="text-sm font-bold text-foreground hover:text-primary line-clamp-2">
                          {p.name}
                        </Link>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-base font-extrabold text-foreground">₹{p.price}</span>
                        <button
                          type="button"
                          onClick={() => addToCart({ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.image })}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                        >
                          <ShoppingBag size={13} /> Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {finishFeatured.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <p className="section-label mb-1">Optical &amp; Anti-Glare</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                      Matte &amp; Clear <span className="text-primary">Screen Guards</span>
                    </h2>
                  </div>
                  <Link href="/products?privacy=false" className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1">
                    View All <ArrowRight size={14} />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {finishFeatured.map((p) => (
                    <div key={p.id} className="group rounded-2xl border border-border bg-white p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div>
                        <Link href={`/products/${p.slug}`} className="block aspect-[16/10] rounded-xl overflow-hidden bg-slate-50 mb-3">
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        </Link>
                        <Link href={`/products/${p.slug}`} className="text-sm font-bold text-foreground hover:text-primary line-clamp-2">
                          {p.name}
                        </Link>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-base font-extrabold text-foreground">₹{p.price}</span>
                        <button
                          type="button"
                          onClick={() => addToCart({ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.image })}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                        >
                          <ShoppingBag size={13} /> Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* FAQ Accordion */}
      <section className="py-16 bg-muted/30">
        <div className="container-wide max-w-4xl">
          <div className="text-center mb-10">
            <p className="section-label mb-2">Common Questions</p>
            <h2 className="font-display text-3xl font-bold text-foreground">
              Frequently Asked <span className="text-primary">Questions</span>
            </h2>
          </div>
          <div className="rounded-3xl border border-border bg-white divide-y divide-border/70 px-6">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-bold text-foreground"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && <p className="mt-2 text-xs leading-6 text-muted-foreground">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="container-wide">
          <div className="rounded-3xl bg-[#111827] border border-[#1f2937] px-8 py-14 text-center text-white">
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              Find Your <span className="text-blue-300">Perfect Fit</span>
            </h2>
            <p className="mt-4 text-slate-300 max-w-xl mx-auto leading-7">
              Select your laptop model and screen size for a custom-cut guard, shipped directly from our factory to your desk.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
                View All Products <ArrowRight size={16} />
              </Link>
              <Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors">
                Custom &amp; Bulk Orders
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
