import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ComponentType, FormEvent, ReactNode } from 'react';

import { api, ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import { DatePicker, DateTimePicker } from '../../components/date/DatePicker';
import {
  IconEye,
  IconPencil,
  IconPower,
  IconSearch,
  IconTrash,
  IconUserPlus,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { SearchableSelect } from '../../components/select/SearchableSelect';
import { TablePagination } from '../../components/table/TablePagination';
import { usePagination } from '../../components/table/usePagination';
import { useI18n } from '../../i18n/I18nProvider';
import { AdminLayout } from './AdminLayout';
import type { AdminModuleKey } from './adminNavigation';
import styles from './ResourcePage.module.css';

export type AdminRow = {
  uuid: string;
  status?: boolean;
  [key: string]: unknown;
};

export type AdminOption = {
  value: string | number;
  label: string;
};

export type AdminReferenceSource = {
  key: string;
  endpoint: string;
  label: (row: AdminRow) => string;
};

export type AdminFieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'select'
  | 'textarea'
  | 'date'
  | 'datetime-local'
  | 'password';

export type AdminField = {
  key: string;
  labelKey: string;
  type: AdminFieldType;
  required?: boolean;
  requiredOnCreate?: boolean;
  reference?: string;
  numeric?: boolean;
  placeholderKey?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  rows?: number;
  fullWidth?: boolean;
  helpKey?: string;
  /** El texto de ayuda sólo aplica al editar (p. ej. contraseña opcional). */
  helpOnEdit?: boolean;
};

export type AdminColumn = {
  key: string;
  labelKey: string;
  width?: string;
  render?: (row: AdminRow, ctx: ResourceContext) => ReactNode;
};

export type AdminDetail = {
  key: string;
  labelKey: string;
  reference?: string;
  type?: AdminFieldType | 'boolean';
  /** Grupo de traducción para valores de catálogo (p. ej. badgeEvent). */
  translateGroup?: string;
  /** Fechas guardadas como hora local de pared (sin conversión de zona). */
  local?: boolean;
};

export type AdminStatusDisplay = {
  label: string;
  tone: 'active' | 'inactive' | 'danger' | 'warning';
};

export type ResourceContext = {
  t: (key: string, vars?: Record<string, string | number>) => string;
  lang: string;
  refLabel: (source: string, value: unknown) => string;
};

export type ResourceConfig = {
  key: AdminModuleKey;
  titleKey: string;
  subtitleKey: string;
  icon: ComponentType<{ size?: number }>;
  endpoint: string;
  columns: AdminColumn[];
  fields: AdminField[];
  details?: AdminDetail[];
  references?: AdminReferenceSource[];
  itemName: (row: AdminRow, ctx: ResourceContext) => string;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canRestore?: boolean;
  canPurge?: boolean;
  search?: boolean;
  statusTabs?: boolean;
  defaultStatus?: 'active' | 'inactive' | 'all';
  emptyKey?: string;
  /** Permite que un registro de auditoría tenga un estado semántico propio. */
  statusDetail?: (row: AdminRow, ctx: ResourceContext) => AdminStatusDisplay;
  transformRowToForm?: (row: AdminRow) => Record<string, string>;
  buildPayload?: (
    values: Record<string, string>,
    mode: 'create' | 'edit',
    ctx: ResourceContext,
  ) => Record<string, unknown>;
};

type ListResponse<T> = {
  ok: boolean;
  data: T[];
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
    active_count?: number;
    inactive_count?: number;
  };
};

type Tab = 'active' | 'inactive';
type FormMode = 'create' | 'edit';

type FormState = {
  mode: FormMode;
  row: AdminRow | null;
};

type DetailState = {
  row: AdminRow;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\d\s.-]{7,30}$/;
const PASSWORD_STRONG_RE =
  /^(?=.*[a-záéíóúüñ])(?=.*[A-ZÁÉÍÓÚÜÑ])(?=.*\d)(?=.*[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s]).{8,128}$/;

function emptyValues(fields: AdminField[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field.key, '']));
}

function rowValues(config: ResourceConfig, row: AdminRow): Record<string, string> {
  if (config.transformRowToForm) return config.transformRowToForm(row);

  return Object.fromEntries(
    config.fields.map((field) => {
      const value = row[field.key];
      if (value === null || value === undefined) return [field.key, ''];
      return [field.key, String(value)];
    }),
  );
}

