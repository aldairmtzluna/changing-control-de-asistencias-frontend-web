/**
 * Asistencia diaria en tiempo real.
 *
 * La modal abre el día de hoy, se conecta al flujo SSE del backend y resalta
 * con una animación discreta el movimiento que acaba de registrar el kiosko.
 * La navegación por día no borra el histórico: el calendario completo vive en
 * la acción Histórico.
 */
import { useEffect, useRef, useState } from 'react';

import { getDailyAttendance, subscribeDailyAttendance } from '../../api/employees';
import type { DailyAttendance, Employee } from '../../api/employees';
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
  formatDateOnly,
  localDateKey,
  movementLabel,
  originLabel,
  shiftDateKey,
} from './employeeUtils';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type AttendanceModalProps = {
  employee: Employee;
  onClose: () => void;
};

export function AttendanceModal({ employee, onClose }: AttendanceModalProps) {
  const { t, lang } = useI18n();
  const today = localDateKey();

  const [date, setDate] = useState(today);
  const [data, setData] = useState<DailyAttendance | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [highlightUuid, setHighlightUuid] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const seenRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const highlightTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    let retryTimer: number | null = null;
    const controller = new AbortController();

    seenRef.current = new Set();
    initializedRef.current = false;
    setData(null);
    setLoading(true);
    setConnected(false);
    setReconnecting(false);
    setFailed(false);
    setHighlightUuid(null);
    setFlash(null);

    function clearTimers() {
      if (highlightTimer.current !== null) {
        window.clearTimeout(highlightTimer.current);
        highlightTimer.current = null;
      }
      if (flashTimer.current !== null) {
        window.clearTimeout(flashTimer.current);
        flashTimer.current = null;
      }
    }

    function applySnapshot(payload: DailyAttendance, animate: boolean) {
      if (stopped) return;

      const previous = seenRef.current;
      const newLog = payload.logs.find((log) => !previous.has(log.uuid));

      setData(payload);
      setLoading(false);
      setFailed(false);
      setConnected(true);
      setReconnecting(false);

      if (animate && newLog) {
        setHighlightUuid(newLog.uuid);
        setFlash(
          `${movementLabel(t, newLog.movement)} · ${newLog.checked_time}`,
        );

        if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current);
        if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);

        highlightTimer.current = window.setTimeout(() => setHighlightUuid(null), 2200);
        flashTimer.current = window.setTimeout(() => setFlash(null), 3200);
      }

      seenRef.current = new Set(payload.logs.map((log) => log.uuid));
      initializedRef.current = true;
    }

    async function connect() {
      if (stopped) return;

      try {
        await subscribeDailyAttendance(
          employee.uuid,
          date,
          (payload) => applySnapshot(payload, initializedRef.current),
          controller.signal,
        );

        // Si el servidor cierra el flujo de forma limpia, se reintenta.
        if (!stopped) {
          setConnected(false);
          setReconnecting(true);
          retryTimer = window.setTimeout(() => void connect(), 3000);
        }
      } catch {
        if (stopped || controller.signal.aborted) return;
        setConnected(false);
        setReconnecting(true);
        retryTimer = window.setTimeout(() => void connect(), 3000);
      }
    }

    getDailyAttendance(employee.uuid, date)
      .then((payload) => applySnapshot(payload, false))
      .catch(() => {
        if (!stopped) {
          setFailed(true);
          setLoading(false);
        }
      })
      .finally(() => {
        if (!stopped) void connect();
      });

    return () => {
      stopped = true;
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      clearTimers();
    };
    // `t` cambia con el idioma; la conexión no debe reiniciarse por eso. Los
    // textos de la instantánea se recalculan al renderizar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee.uuid, date]);

  const logs = data?.logs ?? [];
  const canGoNext = date < today;
  const dayLabel = formatDateOnly(date, lang);

  return (
    <Modal
      title={t('employees.attendance.title')}
      subtitle={t('employees.attendance.subtitle', {
        name: `${employee.first_name} ${employee.last_name}`,
      })}
      icon={<IconClock size={19} />}
      size="lg"
      onClose={onClose}
      headerExtra={
        <span
          className={`${styles.liveChip} ${connected ? styles.liveChipOn : ''}`}
          title={connected ? t('employees.attendance.live') : t('employees.attendance.reconnecting')}
        >
          <span className={styles.liveDot} aria-hidden="true" />
          <span>
            {connected
              ? t('employees.attendance.live')
              : t('employees.attendance.reconnecting')}
          </span>
        </span>
      }
      footer={(close) => (
        <button type="button" className={ui.buttonPrimary} onClick={close}>
          {t('employees.attendance.close')}
        </button>
      )}
    >
      <div className={styles.dateBar}>
        <button
          type="button"
          className={ui.iconButton}
          title={t('employees.attendance.prev_day')}
          aria-label={t('employees.attendance.prev_day')}
          onClick={() => setDate((previous) => shiftDateKey(previous, -1))}
        >
          <IconChevronLeft size={17} />
        </button>

        <div className={styles.dateInfo}>
          <span className={styles.dateLabel}>{t('employees.attendance.date_label')}</span>
          <span className={styles.dateValue}>{dayLabel}</span>
        </div>

        <button
          type="button"
          className={ui.buttonSmall}
          onClick={() => setDate(today)}
          disabled={date === today}
        >
          {t('employees.attendance.today')}
        </button>

        <button
          type="button"
          className={ui.iconButton}
          title={t('employees.attendance.next_day')}
          aria-label={t('employees.attendance.next_day')}
          onClick={() => setDate((previous) => shiftDateKey(previous, 1))}
          disabled={!canGoNext}
        >
          <IconChevronRight size={17} />
        </button>
      </div>

      {flash ? (
        <div className={styles.liveFlash} role="status">
          <span className={styles.liveFlashPulse} aria-hidden="true" />
          {t('employees.attendance.new_movement')}
          <b>{flash}</b>
        </div>
      ) : null}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            {t('employees.attendance.summary_total')}
          </span>
          <strong className={styles.summaryValue}>{data?.summary.total ?? 0}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            {t('employees.attendance.summary_on_time')}
          </span>
          <strong className={`${styles.summaryValue} ${styles.summaryOk}`}>
            {data?.summary.on_time ?? 0}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            {t('employees.attendance.summary_late')}
          </span>
          <strong className={`${styles.summaryValue} ${styles.summaryWarn}`}>
            {data?.summary.late ?? 0}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            {t('employees.attendance.summary_incidences')}
          </span>
          <strong className={`${styles.summaryValue} ${styles.summaryDanger}`}>
            {data?.summary.incidences ?? 0}
          </strong>
        </div>
      </div>

      {loading ? (
        <div className={ui.inlineLoading}>{t('employees.loading')}</div>
      ) : failed ? (
        <div className={ui.errorBox}>{t('employees.errors.text')}</div>
      ) : logs.length === 0 ? (
        <div className={styles.attendanceEmpty}>
          <div className={styles.emptyIcon}>
            <IconCalendar size={24} />
          </div>
          <p>{t('employees.attendance.empty')}</p>
          <span>{reconnecting ? t('employees.attendance.reconnecting') : null}</span>
        </div>
      ) : (
        <div className={styles.timeline}>
          <span className={styles.timelineLine} aria-hidden="true" />
          {logs.map((log) => {
            const tone = attendanceTone(log.check_status);
            const isNew = highlightUuid === log.uuid;

            return (
              <article
                key={log.uuid}
                className={`${styles.timelineItem} ${isNew ? styles.timelineItemNew : ''}`}
                data-tone={tone}
              >
                <div className={styles.timelineTime}>{log.checked_time}</div>
                <span className={styles.timelineDot} aria-hidden="true" />
                <div className={styles.logCard}>
                  <div className={styles.logHead}>
                    <div>
                      <h4 className={styles.logMovement}>
                        {movementLabel(t, log.movement)}
                      </h4>
                      <p className={styles.logMeta}>
                        {log.schedule_name
                          ? t('employees.attendance.scheduled', {
                              name: log.schedule_name,
                            })
                          : t('employees.attendance.no_schedule')}
                      </p>
                    </div>
                    <span
                      className={`${ui.pill} ${
                        tone === 'ok'
                          ? ui.pillOk
                          : tone === 'warn'
                            ? ui.pillWarn
                            : ui.pillDanger
                      }`}
                    >
                      {checkStatusLabel(t, log.check_status)}
                    </span>
                  </div>

                  <div className={styles.logFoot}>
                    <span>
                      {t('employees.attendance.kiosk')}: {log.kiosk_name ?? '—'}
                    </span>
                    <span>
                      {t('employees.attendance.origin')}: {originLabel(t, log.origin)}
                    </span>
                    {log.notes ? (
                      <span>
                        {t('employees.attendance.notes')}: {log.notes}
                      </span>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
