import { Link } from "react-router-dom";

import { Mail, Phone, MapPin, ArrowRight, Globe } from "lucide-react";
import { useBrand } from "@/data/site-data";

const productLinks = [
  { label: "All Products", href: "/products" },
  { label: "Reviews", href: "/reviews" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

const supportLinks = [
  { label: "Installation Guide", href: "/#how-to-apply" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
];

export default function Footer() {
  const BRAND = useBrand();
  return (
    <footer className="bg-[#0b1220] text-white">
      <div className="h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

      <div className="container-wide pt-14 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <Link to="/" className="inline-flex items-center mb-5">
              <img src={BRAND.logoUrl} alt={BRAND.name} className="h-10 w-auto object-contain brightness-0 invert" loading="lazy" />
            </Link>
            <p className="text-slate-300 text-sm leading-7 max-w-md">
              {BRAND.tagline} Premium matte, privacy, anti-blue-light, and clear HD screen guards
              made for a perfect fit and everyday protection.
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-300">
              <a href={`mailto:${BRAND.email}`} className="flex items-center gap-3 hover:text-white transition-colors">
                <Mail size={16} className="text-blue-400" /> {BRAND.email}
              </a>
              <a href={BRAND.phoneHref} className="flex items-center gap-3 hover:text-white transition-colors">
                <Phone size={16} className="text-blue-400" /> +91 {BRAND.phoneDisplay}
              </a>
              <a href="https://lapshield.in/" target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-white transition-colors">
                <Globe size={16} className="text-blue-400" /> {BRAND.website}
              </a>
              <div className="flex items-start gap-3">
                <MapPin size={16} className="text-blue-400 mt-0.5" />
                <span>Hyderabad, Telangana, India</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-white/90">Products</h3>
            <ul className="mt-4 space-y-3">
              {productLinks.map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-sm text-slate-300 hover:text-white transition-colors inline-flex items-center gap-2 group">
                    <span className="text-blue-400/70 group-hover:text-blue-400">›</span>{link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-white/90">Support</h3>
            <ul className="mt-4 space-y-3">
              {supportLinks.map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-sm text-slate-300 hover:text-white transition-colors inline-flex items-center gap-2 group">
                    <span className="text-blue-400/70 group-hover:text-blue-400">›</span>{link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-sm font-medium text-white">Need help choosing the right guard?</p>
              <p className="mt-2 text-sm text-slate-300">Message us on WhatsApp for model-fit guidance.</p>
              <a
                href={`https://wa.me/${BRAND.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-300 hover:text-blue-200"
              >
                Chat on WhatsApp <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>Made for laptop protection, clarity, and privacy.</p>
        </div>
      </div>
    </footer>
  );
}
