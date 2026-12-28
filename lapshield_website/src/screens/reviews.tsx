"use client";

import { useEffect } from "react";
import { Star, ShieldCheck, BadgeCheck } from "lucide-react";
import { useSiteSettings } from "@/components/site-settings/SiteSettingsProvider";

export default function ReviewsScreen() {
  const { brand: BRAND, sections, isLoading, error, refetch } = useSiteSettings();
  const REVIEWS = sections.reviews;

  useEffect(() => {
    refetch();
  }, [refetch]);
  return (
    <div className="pt-[calc(var(--header-h)+1.5rem)] pb-20">
      <div className="container-wide">
        <div className="grid lg:grid-cols-2 gap-10 items-center rounded-3xl border border-border bg-muted/30 p-8 lg:p-10 mb-14">
          <div>
            <p className="section-label mb-3">/ Verified Performance</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground leading-tight">
              Trusted by <span className="text-primary">Professionals</span>
            </h1>
            <p className="mt-5 text-muted-foreground leading-7 max-w-xl">
              Remote engineers, designers, and IT buyers confirm Lapshield delivers millimeter-exact fit and zero-glare optical clarity, even under harsh office lighting.
            </p>
            <a
              href="#review-cards"
              className="mt-6 inline-flex items-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Read All Reviews
            </a>
          </div>
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-white border border-border">
            <img
              src={BRAND.blueLightImage}
              alt="Lapshield Anti-Blue Light Display Protection"
              className="absolute inset-0 h-full w-full object-contain p-4"
              loading="lazy"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {[
            { icon: Star, title: "4.9/5 Average Rating", desc: "Customers love the fit and finish." },
            { icon: ShieldCheck, title: "Verified Protection", desc: "Scratch resistance and glare control that works." },
            { icon: BadgeCheck, title: "Quality Guaranteed", desc: "Factory-direct quality checks before dispatch." },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-border bg-white p-6 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary"><Icon size={22} /></div>
                <h2 className="font-display text-lg font-semibold text-foreground">{item.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div id="review-cards" className="mb-8 scroll-mt-[calc(var(--header-h)+1rem)]">
          <p className="section-label mb-2">Real Feedback</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            Clarity You Can <span className="text-primary">Trust</span>
          </h2>
        </div>

        {isLoading && REVIEWS.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-white p-7 shadow-sm animate-pulse space-y-3">
                <div className="h-4 w-24 bg-muted rounded" />
                <div className="h-4 w-full bg-muted rounded" />
                <div className="h-4 w-5/6 bg-muted rounded" />
                <div className="h-3 w-1/3 bg-muted rounded mt-6" />
              </div>
            ))}
          </div>
        ) : error && REVIEWS.length === 0 ? (
          <div className="rounded-2xl border border-border bg-muted/30 p-10 text-center">
            <p className="text-muted-foreground mb-4">{error}</p>
            <button type="button" onClick={refetch} className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white">
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {REVIEWS.map((review) => (
              <article key={review.id} className="rounded-2xl border border-border bg-white p-7 shadow-sm">
                <div className="flex gap-1 text-amber-400 mb-4">
                  {Array.from({ length: review.rating || 5 }).map((_, i) => <Star key={i} size={15} fill="currentColor" />)}
                </div>
                <p className="text-sm leading-7 text-muted-foreground">“{review.quote}”</p>
                <div className="mt-6 pt-4 border-t border-border">
                  <p className="text-sm font-semibold text-foreground">{review.author}</p>
                  <p className="text-xs text-muted-foreground">{review.role}</p>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-12 rounded-3xl border border-border bg-white p-8 grid lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center shadow-sm">
          <div>
            <p className="section-label mb-3">— See the Difference</p>
            <p className="text-base leading-7 text-muted-foreground mb-5">
              A side-by-side comparison under harsh overhead lighting demonstrates the dramatic reduction in glare provided by Lapshield matte anti-glare films.
            </p>
            <div className="flex items-start gap-3">
              <ShieldCheck size={20} className="text-primary shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground leading-6">
                <strong className="text-foreground">Our Promise — Guaranteed Optical Clarity:</strong>{" "}
                Every Lapshield screen guard is engineered for zero-bubble application and backed by our factory-direct replacement policy.
              </p>
            </div>
          </div>
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-muted/40 border border-border">
            <img
              src={BRAND.heroImage}
              alt="Lapshield matte anti-glare display comparison"
              className="absolute inset-0 h-full w-full object-contain p-3"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
