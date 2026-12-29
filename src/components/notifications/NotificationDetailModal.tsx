import type { AppNotification } from '../../api/notifications';
import { useI18n } from '../../i18n/I18nProvider';
import { IconBell, IconCheck } from '../icons/Icons';
import { Modal } from '../modal/Modal';
import { notificationTone, notificationTypeLabel } from './notificationMeta';
import styles from './NotificationDetailModal.module.css';

type NotificationDetailModalProps = {
  notification: AppNotification;
  onClose: () => void;
  onConfirm?: (notification: AppNotification) => void;
  onChangePassword?: () => void;
  confirmable?: boolean;
  busy?: boolean;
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
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date);
}

export function NotificationDetailModal({
  notification,
  onClose,
  onConfirm,
  onChangePassword,
  confirmable = false,
  busy = false,
}: NotificationDetailModalProps) {
  const { t, lang } = useI18n();
  const tone = notificationTone(notification.type);
  const confirmed = Boolean(notification.confirmed_at);
  const typeLabel = notificationTypeLabel(t, notification.type);

  return (
    <Modal
      title={t('notifications.detail.title')}
      subtitle={t('notifications.detail.subtitle')}
      icon={<IconBell size={18} />}
      size="md"
      onClose={onClose}
      footer={(close) => (
        <button type="button" className={styles.closeButton} onClick={close}>
          {t('notifications.detail.close')}
        </button>
      )}
    >
      <div className={styles.content}>
        <div className={styles.head}>
          <span className={`${styles.typeBadge} ${styles[`tone_${tone}`]}`}>
            {typeLabel}
          </span>
          <time className={styles.date}>
            {formatDate(notification.created_at, lang)}
          </time>
        </div>

        <h3 className={styles.title}>{notification.title}</h3>
        {notification.body ? (
          <p className={styles.body}>{notification.body}</p>
        ) : null}

        <dl className={styles.meta}>
          <div>
            <dt>{t('notifications.detail.type')}</dt>
            <dd>{typeLabel}</dd>
          </div>
          <div>
            <dt>{t('notifications.detail.date')}</dt>
            <dd>{formatDate(notification.created_at, lang)}</dd>
          </div>
          <div>
            <dt>{t('notifications.detail.status')}</dt>
            <dd>
              {notification.read_at
                ? t('notifications.detail.read')
                : t('notifications.detail.unread')}
            </dd>
          </div>
          {notification.requires_confirmation ? (
            <div>
              <dt>{t('notifications.detail.attendance')}</dt>
              <dd>
                {confirmed
                  ? t('notifications.confirmed')
                  : t('notifications.pending_confirmation')}
              </dd>
            </div>
          ) : null}
        </dl>

        {notification.requires_confirmation && confirmable ? (
          <div className={styles.confirmBox}>
            <div>
              <strong>{t('notifications.confirm_attendance_title')}</strong>
              <p>{t('notifications.confirm_attendance_text')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={confirmed}
              className={`${styles.switch} ${confirmed ? styles.switchOn : ''}`}
              disabled={confirmed || busy || !onConfirm}
              onClick={() => onConfirm?.(notification)}
            >
              <span className={styles.switchThumb} aria-hidden="true" />
              <span>
                {confirmed
                  ? t('notifications.confirmed')
                  : t('notifications.confirm_attendance')}
              </span>
            </button>
          </div>
        ) : null}

        {confirmed ? (
          <p className={styles.confirmNote}>
            <IconCheck size={15} />
            {t('notifications.confirmed_at', {
              date: formatDate(notification.confirmed_at ?? '', lang),
            })}
          </p>
        ) : null}

        {notification.type === 'password_expiring' && onChangePassword ? (
          <div className={styles.confirmBox}>
            <div>
              <strong>{t('notifications.update_password_title')}</strong>
              <p>{t('notifications.update_password_text')}</p>
            </div>
            <button
              type="button"
              className={styles.updateButton}
              onClick={onChangePassword}
            >
              {t('notifications.update_password')}
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
