import { cn } from '@/lib/utils';

/** Shimmer placeholder block. Pure CSS pulse — cheap and theme-aware. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-2xl bg-foreground/[0.07]', className)}
    />
  );
}

export function GroupListSkeleton() {
  return (
    <div className="card-ios divide-y divide-foreground/[0.06] overflow-hidden">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="h-10 w-10 rounded-[14px]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GroupPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 sm:px-8 lg:max-w-5xl">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[92px]" />)}
      </div>
      <div className="mt-4 space-y-3">
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}
      </div>
    </div>
  );
}
