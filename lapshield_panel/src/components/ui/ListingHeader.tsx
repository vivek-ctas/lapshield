import React from 'react';
import { Search } from 'lucide-react';

export function ListingHeader({
  icon,
  title,
  subtitle,
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  searchControl,
  filters,
  tabs,
  actions,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** CVH-style row 2 search input rendered to the left of filters. */
  searchControl?: React.ReactNode;
  filters?: React.ReactNode;
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const showControlsRow = Boolean(searchControl || filters);

  return (
    <div className="space-y-3">
      <header className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-[#0B172A] px-5 py-3.5 text-white shadow-sm xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3 xl:gap-4 min-w-0">
          <div
            className={
              tabs
                ? 'flex items-center gap-3 min-w-0 xl:w-[275px] xl:shrink-0'
                : 'flex items-center gap-3 min-w-0'
            }
          >
            {icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-300">
                {icon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {title}
                </h1>
              </div>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-300 truncate" title={subtitle}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {tabs && (
            <div className="flex min-w-0 items-center gap-3">
              <div className="hidden h-6 w-px shrink-0 bg-white/20 sm:block" aria-hidden="true" />
              <div className="min-w-0 shrink-0">{tabs}</div>
            </div>
          )}
        </div>

        {(onSearchChange || actions) && (
          <div className="flex flex-wrap items-center gap-2.5 xl:shrink-0">
            {onSearchChange && (
              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300"
                />
                <input
                  type="text"
                  value={search || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3.5 py-2 text-sm text-white placeholder:text-slate-300/80 outline-none focus:border-blue-400 focus:bg-white/15 transition-colors"
                />
              </div>
            )}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
      </header>

      {showControlsRow && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/80 bg-[#152440] px-4 py-2.5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
          {searchControl && <div className="w-full sm:w-[300px] lg:w-[320px]">{searchControl}</div>}
          {filters && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
              {filters}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
