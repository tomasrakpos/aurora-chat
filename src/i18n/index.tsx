'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Locale } from '@/types/domain';
import { en, type Dictionary } from './en';
import { fa } from './fa';

interface I18nContextValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

const dictionaries: Record<Locale, Dictionary> = { en, fa };

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  dir: 'ltr',
  t: en,
  setLocale: () => undefined,
});

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? en;
}

export function I18nProvider({
  initialLocale = 'en',
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('aurora_locale');
      if (stored === 'en' || stored === 'fa') {
        setLocaleState(stored);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem('aurora_locale', next);
    } catch {
      // ignore storage errors
    }
  };

  const dir = locale === 'fa' ? 'rtl' : 'ltr';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
      document.documentElement.dataset.locale = locale;
    }
  }, [locale, dir]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      t: dictionaries[locale],
      setLocale,
    }),
    [locale, dir],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
