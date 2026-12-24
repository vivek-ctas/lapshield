import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { clsx } from 'clsx';

export function BrandLogo({
  inverted = false,
  size = 'md',
  className,
}: {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8';

  if (!imgError) {
    return (
      <img
        src="/logo.avif"
        alt="Lapshield"
        onError={() => setImgError(true)}
        className={clsx(
          heightClass,
          'w-auto object-contain block',
          inverted && 'brightness-0 invert',
          className,
        )}
      />
    );
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-2 font-display font-bold tracking-tight',
        size === 'lg' ? 'text-xl' : 'text-base',
        inverted ? 'text-white' : 'text-foreground',
        className,
      )}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
        <ShieldCheck size={17} />
      </span>
      Lapshield
    </span>
  );
}
