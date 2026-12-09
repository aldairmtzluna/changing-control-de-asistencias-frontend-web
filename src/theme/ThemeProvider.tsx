/**
 * Tema visual de Changing.
 *
 * El tema se guarda en localStorage y se aplica al elemento <html> mediante
 * `data-theme`. El cambio no es instantáneo: durante unos segundos se activa
 * una transición global lenta para que los tonos cambien de forma discreta.
 *
 * Si el usuario vuelve a pulsar el selector a mitad de la transición, el
 * temporizador se reinicia y los nuevos colores parten del estado visual
 * actual, sin saltos.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'changing.theme';
const TRANSITION_CLASS = 'theme-changing';
const TRANSITION_MS = 3200;

type ThemeValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Si localStorage no está disponible, se usa el tema oscuro original.
  }
  return 'dark';
}

function applyThemeAttribute(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

const initialTheme = readInitialTheme();
if (typeof document !== 'undefined') applyThemeAttribute(initialTheme);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const themeRef = useRef<Theme>(initialTheme);
  const timerRef = useRef<number | null>(null);

  // Se aplica antes de pintar para que al recargar no aparezca el tema anterior.
  useEffect(() => {
    applyThemeAttribute(themeRef.current);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const applyThemeWithTransition = useCallback((next: Theme) => {
    themeRef.current = next;

    const root = document.documentElement;
    root.classList.add(TRANSITION_CLASS);
    // Forzar un reflow permite que el navegador registre las transiciones
    // antes de cambiar el atributo que contiene los nuevos colores.
    void root.offsetHeight;
    applyThemeAttribute(next);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      root.classList.remove(TRANSITION_CLASS);
      timerRef.current = null;
    }, TRANSITION_MS);

    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin persistencia: el tema vive sólo en esta sesión.
    }
  }, []);

  const setTheme = useCallback(
    (next: Theme) => {
      if (themeRef.current === next) return;
      applyThemeWithTransition(next);
      setThemeState(next);
    },
    [applyThemeWithTransition],
  );

  const toggleTheme = useCallback(() => {
    const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark';
    applyThemeWithTransition(next);
    setThemeState(next);
  }, [applyThemeWithTransition]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [setTheme, theme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  return ctx;
}
