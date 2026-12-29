import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { api } from '../api/client';
import { useSession } from './SessionProvider';
import {
  CONTROLLABLE_MODULE_KEYS,
} from '../screens/Admin/adminModules';

type ModuleRow = {
  module_key: string;
  enabled: boolean;
  updated_at?: string;
  updated_by_user_id?: number | null;
};

type ModulesResponse = {
  ok: true;
  data: { modules: ModuleRow[] };
};

type ModuleUpdateResponse = {
  ok: true;
  data: ModuleRow;
};

type AdminModulesValue = {
  ready: boolean;
  isSuperAdmin: boolean;
  isEnabled: (key: string) => boolean;
  setModuleEnabled: (key: string, enabled: boolean) => Promise<ModuleRow>;
  refresh: () => Promise<void>;
};

const AdminModulesContext = createContext<AdminModulesValue | null>(null);

function allEnabled(): Record<string, boolean> {
  return Object.fromEntries(CONTROLLABLE_MODULE_KEYS.map((key) => [key, true]));
}

function toMap(rows: ModuleRow[]): Record<string, boolean> {
  return Object.fromEntries(
    CONTROLLABLE_MODULE_KEYS.map((key) => [
      key,
      rows.find((row) => row.module_key === key)?.enabled !== false,
    ]),
  );
}

export function AdminModulesProvider({ children }: { children: ReactNode }) {
  const { state, user } = useSession();

  const [modules, setModules] = useState<Record<string, boolean>>(allEnabled);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const mounted = useRef(false);

  const isSuperAdmin = user?.role.slug === 'superadmin';
  const mustChangePassword = Boolean(
    user?.must_change_password || user?.password_expired,
  );
  const ready =
    state === 'authenticated' ? loadedFor === user?.uuid : true;

  const load = useCallback(
    async (initial = false) => {
      if (state !== 'authenticated') {
        setModules(allEnabled());
        setLoadedFor(null);
        return;
      }

      const userId = user?.uuid;
      if (!userId) return;

      if (mustChangePassword) {
        setModules(allEnabled());
        setLoadedFor(userId);
        return;
      }

      if (initial) setLoadedFor(null);

      try {
        const response = await api.get<ModulesResponse>('/api/admin-modules');
        const next = toMap(response.data.modules ?? []);
        setModules(next);
      } catch {
        // Si el servicio no responde en la primera carga, se conserva el
        // comportamiento histórico: los módulos quedan disponibles. En una
        // recarga posterior se conserva el último estado conocido.
        if (initial) setModules(allEnabled());
      } finally {
        setLoadedFor(userId);
      }
    },
    [mustChangePassword, state, user?.uuid],
  );

  useEffect(() => {
    mounted.current = true;
    void load(true);
    return () => {
      mounted.current = false;
    };
  }, [load, user?.uuid]);

  useEffect(() => {
    if (state !== 'authenticated') return;

    const timer = window.setInterval(() => {
      if (mounted.current) void load(false);
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [load, state]);

  const refresh = useCallback(async () => {
    await load(false);
  }, [load]);

  const setModuleEnabled = useCallback(
    async (key: string, enabled: boolean) => {
      const response = await api.put<ModuleUpdateResponse>(
        `/api/admin-modules/${encodeURIComponent(key)}`,
        { enabled },
      );

      setModules((previous) => ({
        ...previous,
        [key]: Boolean(response.data.enabled),
      }));

      return response.data;
    },
    [],
  );

  const isEnabled = useCallback(
    (key: string) => modules[key] !== false,
    [modules],
  );

  const value = useMemo<AdminModulesValue>(
    () => ({
      ready,
      isSuperAdmin,
      isEnabled,
      setModuleEnabled,
      refresh,
    }),
    [ready, isSuperAdmin, isEnabled, setModuleEnabled, refresh],
  );

  return (
    <AdminModulesContext.Provider value={value}>
      {children}
    </AdminModulesContext.Provider>
  );
}

export function useAdminModules(): AdminModulesValue {
  const context = useContext(AdminModulesContext);
  if (!context) {
    throw new Error('useAdminModules debe usarse dentro de <AdminModulesProvider>');
  }
  return context;
}
