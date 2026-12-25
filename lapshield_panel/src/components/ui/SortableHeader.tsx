import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { clsx } from 'clsx';

export function SortableHeader({
  label,
  field,
  sortBy,
  onSort,
  align = 'left',
  className,
}: {
  label: string;
  field: string;
  sortBy: string;
  onSort: (nextSortBy: string) => void;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [currentField, currentDir] = sortBy.split(':');
  const isActive = currentField === field;
  const nextDir = isActive && currentDir === 'asc' ? 'desc' : 'asc';

  return (
    <th className={clsx('px-4 py-3.5', align === 'right' && 'text-right', className)}>
      <button
        type="button"
        onClick={() => onSort(`${field}:${nextDir}`)}
        className={clsx(
          'inline-flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wide transition-colors hover:text-primary',
          isActive ? 'text-primary' : 'text-slate-600',
        )}
      >
        <span>{label}</span>
        {isActive ? (
          currentDir === 'asc' ? (
            <ArrowUp size={13} />
          ) : (
            <ArrowDown size={13} />
          )
        ) : (
          <ArrowUpDown size={12} className="opacity-50" />
        )}
      </button>
    </th>
  );
}
