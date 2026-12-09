import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { api } from '../../api/client';
import type { Employee, ScheduleCall } from '../../api/employees';
import { useAlert } from '../../components/alert/AlertProvider';
import { ClockDial } from '../../components/clock/ClockDial';
import { DatePicker } from '../../components/date/DatePicker';
import {
  IconClock,
  IconCoffee,
  IconEye,
  IconMoon,
  IconPencil,
  IconPower,
  IconRefresh,
  IconSearch,
  IconSun,
  IconTrash,
  IconUserPlus,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { SearchableSelect } from '../../components/select/SearchableSelect';
import { TablePagination } from '../../components/table/TablePagination';
import { usePagination } from '../../components/table/usePagination';
import { useI18n } from '../../i18n/I18nProvider';
import { localDateKey } from '../Employees/employeeUtils';
import { AdminLayout } from './AdminLayout';
import { localizedError } from './ResourcePage';
import resourceStyles from './ResourcePage.module.css';
import styles from './SchedulesPage.module.css';
import employeeStyles from '../Employees/Employees.module.css';
import ui from '../Employees/EmployeesUi.module.css';

type ScheduleRow = {
  id: number;
  uuid: string;
  employee_id: number | null;
  employee_ids: number[];
  calls: ScheduleCall[];
  name: string | null;
  check_in_time: string;
  check_out_time: string;
  lunch_start: string | null;
  lunch_end: string | null;
  lunch_minutes: number | null;
  tolerance_min: number;
  effective_from: string;
  effective_to: string | null;
  status: boolean;
  created_at: string;
  updated_at: string;
};

type ListResponse<T> = {
  ok: boolean;
  data: T[];
  meta?: {
    total?: number;
    active_count?: number;
    inactive_count?: number;
  };
};

type Tab = 'active' | 'inactive';

type ScheduleForm = {
  employee_ids: number[];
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
  employee_ids?: string;
  name?: string;
  effective_from?: string;
  effective_to?: string;
  tolerance_min?: string;
  lunch?: string;
  time?: string;
};

type Action =
  | { type: 'create' }
  | { type: 'edit' | 'detail'; schedule: ScheduleRow }
  | null;

type ReplacementState = {
  schedule: ScheduleRow;
  call: ScheduleCall;
} | null;

const EMPTY_FORM: ScheduleForm = {
  employee_ids: [],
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

function timeLabel(value: string | null): string {
  if (!value) return '—';
  const time = value.includes('T') ? value.split('T')[1] : value;
  return time.slice(0, 5);
}

function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let difference = eh * 60 + em - (sh * 60 + sm);
  if (difference <= 0) difference += 24 * 60;
  return difference;
}

function formatDate(value: string | null, lang: string): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', {
    dateStyle: 'medium',
  }).format(date);
}

function formFromSchedule(schedule: ScheduleRow): ScheduleForm {
  return {
    employee_ids: schedule.calls?.map((call) => call.employee_id) ?? [],
    name: schedule.name ?? '',
    check_in_time: timeLabel(schedule.check_in_time),
    check_out_time: timeLabel(schedule.check_out_time),
    lunch_start: schedule.lunch_start ? timeLabel(schedule.lunch_start) : '14:00',
    lunch_end: schedule.lunch_end ? timeLabel(schedule.lunch_end) : '14:30',
    tolerance_min: schedule.tolerance_min,
    effective_from: schedule.effective_from.slice(0, 10),
    effective_to: schedule.effective_to?.slice(0, 10) ?? '',
    include_lunch: Boolean(schedule.lunch_start && schedule.lunch_end),
  };
}

