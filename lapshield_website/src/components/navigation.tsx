'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { ChevronDown, ChevronRight, Menu, X, ShoppingBag, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '@/cart';
import { useBrand } from '@/components/site-settings/SiteSettingsProvider';
import { fetchCategoryTree } from '@/services/categories.service';
import type { CategoryNode } from '@/types';
import SearchBar from './SearchBar';

const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'Products', href: '/laptop-screen-protector' },
  { label: 'Reviews', href: '/laptop-privacy-screen-reviews-or-real-customer-ratings' },
  { label: 'Contact', href: '/laptop-privacy-screen-guard' },
  { label: 'Blog', href: '/blog' },
];

const SOCIAL_LINKS = [
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/',
    icon: (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
      </svg>
    ),
  },
  {
    name: 'X',
    href: 'https://www.twitter.com/',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
];

export default function Navigation() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [activeCatPath, setActiveCatPath] = useState<string[]>([]);
  const [logoError, setLogoError] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const pathname = usePathname() || '/';
  const { cartCount, openCart } = useCart();
  const BRAND = useBrand();

  // Use admin-configured social URLs from site settings when available, matched to icons by name.
  const socialLinks = (() => {
    const configured = (BRAND.socialLinks || []).filter((s) => s?.name && s?.href);
    if (configured.length === 0) return SOCIAL_LINKS;
    const matched = SOCIAL_LINKS.map((item) => {
      const found = configured.find((c) => {
        const cn = c.name.toLowerCase();
        const iname = item.name.toLowerCase();
        return cn === iname || (item.name === 'X' && cn === 'twitter');
      });
      return found ? { ...item, href: found.href } : null;
    }).filter((s): s is (typeof SOCIAL_LINKS)[number] => Boolean(s));
    return matched.length > 0 ? matched : SOCIAL_LINKS;
  })();

  useEffect(() => {
    setLogoError(false);
  }, [BRAND.logoUrl]);

  useEffect(() => {
    fetchCategoryTree().then(({ categories: tree }) => {
      setCategories(tree);
    });
  }, []);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    const aliases: Record<string, string[]> = {
      '/laptop-screen-protector': ['/products'],
      '/laptop-privacy-screen-reviews-or-real-customer-ratings': ['/reviews'],
      '/laptop-privacy-screen-guard': ['/contact'],
      '/blog': ['/blog-list'],
    };
    return (
      pathname.startsWith(href) || (aliases[href]?.some((a) => pathname.startsWith(a)) ?? false)
    );
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Keep --header-h in sync with the real header height (varies by breakpoint, mobile menu,
  // and desktop nav-row auto-hide on scroll) so page padding, sticky panels and scroll-mt stay clear.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const sync = () => {
      document.documentElement.style.setProperty('--header-h', `${Math.ceil(el.offsetHeight)}px`);
    };
    sync();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const groups = categories.flatMap((main) => main.children || []);

  // Build up to 4 cascading columns from the category tree based on activeCatPath
  const cascadeColumns = (() => {
    const cols: Array<{ title: string; items: CategoryNode[]; depth: number }> = [];
    if (categories.length === 0) return cols;

    let currentItems = categories;
    let currentTitle = 'All Categories';

    for (let depth = 0; depth < 4 && currentItems.length > 0; depth += 1) {
      cols.push({ title: currentTitle, items: currentItems, depth });
      const selectedId = activeCatPath[depth];
      if (!selectedId) break;
      const selectedNode = currentItems.find((c) => c.id === selectedId);
      if (!selectedNode || !selectedNode.children || selectedNode.children.length === 0) {
        break;
      }
      currentTitle = selectedNode.name;
      currentItems = selectedNode.children;
    }
    return cols;
  })();

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'shadow-stripe-xl' : 'shadow-stripe'
      }`}
    >
      {/* Row 1: Deep Navy Top Bar (Logo + Wide Search + Social + Cart) */}
      <div className="bg-[#0B172A] text-white">
        <div className="container-wide py-2.5 flex items-center justify-between gap-3 sm:gap-5">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => setOpen(!open)}
              className="sm:hidden text-white/90 hover:text-white p-1.5 -ml-1.5"
              aria-label="Toggle menu"
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link href="/" className="flex items-center shrink-0" aria-label="Lapshield Home">
              {!logoError && BRAND.logoUrl ? (
                <img
                  src={BRAND.logoUrl}
                  alt={BRAND.name || 'Lapshield'}
                  className="h-8 w-auto max-w-[155px] block object-contain brightness-0 invert"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-white">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                    <ShieldCheck size={17} />
                  </span>
                  {BRAND.name || 'Lapshield'}
                </span>
              )}
            </Link>
          </div>

          {/* Tablet & Desktop wide top search bar */}
          <div className="hidden sm:block flex-1 min-w-0 lg:min-w-[480px] max-w-[720px] text-foreground">
            <SearchBar />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-1">
              {socialLinks.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.name}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-300 hover:bg-white hover:text-[#0B172A] transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>

            <button
              onClick={openCart}
              className="relative inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
              aria-label="Shopping bag"
            >
              <ShoppingBag size={16} />
              <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-primary">
                {cartCount}
              </span>
            </button>

            <button
              onClick={() => setOpen(!open)}
              className="hidden sm:inline-flex lg:hidden text-white/90 hover:text-white p-1.5"
              aria-label="Toggle menu"
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile sticky search bar (Row 2 on phones < 640px) */}
      <div className="sm:hidden border-b border-border/70 px-4 py-2 bg-white/95 backdrop-blur-md">
        <SearchBar mobileMode />
      </div>

      {/* Desktop Row 2: Clean White Navigation + Categories Mega-Menu */}
      <div className="hidden lg:block bg-white/95 backdrop-blur-md border-b border-border/80">
        <nav className="container-wide flex items-center justify-center gap-2 py-2 relative">
          {navLinks.map((link) => {
            if (link.label === 'Products' && categories.length > 0) {
              return (
                <div
                  key={link.href}
                  className="relative"
                  onMouseEnter={() => {
                    setCatMenuOpen(true);
                    setActiveCatPath([]);
                  }}
                  onMouseLeave={() => {
                    setCatMenuOpen(false);
                    setActiveCatPath([]);
                  }}
                >
                  <Link
                    href={link.href}
                    className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm transition-colors duration-200 relative ${
                      isActive(link.href)
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-foreground/75 hover:bg-slate-100 hover:text-foreground'
                    }`}
                  >
                    {link.label}
                    <ChevronDown size={14} />
                  </Link>

                  {catMenuOpen && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 z-[65]">
                      <div className="flex max-w-[92vw] rounded-2xl border border-border bg-white shadow-stripe-xl overflow-hidden">
                        {cascadeColumns.map((col) => {
                          const selectedId = activeCatPath[col.depth];
                          return (
                            <div
                              key={`${col.depth}-${col.title}`}
                              className="w-56 sm:w-60 max-h-[380px] overflow-y-auto border-r border-border/60 last:border-r-0 p-3"
                            >
                              <div className="px-2.5 pb-2 mb-1.5 border-b border-border/50 text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                                {col.title}
                              </div>
                              <ul className="space-y-0.5">
                                {col.items.map((item) => {
                                  const hasChildren = Boolean(
                                    item.children && item.children.length > 0,
                                  );
                                  const isSelected = selectedId === item.id;
                                  return (
                                    <li key={item.id}>
                                      <Link
                                        href={`/products?category=${encodeURIComponent(item.slug)}`}
                                        onMouseEnter={() =>
                                          setActiveCatPath((prev) => [
                                            ...prev.slice(0, col.depth),
                                            item.id,
                                          ])
                                        }
                                        onClick={() => setCatMenuOpen(false)}
                                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                                          isSelected
                                            ? 'bg-primary/10 text-primary font-semibold'
                                            : 'text-foreground/80 hover:bg-slate-50 hover:text-primary'
                                        }`}
                                      >
                                        <span className="truncate">{item.name}</span>
                                        <span className="inline-flex items-center gap-1 shrink-0">
                                          {item.product_count > 0 && (
                                            <span className="text-[10px] font-medium text-muted-foreground/80">
                                              ({item.product_count})
                                            </span>
                                          )}
                                          {hasChildren && (
                                            <ChevronRight
                                              size={13}
                                              className={
                                                isSelected
                                                  ? 'text-primary'
                                                  : 'text-muted-foreground/60'
                                              }
                                            />
                                          )}
                                        </span>
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3.5 py-1.5 text-sm transition-colors duration-200 relative ${
                  isActive(link.href)
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-foreground/75 hover:bg-slate-100 hover:text-foreground'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile / Tablet Drawer Menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white/95 backdrop-blur-xl border-t border-border px-6 py-5 max-h-[75vh] overflow-y-auto"
          >
            <nav className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`text-sm transition-colors ${
                    isActive(link.href)
                      ? 'text-primary font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              {groups.length > 0 && (
                <div className="pt-3 border-t border-border space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Categories
                  </p>
                  {groups.map((grp) => (
                    <div key={grp.id} className="space-y-1">
                      <Link
                        href={`/products?category=${encodeURIComponent(grp.slug)}`}
                        onClick={() => setOpen(false)}
                        className="block text-xs font-semibold text-primary"
                      >
                        {grp.name}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 pl-2">
                        {(grp.children || []).map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/products?category=${encodeURIComponent(sub.slug)}`}
                            onClick={() => setOpen(false)}
                            className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
