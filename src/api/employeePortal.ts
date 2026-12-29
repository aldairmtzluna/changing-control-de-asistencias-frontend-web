/**
 * Servicios del portal personal del empleado.
 *
 * Para un empleado, el backend resuelve su registro desde la sesión. Para un
 * superadministrador se envía `employee_uuid` para elegir qué empleado está
 * administrando en la misma vista.
 */
import { api, apiBlob } from './client';
import type { AppNotification } from './notifications';
import type { Employee } from './employees';

export type PortalEmployee = {
  uuid: string;
  user_id: number | null;
  employee_code: string | null;
  employee_number: string | null;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  photo_url: string | null;
  department: string | null;
  position: string | null;
  badge_issue_count: number;
  badge_last_issued_at: string | null;
  badge_reported_lost_at: string | null;
  status: boolean;
};

export type PortalScan = {
  uuid: string;
  movement: string;
  check_status: string;
  origin: string;
  checked_at: string;
  checked_time: string;
  day: string;
  notes: string | null;
  kiosk_name: string | null;
  schedule_name: string | null;
};

export type PortalNotification = AppNotification;

export type PortalBadgeEvent = {
  uuid: string;
  event_type: string;
  employee_code: string | null;
  previous_code: string | null;
  notes: string | null;
  created_at: string;
};

export type PortalBadge = {
  employee: PortalEmployee;
  status: 'pending' | 'active' | 'lost';
  issue_count: number;
  last_issued_at: string | null;
  reported_lost_at: string | null;
  can_report_lost: boolean;
  can_request_replacement: boolean;
  qr_url: string;
  events: PortalBadgeEvent[];
};

type Envelope<T> = { ok: true; data: T; meta?: Record<string, unknown> };

function target(path: string, employeeUuid?: string | null): string {
  if (!employeeUuid) return `/api/me${path}`;
  const separator = path.includes('?') ? '&' : '?';
  return `/api/me${path}${separator}employee_uuid=${encodeURIComponent(employeeUuid)}`;
}

export async function listPortalEmployees(): Promise<Employee[]> {
  const response = await api.get<Envelope<Employee[]>>(
    '/api/employees-admin?status=all&limit=200',
  );
  return response.data ?? [];
}

export async function getPortalProfile(employeeUuid?: string | null): Promise<{
  profile: PortalEmployee;
  unread_notifications: number;
  can_manage: boolean;
}> {
  const response = await api.get<
    Envelope<{
      profile: PortalEmployee;
      unread_notifications: number;
      can_manage: boolean;
    }>
  >(target('/profile', employeeUuid));
  return response.data;
}

export async function getPortalScans(
  employeeUuid?: string | null,
  options?: { month?: string; page?: number; limit?: number },
): Promise<{
  employee: PortalEmployee;
  logs: PortalScan[];
  summary: { total: number; on_time: number; late: number; incidences: number };
  meta?: { page?: number; limit?: number; total?: number; pages?: number };
}> {
  const query = new URLSearchParams();
  if (options?.month) query.set('month', options.month);
  query.set('limit', String(options?.limit ?? 100));
  query.set('page', String(options?.page ?? 1));
  const base = `/scans?${query.toString()}`;
  const response = await api.get<
    Envelope<{
      employee: PortalEmployee;
      logs: PortalScan[];
      summary: { total: number; on_time: number; late: number; incidences: number };
    }>
  >(target(base, employeeUuid));
  return { ...response.data, meta: response.meta };
}

export async function getPortalNotifications(
  employeeUuid?: string | null,
): Promise<{
  employee: PortalEmployee;
  notifications: PortalNotification[];
  unread_count: number;
}> {
  const response = await api.get<
    Envelope<{
      employee: PortalEmployee;
      notifications: PortalNotification[];
      unread_count: number;
    }>
  >(target('/notifications?limit=100', employeeUuid));
  return response.data;
}

export async function markPortalNotificationRead(
  notificationUuid: string,
  employeeUuid?: string | null,
): Promise<{ uuid: string; read: boolean; unread_count: number }> {
  const response = await api.post<
    Envelope<{ uuid: string; read: boolean; unread_count: number }>
  >(target(`/notifications/${encodeURIComponent(notificationUuid)}/read`, employeeUuid), {});
  return response.data;
}

export async function markAllPortalNotificationsRead(
  employeeUuid?: string | null,
): Promise<{ updated: number; unread_count: number }> {
  const response = await api.post<Envelope<{ updated: number; unread_count: number }>>(
    target('/notifications/read-all', employeeUuid),
    {},
  );
  return response.data;
}

export async function confirmPortalNotification(
  notificationUuid: string,
  employeeUuid?: string | null,
): Promise<{ uuid: string; confirmed: boolean; unread_count: number }> {
  const response = await api.post<
    Envelope<{ uuid: string; confirmed: boolean; unread_count: number }>
  >(target(`/notifications/${encodeURIComponent(notificationUuid)}/confirm`, employeeUuid), {});
  return response.data;
}

export async function getPortalBadge(
  employeeUuid?: string | null,
): Promise<PortalBadge> {
  const response = await api.get<Envelope<PortalBadge>>(target('/badge', employeeUuid));
  return response.data;
}

export async function getPortalBadgeQr(
  employeeUuid?: string | null,
): Promise<Blob> {
  return apiBlob(target('/badge/qr.png?size=900', employeeUuid));
}

export async function reportPortalBadgeLost(
  employeeUuid?: string | null,
): Promise<PortalBadge> {
  const response = await api.post<Envelope<PortalBadge>>(
    target('/badge/report-lost', employeeUuid),
    {},
  );
  return response.data;
}

export async function requestPortalBadgeReplacement(
  employeeUuid?: string | null,
): Promise<PortalBadge> {
  const response = await api.post<Envelope<PortalBadge>>(
    target('/badge/request-replacement', employeeUuid),
    {},
  );
  return response.data;
}
