/**
 * Histórico del empleado en un calendario propio.
 *
 * Cada día muestra una pestaña por movimiento. Las pestañas se reparten el
 * alto del cuadro del día y el borde inferior cambia de color según el estado:
 * verde correcto, amarillo retardo y rojo incidencia. Al pulsar una pestaña se
 * abre una modal anidada con el detalle del movimiento.
 */
import { useEffect, useMemo, useState } from 'react';

import { getAttendanceHistory } from '../../api/employees';
import type { AttendanceLog, Employee, MonthlyHistory } from '../../api/employees';
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { useI18n } from '../../i18n/I18nProvider';
import {
  attendanceTone,
  checkStatusLabel,
  currentMonthKey,
  formatDateOnly,
  localDateKey,
  monthTitle,
  movementLabel,
  originLabel,
  shiftMonthKey,
  weekdayHeaders,
} from './employeeUtils';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type HistoryModalProps = {
  employee: Employee;
  onClose: () => void;
};

type CalendarCell = {
  key: string;
  day: number;
  logs: AttendanceLog[];
};

function buildCalendar(month: string, history: MonthlyHistory | null): CalendarCell[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const leading = (first.getDay() + 6) % 7; // lunes = 0

  const logsByDay = new Map<string, AttendanceLog[]>();
  for (const day of history?.days ?? []) logsByDay.set(day.date, day.logs);

  const cells: CalendarCell[] = [];
  for (let blank = 0; blank < leading; blank += 1) {
    cells.push({ key: `blank-${blank}`, day: 0, logs: [] });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${month}-${String(day).padStart(2, '0')}`;
    cells.push({ key, day, logs: logsByDay.get(key) ?? [] });
  }

  return cells;
}

export function HistoryModal({ employee, onClose }: HistoryModalProps) {
  const { t, lang } = useI18n();
  const currentMonth = currentMonthKey();
  const today = localDateKey();

  const [month, setMonth] = useState(currentMonth);
  const [history, setHistory] = useState<MonthlyHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AttendanceLog | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);

    getAttendanceHistory(employee.uuid, month)
      .then((data) => {
        if (active) setHistory(data);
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
  }, [employee.uuid, month]);

  const cells = useMemo(() => buildCalendar(month, history), [month, history]);
  const weekdays = useMemo(() => weekdayHeaders(lang), [lang]);
  const canGoNext = month < currentMonth;

  const totalMovements = history?.summary.total ?? 0;

  return (
    <>
      <Modal
        title={t('employees.history.title', {
          name: `${employee.first_name} ${employee.last_name}`,
        })}
        subtitle={t('employees.history.subtitle')}
        icon={<IconCalendar size={19} />}
        size="xl"
        onClose={onClose}
        footer={(close) => (
          <button type="button" className={ui.buttonPrimary} onClick={close}>
            {t('employees.history.close')}
          </button>
        )}
      >
        <div className={styles.calendarToolbar}>
          <button
            type="button"
            className={ui.iconButton}
            title={t('employees.history.prev_month')}
            aria-label={t('employees.history.prev_month')}
            onClick={() => setMonth((previous) => shiftMonthKey(previous, -1))}
          >
            <IconChevronLeft size={17} />
          </button>

          <div className={styles.calendarTitleWrap}>
            <h3 className={styles.calendarTitle}>{monthTitle(month, lang)}</h3>
            <span className={styles.calendarSubtitle}>
              {t('employees.history.summary', { count: totalMovements })}
            </span>
          </div>

          <button
            type="button"
            className={ui.buttonSmall}
            onClick={() => setMonth(currentMonth)}
            disabled={month === currentMonth}
          >
            {t('employees.history.today')}
          </button>

          <button
            type="button"
            className={ui.iconButton}
            title={t('employees.history.next_month')}
            aria-label={t('employees.history.next_month')}
            onClick={() => setMonth((previous) => shiftMonthKey(previous, 1))}
            disabled={!canGoNext}
          >
            <IconChevronRight size={17} />
          </button>
        </div>

        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <i className={styles.legendOk} aria-hidden="true" />
            {t('employees.history.legend.on_time')}
          </span>
          <span className={styles.legendItem}>
            <i className={styles.legendWarn} aria-hidden="true" />
            {t('employees.history.legend.late')}
          </span>
          <span className={styles.legendItem}>
            <i className={styles.legendDanger} aria-hidden="true" />
            {t('employees.history.legend.incidence')}
          </span>
          <span className={styles.legendItem}>
            <i className={styles.legendEmpty} aria-hidden="true" />
            {t('employees.history.legend.empty')}
          </span>
        </div>

        <div className={styles.weekdayRow} aria-hidden="true">
          {weekdays.map((weekday) => (
            <span key={weekday} className={styles.weekday}>
              {weekday}
            </span>
          ))}
        </div>

        {loading ? (
          <div className={ui.inlineLoading}>{t('employees.history.loading')}</div>
        ) : failed ? (
          <div className={ui.errorBox}>{t('employees.errors.text')}</div>
        ) : (
          <div className={styles.calendarGrid}>
            {cells.map((cell) =>
              cell.day === 0 ? (
                <div key={cell.key} className={styles.calendarBlank} aria-hidden="true" />
              ) : (
                <div
                  key={cell.key}
                  className={`${styles.calendarDay} ${
                    cell.key === today ? styles.calendarDayToday : ''
                  } ${cell.logs.length === 0 ? styles.calendarDayEmpty : ''}`}
                >
                  <div className={styles.dayHead}>
                    <span className={styles.dayNumber}>{cell.day}</span>
                    {cell.logs.length > 0 ? (
                      <span className={styles.dayCount}>{cell.logs.length}</span>
                    ) : null}
                  </div>

                  <div className={styles.dayTabs}>
                    {cell.logs.length === 0 ? (
                      <span
                        className={styles.noRecords}
                        title={t('employees.history.no_records')}
                        aria-hidden="true"
                      >
                        —
                      </span>
                    ) : (
                      cell.logs.map((log) => {
                        const tone = attendanceTone(log.check_status);
                        return (
                          <button
                            key={log.uuid}
                            type="button"
                            className={styles.movementTab}
                            data-tone={tone}
                            onClick={() => setSelectedLog(log)}
                            title={`${log.checked_time} · ${movementLabel(
                              t,
                              log.movement,
                            )} · ${checkStatusLabel(t, log.check_status)}`}
                          >
                            <span className={styles.tabTime}>{log.checked_time}</span>
                            <span className={styles.tabMovement}>
                              {movementLabel(t, log.movement)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </Modal>

      {selectedLog ? (
        <MovementDetailModal
          log={selectedLog}
          lang={lang}
          onClose={() => setSelectedLog(null)}
        />
      ) : null}
    </>
  );
}

function MovementDetailModal({
  log,
  lang,
  onClose,
}: {
  log: AttendanceLog;
  lang: 'es' | 'en';
  onClose: () => void;
}) {
  const { t } = useI18n();
  const tone = attendanceTone(log.check_status);

  const rows = [
    {
      label: t('employees.history.fields.date'),
      value: formatDateOnly(log.day, lang),
    },
    { label: t('employees.history.fields.time'), value: log.checked_time },
    { label: t('employees.history.fields.movement'), value: movementLabel(t, log.movement) },
    { label: t('employees.history.fields.status'), value: checkStatusLabel(t, log.check_status) },
    { label: t('employees.history.fields.kiosk'), value: log.kiosk_name ?? '—' },
    { label: t('employees.history.fields.origin'), value: originLabel(t, log.origin) },
    { label: t('employees.history.fields.schedule'), value: log.schedule_name ?? '—' },
    {
      label: t('employees.history.fields.tolerance'),
      value:
        log.schedule_tolerance_min !== null
          ? t('employees.schedules.minutes', { count: log.schedule_tolerance_min })
          : '—',
    },
    { label: t('employees.history.fields.notes'), value: log.notes ?? t('employees.history.fields.no_notes') },
  ];

  return (
    <Modal
      nested
      title={t('employees.history.movement_detail')}
      subtitle={t('employees.history.movement_subtitle', {
        date: formatDateOnly(log.day, lang),
        time: log.checked_time,
      })}
      icon={<IconClock size={18} />}
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <button type="button" className={ui.buttonGhost} onClick={close}>
          {t('alert.cancel')}
        </button>
      )}
    >
      <div className={styles.movementDetail}>
        <div className={styles.movementDetailStatus} data-tone={tone}>
          <span className={styles.movementDetailDot} aria-hidden="true" />
          {checkStatusLabel(t, log.check_status)}
        </div>

        <dl className={styles.movementDetailGrid}>
          {rows.map((row) => (
            <div key={row.label} className={styles.movementDetailRow}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
