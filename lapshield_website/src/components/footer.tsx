"use client";

import Link from "next/link";
import { useBrand } from "@/components/site-settings/SiteSettingsProvider";

const catalogLinks = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/laptop-screen-protector" },
  { label: "Reviews", href: "/laptop-privacy-screen-reviews-or-real-customer-ratings" },
  { label: "Contact", href: "/laptop-privacy-screen-guard" },
];

const policyLinks = [
  { label: "About Us", href: "/#why-lapshield" },
  { label: "Shipping & Delivery", href: "/shipping-returns" },
  { label: "Returns & Support", href: "/shipping-returns#returns" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
];

export default function Footer() {
  const BRAND = useBrand();
  return (
    <footer className="bg-[#0b1220] text-white">
      <div className="h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

      <div className="container-wide pt-14 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10" style={{ gridTemplateColumns: undefined }}>
          <div className="md:col-span-4">
            <h3 className="text-[22px] font-display font-bold text-white mb-3">
              Lapshield Screen Protection
            </h3>
            <p className="text-slate-300 text-sm leading-7 max-w-md">{BRAND.tagline}</p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-sm font-semibold tracking-wide uppercase text-white/90">Catalog</h4>
            <ul className="mt-4 space-y-3">
              {catalogLinks.map((link) => (
                <li key={link.href + link.label}>
                  <Link href={link.href} className="text-sm text-slate-300 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-sm font-semibold tracking-wide uppercase text-white/90">Support</h4>
            <div className="mt-4 space-y-3 text-sm text-slate-300">
              <a href={`mailto:${BRAND.email}`} className="block hover:text-white transition-colors">
                {BRAND.email}
              </a>
              <a href={BRAND.phoneHref} className="block hover:text-white transition-colors">
                Sales &amp; Support : {BRAND.phoneDisplay}
              </a>
              <a href="https://lapshield.in/" target="_blank" rel="noreferrer" className="block hover:text-white transition-colors">
                {BRAND.website}
              </a>
            </div>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-sm font-semibold tracking-wide uppercase text-white/90">Company &amp; Policies</h4>
            <ul className="mt-4 space-y-3">
              {policyLinks.map((link) => (
                <li key={link.href + link.label}>
                  <Link href={link.href} className="text-sm text-slate-300 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span>© 2026 Lapshield Screen Protection - Factory-direct display protection with guaranteed bubble-free installation.</span>
          <span className="text-blue-300">Precision-Engineered for a Flawless, Exact Fit</span>
        </div>
      </div>
    </footer>
  );
}
