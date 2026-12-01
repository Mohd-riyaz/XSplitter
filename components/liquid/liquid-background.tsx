import { cn } from '@/lib/utils';

/**
 * Nearly-flat backdrop: a single soft tint at the top, like Apple's
 * product-page backgrounds. No blobs, no animation — restraint reads premium.
 */
export function LiquidBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none fixed inset-0 -z-10 bg-background', className)}
    >
      <div className="absolute inset-x-0 top-0 h-[46rem] bg-[radial-gradient(60%_50%_at_50%_0%,hsl(211_100%_60%/0.07),transparent_70%)] dark:bg-[radial-gradient(60%_50%_at_50%_0%,hsl(212_100%_60%/0.1),transparent_70%)]" />
    </div>
  );
}
