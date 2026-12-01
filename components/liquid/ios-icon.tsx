import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * iOS-style app icon: squircle with a vertical gradient, glossy top highlight
 * and a white glyph. This is what the dock and the admin pill are made of.
 */
export function IosIcon({
  icon: Icon,
  gradient = 'from-blue-400 to-blue-600',
  size = 48,
  className,
  iconClassName,
}: {
  icon: LucideIcon;
  gradient?: string;
  size?: number;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        'squircle relative flex items-center justify-center overflow-hidden bg-gradient-to-b shadow-ios',
        gradient,
        className
      )}
      style={{ width: size, height: size }}
    >
      {/* glossy highlight */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/45 to-white/0" />
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10 dark:ring-white/10 rounded-[inherit]" />
      <Icon
        className={cn('text-white drop-shadow-sm', iconClassName)}
        style={{ width: size * 0.52, height: size * 0.52 }}
        strokeWidth={2.2}
      />
    </div>
  );
}
