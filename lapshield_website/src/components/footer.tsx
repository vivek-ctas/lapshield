"use client";

import Link from "next/link";
import { Globe, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { useBrand, useWhatsAppUrl } from "@/components/site-settings/SiteSettingsProvider";

const catalogLinks = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "Reviews", href: "/reviews" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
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
  const buildWhatsAppUrl = useWhatsAppUrl();

  return (
    <footer className="bg-[#0B172A] text-white border-t border-white/10">
      <div className="h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />

      <div className="container-wide pt-10 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
                <ShieldCheck size={18} />
              </span>
              <span className="text-lg font-display font-bold text-white group-hover:text-blue-300 transition-colors">
                Lapshield Screen Protection
              </span>
            </Link>
            <p className="text-slate-300 text-xs sm:text-sm leading-6 max-w-sm">
              {BRAND.tagline}
            </p>
          </div>

          {/* Catalog */}
          <div className="lg:col-span-2">
            <h4 className="text-xs font-bold tracking-wider uppercase text-blue-300">
              Catalog
            </h4>
            <ul className="mt-3.5 space-y-2.5">
              {catalogLinks.map((link) => (
                <li key={link.href + link.label}>
                  <Link
                    href={link.href}
                    className="text-xs sm:text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-bold tracking-wider uppercase text-blue-300">
              Support
            </h4>
            <div className="mt-3.5 space-y-2.5 text-xs sm:text-sm text-slate-300">
              <a
                href={`mailto:${BRAND.email}`}
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Mail size={14} className="shrink-0 text-blue-400" />
                <span className="truncate">{BRAND.email}</span>
              </a>
              <a
                href={BRAND.phoneHref}
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Phone size={14} className="shrink-0 text-blue-400" />
                <span>Sales &amp; Support : {BRAND.phoneDisplay}</span>
              </a>
              <a
                href="https://lapshield.in/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Globe size={14} className="shrink-0 text-blue-400" />
                <span>{BRAND.website}</span>
              </a>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 mt-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
              >
                <MessageCircle size={13} /> Chat on WhatsApp
              </a>
            </div>
          </div>

          {/* Company & Policies */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-bold tracking-wider uppercase text-blue-300">
              Company &amp; Policies
            </h4>
            <ul className="mt-3.5 space-y-2.5">
              {policyLinks.map((link) => (
                <li key={link.href + link.label}>
                  <Link
                    href={link.href}
                    className="text-xs sm:text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 text-center sm:text-left">
          <span>
            © 2026 Lapshield Screen Protection - Factory-direct display protection with guaranteed bubble-free installation.
          </span>
          <span className="text-blue-300 font-medium shrink-0">
            Precision-Engineered for a Flawless, Exact Fit
          </span>
        </div>
      </div>
    </footer>
  );
}
