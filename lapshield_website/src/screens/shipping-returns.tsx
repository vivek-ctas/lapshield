'use client';

import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import {
  useBrand,
  useShipping,
  useWhatsAppUrl,
} from '@/components/site-settings/SiteSettingsProvider';

export default function ShippingReturnsScreen() {
  const BRAND = useBrand();
  const shipping = useShipping();
  const buildWhatsAppUrl = useWhatsAppUrl();

  return (
    <main className="pt-[calc(var(--header-h)+1rem)] pb-16">
      <div className="container-wide max-w-3xl space-y-6">
        <div className="rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300 mb-1.5">
            Delivery &amp; Support
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
            Shipping &amp; <span className="text-blue-400">Returns</span>
          </h1>
          <p className="text-sm text-slate-300 leading-6">
            Everything you need to know about delivery, shipping charges, and our support policy for
            Lapshield screen protectors.
          </p>
        </div>

        <section className="rounded-2xl border border-border bg-white p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-foreground">
            Shipping &amp; Delivery
          </h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <span className="font-semibold text-foreground">Method:</span>{' '}
              {shipping.method_label || 'Pan-India tracked courier'}
            </li>
            <li>
              <span className="font-semibold text-foreground">Shipping fee:</span> ₹
              {Number(shipping.shipping_fee || 0).toFixed(2)} per order
            </li>
            <li>
              <span className="font-semibold text-foreground">Free shipping:</span> Orders with{' '}
              {Number(shipping.free_shipping_min_items || 3)}+ units ship free across India.
            </li>
            <li>
              <span className="font-semibold text-foreground">Dispatch:</span> Orders are dispatched
              after quality check and laser-cutting; tracking links are shared via SMS and email.
            </li>
            <li>
              <span className="font-semibold text-foreground">Timelines:</span> Delivery timelines
              may vary by location and can change without prior notice.
            </li>
          </ul>
        </section>

        <section
          id="returns"
          className="rounded-2xl border border-border bg-white p-6 space-y-4 scroll-mt-[calc(var(--header-h)+1rem)]"
        >
          <h2 className="font-display text-xl font-bold text-foreground">Returns &amp; Support</h2>
          <p className="text-sm text-muted-foreground leading-7">
            If your screen guard arrives damaged, defective, or doesn&apos;t fit your device, reach
            out to our support team with your order ID and photos. We&apos;ll help you with a
            replacement or resolution — no complicated forms, no runaround.
          </p>
          <p className="text-sm text-muted-foreground leading-7">
            For custom-sized orders, please confirm your laptop model number and screen dimensions
            before placing the order. Custom-cut guards are made to order, so double-check
            compatibility using the checker on every product page.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={buildWhatsAppUrl(
                'Hi Lapshield, I need help with shipping or a return for my order.',
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              <MessageCircle size={15} /> Chat on WhatsApp
            </a>
            <a
              href={`mailto:${BRAND.email}`}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 transition-colors"
            >
              Email Support
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 transition-colors"
            >
              Contact Form
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-white p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-foreground">Policies</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </Link>{' '}
              — how we collect and use your information.
            </li>
            <li>
              <Link href="/terms" className="text-primary hover:underline">
                Terms &amp; Conditions
              </Link>{' '}
              — use of the site, pricing, availability, and shipping timelines.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
