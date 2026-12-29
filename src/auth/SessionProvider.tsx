import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import {
  login as loginRequest,
  logout as logoutRequest,
  me as meRequest,
} from '../api/auth';
import type { SessionUser } from '../api/auth';
import { useAlert } from '../components/alert/AlertProvider';
import { useI18n } from '../i18n/I18nProvider';

type SessionState = 'loading' | 'authenticated' | 'anonymous';

const EXPIRES_KEY = 'changing.expiresAt';

type SessionValue = {
  state: SessionState;
  user: SessionUser | null;
  /** Momento en que caduca la sesión, o null si no hay sesión. */
  expiresAt: number | null;
  login: (identifier: string, password: string) => Promise<SessionUser>;
  logout: (options?: { silent?: boolean }) => Promise<void>;
  /** Vuelve a consultar la sesión contra el backend. */
  refresh: () => Promise<SessionUser | null>;
};

const SessionContext = createContext<SessionValue | null>(null);

function readExpiry(): number | null {
  try {
    const raw = localStorage.getItem(EXPIRES_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function writeExpiry(value: number | null): void {
  try {
    if (value === null) localStorage.removeItem(EXPIRES_KEY);
    else localStorage.setItem(EXPIRES_KEY, String(value));
  } catch {
    // Sin persistencia: la expiración vive hasta recargar.
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const alert = useAlert();
  const { t } = useI18n();

  const [state, setState] = useState<SessionState>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  /** Evita que la alerta de expiración se dispare dos veces. */
  const expiredShown = useRef(false);

  const clear = useCallback(() => {
    writeExpiry(null);
    setUser(null);
    setExpiresAt(null);
    setState('anonymous');
    try {
      // Limpia el token de versiones anteriores que quedó en localStorage.
      localStorage.removeItem('changing.token');
      sessionStorage.removeItem('changing.admin.lastPath');
    } catch {
      // Sin persistencia: no hay ruta previa que limpiar.
    }
  }, []);

  // La cookie HttpOnly no se puede leer desde JavaScript; la sesión se valida
  // siempre contra el backend.
  useEffect(() => {
    let active = true;

    try {
      // Elimina tokens de sesiones antiguas guardados antes de usar cookies.
      localStorage.removeItem('changing.token');
    } catch {
      // Sin persistencia: no hay nada que limpiar.
    }

    const stored = readExpiry();
    if (stored !== null && stored <= Date.now()) {
      clear();
      return;
    }

    meRequest()
      .then((sessionUser) => {
        if (!active) return;
        setUser(sessionUser);
        setExpiresAt(stored);
        setState('authenticated');
      })
      .catch(() => {
        if (!active) return;
        clear();
      });

    return () => {
      active = false;
    };
  }, [clear]);

  /**
   * Cierre automático al vencer la sesión.
   *
   * El backend ya rechaza el token vencido, pero esperar a que eso ocurra
   * dejaría al usuario viendo una pantalla que no responde. Aquí se cierra
   * en el momento exacto y se avisa por qué.
   */
  useEffect(() => {
    if (state !== 'authenticated' || expiresAt === null) return;

    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      clear();
      return;
    }

    const timer = window.setTimeout(() => {
      if (expiredShown.current) return;
      expiredShown.current = true;

      clear();
      void alert.alert({
        tone: 'warning',
        title: t('session.expired_title'),
        text: t('session.expired_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 12_000,
      });
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [state, expiresAt, clear, alert, t]);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await loginRequest(identifier, password);
    const expiry = new Date(result.expires_at).getTime();

    writeExpiry(expiry);

    expiredShown.current = false;
    setUser(result.user);
    setExpiresAt(expiry);
    setState('authenticated');
    return result.user;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const sessionUser = await meRequest();
      setUser(sessionUser);
      setState('authenticated');
      return sessionUser;
    } catch {
      return null;
    }
  }, []);

  /**
   * Cierre de sesión.
   *
   * `silent` omite cualquier aviso; se usa cuando la sesión ya venció y no
   * tiene sentido preguntar nada.
   */
  const logout = useCallback(
    async (_options?: { silent?: boolean }) => {
      // Primero invalida la cookie en el backend y después limpia el estado
      // local, para que un logout no deje una sesión reutilizable.
      await logoutRequest().catch(() => undefined);
      clear();
    },
    [clear],
  );

  const value = useMemo(
    () => ({ state, user, expiresAt, login, logout, refresh }),
    [state, user, expiresAt, login, logout, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de <SessionProvider>');
  return ctx;
}
