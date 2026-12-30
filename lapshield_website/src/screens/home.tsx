'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Laptop,
  Layers,
  Ruler,
  ShieldCheck,
  Smartphone,
  Star,
  Tablet,
  Truck,
} from 'lucide-react';
import { useSiteSettings } from '@/components/site-settings/SiteSettingsProvider';
import { useProductsList } from '@/hooks/use-products';
import { useCart } from '@/cart';
import { fetchCategoryTree } from '@/services/categories.service';
import { fetchPublicDevices, type PublicDeviceItem } from '@/services/devices.service';
import FaqSection from '@/components/ui/faq-section';
import { PageSection, SectionHeader } from '@/components/ui/section';
import { ProductCard } from '@/components/ui/product-card';
import type { CategoryNode, Product } from '@/types';

const PILLAR_ICONS = [Layers, Eye, ShieldCheck];
const TRUST_ITEMS = [
  { icon: Ruler, title: '0.34mm Tolerance', desc: 'Laser-cut exact fit' },
  { icon: CheckCircle2, title: 'Zero Bubbles', desc: 'Alignment tools included' },
  { icon: Truck, title: 'Pan-India Shipping', desc: 'Delhivery • Amazon • Shiprocket' },
  { icon: ShieldCheck, title: 'Factory-Direct', desc: '9H+ unbreakable film' },
];

const SHOP_BY_BRAND = [
  { name: 'Apple', sub: 'MacBook Air & Pro', href: '/products?brand=Apple' },
  { name: 'Dell', sub: 'XPS, Inspiron & Latitude', href: '/products?brand=Dell' },
  { name: 'HP', sub: 'Pavilion, Spectre & Envy', href: '/products?brand=HP' },
  { name: 'Lenovo', sub: 'ThinkPad & IdeaPad', href: '/products?brand=Lenovo' },
  { name: 'Asus', sub: 'Zenbook & VivoBook', href: '/products?brand=Asus' },
  { name: 'Acer', sub: 'Swift & Aspire', href: '/products?brand=Acer' },
  { name: 'Samsung', sub: 'Galaxy Book', href: '/products?brand=Samsung' },
];

const SHOP_BY_MODEL = [
  { label: 'MacBook Air 15" (A3241 / A3114)', href: '/products?q=A3241' },
  { label: 'MacBook Air 13" (A3240 / A3113)', href: '/products?q=MacBook+Air+13' },
  { label: 'MacBook Pro 14" (A2992)', href: '/products?q=MacBook+Pro+14' },
  { label: 'MacBook Pro 16" (A2991)', href: '/products?q=MacBook+Pro+16' },
  { label: 'Dell XPS 13 & 15', href: '/products?brand=Dell&series=XPS' },
  { label: 'Lenovo ThinkPad X1', href: '/products?brand=Lenovo&series=ThinkPad' },
  { label: 'HP Pavilion 14 & 15', href: '/products?brand=HP&series=Pavilion' },
  { label: 'Asus Zenbook 14 OLED', href: '/products?brand=Asus&series=Zenbook' },
];

const SHOP_BY_CATEGORY = [
  {
    title: 'Laptop Screen Protectors',
    desc: 'Precision 11" to 18" optical-grade guards',
    href: '/products?category=laptop-screen-protectors',
  },
  {
    title: 'Privacy Screen Filters',
    desc: '30° anti-spy micro-louver protection',
    href: '/products?category=privacy-screen-filters',
  },
  {
    title: 'Tablet Screen Protectors',
    desc: 'iPad & Galaxy Tab anti-glare films',
    href: '/products?category=tablet-screen-protectors',
  },
  {
    title: 'Mobile Screen Protectors',
    desc: 'iPhone & Samsung precision guards',
    href: '/products?category=mobile-screen-protectors',
  },
  {
    title: 'Accessories',
    desc: 'Cleaning kits & installation tools',
    href: '/products?category=accessories',
  },
];

