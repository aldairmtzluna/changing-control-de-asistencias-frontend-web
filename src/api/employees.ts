/**
 * Servicios del módulo de empleados.
 *
 * Aquí viven los tipos que comparten todas las modales y las funciones que
 * hablan con `/api/employees-admin`. La pantalla no construye URLs a mano.
 */
import { api, apiBlob, apiEventStream, apiUpload } from './client';

export type Employee = {
  id: number;
  uuid: string;
  user_id: number | null;
  employee_code: string | null;
  employee_number: string | null;
  first_name: string;
  last_name: string;
  rfc: string | null;
  curp: string | null;
  imss_number: string | null;
  email: string | null;
  phone: string | null;
  photo_url: string | null;
  hire_date: string | null;
  department_id: number | null;
  department_name: string | null;
  position_id: number | null;
  position_name: string | null;
  supervisor_id: number | null;
  supervisor_name: string | null;
  badge_issue_count: number;
  badge_last_issued_at: string | null;
  badge_reported_lost_at: string | null;
  status: boolean;
  created_at: string;
  updated_at: string;
};

export type EmployeeListMeta = {
  page: number;
  limit: number;
  total: number;
  pages: number;
  active_count: number;
  inactive_count: number;
};

export type Position = {
  id: number;
  uuid: string;
  department_id: number;
  name: string;
  description: string | null;
  status: boolean;
};

export type EmployeePayload = {
  first_name: string;
  last_name: string;
  rfc?: string | null;
  curp?: string | null;
  imss_number?: string | null;
  email?: string | null;
  phone?: string | null;
  position_id: number;
  hire_date?: string | null;
  photo_url?: string | null;
};

type ListResponse = {
  ok: true;
  data: Employee[];
  meta: EmployeeListMeta;
};

type ItemResponse<T> = { ok: true; data: T };

/** GET /api/employees-admin */
export async function listEmployees(params: {
  status: 'active' | 'inactive' | 'all';
  search?: string;
}): Promise<{ employees: Employee[]; meta: EmployeeListMeta }> {
  const query = new URLSearchParams({
    status: params.status,
    limit: '200',
  });
  if (params.search?.trim()) query.set('search', params.search.trim());

  const response = await api.get<ListResponse>(`/api/employees-admin?${query.toString()}`);
  return { employees: response.data ?? [], meta: response.meta };
}

/** GET /api/positions — catálogo para el formulario. */
export async function listPositions(): Promise<Position[]> {
  const response = await api.get<{ ok: true; data: Position[] }>(
    '/api/positions?limit=200&status=active',
  );
  return response.data ?? [];
}

export async function getEmployee(uuid: string): Promise<Employee> {
  const response = await api.get<ItemResponse<Employee>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}`,
  );
  return response.data;
}

export async function createEmployee(payload: EmployeePayload): Promise<Employee> {
  const response = await api.post<ItemResponse<Employee>>('/api/employees-admin', payload);
  return response.data;
}

export async function updateEmployee(
  uuid: string,
  payload: EmployeePayload,
): Promise<Employee> {
  const response = await api.put<ItemResponse<Employee>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}`,
    payload,
  );
  return response.data;
}

export async function deactivateEmployee(uuid: string): Promise<void> {
  await api.delete(`/api/employees-admin/${encodeURIComponent(uuid)}`);
}

export async function reactivateEmployee(uuid: string): Promise<Employee> {
  const response = await api.post<ItemResponse<Employee>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/reactivate`,
    {},
  );
  return response.data;
}

export async function purgeEmployee(uuid: string): Promise<void> {
  await api.delete(`/api/employees-admin/${encodeURIComponent(uuid)}/purge`);
}

/* ------------------------------------------------------------------ */
/* Horarios                                                            */
/* ------------------------------------------------------------------ */

export type ScheduleCall = {
  id: number;
  uuid: string;
  schedule_id: number;
  employee_id: number;
  employee_uuid: string;
  employee_number: string | null;
  first_name: string;
  last_name: string;
  employee_status: boolean;
  created_at: string;
};

export type Schedule = {
  uuid: string;
  name: string;
  check_in_time: string;
  check_out_time: string;
  lunch_start: string | null;
  lunch_end: string | null;
  lunch_minutes: number;
  tolerance_min: number;
  effective_from: string;
  effective_to: string | null;
  status: boolean;
  created_at: string;
  updated_at: string;
  employee_id?: number | null;
  employee_ids?: number[];
  calls?: ScheduleCall[];
};

export type SchedulePayload = {
  name: string;
  check_in_time: string;
  check_out_time: string;
  lunch_start: string | null;
  lunch_end: string | null;
  tolerance_min: number;
  effective_from: string;
  effective_to: string | null;
};

export async function listSchedules(uuid: string): Promise<Schedule[]> {
  const response = await api.get<ItemResponse<Schedule[]>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/schedules`,
  );
  return response.data ?? [];
}

export async function createSchedule(
  uuid: string,
  payload: SchedulePayload,
): Promise<Schedule> {
  const response = await api.post<ItemResponse<Schedule>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/schedules`,
    payload,
  );
  return response.data;
}

export async function updateSchedule(
  uuid: string,
  scheduleUuid: string,
  payload: SchedulePayload,
): Promise<Schedule> {
  const response = await api.put<ItemResponse<Schedule>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/schedules/${encodeURIComponent(scheduleUuid)}`,
    payload,
  );
  return response.data;
}

