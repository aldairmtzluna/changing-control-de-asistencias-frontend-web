/**
 * Módulo de empleados.
 *
 * La tabla activa/inactiva consume `/api/employees-admin`, que ya resuelve el
 * join con `positions`. Las acciones de los tres puntos abren una sola modal
 * de gestión a la vez; las de editar y eliminar quedan como iconos con título.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  deactivateEmployee,
  listEmployees,
  listPositions,
  purgeEmployee,
  reactivateEmployee,
} from '../../api/employees';
import type { Employee, EmployeeListMeta, Position } from '../../api/employees';
import { ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconCalendar,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconEye,
  IconMoreVertical,
  IconPencil,
  IconPower,
  IconQr,
  IconSearch,
  IconSort,
  IconTrash,
  IconUpload,
  IconUserPlus,
  IconUsers,
} from '../../components/icons/Icons';
import { TablePagination } from '../../components/table/TablePagination';
import { usePagination } from '../../components/table/usePagination';
import { useI18n } from '../../i18n/I18nProvider';
import { AttendanceModal } from './AttendanceModal';
import { BadgeModal } from './BadgeModal';
import { EmployeeDetailModal } from './EmployeeDetailModal';
import { EmployeeFormModal } from './EmployeeFormModal';
import { EmployeeImportModal } from './EmployeeImportModal';
import { HistoryModal } from './HistoryModal';
import { QrPrintModal } from './QrPrintModal';
import { SchedulesModal } from './SchedulesModal';
import { getInitials } from './employeeUtils';
import { AdminLayout } from '../Admin/AdminLayout';
import styles from './Employees.module.css';
import ui from './EmployeesUi.module.css';

type Tab = 'active' | 'inactive';

type Action =
  | { type: 'create' | 'import' | 'print' }
  | {
      type: 'edit' | 'detail' | 'schedules' | 'attendance' | 'history' | 'badge';
      employee: Employee;
    }
  | null;

type MenuState = {
  employee: Employee;
  top: number;
  left: number;
} | null;

const EMPTY_META: EmployeeListMeta = {
  page: 1,
  limit: 200,
  total: 0,
  pages: 1,
  active_count: 0,
  inactive_count: 0,
};

type EmployeeSortKey =
  | 'employee_number'
  | 'first_name'
  | 'last_name'
  | 'email'
  | 'phone'
  | 'position_name';

type EmployeeSort = {
  key: EmployeeSortKey;
  direction: 'asc' | 'desc';
};

const DEFAULT_SORT: EmployeeSort = {
  key: 'employee_number',
  direction: 'asc',
};

const EMPLOYEE_COLLATOR = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

function employeeSortValue(employee: Employee, key: EmployeeSortKey): string {
  return employee[key] == null ? '' : String(employee[key]);
}

function nameOf(employee: Employee): string {
  return `${employee.first_name} ${employee.last_name}`.trim();
}

export function Employees() {
  const { t } = useI18n();
  const alert = useAlert();

  const [tab, setTab] = useState<Tab>('active');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [meta, setMeta] = useState<EmployeeListMeta>(EMPTY_META);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [menu, setMenu] = useState<MenuState>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [sort, setSort] = useState<EmployeeSort>(DEFAULT_SORT);

  const sortedEmployees = useMemo(() => {
    const collator = EMPLOYEE_COLLATOR;
    return [...employees].sort((a, b) => {
      const aValue = employeeSortValue(a, sort.key);
      const bValue = employeeSortValue(b, sort.key);

      // Los campos vacíos quedan al final sin importar la dirección.
      if (!aValue && bValue) return 1;
      if (aValue && !bValue) return -1;

      const comparison = collator.compare(aValue, bValue);
      if (comparison !== 0) {
        return sort.direction === 'asc' ? comparison : -comparison;
      }

      return collator.compare(a.employee_number ?? '', b.employee_number ?? '');
    });
  }, [employees, sort]);

  const pagination = usePagination(sortedEmployees, {
    resetKey: `${tab}|${debouncedSearch}|${sort.key}|${sort.direction}`,
  });

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 320);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (options?: { silent?: boolean }) => {
      if (options?.silent) setRefreshing(true);
      else setLoading(true);

      try {
        setFailed(false);
        const result = await listEmployees({
          status: tab,
          search: debouncedSearch,
        });
        setEmployees(result.employees);
        setMeta(result.meta);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tab, debouncedSearch],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listPositions()
      .then(setPositions)
      .catch(() => {
        // El catálogo es necesario para el formulario; si falla, el alta queda
        // bloqueada por el select vacío y el usuario puede reintentar.
      });
  }, []);

  useEffect(() => {
    if (!menu) return;

    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setMenu(null);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  function errorMessage(error: unknown): string {
    if (!(error instanceof ApiError)) return t('employees.errors.unknown');
    return error.message || t('employees.errors.text');
  }

  async function handleDeactivate(employee: Employee) {
    const confirmed = await alert.confirm({
      tone: 'warning',
      title: t('employees.confirm.deactivate_title', { name: nameOf(employee) }),
      text: t('employees.confirm.deactivate_text'),
      acceptLabel: t('employees.confirm.deactivate_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    setRowBusy(employee.uuid);
    try {
      await deactivateEmployee(employee.uuid);
      await alert.alert({
        tone: 'success',
        title: t('employees.success.deactivated_title'),
        text: t('employees.success.deactivated_text', { name: nameOf(employee) }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await load({ silent: true });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setRowBusy(null);
    }
  }

  async function handleReactivate(employee: Employee) {
    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('employees.confirm.reactivate_title', { name: nameOf(employee) }),
      text: t('employees.confirm.reactivate_text'),
      acceptLabel: t('employees.confirm.reactivate_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    setRowBusy(employee.uuid);
    try {
      await reactivateEmployee(employee.uuid);
      await alert.alert({
        tone: 'success',
        title: t('employees.success.reactivated_title'),
        text: t('employees.success.reactivated_text', { name: nameOf(employee) }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await load({ silent: true });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setRowBusy(null);
    }
  }

  async function handlePurge(employee: Employee) {
    const confirmed = await alert.confirm({
      tone: 'error',
      title: t('employees.confirm.purge_title', { name: nameOf(employee) }),
      text: t('employees.confirm.purge_text'),
      acceptLabel: t('employees.confirm.purge_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    setRowBusy(employee.uuid);
    try {
      await purgeEmployee(employee.uuid);
      await alert.alert({
        tone: 'success',
        title: t('employees.success.purged_title'),
        text: t('employees.success.purged_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await load({ silent: true });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: errorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setRowBusy(null);
    }
  }

  function openMenu(employee: Employee, button: HTMLButtonElement) {
    const rect = button.getBoundingClientRect();
    const width = 228;
    const height = 292;
    const left = Math.max(10, Math.min(rect.right - width, window.innerWidth - width - 10));
    const top =
      rect.bottom + 8 + height <= window.innerHeight
        ? rect.bottom + 8
        : Math.max(10, rect.top - height - 8);

    setMenu({ employee, top, left });
  }

  function openAction(type: Exclude<Action, null>['type'], employee?: Employee) {
    setMenu(null);
    if (type === 'create' || type === 'import' || type === 'print') {
      setAction({ type });
    } else if (employee) {
      setAction({
        type: type as 'edit' | 'detail' | 'schedules' | 'attendance' | 'history' | 'badge',
        employee,
      });
    }
  }

  function toggleSort(key: EmployeeSortKey) {
    setMenu(null);
    setSort((previous) => ({
      key,
      direction:
        previous.key === key && previous.direction === 'asc' ? 'desc' : 'asc',
    }));
  }

  function sortHeader(label: string, key: EmployeeSortKey) {
    const active = sort.key === key;
    return (
      <button
        type="button"
        className={`${styles.sortButton} ${active ? styles.sortActive : ''}`}
        title={t('employees.table.sort_by', { column: label })}
        aria-label={t('employees.table.sort_by', { column: label })}
        onClick={() => toggleSort(key)}
      >
        <span>{label}</span>
        <span className={styles.sortIcon} aria-hidden="true">
          {active ? (
            sort.direction === 'asc' ? (
              <IconChevronUp size={12} />
            ) : (
              <IconChevronDown size={12} />
            )
          ) : (
            <IconSort size={12} />
          )}
        </span>
      </button>
    );
  }

  return (
    <AdminLayout active="employees">
      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.eyebrow}>
              <IconUsers size={14} />
              {t('nav.employees')}
            </span>
            <h1 className={styles.title}>{t('employees.title')}</h1>
            <p className={styles.subtitle}>{t('employees.subtitle')}</p>
          </div>

          <div className={styles.heroActions}>
            <button
              type="button"
              className={styles.importButton}
              onClick={() => openAction('import')}
            >
              <IconUpload size={16} />
              {t('employees.import.button')}
            </button>
            <button
              type="button"
              className={styles.importButton}
              onClick={() => openAction('print')}
            >
              <IconQr size={16} />
              {t('employees.qr_print.button')}
            </button>
            <button
              type="button"
              className={styles.newButton}
              onClick={() => openAction('create')}
            >
              <IconUserPlus size={17} />
              {t('employees.new_employee')}
            </button>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.toolbar}>
            <div className={styles.tabs} role="tablist" aria-label={t('employees.title')}>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'active'}
                className={tab === 'active' ? styles.tabActive : styles.tabIdle}
                onClick={() => setTab('active')}
              >
                {t('employees.tabs.active')}
                <span className={styles.tabCount}>{meta.active_count}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'inactive'}
                className={tab === 'inactive' ? styles.tabActive : styles.tabIdle}
                onClick={() => setTab('inactive')}
              >
                {t('employees.tabs.inactive')}
                <span className={styles.tabCount}>{meta.inactive_count}</span>
              </button>
            </div>

            <div className={styles.searchWrap}>
              <IconSearch size={15} className={styles.searchIcon} />
              <input
                type="search"
                className={styles.search}
                placeholder={t('employees.search_placeholder')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label={t('employees.search_placeholder')}
              />
              {refreshing ? <span className={ui.spinner} aria-hidden="true" /> : null}
            </div>
          </div>

          {loading ? (
            <div className={styles.tableLoading}>
              <span className={ui.spinner} aria-hidden="true" />
              <p>{t('employees.loading')}</p>
            </div>
          ) : failed ? (
            <div className={ui.errorBox}>{t('employees.errors.text')}</div>
          ) : employees.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>
                <IconUsers size={24} />
              </div>
              <p>{t(tab === 'active' ? 'employees.empty.active' : 'employees.empty.inactive')}</p>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th
                      aria-sort={
                        sort.key === 'employee_number'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.number'), 'employee_number')}
                    </th>
                    <th
                      aria-sort={
                        sort.key === 'first_name'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.name'), 'first_name')}
                    </th>
                    <th
                      aria-sort={
                        sort.key === 'last_name'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.last_name'), 'last_name')}
                    </th>
                    <th
                      aria-sort={
                        sort.key === 'email'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.email'), 'email')}
                    </th>
                    <th
                      aria-sort={
                        sort.key === 'phone'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.phone'), 'phone')}
                    </th>
                    <th
                      aria-sort={
                        sort.key === 'position_name'
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      {sortHeader(t('employees.table.position'), 'position_name')}
                    </th>
                    <th className={styles.actionsHeader}>
                      {t('employees.table.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.pageItems.map((employee) => (
                    <tr
                      key={employee.uuid}
                      className={`${styles.row} ${!employee.status ? styles.rowInactive : ''}`}
                    >
                      <td>
                        <span className={styles.employeeNumber}>
                          {employee.employee_number ?? '—'}
                        </span>
                      </td>
                      <td>
                        <div className={styles.personCell}>
                          <span className={styles.personAvatar} aria-hidden="true">
                            {getInitials(employee.first_name, employee.last_name)}
                          </span>
                          <span className={styles.personName}>{employee.first_name}</span>
                        </div>
                      </td>
                      <td>{employee.last_name}</td>
                      <td className={styles.mutedCell}>{employee.email ?? '—'}</td>
                      <td className={styles.mutedCell}>{employee.phone ?? '—'}</td>
                      <td>
                        <span className={styles.positionName}>
                          {employee.position_name ?? '—'}
                        </span>
                      </td>
                      <td className={styles.actionsCell}>
                        {employee.status ? (
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.iconAction}
                              title={t('employees.actions.edit')}
                              aria-label={t('employees.actions.edit')}
                              disabled={rowBusy === employee.uuid}
                              onClick={() => openAction('edit', employee)}
                            >
                              <IconPencil size={15} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconAction} ${styles.iconActionDanger}`}
                              title={t('employees.actions.delete')}
                              aria-label={t('employees.actions.delete')}
                              disabled={rowBusy === employee.uuid}
                              onClick={() => void handleDeactivate(employee)}
                            >
                              <IconTrash size={15} />
                            </button>
                            <button
                              type="button"
                              className={styles.moreAction}
                              title={t('employees.actions.more')}
                              aria-label={t('employees.menu.label', { name: nameOf(employee) })}
                              aria-haspopup="menu"
                              aria-expanded={
                                menu?.employee.uuid === employee.uuid ? 'true' : 'false'
                              }
                              onClick={(event) => openMenu(employee, event.currentTarget)}
                            >
                              <IconMoreVertical size={17} />
                            </button>
                          </div>
                        ) : (
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={`${styles.iconAction} ${styles.iconActionSuccess}`}
                              title={t('employees.actions.reactivate')}
                              aria-label={t('employees.actions.reactivate')}
                              disabled={rowBusy === employee.uuid}
                              onClick={() => void handleReactivate(employee)}
                            >
                              <IconPower size={15} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconAction} ${styles.iconActionDanger}`}
                              title={t('employees.actions.purge')}
                              aria-label={t('employees.actions.purge')}
                              disabled={rowBusy === employee.uuid}
                              onClick={() => void handlePurge(employee)}
                            >
                              <IconTrash size={15} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !failed && employees.length > 0 ? (
            <TablePagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={(nextPage) => {
                setMenu(null);
                pagination.setPage(nextPage);
              }}
            />
          ) : null}
        </section>
      </main>

      {menu
        ? createPortal(
            <div
              ref={menuRef}
              className={styles.menu}
              style={{ top: menu.top, left: menu.left }}
              role="menu"
              aria-label={t('employees.menu.label', { name: nameOf(menu.employee) })}
            >
              <div className={styles.menuHead}>
                <span className={styles.menuAvatar} aria-hidden="true">
                  {getInitials(menu.employee.first_name, menu.employee.last_name)}
                </span>
                <div>
                  <strong>{nameOf(menu.employee)}</strong>
                  <span>{menu.employee.position_name ?? '—'}</span>
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => openAction('detail', menu.employee)}
              >
                <IconEye size={16} />
                {t('employees.actions.view')}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => openAction('schedules', menu.employee)}
              >
                <IconClock size={16} />
                {t('employees.actions.schedules')}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => openAction('attendance', menu.employee)}
              >
                <IconCalendar size={16} />
                {t('employees.actions.attendance')}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => openAction('history', menu.employee)}
              >
                <IconCalendar size={16} />
                {t('employees.actions.history')}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => openAction('badge', menu.employee)}
              >
                <IconQr size={16} />
                {t('employees.actions.qr')}
              </button>
            </div>,
            document.body,
          )
        : null}

      {action?.type === 'import' ? (
        <EmployeeImportModal
          onClose={() => setAction(null)}
          onImported={() => {
            setTab('active');
            void load({ silent: true });
          }}
        />
      ) : null}

      {action?.type === 'print' ? (
        <QrPrintModal onClose={() => setAction(null)} />
      ) : null}

      {action?.type === 'create' ? (
        <EmployeeFormModal
          mode="create"
          positions={positions}
          onClose={() => setAction(null)}
          onSaved={() => void load({ silent: true })}
        />
      ) : null}

      {action?.type === 'edit' ? (
        <EmployeeFormModal
          mode="edit"
          employee={action.employee}
          positions={positions}
          onClose={() => setAction(null)}
          onSaved={() => void load({ silent: true })}
        />
      ) : null}

      {action?.type === 'detail' ? (
        <EmployeeDetailModal
          employee={action.employee}
          onClose={() => setAction(null)}
        />
      ) : null}

      {action?.type === 'schedules' ? (
        <SchedulesModal employee={action.employee} onClose={() => setAction(null)} />
      ) : null}

      {action?.type === 'attendance' ? (
        <AttendanceModal employee={action.employee} onClose={() => setAction(null)} />
      ) : null}

      {action?.type === 'history' ? (
        <HistoryModal employee={action.employee} onClose={() => setAction(null)} />
      ) : null}

      {action?.type === 'badge' ? (
        <BadgeModal employee={action.employee} onClose={() => setAction(null)} />
      ) : null}
    </AdminLayout>
  );
}
