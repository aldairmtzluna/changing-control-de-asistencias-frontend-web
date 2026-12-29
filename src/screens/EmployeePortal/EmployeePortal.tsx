/**
 * Portal de empleado / vista administrativa de superadministrador.
 *
 * El empleado ve únicamente su información: checadas, notificaciones y gafete.
 * El superadministrador usa la misma vista con un selector de empleado y puede
 * enviar avisos y administrar el ciclo de vida del QR.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError, apiEventStream } from '../../api/client';
import {
  confirmPortalNotification,
  getPortalBadge,
  getPortalBadgeQr,
  getPortalNotifications,
  getPortalProfile,
  getPortalScans,
  listPortalEmployees,
  markAllPortalNotificationsRead,
  markPortalNotificationRead,
  reportPortalBadgeLost,
  requestPortalBadgeReplacement,
} from '../../api/employeePortal';
import type {
  PortalBadge,
  PortalEmployee,
  PortalNotification,
  PortalScan,
} from '../../api/employeePortal';
import type { Employee } from '../../api/employees';
import { useSession } from '../../auth/SessionProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconAlertTriangle,
  IconBell,
  IconCheck,
  IconClipboard,
  IconQr,
  IconUsers,
} from '../../components/icons/Icons';
import { NotificationDetailModal } from '../../components/notifications/NotificationDetailModal';
import { NotificationList } from '../../components/notifications/NotificationList';
import { useI18n } from '../../i18n/I18nProvider';
import { AdminLayout } from '../Admin/AdminLayout';
import styles from './EmployeePortal.module.css';

type Tab = 'scans' | 'notifications' | 'badge';

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (!match) return String(value);
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0),
  );
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function employeeName(employee: Pick<PortalEmployee, 'first_name' | 'last_name'>): string {
  return `${employee.first_name} ${employee.last_name}`.trim();
}

export function EmployeePortal() {
  const { user } = useSession();
  const { t } = useI18n();
  const alert = useAlert();
  const navigate = useNavigate();
  const isSuperAdmin = user?.role.slug === 'superadmin';

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedUuid, setSelectedUuid] = useState('');
  const [profile, setProfile] = useState<PortalEmployee | null>(null);
  const [scans, setScans] = useState<PortalScan[]>([]);
  const [scanSummary, setScanSummary] = useState({
    total: 0,
    on_time: 0,
    late: 0,
    incidences: 0,
  });
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [badge, setBadge] = useState<PortalBadge | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('scans');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedNotification, setSelectedNotification] =
    useState<PortalNotification | null>(null);
  const qrObjectUrl = useRef<string | null>(null);

  const targetUuid = isSuperAdmin ? selectedUuid : null;

  const loadEmployees = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const rows = await listPortalEmployees();
      setEmployees(rows);
      setSelectedUuid((current) => {
        if (current) return current;
        return (rows.find((row) => row.user_id) ?? rows[0])?.uuid ?? '';
      });
    } catch {
      setEmployees([]);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const loadData = useCallback(async () => {
    if (isSuperAdmin && !selectedUuid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [profileRes, scansRes, notificationsRes, badgeRes] = await Promise.all([
        getPortalProfile(targetUuid),
        getPortalScans(targetUuid, { limit: 100 }),
        getPortalNotifications(targetUuid),
        getPortalBadge(targetUuid),
      ]);
      setProfile(profileRes.profile);
      setUnread(profileRes.unread_notifications);
      setScans(scansRes.logs);
      setScanSummary(scansRes.summary);
      setNotifications(notificationsRes.notifications);
      setUnread(notificationsRes.unread_count);
      setBadge(badgeRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('employeePortal.errors.load'));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, selectedUuid, targetUuid, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (isSuperAdmin && !selectedUuid) return;

    const controller = new AbortController();
    let retryTimer: number | null = null;
    const streamPath = targetUuid
      ? `/api/notifications/stream?employee_uuid=${encodeURIComponent(targetUuid)}`
      : '/api/notifications/stream';

    const connect = async () => {
      while (!controller.signal.aborted) {
        try {
          await apiEventStream(streamPath, {
            signal: controller.signal,
            onEvent: (raw) => {
              try {
                const payload = JSON.parse(raw) as {
                  notifications?: PortalNotification[];
                  unread_count?: number;
                };
                if (Array.isArray(payload.notifications)) {
                  setNotifications(payload.notifications);
                  setUnread(Number(payload.unread_count ?? 0));
                  setSelectedNotification((current) =>
                    current
                      ? payload.notifications?.find(
                          (item) => item.uuid === current.uuid,
                        ) ?? current
                      : null,
                  );
                }
              } catch {
                // Evento incompleto: llegará una nueva instantánea.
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
  }, [isSuperAdmin, selectedUuid, targetUuid]);

  useEffect(() => {
    if (qrObjectUrl.current) {
      URL.revokeObjectURL(qrObjectUrl.current);
      qrObjectUrl.current = null;
    }
    setQrUrl(null);

    if (!badge || badge.status !== 'active') return;

    let active = true;
    getPortalBadgeQr(targetUuid)
      .then((blob) => {
        if (!active) return;
        const nextUrl = URL.createObjectURL(blob);
        qrObjectUrl.current = nextUrl;
        setQrUrl(nextUrl);
      })
      .catch(() => {
        if (active) setQrUrl(null);
      });

    return () => {
      active = false;
    };
  }, [badge, targetUuid]);

  useEffect(
    () => () => {
      if (qrObjectUrl.current) URL.revokeObjectURL(qrObjectUrl.current);
    },
    [],
  );

  async function handleMarkRead(notification: PortalNotification) {
    if (notification.read_at || busy) return;
    setBusy(notification.uuid);
    try {
      const res = await markPortalNotificationRead(notification.uuid, targetUuid);
      const readAt = new Date().toISOString();
      setUnread(res.unread_count);
      setNotifications((current) =>
        current.map((item) =>
          item.uuid === notification.uuid ? { ...item, read_at: readAt } : item,
        ),
      );
      setSelectedNotification((current) =>
        current?.uuid === notification.uuid ? { ...current, read_at: readAt } : current,
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirmNotification(notification: PortalNotification) {
    if (
      !notification.requires_confirmation ||
      notification.confirmed_at ||
      busy
    ) {
      return;
    }

    setBusy(notification.uuid);
    try {
      const res = await confirmPortalNotification(notification.uuid, targetUuid);
      const confirmedAt = new Date().toISOString();
      setUnread(res.unread_count);
      setNotifications((current) =>
        current.map((item) =>
          item.uuid === notification.uuid
            ? {
                ...item,
                read_at: item.read_at ?? confirmedAt,
                confirmed_at: confirmedAt,
              }
            : item,
        ),
      );
      setSelectedNotification((current) =>
        current?.uuid === notification.uuid
          ? {
              ...current,
              read_at: current.read_at ?? confirmedAt,
              confirmed_at: confirmedAt,
            }
          : current,
      );
    } catch (err) {
      await alert.alert({
        tone: 'error',
        title: t('employeePortal.errors.title'),
        text:
          err instanceof ApiError
            ? err.message
            : t('employeePortal.errors.notification'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleMarkAllRead() {
    if (!unread || busy) return;
    setBusy('read-all');
    try {
      await markAllPortalNotificationsRead(targetUuid);
      setUnread(0);
      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          read_at: item.read_at ?? new Date().toISOString(),
        })),
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleReportLost() {
    if (!badge || busy) return;
    const confirmed = await alert.confirm({
      tone: 'warning',
      title: t('employeePortal.badge.confirm_lost_title'),
      text: t('employeePortal.badge.confirm_lost_text'),
      acceptLabel: t('employeePortal.badge.confirm_lost_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setBusy('report-lost');
    try {
      const next = await reportPortalBadgeLost(targetUuid);
      setBadge(next);
      await alert.alert({
        tone: 'success',
        title: t('employeePortal.badge.lost_success_title'),
        text: t('employeePortal.badge.lost_success_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } catch (err) {
      await alert.alert({
        tone: 'error',
        title: t('employeePortal.errors.title'),
        text: err instanceof ApiError ? err.message : t('employeePortal.errors.badge'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleRequestReplacement() {
    if (!badge || busy) return;
    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('employeePortal.badge.confirm_replace_title'),
      text: t('employeePortal.badge.confirm_replace_text'),
      acceptLabel: t('employeePortal.badge.confirm_replace_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setBusy('replace');
    try {
      const next = await requestPortalBadgeReplacement(targetUuid);
      setBadge(next);
      await alert.alert({
        tone: 'success',
        title: t('employeePortal.badge.replace_success_title'),
        text: t('employeePortal.badge.replace_success_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } catch (err) {
      await alert.alert({
        tone: 'error',
        title: t('employeePortal.errors.title'),
        text: err instanceof ApiError ? err.message : t('employeePortal.errors.badge'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setBusy(null);
    }
  }

  const employeeLabel = useMemo(() => {
    if (!profile) return '';
    return employeeName(profile);
  }, [profile]);

  const badgeStatusLabel = useMemo(() => {
    if (!badge) return '';
    return t(`employeePortal.badge.status_${badge.status}`);
  }, [badge, t]);

  const title = isSuperAdmin
    ? t('employeePortal.admin_title')
    : t('employeePortal.title');

  return (
    <AdminLayout active="employee-portal">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.eyebrow}>{t('employeePortal.eyebrow')}</span>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.subtitle}>
              {isSuperAdmin
                ? t('employeePortal.admin_subtitle')
                : t('employeePortal.subtitle')}
            </p>
          </div>

          {isSuperAdmin ? (
            <label className={styles.employeePicker}>
              <span>{t('employeePortal.select_employee')}</span>
              <select
                value={selectedUuid}
                onChange={(event) => setSelectedUuid(event.target.value)}
              >
                <option value="">{t('employeePortal.select_employee_placeholder')}</option>
                {employees.map((employee) => (
                  <option key={employee.uuid} value={employee.uuid}>
                    {employee.first_name} {employee.last_name}
                    {employee.employee_number ? ` · ${employee.employee_number}` : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </section>

        {error ? (
          <div className={styles.errorBanner} role="alert">
            <IconAlertTriangle size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        {loading ? (
          <div className={styles.loading}>{t('employeePortal.loading')}</div>
        ) : !profile ? (
          <div className={styles.emptyState}>
            <IconUsers size={28} />
            <p>
              {isSuperAdmin
                ? t('employeePortal.select_employee_placeholder')
                : t('employeePortal.no_profile')}
            </p>
          </div>
        ) : (
          <>
            <section className={styles.cards}>
              <article className={styles.card}>
                <span className={styles.cardLabel}>{t('employeePortal.cards.employee')}</span>
                <span className={styles.cardValue}>{employeeLabel}</span>
                <span className={styles.cardHint}>
                  {profile.employee_number ?? profile.employee_code ?? '—'}
                </span>
              </article>
              <article className={styles.card}>
                <span className={styles.cardLabel}>{t('employeePortal.cards.scans')}</span>
                <span className={styles.cardValue}>{scanSummary.total}</span>
                <span className={styles.cardHint}>
                  {t('employeePortal.cards.late', { count: scanSummary.late })}
                </span>
              </article>
              <article className={styles.card}>
                <span className={styles.cardLabel}>
                  {t('employeePortal.cards.notifications')}
                </span>
                <span className={styles.cardValue}>{unread}</span>
                <span className={styles.cardHint}>
                  {t('employeePortal.cards.unread')}
                </span>
              </article>
              <article className={styles.card}>
                <span className={styles.cardLabel}>{t('employeePortal.cards.badge')}</span>
                <span className={styles.cardValue}>{badgeStatusLabel}</span>
                <span className={styles.cardHint}>
                  {profile.position ?? profile.department ?? '—'}
                </span>
              </article>
            </section>

            <div className={styles.tabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'scans'}
                className={`${styles.tab} ${tab === 'scans' ? styles.tabActive : ''}`}
                onClick={() => setTab('scans')}
              >
                <IconClipboard size={17} />
                {t('employeePortal.tabs.scans')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'notifications'}
                className={`${styles.tab} ${
                  tab === 'notifications' ? styles.tabActive : ''
                }`}
                onClick={() => setTab('notifications')}
              >
                <IconBell size={17} />
                {t('employeePortal.tabs.notifications')}
                {unread > 0 ? <span className={styles.badgeCount}>{unread}</span> : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'badge'}
                className={`${styles.tab} ${tab === 'badge' ? styles.tabActive : ''}`}
                onClick={() => setTab('badge')}
              >
                <IconQr size={17} />
                {t('employeePortal.tabs.badge')}
              </button>
            </div>

            {tab === 'scans' ? (
              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <div>
                    <h2>{t('employeePortal.scans.title')}</h2>
                    <p>{t('employeePortal.scans.subtitle')}</p>
                  </div>
                  <span className={styles.panelStat}>
                    {t('employeePortal.scans.count', { count: scans.length })}
                  </span>
                </div>

                {scans.length === 0 ? (
                  <p className={styles.emptyText}>{t('employeePortal.scans.empty')}</p>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>{t('employeePortal.scans.date')}</th>
                          <th>{t('employeePortal.scans.movement')}</th>
                          <th>{t('employeePortal.scans.status')}</th>
                          <th>{t('employeePortal.scans.kiosk')}</th>
                          <th>{t('employeePortal.scans.notes')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scans.map((scan) => (
                          <tr key={scan.uuid}>
                            <td>
                              <span className={styles.strongCell}>
                                {formatDateTime(scan.checked_at)}
                              </span>
                            </td>
                            <td>
                              <span className={styles.tag}>
                                {t(`admin.values.movement.${scan.movement}`) ===
                                `admin.values.movement.${scan.movement}`
                                  ? scan.movement
                                  : t(`admin.values.movement.${scan.movement}`)}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`${styles.tag} ${
                                  scan.check_status === 'late'
                                    ? styles.tagWarn
                                    : scan.check_status === 'absence'
                                      ? styles.tagDanger
                                      : styles.tagOk
                                }`}
                              >
                                {t(`admin.values.checkStatus.${scan.check_status}`) ===
                                `admin.values.checkStatus.${scan.check_status}`
                                  ? scan.check_status
                                  : t(`admin.values.checkStatus.${scan.check_status}`)}
                              </span>
                            </td>
                            <td>{scan.kiosk_name ?? '—'}</td>
                            <td>{scan.notes ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : null}

            {tab === 'notifications' ? (
              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <div>
                    <h2>{t('employeePortal.notifications.title')}</h2>
                    <p>{t('employeePortal.notifications.subtitle')}</p>
                  </div>
                  {unread > 0 ? (
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      disabled={busy === 'read-all'}
                      onClick={() => void handleMarkAllRead()}
                    >
                      <IconCheck size={16} />
                      {t('employeePortal.notifications.mark_all')}
                    </button>
                  ) : null}
                </div>

                {notifications.length === 0 ? (
                  <p className={styles.emptyText}>
                    {t('employeePortal.notifications.empty')}
                  </p>
                ) : (
                  <NotificationList
                    notifications={notifications}
                    onOpen={(notification) => {
                      setSelectedNotification(notification);
                      if (!notification.read_at) void handleMarkRead(notification);
                    }}
                    onMarkRead={(notification) => void handleMarkRead(notification)}
                    onConfirm={(notification) =>
                      void handleConfirmNotification(notification)
                    }
                    onChangePassword={
                      isSuperAdmin ? undefined : () => navigate('/change-password')
                    }
                    busyUuid={busy}
                    showConfirm
                  />
                )}
              </section>
            ) : null}

            {tab === 'badge' ? (
              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <div>
                    <h2>{t('employeePortal.badge.title')}</h2>
                    <p>{t('employeePortal.badge.subtitle')}</p>
                  </div>
                  <span
                    className={`${styles.tag} ${
                      badge?.status === 'active'
                        ? styles.tagOk
                        : badge?.status === 'lost'
                          ? styles.tagDanger
                          : styles.tagWarn
                    }`}
                  >
                    {badgeStatusLabel}
                  </span>
                </div>

                {badge ? (
                  <div className={styles.badgeLayout}>
                    <div className={styles.badgeCard}>
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={t('employeePortal.badge.qr_alt')}
                          className={styles.qrImage}
                        />
                      ) : (
                        <div className={styles.qrPlaceholder}>
                          <IconQr size={44} />
                          <span>{t('employeePortal.badge.no_qr')}</span>
                        </div>
                      )}
                      <div className={styles.badgeCode}>
                        <span>{t('employeePortal.badge.code')}</span>
                        <code>{badge.employee.employee_code ?? profile.employee_code ?? '—'}</code>
                      </div>
                    </div>

                    <div className={styles.badgeInfo}>
                      <h3>{employeeLabel}</h3>
                      <p>{profile.position ?? t('employeePortal.badge.no_position')}</p>
                      <dl className={styles.infoGrid}>
                        <div>
                          <dt>{t('employeePortal.badge.status_label')}</dt>
                          <dd>{badgeStatusLabel}</dd>
                        </div>
                        <div>
                          <dt>{t('employeePortal.badge.issue_count')}</dt>
                          <dd>{badge.issue_count}</dd>
                        </div>
                        <div>
                          <dt>{t('employeePortal.badge.last_issued')}</dt>
                          <dd>{formatDateTime(badge.last_issued_at)}</dd>
                        </div>
                        <div>
                          <dt>{t('employeePortal.badge.reported_lost')}</dt>
                          <dd>{formatDateTime(badge.reported_lost_at)}</dd>
                        </div>
                      </dl>

                      <div className={styles.badgeActions}>
                        {badge.can_report_lost ? (
                          <button
                            type="button"
                            className={styles.dangerButton}
                            disabled={busy === 'report-lost'}
                            onClick={() => void handleReportLost()}
                          >
                            <IconAlertTriangle size={16} />
                            {t('employeePortal.badge.report_lost')}
                          </button>
                        ) : null}
                        {badge.can_request_replacement ? (
                          <button
                            type="button"
                            className={styles.primaryButton}
                            disabled={busy === 'replace'}
                            onClick={() => void handleRequestReplacement()}
                          >
                            <IconQr size={16} />
                            {t('employeePortal.badge.request_replacement')}
                          </button>
                        ) : null}
                        {badge.status === 'pending' ? (
                          <p className={styles.formHint}>
                            {t('employeePortal.badge.pending_help')}
                          </p>
                        ) : null}
                      </div>

                      {badge.events.length > 0 ? (
                        <div className={styles.events}>
                          <h4>{t('employeePortal.badge.history')}</h4>
                          <ul>
                            {badge.events.map((event) => (
                              <li key={event.uuid}>
                                <span>
                                  {t(`admin.values.badgeEvent.${event.event_type}`) ===
                                  `admin.values.badgeEvent.${event.event_type}`
                                    ? event.event_type
                                    : t(`admin.values.badgeEvent.${event.event_type}`)}
                                </span>
                                <time>{formatDateTime(event.created_at)}</time>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>

      {selectedNotification ? (
        <NotificationDetailModal
          notification={selectedNotification}
          onClose={() => setSelectedNotification(null)}
          onConfirm={(notification) => void handleConfirmNotification(notification)}
          onChangePassword={
            isSuperAdmin
              ? undefined
              : () => {
                  setSelectedNotification(null);
                  navigate('/change-password');
                }
          }
          confirmable
          busy={busy === selectedNotification.uuid}
        />
      ) : null}
    </AdminLayout>
  );
}
