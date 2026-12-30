import React, { useState } from 'react';
import { X } from 'lucide-react';
import { inputClass } from '@/components/ui';
import { clsx } from 'clsx';

/**
 * Tag input with normalisation on commit (Enter / comma / blur / paste) (§5).
 * Chips deduplicate case-insensitively and can be removed individually.
 */
export function TagInput({
  values,
  onChange,
  normalize,
  placeholder,
  ariaLabel,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  normalize: (raw: string) => string | null;
  placeholder?: string;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState('');

  const commit = (rawText: string) => {
    const parts = rawText.split(/[,|]+/);
    const next = [...values];
    for (const part of parts) {
      const norm = normalize(part);
      if (norm && !next.some((v) => v.toLowerCase() === norm.toLowerCase())) {
        next.push(norm);
      }
    }
    setDraft('');
    if (next.length !== values.length) onChange(next);
  };

  const removeAt = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-input bg-white px-2.5 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      {values.map((tag, idx) => (
        <span
          key={`${tag}-${idx}`}
          className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary"
        >
          {tag}
          <button
            type="button"
            onClick={() => removeAt(idx)}
            aria-label={`Remove ${tag}`}
            className="rounded-full p-0.5 text-primary/70 hover:bg-primary/10 hover:text-primary"
          >
            <X size={11} />
          </button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        aria-label={ariaLabel}
        placeholder={values.length === 0 ? placeholder : ''}
        onChange={(e) => {
          const val = e.target.value;
          if (val.includes(',') || val.includes('|')) {
            commit(val);
          } else {
            setDraft(val);
          }
        }}
        onBlur={() => {
          if (draft.trim()) commit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            if (draft.trim()) commit(draft);
          } else if (e.key === 'Backspace' && !draft && values.length > 0) {
            removeAt(values.length - 1);
          }
        }}
        className={clsx(
          inputClass,
          'min-w-[140px] flex-1 border-0 bg-transparent px-1 py-1 shadow-none focus:ring-0 focus:border-0',
        )}
      />
    </div>
  );
}
