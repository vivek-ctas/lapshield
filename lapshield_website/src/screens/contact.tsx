'use client';

import { useState } from 'react';
import { ArrowRight, Mail, Phone, MessageCircle, Send } from 'lucide-react';
import { useBrand, useWhatsAppUrl } from '@/components/site-settings/SiteSettingsProvider';
import { useCart } from '@/cart';
import { createPublicLead } from '@/services/leads.service';
import { PageSection } from '@/components/ui/section';

export default function ContactScreen() {
  const { showToast } = useCart();
  const BRAND = useBrand();
  const buildWhatsAppUrl = useWhatsAppUrl();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await createPublicLead(form);
      if (error) throw new Error(error);
      showToast('Inquiry submitted!');
      setForm({ name: '', email: '', message: '' });
    } catch {
      // Static frontend-only fallback: open mailto with prefilled inquiry
      const subject = encodeURIComponent(`Lapshield Sizing / Bulk Inquiry - ${form.name}`);
      const body = encodeURIComponent(
        `Name: ${form.name}\nEmail: ${form.email}\n\nRequest:\n${form.message}`,
      );
      window.location.href = `mailto:${BRAND.email}?subject=${subject}&body=${body}`;
      showToast('Inquiry ready in your email app!');
      setForm({ name: '', email: '', message: '' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-[calc(var(--header-h)+1rem)]">
      {/* Compact Navy Hero */}
      <PageSection tone="white" compact>
        <div className="grid lg:grid-cols-[1.3fr_0.7fr] gap-6 items-center rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg overflow-hidden">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300 mb-2">
              Direct Support
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              <span className="text-blue-400">Custom Cuts</span>, Enterprise Orders
            </h1>
            <p className="mt-2.5 text-sm text-slate-300 leading-6 max-w-xl">
              For millimeter-exact sizing beyond our standard catalog or bulk purchasing for your
              organization, connect directly with our engineering team.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <a
                href="#sizing-form"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
              >
                Send Sizing Inquiry <ArrowRight size={14} />
              </a>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <MessageCircle size={14} /> Chat on WhatsApp
              </a>
            </div>
          </div>
          <div className="hidden sm:block relative aspect-[16/9] rounded-2xl overflow-hidden bg-white/95 border border-white/15">
            <img
              src={BRAND.clearImage}
              alt="Lapshield Clear HD Screen Guard"
              className="absolute inset-0 h-full w-full object-contain p-3"
              loading="lazy"
            />
          </div>
        </div>
      </PageSection>

      {/* Contact Info & Inquiry Form */}
      <PageSection
        id="sizing-form"
        tone="tint"
        compact
        className="scroll-mt-[calc(var(--header-h)+1rem)]"
      >
        <div className="grid lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl border border-border bg-white p-5 sm:p-6 shadow-sm">
              <p className="section-label mb-1.5">Dedicated Assistance</p>
              <h2 className="font-display text-xl font-bold text-foreground mb-2">
                Precision Solutions for Your Display Needs
              </h2>
              <p className="text-xs sm:text-sm leading-6 text-muted-foreground mb-5">
                Our team provides direct support for unique fitment challenges, custom laser cutting
                dimensions, and enterprise volume orders with asset labeling.
              </p>
              <div className="space-y-3 text-sm">
                <a
                  href={`mailto:${BRAND.email}`}
                  className="group flex items-center gap-3 rounded-xl border border-border/70 bg-slate-50/70 p-3 text-foreground hover:border-primary/40 hover:bg-white transition-all"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B172A] text-white group-hover:bg-primary transition-colors">
                    <Mail size={16} />
                  </span>
                  <span className="text-xs sm:text-sm font-medium truncate">{BRAND.email}</span>
                </a>
                <a
                  href={BRAND.phoneHref}
                  className="group flex items-center gap-3 rounded-xl border border-border/70 bg-slate-50/70 p-3 text-foreground hover:border-primary/40 hover:bg-white transition-all"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B172A] text-white group-hover:bg-primary transition-colors">
                    <Phone size={16} />
                  </span>
                  <span className="text-xs sm:text-sm font-medium">+91 {BRAND.phoneDisplay}</span>
                </a>
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-emerald-800 hover:bg-emerald-50 transition-all"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <MessageCircle size={16} />
                  </span>
                  <span className="text-xs sm:text-sm font-semibold">Chat on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <p className="text-sm font-bold text-foreground">Custom & bulk orders</p>
              <p className="mt-1.5 text-xs sm:text-sm leading-6 text-muted-foreground">
                We support custom-cut sizes for any laptop brand/model and bulk orders for teams,
                enterprises, and institutions.
              </p>
            </div>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-border bg-white p-5 sm:p-7 shadow-sm">
            <h2 className="font-display text-xl font-bold text-foreground mb-5">Send an inquiry</h2>
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                  Name
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  required
                  className="w-full rounded-xl border border-input bg-slate-50/50 px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                  Email
                </label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={onChange}
                  required
                  className="w-full rounded-xl border border-input bg-slate-50/50 px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                  Your Request (include display model and dimensions)*
                </label>
                <textarea
                  name="message"
                  value={form.message}
                  onChange={onChange}
                  required
                  rows={5}
                  className="w-full rounded-xl border border-input bg-slate-50/50 px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary/40 resize-y"
                  placeholder="Include your laptop model, display size, or bulk quantity"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                <Send size={15} /> {loading ? 'Submitting...' : 'Submit Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </PageSection>
    </div>
  );
}
