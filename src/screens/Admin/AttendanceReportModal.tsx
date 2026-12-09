import { useEffect, useState } from 'react';

import { apiBlob, ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconCalendar,
  IconDownload,
  IconFileSpreadsheet,
} from '../../components/icons/Icons';
import { DatePicker, MonthPicker } from '../../components/date/DatePicker';
import { Modal } from '../../components/modal/Modal';
import { SearchableSelect } from '../../components/select/SearchableSelect';
import { useI18n } from '../../i18n/I18nProvider';
import { currentMonthKey, formatDateOnly, localDateKey } from '../Employees/employeeUtils';
import ui from '../Employees/EmployeesUi.module.css';
import styles from './AttendanceReportModal.module.css';

type PeriodType = 'day' | 'fortnight' | 'month';

type FormErrors = {
  day?: string;
  month?: string;
  range?: string;
};

type DateBounds = {
  from: string;
  to: string;
};

const MONTH_RE = /^\d{4}-\d{2}$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function monthBounds(month: string): DateBounds {
  if (!MONTH_RE.test(month)) return { from: '', to: '' };
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${pad(lastDay)}` };
}

function fortnightBounds(month: string, half: '1' | '2'): DateBounds {
  const monthRange = monthBounds(month);
  if (!monthRange.from) return monthRange;
  if (half === '1') return { from: `${month}-01`, to: `${month}-15` };
  return { from: `${month}-16`, to: monthRange.to };
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilePart(value: string): string {
  return value.replace(/[^0-9A-Za-z_-]/g, '');
}

type AttendanceReportModalProps = {
  onClose: () => void;
};

export function AttendanceReportModal({ onClose }: AttendanceReportModalProps) {
  const { t, lang } = useI18n();
  const alert = useAlert();

  const today = localDateKey();
  const [periodType, setPeriodType] = useState<PeriodType>('day');
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(currentMonthKey());
  const [half, setHalf] = useState<'1' | '2'>('1');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [errors, setErrors] = useState<FormErrors>({});
  const [generating, setGenerating] = useState(false);

  const bounds =
    periodType === 'fortnight'
      ? fortnightBounds(month, half)
      : periodType === 'month'
        ? monthBounds(month)
        : { from: day, to: day };

  useEffect(() => {
    if (periodType === 'fortnight') {
      const next = fortnightBounds(month, half);
      setFrom(next.from);
      setTo(next.to);
    } else if (periodType === 'month') {
      const next = monthBounds(month);
      setFrom(next.from);
      setTo(next.to);
    }
    setErrors({});
  }, [periodType, month, half]);

  const halfOptions = [
    { value: '1', label: t('attendance_report.first_half') },
    { value: '2', label: t('attendance_report.second_half') },
  ];

  function validate(): boolean {
    const next: FormErrors = {};

    if (periodType === 'day') {
      if (!day) next.day = t('attendance_report.validation.date_required');
    } else {
      if (!month) next.month = t('attendance_report.validation.month_required');
      if (!from || !to) {
        next.range = t('attendance_report.validation.range_required');
      } else if (from > to) {
        next.range = t('attendance_report.validation.range_invalid');
      } else if (!bounds.from || from < bounds.from || to > bounds.to) {
        next.range = t('attendance_report.validation.range_outside');
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function generateReport() {
    if (generating || !validate()) return;

    const reportFrom = periodType === 'day' ? day : from;
    const reportTo = periodType === 'day' ? day : to;
    const query = new URLSearchParams({
      type: periodType,
      from: reportFrom,
      to: reportTo,
    });
    const filename =
      periodType === 'day'
        ? `Reporte_Asistencias_${safeFilePart(reportFrom)}.xlsx`
        : `Reporte_Asistencias_${safeFilePart(reportFrom)}_${safeFilePart(reportTo)}.xlsx`;

    setGenerating(true);
    try {
      const blob = await apiBlob(
        `/api/attendance-reports/excel?${query.toString()}`,
        60_000,
      );
      downloadBlob(blob, filename);

      await alert.alert({
        tone: 'success',
        title: t('attendance_report.success_title'),
        text: t('attendance_report.success_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      onClose();
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('attendance_report.error_title'),
        text:
          error instanceof ApiError
            ? error.message
            : t('attendance_report.error_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setGenerating(false);
    }
  }

  const rangeSummary =
    periodType === 'day'
      ? t('attendance_report.summary_day', {
          date: formatDateOnly(day, lang),
        })
      : t('attendance_report.summary_range', {
          from: formatDateOnly(from, lang),
          to: formatDateOnly(to, lang),
        });

  return (
    <Modal
      title={t('attendance_report.title')}
      subtitle={t('attendance_report.subtitle')}
      icon={<IconFileSpreadsheet size={19} />}
      size="md"
      onClose={onClose}
      footer={(close) => (
        <div className={styles.footerBar}>
          <span className={styles.footerStatus}>{t('attendance_report.report_hint')}</span>
          <div className={styles.footerButtons}>
            <button
              type="button"
              className={ui.buttonGhost}
              onClick={close}
              disabled={generating}
            >
              {t('alert.cancel')}
            </button>
            <button
              type="button"
              className={ui.buttonPrimary}
              onClick={() => void generateReport()}
              disabled={generating}
            >
              {generating ? (
                <span className={ui.spinner} aria-hidden="true" />
              ) : (
                <IconDownload size={15} />
              )}
              {generating
                ? t('attendance_report.generating')
                : t('attendance_report.generate')}
            </button>
          </div>
        </div>
      )}
    >
      <div className={styles.body}>
        <div className={styles.periodRow}>
          <div className={styles.typeBlock}>
            <span className={ui.label}>{t('attendance_report.period_type')}</span>
            <div className={styles.tabs} role="tablist">
              {(
                [
                  ['day', t('attendance_report.day')],
                  ['fortnight', t('attendance_report.fortnight')],
                  ['month', t('attendance_report.month')],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={periodType === value}
                  className={periodType === value ? styles.tabActive : styles.tabIdle}
                  onClick={() => setPeriodType(value)}
                  disabled={generating}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.periodControls}>
            {periodType === 'day' ? (
              <div className={ui.field}>
                <label className={ui.label} htmlFor="attendance-report-day">
                  {t('attendance_report.day_label')}
                </label>
                <DatePicker
                  id="attendance-report-day"
                  className={`${ui.input} ${errors.day ? ui.inputError : ''}`}
                  value={day}
                  onChange={(next) => {
                    setDay(next);
                    setErrors((previous) => ({ ...previous, day: undefined }));
                  }}
                  disabled={generating}
                  ariaInvalid={Boolean(errors.day)}
                  ariaLabel={t('attendance_report.day_label')}
                  matchTriggerWidth
                  placement="below"
                />
                {errors.day ? <span className={ui.fieldError}>{errors.day}</span> : null}
              </div>
            ) : (
              <>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="attendance-report-month">
                    {t('attendance_report.month_label')}
                  </label>
                  <MonthPicker
                    id="attendance-report-month"
                    className={`${ui.input} ${errors.month ? ui.inputError : ''}`}
                    value={month}
                    onChange={(next) => {
                      setMonth(next);
                      setErrors((previous) => ({ ...previous, month: undefined }));
                    }}
                    disabled={generating}
                    ariaInvalid={Boolean(errors.month)}
                    ariaLabel={t('attendance_report.month_label')}
                    matchTriggerWidth
                    placement="below"
                  />
                  {errors.month ? <span className={ui.fieldError}>{errors.month}</span> : null}
                </div>

                {periodType === 'fortnight' ? (
                  <div className={ui.field}>
                    <label className={ui.label} htmlFor="attendance-report-half">
                      {t('attendance_report.fortnight_label')}
                    </label>
                    <SearchableSelect
                      id="attendance-report-half"
                      className={ui.input}
                      value={half}
                      onChange={(value) => setHalf(value as '1' | '2')}
                      options={halfOptions}
                      placeholder={t('attendance_report.fortnight_label')}
                      ariaLabel={t('attendance_report.fortnight_label')}
                    />
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>

        {periodType !== 'day' ? (
          <div className={ui.field}>
            <span className={ui.label}>{t('attendance_report.range_label')}</span>
            <div className={styles.rangeGrid}>
              <div>
                <label className={ui.label} htmlFor="attendance-report-from">
                  {t('attendance_report.from')}
                </label>
                <DatePicker
                  id="attendance-report-from"
                  className={`${ui.input} ${errors.range ? ui.inputError : ''}`}
                  value={from}
                  min={bounds.from || undefined}
                  max={bounds.to || undefined}
                  onChange={(next) => {
                    setFrom(next);
                    setErrors((previous) => ({ ...previous, range: undefined }));
                  }}
                  disabled={generating}
                  ariaInvalid={Boolean(errors.range)}
                  ariaLabel={t('attendance_report.from')}
                />
              </div>
              <div>
                <label className={ui.label} htmlFor="attendance-report-to">
                  {t('attendance_report.to')}
                </label>
                <DatePicker
                  id="attendance-report-to"
                  className={`${ui.input} ${errors.range ? ui.inputError : ''}`}
                  value={to}
                  min={bounds.from || undefined}
                  max={bounds.to || undefined}
                  onChange={(next) => {
                    setTo(next);
                    setErrors((previous) => ({ ...previous, range: undefined }));
                  }}
                  disabled={generating}
                  ariaInvalid={Boolean(errors.range)}
                  ariaLabel={t('attendance_report.to')}
                />
              </div>
            </div>
            <p className={ui.helper}>{t('attendance_report.range_hint')}</p>
            {errors.range ? <span className={ui.fieldError}>{errors.range}</span> : null}
          </div>
        ) : null}

        <div className={styles.summaryBox}>
          <span className={styles.summaryIcon} aria-hidden="true">
            <IconCalendar size={18} />
          </span>
          <div>
            <strong className={styles.summaryTitle}>{rangeSummary}</strong>
            <span className={styles.summaryText}>{t('attendance_report.report_hint')}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
