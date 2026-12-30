'use client';

import Link from 'next/link';
import { Eye, ShieldCheck, ShoppingBag } from 'lucide-react';
import type { Product } from '@/types';

export function ProductCard({
  product,
  onAdd,
  badgeLabel,
  badgeVariant = 'light',
  showBrand = false,
  topBarLabel,
  buttonVariant = 'primary',
  buttonLabel,
}: {
  product: Product;
  onAdd: (p: Product) => void;
  /** Fallback badge when product.ribbon is empty (or pill text for navy badgeVariant). */
  badgeLabel?: string;
  /** "navy" renders the solid dark "New"-style pill; default stays white outline. */
  badgeVariant?: 'light' | 'navy';
  /** Shows brand eyebrow above product title. */
  showBrand?: boolean;
  /** Optional navy strip above image (e.g. "30° Anti-Spy"); size moves into the strip. */
  topBarLabel?: string;
  /** Footer CTA color style; default primary blue matches Bestsellers / Matte & Clear. */
  buttonVariant?: 'primary' | 'navy';
  /** Footer CTA text when available (defaults to "Add", or "Sold Out" when unavailable). */
  buttonLabel?: string;
}) {
  const unavailable = product.is_available === false;
  const badgeText =
    badgeVariant === 'navy' ? badgeLabel || product.ribbon : product.ribbon || badgeLabel;
  const badgeClass =
    badgeVariant === 'navy'
      ? 'bg-[#0B172A] px-2.5 py-0.5 text-white uppercase tracking-wider'
      : 'bg-white/95 border border-border px-2.5 py-0.5 text-primary shadow-sm';
  const ctaClass =
    buttonVariant === 'navy'
      ? 'bg-[#0B172A] text-white hover:bg-primary'
      : 'bg-primary text-white hover:bg-primary/90';

  return (
    <article
      className={`group rounded-2xl border bg-white overflow-hidden shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col justify-between ${
        topBarLabel
          ? 'border-slate-200 hover:border-[#0B172A]/40'
          : 'border-border hover:border-primary/35'
      }`}
    >
      <div>
        {topBarLabel && (
          <div className="flex items-center justify-between bg-[#0B172A] px-3.5 py-2 text-[11px] font-semibold text-white">
            <span className="inline-flex items-center gap-1.5 text-blue-200">
              <Eye size={12} /> {topBarLabel}
            </span>
            {product.size && <span className="font-mono text-white/90">{product.size}&quot;</span>}
          </div>
        )}
        <Link
          href={`/products/${product.slug}`}
          className={`block relative overflow-hidden ${
            topBarLabel ? 'aspect-[16/10] bg-slate-50' : 'aspect-[16/11] bg-slate-50/80'
          }`}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className={`absolute inset-0 h-full w-full object-contain group-hover:scale-[1.03] transition-transform duration-300 ${
                topBarLabel ? 'p-3' : 'p-3.5'
              }`}
              loading="lazy"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/35">
              <ShieldCheck size={36} />
            </div>
          )}
          {badgeText && (
            <span
              className={`absolute top-2.5 left-2.5 rounded-full text-[10px] font-bold ${badgeClass}`}
            >
              {badgeText}
            </span>
          )}
          {product.size && !topBarLabel && (
            <span className="absolute bottom-2.5 right-2.5 rounded-md bg-[#0B172A]/80 px-2 py-0.5 text-[10px] font-semibold text-white">
              {product.size}&quot;
            </span>
          )}
        </Link>
        <div className="p-4 pb-2">
          {showBrand && product.brand && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-0.5">
              {product.brand}
            </p>
          )}
          <Link href={`/products/${product.slug}`} className="block">
            <h3 className="text-sm font-bold text-foreground line-clamp-2 min-h-[40px] group-hover:text-primary transition-colors">
              {product.name}
            </h3>
          </Link>
          {product.subtitle && (
            <p className="mt-1 text-xs text-muted-foreground line-clamp-1">{product.subtitle}</p>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-border/50 mt-2">
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-base font-extrabold text-foreground">
            ₹{Number(product.price).toFixed(0)}
          </span>
          {product.compare_at_price && product.compare_at_price > product.price && (
            <span className="text-xs text-muted-foreground line-through">
              ₹{Number(product.compare_at_price).toFixed(0)}
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={unavailable}
          onClick={() => {
            if (!unavailable) onAdd(product);
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${ctaClass}`}
        >
          <ShoppingBag size={13} /> {unavailable ? 'Sold Out' : buttonLabel || 'Add'}
        </button>
      </div>
    </article>
  );
}
