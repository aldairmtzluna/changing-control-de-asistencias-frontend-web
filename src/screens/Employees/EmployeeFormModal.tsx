/**
 * Alta y edición de empleados.
 *
 * La validación del navegador replica la del backend. Antes de guardar se
 * pide una confirmación explícita, como en cualquier acción que modifica la
 * base de datos.
 *
 * Reglas especiales de los puestos que terminan en "Extra":
 *   - No se crea cuenta de usuario automáticamente.
 *   - No se solicitan RFC, CURP, correo ni teléfono.
 *   - La fecha de ingreso se asigna automáticamente con la fecha en curso.
 * Al elegir cualquier otro puesto, el formulario vuelve a su comportamiento
 * normal en tiempo real. El puesto es el primer campo porque define esas reglas.
 * El número de empleado ya no se captura: lo genera el servidor.
 */
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { createEmployee, updateEmployee } from '../../api/employees';
import type {
  Employee,
  EmployeePayload,
  Position,
} from '../../api/employees';
import { ApiError } from '../../api/client';
import { useAlert } from '../../components/alert/AlertProvider';
import { DatePicker } from '../../components/date/DatePicker';
import { IconUserPlus, IconPencil } from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import type { ModalClose } from '../../components/modal/Modal';
import { SearchableSelect } from '../../components/select/SearchableSelect';
import { useI18n } from '../../i18n/I18nProvider';
import ui from './EmployeesUi.module.css';
import { normalizeCurp } from './employeeUtils';

