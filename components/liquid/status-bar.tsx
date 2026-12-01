'use client';

import { useSyncExternalStore } from 'react';
import { getPlatformSnapshot, subscribePlatform } from '@/lib/capacitor';
import { BatteryMedium, Signal, Wifi } from 'lucide-react';
import { cn } from '@/lib/utils';

function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 15000);
  return () => clearInterval(t);
}

function getSnapshot() {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  });
}

function getServerSnapshot() {
  return '--:--';
}

/**
 * iOS-style status bar (live clock + signal/wifi/battery).
 * Mobile only — on desktop it would just look odd.
 */
export function StatusBar({ className }: { className?: string }) {
  const time = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const platform = useSyncExternalStore(subscribePlatform, getPlatformSnapshot, () => 'web' as const);

  // native Android/iOS shells have a real status bar — don't draw a fake one
  if (platform !== 'web') return null;

  return (
    <div
      className={cn(
        'safe-top pointer-events-none fixed top-0 right-0 left-0 z-[60] flex items-center justify-between px-6 pt-2 text-[13px] font-semibold sm:hidden',
        className
      )}
    >
      <span className="tabular-nums tracking-wide">{time}</span>
      <div className="flex items-center gap-1.5 text-foreground/90">
        <Signal className="h-3.5 w-3.5" strokeWidth={2.5} />
        <Wifi className="h-3.5 w-3.5" strokeWidth={2.5} />
        <BatteryMedium className="h-4 w-4" strokeWidth={2} />
      </div>
    </div>
  );
}
