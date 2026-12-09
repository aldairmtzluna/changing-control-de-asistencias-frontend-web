import { api } from './client';

export type Role = 'superadmin' | 'admin' | 'supervisor' | 'employee';

export type SessionUser = {
  uuid: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  photo_url: string | null;
  role: { slug: Role; name: string };
};

type LoginResponse = {
  ok: true;
  data: {
    token: string;
    expires_at: string;
    expires_in_seconds: number;
    user: SessionUser;
    message: string;
  };
};

/** Inicia sesión. Lanza ApiError con el código del backend si falla. */
export async function login(
  identifier: string,
  password: string,
): Promise<{
  token: string;
  expires_at: string;
  expires_in_seconds: number;
  user: SessionUser;
  message: string;
}> {
  const res = await api.post<LoginResponse>('/api/auth/login', { identifier, password });
  return res.data;
}

type MeResponse = { ok: true; data: SessionUser };

/** Recupera el usuario del token guardado. */
export async function me(): Promise<SessionUser> {
  const res = await api.get<MeResponse>('/api/auth/me');
  return res.data;
}
