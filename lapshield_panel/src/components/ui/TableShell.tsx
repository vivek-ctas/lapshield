import React from 'react';

export function TableShell({
  children,
  page,
  totalPages,
  totalResults,
  limit = 20,
  onLimitChange,
  onPageChange,
}: {
  children: React.ReactNode;
  page?: number;
  totalPages?: number;
  totalResults?: number;
  limit?: number;
  onLimitChange?: (nextLimit: number) => void;
  onPageChange?: (nextPage: number) => void;
}) {
  const safePage = page ?? 1;
  const safeTotalPages = Math.max(1, totalPages ?? 1);
  const safeTotal = totalResults ?? 0;
  const from = safeTotal === 0 ? 0 : (safePage - 1) * limit + 1;
  const to = Math.min(safeTotal, safePage * limit);

  const showFooter = page !== undefined && onPageChange !== undefined;

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
      <div className="flex-1 min-h-0 overflow-auto">{children}</div>
      {showFooter && (
        <div className="shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border bg-slate-50/90 px-5 py-3 text-xs text-muted-foreground">
          <div className="font-medium">
            Showing{' '}
            <span className="text-foreground">
              {from}–{to}
            </span>{' '}
            of <span className="text-foreground">{safeTotal}</span> · Page{' '}
            <span className="text-foreground">{safePage}</span> of{' '}
            <span className="text-foreground">{safeTotalPages}</span>
          </div>

          <div className="flex items-center gap-2">
            {onLimitChange && (
              <select
                aria-label="Rows per page"
                value={limit}
                onChange={(e) => onLimitChange(Number(e.target.value))}
                className="h-9 rounded-lg border border-border bg-white px-2.5 text-xs text-foreground outline-none focus:border-primary/40"
              >
                {[10, 20, 50, 100].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} / page
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-45"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
              disabled={safePage >= safeTotalPages}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
