import { useEffect, useState } from "react";

import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Eye, Layers, ChevronLeft, ChevronRight, Truck, CheckCircle2, Ruler, ShoppingBag, Star } from "lucide-react";
import { mapApiProduct, Product, useSiteData } from "@/data/site-data";
import { fetchWithTimeout } from "@/lib/api";
import { useCart } from "@/cart";

const PILLAR_ICONS = [Layers, Eye, ShieldCheck];
const TRUST_ITEMS = [
  { icon: Ruler, title: "0.34mm Tolerance", desc: "Laser-cut exact fit" },
  { icon: CheckCircle2, title: "Zero Bubbles", desc: "Alignment tools included" },
  { icon: Truck, title: "Pan-India Shipping", desc: "Delhivery • Amazon • Shiprocket" },
  { icon: ShieldCheck, title: "Factory-Direct", desc: "9H+ unbreakable film" },
];

export default function HomeScreen() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const { addToCart } = useCart();
  const { sections, refetch } = useSiteData();
  const { home_gallery: HOME_GALLERY, pillars: PILLARS, reviews: REVIEWS, stats: STATS, install_steps: INSTALL_STEPS } = sections;
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const loadProducts = () => {
    setProductsLoading(true);
    setProductsError(null);
    fetchWithTimeout<{ data: { products?: any[] } | any[] }>("/public/products", { cache: "no-store" }, 12000)
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : res?.data?.products;
        setProducts(Array.isArray(raw) ? raw.map((p, idx) => mapApiProduct(p, idx)) : []);
        setProductsLoading(false);
      })
      .catch((err) => {
        setProductsError(err instanceof Error ? err.message : "Failed to load products");
        setProductsLoading(false);
      });
  };

  useEffect(() => {
    refetch();
    loadProducts();
  }, []);

  const current = HOME_GALLERY[slide % Math.max(1, HOME_GALLERY.length)] || HOME_GALLERY[0];
  const featured = products.slice(0, 4);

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
      <section className="pt-32 pb-16 bg-muted/40">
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
                <Link to="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
                  Shop All Screen Guards <ArrowRight size={16} />
                </Link>
                <Link to="/contact" className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-6 py-3.5 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors">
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
            <Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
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
        </div>
      </section>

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
            <Link to="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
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
            <Link to="/reviews" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">See all reviews <ArrowRight size={15} /></Link>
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
              <Link to="/products" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors">
                View All Products <ArrowRight size={16} />
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors">
                Custom &amp; Bulk Orders
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