const HOME_FAQS = [
  {
    q: 'How do I find the exact screen guard for my laptop?',
    a: 'Use the top search bar to search by brand (Apple, Dell, HP, Lenovo, Asus, Acer, Samsung), device name, or bottom-case model number (like A3241 or A3114). Every product page also has a live compatibility checker.',
  },
  {
    q: 'What is the difference between Privacy, Matte Anti-Glare, and Clear HD?',
    a: 'Privacy filters narrow the side viewing angle to ~30° so people beside you see a darkened screen. Matte Anti-Glare diffuses overhead and window reflections for zero glare, while Clear HD preserves maximum glossy vibrancy.',
  },
  {
    q: 'Can I order custom sizes for non-standard or workstation laptops?',
    a: 'Yes! We laser-cut any screen size from 11" to 18" with 0.34mm tolerance. Send us your laptop model or dimensions via the Custom & Bulk Orders page.',
  },
  {
    q: 'How fast do you ship across India?',
    a: 'Orders ship Pan-India via Delhivery, Amazon, and Shiprocket. Orders with 3 or more units qualify for free shipping.',
  },
];

function normalizeModelKey(value: string) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, '');
}

export default function HomeScreen({
  initialProducts,
  initialCategories,
  initialDevices,
}: {
  initialProducts?: Product[];
  initialCategories?: CategoryNode[];
  initialDevices?: PublicDeviceItem[];
}) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [liveDevices, setLiveDevices] = useState<PublicDeviceItem[]>(initialDevices ?? []);
  const [liveCategories, setLiveCategories] = useState<CategoryNode[]>(initialCategories ?? []);
  const { addToCart } = useCart();
  // Bootstrap already SSRs via layout's SiteSettingsProvider; it self-fetches only if SSR data was missing.
  const { brand: BRAND, sections, isLoading: settingsLoading } = useSiteSettings();
  const {
    home_gallery: HOME_GALLERY,
    pillars: PILLARS,
    reviews: REVIEWS,
    stats: STATS,
    install_steps: INSTALL_STEPS,
  } = sections;
  const {
    products,
    loading: productsLoading,
    error: productsError,
    refetch: loadProducts,
  } = useProductsList(initialProducts);

  // Sync SSR props; fetch client-side only as fallback when SSR data was unavailable.
  useEffect(() => {
    if (initialDevices !== undefined) {
      setLiveDevices(initialDevices);
      return;
    }
    let active = true;
    fetchPublicDevices().then(({ devices }) => {
      if (active) setLiveDevices(devices);
    });
    return () => {
      active = false;
    };
  }, [initialDevices]);

  useEffect(() => {
    if (initialCategories !== undefined) {
      setLiveCategories(initialCategories);
      return;
    }
    let active = true;
    fetchCategoryTree(false).then(({ categories }) => {
      if (active && categories.length > 0) setLiveCategories(categories);
    });
    return () => {
      active = false;
    };
  }, [initialCategories]);

  const brandCards = (() => {
    const known = new Map(SHOP_BY_BRAND.map((b) => [b.name.toLowerCase(), b]));
    const brandOrder = new Map(SHOP_BY_BRAND.map((b, i) => [b.name.toLowerCase(), i]));
    const counts = new Map<string, { name: string; count: number }>();

    const record = (rawBrand: string, weight: number) => {
      const clean = String(rawBrand || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      const displayName = known.get(key)?.name || clean;
      const prev = counts.get(key);
      counts.set(key, { name: displayName, count: (prev?.count ?? 0) + weight });
    };

    products.forEach((p) => record(p.brand || '', 2));
    liveDevices.forEach((d) => {
      if (!d.device_type || d.device_type === 'laptop') record(d.brand || '', 1);
    });

    const ranked = Array.from(counts.entries())
      .sort((a, b) => {
        if (b[1].count !== a[1].count) return b[1].count - a[1].count;
        const ai = brandOrder.get(a[0]) ?? 99;
        const bi = brandOrder.get(b[0]) ?? 99;
        if (ai !== bi) return ai - bi;
        return a[1].name.localeCompare(b[1].name);
      })
      .map(([, info]) => {
        const curated = known.get(info.name.toLowerCase());
        const seriesSubs = Array.from(
          new Set(
            liveDevices
              .filter((d) => d.brand.toLowerCase() === info.name.toLowerCase() && d.series)
              .map((d) => d.series as string),
          ),
        ).slice(0, 3);
        // Prefer exact brand filter when brand-tagged products exist; otherwise link to search
        // matching products linked to this brand's devices so cards don't land on 0 results.
        const hasBrandProducts = products.some(
          (p) => (p.brand || '').trim().toLowerCase() === info.name.toLowerCase(),
        );
        return {
          name: info.name,
          sub:
            curated?.sub ||
            (seriesSubs.length > 0 ? seriesSubs.join(', ') : 'Precision screen guards'),
          href: hasBrandProducts
            ? `/products?brand=${encodeURIComponent(info.name)}`
            : `/products?q=${encodeURIComponent(info.name)}`,
        };
      });

    if (ranked.length > 0) return ranked;
    return SHOP_BY_BRAND.map((b) => ({ name: b.name, sub: b.sub, href: b.href }));
  })();

  const visibleModels = (() => {
    const laptops = liveDevices.filter((d) => (d.device_type || 'laptop') === 'laptop');
    if (laptops.length === 0) {
      return SHOP_BY_MODEL.map((m) => ({
        id: m.label,
        name: m.label,
        model: '',
        size: '',
        brand: '',
        href: m.href,
      }));
    }

    const activeProductIds = new Set(products.map((p) => String(p.id)));
    const productModels = new Map<string, string[]>();
    products.forEach((p) => {
      const models = (p.model_numbers || [])
        .map((m) => normalizeModelKey(String(m)))
        .filter(Boolean);
      productModels.set(String(p.id), models);
    });

    const pool = laptops.map((d) => {
      const normModel = normalizeModelKey(d.model_number);
      const matchedIds = new Set<string>();
      (d.compatible_product_ids || []).forEach((pid) => {
        const s = String(pid);
        if (activeProductIds.has(s)) matchedIds.add(s);
      });
      if (normModel) {
        productModels.forEach((models, pid) => {
          if (models.includes(normModel)) matchedIds.add(pid);
        });
      }
      return { device: d, matchCount: matchedIds.size, normModel };
    });

    const withMatches = pool.filter((item) => item.matchCount > 0);
    const ranked = (withMatches.length > 0 ? withMatches : pool).sort((a, b) => {
      if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
      return (
        a.device.brand.localeCompare(b.device.brand) ||
        a.device.device_name.localeCompare(b.device.device_name)
      );
    });

    // Pass 1: one card per brand for diversity; Pass 2: fill remaining slots up to 4.
    const picked: typeof ranked = [];
    const usedIds = new Set<string>();
    const usedBrands = new Set<string>();
    for (const item of ranked) {
      if (picked.length >= 4) break;
      const bKey = item.device.brand.trim().toLowerCase();
      if (usedBrands.has(bKey)) continue;
      picked.push(item);
      usedIds.add(item.device.id);
      usedBrands.add(bKey);
    }
    for (const item of ranked) {
      if (picked.length >= 4) break;
      if (usedIds.has(item.device.id)) continue;
      picked.push(item);
      usedIds.add(item.device.id);
    }

    return picked.map(({ device: d, normModel }) => ({
      id: d.id,
      name: d.device_name || `${d.brand} ${d.screen_size}"`,
      model: d.model_number,
      size: d.screen_size ? `${d.screen_size}"` : '',
      brand: d.brand,
      href: `/products?q=${encodeURIComponent(normModel || d.model_number || d.device_name)}`,
    }));
  })();

  const categoryCards = (() => {
    const rootChildren = liveCategories.flatMap((root) => root.children || []);
    const groups =
      rootChildren.length > 0 ? rootChildren : liveCategories.filter((c) => (c.level ?? 1) === 1);
    if (groups.length > 0) {
      const curatedSlugOrder = SHOP_BY_CATEGORY.map((c) => c.href.split('category=')[1]);
      const mapped = groups.map((g) => {
        const curated = SHOP_BY_CATEGORY.find((c) => c.href.includes(`category=${g.slug}`));
        return {
          title: curated?.title || g.name,
          desc: curated?.desc || `${g.product_count} screen guard(s) available`,
          count: g.product_count,
          slug: g.slug,
          href: `/products?category=${encodeURIComponent(g.slug)}`,
        };
      });
      return mapped.sort((a, b) => {
        const ai = curatedSlugOrder.indexOf(a.slug);
        const bi = curatedSlugOrder.indexOf(b.slug);
        if (ai !== -1 || bi !== -1) {
          if (ai === -1) return 1;
          if (bi === -1) return -1;
          return ai - bi;
        }
        return b.count - a.count;
      });
    }
    return SHOP_BY_CATEGORY.map((c) => ({
      title: c.title,
      desc: c.desc,
      count: undefined as number | undefined,
      slug: c.href.split('category=')[1] || c.href,
      href: c.href,
    }));
  })();

  const galleryLength = HOME_GALLERY.length;
  const activeIndex = galleryLength > 0 ? slide % galleryLength : 0;
  const current = galleryLength > 0 ? HOME_GALLERY[activeIndex] : undefined;
  const featured = products.slice(0, 4);
  const featuredIds = new Set(featured.map((p) => String(p.id)));
  const sortedNewest = [...products].sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
  );
  const distinctNewest = sortedNewest.filter((p) => !featuredIds.has(String(p.id)));
  const newArrivals = (distinctNewest.length >= 4 ? distinctNewest : sortedNewest).slice(0, 4);

  const allPrivacy = products.filter((p) => p.is_privacy || p.type === 'PRIVACY');
  const distinctPrivacy = allPrivacy.filter((p) => !featuredIds.has(String(p.id)));
  const privacyFeatured = (distinctPrivacy.length >= 4 ? distinctPrivacy : allPrivacy).slice(0, 4);
  const finishFeatured = products.filter((p) => !p.is_privacy && p.type !== 'PRIVACY').slice(0, 4);

  useEffect(() => {
    if (paused || galleryLength <= 1) return;
    const timer = window.setInterval(() => setSlide((s) => (s + 1) % galleryLength), 3500);
    return () => window.clearInterval(timer);
  }, [paused, galleryLength]);

  const prev = () => {
    if (galleryLength <= 1) return;
    setSlide((s) => (s - 1 + galleryLength) % galleryLength);
  };
  const next = () => {
    if (galleryLength <= 1) return;
    setSlide((s) => (s + 1) % galleryLength);
  };

  const handleAdd = (p: Product) => {
    if (p.is_available === false) return;
    addToCart({
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: p.price,
      image: p.image,
      size: p.size,
      type: p.type,
    });
  };

  return (
    <>
      {/* 1. Hero + Connected Trust Strip */}
      <section className="pt-[calc(var(--header-h)+1.25rem)] pb-10 hero-lapshield border-b border-border/60">
        <div className="container-wide">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6">
              <p className="section-label mb-3">Factory-direct laptop screen protection</p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-foreground leading-[1.1] tracking-tight">
                The Best Online Store for <span className="text-primary">Laptop Screen Guards</span>
              </h1>
              <p className="mt-4 text-base text-muted-foreground leading-7 max-w-xl">
                Millimeter-exact privacy, matte anti-glare, and blue-light protection for every
                laptop brand and size (11&quot;–18&quot;). Built for zero glare, true color, and
                bubble-free installation.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
                >
                  Shop All Screen Guards <ArrowRight size={16} />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-6 py-3 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors"
                >
                  Custom &amp; Bulk Orders
                </Link>
              </div>
            </div>

            <div
              className="lg:col-span-6 relative"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <div className="rounded-3xl border border-border bg-white p-2.5 shadow-stripe-xl">
                <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-slate-50">
                  {current ? (
                    <img
                      src={current.image}
                      alt={current.title}
                      className="absolute inset-0 h-full w-full object-contain p-3"
                    />
                  ) : settingsLoading ? (
                    <div className="absolute inset-0 animate-pulse bg-muted" />
                  ) : BRAND.heroImage ? (
                    <img
                      src={BRAND.heroImage}
                      alt={BRAND.name || 'Lapshield'}
                      className="absolute inset-0 h-full w-full object-contain p-3"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-primary">
                      <ShieldCheck size={44} />
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-4 px-2 pt-3 pb-1">
                  <span className="text-xs sm:text-sm font-semibold text-foreground truncate">
                    {current?.title ||
                      (settingsLoading
                        ? 'Loading gallery...'
                        : BRAND.heroImage
                          ? BRAND.name || 'Lapshield'
                          : 'Gallery coming soon')}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={prev}
                      disabled={galleryLength <= 1}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border hover:border-primary/40 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Previous image"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-xs text-muted-foreground min-w-8 text-center">
                      {galleryLength ? `${activeIndex + 1}/${galleryLength}` : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={next}
                      disabled={galleryLength <= 1}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border hover:border-primary/40 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Next image"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Trust Strip */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {TRUST_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-2.5 sm:gap-3 rounded-2xl border border-border bg-white/95 px-3 sm:px-4 py-3 sm:py-3.5 shadow-sm"
                >
                  <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Bestsellers (White) */}
      <PageSection tone="white">
        <SectionHeader
          eyebrow="Bestsellers"
          title="Shop Popular"
          highlight="Screen Guards"
          actionLabel={`View all (${products.length})`}
          actionHref="/products"
        />

        {productsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-white overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/11] bg-muted" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-full" />
                  <div className="h-8 bg-muted rounded w-1/2 mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : productsError ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-6 text-center">
            <p className="text-sm text-muted-foreground mb-3">{productsError}</p>
            <button
              type="button"
              onClick={loadProducts}
              className="inline-flex items-center rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            No products available right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={handleAdd} />
            ))}
          </div>
        )}
      </PageSection>

      {/* 3. New Arrivals — 4-Column Fresh-Drop Cards (Tint) */}
      {!productsLoading && !productsError && newArrivals.length > 0 && (
        <PageSection tone="tint">
          <SectionHeader
            eyebrow="Just Landed"
            title="New"
            highlight="Arrivals"
            actionLabel="View all new products"
            actionHref="/products?sort=newest"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {newArrivals.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onAdd={handleAdd}
                badgeLabel="New"
                badgeVariant="navy"
                showBrand
              />
            ))}
          </div>
        </PageSection>
      )}

      {/* 4. Privacy Filters & Matte/Clear Showcase — 4-Column Feature Cards (White) */}
      {(privacyFeatured.length > 0 || finishFeatured.length > 0) && (
        <PageSection tone="white">
          <div className="space-y-10">
            {privacyFeatured.length > 0 && (
              <div>
                <SectionHeader
                  eyebrow="Anti-Spy Protection"
                  title="Privacy"
                  highlight="Screen Filters"
                  description="30° micro-louver viewing angle keeps sensitive work private in offices, cafes, and flights."
                  actionLabel="All Privacy Filters"
                  actionHref="/products?privacy=true"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                  {privacyFeatured.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onAdd={handleAdd}
                      topBarLabel="30° Anti-Spy"
                      buttonVariant="navy"
                      buttonLabel="Add to Cart"
                    />
                  ))}
                </div>
              </div>
            )}

            {finishFeatured.length > 0 && (
              <div>
                <SectionHeader
                  eyebrow="Optical & Anti-Glare"
                  title="Matte & Clear"
                  highlight="Screen Guards"
                  description="Diffuses harsh overhead glare or preserves razor-sharp HD brightness with 9H scratch protection."
                  actionLabel="View All"
                  actionHref="/products?privacy=false"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                  {finishFeatured.map((product) => (
                    <ProductCard key={product.id} product={product} onAdd={handleAdd} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </PageSection>
      )}

      {/* 5. Shop by Brand, Model & Category (Tint) */}
      <PageSection tone="tint" compact>
        <SectionHeader
          eyebrow="Find by device"
          title="Shop by"
          highlight="Device Brand"
          actionLabel="View more"
          actionHref="/products"
        />

        {/* Brand 4-Card Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {brandCards.slice(0, 4).map((b) => (
            <Link
              key={b.name}
              href={b.href}
              className="group flex items-center gap-3.5 rounded-2xl border border-border bg-white p-3.5 shadow-sm hover:border-primary/45 hover:shadow-stripe-md transition-all"
            >
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B172A] text-xs font-extrabold tracking-wider text-white group-hover:bg-primary transition-colors">
                {b.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                  {b.name}
                </div>
                <div className="text-[11px] text-muted-foreground truncate">{b.sub}</div>
              </div>
              <ArrowRight
                size={14}
                className="shrink-0 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-0.5 transition-all"
              />
            </Link>
          ))}
        </div>

        {/* Popular Laptop Models (Max 4) */}
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
              <Laptop size={17} className="text-primary" />
              Popular Laptop Models
            </h3>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View more <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visibleModels.slice(0, 4).map((m) => (
              <Link
                key={m.id}
                href={m.href}
                className="group rounded-2xl border border-border bg-white p-3.5 shadow-sm hover:border-primary/45 hover:shadow-stripe-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="text-sm font-bold text-foreground group-hover:text-primary line-clamp-1 transition-colors">
                    {m.name}
                  </div>
                  {(m.model || m.size) && (
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                      {m.model && (
                        <span className="rounded-md bg-[#0B172A]/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B172A]">
                          {m.model}
                        </span>
                      )}
                      {m.size && <span>{m.size}</span>}
                    </div>
                  )}
                </div>
                <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center justify-between text-xs font-semibold text-primary">
                  <span>View exact-fit guard</span>
                  <ArrowRight
                    size={13}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Shop by Product Category (Max 4) */}
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Shop by Product Category
            </h3>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View more <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {categoryCards.slice(0, 4).map((cat) => {
              const s = cat.slug.toLowerCase();
              const CatIcon = s.includes('privacy')
                ? Eye
                : s.includes('tablet')
                  ? Tablet
                  : s.includes('mobile')
                    ? Smartphone
                    : s.includes('accessor')
                      ? Layers
                      : Laptop;
              return (
                <Link
                  key={cat.title}
                  href={cat.href}
                  className="group rounded-2xl border border-border bg-white p-4 shadow-sm hover:border-primary/45 hover:shadow-stripe-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                        <CatIcon size={17} />
                      </span>
                      {cat.count !== undefined && (
                        <span className="rounded-full bg-[#0B172A]/5 px-2.5 py-0.5 text-[11px] font-bold text-[#0B172A]">
                          {cat.count}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      {cat.title}
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{cat.desc}</p>
                  </div>
                  <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    Explore{' '}
                    <ArrowRight
                      size={13}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </PageSection>

      {/* 6. Why Choose Lapshield + Uncompromising Standards (White) */}
      {(PILLARS.length > 0 || STATS.length > 0) && (
        <PageSection id="why-lapshield" tone="white">
          <SectionHeader
            eyebrow="Lapshield Advantage"
            title="Precision-Crafted for"
            highlight="Your Display"
            description="Engineered for daily durability, crystal-clear viewing, and an exact fit across modern thin-bezel laptops."
            align="center"
          />

          {PILLARS.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PILLARS.map((pillar, idx) => {
                const Icon = PILLAR_ICONS[idx] || ShieldCheck;
                return (
                  <div
                    key={pillar.id}
                    className="rounded-2xl border border-border bg-slate-50/70 p-6"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary mb-4">
                      <Icon size={20} />
                    </div>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Standards Bar */}
          {STATS.length > 0 && (
            <div
              className={`${PILLARS.length > 0 ? 'mt-6' : ''} grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl bg-[#0B172A] px-6 py-6 text-white`}
            >
              {STATS.slice(0, 3).map((stat) => (
                <div key={stat.label} className="text-center">
                  <strong className="block font-display text-2xl sm:text-3xl font-bold text-blue-300">
                    {stat.value}
                  </strong>
                  <span className="mt-1 block text-xs font-medium text-slate-300">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </PageSection>
      )}

      {/* 7. Install Steps (Tint) */}
      {INSTALL_STEPS.length > 0 && (
        <PageSection id="how-to-apply" tone="tint">
          <SectionHeader
            eyebrow="Effortless Application"
            title="Install in"
            highlight="Minutes"
            description="Clean, align, and smooth your guard in three simple steps for a guaranteed zero-bubble finish."
            align="center"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {INSTALL_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-border bg-white p-6 shadow-sm"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  {step.num}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.desc}</p>
              </div>
            ))}
          </div>
        </PageSection>
      )}

      {/* 8. Reviews (White) */}
      {REVIEWS.length > 0 && (
        <PageSection tone="white">
          <SectionHeader
            eyebrow="Customer reviews"
            title="Trusted by"
            highlight="Laptop Users"
            actionLabel="See all reviews"
            actionHref="/reviews"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {REVIEWS.map((review) => (
              <div
                key={review.id}
                className="rounded-2xl border border-border bg-slate-50/60 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex gap-1 text-amber-400 mb-3">
                    {Array.from({ length: review.rating || 5 }).map((_, i) => (
                      <Star key={i} size={14} fill="currentColor" />
                    ))}
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">“{review.quote}”</p>
                </div>
                <div className="mt-4 pt-3 border-t border-border/60">
                  <p className="text-sm font-bold text-foreground">{review.author}</p>
                  <p className="text-xs text-muted-foreground">{review.role}</p>
                </div>
              </div>
            ))}
          </div>
        </PageSection>
      )}

      {/* 9. FAQ Accordion (Tint) */}
      <FaqSection items={HOME_FAQS} />

      {/* 10. CTA Banner (Navy) */}
      <PageSection tone="white" compact>
        <div className="rounded-3xl section-navy px-8 py-10 md:py-12 text-center text-white shadow-stripe-xl">
          <h2 className="font-display text-2xl sm:text-4xl font-bold">
            Find Your <span className="text-blue-300">Perfect Fit</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-6">
            Select your laptop model and screen size for a custom-cut guard, shipped directly from
            our factory to your desk.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0B172A] hover:bg-blue-50 transition-colors"
            >
              View All Products <ArrowRight size={16} />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Custom &amp; Bulk Orders
            </Link>
          </div>
        </div>
      </PageSection>
    </>
  );
}
