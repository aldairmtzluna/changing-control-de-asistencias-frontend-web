/**
 * Centro de notificaciones del personal administrativo.
 *
 * Las notificaciones son generadas por los eventos del sistema; esta vista no
 * crea registros manualmente. Se actualiza en tiempo real con SSE y cada fila
 * abre una modal con el detalle completo.
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError } from '../../api/client';
import { apiEventStream } from '../../api/client';
import {
  listMyNotifications,
  markMyNotificationRead,
} from '../../api/notifications';
import type { AppNotification } from '../../api/notifications';
import { AdminLayout } from '../Admin/AdminLayout';
import { NotificationDetailModal } from '../../components/notifications/NotificationDetailModal';
import { NotificationList } from '../../components/notifications/NotificationList';
import { IconAlertTriangle, IconBell } from '../../components/icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './NotificationsPage.module.css';

export function NotificationsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AppNotification | null>(null);
  const [busyUuid, setBusyUuid] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await listMyNotifications();
      setNotifications(result.notifications);
      setUnread(result.unread_count);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('notifications.errors.load'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    let retryTimer: number | null = null;

    const connect = async () => {
      while (!controller.signal.aborted) {
        try {
          await apiEventStream('/api/notifications/stream', {
            signal: controller.signal,
            onEvent: (raw) => {
              try {
                const payload = JSON.parse(raw) as {
                  notifications?: AppNotification[];
                  unread_count?: number;
                };
                if (Array.isArray(payload.notifications)) {
                  setNotifications(payload.notifications);
                  setUnread(Number(payload.unread_count ?? 0));
                  setSelected((current) =>
                    current
                      ? payload.notifications?.find(
                          (item) => item.uuid === current.uuid,
                        ) ?? current
                      : null,
                  );
                }
              } catch {
                // Un evento incompleto se ignora; el siguiente llegará solo.
              }
            },
          });
        } catch {
          if (controller.signal.aborted) return;
        }

        if (controller.signal.aborted) return;
        await new Promise<void>((resolve) => {
          retryTimer = window.setTimeout(resolve, 3000);
        });
      }
    };

    void connect();
    return () => {
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, []);

  async function markRead(notification: AppNotification) {
    if (notification.read_at || busyUuid) return;
    setBusyUuid(notification.uuid);
    try {
      const result = await markMyNotificationRead(notification.uuid);
      setUnread(result.unread_count);
      setNotifications((current) =>
        current.map((item) =>
          item.uuid === notification.uuid
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
      setSelected((current) =>
        current?.uuid === notification.uuid
          ? { ...current, read_at: new Date().toISOString() }
          : current,
      );
    } finally {
      setBusyUuid(null);
    }
  }

  function openNotification(notification: AppNotification) {
    setSelected(notification);
    if (!notification.read_at) void markRead(notification);
  }

  return (
    <AdminLayout active="notifications">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.eyebrow}>
              <IconBell size={14} />
              {t('notifications.eyebrow')}
            </span>
            <h1 className={styles.title}>{t('notifications.title')}</h1>
            <p className={styles.subtitle}>{t('notifications.subtitle')}</p>
          </div>
          <div className={styles.counter}>
            <strong>{unread}</strong>
            <span>{t('notifications.unread_count')}</span>
          </div>
        </section>

        {error ? (
          <div className={styles.error} role="alert">
            <IconAlertTriangle size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        <section className={styles.panel}>
          {loading ? (
            <p className={styles.loading}>{t('notifications.loading')}</p>
          ) : notifications.length === 0 ? (
            <div className={styles.empty}>
              <IconBell size={30} />
              <p>{t('notifications.empty')}</p>
            </div>
          ) : (
            <NotificationList
              notifications={notifications}
              onOpen={openNotification}
              onMarkRead={(notification) => void markRead(notification)}
              onChangePassword={() => navigate('/change-password')}
              busyUuid={busyUuid}
            />
          )}
        </section>
      </div>

      {selected ? (
        <NotificationDetailModal
          notification={selected}
          onClose={() => setSelected(null)}
          onChangePassword={() => {
            setSelected(null);
            navigate('/change-password');
          }}
          busy={busyUuid === selected.uuid}
        />
      ) : null}
    </AdminLayout>
  );
}
