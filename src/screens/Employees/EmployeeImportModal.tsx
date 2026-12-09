import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';

import { ApiError } from '../../api/client';
import {
  downloadEmployeeImportTemplate,
  getEmployeeImportTemplateInfo,
  importEmployees,
} from '../../api/employees';
import type {
  EmployeeImportResult,
  EmployeeImportRowError,
  EmployeeImportTemplateInfo,
} from '../../api/employees';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconDownload,
  IconFileSpreadsheet,
  IconTrash,
  IconUpload,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { useI18n } from '../../i18n/I18nProvider';
import ui from './EmployeesUi.module.css';
import styles from './EmployeeImportModal.module.css';

type EmployeeImportModalProps = {
  onClose: () => void;
  onImported: (result: EmployeeImportResult) => void;
};

type ImportErrorState = {
  message: string;
  rows: EmployeeImportRowError[];
} | null;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FALLBACK_TEMPLATE: EmployeeImportTemplateInfo = {
  url: '/api/employees-admin/import/template',
  filename: 'plantilla_importacion_empleados.xlsx',
  max_rows: 500,
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function EmployeeImportModal({ onClose, onImported }: EmployeeImportModalProps) {
  const { t } = useI18n();
  const alert = useAlert();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [template, setTemplate] = useState<EmployeeImportTemplateInfo>(FALLBACK_TEMPLATE);
  const [downloading, setDownloading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importError, setImportError] = useState<ImportErrorState>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getEmployeeImportTemplateInfo()
      .then((info) => {
        if (!cancelled) setTemplate(info);
      })
      .catch(() => {
        // Se conserva el fallback; el botón de descarga sigue disponible.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function clearSelectedFile() {
    setFile(null);
    setLocalError(null);
    setImportError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function selectFile(next: File | null) {
    if (!next) return;

    if (!next.name.toLowerCase().endsWith('.xlsx')) {
      clearSelectedFile();
      setLocalError(t('employees.import.file_type'));
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      clearSelectedFile();
      setLocalError(t('employees.import.file_too_large'));
      return;
    }

    setFile(next);
    setLocalError(null);
    setImportError(null);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  async function handleDownloadTemplate() {
    if (downloading) return;
    setDownloading(true);

    try {
      const blob = await downloadEmployeeImportTemplate(template.url);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = template.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      await alert.alert({
        tone: 'error',
        title: t('employees.import.error_title'),
        text: t('employees.import.template_error'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setDownloading(false);
    }
  }

  async function handleImport() {
    if (saving) return;
    if (!file) {
      setLocalError(t('employees.import.file_required'));
      return;
    }

    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('employees.import.confirm_title', { filename: file.name }),
      text: t('employees.import.confirm_text'),
      acceptLabel: t('employees.import.confirm_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });
    if (!confirmed) return;

    setSaving(true);
    setImportError(null);
    setLocalError(null);

    try {
      const result = await importEmployees(file);
      await alert.alert({
        tone: 'success',
        title: t('employees.import.success_title'),
        text: t('employees.import.success_text', { count: result.imported_count }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      onImported(result);
      onClose();
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      const details = apiError?.details as
        | { rows?: EmployeeImportRowError[]; missing_columns?: string[] }
        | undefined;
      const message =
        apiError?.code === 'NETWORK' || apiError?.code === 'TIMEOUT'
          ? t('employees.import.network')
          : apiError?.message || t('employees.import.error_title');
      const rows = Array.isArray(details?.rows) ? details.rows : [];
      const errorCells = rows.flatMap((row) => row.errors.map((item) => item.cell));
      const firstCell = rows[0]?.errors[0];
      const allSameColumn =
        Boolean(firstCell) &&
        rows.every((row) =>
          row.errors.every((item) => item.column === firstCell.column),
        );
      const cellsPreview =
        errorCells.slice(0, 8).join(', ') +
        (errorCells.length > 8 ? ` (+${errorCells.length - 8})` : '');
      const alertParts = [message];

      if (allSameColumn && firstCell) {
        alertParts.push(
          t('employees.import.same_column', {
            column: firstCell.column,
            field: t(`employees.import.fields.${firstCell.field}`),
          }),
        );
      }
      if (errorCells.length > 0) {
        alertParts.push(t('employees.import.cells_summary', { cells: cellsPreview }));
      }

      setImportError({ message, rows });
      await alert.alert({
        tone: 'error',
        title: t('employees.import.error_title'),
        text: alertParts.join(' '),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setSaving(false);
    }
  }

  const cellErrors = importError
    ? importError.rows.flatMap((row) =>
        row.errors.map((error) => ({ ...error, row: row.row })),
      )
    : [];
  const errorColumns = new Set(cellErrors.map((error) => error.column));
  const sameColumn = errorColumns.size === 1;
  const firstCellError = cellErrors[0];
  const fieldLabel = firstCellError
    ? t(`employees.import.fields.${firstCellError.field}`)
    : '';

  return (
    <Modal
      title={t('employees.import.title')}
      subtitle={t('employees.import.subtitle')}
      icon={<IconUpload size={19} />}
      size="lg"
      onClose={onClose}
      footer={(close) => (
        <>
          <button
            type="button"
            className={ui.buttonGhost}
            onClick={close}
            disabled={saving}
          >
            {t('employees.import.cancel')}
          </button>
          <button
            type="button"
            className={ui.buttonPrimary}
            onClick={() => void handleImport()}
            disabled={saving || !file}
          >
            {saving ? t('employees.import.submitting') : t('employees.import.submit')}
          </button>
        </>
      )}
    >
      <div className={styles.body}>
        <section className={styles.templateCard}>
          <span className={styles.templateIcon} aria-hidden="true">
            <IconFileSpreadsheet size={21} />
          </span>
          <div className={styles.templateText}>
            <h3>{t('employees.import.template_title')}</h3>
            <p>{t('employees.import.template_hint')}</p>
          </div>
          <button
            type="button"
            className={styles.templateButton}
            onClick={() => void handleDownloadTemplate()}
            disabled={downloading}
          >
            <IconDownload size={15} />
            {downloading
              ? t('employees.import.downloading')
              : t('employees.import.download_template')}
          </button>
        </section>

        <label
          className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''} ${
            file ? styles.dropzoneWithFile : ''
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className={styles.fileInput}
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />

          {file ? (
            <span className={styles.selectedFile}>
              <span className={styles.selectedIcon} aria-hidden="true">
                <IconFileSpreadsheet size={22} />
              </span>
              <span className={styles.selectedInfo}>
                <strong>{file.name}</strong>
                <small>{formatFileSize(file.size)}</small>
              </span>
              <button
                type="button"
                className={styles.removeFile}
                title={t('employees.import.remove_file')}
                aria-label={t('employees.import.remove_file')}
                onClick={(event) => {
                  event.preventDefault();
                  clearSelectedFile();
                }}
              >
                <IconTrash size={15} />
              </button>
            </span>
          ) : (
            <>
              <span className={styles.uploadIcon} aria-hidden="true">
                <IconUpload size={24} />
              </span>
              <strong>{t('employees.import.drop_title')}</strong>
              <span className={styles.dropHint}>
                {t('employees.import.drop_hint', { max: template.max_rows })}
              </span>
              <span className={styles.chooseFile}>{t('employees.import.choose_file')}</span>
            </>
          )}
        </label>

        {localError ? <p className={styles.localError}>{localError}</p> : null}

        {importError ? (
          <section className={styles.errorPanel}>
            <strong>{t('employees.import.error_title')}</strong>
            <p>{importError.message}</p>

            {cellErrors.length > 0 ? (
              <>
                <h4>{t('employees.import.rows_title')}</h4>
                {sameColumn && firstCellError ? (
                  <p className={styles.errorSummary}>
                    {t('employees.import.same_column', {
                      column: firstCellError.column,
                      field: fieldLabel,
                    })}
                  </p>
                ) : null}
                <div className={styles.errorTableWrap}>
                  <table className={styles.errorTable}>
                    <thead>
                      <tr>
                        <th>{t('employees.import.table_row')}</th>
                        <th>{t('employees.import.table_cell')}</th>
                        {!sameColumn ? <th>{t('employees.import.table_column')}</th> : null}
                        <th>{t('employees.import.table_error')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cellErrors.map((error, index) => (
                        <tr key={`${error.cell}-${index}`}>
                          <td>{error.row}</td>
                          <td>
                            <span className={styles.cellBadge}>{error.cell}</span>
                          </td>
                          {!sameColumn ? (
                            <td>{t(`employees.import.fields.${error.field}`)}</td>
                          ) : null}
                          <td>{error.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </section>
        ) : null}
      </div>
    </Modal>
  );
}
