/**
 * Asignación de horarios por empleado y por concepto.
 *
 * Cada concepto tiene su propio reloj (entrada, salida a comer, regreso y
 * salida). El formulario se muestra dentro de la misma modal: no se abre una
 * segunda acción distinta encima.
 */
import { useEffect, useMemo, useState } from 'react';

import {
  createSchedule,
  deleteSchedule,
  listSchedules,
  updateSchedule,
} from '../../api/employees';
import type { Employee, Schedule, SchedulePayload } from '../../api/employees';
import { ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import { ClockDial } from '../../components/clock/ClockDial';
import { DatePicker } from '../../components/date/DatePicker';
import {
  IconClock,
  IconCoffee,
  IconMoon,
  IconPencil,
  IconRefresh,
  IconSun,
  IconTrash,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { useI18n } from '../../i18n/I18nProvider';
import { formatDateOnly, localDateKey } from './employeeUtils';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type SchedulesModalProps = {
  employee: Employee;
  onClose: () => void;
};

type ScheduleForm = {
  name: string;
  check_in_time: string;
  check_out_time: string;
  lunch_start: string;
  lunch_end: string;
  tolerance_min: number;
  effective_from: string;
  effective_to: string;
  include_lunch: boolean;
};

type FormErrors = {
  name?: string;
  effective_from?: string;
  effective_to?: string;
  tolerance_min?: string;
  lunch?: string;
  time?: string;
};

const EMPTY_FORM: ScheduleForm = {
  name: '',
  check_in_time: '08:00',
  check_out_time: '17:00',
  lunch_start: '14:00',
  lunch_end: '14:30',
  tolerance_min: 10,
  effective_from: localDateKey(),
  effective_to: '',
  include_lunch: true,
};

function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let difference = eh * 60 + em - (sh * 60 + sm);
  if (difference <= 0) difference += 24 * 60;
  return difference;
}

function formFromSchedule(schedule: Schedule): ScheduleForm {
  return {
    name: schedule.name ?? '',
    check_in_time: schedule.check_in_time,
    check_out_time: schedule.check_out_time,
    lunch_start: schedule.lunch_start ?? '14:00',
    lunch_end: schedule.lunch_end ?? '14:30',
    tolerance_min: schedule.tolerance_min,
    effective_from: schedule.effective_from,
    effective_to: schedule.effective_to ?? '',
    include_lunch: Boolean(schedule.lunch_start && schedule.lunch_end),
  };
}

export function SchedulesModal({ employee, onClose }: SchedulesModalProps) {
  const { t, lang } = useI18n();
  const alert = useAlert();

  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ScheduleForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});

  const name = `${employee.first_name} ${employee.last_name}`.trim();

  async function loadSchedules() {
    try {
      setListError(false);
      const rows = await listSchedules(employee.uuid);
      setSchedules(rows);
    } catch {
      setListError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSchedules();
    // Sólo depende del empleado; la función se recrea en cada render y no
    // debe volver a disparar la carga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee.uuid]);

  const lunchMinutes = useMemo(
    () =>
      form.include_lunch ? minutesBetween(form.lunch_start, form.lunch_end) : 0,
    [form.include_lunch, form.lunch_start, form.lunch_end],
  );

  function openNew() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, effective_from: localDateKey() });
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(schedule: Schedule) {
    setEditing(schedule);
    setForm(formFromSchedule(schedule));
    setErrors({});
    setFormOpen(true);
  }

  function setField<K extends keyof ScheduleForm>(field: K, value: ScheduleForm[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function validate(): boolean {
    const next: FormErrors = {};

    if (!form.name.trim()) next.name = t('employees.schedules.validation.name_required');
    if (!form.effective_from) {
      next.effective_from = t('employees.schedules.validation.date_required');
    }
    if (form.effective_to && form.effective_to < form.effective_from) {
      next.effective_to = t('employees.schedules.validation.date_invalid');
    }
    if (form.tolerance_min < 0 || form.tolerance_min > 120) {
      next.tolerance_min = t('employees.schedules.validation.tolerance_invalid');
    }
    if (form.check_in_time === form.check_out_time) {
      next.time = t('employees.schedules.validation.times_invalid');
    }
    if (
      form.include_lunch &&
      (form.lunch_start === form.lunch_end || lunchMinutes > 240)
    ) {
      next.lunch = t('employees.schedules.validation.lunch_invalid');
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function errorMessage(error: unknown): string {
    if (!(error instanceof ApiError)) return t('employees.errors.text');
    return error.message || t('employees.errors.text');
  }

  async function handleSave() {
    if (saving || !validate()) return;

    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('employees.confirm.schedule_save_title'),
      text: t('employees.confirm.schedule_save_text', { name }),
      acceptLabel: t('employees.confirm.schedule_save_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    const payload: SchedulePayload = {
      name: form.name.trim(),
      check_in_time: form.check_in_time,
      check_out_time: form.check_out_time,
      lunch_start: form.include_lunch ? form.lunch_start : null,
      lunch_end: form.include_lunch ? form.lunch_end : null,
      tolerance_min: form.tolerance_min,
      effective_from: form.effective_from,
      effective_to: form.effective_to || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateSchedule(employee.uuid, editing.uuid, payload);
      } else {
        await createSchedule(employee.uuid, payload);
      }

      await alert.alert({
        tone: 'success',
        title: t('employees.success.schedule_saved_title'),
        text: t('employees.success.schedule_saved_text', { name }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });

      setFormOpen(false);
      setEditing(null);
      await loadSchedules();
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(schedule: Schedule) {
    const confirmed = await alert.confirm({
      tone: 'warning',
      title: t('employees.confirm.schedule_delete_title'),
      text: t('employees.confirm.schedule_delete_text', { name }),
      acceptLabel: t('employees.confirm.schedule_delete_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    try {
      await deleteSchedule(employee.uuid, schedule.uuid);
      await alert.alert({
        tone: 'success',
        title: t('employees.success.schedule_deleted_title'),
        text: t('employees.success.schedule_deleted_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      if (editing?.uuid === schedule.uuid) {
        setFormOpen(false);
        setEditing(null);
      }
      await loadSchedules();
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    }
  }

  return (
    <Modal
      title={t('employees.schedules.title', { name })}
      subtitle={
        formOpen
          ? editing
            ? t('employees.schedules.edit_subtitle')
            : t('employees.schedules.subtitle')
          : t('employees.schedules.subtitle')
      }
      icon={<IconClock size={19} />}
      size="xl"
      onClose={onClose}
      footer={(close) =>
        formOpen ? (
          <>
            <button
              type="button"
              className={ui.buttonGhost}
              onClick={() => {
                setFormOpen(false);
                setEditing(null);
                setErrors({});
              }}
              disabled={saving}
            >
              {t('employees.schedules.cancel')}
            </button>
            <button
              type="button"
              className={ui.buttonPrimary}
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? t('employees.schedules.saving') : t('employees.schedules.save')}
            </button>
          </>
        ) : (
          <>
            <button type="button" className={ui.buttonGhost} onClick={close}>
              {t('employees.schedules.close')}
            </button>
            <button type="button" className={ui.buttonPrimary} onClick={openNew}>
              {t('employees.schedules.new')}
            </button>
          </>
        )
      }
    >
      {formOpen ? (
        <div className={styles.scheduleForm}>
          <div className={styles.formTopGrid}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="schedule-name">
                {t('employees.schedules.name')}
              </label>
              <input
                id="schedule-name"
                className={`${ui.input} ${errors.name ? ui.inputError : ''}`}
                value={form.name}
                placeholder={t('employees.schedules.name_placeholder')}
                onChange={(event) => setField('name', event.target.value)}
                maxLength={120}
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name ? <span className={ui.fieldError}>{errors.name}</span> : null}
            </div>

            <div className={ui.field}>
              <label className={ui.label} htmlFor="schedule-from">
                {t('employees.schedules.effective_from')}
              </label>
              <DatePicker
                id="schedule-from"
                className={`${ui.input} ${errors.effective_from ? ui.inputError : ''}`}
                value={form.effective_from}
                onChange={(next) => setField('effective_from', next)}
                ariaInvalid={Boolean(errors.effective_from)}
                ariaLabel={t('employees.schedules.effective_from')}
              />
              {errors.effective_from ? (
                <span className={ui.fieldError}>{errors.effective_from}</span>
              ) : null}
            </div>

            <div className={ui.field}>
              <label className={ui.label} htmlFor="schedule-to">
                {t('employees.schedules.effective_to')}
              </label>
              <DatePicker
                id="schedule-to"
                className={`${ui.input} ${errors.effective_to ? ui.inputError : ''}`}
                value={form.effective_to}
                min={form.effective_from || undefined}
                onChange={(next) => setField('effective_to', next)}
                ariaInvalid={Boolean(errors.effective_to)}
                ariaLabel={t('employees.schedules.effective_to')}
              />
              {errors.effective_to ? (
                <span className={ui.fieldError}>{errors.effective_to}</span>
              ) : null}
            </div>
          </div>

          <div className={styles.formSectionHead}>
            <div>
              <h3 className={ui.sectionTitle}>{t('employees.schedules.concepts')}</h3>
              <p className={ui.helper}>{t('employees.schedules.clock_hint')}</p>
            </div>
            <label className={styles.switchRow}>
              <input
                type="checkbox"
                checked={form.include_lunch}
                onChange={(event) => setField('include_lunch', event.target.checked)}
              />
              <span className={styles.switchTrack} aria-hidden="true">
                <span className={styles.switchThumb} />
              </span>
              <span>{t('employees.schedules.include_lunch')}</span>
            </label>
          </div>

          <div className={styles.clockGrid}>
            <ClockDial
              label={t('employees.schedules.entry')}
              value={form.check_in_time}
              onChange={(value) => setField('check_in_time', value)}
              accent="entry"
              icon={<IconSun />}
            />
            <ClockDial
              label={t('employees.schedules.lunch_start')}
              value={form.lunch_start}
              onChange={(value) => setField('lunch_start', value)}
              accent="lunch"
              icon={<IconCoffee />}
              disabled={!form.include_lunch}
            />
            <ClockDial
              label={t('employees.schedules.lunch_end')}
              value={form.lunch_end}
              onChange={(value) => setField('lunch_end', value)}
              accent="return"
              icon={<IconRefresh />}
              disabled={!form.include_lunch}
            />
            <ClockDial
              label={t('employees.schedules.exit')}
              value={form.check_out_time}
              onChange={(value) => setField('check_out_time', value)}
              accent="exit"
              icon={<IconMoon />}
            />
          </div>

          {errors.time ? <p className={ui.fieldError}>{errors.time}</p> : null}
          {errors.lunch ? <p className={ui.fieldError}>{errors.lunch}</p> : null}

          <div className={styles.toleranceRow}>
            <div className={styles.toleranceHead}>
              <label className={ui.label} htmlFor="schedule-tolerance">
                {t('employees.schedules.tolerance_label')}
              </label>
              <span className={styles.toleranceValue}>
                {t('employees.schedules.minutes', { count: form.tolerance_min })}
              </span>
            </div>
            <input
              id="schedule-tolerance"
              type="range"
              min={0}
              max={120}
              step={1}
              value={form.tolerance_min}
              className={styles.range}
              onChange={(event) =>
                setField('tolerance_min', Number(event.target.value))
              }
            />
            <div className={styles.toleranceScale} aria-hidden="true">
              <span>0</span>
              <span>60</span>
              <span>120</span>
            </div>
            {errors.tolerance_min ? (
              <span className={ui.fieldError}>{errors.tolerance_min}</span>
            ) : null}
            {form.include_lunch ? (
              <p className={ui.helper}>
                {t('employees.schedules.lunch_minutes', { count: lunchMinutes })}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={styles.schedulesBody}>
          <div className={styles.formSectionHead}>
            <div>
              <h3 className={ui.sectionTitle}>{t('employees.schedules.current')}</h3>
              <p className={ui.helper}>{t('employees.schedules.current_hint')}</p>
            </div>
            <span className={ui.pill + ' ' + ui.pillPurple}>
              {schedules.length}
            </span>
          </div>

          {loading ? (
            <div className={ui.inlineLoading}>{t('employees.loading')}</div>
          ) : listError ? (
            <div className={ui.errorBox}>{t('employees.errors.text')}</div>
          ) : schedules.length === 0 ? (
            <div className={ui.emptyState}>{t('employees.schedules.empty')}</div>
          ) : (
            <div className={styles.scheduleCards}>
              {schedules.map((schedule) => (
                <article key={schedule.uuid} className={styles.scheduleCard}>
                  <div className={styles.scheduleCardHead}>
                    <div>
                      <h4 className={styles.scheduleName}>
                        {schedule.name || t('employees.schedules.name_placeholder')}
                      </h4>
                      <p className={styles.scheduleDates}>
                        {t('employees.schedules.from', {
                          date: formatDateOnly(schedule.effective_from, lang),
                        })}
                        {' · '}
                        {schedule.effective_to
                          ? t('employees.schedules.to', {
                              date: formatDateOnly(schedule.effective_to, lang),
                            })
                          : t('employees.schedules.open')}
                      </p>
                    </div>
                    <span className={`${ui.pill} ${ui.pillOk}`}>
                      {t('employees.schedules.tolerance')}{' '}
                      {t('employees.schedules.minutes', {
                        count: schedule.tolerance_min,
                      })}
                    </span>
                  </div>

                  <div className={styles.conceptChips}>
                    <span>
                      <b>{t('employees.schedules.entry')}</b>
                      {schedule.check_in_time}
                    </span>
                    {schedule.lunch_start && schedule.lunch_end ? (
                      <>
                        <span>
                          <b>{t('employees.schedules.lunch_start')}</b>
                          {schedule.lunch_start}
                        </span>
                        <span>
                          <b>{t('employees.schedules.lunch_end')}</b>
                          {schedule.lunch_end}
                        </span>
                      </>
                    ) : null}
                    <span>
                      <b>{t('employees.schedules.exit')}</b>
                      {schedule.check_out_time}
                    </span>
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={ui.buttonSmall}
                      onClick={() => openEdit(schedule)}
                    >
                      <IconPencil size={14} />
                      {t('employees.schedules.edit')}
                    </button>
                    <button
                      type="button"
                      className={`${ui.buttonSmall} ${ui.buttonSmallDanger}`}
                      onClick={() => void handleDelete(schedule)}
                    >
                      <IconTrash size={14} />
                      {t('employees.schedules.delete')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
