/**
 * Rutas de la aplicación.
 *
 * `/home` está protegida: si no hay sesión válida, redirige al login. La
 * comprobación ocurre después de que el proveedor de sesión terminó de validar
 * el token, para que recargar la página no expulse al usuario.
 *
 * Los módulos administrativos también pasan por `ProtectedModule`: si un
 * superadministrador apaga un módulo, los demás roles no pueden abrirlo por
 * URL. El superadministrador conserva el acceso para poder encenderlo otra vez.
 */
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { useAdminModules } from './auth/AdminModulesProvider';
import { useSession } from './auth/SessionProvider';
import {
  AttendancePage,
  BadgeEventsPage,
  CodeHistoryPage,
  DepartmentsPage,
  KiosksPage,
  NotificationsPage,
  PositionsPage,
  RolesPage,
  UsersPage,
} from './screens/Admin/ResourcePages';
import { SchedulesPage } from './screens/Admin/SchedulesPage';
import { SuperAdminPage } from './screens/Admin/SuperAdminPage';
import {
  moduleKeyForPath,
  rememberAdminPath,
  resolveAdminFallback,
} from './screens/Admin/adminModules';
import type { AdminModuleKey } from './screens/Admin/adminNavigation';
import { Employees } from './screens/Employees/Employees';
import { Home } from './screens/Home/Home';
import { Login } from './screens/Login/Login';

function LoadingGate() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: '#050505',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          border: '2px solid rgba(255,255,255,0.12)',
          borderTopColor: '#8a2be2',
          animation: 'spin 0.8s linear infinite',
        }}
      />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  );
}

function RequireSession({ children }: { children: ReactNode }) {
  const { state } = useSession();

  if (state === 'loading') return <LoadingGate />;
  if (state === 'anonymous') return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RedirectIfSession({ children }: { children: ReactNode }) {
  const { state } = useSession();

  if (state === 'loading') return <LoadingGate />;
  if (state === 'authenticated') return <Navigate to="/home" replace />;
  return <>{children}</>;
}

function ProtectedModule({
  moduleKey,
  children,
}: {
  moduleKey: AdminModuleKey;
  children: ReactNode;
}) {
  const { state } = useSession();
  const { ready, isEnabled, isSuperAdmin } = useAdminModules();
  const location = useLocation();

  const allowed =
    moduleKey === 'superadmin'
      ? isSuperAdmin
      : isSuperAdmin || isEnabled(moduleKey);

  const isAllowedPath = (path: string): boolean => {
    const key = moduleKeyForPath(path);
    if (!key) return false;
    if (key === 'home') return true;
    if (key === 'superadmin') return isSuperAdmin;
    return isSuperAdmin || isEnabled(key);
  };

  useEffect(() => {
    if (state === 'authenticated' && ready && allowed) {
      rememberAdminPath(`${location.pathname}${location.search}`);
    }
  }, [allowed, location.pathname, location.search, ready, state]);

  if (state === 'loading' || (state === 'authenticated' && !ready)) {
    return <LoadingGate />;
  }
  if (state === 'anonymous') return <Navigate to="/login" replace />;
  if (!allowed) {
    return (
      <Navigate
        to={resolveAdminFallback(
          `${location.pathname}${location.search}`,
          isAllowedPath,
        )}
        replace
      />
    );
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <RedirectIfSession>
            <Login />
          </RedirectIfSession>
        }
      />
      <Route
        path="/home"
        element={
          <RequireSession>
            <Home />
          </RequireSession>
        }
      />
      <Route
        path="/employees"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="employees">
              <Employees />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/schedules"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="schedules">
              <SchedulesPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/attendance"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="attendance">
              <AttendancePage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/roles"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="roles">
              <RolesPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/departments"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="departments">
              <DepartmentsPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/positions"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="positions">
              <PositionsPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/users"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="users">
              <UsersPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/kiosks"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="kiosks">
              <KiosksPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/notifications"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="notifications">
              <NotificationsPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/code-history"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="code-history">
              <CodeHistoryPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/badge-events"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="badge-events">
              <BadgeEventsPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route
        path="/superadmin"
        element={
          <RequireSession>
            <ProtectedModule moduleKey="superadmin">
              <SuperAdminPage />
            </ProtectedModule>
          </RequireSession>
        }
      />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
