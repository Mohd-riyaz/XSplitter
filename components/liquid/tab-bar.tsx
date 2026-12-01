'use client';

import { useSyncExternalStore } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getPlatformSnapshot, subscribePlatform } from '@/lib/capacitor';

export interface TabBarItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
}

/**
 * Bottom navigation.
 *  - web / iOS: floating iOS UITabBar-style glass pill, icon over label.
 *  - Android (Capacitor shell): Material-style bottom bar — full width, pinned
 *    to the bottom edge above the gesture area, hairline top border, labels
 *    always visible, active tab gets a rounded indicator pill.
 */
export function TabBar<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabBarItem<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const platform = useSyncExternalStore(subscribePlatform, getPlatformSnapshot, () => 'web' as const);

  if (platform === 'android') {
    return (
      <div
        className={cn(
          'fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/90 backdrop-blur-xl',
          className
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        role="tabbar"
      >
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const active = item.id === value;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={active}
                onClick={() => onChange(item.id)}
                className="relative flex min-w-0 flex-col items-center gap-0.5 px-1 pt-2 pb-1.5 transition-colors active:bg-foreground/[0.05]"
              >
                {active && (
                  <span aria-hidden className="absolute inset-x-2.5 top-1 bottom-1 rounded-full bg-primary/15" />
                )}
                <item.icon
                  className={cn('relative h-[22px] w-[22px] shrink-0 transition-colors', active ? 'text-primary' : 'text-foreground/45')}
                  strokeWidth={active ? 2.4 : 2}
                />
                <span
                  className={cn(
                    'relative max-w-full truncate text-[9.5px] font-semibold whitespace-nowrap transition-colors',
                    active ? 'text-primary' : 'text-foreground/45'
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'glass-strong safe-bottom fixed bottom-3 left-1/2 z-50 grid max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-[1.9rem] p-1.5',
        className
      )}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(46px, 1fr))` }}
      role="tabbar"
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className="flex min-w-0 flex-col items-center gap-0.5 rounded-[1.4rem] px-1 py-2 transition-all duration-150 active:scale-95 sm:px-2 sm:py-1.5"
          >
            <item.icon
              className={cn('h-6 w-6 shrink-0 transition-colors', active ? 'text-primary' : 'text-foreground/40')}
              strokeWidth={active ? 2.4 : 2}
            />
            <span
              className={cn(
                'hidden max-w-full truncate text-[10px] font-semibold whitespace-nowrap transition-colors sm:block',
                active ? 'text-primary' : 'text-foreground/40'
              )}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
