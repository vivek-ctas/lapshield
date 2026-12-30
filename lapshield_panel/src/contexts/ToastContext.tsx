import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, Check, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

const TONE_CONFIG: Record<
  ToastTone,
  { label: string; iconBg: string; labelColor: string; barColor: string }
> = {
  success: {
    label: 'SUCCESS',
    iconBg: 'bg-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(52,211,153,0.45)]',
    labelColor: 'text-emerald-400',
    barColor: 'bg-emerald-400',
  },
  error: {
    label: 'ERROR',
    iconBg: 'bg-red-500 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]',
    labelColor: 'text-red-400',
    barColor: 'bg-red-500',
  },
  info: {
    label: 'INFO',
    iconBg: 'bg-blue-500 text-white shadow-[0_0_16px_rgba(59,130,246,0.45)]',
    labelColor: 'text-blue-400',
    barColor: 'bg-blue-500',
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 3500);
    },
    [dismiss],
  );

  const success = useCallback((msg: string) => showToast(msg, 'success'), [showToast]);
  const error = useCallback((msg: string) => showToast(msg, 'error'), [showToast]);
  const info = useCallback((msg: string) => showToast(msg, 'info'), [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((t) => {
          const cfg = TONE_CONFIG[t.tone];
          const Icon = t.tone === 'success' ? Check : t.tone === 'error' ? AlertCircle : Info;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto relative overflow-hidden rounded-2xl border border-slate-700/80 bg-[#151F32] text-white shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center gap-3.5 px-4 py-3.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cfg.iconBg}`}
                >
                  <Icon size={17} strokeWidth={2.5} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${cfg.labelColor}`}>
                    {cfg.label}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-100 leading-snug break-words">
                    {t.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white transition-colors shrink-0"
                  aria-label="Dismiss notification"
                >
                  <X size={14} />
                </button>
              </div>
              <div className={`h-[3px] w-full ${cfg.barColor} opacity-80`} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
