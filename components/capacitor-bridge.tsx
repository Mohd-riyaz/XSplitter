'use client';

import { useEffect } from 'react';
import { initCapacitorBridge } from '@/lib/capacitor';

/**
 * Invisible component that wires the web app into the native Capacitor shell
 * (status bar theming, hardware back button). No-op on web/PWA.
 * Mount once near the root.
 */
export function CapacitorBridge() {
  useEffect(() => {
    initCapacitorBridge();
  }, []);
  return null;
}
