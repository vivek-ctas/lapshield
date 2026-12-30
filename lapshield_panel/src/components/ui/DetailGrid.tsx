import React from 'react';
import { clsx } from 'clsx';
import { CopyButton } from './CopyButton';

export interface DetailItem {
  label: string;
  value?: React.ReactNode;
  hint?: string;
  mono?: boolean;
  full?: boolean;
  copyValue?: string;
}

export function DetailGrid({ items }: { items: DetailItem[] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className={clsx(
            'rounded-xl border border-border/80 bg-slate-50/70 px-3.5 py-2.5 min-w-0',
            item.full && 'sm:col-span-2',
          )}
        >
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {item.label}
          </dt>
          <dd className="mt-1 flex items-center justify-between gap-2 text-sm text-foreground min-w-0">
            <span
              className={clsx(
                'min-w-0 flex-1',
                item.full ? 'break-words' : 'truncate',
                item.mono && 'font-mono text-xs',
              )}
              title={typeof item.value === 'string' ? item.value : undefined}
            >
              {item.value !== undefined && item.value !== null && item.value !== ''
                ? item.value
                : '—'}
            </span>
            {item.copyValue && <CopyButton value={item.copyValue} className="shrink-0" />}
          </dd>
          {item.hint && <p className="mt-1 text-[11px] text-muted-foreground">{item.hint}</p>}
        </div>
      ))}
    </dl>
  );
}
