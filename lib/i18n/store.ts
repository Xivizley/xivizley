import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { usePathname } from 'next/navigation';
import tr from '@/locales/tr.json';
import en from '@/locales/en.json';
import pt from '@/locales/pt.json';

const dictionaries = { tr, en, pt };
export type Language = 'tr' | 'en' | 'pt';

type I18nStore = {
  lang: Language;
  setLang: (lang: Language) => void;
};

export const useI18nStore = create<I18nStore>()(
  persist(
    (set) => ({
      lang: 'tr',
      setLang: (lang) => set({ lang }),
    }),
    { name: 'xivizley-lang' }
  )
);

/**
 * Resolves current active language based on:
 * 1. Explicit override argument
 * 2. URL path (/en, /en/..., /pt, /pt/...)
 * 3. Persisted user preference in store
 */
export function useCurrentLang(overrideLang?: Language): Language {
  const storeLang = useI18nStore((s) => s.lang);
  let pathname = '';
  try {
    pathname = usePathname() || '';
  } catch {
    // SSR fallback outside Next.js router context
  }

  if (overrideLang) return overrideLang;
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  if (pathname === '/pt' || pathname.startsWith('/pt/')) return 'pt';
  return storeLang;
}

// Utility to get deep nested values from an object, e.g., t('architect.inspector.configure')
export function useTranslation(overrideLang?: Language) {
  const lang = useCurrentLang(overrideLang);
  const dict = dictionaries[lang] || dictionaries.tr;

  const t = (key: string): string => {
    const keys = key.split('.');
    let value: unknown = dict;
    for (const k of keys) {
      if (!value || typeof value !== 'object' || (value as Record<string, unknown>)[k] === undefined) {
        console.warn(`Translation missing for key: ${key} in ${lang}`);
        return key;
      }
      value = (value as Record<string, unknown>)[k];
    }
    return typeof value === 'string' ? value : key;
  };

  return { t, lang };
}
