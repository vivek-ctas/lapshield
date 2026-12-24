import React, { useEffect, useRef } from 'react';
import { clsx } from 'clsx';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  invalid?: boolean;
  variant?: 'dark' | 'light';
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  autoFocus = false,
  invalid = false,
  variant = 'dark',
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocus) {
      inputsRef.current[0]?.focus();
    }
  }, [autoFocus]);

  const focusBox = (idx: number) => {
    const target = inputsRef.current[Math.max(0, Math.min(length - 1, idx))];
    target?.focus();
    target?.select();
  };

  const handleChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = digits.map((d, i) => (i === idx ? '' : d)).join('');
      onChange(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, length);
      onChange(pasted);
      focusBox(Math.min(pasted.length, length - 1));
      return;
    }

    const nextArr = [...digits];
    nextArr[idx] = clean;
    onChange(nextArr.join(''));
    if (idx < length - 1) {
      focusBox(idx + 1);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const nextArr = [...digits];
        nextArr[idx] = '';
        onChange(nextArr.join(''));
      } else if (idx > 0) {
        const nextArr = [...digits];
        nextArr[idx - 1] = '';
        onChange(nextArr.join(''));
        focusBox(idx - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      focusBox(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      focusBox(idx + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    focusBox(Math.min(pasted.length - 1, length - 1));
  };

  return (
    <div className="grid grid-cols-6 gap-2.5">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          aria-label={`OTP digit ${idx + 1}`}
          aria-invalid={invalid || undefined}
          className={clsx(
            'h-12 w-full rounded-xl border text-center font-mono text-lg font-semibold outline-none transition-all',
            variant === 'dark'
              ? invalid
                ? 'border-red-500 bg-[#0D1729] text-white focus:border-red-400 focus:ring-2 focus:ring-red-500/25'
                : 'border-slate-700/80 bg-[#0D1729] text-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25'
              : invalid
                ? 'border-destructive bg-white text-foreground focus:border-destructive focus:ring-2 focus:ring-destructive/20'
                : 'border-input bg-white text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20',
          )}
        />
      ))}
    </div>
  );
}
