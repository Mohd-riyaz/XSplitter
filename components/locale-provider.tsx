'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';

export type Locale = 'en' | 'hi';

const messages: Record<Locale, typeof en> = { en, hi };

const LocaleCtx = createContext<{ locale: Locale; setLocale: (l: Locale) => void }>({
  locale: 'en',
  setLocale: () => {},
});

export const useLocale = () => useContext(LocaleCtx);

/**
 * Client-side locale switching (English / हिन्दी) without URL routing.
 * Persisted to localStorage; applied after mount to avoid hydration mismatch.
 */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem('xsplitter-locale');
        if (saved === 'hi' || saved === 'en') setLocaleState(saved);
      } catch { /* ignore */ }
    });
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem('xsplitter-locale', l); } catch { /* ignore */ }
  };

  return (
    <LocaleCtx.Provider value={{ locale, setLocale }}>
      <NextIntlClientProvider locale={locale} messages={messages[locale]}>
        {children}
      </NextIntlClientProvider>
    </LocaleCtx.Provider>
  );
}
