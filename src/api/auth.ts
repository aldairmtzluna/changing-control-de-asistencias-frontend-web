import { api } from './client';

export type Role = 'superadmin' | 'admin' | 'supervisor' | 'employee';

export type SessionUser = {
  uuid: string;
  username?: string;
  email: string | null;
  first_name: string;
  last_name: string;
  full_name: string;
  photo_url: string | null;
  role: { slug: Role; name: string };
  must_change_password?: boolean;
  password_expired?: boolean;
  password_changed_at?: string | null;
  password_expires_at?: string | null;
  password_days_remaining?: number;
  password_validity_days?: number;
};

type LoginResponse = {
  ok: true;
  data: {
    expires_at: string;
    expires_in_seconds: number;
    must_change_password?: boolean;
    password_expired?: boolean;
    password_expires_at?: string | null;
    password_days_remaining?: number;
    user: SessionUser;
    message: string;
  };
};

/**
 * Inicia sesión. El backend deja el JWT en una cookie HttpOnly; el navegador
 * nunca recibe el token en el cuerpo de la respuesta.
 */
export async function login(
  identifier: string,
  password: string,
): Promise<{
  expires_at: string;
  expires_in_seconds: number;
  user: SessionUser;
  message: string;
}> {
  const res = await api.post<LoginResponse>('/api/auth/login', { identifier, password });
  return res.data;
}

type MeResponse = { ok: true; data: SessionUser };

/** Recupera el usuario de la cookie de sesión. */
export async function me(): Promise<SessionUser> {
  const res = await api.get<MeResponse>('/api/auth/me');
  return res.data;
}

/** Cierra la sesión y elimina la cookie HttpOnly en el backend. */
export async function logout(): Promise<void> {
  await api.post('/api/auth/logout', {});
}

export type ChangePasswordResponse = {
  message: string;
  password_changed_at: string | null;
  password_expires_at: string | null;
  password_days_remaining: number;
  must_change_password: boolean;
  password_expired: boolean;
  user: SessionUser;
};

/**
 * Actualiza la contraseña del usuario autenticado.
 * El backend valida la contraseña actual y la política de fortaleza.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResponse> {
  const res = await api.post<{ ok: true; data: ChangePasswordResponse }>(
    '/api/auth/change-password',
    {
      current_password: currentPassword,
      new_password: newPassword,
    },
  );
  return res.data;
}
