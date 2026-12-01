import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Flat tinted squircle glyph — used on marketing pages (landing, features,
 * about) where gradient icons read as decoration. Inside the app itself the
 * glossy gradient IosIcon stays, because that is what real iOS icons look like.
 */
const TINTS = {
  blue: 'bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400',
  green: 'bg-green-500/10 text-green-600 dark:bg-green-400/15 dark:text-green-400',
  purple: 'bg-purple-500/10 text-purple-600 dark:bg-purple-400/15 dark:text-purple-400',
  orange: 'bg-orange-500/10 text-orange-600 dark:bg-orange-400/15 dark:text-orange-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-400',
  pink: 'bg-pink-500/10 text-pink-600 dark:bg-pink-400/15 dark:text-pink-400',
  rose: 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-400',
  cyan: 'bg-cyan-500/10 text-cyan-600 dark:bg-cyan-400/15 dark:text-cyan-400',
  teal: 'bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-400',
  indigo: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400',
} as const;

export type FlatTint = keyof typeof TINTS;

export function FlatIcon({
  icon: Icon,
  tint,
  size = 44,
  className,
}: {
  icon: LucideIcon;
  tint: FlatTint;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn('squircle flex shrink-0 items-center justify-center', TINTS[tint], className)}
      style={{ width: size, height: size }}
    >
      <Icon style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2.1} />
    </div>
  );
}
