'use client';

import { startRateUpdates } from "@/utils/currency";

import { MotionConfig } from "motion/react";

import { CapacitorBridge } from "@/components/capacitor-bridge";
import { CommandPalette } from "@/components/command-palette";
import { LocaleProvider } from "@/components/locale-provider";
import { useEffect } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    startRateUpdates(5); // Update rates every 5 minutes
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <LocaleProvider>
        {children}
        <CommandPalette />
        <CapacitorBridge />
      </LocaleProvider>
    </MotionConfig>
  );
}