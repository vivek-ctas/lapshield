import { clsx } from 'clsx';

type SkeletonVariant = 'row' | 'card' | 'kpi' | 'text' | 'block' | 'circle';

/**
 * Common reusable skeleton primitive (CVH pattern).
 * - Inline variants (`text`, `block`, `circle`) render a single shimmer element.
 * - Group variants (`row`, `card`, `kpi`) render `rows` stacked shimmer elements.
 * - Passing an explicit height in `className` defaults to a single `block`.
 */
export function Skeleton({
  className,
  rows,
  variant,
}: {
  className?: string;
  rows?: number;
  variant?: SkeletonVariant;
}) {
  const hasExplicitSize = /(?:^|\s)(h-|h\[|h-\[)/.test(className || '');
  const resolvedVariant: SkeletonVariant = variant ?? (hasExplicitSize ? 'block' : 'row');
  const resolvedRows =
    rows ??
    (resolvedVariant === 'row' || resolvedVariant === 'card' || resolvedVariant === 'kpi' ? 3 : 1);

  if (resolvedVariant === 'text' || resolvedVariant === 'block' || resolvedVariant === 'circle') {
    return (
      <span
        aria-hidden="true"
        className={clsx(
          'ui-skeleton inline-block',
          resolvedVariant === 'circle'
            ? 'rounded-full'
            : resolvedVariant === 'block'
              ? 'rounded-lg'
              : 'rounded',
          className,
        )}
      />
    );
  }

  const itemClass =
    resolvedVariant === 'card'
      ? 'h-[72px] w-full'
      : resolvedVariant === 'kpi'
        ? 'h-[52px] w-[140px] max-w-full'
        : 'h-3.5 w-full';

  return (
    <div aria-hidden="true" className={clsx('flex w-full flex-col gap-2', className)}>
      {Array.from({ length: resolvedRows }).map((_, i) => (
        <div
          key={i}
          className={clsx(
            'ui-skeleton',
            itemClass,
            resolvedVariant === 'row' && i % 2 === 1 && 'w-4/5',
          )}
        />
      ))}
    </div>
  );
}

/** Reusable table body skeleton rows that keep real <thead> headers intact. */
export function TableSkeletonRows({ columns, rows = 8 }: { columns: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr key={`skeleton-${rowIndex}`} aria-hidden="true" className="border-b border-border">
          {Array.from({ length: columns }, (__, colIndex) => (
            <td key={colIndex} className="px-4 py-3.5">
              <Skeleton
                variant="text"
                className={clsx(
                  'h-3.5',
                  colIndex === 0
                    ? 'w-24'
                    : colIndex === columns - 1
                      ? 'w-14'
                      : 'w-full max-w-[140px]',
                )}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Standalone table chrome skeleton for routes that don't render their own <table> while loading. */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  const headerWidths = ['w-24', 'w-36', 'w-20', 'w-16', 'w-20'];
  const cellWidths = ['w-24', 'w-40', 'w-16', 'w-12', 'w-14'];

  return (
    <div
      role="status"
      aria-label="Loading table"
      className="flex-1 min-h-0 flex flex-col rounded-2xl border border-border bg-white overflow-hidden shadow-sm"
    >
      <div className="flex items-center gap-6 border-b border-border bg-slate-100 px-5 py-3.5">
        {headerWidths.map((w, i) => (
          <Skeleton key={i} variant="text" className={clsx('h-3', w)} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="flex items-center gap-6 border-b border-border px-5 py-3.5 last:border-b-0"
        >
          {cellWidths.map((w, colIndex) => (
            <Skeleton key={colIndex} variant="text" className={clsx('h-3.5', w)} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Reusable chart/panel skeleton using the shared Skeleton primitive. */
export function ChartSkeleton({ height = 'h-64' }: { height?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className="rounded-2xl border border-border bg-white p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton variant="text" className="h-4 w-36" />
          <Skeleton variant="text" className="h-3 w-48" />
        </div>
        <Skeleton variant="card" className="h-8 w-24 rounded-lg" />
      </div>
      <Skeleton variant="card" className={clsx('w-full rounded-xl', height)} />
    </div>
  );
}

/** Reusable snapshot list card skeleton. */
export function ListCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading list"
      className="rounded-2xl border border-border bg-white p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <Skeleton variant="text" className="h-4 w-32" />
        <Skeleton variant="text" className="h-3 w-14" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-0 last:pb-0"
          >
            <div className="space-y-1.5 flex-1">
              <Skeleton variant="text" className="h-3.5 w-3/5" />
              <Skeleton variant="text" className="h-3 w-2/5" />
            </div>
            <Skeleton variant="text" className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
