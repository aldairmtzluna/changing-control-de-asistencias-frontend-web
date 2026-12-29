import { api } from './client';

export type AppNotification = {
  id?: number;
  uuid: string;
  user_id?: number;
  title: string;
  body: string | null;
  type: string;
  requires_confirmation: boolean;
  read_at: string | null;
  confirmed_at: string | null;
  related_type: string | null;
  related_uuid: string | null;
  metadata: string | null;
  created_at: string;
};

type FeedResponse = {
  ok: true;
  data: {
    notifications: AppNotification[];
    unread_count: number;
  };
};

export async function listMyNotifications(): Promise<{
  notifications: AppNotification[];
  unread_count: number;
}> {
  const response = await api.get<FeedResponse>('/api/notifications/mine');
  return response.data;
}

export async function markMyNotificationRead(
  uuid: string,
): Promise<{ uuid: string; read: boolean; unread_count: number }> {
  const response = await api.post<
    { ok: true; data: { uuid: string; read: boolean; unread_count: number } }
  >(`/api/notifications/mine/${encodeURIComponent(uuid)}/read`, {});
  return response.data;
}
