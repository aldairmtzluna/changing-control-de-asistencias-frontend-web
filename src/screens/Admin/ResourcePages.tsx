import { useState } from 'react';

import {
  IconBell,
  IconBriefcase,
  IconBuilding,
  IconClipboard,
  IconFileSpreadsheet,
  IconHistory,
  IconQr,
  IconShield,
  IconTablet,
  IconUsers,
} from '../../components/icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import { AttendanceReportModal } from './AttendanceReportModal';
import { ResourcePage } from './ResourcePage';
import type {
  AdminField,
  AdminReferenceSource,
  AdminRow,
  ResourceConfig,
  ResourceContext,
} from './ResourcePage';
import tableStyles from './ResourcePage.module.css';

function employeeName(row: AdminRow): string {
  return `${String(row.first_name ?? '')} ${String(row.last_name ?? '')}`.trim();
}

function userName(row: AdminRow): string {
  return `${String(row.first_name ?? '')} ${String(row.last_name ?? '')}`.trim();
}

function formatDateTime(value: unknown, lang: string, withTime = false): string {
  if (!value) return '—';
  const raw = String(value);
  const date = new Date(withTime ? raw : /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00` : raw);
  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

function formatLocalDateTime(value: unknown, lang: string): string {
  if (!value) return '—';
  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
  );
  if (!match) return formatDateTime(value, lang, true);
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

function timeFromValue(value: unknown): string {
  if (!value) return '—';
  const raw = String(value);
  const time = raw.includes('T') ? raw.split('T')[1] : raw;
  return time.slice(0, 5);
}

function toDateTimeLocal(value: unknown): string {
  if (!value) return '';
  return String(value).slice(0, 16);
}

function translated(ctx: ResourceContext, group: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const key = `admin.values.${group}.${String(value)}`;
  const label = ctx.t(key);
  return label === key ? String(value) : label;
}

const employeeReference: AdminReferenceSource = {
  key: 'employees',
  endpoint: '/api/employees?limit=200&status=all',
  label: (row) => employeeName(row),
};

const activeEmployeeReference: AdminReferenceSource = {
  key: 'employeesActive',
  endpoint: '/api/employees-admin?limit=200&status=active',
  label: (row) => {
    const number = String(row.employee_number ?? '').trim();
    const name = employeeName(row);
    return number ? `${number} · ${name}` : name;
  },
};

const roleReference: AdminReferenceSource = {
  key: 'roles',
  endpoint: '/api/roles?limit=200&status=active',
  label: (row) => String(row.name ?? ''),
};

const departmentReference: AdminReferenceSource = {
  key: 'departments',
  endpoint: '/api/departments?limit=200&status=active',
  label: (row) => String(row.name ?? ''),
};

const userReference: AdminReferenceSource = {
  key: 'users',
  endpoint: '/api/admin/users?limit=200&status=active',
  label: (row) => userName(row),
};

const kioskReference: AdminReferenceSource = {
  key: 'kiosks',
  endpoint: '/api/kiosks?limit=200&status=active',
  label: (row) => String(row.name ?? ''),
};

const scheduleReference: AdminReferenceSource = {
  key: 'schedules',
  endpoint: '/api/schedules?limit=200&status=all',
  label: (row) =>
    `${String(row.name ?? 'Horario')} · ${timeFromValue(row.check_in_time)}–${timeFromValue(
      row.check_out_time,
    )}`,
};

const nameFields: AdminField[] = [
  { key: 'name', labelKey: 'admin.fields.name', type: 'text', required: true, maxLength: 100 },
];

const descriptionField: AdminField = {
  key: 'description',
  labelKey: 'admin.fields.description',
  type: 'textarea',
  rows: 3,
  fullWidth: true,
  maxLength: 500,
};

const rolesConfig: ResourceConfig = {
  key: 'roles',
  titleKey: 'admin.modules.roles.title',
  subtitleKey: 'admin.modules.roles.subtitle',
  icon: IconShield,
  endpoint: '/api/roles',
  columns: [
    {
      key: 'name',
      labelKey: 'admin.fields.name',
      render: (row) => <span className={tableStyles.strongCell}>{String(row.name ?? '')}</span>,
    },
    {
      key: 'slug',
      labelKey: 'admin.fields.slug',
      render: (row) => <span className={tableStyles.mono}>{String(row.slug ?? '')}</span>,
    },
    {
      key: 'description',
      labelKey: 'admin.fields.description',
      render: (row) => String(row.description ?? '—'),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    ...nameFields,
    {
      key: 'slug',
      labelKey: 'admin.fields.slug',
      type: 'text',
      required: true,
      maxLength: 60,
      placeholderKey: 'admin.placeholders.slug',
    },
    descriptionField,
  ],
  itemName: (row) => String(row.name ?? ''),
};

const departmentsConfig: ResourceConfig = {
  key: 'departments',
  titleKey: 'admin.modules.departments.title',
  subtitleKey: 'admin.modules.departments.subtitle',
  icon: IconBuilding,
  endpoint: '/api/departments',
  columns: [
    {
      key: 'name',
      labelKey: 'admin.fields.name',
      render: (row) => <span className={tableStyles.strongCell}>{String(row.name ?? '')}</span>,
    },
    {
      key: 'code',
      labelKey: 'admin.fields.code',
      render: (row) => <span className={tableStyles.mono}>{String(row.code ?? '—')}</span>,
    },
    {
      key: 'description',
      labelKey: 'admin.fields.description',
      render: (row) => String(row.description ?? '—'),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    ...nameFields,
    {
      key: 'code',
      labelKey: 'admin.fields.code',
      type: 'text',
      maxLength: 30,
      placeholderKey: 'admin.placeholders.code',
    },
    descriptionField,
  ],
  itemName: (row) => String(row.name ?? ''),
};

const positionsConfig: ResourceConfig = {
  key: 'positions',
  titleKey: 'admin.modules.positions.title',
  subtitleKey: 'admin.modules.positions.subtitle',
  icon: IconBriefcase,
  endpoint: '/api/positions',
  references: [departmentReference],
  columns: [
    {
      key: 'name',
      labelKey: 'admin.fields.name',
      render: (row) => <span className={tableStyles.strongCell}>{String(row.name ?? '')}</span>,
    },
    {
      key: 'department_id',
      labelKey: 'admin.fields.department',
      render: (row, ctx) => ctx.refLabel('departments', row.department_id),
    },
    {
      key: 'description',
      labelKey: 'admin.fields.description',
      render: (row) => String(row.description ?? '—'),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    {
      key: 'department_id',
      labelKey: 'admin.fields.department',
      type: 'select',
      required: true,
      reference: 'departments',
      numeric: true,
    },
    ...nameFields,
    descriptionField,
  ],
  itemName: (row) => String(row.name ?? ''),
};

const usersConfig: ResourceConfig = {
  key: 'users',
  titleKey: 'admin.modules.users.title',
  subtitleKey: 'admin.modules.users.subtitle',
  icon: IconUsers,
  endpoint: '/api/admin/users',
  references: [roleReference, activeEmployeeReference],
  canPurge: false,
  columns: [
    {
      key: 'name',
      labelKey: 'admin.fields.user',
      render: (row) => (
        <>
          <span className={tableStyles.strongCell}>{userName(row)}</span>
          <span className={tableStyles.subCell}>{String(row.email ?? '')}</span>
        </>
      ),
    },
    {
      key: 'role_id',
      labelKey: 'admin.fields.role',
      render: (row, ctx) => String(row.role_name ?? ctx.refLabel('roles', row.role_id)),
    },
    {
      key: 'user',
      labelKey: 'admin.fields.username',
      render: (row) => (
        <span className={tableStyles.strongCell}>{String(row.user ?? '—')}</span>
      ),
    },
    {
      key: 'phone',
      labelKey: 'admin.fields.phone',
      render: (row) => String(row.phone ?? '—'),
    },
    {
      key: 'employee_id',
      labelKey: 'admin.fields.employee_link',
      render: (row, ctx) =>
        row.employee_id
          ? String(row.employee_name ?? ctx.refLabel('employeesActive', row.employee_id))
          : '—',
    },
    {
      key: 'last_login_at',
      labelKey: 'admin.fields.last_login',
      render: (row, ctx) => formatDateTime(row.last_login_at, ctx.lang, true),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    {
      key: 'role_id',
      labelKey: 'admin.fields.role',
      type: 'select',
      required: true,
      reference: 'roles',
      numeric: true,
    },
    {
      key: 'first_name',
      labelKey: 'admin.fields.first_name',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      key: 'last_name',
      labelKey: 'admin.fields.last_name',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      key: 'email',
      labelKey: 'admin.fields.email',
      type: 'email',
      maxLength: 160,
      fullWidth: true,
      helpKey: 'admin.help.email_optional',
    },
    { key: 'phone', labelKey: 'admin.fields.phone', type: 'tel', maxLength: 30 },
    {
      key: 'user',
      labelKey: 'admin.fields.username',
      type: 'text',
      required: true,
      maxLength: 80,
    },
    {
      key: 'employee_id',
      labelKey: 'admin.fields.employee_link',
      type: 'select',
      reference: 'employeesActive',
      numeric: true,
      fullWidth: true,
      helpKey: 'admin.help.employee_link',
    },
    {
      key: 'password',
      labelKey: 'admin.fields.password',
      type: 'password',
      requiredOnCreate: true,
      maxLength: 128,
      fullWidth: true,
      helpKey: 'admin.help.password_policy',
    },
  ],
  details: [
    { key: 'first_name', labelKey: 'admin.fields.first_name' },
    { key: 'last_name', labelKey: 'admin.fields.last_name' },
    { key: 'email', labelKey: 'admin.fields.email' },
    { key: 'phone', labelKey: 'admin.fields.phone' },
    { key: 'user', labelKey: 'admin.fields.username' },
    { key: 'role_id', labelKey: 'admin.fields.role', reference: 'roles' },
    { key: 'employee_id', labelKey: 'admin.fields.employee_link', reference: 'employeesActive' },
    { key: 'photo_url', labelKey: 'admin.fields.photo_url' },
    { key: 'last_login_at', labelKey: 'admin.fields.last_login', type: 'datetime-local' },
    { key: 'created_at', labelKey: 'admin.fields.created_at', type: 'datetime-local' },
  ],
  itemName: (row) => userName(row),
};

const kiosksConfig: ResourceConfig = {
  key: 'kiosks',
  titleKey: 'admin.modules.kiosks.title',
  subtitleKey: 'admin.modules.kiosks.subtitle',
  icon: IconTablet,
  endpoint: '/api/kiosks',
  columns: [
    {
      key: 'name',
      labelKey: 'admin.fields.name',
      render: (row) => <span className={tableStyles.strongCell}>{String(row.name ?? '')}</span>,
    },
    {
      key: 'location',
      labelKey: 'admin.fields.location',
      render: (row) => String(row.location ?? '—'),
    },
    {
      key: 'device_id',
      labelKey: 'admin.fields.device_id',
      render: (row) => <span className={tableStyles.mono}>{String(row.device_id ?? '—')}</span>,
    },
    {
      key: 'last_seen_at',
      labelKey: 'admin.fields.last_seen',
      render: (row, ctx) => formatDateTime(row.last_seen_at, ctx.lang, true),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    ...nameFields,
    {
      key: 'location',
      labelKey: 'admin.fields.location',
      type: 'text',
      maxLength: 120,
    },
    {
      key: 'device_id',
      labelKey: 'admin.fields.device_id',
      type: 'text',
      maxLength: 120,
      fullWidth: true,
    },
  ],
  details: [
    { key: 'name', labelKey: 'admin.fields.name' },
    { key: 'location', labelKey: 'admin.fields.location' },
    { key: 'device_id', labelKey: 'admin.fields.device_id' },
    { key: 'last_seen_at', labelKey: 'admin.fields.last_seen', type: 'datetime-local' },
    { key: 'created_at', labelKey: 'admin.fields.created_at', type: 'datetime-local' },
  ],
  itemName: (row) => String(row.name ?? ''),
};

const notificationsConfig: ResourceConfig = {
  key: 'notifications',
  titleKey: 'admin.modules.notifications.title',
  subtitleKey: 'admin.modules.notifications.subtitle',
  icon: IconBell,
  endpoint: '/api/notifications',
  references: [userReference],
  columns: [
    {
      key: 'title',
      labelKey: 'admin.fields.title',
      render: (row) => (
        <>
          <span className={tableStyles.strongCell}>{String(row.title ?? '')}</span>
          <span className={tableStyles.subCell}>
            {String(row.body ?? '').slice(0, 72) || '—'}
          </span>
        </>
      ),
    },
    {
      key: 'user_id',
      labelKey: 'admin.fields.user',
      render: (row, ctx) => ctx.refLabel('users', row.user_id),
    },
    {
      key: 'type',
      labelKey: 'admin.fields.type',
      render: (row) => (
        <span className={tableStyles.tag}>{String(row.type ?? '—')}</span>
      ),
    },
    {
      key: 'read_at',
      labelKey: 'admin.fields.read_at',
      render: (row, ctx) =>
        row.read_at ? formatLocalDateTime(row.read_at, ctx.lang) : (
          <span className={tableStyles.tagWarn}>{ctx.t('admin.values.pending')}</span>
        ),
    },
    { key: 'status', labelKey: 'admin.fields.status' },
  ],
  fields: [
    {
      key: 'user_id',
      labelKey: 'admin.fields.user',
      type: 'select',
      required: true,
      reference: 'users',
      numeric: true,
    },
    {
      key: 'title',
      labelKey: 'admin.fields.title',
      type: 'text',
      required: true,
      maxLength: 160,
    },
    {
      key: 'type',
      labelKey: 'admin.fields.type',
      type: 'text',
      required: true,
      maxLength: 40,
      placeholderKey: 'admin.placeholders.notification_type',
    },
    {
      key: 'read_at',
      labelKey: 'admin.fields.read_at',
      type: 'datetime-local',
    },
    {
      key: 'body',
      labelKey: 'admin.fields.body',
      type: 'textarea',
      rows: 4,
      maxLength: 1000,
      fullWidth: true,
    },
  ],
  details: [
    { key: 'user_id', labelKey: 'admin.fields.user', reference: 'users' },
    { key: 'title', labelKey: 'admin.fields.title' },
    { key: 'type', labelKey: 'admin.fields.type' },
    { key: 'read_at', labelKey: 'admin.fields.read_at', type: 'datetime-local', local: true },
    { key: 'body', labelKey: 'admin.fields.body' },
    { key: 'created_at', labelKey: 'admin.fields.created_at', type: 'datetime-local' },
  ],
  transformRowToForm: (row) => ({
    user_id: String(row.user_id ?? ''),
    title: String(row.title ?? ''),
    type: String(row.type ?? ''),
    read_at: toDateTimeLocal(row.read_at),
    body: String(row.body ?? ''),
  }),
  buildPayload: (values) => ({
    user_id: Number(values.user_id),
    title: values.title.trim(),
    body: values.body.trim() || null,
    type: values.type.trim() || null,
    read_at: values.read_at ? `${values.read_at}:00` : null,
  }),
  itemName: (row) => String(row.title ?? ''),
};

const attendanceConfig: ResourceConfig = {
  key: 'attendance',
  titleKey: 'admin.modules.attendance.title',
  subtitleKey: 'admin.modules.attendance.subtitle',
  icon: IconClipboard,
  endpoint: '/api/attendance_logs',
  references: [employeeReference, kioskReference, scheduleReference],
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canRestore: false,
  canPurge: false,
  statusTabs: false,
  defaultStatus: 'all',
  columns: [
    {
      key: 'employee_id',
      labelKey: 'admin.fields.employee',
      render: (row, ctx) => (
        <span className={tableStyles.strongCell}>
          {ctx.refLabel('employees', row.employee_id)}
        </span>
      ),
    },
    {
      key: 'movement',
      labelKey: 'admin.fields.movement',
      render: (row, ctx) => (
        <span className={tableStyles.tag}>{translated(ctx, 'movement', row.movement)}</span>
      ),
    },
    {
      key: 'check_status',
      labelKey: 'admin.fields.check_status',
      render: (row, ctx) => {
        const status = String(row.check_status ?? '');
        const tone =
          status === 'late' || status === 'early_leave' || status === 'outside_window'
            ? tableStyles.tagWarn
            : status === 'absence'
              ? tableStyles.tagDanger
              : tableStyles.tagOk;
        return (
          <span className={`${tableStyles.tag} ${tone}`}>
            {translated(ctx, 'checkStatus', status)}
          </span>
        );
      },
    },
    {
      key: 'checked_at',
      labelKey: 'admin.fields.checked_at',
      render: (row, ctx) => formatLocalDateTime(row.checked_at, ctx.lang),
    },
    {
      key: 'kiosk_id',
      labelKey: 'admin.fields.kiosk',
      render: (row, ctx) => ctx.refLabel('kiosks', row.kiosk_id),
    },
    {
      key: 'origin',
      labelKey: 'admin.fields.origin',
      render: (row, ctx) => translated(ctx, 'origin', row.origin),
    },
  ],
  fields: [],
  details: [
    { key: 'employee_id', labelKey: 'admin.fields.employee', reference: 'employees' },
    { key: 'movement', labelKey: 'admin.fields.movement', translateGroup: 'movement' },
    {
      key: 'check_status',
      labelKey: 'admin.fields.check_status',
      translateGroup: 'checkStatus',
    },
    { key: 'checked_at', labelKey: 'admin.fields.checked_at', type: 'datetime-local', local: true },
    { key: 'kiosk_id', labelKey: 'admin.fields.kiosk', reference: 'kiosks' },
    { key: 'schedule_id', labelKey: 'admin.fields.schedule', reference: 'schedules' },
    { key: 'origin', labelKey: 'admin.fields.origin', translateGroup: 'origin' },
    { key: 'notes', labelKey: 'admin.fields.notes' },
  ],
  itemName: (row, ctx) =>
    `${ctx.refLabel('employees', row.employee_id)} · ${formatLocalDateTime(
      row.checked_at,
      ctx.lang,
    )}`,
};

const codeHistoryConfig: ResourceConfig = {
  key: 'code-history',
  titleKey: 'admin.modules.codeHistory.title',
  subtitleKey: 'admin.modules.codeHistory.subtitle',
  icon: IconHistory,
  endpoint: '/api/employee_code_history',
  references: [employeeReference],
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canRestore: false,
  canPurge: false,
  statusTabs: false,
  defaultStatus: 'all',
  columns: [
    {
      key: 'employee_id',
      labelKey: 'admin.fields.employee',
      render: (row, ctx) => (
        <span className={tableStyles.strongCell}>
          {ctx.refLabel('employees', row.employee_id)}
        </span>
      ),
    },
    {
      key: 'employee_code',
      labelKey: 'admin.fields.employee_code',
      render: (row) => <span className={tableStyles.mono}>{String(row.employee_code ?? '—')}</span>,
    },
    {
      key: 'reason',
      labelKey: 'admin.fields.reason',
      render: (row, ctx) => translated(ctx, 'codeReason', row.reason),
    },
    {
      key: 'replaced_by',
      labelKey: 'admin.fields.replaced_by',
      render: (row) => <span className={tableStyles.mono}>{String(row.replaced_by ?? '—')}</span>,
    },
    {
      key: 'created_at',
      labelKey: 'admin.fields.date',
      render: (row, ctx) => formatDateTime(row.created_at, ctx.lang, true),
    },
  ],
  fields: [],
  details: [
    { key: 'employee_id', labelKey: 'admin.fields.employee', reference: 'employees' },
    { key: 'employee_code', labelKey: 'admin.fields.employee_code' },
    { key: 'reason', labelKey: 'admin.fields.reason', translateGroup: 'codeReason' },
    { key: 'replaced_by', labelKey: 'admin.fields.replaced_by' },
    { key: 'created_at', labelKey: 'admin.fields.created_at', type: 'datetime-local' },
  ],
  itemName: (row) => String(row.employee_code ?? ''),
};

const badgeEventsConfig: ResourceConfig = {
  key: 'badge-events',
  titleKey: 'admin.modules.badgeEvents.title',
  subtitleKey: 'admin.modules.badgeEvents.subtitle',
  icon: IconQr,
  endpoint: '/api/employee_badge_events',
  references: [employeeReference],
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canRestore: false,
  canPurge: false,
  statusTabs: false,
  defaultStatus: 'all',
  statusDetail: (row, ctx) =>
    row.event_type === 'reported_lost'
      ? { label: ctx.t('admin.status.lost_inactive'), tone: 'danger' }
      : {
          label: row.status ? ctx.t('admin.status.active') : ctx.t('admin.status.inactive'),
          tone: row.status ? 'active' : 'inactive',
        },
  columns: [
    {
      key: 'employee_id',
      labelKey: 'admin.fields.employee',
      render: (row, ctx) => (
        <span className={tableStyles.strongCell}>
          {ctx.refLabel('employees', row.employee_id)}
        </span>
      ),
    },
    {
      key: 'event_type',
      labelKey: 'admin.fields.event_type',
      render: (row, ctx) => (
        <span className={tableStyles.tag}>{translated(ctx, 'badgeEvent', row.event_type)}</span>
      ),
    },
    {
      key: 'employee_code',
      labelKey: 'admin.fields.employee_code',
      render: (row) => <span className={tableStyles.mono}>{String(row.employee_code ?? '—')}</span>,
    },
    {
      key: 'previous_code',
      labelKey: 'admin.fields.previous_code',
      render: (row) => <span className={tableStyles.mono}>{String(row.previous_code ?? '—')}</span>,
    },
    {
      key: 'created_at',
      labelKey: 'admin.fields.date',
      render: (row, ctx) => formatDateTime(row.created_at, ctx.lang, true),
    },
  ],
  fields: [],
  details: [
    { key: 'employee_id', labelKey: 'admin.fields.employee', reference: 'employees' },
    { key: 'event_type', labelKey: 'admin.fields.event_type', translateGroup: 'badgeEvent' },
    { key: 'employee_code', labelKey: 'admin.fields.employee_code' },
    { key: 'previous_code', labelKey: 'admin.fields.previous_code' },
    { key: 'notes', labelKey: 'admin.fields.notes' },
    { key: 'created_at', labelKey: 'admin.fields.created_at', type: 'datetime-local' },
  ],
  itemName: (row, ctx) =>
    `${ctx.refLabel('employees', row.employee_id)} · ${translated(
      ctx,
      'badgeEvent',
      row.event_type,
    )}`,
};

export function RolesPage() {
  return <ResourcePage config={rolesConfig} />;
}

export function DepartmentsPage() {
  return <ResourcePage config={departmentsConfig} />;
}

export function PositionsPage() {
  return <ResourcePage config={positionsConfig} />;
}

export function UsersPage() {
  return <ResourcePage config={usersConfig} />;
}

export function KiosksPage() {
  return <ResourcePage config={kiosksConfig} />;
}

export function NotificationsPage() {
  return <ResourcePage config={notificationsConfig} />;
}

export function AttendancePage() {
  const { t } = useI18n();
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <>
      <ResourcePage
        config={attendanceConfig}
        heroActions={
          <button
            type="button"
            className={tableStyles.primaryButton}
            onClick={() => setReportOpen(true)}
          >
            <IconFileSpreadsheet size={17} />
            {t('attendance_report.button')}
          </button>
        }
      />
      {reportOpen ? <AttendanceReportModal onClose={() => setReportOpen(false)} /> : null}
    </>
  );
}

export function CodeHistoryPage() {
  return <ResourcePage config={codeHistoryConfig} />;
}

export function BadgeEventsPage() {
  return <ResourcePage config={badgeEventsConfig} />;
}
