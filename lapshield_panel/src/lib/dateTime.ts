function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toValidDate(value?: string | number | Date | null): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Formats a date value as `DD/MM/YYYY`.
 */
export function formatDate(value?: string | number | Date | null, fallback = '—'): string {
  const d = toValidDate(value);
  if (!d) return fallback;
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Formats time as 24-hour `HH:MM:SS`.
 */
export function formatTime(value?: string | number | Date | null, fallback = ''): string {
  const d = toValidDate(value);
  if (!d) return fallback;
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Formats a date value as 24-hour `DD/MM/YYYY, HH:MM:SS`.
 */
export function formatDateTime(value?: string | number | Date | null, fallback = '—'): string {
  const d = toValidDate(value);
  if (!d) return fallback;
  return `${formatDate(d)}, ${formatTime(d)}`;
}