export async function deleteSchedule(uuid: string, scheduleUuid: string): Promise<void> {
  await api.delete(
    `/api/employees-admin/${encodeURIComponent(uuid)}/schedules/${encodeURIComponent(scheduleUuid)}`,
  );
}

/* ------------------------------------------------------------------ */
/* Asistencia                                                          */
/* ------------------------------------------------------------------ */

export type AttendanceLog = {
  uuid: string;
  movement: string;
  check_status: string;
  origin: string;
  checked_at: string;
  checked_time: string;
  day: string;
  notes: string | null;
  kiosk_name: string | null;
  schedule_name: string | null;
  schedule_check_in: string | null;
  schedule_check_out: string | null;
  schedule_lunch_start: string | null;
  schedule_lunch_end: string | null;
  schedule_tolerance_min: number | null;
};

export type DailyAttendance = {
  date: string;
  employee: {
    uuid: string;
    employee_code: string | null;
    first_name: string;
    last_name: string;
  };
  logs: AttendanceLog[];
  summary: {
    total: number;
    on_time: number;
    late: number;
    incidences: number;
  };
  generated_at: string;
};

export type HistoryDay = {
  date: string;
  logs: AttendanceLog[];
  count: number;
  late: number;
  incidences: number;
};

export type MonthlyHistory = {
  month: string;
  employee: DailyAttendance['employee'];
  days: HistoryDay[];
  summary: DailyAttendance['summary'];
};

export async function getDailyAttendance(
  uuid: string,
  date: string,
): Promise<DailyAttendance> {
  const response = await api.get<ItemResponse<DailyAttendance>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/attendance/daily?date=${encodeURIComponent(date)}`,
  );
  return response.data;
}

/** Flujo SSE autenticado con actualizaciones en vivo. */
export function subscribeDailyAttendance(
  uuid: string,
  date: string,
  onSnapshot: (data: DailyAttendance) => void,
  signal: AbortSignal,
): Promise<void> {
  return apiEventStream(
    `/api/employees-admin/${encodeURIComponent(uuid)}/attendance/stream?date=${encodeURIComponent(date)}`,
    {
      signal,
      onEvent: (raw) => {
        try {
          onSnapshot(JSON.parse(raw) as DailyAttendance);
        } catch {
          // Un bloque incompleto se descarta; el siguiente snapshot llega solo.
        }
      },
    },
  );
}

export async function getAttendanceHistory(
  uuid: string,
  month: string,
): Promise<MonthlyHistory> {
  const response = await api.get<ItemResponse<MonthlyHistory>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/attendance/history?month=${encodeURIComponent(month)}`,
  );
  return response.data;
}

/* ------------------------------------------------------------------ */
/* Gafete QR                                                           */
/* ------------------------------------------------------------------ */

export type BadgeEvent = {
  uuid: string;
  event_type: string;
  employee_code: string | null;
  previous_code: string | null;
  notes: string | null;
  created_at: string;
};

export type BadgeData = {
  employee: {
    uuid: string;
    employee_code: string | null;
    employee_number: string | null;
    first_name: string;
    last_name: string;
    full_name: string;
    position: string | null;
    department: string | null;
  };
  status: 'pending' | 'active' | 'lost';
  issue_count: number;
  last_issued_at: string | null;
  reported_lost_at: string | null;
  can_issue_first: boolean;
  can_report_lost: boolean;
  can_replace: boolean;
  qr_url: string;
  events: BadgeEvent[];
};

export async function getBadge(uuid: string): Promise<BadgeData> {
  const response = await api.get<ItemResponse<BadgeData>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/badge`,
  );
  return response.data;
}

export async function issueFirstBadge(uuid: string): Promise<BadgeData> {
  const response = await api.post<ItemResponse<BadgeData>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/badge/issue`,
    {},
  );
  return response.data;
}

export async function reportBadgeLost(uuid: string): Promise<BadgeData> {
  const response = await api.post<ItemResponse<BadgeData>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/badge/report-lost`,
    {},
  );
  return response.data;
}

export async function replaceLostBadge(uuid: string): Promise<BadgeData> {
  const response = await api.post<ItemResponse<BadgeData>>(
    `/api/employees-admin/${encodeURIComponent(uuid)}/badge/replace`,
    {},
  );
  return response.data;
}

export function getQrImage(uuid: string, size = 900): Promise<Blob> {
  return apiBlob(`/api/badge/${encodeURIComponent(uuid)}/qr.png?size=${size}`);
}

export type EmployeeImportTemplateInfo = {
  url: string;
  filename: string;
  max_rows: number;
};

export type EmployeeImportRowResult = {
  uuid: string;
  employee_number: string;
  full_name: string;
  employee_code: string;
  username?: string;
  qr_url: string;
};

export type EmployeeImportResult = {
  imported_count: number;
  employees: EmployeeImportRowResult[];
  message?: string;
};

export type EmployeeImportCellError = {
  field: string;
  column: string;
  cell: string;
  message: string;
};

export type EmployeeImportRowError = {
  row: number;
  errors: EmployeeImportCellError[];
};

export async function getEmployeeImportTemplateInfo(): Promise<EmployeeImportTemplateInfo> {
  const response = await api.get<ItemResponse<EmployeeImportTemplateInfo>>(
    '/api/employees-admin/import/template-url',
  );
  return response.data;
}

export function downloadEmployeeImportTemplate(url: string): Promise<Blob> {
  return apiBlob(url);
}

export async function importEmployees(file: File): Promise<EmployeeImportResult> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiUpload<ItemResponse<EmployeeImportResult>>(
    '/api/employees-admin/import',
    formData,
  );
  return response.data;
}
