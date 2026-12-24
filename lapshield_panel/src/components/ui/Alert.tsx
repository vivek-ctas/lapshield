import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { clsx } from 'clsx';

type Tone = 'error' | 'success' | 'info';

const styles: Record<Tone, string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-blue-200 bg-blue-50 text-blue-800',
};

export function Alert({
  tone = 'info',
  title,
  message,
  className,
}: {
  tone?: Tone;
  title?: string;
  message: string;
  className?: string;
}) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div
      role="alert"
      className={clsx(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm',
        styles[tone],
        className,
      )}
    >
      <Icon size={18} className="shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <p className={title ? 'mt-0.5 opacity-90' : ''}>{message}</p>
      </div>
    </div>
  );
}