export function SchedulesPage() {
  const { t, lang } = useI18n();
  const alert = useAlert();
  const searchTimer = useRef<number | null>(null);

  const [tab, setTab] = useState<Tab>('active');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [meta, setMeta] = useState<ListResponse<ScheduleRow>['meta']>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [form, setForm] = useState<ScheduleForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [callCandidate, setCallCandidate] = useState('');
  const [replacement, setReplacement] = useState<ReplacementState>(null);
  const [replacementEmployeeId, setReplacementEmployeeId] = useState('');
  const [replacing, setReplacing] = useState(false);

  const pagination = usePagination(rows, {
    resetKey: `${tab}|${search}`,
  });

  const employeeMap = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const activeEmployees = useMemo(
    () => employees.filter((employee) => employee.status),
    [employees],
  );

  const formCallOptions = useMemo(
    () =>
      activeEmployees
        .filter((employee) => !form.employee_ids.includes(employee.id))
        .map((employee) => ({
          value: String(employee.id),
          label: `${employee.first_name} ${employee.last_name}${employee.employee_number ? ` · ${employee.employee_number}` : ''}`,
        })),
    [activeEmployees, form.employee_ids],
  );

  const replacementOptions = useMemo(() => {
    if (!replacement) return [];
    const occupied = new Set(
      replacement.schedule.calls
        .filter((call) => call.uuid !== replacement.call.uuid)
        .map((call) => call.employee_id),
    );
    return activeEmployees
      .filter(
        (employee) =>
          !occupied.has(employee.id) && employee.id !== replacement.call.employee_id,
      )
      .map((employee) => ({
        value: String(employee.id),
        label: `${employee.first_name} ${employee.last_name}${employee.employee_number ? ` · ${employee.employee_number}` : ''}`,
      }));
  }, [activeEmployees, replacement]);

  function employeeName(employeeId: number): string {
    const employee = employeeMap.get(employeeId);
    return employee ? `${employee.first_name} ${employee.last_name}`.trim() : `#${employeeId}`;
  }

  function scheduleName(schedule: ScheduleRow): string {
    const firstCall = schedule.calls?.[0];
    const who = firstCall
      ? `${firstCall.first_name} ${firstCall.last_name}`.trim()
      : '—';
    return (
      schedule.name ||
      `${who} · ${timeLabel(schedule.check_in_time)}–${timeLabel(
        schedule.check_out_time,
      )}`
    );
  }

  useEffect(() => {
    let cancelled = false;

    async function loadEmployees() {
      try {
        const response = await api.get<ListResponse<Employee>>(
          '/api/employees?limit=200&status=all',
        );
        if (!cancelled) setEmployees(response.data ?? []);
      } catch {
        if (!cancelled) setEmployees([]);
      }
    }

    void loadEmployees();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => setSearch(searchInput.trim()), 320);

    return () => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    };
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);

    const params = new URLSearchParams({ limit: '200', status: tab });
    if (search) params.set('search', search);

    try {
      const response = await api.get<ListResponse<ScheduleRow>>(
        `/api/schedules?${params.toString()}`,
      );
      setRows(response.data ?? []);
      setMeta(response.meta ?? {});
    } catch {
      setRows([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [search, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const lunchMinutes = useMemo(
    () =>
      form.include_lunch ? minutesBetween(form.lunch_start, form.lunch_end) : 0,
    [form.include_lunch, form.lunch_end, form.lunch_start],
  );

  function openCreate() {
    setForm({ ...EMPTY_FORM, effective_from: localDateKey() });
    setErrors({});
    setAction({ type: 'create' });
  }

  function openEdit(schedule: ScheduleRow) {
    setForm(formFromSchedule(schedule));
    setErrors({});
    setAction({ type: 'edit', schedule });
  }

  function closeForm() {
    if (saving) return;
    setAction(null);
    setErrors({});
  }

  function setField<K extends keyof ScheduleForm>(field: K, value: ScheduleForm[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function addCall() {
    const employeeId = Number(callCandidate);
    if (!Number.isInteger(employeeId) || employeeId <= 0) return;
    if (form.employee_ids.includes(employeeId)) return;

    setForm((previous) => ({
      ...previous,
      employee_ids: [...previous.employee_ids, employeeId],
    }));
    setCallCandidate('');
    setErrors((previous) => ({ ...previous, employee_ids: undefined }));
  }

  function removeCall(employeeId: number) {
    setForm((previous) => ({
      ...previous,
      employee_ids: previous.employee_ids.filter((id) => id !== employeeId),
    }));
  }

  function validate(): boolean {
    const next: FormErrors = {};

    if (form.employee_ids.length === 0) {
      next.employee_ids = t('employees.schedules.validation.calls_required');
    }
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
    if (form.include_lunch && (form.lunch_start === form.lunch_end || lunchMinutes > 240)) {
      next.lunch = t('employees.schedules.validation.lunch_invalid');
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!action || saving || !validate()) return;

    const editing = action.type === 'edit' ? action.schedule : null;
    const name = editing
      ? scheduleName(editing)
      : form.name.trim() || t('admin.modules.schedules.title');

    const confirmed = await alert.confirm({
      tone: 'question',
      title: editing
        ? t('admin.confirm.update_title', { name })
        : t('admin.confirm.create_title', { module: t('admin.modules.schedules.title') }),
      text: editing
        ? t('admin.confirm.update_text', {
            name,
            module: t('admin.modules.schedules.title'),
          })
        : t('admin.confirm.create_text', { module: t('admin.modules.schedules.title') }),
      acceptLabel: editing ? t('admin.actions.save_changes') : t('admin.actions.create'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    const payload = {
      employee_ids: form.employee_ids,
      name: form.name.trim(),
      check_in_time: form.check_in_time,
      check_out_time: form.check_out_time,
      lunch_start: form.include_lunch ? form.lunch_start : null,
      lunch_end: form.include_lunch ? form.lunch_end : null,
      lunch_minutes: form.include_lunch ? lunchMinutes : 0,
      tolerance_min: form.tolerance_min,
      effective_from: form.effective_from,
      effective_to: form.effective_to || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/api/schedules/${editing.uuid}`, payload);
      } else {
        await api.post('/api/schedules', payload);
      }

      setSaving(false);
      setAction(null);
      await alert.alert({
        tone: 'success',
        title: editing ? t('admin.success.updated_title') : t('admin.success.created_title'),
        text: editing
          ? t('admin.success.updated_text', { name })
          : t('admin.success.created_text', { module: t('admin.modules.schedules.title') }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      if (!editing) setTab('active');
      await load();
    } catch (error) {
      setSaving(false);
      await alert.alert({
        tone: 'error',
        title: t('admin.errors.title'),
        text: localizedError(error, t),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    }
  }

  async function changeStatus(schedule: ScheduleRow, kind: 'delete' | 'restore' | 'purge') {
    const name = scheduleName(schedule);
    const isPurge = kind === 'purge';

    const confirmed = await alert.confirm({
      tone: isPurge ? 'warning' : 'question',
      title:
        kind === 'delete'
          ? t('admin.confirm.delete_title', { name })
          : kind === 'restore'
            ? t('admin.confirm.restore_title', { name })
            : t('admin.confirm.purge_title', { name }),
      text:
        kind === 'delete'
          ? t('admin.confirm.delete_text', {
              name,
              module: t('admin.modules.schedules.title'),
            })
          : kind === 'restore'
            ? t('admin.confirm.restore_text', {
                name,
                module: t('admin.modules.schedules.title'),
              })
            : t('admin.confirm.purge_text', {
                name,
                module: t('admin.modules.schedules.title'),
              }),
      acceptLabel:
        kind === 'delete'
          ? t('admin.actions.deactivate')
          : kind === 'restore'
            ? t('admin.actions.restore')
            : t('admin.actions.purge'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setBusy(schedule.uuid);
    try {
      if (kind === 'delete') await api.delete(`/api/schedules/${schedule.uuid}`);
      else if (kind === 'restore') await api.post(`/api/schedules/${schedule.uuid}/restore`, {});
      else await api.delete(`/api/schedules/${schedule.uuid}/purge`);

      setBusy(null);
      await alert.alert({
        tone: 'success',
        title:
          kind === 'delete'
            ? t('admin.success.deactivated_title')
            : kind === 'restore'
              ? t('admin.success.restored_title')
              : t('admin.success.purged_title'),
        text:
          kind === 'delete'
            ? t('admin.success.deactivated_text', { name })
            : kind === 'restore'
              ? t('admin.success.restored_text', { name })
              : t('admin.success.purged_text', { name }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await load();
    } catch (error) {
      setBusy(null);
      await alert.alert({
        tone: 'error',
        title: t('admin.errors.title'),
        text: localizedError(error, t),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    }
  }

  function openReplacement(schedule: ScheduleRow, call: ScheduleCall) {
    setReplacementEmployeeId('');
    setReplacement({ schedule, call });
  }

  function closeReplacement() {
    if (replacing) return;
    setReplacement(null);
    setReplacementEmployeeId('');
  }

  async function handleReplaceCall() {
    if (!replacement || !replacementEmployeeId || replacing) return;

    const currentName = `${replacement.call.first_name} ${replacement.call.last_name}`.trim();
    const nextEmployee = employees.find(
      (employee) => employee.id === Number(replacementEmployeeId),
    );
    const nextName = nextEmployee
      ? `${nextEmployee.first_name} ${nextEmployee.last_name}`.trim()
      : t('employees.schedules.replacement_employee');

    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('employees.schedules.replace_confirm_title', {
        current: currentName,
        replacement: nextName,
      }),
      text: t('employees.schedules.replace_confirm_text'),
      acceptLabel: t('employees.schedules.replace_confirm_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setReplacing(true);
    try {
      const response = await api.post<{ ok: true; data: ScheduleRow }>(
        `/api/schedules/${encodeURIComponent(replacement.schedule.uuid)}/calls/${encodeURIComponent(replacement.call.uuid)}/replace`,
        { employee_id: Number(replacementEmployeeId) },
      );
      const updated = response.data;

      setRows((previous) =>
        previous.map((row) => (row.uuid === updated.uuid ? updated : row)),
      );
      setAction((previous) =>
        previous?.type === 'detail' && previous.schedule.uuid === updated.uuid
          ? { type: 'detail', schedule: updated }
          : previous,
      );
      setReplacement(null);
      setReplacementEmployeeId('');

      await alert.alert({
        tone: 'success',
        title: t('employees.schedules.replace_success_title'),
        text: t('employees.schedules.replace_success_text', {
          current: currentName,
          replacement: nextName,
        }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('admin.errors.title'),
        text: localizedError(error, t),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setReplacing(false);
    }
  }

  const formOpen = action?.type === 'create' || action?.type === 'edit';
  const detailRow = action?.type === 'detail' ? action.schedule : null;

  return (
    <AdminLayout active="schedules">
      <div className={resourceStyles.pageContent}>
        <section className={resourceStyles.hero}>
          <div>
            <span className={resourceStyles.eyebrow}>
              <IconClock size={14} />
              {t('admin.shell.module')}
            </span>
            <h1 className={resourceStyles.title}>{t('admin.modules.schedules.title')}</h1>
            <p className={resourceStyles.subtitle}>{t('admin.modules.schedules.subtitle')}</p>
          </div>
          <button type="button" className={resourceStyles.primaryButton} onClick={openCreate}>
            <IconUserPlus size={17} />
            {t('admin.actions.new')}
          </button>
        </section>

        <section className={resourceStyles.panel}>
          <div className={resourceStyles.toolbar}>
            <div className={resourceStyles.tabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'active'}
                className={tab === 'active' ? resourceStyles.tabActive : resourceStyles.tabIdle}
                onClick={() => setTab('active')}
              >
                {t('admin.tabs.active')}
                <span className={resourceStyles.tabCount}>{meta?.active_count ?? 0}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'inactive'}
                className={tab === 'inactive' ? resourceStyles.tabActive : resourceStyles.tabIdle}
                onClick={() => setTab('inactive')}
              >
                {t('admin.tabs.inactive')}
                <span className={resourceStyles.tabCount}>{meta?.inactive_count ?? 0}</span>
              </button>
            </div>

            <label className={resourceStyles.searchBox}>
              <IconSearch size={15} />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('admin.search.schedule_placeholder')}
                aria-label={t('admin.search.label')}
              />
            </label>
          </div>

          <div className={resourceStyles.tableWrap}>
            <table className={resourceStyles.table}>
              <thead>
                <tr>
                  <th>{t('admin.fields.called_employees')}</th>
                  <th>{t('admin.fields.schedule')}</th>
                  <th>{t('admin.fields.concepts')}</th>
                  <th>{t('admin.fields.tolerance')}</th>
                  <th>{t('admin.fields.effective')}</th>
                  <th>{t('admin.fields.status')}</th>
                  <th className={resourceStyles.actionsHeader}>{t('admin.table.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className={resourceStyles.stateCell}>
                      <span className={resourceStyles.loadingRing} aria-hidden="true" />
                      {t('admin.loading')}
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={7} className={resourceStyles.stateCell}>
                      <span className={resourceStyles.errorText}>{t('admin.errors.load')}</span>
                      <button
                        type="button"
                        className={resourceStyles.retryButton}
                        onClick={() => void load()}
                      >
                        {t('admin.actions.retry')}
                      </button>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className={resourceStyles.stateCell}>
                      <span className={resourceStyles.emptyIcon}>
                        <IconClock size={22} />
                      </span>
                      <strong>{t('admin.empty.title')}</strong>
                      <span className={resourceStyles.emptyHint}>{t('admin.empty.hint')}</span>
                    </td>
                  </tr>
                ) : (
                  pagination.pageItems.map((schedule) => (
                    <tr key={schedule.uuid} className={busy === schedule.uuid ? resourceStyles.rowBusy : ''}>
                      <td>
                        <div className={employeeStyles.calledList}>
                          {schedule.calls.length === 0 ? (
                            <span className={employeeStyles.calledEmpty}>—</span>
                          ) : (
                            <>
                              {schedule.calls.slice(0, 3).map((call) => (
                                <span key={call.uuid} className={employeeStyles.calledChip}>
                                  {call.first_name} {call.last_name}
                                </span>
                              ))}
                              {schedule.calls.length > 3 ? (
                                <span className={employeeStyles.calledMore}>
                                  +{schedule.calls.length - 3}
                                </span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </td>
                      <td>
                        <span>{scheduleName(schedule)}</span>
                      </td>
                      <td>
                        <div className={styles.timeChips}>
                          <span>{timeLabel(schedule.check_in_time)}</span>
                          {schedule.lunch_start && schedule.lunch_end ? (
                            <span>{timeLabel(schedule.lunch_start)}–{timeLabel(schedule.lunch_end)}</span>
                          ) : null}
                          <span>{timeLabel(schedule.check_out_time)}</span>
                        </div>
                      </td>
                      <td>
                        <span className={resourceStyles.tag}>
                          {t('employees.schedules.minutes', { count: schedule.tolerance_min })}
                        </span>
                      </td>
                      <td>
                        <span>{formatDate(schedule.effective_from, lang)}</span>
                        <span className={resourceStyles.subCell}>
                          {schedule.effective_to
                            ? formatDate(schedule.effective_to, lang)
                            : t('employees.schedules.open')}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${resourceStyles.statusPill} ${
                            schedule.status ? resourceStyles.statusOn : resourceStyles.statusOff
                          }`}
                        >
                          {schedule.status ? t('admin.status.active') : t('admin.status.inactive')}
                        </span>
                      </td>
                      <td>
                        <div className={resourceStyles.actions}>
                          <button
                            type="button"
                            className={resourceStyles.iconButton}
                            title={t('admin.actions.view')}
                            onClick={() => setAction({ type: 'detail', schedule })}
                          >
                            <IconEye size={15} />
                          </button>
                          {schedule.status ? (
                            <button
                              type="button"
                              className={resourceStyles.iconButton}
                              title={t('admin.actions.edit')}
                              onClick={() => openEdit(schedule)}
                            >
                              <IconPencil size={15} />
                            </button>
                          ) : null}
                          {schedule.status ? (
                            <button
                              type="button"
                              className={`${resourceStyles.iconButton} ${resourceStyles.iconDanger}`}
                              title={t('admin.actions.deactivate')}
                              disabled={busy === schedule.uuid}
                              onClick={() => void changeStatus(schedule, 'delete')}
                            >
                              <IconTrash size={15} />
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className={`${resourceStyles.iconButton} ${resourceStyles.iconSuccess}`}
                                title={t('admin.actions.restore')}
                                disabled={busy === schedule.uuid}
                                onClick={() => void changeStatus(schedule, 'restore')}
                              >
                                <IconPower size={15} />
                              </button>
                              <button
                                type="button"
                                className={`${resourceStyles.iconButton} ${resourceStyles.iconDanger}`}
                                title={t('admin.actions.purge')}
                                disabled={busy === schedule.uuid}
                                onClick={() => void changeStatus(schedule, 'purge')}
                              >
                                <IconTrash size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && !loadError && rows.length > 0 ? (
            <TablePagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
            />
          ) : null}
        </section>
      </div>

      {detailRow ? (
        <Modal
          title={t('admin.detail.title', { module: t('admin.modules.schedules.title') })}
          subtitle={scheduleName(detailRow)}
          icon={<IconClock size={18} />}
          size="lg"
          onClose={() => setAction(null)}
          footer={(close) => (
            <button type="button" className={resourceStyles.secondaryButton} onClick={close}>
              {t('admin.actions.close')}
            </button>
          )}
        >
          <div className={resourceStyles.detailGrid}>
            <div
              className={`${resourceStyles.detailRow} ${employeeStyles.detailCallsRow}`}
            >
              <span className={resourceStyles.detailLabel}>
                {t('admin.fields.called_employees')}
              </span>
              <div className={employeeStyles.detailCallsList}>
                {detailRow.calls.length === 0 ? (
                  <span className={employeeStyles.calledEmpty}>—</span>
                ) : (
                  detailRow.calls.map((call) => (
                    <div key={call.uuid} className={employeeStyles.detailCallItem}>
                      <div className={employeeStyles.detailCallInfo}>
                        <span className={employeeStyles.detailCallName}>
                          {call.first_name} {call.last_name}
                        </span>
                        <span className={employeeStyles.detailCallNumber}>
                          {call.employee_number ?? '—'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={employeeStyles.replaceCallButton}
                        onClick={() => openReplacement(detailRow, call)}
                      >
                        <IconRefresh size={13} />
                        {t('employees.schedules.replace_call')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>{t('admin.fields.status')}</span>
              <span
                className={`${resourceStyles.statusPill} ${
                  detailRow.status ? resourceStyles.statusOn : resourceStyles.statusOff
                }`}
              >
                {detailRow.status ? t('admin.status.active') : t('admin.status.inactive')}
              </span>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>{t('employees.schedules.name')}</span>
              <span className={resourceStyles.detailValue}>{detailRow.name ?? '—'}</span>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>
                {t('employees.schedules.tolerance_label')}
              </span>
              <span className={resourceStyles.detailValue}>
                {t('employees.schedules.minutes', { count: detailRow.tolerance_min })}
              </span>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>{t('employees.schedules.entry')}</span>
              <span className={resourceStyles.detailValue}>{timeLabel(detailRow.check_in_time)}</span>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>{t('employees.schedules.exit')}</span>
              <span className={resourceStyles.detailValue}>{timeLabel(detailRow.check_out_time)}</span>
            </div>
            {detailRow.lunch_start && detailRow.lunch_end ? (
              <>
                <div className={resourceStyles.detailRow}>
                  <span className={resourceStyles.detailLabel}>
                    {t('employees.schedules.lunch_start')}
                  </span>
                  <span className={resourceStyles.detailValue}>
                    {timeLabel(detailRow.lunch_start)}
                  </span>
                </div>
                <div className={resourceStyles.detailRow}>
                  <span className={resourceStyles.detailLabel}>
                    {t('employees.schedules.lunch_end')}
                  </span>
                  <span className={resourceStyles.detailValue}>
                    {timeLabel(detailRow.lunch_end)}
                  </span>
                </div>
              </>
            ) : null}
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>
                {t('employees.schedules.effective_from')}
              </span>
              <span className={resourceStyles.detailValue}>
                {formatDate(detailRow.effective_from, lang)}
              </span>
            </div>
            <div className={resourceStyles.detailRow}>
              <span className={resourceStyles.detailLabel}>
                {t('employees.schedules.effective_to')}
              </span>
              <span className={resourceStyles.detailValue}>
                {detailRow.effective_to
                  ? formatDate(detailRow.effective_to, lang)
                  : t('employees.schedules.open')}
              </span>
            </div>
          </div>
        </Modal>
      ) : null}

      {formOpen ? (
        <Modal
          title={
            action?.type === 'edit'
              ? t('admin.form.edit_title', { module: t('admin.modules.schedules.title') })
              : t('admin.form.create_title', { module: t('admin.modules.schedules.title') })
          }
          subtitle={
            action?.type === 'edit'
              ? scheduleName(action.schedule)
              : t('admin.modules.schedules.subtitle')
          }
          icon={<IconClock size={18} />}
          size="xl"
          onClose={closeForm}
          footer={(close) => (
            <>
              <button
                type="button"
                className={resourceStyles.secondaryButton}
                onClick={close}
                disabled={saving}
              >
                {t('admin.actions.cancel')}
              </button>
              <button
                type="submit"
                form="schedule-admin-form"
                className={resourceStyles.primaryButton}
                disabled={saving}
              >
                {saving ? t('admin.actions.saving') : t('admin.actions.save')}
              </button>
            </>
          )}
        >
          <form
            id="schedule-admin-form"
            className={employeeStyles.scheduleForm}
            onSubmit={(event) => void save(event)}
          >
            <div className={employeeStyles.formTopGrid}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="schedule-admin-name">
                  {t('employees.schedules.name')}
                </label>
                <input
                  id="schedule-admin-name"
                  className={`${ui.input} ${errors.name ? ui.inputError : ''}`}
                  value={form.name}
                  placeholder={t('employees.schedules.name_placeholder')}
                  onChange={(event) => setField('name', event.target.value)}
                  maxLength={120}
                />
                {errors.name ? <span className={ui.fieldError}>{errors.name}</span> : null}
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="schedule-admin-from">
                  {t('employees.schedules.effective_from')}
                </label>
                <DatePicker
                  id="schedule-admin-from"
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
                <label className={ui.label} htmlFor="schedule-admin-to">
                  {t('employees.schedules.effective_to')}
                </label>
                <DatePicker
                  id="schedule-admin-to"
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

            <section className={employeeStyles.callsSection}>
              <div className={employeeStyles.formSectionHead}>
                <div>
                  <h3 className={ui.sectionTitle}>{t('employees.schedules.calls')}</h3>
                  <p className={ui.helper}>{t('employees.schedules.calls_hint')}</p>
                </div>
                <span className={employeeStyles.callsCounter}>
                  {t('employees.schedules.calls_count', {
                    count: form.employee_ids.length,
                  })}
                </span>
              </div>

              <div className={employeeStyles.callPickerRow}>
                <SearchableSelect
                  id="schedule-admin-call"
                  className={ui.input}
                  value={callCandidate}
                  onChange={setCallCandidate}
                  options={formCallOptions}
                  placeholder={t('employees.schedules.call_placeholder')}
                  emptyMessage={t('employees.schedules.no_call_candidates')}
                  searchPlaceholder={t('employees.schedules.search_employee')}
                  ariaLabel={t('employees.schedules.call_placeholder')}
                />
                <button
                  type="button"
                  className={resourceStyles.secondaryButton}
                  onClick={addCall}
                  disabled={!callCandidate}
                >
                  <IconUserPlus size={15} />
                  {t('employees.schedules.add_call')}
                </button>
              </div>

              {errors.employee_ids ? (
                <span className={ui.fieldError}>{errors.employee_ids}</span>
              ) : null}

              {form.employee_ids.length > 0 ? (
                <div className={employeeStyles.callChips}>
                  {form.employee_ids.map((employeeId) => (
                    <span key={employeeId} className={employeeStyles.callChip}>
                      <span>{employeeName(employeeId)}</span>
                      <button
                        type="button"
                        className={employeeStyles.callChipRemove}
                        title={t('employees.schedules.remove_call')}
                        aria-label={t('employees.schedules.remove_call')}
                        onClick={() => removeCall(employeeId)}
                      >
                        <IconTrash size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className={employeeStyles.callsEmpty}>
                  {t('employees.schedules.calls_empty')}
                </p>
              )}
            </section>

            <div className={employeeStyles.formSectionHead}>
              <div>
                <h3 className={ui.sectionTitle}>{t('employees.schedules.concepts')}</h3>
                <p className={ui.helper}>{t('employees.schedules.clock_hint')}</p>
              </div>
              <label className={employeeStyles.switchRow}>
                <input
                  type="checkbox"
                  checked={form.include_lunch}
                  onChange={(event) => setField('include_lunch', event.target.checked)}
                />
                <span className={employeeStyles.switchTrack} aria-hidden="true">
                  <span className={employeeStyles.switchThumb} />
                </span>
                <span>{t('employees.schedules.include_lunch')}</span>
              </label>
            </div>

            <div className={employeeStyles.clockGrid}>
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

            <div className={employeeStyles.toleranceRow}>
              <div className={employeeStyles.toleranceHead}>
                <label className={ui.label} htmlFor="schedule-admin-tolerance">
                  {t('employees.schedules.tolerance_label')}
                </label>
                <span className={employeeStyles.toleranceValue}>
                  {t('employees.schedules.minutes', { count: form.tolerance_min })}
                </span>
              </div>
              <input
                id="schedule-admin-tolerance"
                type="range"
                min={0}
                max={120}
                step={1}
                value={form.tolerance_min}
                className={employeeStyles.range}
                onChange={(event) => setField('tolerance_min', Number(event.target.value))}
              />
              <div className={employeeStyles.toleranceScale} aria-hidden="true">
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
          </form>
        </Modal>
      ) : null}

      {replacement ? (
        <Modal
          nested
          title={t('employees.schedules.replace_call')}
          subtitle={scheduleName(replacement.schedule)}
          icon={<IconRefresh size={18} />}
          size="md"
          onClose={closeReplacement}
          footer={(close) => (
            <>
              <button
                type="button"
                className={resourceStyles.secondaryButton}
                onClick={close}
                disabled={replacing}
              >
                {t('admin.actions.cancel')}
              </button>
              <button
                type="button"
                className={resourceStyles.primaryButton}
                onClick={() => void handleReplaceCall()}
                disabled={!replacementEmployeeId || replacing}
              >
                {replacing
                  ? t('employees.schedules.replacing')
                  : t('employees.schedules.replace_call')}
              </button>
            </>
          )}
        >
          <div className={employeeStyles.replacementBody}>
            <div className={employeeStyles.replacementCurrent}>
              <span className={ui.label}>
                {t('employees.schedules.current_call')}
              </span>
              <strong>
                {replacement.call.first_name} {replacement.call.last_name}
              </strong>
              <span className={employeeStyles.detailCallNumber}>
                {replacement.call.employee_number ?? '—'}
              </span>
            </div>

            <div className={ui.field}>
              <label className={ui.label} htmlFor="schedule-replacement-employee">
                {t('employees.schedules.replacement_employee')}
              </label>
              <SearchableSelect
                id="schedule-replacement-employee"
                className={ui.input}
                value={replacementEmployeeId}
                onChange={setReplacementEmployeeId}
                options={replacementOptions}
                placeholder={t('employees.schedules.replacement_placeholder')}
                emptyMessage={t('employees.schedules.no_replacement_candidates')}
                searchPlaceholder={t('employees.schedules.search_employee')}
                ariaLabel={t('employees.schedules.replacement_employee')}
              />
            </div>

            <p className={ui.helper}>{t('employees.schedules.replace_hint')}</p>
          </div>
        </Modal>
      ) : null}
    </AdminLayout>
  );
}