function parseLocalDbDate(value: string): Date | null {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (!match) return null;
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] ?? 12),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
  );
}

function displayDate(value: unknown, withTime = false, local = false, lang = 'es'): string {
  if (!value) return '—';
  const raw = String(value);
  const date = local ? parseLocalDbDate(raw) : new Date(raw);
  if (!date || Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  }).format(date);
}

function statusLabel(t: ResourceContext['t'], value: unknown): string {
  return value ? t('admin.status.active') : t('admin.status.inactive');
}

export function localizedError(error: unknown, t: ResourceContext['t']): string {
  if (!(error instanceof ApiError)) return t('admin.errors.generic');

  const code = error.code.toUpperCase();
  if (code === 'NETWORK' || code === 'TIMEOUT') return t('admin.errors.network');
  if (code.includes('DUPLICATE') || code.includes('UNIQUE')) return t('admin.errors.duplicate');
  if (code.includes('FOREIGN') || code.includes('REFERENCE') || code.includes('CONFLICT')) {
    return t('admin.errors.related');
  }
  if (code === 'VALIDATION') return t('admin.errors.validation');
  if (code === 'NOT_FOUND') return t('admin.errors.not_found');
  return t('admin.errors.generic');
}

export function ResourcePage({
  config,
  heroActions,
}: {
  config: ResourceConfig;
  heroActions?: ReactNode;
}) {
  const { t, lang } = useI18n();
  const alert = useAlert();
  const formId = useId();
  const searchTimer = useRef<number | null>(null);

  const [tab, setTab] = useState<Tab>('active');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [meta, setMeta] = useState<ListResponse<AdminRow>['meta']>({});
  const [references, setReferences] = useState<Record<string, AdminOption[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [saving, setSaving] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  const statusTabs = config.statusTabs ?? true;
  const showSearch = config.search ?? true;
  const canCreate = config.canCreate ?? true;
  const canEdit = config.canEdit ?? true;
  const canDelete = config.canDelete ?? true;
  const canRestore = config.canRestore ?? canDelete;
  const canPurge = config.canPurge ?? canDelete;

  const pagination = usePagination(rows, {
    resetKey: `${config.endpoint}|${tab}|${search}|${statusTabs}`,
  });

  const context = useMemo<ResourceContext>(
    () => ({
      t,
      lang,
      refLabel: (source, value) => {
        if (value === null || value === undefined || value === '') return '—';
        const option = references[source]?.find(
          (candidate) => String(candidate.value) === String(value),
        );
        return option?.label ?? String(value);
      },
    }),
    [lang, references, t],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadReferences() {
      if (!config.references?.length) return;

      const entries = await Promise.all(
        config.references.map(async (source) => {
          try {
            const response = await api.get<ListResponse<AdminRow>>(source.endpoint);
            return [
              source.key,
              (response.data ?? []).map((row) => ({
                value: row.id as number,
                label: source.label(row),
              })),
            ] as const;
          } catch {
            return [source.key, []] as const;
          }
        }),
      );

      if (!cancelled) {
        setReferences(Object.fromEntries(entries));
      }
    }

    void loadReferences();
    return () => {
      cancelled = true;
    };
  }, [config.references]);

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

    const status = statusTabs ? tab : config.defaultStatus ?? 'all';
    const params = new URLSearchParams({
      limit: '200',
      status,
    });
    if (search) params.set('search', search);

    try {
      const response = await api.get<ListResponse<AdminRow>>(
        `${config.endpoint}?${params.toString()}`,
      );
      setRows(response.data ?? []);
      setMeta(response.meta ?? {});
    } catch {
      setRows([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [config.defaultStatus, config.endpoint, search, statusTabs, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  function startCreate() {
    const initial = emptyValues(config.fields);
    setValues(initial);
    setFieldErrors({});
    setForm({ mode: 'create', row: null });
  }

  function startEdit(row: AdminRow) {
    setValues(rowValues(config, row));
    setFieldErrors({});
    setForm({ mode: 'edit', row });
  }

  function closeForm() {
    if (saving) return;
    setForm(null);
    setFieldErrors({});
  }

  function setValue(key: string, value: string) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: '' }));
  }

  function validate(mode: FormMode): boolean {
    const errors: Record<string, string> = {};

    for (const field of config.fields) {
      const rawValue = values[field.key] ?? '';
      const value = field.type === 'password' ? rawValue : rawValue.trim();
      const required = field.required || (mode === 'create' && field.requiredOnCreate);

      if (required && !value) {
        errors[field.key] = t('admin.form.required');
        continue;
      }

      if (!value) continue;

      if (field.type === 'email' && !EMAIL_RE.test(value)) {
        errors[field.key] = t('admin.form.email_invalid');
      }
      if (field.type === 'tel' && !PHONE_RE.test(value)) {
        errors[field.key] = t('admin.form.phone_invalid');
      }
      if (field.type === 'url') {
        try {
          const url = new URL(value);
          if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            errors[field.key] = t('admin.form.url_invalid');
          }
        } catch {
          errors[field.key] = t('admin.form.url_invalid');
        }
      }
      if (field.maxLength && value.length > field.maxLength) {
        errors[field.key] = t('admin.form.too_long', { max: field.maxLength });
      }
      if (field.type === 'password' && !PASSWORD_STRONG_RE.test(value)) {
        errors[field.key] = t('admin.form.password_weak');
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function buildPayload(mode: FormMode): Record<string, unknown> {
    if (config.buildPayload) return config.buildPayload(values, mode, context);

    return Object.fromEntries(
      config.fields.map((field) => {
        const stored = values[field.key] ?? '';
        const raw = field.type === 'password' ? stored : stored.trim();
        if (raw === '') return [field.key, null];
        if (field.type === 'number' || field.numeric) return [field.key, Number(raw)];
        return [field.key, raw];
      }),
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || saving || !validate(form.mode)) return;

    const row = form.row;
    const name = row ? config.itemName(row, context) : t('admin.form.new_item');
    const confirmed = await alert.confirm({
      tone: 'question',
      title:
        form.mode === 'create'
          ? t('admin.confirm.create_title', { module: t(config.titleKey) })
          : t('admin.confirm.update_title', { name }),
      text:
        form.mode === 'create'
          ? t('admin.confirm.create_text', { module: t(config.titleKey) })
          : t('admin.confirm.update_text', { name, module: t(config.titleKey) }),
      acceptLabel:
        form.mode === 'create' ? t('admin.actions.create') : t('admin.actions.save_changes'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      const payload = buildPayload(form.mode);
      if (form.mode === 'create') {
        await api.post(config.endpoint, payload);
      } else if (row) {
        await api.put(`${config.endpoint}/${row.uuid}`, payload);
      }

      setSaving(false);
      setForm(null);
      setFieldErrors({});
      await alert.alert({
        tone: 'success',
        title:
          form.mode === 'create'
            ? t('admin.success.created_title')
            : t('admin.success.updated_title'),
        text:
          form.mode === 'create'
            ? t('admin.success.created_text', { module: t(config.titleKey) })
            : t('admin.success.updated_text', { name }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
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

  async function changeStatus(row: AdminRow, action: 'delete' | 'restore' | 'purge') {
    const name = config.itemName(row, context);
    const isPurge = action === 'purge';
    const confirmed = await alert.confirm({
      tone: isPurge ? 'warning' : 'question',
      title:
        action === 'delete'
          ? t('admin.confirm.delete_title', { name })
          : action === 'restore'
            ? t('admin.confirm.restore_title', { name })
            : t('admin.confirm.purge_title', { name }),
      text:
        action === 'delete'
          ? t('admin.confirm.delete_text', { name, module: t(config.titleKey) })
          : action === 'restore'
            ? t('admin.confirm.restore_text', { name, module: t(config.titleKey) })
            : t('admin.confirm.purge_text', { name, module: t(config.titleKey) }),
      acceptLabel:
        action === 'delete'
          ? t('admin.actions.deactivate')
          : action === 'restore'
            ? t('admin.actions.restore')
            : t('admin.actions.purge'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setRowBusy(row.uuid);
    try {
      if (action === 'delete') {
        await api.delete(`${config.endpoint}/${row.uuid}`);
      } else if (action === 'restore') {
        await api.post(`${config.endpoint}/${row.uuid}/restore`, {});
      } else {
        await api.delete(`${config.endpoint}/${row.uuid}/purge`);
      }

      setRowBusy(null);
      await alert.alert({
        tone: 'success',
        title:
          action === 'delete'
            ? t('admin.success.deactivated_title')
            : action === 'restore'
              ? t('admin.success.restored_title')
              : t('admin.success.purged_title'),
        text:
          action === 'delete'
            ? t('admin.success.deactivated_text', { name })
            : action === 'restore'
              ? t('admin.success.restored_text', { name })
              : t('admin.success.purged_text', { name }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await load();
    } catch (error) {
      setRowBusy(null);
      await alert.alert({
        tone: 'error',
        title: t('admin.errors.title'),
        text: localizedError(error, t),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    }
  }

  function renderCell(row: AdminRow, column: AdminColumn): ReactNode {
    if (column.render) return column.render(row, context);
    if (column.key === 'status') {
      return (
        <span className={`${styles.statusPill} ${row.status ? styles.statusOn : styles.statusOff}`}>
          {statusLabel(t, row.status)}
        </span>
      );
    }
    const value = row[column.key];
    if (value === null || value === undefined || value === '') return '—';
    return String(value);
  }

  function renderDetailValue(item: AdminDetail): string {
    if (!detail) return '—';
    const value = detail.row[item.key];

    if (item.reference) return context.refLabel(item.reference, value);
    if (item.type === 'boolean') return statusLabel(t, value);
    if (item.type === 'date') return displayDate(value, false, item.local, context.lang);
    if (item.type === 'datetime-local') {
      return displayDate(value, true, item.local, context.lang);
    }
    if (value === null || value === undefined || value === '') return '—';
    if (item.translateGroup) {
      const key = `admin.values.${item.translateGroup}.${String(value)}`;
      const translated = t(key);
      return translated === key ? String(value) : translated;
    }
    return String(value);
  }

  const Icon = config.icon;
  const activeCount = meta?.active_count ?? 0;
  const inactiveCount = meta?.inactive_count ?? 0;
  const details = config.details ?? config.fields.map((field) => ({
    key: field.key,
    labelKey: field.labelKey,
    reference: field.reference,
    type: field.type,
  }));

  const detailStatus = detail
    ? config.statusDetail?.(detail.row, context) ?? {
        label: statusLabel(t, detail.row.status),
        tone: detail.row.status ? ('active' as const) : ('inactive' as const),
      }
    : null;

  return (
    <AdminLayout active={config.key}>
      <div className={styles.pageContent}>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.eyebrow}>
              <Icon size={14} />
              {t('admin.shell.module')}
            </span>
            <h1 className={styles.title}>{t(config.titleKey)}</h1>
            <p className={styles.subtitle}>{t(config.subtitleKey)}</p>
          </div>

          {heroActions || canCreate ? (
            <div className={styles.heroActions}>
              {heroActions}
              {canCreate ? (
                <button type="button" className={styles.primaryButton} onClick={startCreate}>
                  <IconUserPlus size={17} />
                  {t('admin.actions.new')}
                </button>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className={styles.panel}>
          <div className={styles.toolbar}>
            {statusTabs ? (
              <div className={styles.tabs} role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'active'}
                  className={tab === 'active' ? styles.tabActive : styles.tabIdle}
                  onClick={() => setTab('active')}
                >
                  {t('admin.tabs.active')}
                  <span className={styles.tabCount}>{activeCount}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'inactive'}
                  className={tab === 'inactive' ? styles.tabActive : styles.tabIdle}
                  onClick={() => setTab('inactive')}
                >
                  {t('admin.tabs.inactive')}
                  <span className={styles.tabCount}>{inactiveCount}</span>
                </button>
              </div>
            ) : (
              <span className={styles.readOnlyChip}>{t('admin.tabs.all_records')}</span>
            )}

            {showSearch ? (
              <label className={styles.searchBox}>
                <IconSearch size={15} />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder={t('admin.search.placeholder', { module: t(config.titleKey) })}
                  aria-label={t('admin.search.label')}
                />
              </label>
            ) : null}
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {config.columns.map((column) => (
                    <th key={column.key} style={column.width ? { width: column.width } : undefined}>
                      {t(column.labelKey)}
                    </th>
                  ))}
                  <th className={styles.actionsHeader}>{t('admin.table.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={config.columns.length + 1} className={styles.stateCell}>
                      <span className={styles.loadingRing} aria-hidden="true" />
                      {t('admin.loading')}
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={config.columns.length + 1} className={styles.stateCell}>
                      <span className={styles.errorText}>{t('admin.errors.load')}</span>
                      <button type="button" className={styles.retryButton} onClick={() => void load()}>
                        {t('admin.actions.retry')}
                      </button>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={config.columns.length + 1} className={styles.stateCell}>
                      <span className={styles.emptyIcon}><Icon size={22} /></span>
                      <strong>{t(config.emptyKey ?? 'admin.empty.title')}</strong>
                      <span className={styles.emptyHint}>{t('admin.empty.hint')}</span>
                    </td>
                  </tr>
                ) : (
                  pagination.pageItems.map((row) => (
                    <tr key={row.uuid} className={rowBusy === row.uuid ? styles.rowBusy : ''}>
                      {config.columns.map((column) => (
                        <td key={column.key}>{renderCell(row, column)}</td>
                      ))}
                      <td>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.iconButton}
                            title={t('admin.actions.view')}
                            aria-label={t('admin.actions.view')}
                            onClick={() => setDetail({ row })}
                          >
                            <IconEye size={15} />
                          </button>

                          {row.status && canEdit ? (
                            <button
                              type="button"
                              className={styles.iconButton}
                              title={t('admin.actions.edit')}
                              aria-label={t('admin.actions.edit')}
                              onClick={() => startEdit(row)}
                            >
                              <IconPencil size={15} />
                            </button>
                          ) : null}

                          {row.status && canDelete ? (
                            <button
                              type="button"
                              className={`${styles.iconButton} ${styles.iconDanger}`}
                              title={t('admin.actions.deactivate')}
                              aria-label={t('admin.actions.deactivate')}
                              disabled={rowBusy === row.uuid}
                              onClick={() => void changeStatus(row, 'delete')}
                            >
                              <IconTrash size={15} />
                            </button>
                          ) : null}

                          {!row.status && canRestore ? (
                            <button
                              type="button"
                              className={`${styles.iconButton} ${styles.iconSuccess}`}
                              title={t('admin.actions.restore')}
                              aria-label={t('admin.actions.restore')}
                              disabled={rowBusy === row.uuid}
                              onClick={() => void changeStatus(row, 'restore')}
                            >
                              <IconPower size={15} />
                            </button>
                          ) : null}

                          {!row.status && canPurge ? (
                            <button
                              type="button"
                              className={`${styles.iconButton} ${styles.iconDanger}`}
                              title={t('admin.actions.purge')}
                              aria-label={t('admin.actions.purge')}
                              disabled={rowBusy === row.uuid}
                              onClick={() => void changeStatus(row, 'purge')}
                            >
                              <IconTrash size={15} />
                            </button>
                          ) : null}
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

      {detail ? (
        <Modal
          title={t('admin.detail.title', { module: t(config.titleKey) })}
          subtitle={config.itemName(detail.row, context)}
          icon={<Icon size={18} />}
          size="lg"
          onClose={() => setDetail(null)}
          footer={(close) => (
            <button type="button" className={styles.secondaryButton} onClick={close}>
              {t('admin.actions.close')}
            </button>
          )}
        >
          <div className={styles.detailGrid}>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>{t('admin.fields.status')}</span>
              <span
                className={`${styles.statusPill} ${
                  detailStatus?.tone === 'danger'
                    ? styles.statusDanger
                    : detailStatus?.tone === 'warning'
                      ? styles.statusWarning
                      : detailStatus?.tone === 'inactive'
                        ? styles.statusOff
                        : styles.statusOn
                }`}
              >
                {detailStatus?.label}
              </span>
            </div>
            {details.map((item) => (
              <div key={item.key} className={styles.detailRow}>
                <span className={styles.detailLabel}>{t(item.labelKey)}</span>
                <span className={styles.detailValue}>{renderDetailValue(item)}</span>
              </div>
            ))}
          </div>
        </Modal>
      ) : null}

      {form ? (
        <Modal
          title={
            form.mode === 'create'
              ? t('admin.form.create_title', { module: t(config.titleKey) })
              : t('admin.form.edit_title', { module: t(config.titleKey) })
          }
          subtitle={
            form.mode === 'create'
              ? t('admin.form.create_subtitle')
              : config.itemName(form.row!, context)
          }
          icon={<Icon size={18} />}
          size="lg"
          onClose={closeForm}
          footer={(close) => (
            <>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={close}
                disabled={saving}
              >
                {t('admin.actions.cancel')}
              </button>
              <button
                type="submit"
                form={formId}
                className={styles.primaryButton}
                disabled={saving}
              >
                {saving ? t('admin.actions.saving') : t('admin.actions.save')}
              </button>
            </>
          )}
        >
          <form id={formId} className={styles.formGrid} onSubmit={(event) => void save(event)}>
            {config.fields.map((field) => {
              const error = fieldErrors[field.key];
              const options = field.reference ? references[field.reference] ?? [] : [];

              return (
                <div
                  key={field.key}
                  className={`${styles.field} ${field.fullWidth ? styles.fieldFull : ''}`}
                >
                  <label className={styles.label} htmlFor={`${formId}-${field.key}`}>
                    {t(field.labelKey)}
                    {field.required || (form.mode === 'create' && field.requiredOnCreate) ? (
                      <span className={styles.requiredMark}>*</span>
                    ) : null}
                  </label>

                  {field.type === 'select' ? (
                    <SearchableSelect
                      id={`${formId}-${field.key}`}
                      className={`${styles.input} ${error ? styles.inputError : ''}`}
                      value={values[field.key] ?? ''}
                      onChange={(value) => setValue(field.key, value)}
                      placeholder={t('admin.form.select_placeholder')}
                      options={[
                        { value: '', label: t('admin.form.select_placeholder') },
                        ...options.map((option) => ({
                          value: String(option.value),
                          label: option.label,
                        })),
                      ]}
                      ariaInvalid={Boolean(error)}
                    />
                  ) : field.type === 'textarea' ? (
                    <textarea
                      id={`${formId}-${field.key}`}
                      className={`${styles.input} ${styles.textarea} ${
                        error ? styles.inputError : ''
                      }`}
                      value={values[field.key] ?? ''}
                      placeholder={field.placeholderKey ? t(field.placeholderKey) : undefined}
                      onChange={(event) => setValue(field.key, event.target.value)}
                      rows={field.rows ?? 3}
                      maxLength={field.maxLength}
                      aria-invalid={Boolean(error)}
                    />
                  ) : field.type === 'date' ? (
                    <DatePicker
                      id={`${formId}-${field.key}`}
                      className={`${styles.input} ${error ? styles.inputError : ''}`}
                      value={values[field.key] ?? ''}
                      onChange={(next) => setValue(field.key, next)}
                      min={field.min !== undefined ? String(field.min) : undefined}
                      max={field.max !== undefined ? String(field.max) : undefined}
                      disabled={saving}
                      ariaInvalid={Boolean(error)}
                      ariaLabel={t(field.labelKey)}
                    />
                  ) : field.type === 'datetime-local' ? (
                    <DateTimePicker
                      id={`${formId}-${field.key}`}
                      className={`${styles.input} ${error ? styles.inputError : ''}`}
                      value={values[field.key] ?? ''}
                      onChange={(next) => setValue(field.key, next)}
                      disabled={saving}
                      ariaInvalid={Boolean(error)}
                      ariaLabel={t(field.labelKey)}
                    />
                  ) : (
                    <input
                      id={`${formId}-${field.key}`}
                      type={field.type}
                      className={`${styles.input} ${error ? styles.inputError : ''}`}
                      value={values[field.key] ?? ''}
                      placeholder={field.placeholderKey ? t(field.placeholderKey) : undefined}
                      onChange={(event) => setValue(field.key, event.target.value)}
                      maxLength={field.maxLength}
                      min={field.min}
                      max={field.max}
                      autoComplete={field.type === 'password' ? 'new-password' : 'off'}
                      aria-invalid={Boolean(error)}
                    />
                  )}

                  {field.helpKey && !error && (!field.helpOnEdit || form.mode === 'edit') ? (
                    <span className={styles.help}>{t(field.helpKey)}</span>
                  ) : null}
                  {error ? <span className={styles.fieldError}>{error}</span> : null}
                </div>
              );
            })}
          </form>
        </Modal>
      ) : null}
    </AdminLayout>
  );
}
