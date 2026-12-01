import React from 'react';
import { cn } from '@/lib/utils';

export function AuroraMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <div
      className={cn(
        'inline-flex items-center justify-center rounded-lg border border-border-strong bg-elevated text-fg shrink-0 select-none',
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.58)}
        height={Math.round(size * 0.58)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.75L20.25 19.25H16.4L14.55 15.25H9.45L7.6 19.25H3.75L12 2.75ZM12 8.2L10.45 12.1H13.55L12 8.2Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}
