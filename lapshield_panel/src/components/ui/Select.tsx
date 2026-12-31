import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { clsx } from 'clsx';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  variant?: 'field' | 'toolbar';
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  disabled?: boolean;
  invalid?: boolean;
  searchable?: boolean;
  className?: string;
  menuClassName?: string;
  ariaLabel?: string;
  id?: string;
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  variant = 'field',
  size = 'md',
  icon,
  disabled = false,
  invalid = false,
  searchable,
  className,
  menuClassName,
  ariaLabel,
  id,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
    maxHeight: number;
  }>({ top: 0, left: 0, width: 180, openUp: false, maxHeight: 260 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const showSearch = searchable ?? options.length > 8;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minMenuWidth = variant === 'toolbar' ? Math.max(rect.width, 180) : rect.width;
    const maxAllowedWidth = Math.min(minMenuWidth, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - maxAllowedWidth - 8));

    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUp = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(280, openUp ? spaceAbove : spaceBelow));

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width: maxAllowedWidth,
      openUp,
      maxHeight,
    });
  };

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    updatePosition();
    if (showSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      updatePosition();
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', onScroll, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, showSearch, variant]);

  const handleSelect = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const triggerClasses =
    variant === 'toolbar'
      ? clsx(
          'inline-flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-50',
          open && 'border-white/40 bg-white/20',
          className,
        )
      : clsx(
          'inline-flex w-full items-center justify-between gap-2 border bg-white text-left text-foreground outline-none transition-colors focus:ring-2 focus:ring-primary/20 focus:border-primary/40 disabled:cursor-not-allowed disabled:bg-muted/50 disabled:opacity-60',
          size === 'sm'
            ? 'h-9 rounded-lg border-border px-2.5 text-xs'
            : 'rounded-xl border-input px-3.5 py-2.5 text-sm',
          invalid && 'border-destructive focus:border-destructive focus:ring-destructive/20',
          open && !invalid && 'border-primary/40 ring-2 ring-primary/20',
          className,
        );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={triggerClasses}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {icon && <span className="shrink-0 opacity-80">{icon}</span>}
          <span
            className={clsx(
              'truncate',
              !selectedOption &&
                (variant === 'toolbar' ? 'text-slate-300' : 'text-muted-foreground'),
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={variant === 'toolbar' || size === 'sm' ? 13 : 15}
          className={clsx(
            'shrink-0 transition-transform duration-150',
            variant === 'toolbar' ? 'text-slate-300' : 'text-slate-400',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUp ? 'translateY(-100%)' : undefined,
              zIndex: 100,
            }}
            className={clsx(
              'overflow-hidden rounded-xl border border-border bg-white shadow-[0_12px_32px_rgba(11,23,42,0.16)]',
              menuClassName,
            )}
          >
            {showSearch && (
              <div className="border-b border-border bg-slate-50/70 p-2">
                <div className="relative">
                  <Search
                    size={13}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full rounded-lg border border-input bg-white py-1.5 pl-7 pr-2.5 text-xs text-foreground outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
                  />
                </div>
              </div>
            )}

            <div
              className="overflow-y-auto p-1"
              style={{ maxHeight: coords.maxHeight - (showSearch ? 48 : 0) }}
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-2.5 text-center text-xs text-muted-foreground">
                  No options found
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onClick={() => handleSelect(opt)}
                      className={clsx(
                        'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                        opt.disabled
                          ? 'cursor-not-allowed text-muted-foreground opacity-50'
                          : isSelected
                            ? 'bg-primary/10 font-semibold text-primary'
                            : 'text-foreground hover:bg-slate-100',
                      )}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check size={13} className="shrink-0 text-primary" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
