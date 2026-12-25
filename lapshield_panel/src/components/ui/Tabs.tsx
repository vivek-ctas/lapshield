import React from 'react';
import { clsx } from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

export function Tabs({
  tabs,
  value,
  onChange,
  stretch = false,
  variant = 'light',
  label = 'Tabs',
  className,
}: {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  stretch?: boolean;
  variant?: 'light' | 'dark';
  label?: string;
  className?: string;
}) {
  const isDark = variant === 'dark';
  return (
    <div
      role="tablist"
      aria-label={label}
      className={clsx(
        'inline-flex items-center gap-1 rounded-xl border p-1 overflow-x-auto max-w-full',
        isDark ? 'border-white/15 bg-white/10' : 'border-border bg-muted/50',
        stretch && 'w-full grid grid-flow-col auto-cols-fr',
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={clsx(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap cursor-pointer',
              isDark
                ? active
                  ? 'bg-gradient-to-r from-[#2D4DE0] to-[#4C2CE8] text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
                : active
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.icon}
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className={clsx(
                  'rounded-full px-1.5 py-0.2 text-[10px] font-semibold',
                  isDark
                    ? 'bg-white/20 text-white'
                    : 'bg-primary/10 text-primary',
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
