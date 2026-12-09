import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { getToken, setToken } from '../api/client';
import { login as loginRequest, me as meRequest } from '../api/auth';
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
  login: (identifier: string, password: string) => Promise<void>;
  logout: (options?: { silent?: boolean }) => void;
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
    setToken(null);
    writeExpiry(null);
    setUser(null);
    setExpiresAt(null);
    setState('anonymous');
    try {
      sessionStorage.removeItem('changing.admin.lastPath');
    } catch {
      // Sin persistencia: no hay ruta previa que limpiar.
    }
  }, []);

  // Al arrancar se valida el token contra el backend y se comprueba que la
  // sesión no haya caducado mientras la pestaña estaba cerrada.
  useEffect(() => {
    let active = true;

    const token = getToken();
    if (!token) {
      setState('anonymous');
      return;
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

    setToken(result.token);
    writeExpiry(expiry);

    expiredShown.current = false;
    setUser(result.user);
    setExpiresAt(expiry);
    setState('authenticated');
  }, []);

  /**
   * Cierre de sesión.
   *
   * `silent` omite cualquier aviso; se usa cuando la sesión ya venció y no
   * tiene sentido preguntar nada.
   */
  const logout = useCallback(
    (options?: { silent?: boolean }) => {
      clear();
      if (!options?.silent) {
        // El aviso de despedida lo muestra quien llama, para poder encadenarlo
        // con la navegación.
      }
    },
    [clear],
  );

  const value = useMemo(
    () => ({ state, user, expiresAt, login, logout }),
    [state, user, expiresAt, login, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de <SessionProvider>');
  return ctx;
}
