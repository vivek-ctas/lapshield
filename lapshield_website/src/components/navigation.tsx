"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Menu, X, ShoppingBag, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/cart";
import { useBrand } from "@/components/site-settings/SiteSettingsProvider";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/laptop-screen-protector" },
  { label: "Reviews", href: "/laptop-privacy-screen-reviews-or-real-customer-ratings" },
  { label: "Contact", href: "/laptop-privacy-screen-guard" },
  { label: "Blog", href: "/blog-list" },
];

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
      </svg>
    ),
  },
  {
    name: "X",
    href: "https://www.twitter.com/",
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
  const [logoError, setLogoError] = useState(false);
  const pathname = usePathname() || "/";
  const { cartCount, openCart } = useCart();
  const BRAND = useBrand();

  useEffect(() => {
    setLogoError(false);
  }, [BRAND.logoUrl]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (pathname.startsWith(href)) return true;
    // Keep nav highlighting when browsing canonical/alias routes.
    const aliases: Record<string, string[]> = {
      "/laptop-screen-protector": ["/products"],
      "/laptop-privacy-screen-reviews-or-real-customer-ratings": ["/reviews"],
      "/laptop-privacy-screen-guard": ["/contact"],
      "/blog-list": ["/blog"],
    };
    return (aliases[href] || []).some((p) => pathname.startsWith(p));
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 py-3 ${
        scrolled
          ? "bg-white/95 backdrop-blur-xl border-b border-border shadow-stripe-xl"
          : "bg-white/90 backdrop-blur-md border-b border-border/80 shadow-stripe"
      }`}
    >
      <div className="container-wide flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center shrink-0" aria-label="Lapshield Home">
          {!logoError && BRAND.logoUrl ? (
            <img
              src={BRAND.logoUrl}
              alt={BRAND.name || "Lapshield"}
              className="h-8 w-auto max-w-[165px] block object-contain brightness-0"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-foreground">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <ShieldCheck size={17} />
              </span>
              {BRAND.name || "Lapshield"}
            </span>
          )}
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm transition-colors duration-200 relative group ${
                isActive(link.href)
                  ? "text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {link.label}
              <span
                className={`absolute -bottom-0.5 left-0 h-px bg-primary transition-all duration-300 ${
                  isActive(link.href) ? "w-full" : "w-0 group-hover:w-full"
                }`}
              />
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1.5">
            {SOCIAL_LINKS.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                aria-label={s.name}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white hover:text-primary transition-colors"
              >
                {s.icon}
              </a>
            ))}
          </div>

          <button
            onClick={openCart}
            className="relative inline-flex items-center gap-2 rounded-full border border-border px-3.5 py-2 text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
            aria-label="Shopping bag"
          >
            <ShoppingBag size={16} />
            <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">
              {cartCount}
            </span>
          </button>
        </div>

        <div className="md:hidden flex items-center gap-3">
          <button
            onClick={openCart}
            className="relative inline-flex items-center justify-center rounded-full border border-border p-2.5 text-foreground"
            aria-label="Shopping bag"
          >
            <ShoppingBag size={18} />
            <span className="absolute -top-1 -right-1 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
              {cartCount}
            </span>
          </button>
          <button onClick={() => setOpen(!open)} className="text-foreground" aria-label="Toggle menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white/95 backdrop-blur-xl border-t border-border px-6 py-6"
          >
            <nav className="flex flex-col gap-5">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`text-sm transition-colors ${
                    isActive(link.href) ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
