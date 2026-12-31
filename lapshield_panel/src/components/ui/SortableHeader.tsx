import { ArrowDown, ArrowUp, ArrowUpDown, GripVertical } from 'lucide-react';
import { clsx } from 'clsx';

export function SortableHeader({
  label,
  field,
  sortBy,
  onSort,
  align = 'left',
  className,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  label: string;
  field: string;
  sortBy: string;
  onSort: (nextSortBy: string) => void;
  align?: 'left' | 'right';
  className?: string;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLTableCellElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLTableCellElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLTableCellElement>) => void;
  onDragEnd?: () => void;
}) {
  const [currentField, currentDir] = sortBy.split(':');
  const isActive = currentField === field;
  const nextDir = isActive && currentDir === 'asc' ? 'desc' : 'asc';

  return (
    <th
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={clsx(
        'px-4 py-3.5',
        align === 'right' && 'text-right',
        draggable && 'cursor-grab active:cursor-grabbing select-none',
        className,
      )}
    >
      <div className="inline-flex items-center gap-1">
        {draggable && (
          <GripVertical size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
        )}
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
      </div>
    </th>
  );
}
