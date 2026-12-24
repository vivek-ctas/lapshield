import React from 'react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';

export type KpiTone = 'primary' | 'warning' | 'success' | 'info' | 'danger' | 'neutral';

const toneStyles: Record<KpiTone, { border: string; iconBg: string; valueText: string }> = {
  primary: {
    border: 'border-t-blue-600',
    iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
    valueText: 'text-foreground',
  },
  warning: {
    border: 'border-t-amber-500',
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    valueText: 'text-amber-700',
  },
  success: {
    border: 'border-t-emerald-500',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    valueText: 'text-emerald-700',
  },
  info: {
    border: 'border-t-sky-500',
    iconBg: 'bg-sky-50 text-sky-600 border-sky-100',
    valueText: 'text-foreground',
  },
  danger: {
    border: 'border-t-red-500',
    iconBg: 'bg-red-50 text-red-600 border-red-100',
    valueText: 'text-red-700',
  },
  neutral: {
    border: 'border-t-slate-400',
    iconBg: 'bg-slate-100 text-slate-600 border-slate-200',
    valueText: 'text-foreground',
  },
};

export function KpiCard({
  label,
  value,
  hint,
  icon,
  to,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  to?: string;
  tone?: KpiTone;
}) {
  const style = toneStyles[tone];
  const inner = (
    <div
      className={clsx(
        'rounded-2xl border border-border border-t-4 bg-white p-5 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5',
        style.border,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            {label}
          </p>
          <p className={clsx('mt-2 font-display text-2xl font-bold', style.valueText)}>{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground truncate">{hint}</p>}
        </div>
        {icon && (
          <div
            className={clsx(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
              style.iconBg,
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
}
