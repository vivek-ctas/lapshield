"use client";

import { useState } from "react";
import { Mail, Phone, MessageCircle, Send } from "lucide-react";
import { useBrand, useWhatsAppUrl } from "@/components/site-settings/SiteSettingsProvider";
import { useCart } from "@/cart";
import { createPublicLead } from "@/services/leads.service";

export default function ContactScreen() {
  const { showToast } = useCart();
  const BRAND = useBrand();
  const buildWhatsAppUrl = useWhatsAppUrl();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await createPublicLead(form);
      if (error) throw new Error(error);
      showToast("Inquiry submitted!");
      setForm({ name: "", email: "", message: "" });
    } catch {
      // Static frontend-only fallback: open mailto with prefilled inquiry
      const subject = encodeURIComponent(`Lapshield Sizing / Bulk Inquiry - ${form.name}`);
      const body = encodeURIComponent(
        `Name: ${form.name}\nEmail: ${form.email}\n\nRequest:\n${form.message}`
      );
      window.location.href = `mailto:${BRAND.email}?subject=${subject}&body=${body}`;
      showToast("Inquiry ready in your email app!");
      setForm({ name: "", email: "", message: "" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide">
        <div className="grid lg:grid-cols-2 gap-10 items-center rounded-3xl border border-border bg-muted/30 p-8 lg:p-10 mb-14">
          <div>
            <p className="section-label mb-3">Direct Support</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground leading-tight">
              <span className="text-primary">Custom Cuts</span>, Enterprise Orders
            </h1>
            <p className="mt-5 text-muted-foreground leading-7 max-w-xl">
              For millimeter-exact sizing beyond our standard catalog or bulk purchasing for your organization, connect directly with our engineering team.
            </p>
            <a
              href="#sizing-form"
              className="mt-6 inline-flex items-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Send Sizing Inquiry
            </a>
          </div>
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-white border border-border">
            <img
              src={BRAND.clearImage}
              alt="Lapshield Clear HD Screen Guard"
              className="absolute inset-0 h-full w-full object-contain p-4"
              loading="lazy"
            />
          </div>
        </div>

        <div id="sizing-form" className="grid lg:grid-cols-5 gap-8 items-start scroll-mt-[calc(var(--header-h)+1rem)]">
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl border border-border bg-white p-6">
              <p className="section-label mb-2">Dedicated Assistance</p>
              <h2 className="font-display text-2xl font-semibold text-foreground mb-3">Precision Solutions for Your Display Needs</h2>
              <p className="text-sm leading-7 text-muted-foreground mb-6">
                Our team provides direct support for unique fitment challenges, custom laser cutting dimensions, and enterprise volume orders with asset labeling.
              </p>
              <div className="space-y-4 text-sm">
                <a href={`mailto:${BRAND.email}`} className="flex items-center gap-3 text-muted-foreground hover:text-primary">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Mail size={18} /></span>
                  {BRAND.email}
                </a>
                <a href={BRAND.phoneHref} className="flex items-center gap-3 text-muted-foreground hover:text-primary">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Phone size={18} /></span>
                  +91 {BRAND.phoneDisplay}
                </a>
                <a href={buildWhatsAppUrl()} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-muted-foreground hover:text-primary">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-600"><MessageCircle size={18} /></span>
                  Chat on WhatsApp
                </a>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-muted/30 p-6">
              <p className="text-sm font-semibold text-foreground">Custom & bulk orders</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                We support custom-cut sizes for any laptop brand/model and bulk orders for teams, enterprises, and institutions.
              </p>
            </div>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-border bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-foreground mb-6">Send an inquiry</h2>
            <form onSubmit={onSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Name</label>
                <input name="name" value={form.name} onChange={onChange} required className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40" placeholder="Your name" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Email</label>
                <input name="email" type="email" value={form.email} onChange={onChange} required className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40" placeholder="you@example.com" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Your Request (include display model and dimensions)*</label>
                <textarea name="message" value={form.message} onChange={onChange} required rows={5} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 resize-y" placeholder="Include your laptop model, display size, or bulk quantity" />
              </div>
              <button type="submit" disabled={loading} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors">
                <Send size={16} /> {loading ? "Submitting..." : "Submit Inquiry"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
