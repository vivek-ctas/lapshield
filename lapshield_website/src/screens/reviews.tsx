'use client';

import Link from 'next/link';
import { ArrowRight, Star, ShieldCheck, BadgeCheck } from 'lucide-react';
import { useSiteSettings } from '@/components/site-settings/SiteSettingsProvider';
import { PageSection, SectionHeader } from '@/components/ui/section';

export default function ReviewsScreen() {
  // SiteSettingsProvider already SSRs initialData via layout (and fetches on client if missing).
  const { brand: BRAND, sections, isLoading, error, refetch } = useSiteSettings();
  const REVIEWS = sections.reviews;

  return (
    <div className="pt-[calc(var(--header-h)+1rem)]">
      {/* Compact Navy Hero + 3 Trust Highlights */}
      <PageSection tone="white" compact>
        <div className="grid lg:grid-cols-[1.3fr_0.7fr] gap-6 items-center rounded-3xl bg-[#0B172A] px-6 py-6 lg:px-8 lg:py-7 text-white shadow-stripe-lg overflow-hidden">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-300 mb-2">
              / Verified Performance
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
              Trusted by <span className="text-blue-400">Professionals</span>
            </h1>
            <p className="mt-2.5 text-sm text-slate-300 leading-6 max-w-xl">
              Remote engineers, designers, and IT buyers confirm Lapshield delivers millimeter-exact
              fit and zero-glare optical clarity, even under harsh office lighting.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <a
                href="#review-cards"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
              >
                Read All Reviews
              </a>
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                Shop Screen Guards <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <div className="hidden sm:block relative aspect-[16/9] rounded-2xl overflow-hidden bg-white/95 border border-white/15">
            <img
              src={BRAND.blueLightImage}
              alt="Lapshield Anti-Blue Light Display Protection"
              className="absolute inset-0 h-full w-full object-contain p-3"
              loading="lazy"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              icon: Star,
              title: '4.9/5 Average Rating',
              desc: 'Customers love the fit and finish.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Protection',
              desc: 'Scratch resistance and glare control that works.',
            },
            {
              icon: BadgeCheck,
              title: 'Quality Guaranteed',
              desc: 'Factory-direct quality checks before dispatch.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3.5 rounded-2xl border border-border bg-white p-4 shadow-sm"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B172A] text-white">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-foreground">{item.title}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </PageSection>

      {/* Customer Review Cards */}
      <PageSection
        id="review-cards"
        tone="tint"
        compact
        className="scroll-mt-[calc(var(--header-h)+1rem)]"
      >
        <SectionHeader
          eyebrow="Real Feedback"
          title="Clarity You Can"
          highlight="Trust"
          actionLabel="Browse products"
          actionHref="/products"
        />

        {isLoading && REVIEWS.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-white p-5 shadow-sm animate-pulse space-y-3"
              >
                <div className="h-4 w-24 bg-muted rounded" />
                <div className="h-4 w-full bg-muted rounded" />
                <div className="h-4 w-5/6 bg-muted rounded" />
                <div className="h-3 w-1/3 bg-muted rounded mt-4" />
              </div>
            ))}
          </div>
        ) : error && REVIEWS.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white p-8 text-center">
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
            >
              Retry
            </button>
          </div>
        ) : REVIEWS.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-muted-foreground">
            No customer reviews published yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {REVIEWS.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-border bg-white p-5 shadow-sm hover:border-primary/35 hover:shadow-stripe-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex gap-0.5 text-amber-400">
                      {Array.from({ length: review.rating || 5 }).map((_, i) => (
                        <Star key={i} size={14} fill="currentColor" />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                      <BadgeCheck size={11} /> Verified Buyer
                    </span>
                  </div>
                  <p className="text-sm leading-6 text-foreground/85">“{review.quote}”</p>
                </div>
                <div className="mt-4 pt-3.5 border-t border-border/70 flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B172A] text-xs font-bold text-white">
                    {(review.author || 'L').slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{review.author}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{review.role}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </PageSection>

      {/* See the Difference */}
      <PageSection tone="white" compact>
        <div className="rounded-3xl border border-border bg-slate-50/70 p-6 lg:p-8 grid lg:grid-cols-[1.15fr_0.85fr] gap-6 items-center shadow-sm">
          <div>
            <p className="section-label mb-2">— See the Difference</p>
            <p className="text-sm sm:text-base leading-6 text-muted-foreground mb-4">
              A side-by-side comparison under harsh overhead lighting demonstrates the dramatic
              reduction in glare provided by Lapshield matte anti-glare films.
            </p>
            <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-white p-4">
              <ShieldCheck size={18} className="text-primary shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-muted-foreground leading-6">
                <strong className="text-foreground">
                  Our Promise — Guaranteed Optical Clarity:
                </strong>{' '}
                Every Lapshield screen guard is engineered for zero-bubble application and backed by
                our factory-direct replacement policy.
              </p>
            </div>
            <div className="mt-4">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-full bg-[#0B172A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary transition-colors"
              >
                Explore All Screen Guards <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-white border border-border">
            <img
              src={BRAND.heroImage}
              alt="Lapshield matte anti-glare display comparison"
              className="absolute inset-0 h-full w-full object-contain p-3"
              loading="lazy"
            />
          </div>
        </div>
      </PageSection>
    </div>
  );
}
