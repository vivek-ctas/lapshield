import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  toolbar,
  children,
  footer,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* Dimmed + blurred backdrop: clicking anywhere outside the panel closes the drawer */}
      <div
        className="fixed inset-0 bg-[rgba(13,27,42,0.45)] backdrop-blur-[2px] transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="pointer-events-none fixed inset-0 flex justify-end overflow-hidden">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`pointer-events-auto flex h-full w-full ${maxWidth} flex-col border-l border-slate-800/20 bg-[#F4F6F9] shadow-[-12px_0_40px_rgba(13,27,42,0.18)]`}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-5 py-4 bg-[#0B172A] text-white">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">{title}</h2>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-300 truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>

          {toolbar && (
            <div className="bg-white border-b border-border px-5 py-2.5">{toolbar}</div>
          )}

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-white px-5 py-3.5">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
