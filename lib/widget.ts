/**
 * Home-screen widget bridge. On Android (Capacitor) this pushes the text to the
 * native AppWidget via the XSplitterWidget plugin; on web/PWA it's a no-op
 * (the manifest widget needs the native shell).
 */

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: Record<string, { update?: (opts: { title: string; text: string }) => Promise<unknown> }>;
    };
  }
}

export function updateOweWidget(title: string, text: string): void {
  try {
    const cap = typeof window !== 'undefined' ? window.Capacitor : undefined;
    const plugin = cap?.Plugins?.XSplitterWidget;
    if (cap?.isNativePlatform?.() && plugin?.update) {
      void plugin.update({ title, text }).catch(() => {});
    }
  } catch { /* widget optional */ }
}

/** Call from pages that know the user's net position. */
export function pushNetWidget(net: { owe: number; owed: number; currency: string } | null, format: (v: number, c: string) => string): void {
  if (!net) return;
  if (net.owe > 0.005) updateOweWidget('You owe', `${format(net.owe, net.currency)} · tap to settle`);
  else if (net.owed > 0.005) updateOweWidget('Owed to you', format(net.owed, net.currency));
  else updateOweWidget('XSplitter', 'All square');
}
