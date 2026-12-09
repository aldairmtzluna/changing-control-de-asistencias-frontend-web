/**
 * i18n propio, sin librería.
 *
 * El sistema necesita dos idiomas y textos con interpolación simple. Traer
 * i18next para eso agrega peso y una API más grande que la necesaria.
 *
 * Uso:
 *   const { t, lang, setLang } = useI18n();
 *   t('login.title')
 *   t('home.greeting', { name: 'Ana' })
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import en from './en.json';
import es from './es.json';

export type Lang = 'es' | 'en';

const DICTS: Record<Lang, unknown> = { es, en };
const STORAGE_KEY = 'changing.lang';

type Vars = Record<string, string | number>;

type I18nValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, vars?: Vars) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

function readInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    // localStorage puede fallar en modo privado; se usa el idioma por defecto.
  }
  return 'es';
}

function lookup(dict: unknown, key: string): string {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return key;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : key;
}

/** Reemplaza {variable} por su valor. */
function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name];
    return value === undefined ? `{${name}}` : String(value);
  });
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin persistencia: el idioma vive sólo en esta sesión.
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) => interpolate(lookup(DICTS[lang], key), vars),
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n debe usarse dentro de <I18nProvider>');
  return ctx;
}
