/**
 * Ciclo de vida del gafete QR.
 *
 * Flujo:
 *   pendiente -> se emite el primer QR
 *   activo    -> se puede ver, imprimir o reportar como extraviado
 *   extraviado -> se confirma el extravío y se reemplaza el código
 *
 * El QR se descarga como blob porque el endpoint exige las credenciales del
 * sistema, que una etiqueta <img> no puede enviar.
 */
import { useEffect, useState } from 'react';

import {
  getBadge,
  getQrImage,
  issueFirstBadge,
  replaceLostBadge,
  reportBadgeLost,
} from '../../api/employees';
import type { BadgeData, Employee } from '../../api/employees';
import { ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconAlertTriangle,
  IconBadge,
  IconPrinter,
  IconQr,
  IconRefresh,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { useI18n } from '../../i18n/I18nProvider';
import { buildBadgePrintHtml } from './badgePrint';
import { formatDateTime } from './employeeUtils';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type BadgeModalProps = {
  employee: Employee;
  onClose: () => void;
};

export function BadgeModal({ employee, onClose }: BadgeModalProps) {
  const { t, lang } = useI18n();
  const alert = useAlert();

  const [badge, setBadge] = useState<BadgeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);

    getBadge(employee.uuid)
      .then((data) => {
        if (active) setBadge(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [employee.uuid]);

  const qrCode = badge?.employee.employee_code ?? null;

  useEffect(() => {
    if (!qrCode) {
      setQrUrl(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setQrLoading(true);

    getQrImage(employee.uuid)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setQrUrl(objectUrl);
      })
      .catch(() => {
        if (active) setQrUrl(null);
      })
      .finally(() => {
        if (active) setQrLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [employee.uuid, qrCode]);

  const name = badge?.employee.full_name ?? `${employee.first_name} ${employee.last_name}`;

  function errorMessage(error: unknown): string {
    if (!(error instanceof ApiError)) return t('employees.errors.text');
    return error.message || t('employees.errors.text');
  }

  async function runAction(
    action: () => Promise<BadgeData>,
    confirm: { title: string; text: string; accept: string },
    success: { title: string; text: string },
    key: string,
  ) {
    const confirmed = await alert.confirm({
      tone: 'question',
      title: confirm.title,
      text: confirm.text,
      acceptLabel: confirm.accept,
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    setBusy(key);
    try {
      const next = await action();
      setBadge(next);
      await alert.alert({
        tone: 'success',
        title: success.title,
        text: success.text,
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setBusy(null);
    }
  }

  function printCredential() {
    if (!qrUrl || !badge) return;

    const printable = window.open('', '_blank', 'width=760,height=920');
    if (!printable) {
      void alert.alert({
        tone: 'warning',
        title: t('employees.errors.title'),
        text: t('employees.badge.print_blocked'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      return;
    }

    const locale = lang === 'en' ? 'en-US' : 'es-MX';
    const generatedDate = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    const logoUrl = new URL('/changing-logo.png', window.location.origin).href;

    const html = buildBadgePrintHtml({
      lang,
      title: t('employees.badge.print_title', { name }),
      name,
      position: badge.employee.position,
      department: badge.employee.department,
      employeeNumber: badge.employee.employee_number,
      employeeCode: badge.employee.employee_code,
      status: badge.status,
      statusLabel: t('employees.badge.status.' + badge.status),
      subtitle: t('employees.badge.print_subtitle'),
      credentialLabel: t('employees.badge.print_credential'),
      validNote: t('employees.badge.print_valid'),
      footer: t('employees.badge.print_footer'),
      numberLabel: t('employees.badge.employee_number'),
      codeLabel: t('employees.badge.code'),
      qrUrl,
      qrAlt: t('employees.badge.qr_alt', { name }),
      generatedDate,
      logoUrl,
    });

    printable.document.open();
    printable.document.write(html);
    printable.document.close();
    printable.focus();
  }

  function eventLabel(type: string): string {
    const key = `employees.badge.event_labels.${type}`;
    const value = t(key);
    return value === key ? type : value;
  }

  const status = badge?.status ?? 'pending';

  return (
    <Modal
      title={t('employees.badge.title', { name })}
      subtitle={t('employees.badge.subtitle')}
      icon={<IconQr size={19} />}
      size="lg"
      onClose={onClose}
      footer={(close) => (
        <button type="button" className={ui.buttonPrimary} onClick={close}>
          {t('employees.badge.close')}
        </button>
      )}
    >
      {loading ? (
        <div className={ui.inlineLoading}>{t('employees.loading')}</div>
      ) : failed || !badge ? (
        <div className={ui.errorBox}>{t('employees.errors.text')}</div>
      ) : (
        <>
          <div className={styles.badgeLayout}>
            <div className={styles.qrPanel}>
              <div className={styles.qrFrame}>
                {qrLoading ? (
                  <div className={styles.qrLoading}>
                    <span className={ui.spinner} aria-hidden="true" />
                    <span>{t('employees.badge.loading_qr')}</span>
                  </div>
                ) : qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={t('employees.badge.qr_alt', { name })}
                    className={styles.qrImage}
                  />
                ) : (
                  <div className={styles.qrLoading}>{t('employees.errors.text')}</div>
                )}
              </div>
              <span className={styles.qrHint}>CHANGING</span>
            </div>

            <div className={styles.badgeInfo}>
              <div className={styles.badgeTop}>
                <div className={styles.badgeIcon}>
                  <IconBadge size={22} />
                </div>
                <div>
                  <h3 className={styles.badgeName}>{name}</h3>
                  <p className={styles.badgeRole}>
                    {badge.employee.position ?? '—'}
                    {badge.employee.department
                      ? ` · ${badge.employee.department}`
                      : ''}
                  </p>
                </div>
              </div>

              <span
                className={`${ui.pill} ${
                  status === 'lost'
                    ? ui.pillDanger
                    : status === 'active'
                      ? ui.pillOk
                      : ui.pillWarn
                }`}
              >
                {t(`employees.badge.status.${status}`)}
              </span>

              <dl className={styles.badgeMeta}>
                <div>
                  <dt>{t('employees.badge.employee_number')}</dt>
                  <dd>{badge.employee.employee_number ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('employees.badge.code')}</dt>
                  <dd className={styles.codeValue}>{badge.employee.employee_code ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('employees.badge.issue_count')}</dt>
                  <dd>{badge.issue_count}</dd>
                </div>
                <div>
                  <dt>{t('employees.badge.last_issued')}</dt>
                  <dd>
                    {badge.last_issued_at
                      ? formatDateTime(badge.last_issued_at, lang)
                      : t('employees.badge.never')}
                  </dd>
                </div>
                {badge.reported_lost_at ? (
                  <div>
                    <dt>{t('employees.badge.reported_lost')}</dt>
                    <dd>{formatDateTime(badge.reported_lost_at, lang)}</dd>
                  </div>
                ) : null}
              </dl>

              <div className={styles.badgeActions}>
                {badge.can_issue_first ? (
                  <button
                    type="button"
                    className={ui.buttonPrimary}
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction(
                        () => issueFirstBadge(employee.uuid),
                        {
                          title: t('employees.badge.confirm_issue_title'),
                          text: t('employees.badge.confirm_issue_text', { name }),
                          accept: t('employees.badge.confirm_issue_accept'),
                        },
                        {
                          title: t('employees.badge.success_issue_title'),
                          text: t('employees.badge.success_issue_text'),
                        },
                        'issue',
                      )
                    }
                  >
                    <IconQr size={15} />
                    {busy === 'issue'
                      ? t('employees.form.saving')
                      : t('employees.badge.first_issue')}
                  </button>
                ) : null}

                {badge.can_report_lost ? (
                  <button
                    type="button"
                    className={ui.buttonWarn}
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction(
                        () => reportBadgeLost(employee.uuid),
                        {
                          title: t('employees.badge.confirm_lost_title'),
                          text: t('employees.badge.confirm_lost_text', { name }),
                          accept: t('employees.badge.confirm_lost_accept'),
                        },
                        {
                          title: t('employees.badge.success_lost_title'),
                          text: t('employees.badge.success_lost_text'),
                        },
                        'lost',
                      )
                    }
                  >
                    <IconAlertTriangle size={15} />
                    {busy === 'lost'
                      ? t('employees.form.saving')
                      : t('employees.badge.report_lost')}
                  </button>
                ) : null}

                {badge.can_replace ? (
                  <button
                    type="button"
                    className={ui.buttonPrimary}
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction(
                        () => replaceLostBadge(employee.uuid),
                        {
                          title: t('employees.badge.confirm_replace_title'),
                          text: t('employees.badge.confirm_replace_text', { name }),
                          accept: t('employees.badge.confirm_replace_accept'),
                        },
                        {
                          title: t('employees.badge.success_replace_title'),
                          text: t('employees.badge.success_replace_text'),
                        },
                        'replace',
                      )
                    }
                  >
                    <IconRefresh size={15} />
                    {busy === 'replace'
                      ? t('employees.form.saving')
                      : t('employees.badge.replace')}
                  </button>
                ) : null}

                <button
                  type="button"
                  className={ui.buttonGhost}
                  onClick={printCredential}
                  disabled={!qrUrl}
                >
                  <IconPrinter size={15} />
                  {t('employees.badge.print_pdf')}
                </button>
              </div>

              {badge.can_report_lost ? (
                <p className={ui.helper}>{t('employees.badge.need_lost')}</p>
              ) : null}
            </div>
          </div>

          <section className={styles.badgeEvents}>
            <h3 className={ui.sectionTitle}>{t('employees.badge.events_title')}</h3>
            {badge.events.length === 0 ? (
              <p className={ui.helper}>{t('employees.badge.no_events')}</p>
            ) : (
              <ol className={styles.eventList}>
                {badge.events.map((event) => (
                  <li key={event.uuid} className={styles.eventItem}>
                    <span className={styles.eventDot} aria-hidden="true" />
                    <div>
                      <strong>{eventLabel(event.event_type)}</strong>
                      <span>
                        {formatDateTime(event.created_at, lang)}
                        {event.employee_code ? ` · ${event.employee_code}` : ''}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </Modal>
  );
}