type FormState = {
  first_name: string;
  last_name: string;
  rfc: string;
  curp: string;
  imss_number: string;
  email: string;
  phone: string;
  position_id: string;
  hire_date: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

type EmployeeFormModalProps = {
  mode: 'create' | 'edit';
  employee?: Employee;
  positions: Position[];
  onClose: () => void;
  onSaved: (employee: Employee) => void;
};

function employeeName(employee?: Employee): string {
  return [employee?.first_name, employee?.last_name].filter(Boolean).join(' ');
}

function normalizePositionName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function positionIsExtra(position?: Position): boolean {
  if (!position) return false;
  const normalized = normalizePositionName(position.name);
  return normalized === 'extra' || normalized.endsWith(' extra');
}

function localTodayKey(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function EmployeeFormModal({
  mode,
  employee,
  positions,
  onClose,
  onSaved,
}: EmployeeFormModalProps) {
  const { t } = useI18n();
  const alert = useAlert();
  const closeRef = useRef<ModalClose>(() => undefined);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const initialPosition = positions.find(
    (position) => String(position.id) === String(employee?.position_id ?? ''),
  );
  const initialExtra = mode === 'edit' && positionIsExtra(initialPosition);

  const [form, setForm] = useState<FormState>({
    first_name: employee?.first_name ?? '',
    last_name: employee?.last_name ?? '',
    rfc: initialExtra ? '' : employee?.rfc ?? '',
    curp: initialExtra ? '' : employee?.curp ?? '',
    imss_number: employee?.imss_number ?? '',
    email: initialExtra ? '' : employee?.email ?? '',
    phone: initialExtra ? '' : employee?.phone ?? '',
    position_id: employee?.position_id ? String(employee.position_id) : '',
    hire_date: initialExtra
      ? employee?.hire_date || localTodayKey()
      : employee?.hire_date ?? '',
  });

  /** Fecha de ingreso previa para restaurarla si se sale de "Extra". */
  const hireDateBeforeExtra = useRef<string | null>(null);

  const selectedPosition = positions.find(
    (position) => String(position.id) === form.position_id,
  );
  const isExtra = positionIsExtra(selectedPosition);

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  function handlePositionChange(value: string) {
    const nextPosition = positions.find((position) => String(position.id) === value);
    const nextIsExtra = positionIsExtra(nextPosition);

    if (nextIsExtra && !isExtra) {
      hireDateBeforeExtra.current = form.hire_date;
      setForm((previous) => ({
        ...previous,
        position_id: value,
        rfc: '',
        curp: '',
        email: '',
        phone: '',
        hire_date: localTodayKey(),
      }));
      setErrors((previous) => ({
        ...previous,
        position_id: undefined,
        rfc: undefined,
        curp: undefined,
        email: undefined,
        phone: undefined,
        hire_date: undefined,
      }));
      return;
    }

    if (!nextIsExtra && isExtra) {
      setForm((previous) => ({
        ...previous,
        position_id: value,
        hire_date: hireDateBeforeExtra.current ?? '',
      }));
      setErrors((previous) => ({ ...previous, position_id: undefined }));
      return;
    }

    setField('position_id', value);
  }

  const name = employeeName(employee) || `${form.first_name} ${form.last_name}`.trim();

  function validate(): boolean {
    const next: FieldErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const phonePattern = /^[+()\d\s.-]{7,30}$/;
    const rfcPattern = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
    // Validación flexible: 18 caracteres alfanuméricos, con Ñ permitida.
    // No se exige la estructura rígida de fecha, sexo y entidad federativa.
    const curpPattern = /^[A-ZÑ0-9]{18}$/;

    if (!form.position_id) next.position_id = t('employees.form.position_required');

    if (form.imss_number.trim().length > 20) {
      next.imss_number = t('employees.form.imss_too_long');
    }

    if (!form.first_name.trim()) next.first_name = t('employees.form.required');
    else if (form.first_name.trim().length > 80) {
      next.first_name = t('employees.form.name_too_long');
    }

    if (!form.last_name.trim()) next.last_name = t('employees.form.required');
    else if (form.last_name.trim().length > 80) {
      next.last_name = t('employees.form.name_too_long');
    }

    if (!isExtra) {
      const rfc = form.rfc.trim().toUpperCase();
      if (!rfc && mode === 'create') {
        next.rfc = t('employees.form.rfc_required');
      } else if (rfc && !rfcPattern.test(rfc)) {
        next.rfc = t('employees.form.rfc_invalid');
      }

      const curp = normalizeCurp(form.curp);
      if (!curp && mode === 'create') {
        next.curp = t('employees.form.curp_required');
      } else if (curp && !curpPattern.test(curp)) {
        next.curp = t('employees.form.curp_invalid');
      }

      const email = form.email.trim();
      if (email && !emailPattern.test(email)) {
        next.email = t('employees.form.email_invalid');
      }

      const phone = form.phone.trim();
      if (phone && !phonePattern.test(phone)) {
        next.phone = t('employees.form.phone_invalid');
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function apiErrorMessage(error: unknown): string {
    if (!(error instanceof ApiError)) return t('employees.errors.text');

    switch (error.code) {
      case 'DUPLICATE_EMPLOYEE_NUMBER':
        return t('employees.errors.employee_number_duplicate');
      case 'POSITION_NOT_FOUND':
        return t('employees.errors.position_not_found');
      case 'EMPLOYEE_INACTIVE':
        return t('employees.errors.inactive');
      default:
        return error.message || t('employees.errors.text');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !validate()) return;

    const confirmed = await alert.confirm({
      tone: 'question',
      title:
        mode === 'create'
          ? t('employees.confirm.create_title')
          : t('employees.confirm.update_title'),
      text:
        mode === 'create'
          ? t('employees.confirm.create_text', { name })
          : t('employees.confirm.update_text', { name }),
      acceptLabel:
        mode === 'create'
          ? t('employees.confirm.create_accept')
          : t('employees.confirm.update_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    const today = localTodayKey();
    const extraHireDate =
      mode === 'create' ? today : form.hire_date || today;

    const payload: EmployeePayload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      rfc: isExtra ? null : form.rfc.trim().toUpperCase() || null,
      curp: isExtra ? null : normalizeCurp(form.curp) || null,
      imss_number: form.imss_number.trim() || null,
      email: isExtra ? null : form.email.trim().toLowerCase() || null,
      phone: isExtra ? null : form.phone.trim() || null,
      position_id: Number(form.position_id),
      hire_date: isExtra ? extraHireDate : form.hire_date || null,
      photo_url: employee?.photo_url ?? null,
    };

    setSaving(true);
    try {
      const saved =
        mode === 'create'
          ? await createEmployee(payload)
          : await updateEmployee(employee!.uuid, payload);

      await alert.alert({
        tone: 'success',
        title:
          mode === 'create'
            ? t('employees.success.created_title')
            : t('employees.success.updated_title'),
        text:
          mode === 'create'
            ? t('employees.success.created_text', {
                name: `${saved.first_name} ${saved.last_name}`,
              })
            : t('employees.success.updated_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });

      onSaved(saved);
      closeRef.current();
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('employees.errors.title'),
        text: apiErrorMessage(error),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={mode === 'create' ? t('employees.form.create_title') : t('employees.form.edit_title')}
      subtitle={
        mode === 'create'
          ? t('employees.form.create_subtitle')
          : t('employees.form.edit_subtitle', { name })
      }
      icon={mode === 'create' ? <IconUserPlus size={19} /> : <IconPencil size={18} />}
      size="lg"
      onClose={onClose}
      footer={(close) => {
        closeRef.current = close;
        return (
          <>
            <button
              type="button"
              className={ui.buttonGhost}
              onClick={close}
              disabled={saving}
            >
              {t('employees.form.cancel')}
            </button>
            <button
              type="submit"
              form="employee-form"
              className={ui.buttonPrimary}
              disabled={saving}
            >
              {saving ? t('employees.form.saving') : t('employees.form.save')}
            </button>
          </>
        );
      }}
    >
      <form id="employee-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        <div className={ui.formGrid}>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="employee-position">
              {t('employees.form.position')}
            </label>
            <SearchableSelect
              id="employee-position"
              className={`${ui.input} ${errors.position_id ? ui.inputError : ''}`}
              value={form.position_id}
              onChange={handlePositionChange}
              placeholder={t('employees.form.position_placeholder')}
              options={[
                { value: '', label: t('employees.form.position_placeholder') },
                ...positions.map((position) => ({
                  value: String(position.id),
                  label: position.name,
                })),
              ]}
              ariaInvalid={Boolean(errors.position_id)}
            />
            {errors.position_id ? (
              <span className={ui.fieldError}>{errors.position_id}</span>
            ) : null}
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="employee-first-name">
              {t('employees.form.first_name')}
            </label>
            <input
              id="employee-first-name"
              className={`${ui.input} ${errors.first_name ? ui.inputError : ''}`}
              value={form.first_name}
              onChange={(event) => setField('first_name', event.target.value)}
              maxLength={80}
              autoComplete="given-name"
              aria-invalid={Boolean(errors.first_name)}
            />
            {errors.first_name ? (
              <span className={ui.fieldError}>{errors.first_name}</span>
            ) : null}
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="employee-last-name">
              {t('employees.form.last_name')}
            </label>
            <input
              id="employee-last-name"
              className={`${ui.input} ${errors.last_name ? ui.inputError : ''}`}
              value={form.last_name}
              onChange={(event) => setField('last_name', event.target.value)}
              maxLength={80}
              autoComplete="family-name"
              aria-invalid={Boolean(errors.last_name)}
            />
            {errors.last_name ? (
              <span className={ui.fieldError}>{errors.last_name}</span>
            ) : null}
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="employee-imss">
              {t('employees.form.imss')}
            </label>
            <input
              id="employee-imss"
              className={`${ui.input} ${errors.imss_number ? ui.inputError : ''}`}
              value={form.imss_number}
              placeholder={t('employees.form.imss_placeholder')}
              onChange={(event) => setField('imss_number', event.target.value)}
              maxLength={20}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={Boolean(errors.imss_number)}
            />
            {errors.imss_number ? (
              <span className={ui.fieldError}>{errors.imss_number}</span>
            ) : null}
          </div>

          {!isExtra ? (
            <>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="employee-rfc">
                  {t('employees.form.rfc')}
                </label>
                <input
                  id="employee-rfc"
                  className={`${ui.input} ${errors.rfc ? ui.inputError : ''}`}
                  value={form.rfc}
                  placeholder={t('employees.form.rfc_placeholder')}
                  onChange={(event) => setField('rfc', event.target.value.toUpperCase())}
                  maxLength={13}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.rfc)}
                />
                {errors.rfc ? <span className={ui.fieldError}>{errors.rfc}</span> : null}
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="employee-curp">
                  {t('employees.form.curp')}
                </label>
                <input
                  id="employee-curp"
                  className={`${ui.input} ${errors.curp ? ui.inputError : ''}`}
                  value={form.curp}
                  placeholder={t('employees.form.curp_placeholder')}
                  onChange={(event) => setField('curp', event.target.value.toUpperCase())}
                  maxLength={18}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.curp)}
                />
                {errors.curp ? <span className={ui.fieldError}>{errors.curp}</span> : null}
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="employee-email">
                  {t('employees.form.email')}
                </label>
                <input
                  id="employee-email"
                  type="email"
                  className={`${ui.input} ${errors.email ? ui.inputError : ''}`}
                  value={form.email}
                  onChange={(event) => setField('email', event.target.value)}
                  maxLength={160}
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                />
                {errors.email ? <span className={ui.fieldError}>{errors.email}</span> : null}
              </div>

              <div className={ui.field}>
                <label className={ui.label} htmlFor="employee-phone">
                  {t('employees.form.phone')}
                </label>
                <input
                  id="employee-phone"
                  type="tel"
                  className={`${ui.input} ${errors.phone ? ui.inputError : ''}`}
                  value={form.phone}
                  onChange={(event) => setField('phone', event.target.value)}
                  maxLength={30}
                  autoComplete="tel"
                  aria-invalid={Boolean(errors.phone)}
                />
                {errors.phone ? <span className={ui.fieldError}>{errors.phone}</span> : null}
              </div>
            </>
          ) : null}

          {isExtra ? (
            <div className={`${ui.field} ${ui.formFull}`}>
              <span className={ui.helper}>{t('employees.form.extra_note')}</span>
            </div>
          ) : mode === 'create' ? (
            <div className={`${ui.field} ${ui.formFull}`}>
              <span className={ui.helper}>{t('employees.form.user_auto_help')}</span>
            </div>
          ) : null}

          <div className={`${ui.field} ${ui.formFull}`}>
            <label className={ui.label} htmlFor="employee-hire-date">
              {isExtra ? t('employees.form.hire_date_auto') : t('employees.form.hire_date')}
            </label>
            <DatePicker
              id="employee-hire-date"
              className={ui.input}
              value={form.hire_date}
              onChange={(next) => setField('hire_date', next)}
              disabled={isExtra}
              placeholder={t('employees.form.hire_date')}
              ariaLabel={t('employees.form.hire_date')}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
