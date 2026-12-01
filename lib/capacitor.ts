/**
 * Capacitor (native Android/iOS shell) bridge.
 *
 * The web app is wrapped in a Capacitor shell for the Android app. This module
 * adapts the experience to the native shell:
 *  - status bar icon style follows the app theme (light/dark/AMOLED)
 *  - hardware back button closes open sheets/palette first, then navigates back
 *  - exposes the platform to components (Android gets a Material-style tab bar,
 *    native shells hide the fake iOS status bar)
 *
 * Every call is a no-op on web/PWA.
 */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

export type Platform = 'web' | 'ios' | 'android';

let initialized = false;

/** Stable snapshot for useSyncExternalStore. */
export function getPlatformSnapshot(): Platform {
  if (typeof window === 'undefined') return 'web';
  try {
    if (!Capacitor.isNativePlatform()) return 'web';
    return Capacitor.getPlatform() as Platform;
  } catch {
    return 'web';
  }
}

export function subscribePlatform(_onStoreChange: () => void): () => void {
  return () => {};
}

export function isNativeApp(): boolean {
  return getPlatformSnapshot() !== 'web';
}

export function isAndroidApp(): boolean {
  return getPlatformSnapshot() === 'android';
}

/* ---- hardware back button ------------------------------------------------ */

type BackHandler = () => boolean; // return true when handled
const backHandlers: BackHandler[] = [];

/** Register a handler while a modal/sheet is open. Returns an unregister fn. */
export function pushBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const i = backHandlers.indexOf(handler);
    if (i >= 0) backHandlers.splice(i, 1);
  };
}

/* ---- status bar theming ---------------------------------------------------- */

function syncStatusBar(): void {
  try {
    if (!Capacitor.isNativePlatform()) return;
    const dark = document.documentElement.classList.contains('dark');
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch { /* plugin unavailable — ignore */ }
}

/* ---- init -------------------------------------------------------------------- */

export function initCapacitorBridge(): void {
  if (typeof window === 'undefined' || initialized) return;
  if (!Capacitor.isNativePlatform()) return;
  initialized = true;

  // draw under the status bar (edge-to-edge); CSS env(safe-area-inset-*) pads content
  void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  syncStatusBar();

  // re-sync whenever the theme changes (toggle, command palette, initial script)
  window.addEventListener('xsplitter:theme', syncStatusBar);
  const mo = new MutationObserver(syncStatusBar);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // hardware back: topmost sheet/palette first, then history, then exit
  void App.addListener('backButton', () => {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      try {
        if (backHandlers[i]()) return;
      } catch { /* keep going */ }
    }
    if (window.history.length > 1) window.history.back();
    else void App.exitApp();
  });

  // returning to the app (e.g. after notification) — make sure bars match theme
  void App.addListener('appStateChange', (state) => {
    if (state.isActive) syncStatusBar();
  });
}
