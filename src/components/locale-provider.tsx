'use client';
import { createContext, useContext, useMemo } from 'react';
import { DICTIONARIES, isRtl, type Locale, type Messages } from '@/lib/i18n';

interface LocaleContextValue {
  locale: Locale;
  messages: Messages;
  rtl: boolean;
  setLocale: (l: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    messages: DICTIONARIES[locale],
    rtl: isRtl(locale),
    setLocale: (l: Locale) => {
      document.cookie = `locale=${l}; path=/; max-age=31536000; samesite=lax`;
      window.location.reload();
    }
  }), [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider');
  return ctx;
}
