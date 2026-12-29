/**
 * Detalle completo del empleado.
 * Es una modal de consulta: no modifica datos y se cierra con la X, con
 * Cancelar o haciendo clic fuera.
 */
import { useEffect, useState } from 'react';

import { getEmployee } from '../../api/employees';
import type { Employee } from '../../api/employees';
import { IconEye } from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { useI18n } from '../../i18n/I18nProvider';
import { formatDateOnly, formatDateTime, getInitials } from './employeeUtils';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type EmployeeDetailModalProps = {
  employee: Employee;
  onClose: () => void;
};

export function EmployeeDetailModal({ employee, onClose }: EmployeeDetailModalProps) {
  const { t, lang } = useI18n();
  const [detail, setDetail] = useState<Employee | null>(employee);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    getEmployee(employee.uuid)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch(() => {
        // Si falla, se conserva la fila del listado, que ya trae lo esencial.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [employee.uuid]);

  const name = `${detail?.first_name ?? ''} ${detail?.last_name ?? ''}`.trim();
  const badgeStatus = detail?.badge_reported_lost_at
    ? 'lost'
    : (detail?.badge_issue_count ?? 0) > 0
      ? 'active'
      : 'pending';

  const rows = [
    {
      label: t('employees.detail.employee_number'),
      value: detail?.employee_number ?? '—',
    },
    { label: t('employees.detail.rfc'), value: detail?.rfc ?? '—' },
    { label: t('employees.detail.curp'), value: detail?.curp ?? '—' },
    { label: t('employees.detail.imss'), value: detail?.imss_number ?? '—' },
    { label: t('employees.detail.email'), value: detail?.email ?? '—' },
    { label: t('employees.detail.phone'), value: detail?.phone ?? '—' },
    { label: t('employees.detail.position'), value: detail?.position_name ?? '—' },
    { label: t('employees.detail.department'), value: detail?.department_name ?? '—' },
    {
      label: t('employees.detail.supervisor'),
      value: detail?.supervisor_name ?? t('employees.detail.no_supervisor'),
    },
    {
      label: t('employees.detail.hire_date'),
      value: detail?.hire_date ? formatDateOnly(detail.hire_date, lang) : '—',
    },
    {
      label: t('employees.detail.created_at'),
      value: detail?.created_at ? formatDateTime(detail.created_at, lang) : '—',
    },
  ];

  return (
    <Modal
      title={t('employees.detail.title')}
      subtitle={t('employees.detail.subtitle', { name })}
      icon={<IconEye size={19} />}
      size="md"
      onClose={onClose}
      footer={(close) => (
        <button type="button" className={ui.buttonPrimary} onClick={close}>
          {t('employees.detail.close')}
        </button>
      )}
    >
      <div className={styles.detailHead}>
        <div className={styles.avatarLarge} aria-hidden="true">
          {getInitials(detail?.first_name ?? '', detail?.last_name ?? '')}
        </div>
        <div className={styles.detailIdentity}>
          <h3 className={styles.detailName}>{name || '—'}</h3>
          <span className={styles.detailRole}>{detail?.position_name ?? '—'}</span>
          <div className={styles.chipRow}>
            <span className={`${ui.pill} ${detail?.status ? ui.pillOk : ui.pillDanger}`}>
              {detail?.status ? t('employees.status.active') : t('employees.status.inactive')}
            </span>
            <span
              className={`${ui.pill} ${
                badgeStatus === 'lost'
                  ? ui.pillDanger
                  : badgeStatus === 'active'
                    ? ui.pillOk
                    : ui.pillNeutral
              }`}
            >
              {t(`employees.detail.badge_${badgeStatus}`)}
            </span>
          </div>
        </div>
      </div>

      {loading ? <div className={ui.inlineLoading}>{t('employees.loading')}</div> : null}

      <dl className={styles.detailGrid}>
        {rows.map((row) => (
          <div key={row.label} className={styles.detailItem}>
            <dt className={styles.detailLabel}>{row.label}</dt>
            <dd className={styles.detailValue}>{row.value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.detailBadgeLine}>
        <span className={styles.detailLabel}>{t('employees.badge.code')}</span>
        <code className={styles.codeValue}>{detail?.employee_code?.trim() || '—'}</code>
      </div>
    </Modal>
  );
}
