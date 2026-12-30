'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowRight, Clock, Search, Tag, X } from 'lucide-react';
import { useProductSearch } from '@/hooks/use-product-search';

const SEARCH_PLACEHOLDER = 'Search by Laptop Model, Device Name, Brand or Model Number...';

function HighlightText({ text, query }: { text: string; query: string }) {
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (!tokens.length) return <>{text}</>;
  const splitRegex = new RegExp(`(${tokens.join('|')})`, 'ig');
  const matchRegex = new RegExp(`^(${tokens.join('|')})$`, 'i');
  const parts = text.split(splitRegex);

  return (
    <>
      {parts.map((part, idx) =>
        matchRegex.test(part) ? (
          <mark key={idx} className="bg-primary/15 text-primary font-semibold rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export default function SearchBar({
  className = '',
  mobileMode = false,
}: {
  className?: string;
  mobileMode?: boolean;
}) {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { query, setQuery, results, loading, error, recentSearches, recordSearch } =
    useProductSearch();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const products = results?.products || [];
  const categories = results?.categories || [];
  const brands = results?.brands || [];
  const hasQuery = query.trim().length >= 2;

  type FlatAction =
    | { kind: 'product'; href: string; id: string }
    | { kind: 'category'; href: string; id: string }
    | { kind: 'brand'; href: string; id: string }
    | { kind: 'all'; href: string; id: string };

  const actions: FlatAction[] = [];
  for (const p of products) {
    actions.push({ kind: 'product', href: `/products/${p.slug}`, id: `opt-prod-${p.id}` });
  }
  for (const c of categories) {
    actions.push({
      kind: 'category',
      href: `/products?category=${encodeURIComponent(c.slug)}`,
      id: `opt-cat-${c.id}`,
    });
  }
  for (const b of brands) {
    actions.push({
      kind: 'brand',
      href: `/products?brand=${encodeURIComponent(b.name)}`,
      id: `opt-brand-${b.id}`,
    });
  }
  if (hasQuery) {
    actions.push({
      kind: 'all',
      href: `/products?q=${encodeURIComponent(query.trim())}`,
      id: 'opt-view-all',
    });
  }

  useEffect(() => {
    setActiveIndex(-1);
  }, [query, results]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navigateTo = (href: string, searchTerm?: string) => {
    if (searchTerm) recordSearch(searchTerm);
    setOpen(false);
    inputRef.current?.blur();
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (activeIndex >= 0 && actions[activeIndex]) {
      navigateTo(actions[activeIndex]!.href, trimmed);
      return;
    }
    if (trimmed) {
      navigateTo(`/products?q=${encodeURIComponent(trimmed)}`, trimmed);
    } else {
      navigateTo('/products');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (actions.length) setActiveIndex((prev) => (prev + 1) % actions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (actions.length) setActiveIndex((prev) => (prev - 1 + actions.length) % actions.length);
    }
  };

  const showDropdown = open && (hasQuery || recentSearches.length > 0);
  const activeOptionId = activeIndex >= 0 ? actions[activeIndex]?.id : undefined;

  const dropdownContent = (
    <div
      id={listboxId}
      role="listbox"
      aria-label="Search suggestions"
      className="divide-y divide-border/70"
    >
      {!hasQuery && recentSearches.length > 0 && (
        <div className="p-3">
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Recent searches
          </p>
          <div className="flex flex-wrap gap-1.5 px-1">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  navigateTo(`/products?q=${encodeURIComponent(term)}`, term);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-foreground hover:border-primary/40 hover:text-primary"
              >
                <Clock size={12} /> {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasQuery && loading && (
        <div className="p-4 space-y-3 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-lg bg-muted shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-2/3 bg-muted rounded" />
                <div className="h-3 w-1/3 bg-muted rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {hasQuery && !loading && error && (
        <div className="p-4 text-xs text-muted-foreground">
          Search is unavailable — press Enter to browse all products.
        </div>
      )}

      {hasQuery && !loading && !error && results && (
        <>
          {results.did_you_mean && (
            <div className="px-4 py-2.5 bg-blue-50/70 text-xs text-foreground">
              Did you mean{' '}
              <button
                type="button"
                onClick={() => setQuery(results.did_you_mean!)}
                className="font-semibold text-primary underline"
              >
                {results.did_you_mean}
              </button>
              ?
            </div>
          )}

          {products.length === 0 && categories.length === 0 && brands.length === 0 ? (
            <div className="p-5 text-center">
              <p className="text-sm font-medium text-foreground">
                No matching screen guards found for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try a brand (Apple, Dell, HP, Lenovo) or screen size (13.3, 14, 16).
              </p>
            </div>
          ) : (
            <>
              {products.length === 0 && (
                <div className="px-4 pt-4 pb-1 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No matching screen guards found for &ldquo;{query.trim()}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Try one of these brands or categories, or browse all products:
                  </p>
                </div>
              )}
              {products.length > 0 && (
                <div className="py-1.5">
                  <p className="px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Products
                  </p>
                  {products.map((p, idx) => {
                    const optId = `opt-prod-${p.id}`;
                    const isSelected = activeOptionId === optId;
                    const meta = [p.brand, p.model_numbers?.[0], p.size ? `${p.size}"` : '']
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <button
                        key={`${p.id}-${idx}`}
                        id={optId}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => navigateTo(`/products/${p.slug}`, query)}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                          isSelected ? 'bg-accent' : 'hover:bg-muted/50'
                        }`}
                      >
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="h-11 w-11 shrink-0 rounded-lg border border-border bg-white object-contain p-1"
                          />
                        ) : (
                          <span className="h-11 w-11 shrink-0 rounded-lg border border-border bg-slate-50 flex items-center justify-center text-[10px] font-bold text-primary">
                            LS
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-medium text-foreground line-clamp-1">
                            <HighlightText text={p.name} query={query} />
                          </p>
                          {meta && (
                            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                              <HighlightText text={meta} query={query} />
                            </p>
                          )}
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-primary whitespace-nowrap">
                          ₹{Number(p.price).toFixed(0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(categories.length > 0 || brands.length > 0) && (
                <div className="py-2 px-4 flex flex-wrap items-center gap-2 bg-muted/20">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      id={`opt-cat-${c.id}`}
                      role="option"
                      aria-selected={activeOptionId === `opt-cat-${c.id}`}
                      type="button"
                      onClick={() =>
                        navigateTo(`/products?category=${encodeURIComponent(c.slug)}`, query)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                    >
                      <Tag size={11} className="text-primary" />{' '}
                      <HighlightText text={c.name} query={query} />
                    </button>
                  ))}
                  {brands.map((b) => (
                    <button
                      key={b.id}
                      id={`opt-brand-${b.id}`}
                      role="option"
                      aria-selected={activeOptionId === `opt-brand-${b.id}`}
                      type="button"
                      onClick={() =>
                        navigateTo(`/products?brand=${encodeURIComponent(b.name)}`, query)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
                    >
                      Brand: <HighlightText text={b.name} query={query} />
                    </button>
                  ))}
                </div>
              )}

              <button
                id="opt-view-all"
                role="option"
                aria-selected={activeOptionId === 'opt-view-all'}
                type="button"
                onClick={() => navigateTo(`/products?q=${encodeURIComponent(query.trim())}`, query)}
                className={`w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-primary transition-colors ${
                  activeOptionId === 'opt-view-all' ? 'bg-accent' : 'hover:bg-muted/40'
                }`}
              >
                <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight size={14} />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );

  // Mobile full-screen search sheet when focused.
  // Portal to <body> because the sticky header uses backdrop-blur, which creates a
  // containing block for position: fixed descendants and would trap the sheet in header height.
  if (mobileMode && open) {
    if (typeof document === 'undefined') return null;
    return createPortal(
      <div ref={containerRef} className="fixed inset-0 z-[75] bg-white flex flex-col">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <form onSubmit={handleSubmit} className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={inputRef}
              type="search"
              autoFocus
              role="combobox"
              aria-expanded={true}
              aria-controls={listboxId}
              aria-activedescendant={activeOptionId}
              aria-autocomplete="list"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={SEARCH_PLACEHOLDER}
              className="h-11 w-full rounded-full border border-primary/40 bg-muted/30 pl-10 pr-9 text-base text-foreground placeholder:text-muted-foreground outline-none focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                <X size={16} />
              </button>
            )}
          </form>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-sm font-medium text-primary px-2 py-1"
          >
            Cancel
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{dropdownContent}</div>
        <div className="sr-only" aria-live="polite">
          {hasQuery && !loading && results
            ? `${products.length} product suggestions available`
            : ''}
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative w-full">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
        />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={SEARCH_PLACEHOLDER}
          className="h-11 w-full rounded-full border border-slate-300 bg-white pl-10 pr-10 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X size={15} />
          </button>
        )}
      </form>

      <div className="sr-only" aria-live="polite">
        {hasQuery && !loading && results ? `${products.length} product suggestions available` : ''}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-border bg-white shadow-stripe-xl z-[60]">
          {dropdownContent}
        </div>
      )}
    </div>
  );
}
