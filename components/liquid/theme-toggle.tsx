
'use client';

import { useSyncExternalStore } from 'react';

import { Moon, MoonStar, Sun } from 'lucide-react';

import { cn } from '@/lib/utils';

type Theme = 'light' | 'dark' | 'amoled';

function getTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  const el = document.documentElement;
  if (el.classList.contains('amoled')) return 'amoled';
  if (el.classList.contains('dark')) return 'dark';
  return 'light';
}

function subscribe(onChange: () => void) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  window.addEventListener('xsplitter:theme', onChange);
  mq.addEventListener('change', onChange);
  return () => {
    window.removeEventListener('xsplitter:theme', onChange);
    mq.removeEventListener('change', onChange);
  };
}

const getSnapshot = getTheme;
const getServerSnapshot = (): Theme => 'light';

/**
 * Light / dark / AMOLED switch. Cycles light → dark → amoled (pure black).
 * Persists to localStorage; the inline script in <head> applies the saved
 * theme before first paint.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const cycle = () => {
    const next: Theme = theme === 'light' ? 'dark' : theme === 'dark' ? 'amoled' : 'light';
    const el = document.documentElement;
    el.classList.toggle('dark', next !== 'light');
    el.classList.toggle('amoled', next === 'amoled');
    try {
      localStorage.setItem('theme', next);
    } catch { /* private mode */ }
    window.dispatchEvent(new Event('xsplitter:theme'));
  };

  return (
    <button
      onClick={cycle}
      aria-label={`Theme: ${theme}. Tap for next`}
      title={theme === 'light' ? 'Light — tap for dark' : theme === 'dark' ? 'Dark — tap for AMOLED' : 'AMOLED — tap for light'}
      className={cn(
        'glass flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 shadow-ios transition-transform active:scale-90',
        className
      )}
    >
      {theme === 'light' && <Sun className="h-4 w-4" />}
      {theme === 'dark' && <Moon className="h-4 w-4" />}
      {theme === 'amoled' && <MoonStar className="h-4 w-4" />}
    </button>
  );
}
