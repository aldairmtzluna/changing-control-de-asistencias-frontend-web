import { IconBell, IconCheck } from '../icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import type { AppNotification } from '../../api/notifications';
import { notificationTone, notificationTypeLabel } from './notificationMeta';
import styles from './NotificationList.module.css';

type NotificationListProps = {
  notifications: AppNotification[];
  onOpen: (notification: AppNotification) => void;
  onMarkRead?: (notification: AppNotification) => void;
  onConfirm?: (notification: AppNotification) => void;
  onChangePassword?: (notification: AppNotification) => void;
  busyUuid?: string | null;
  showConfirm?: boolean;
};

function formatDate(value: string, lang: 'es' | 'en'): string {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (!match) return value;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0),
  );
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function toneClass(tone: ReturnType<typeof notificationTone>): string {
  switch (tone) {
    case 'purple':
      return styles.tonePurple;
    case 'success':
      return styles.toneSuccess;
    case 'warning':
      return styles.toneWarning;
    case 'danger':
      return styles.toneDanger;
    default:
      return styles.toneInfo;
  }
}

export function NotificationList({
  notifications,
  onOpen,
  onMarkRead,
  onConfirm,
  onChangePassword,
  busyUuid,
  showConfirm = false,
}: NotificationListProps) {
  const { t, lang } = useI18n();

  return (
    <div className={styles.list}>
      {notifications.map((notification) => {
        const tone = notificationTone(notification.type);
        const confirmed = Boolean(notification.confirmed_at);
        const isBusy = busyUuid === notification.uuid;
        const typeLabel = notificationTypeLabel(t, notification.type);

        return (
          <article
            key={notification.uuid}
            className={`${styles.item} ${notification.read_at ? '' : styles.unread}`}
          >
            <button
              type="button"
              className={styles.itemMain}
              onClick={() => onOpen(notification)}
            >
              <span className={`${styles.icon} ${toneClass(tone)}`}>
                <IconBell size={18} />
              </span>
              <span className={styles.content}>
                <span className={styles.topLine}>
                  <span className={`${styles.typeBadge} ${toneClass(tone)}`}>
                    {typeLabel}
                  </span>
                  <time className={styles.date}>
                    {formatDate(notification.created_at, lang)}
                  </time>
                </span>
                <strong className={styles.title}>{notification.title}</strong>
                {notification.body ? (
                  <span className={styles.preview}>{notification.body}</span>
                ) : null}
              </span>
              {!notification.read_at ? (
                <span className={styles.unreadDot} aria-hidden="true" />
              ) : null}
            </button>

            <div className={styles.actions}>
              {showConfirm && notification.requires_confirmation ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={confirmed}
                  className={`${styles.switch} ${confirmed ? styles.switchOn : ''}`}
                  disabled={confirmed || isBusy || !onConfirm}
                  onClick={() => onConfirm?.(notification)}
                >
                  <span className={styles.switchThumb} aria-hidden="true" />
                  <span>
                    {confirmed
                      ? t('notifications.confirmed')
                      : t('notifications.confirm_attendance')}
                  </span>
                </button>
              ) : null}
              {notification.type === 'password_expiring' && onChangePassword ? (
                <button
                  type="button"
                  className={styles.updatePassword}
                  onClick={() => onChangePassword(notification)}
                >
                  {t('notifications.update_password')}
                </button>
              ) : null}
              {!notification.read_at && onMarkRead ? (
                <button
                  type="button"
                  className={styles.markRead}
                  disabled={isBusy}
                  onClick={() => onMarkRead(notification)}
                >
                  <IconCheck size={14} />
                  {t('notifications.mark_read')}
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
