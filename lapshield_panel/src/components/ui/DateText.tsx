import React from 'react';
import { clsx } from 'clsx';
import { formatDate, formatDateTime, formatTime } from '@/lib/dateTime';

interface DateTextProps {
  value?: string | number | Date | null;
  showTime?: boolean;
  inline?: boolean;
  fallback?: string;
  className?: string;
}

/**
 * Reusable date/time display component using consistent DD/MM/YYYY formatting.
 */
export function DateText({
  value,
  showTime = false,
  inline = true,
  fallback = '—',
  className,
}: DateTextProps) {
  const dateStr = formatDate(value, fallback);
  const sizeClass = /\btext-(xs|sm|base|lg|xl|\[)/.test(className || '') ? '' : 'text-sm';

  if (dateStr === fallback) {
    return <span className={clsx(sizeClass, 'text-muted-foreground', className)}>{fallback}</span>;
  }

  const timeStr = showTime ? formatTime(value) : '';
  const fullTitle = formatDateTime(value);

  if (inline || !showTime) {
    return (
      <span
        title={fullTitle}
        className={clsx(sizeClass, 'text-muted-foreground whitespace-nowrap', className)}
      >
        {showTime ? fullTitle : dateStr}
      </span>
    );
  }

  return (
    <div title={fullTitle} className={clsx('whitespace-nowrap', className)}>
      <div
        className={clsx(
          /\btext-(xs|sm|base|lg|xl|\[)/.test(className || '') ? '' : 'text-sm',
          'font-medium text-foreground',
        )}
      >
        {dateStr}
      </div>
      <div className="text-xs text-muted-foreground">{timeStr}</div>
    </div>
  );
}
