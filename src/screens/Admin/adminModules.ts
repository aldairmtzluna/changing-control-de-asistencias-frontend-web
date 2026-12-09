import { ADMIN_NAV_ITEMS } from './adminNavigation';
import type { AdminModuleKey } from './adminNavigation';

/** Módulos que el superadministrador puede encender o apagar. */
export const CONTROLLABLE_MODULE_KEYS = [
  'employees',
  'schedules',
  'attendance',
  'roles',
  'departments',
  'positions',
  'users',
  'kiosks',
  'notifications',
  'code-history',
  'badge-events',
] as const;

export type ControllableModuleKey = (typeof CONTROLLABLE_MODULE_KEYS)[number];

export function isControllableModule(
  key: AdminModuleKey,
): key is ControllableModuleKey {
  return (CONTROLLABLE_MODULE_KEYS as readonly string[]).includes(key);
}

export function moduleKeyForPath(pathname: string): AdminModuleKey | null {
  const clean = pathname.split('?')[0];
  return ADMIN_NAV_ITEMS.find((item) => item.path === clean)?.key ?? null;
}

const LAST_ADMIN_PATH_KEY = 'changing.admin.lastPath';

export function rememberAdminPath(path: string): void {
  try {
    if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/login')) {
      return;
    }
    sessionStorage.setItem(LAST_ADMIN_PATH_KEY, path);
  } catch {
    // Sin persistencia: se usará /home como respaldo.
  }
}

export function readLastAdminPath(): string | null {
  try {
    return sessionStorage.getItem(LAST_ADMIN_PATH_KEY);
  } catch {
    return null;
  }
}

/**
 * Devuelve la última ruta permitida para el usuario. Si la ruta guardada ya
 * no es accesible (por ejemplo, porque su módulo se apagó), usa /home.
 */
export function resolveAdminFallback(
  currentPath: string,
  isAllowedPath: (path: string) => boolean,
): string {
  const saved = readLastAdminPath();
  if (saved && saved !== currentPath && isAllowedPath(saved)) return saved;
  return '/home';
}
