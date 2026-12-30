import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';

export type SectionTone = 'white' | 'tint' | 'navy';

export function PageSection({
  id,
  tone = 'white',
  compact = false,
  className,
  children,
}: {
  id?: string;
  tone?: SectionTone;
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={clsx(
        compact ? 'py-8 md:py-10' : 'py-11 md:py-14',
        tone === 'white' && 'bg-white',
        tone === 'tint' && 'section-tint border-y border-border/60',
        tone === 'navy' && 'section-navy text-white',
        className,
      )}
    >
      <div className="container-wide">{children}</div>
    </section>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  highlight,
  description,
  actionLabel,
  actionHref,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  align?: 'left' | 'center';
}) {
  if (align === 'center') {
    return (
      <div className="max-w-2xl mx-auto text-center mb-7 md:mb-8">
        {eyebrow && <p className="section-label mb-2">{eyebrow}</p>}
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
          {title} {highlight && <span className="text-primary">{highlight}</span>}
        </h2>
        {description && (
          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{description}</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 md:mb-7">
      <div>
        {eyebrow && <p className="section-label mb-1.5">{eyebrow}</p>}
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
          {title} {highlight && <span className="text-primary">{highlight}</span>}
        </h2>
        {description && (
          <p className="mt-1.5 text-sm text-muted-foreground max-w-xl">{description}</p>
        )}
      </div>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:underline shrink-0"
        >
          {actionLabel} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}
