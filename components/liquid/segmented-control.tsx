'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

/**
 * iOS segmented control with a spring-animated sliding thumb.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  labels,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  labels?: Record<T, string>;
}) {
  return (
    <div
      className={cn(
        'glass-subtle relative grid rounded-full p-1',
        className
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="tablist"
    >
      {options.map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt)}
            className={cn(
              'relative z-10 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors duration-200',
              active ? 'text-foreground' : 'text-foreground/50 hover:text-foreground/80'
            )}
          >
            {active && (
              <motion.span
                layoutId="segmented-thumb"
                className="glass-strong absolute inset-0 -z-10 rounded-full shadow-ios"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            {labels?.[opt] ?? opt}
          </button>
        );
      })}
    </div>
  );
}
