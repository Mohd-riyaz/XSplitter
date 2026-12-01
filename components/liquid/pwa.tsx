'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';

/**
 * PWA plumbing: registers the service worker and shows a small "Install app"
 * pill when the browser offers an install prompt (beforeinstallprompt).
 */
export function Pwa() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return; // native shell: no SW, no install pill
    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      } else {
        // dev: never let a stale SW serve old pages on localhost
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        }).catch(() => {});
      }
    }
    queueMicrotask(() => {
      try { setDismissed(localStorage.getItem('xsplitter.install-dismissed') === '1'); } catch { setDismissed(false); }
    });
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!prompt || dismissed) return null;

  return (
    <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 sm:bottom-6 sm:left-auto sm:translate-x-0 lg:right-6 lg:left-auto">
      <div className="glass-strong flex items-center gap-2 rounded-full py-2 pr-2 pl-4 shadow-ios-lg">
        <Download className="h-4 w-4 text-primary" />
        <span className="text-[13px] font-bold">Install XSplitter</span>
        <button
          onClick={async () => {
            await prompt.prompt();
            setPrompt(null);
          }}
          className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-white active:scale-95"
        >
          Install
        </button>
        <button
          onClick={() => {
            setDismissed(true);
            try { localStorage.setItem('xsplitter.install-dismissed', '1'); } catch { /* ignore */ }
          }}
          aria-label="Dismiss"
          className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/50 active:scale-90"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
