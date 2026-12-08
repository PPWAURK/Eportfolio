'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export type Lang = 'zh' | 'en' | 'fr';

/** Ordered list used to render the language switcher. */
export const LANGS: { key: Lang; label: string }[] = [
  { key: 'zh', label: '中' },
  { key: 'en', label: 'EN' },
  { key: 'fr', label: 'FR' },
];

const STORAGE_KEY = 'pf.lang';
const HTML_LANG: Record<Lang, string> = { zh: 'zh-CN', en: 'en', fr: 'fr' };

function isLang(v: unknown): v is Lang {
  return v === 'zh' || v === 'en' || v === 'fr';
}

type LanguageContextValue = {
  lang: Lang;
  setLang: (l: Lang) => void;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'zh',
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Always start at 'zh' so server and client render the same first paint
  // (avoids hydration mismatch). The stored preference is applied after mount.
  const [lang, setLangState] = useState<Lang>('zh');

  useEffect(() => {
    // Applying the stored preference after mount is intentional and SSR-safe:
    // the first paint must match the server ('zh'), then we sync to the saved lang.
    const saved = localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isLang(saved)) setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore storage errors (private mode, etc.) */
    }
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
