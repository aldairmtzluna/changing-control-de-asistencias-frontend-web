import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Employee } from '../../api/employees';
import { getQrImage, listEmployees } from '../../api/employees';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconDownload,
  IconQr,
  IconSearch,
  IconTrash,
} from '../../components/icons/Icons';
import { Modal } from '../../components/modal/Modal';
import { SearchableSelect } from '../../components/select/SearchableSelect';
import { TablePagination } from '../../components/table/TablePagination';
import { usePagination } from '../../components/table/usePagination';
import { useI18n } from '../../i18n/I18nProvider';
import ui from './EmployeesUi.module.css';
import styles from './QrPrintModal.module.css';

type QrPrintModalProps = {
  onClose: () => void;
};

type PageFormat = 'letter' | 'a4';

const EMPLOYEE_COLLATOR = new Intl.Collator('es-MX', {
  numeric: true,
  sensitivity: 'base',
});

type Rgb = [number, number, number];

const BRAND_STOPS: Rgb[] = [
  [104, 40, 173],
  [138, 43, 226],
  [227, 36, 147],
  [251, 118, 130],
];

function brandColorAt(position: number): Rgb {
  const safe = Math.min(0.9999, Math.max(0, position)) * (BRAND_STOPS.length - 1);
  const index = Math.floor(safe);
  const fraction = safe - index;
  const from = BRAND_STOPS[index];
  const to = BRAND_STOPS[Math.min(index + 1, BRAND_STOPS.length - 1)];
  return [
    Math.round(from[0] + (to[0] - from[0]) * fraction),
    Math.round(from[1] + (to[1] - from[1]) * fraction),
    Math.round(from[2] + (to[2] - from[2]) * fraction),
  ];
}

function employeeName(employee: Employee): string {
  return `${employee.first_name} ${employee.last_name}`.trim();
}

/** Para el PDF: JANNIN LIZETTE → Jannin Lizette. */
function displayEmployeeName(employee: Employee): string {
  return employeeName(employee)
    .toLocaleLowerCase('es-MX')
    .replace(/(^|[\s\-.'’(])(\p{L})/gu, (_match, prefix: string, letter: string) => {
      return `${prefix}${letter.toLocaleUpperCase('es-MX')}`;
    });
}

function formatDateLabel(date: Date): string {
  return [
    String(date.getDate()).padStart(2, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    date.getFullYear(),
  ].join('/');
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('FILE_READER_ERROR'));
    reader.readAsDataURL(blob);
  });
}

async function fetchLogoDataUrl(): Promise<string> {
  const url = new URL('/changing-logo.png', window.location.origin).href;
  const response = await fetch(url);
  if (!response.ok) throw new Error('LOGO_FETCH_FAILED');
  return blobToDataUrl(await response.blob());
}

async function fetchQrImages(
  employees: Employee[],
  onProgress: (done: number, total: number) => void,
): Promise<Record<string, string>> {
  const queue = [...employees];
  const images: Record<string, string> = {};
  let completed = 0;

  const worker = async () => {
    while (queue.length > 0) {
      const employee = queue.shift();
      if (!employee) continue;
      const blob = await getQrImage(employee.uuid, 600);
      images[employee.uuid] = await blobToDataUrl(blob);
      completed += 1;
      onProgress(completed, employees.length);
    }
  };

  const workerCount = Math.min(6, employees.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return images;
}

async function buildQrPdf(
  employees: Employee[],
  qrImages: Record<string, string>,
  logoDataUrl: string,
  format: PageFormat,
) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
    compress: true,
  });

  doc.setProperties({
    title: 'Códigos QR · Control de asistencias',
    subject: 'Códigos QR de empleados',
    creator: 'Changing by Lighting · Control de asistencias',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const columns = 3;
  const rows = 3;
  const cardWidth = 60;
  const cardHeight = 74;
  const cardsPerPage = columns * rows;
  const contentTop = 19;
  const footerTop = pageHeight - 11;
  const gapX = (pageWidth - margin * 2 - columns * cardWidth) / (columns - 1);
  const availableHeight = footerTop - contentTop;
  const leftoverHeight = Math.max(0, availableHeight - rows * cardHeight);
  // Filas más juntas y un margen inferior más amplio antes del pie de página.
  const rowGap = Math.min(12, Math.max(6, leftoverHeight * 0.27));
  const generatedLabel = formatDateLabel(new Date());
  const logoFormat = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';

  function drawGradientBand(x: number, y: number, width: number, height: number) {
    const steps = 140;
    for (let index = 0; index < steps; index += 1) {
      const [red, green, blue] = brandColorAt(index / (steps - 1));
      doc.setFillColor(red, green, blue);
      doc.rect(x + (width * index) / steps, y, width / steps + 0.08, height, 'F');
    }
  }

  function drawBrandWord(value: string, x: number, baseline: number, size: number) {
    const characters = [...value];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    let cursor = x;
    characters.forEach((character, index) => {
      const [red, green, blue] = brandColorAt(
        index / Math.max(1, characters.length - 1),
      );
      doc.setTextColor(red, green, blue);
      doc.text(character, cursor, baseline);
      cursor += doc.getTextWidth(character) + 0.55;
    });
  }

  function drawHeader() {
    drawGradientBand(margin, 4, pageWidth - margin * 2, 0.9);

    let logoWidth = 7.5;
    try {
      const properties = doc.getImageProperties(logoDataUrl);
      logoWidth = Math.min(11, 7.5 * (properties.width / properties.height));
      doc.addImage(logoDataUrl, logoFormat, margin, 5.9, logoWidth, 7.5);
    } catch {
      drawBrandWord('C', margin, 12, 18);
    }

    const brandX = margin + logoWidth + 3.7;
    drawBrandWord('CHANGING', brandX, 12.2, 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(82, 82, 82);
    doc.text('BY LIGHTING · CONTROL DE ASISTENCIAS', brandX, 14.9);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(104, 40, 173);
    doc.text('CÓDIGOS QR', pageWidth - margin, 9.4, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(135, 135, 135);
    doc.text(generatedLabel, pageWidth - margin, 12.4, { align: 'right' });
  }

  function drawFooter(page: number, totalPages: number) {
    drawGradientBand(margin, footerTop, pageWidth - margin * 2, 0.55);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(112, 112, 112);
    doc.text('CHANGING BY LIGHTING · Control de asistencias', margin, footerTop + 4.4);

    doc.setTextColor(150, 150, 150);
    doc.text(`Generado el ${generatedLabel}`, pageWidth / 2, footerTop + 4.4, {
      align: 'center',
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(104, 40, 173);
    doc.text(`Página ${page} de ${totalPages}`, pageWidth - margin, footerTop + 4.4, {
      align: 'right',
    });
  }

  employees.forEach((employee, index) => {
    if (index > 0 && index % cardsPerPage === 0) doc.addPage();

    const position = index % cardsPerPage;
    const column = position % columns;
    const row = Math.floor(position / columns);
    const x = margin + column * (cardWidth + gapX);
    const y = contentTop + row * (cardHeight + rowGap);
    const centerX = x + cardWidth / 2;

    // Sombra muy discreta + doble línea para marcar el recorte de la tarjeta.
    doc.setFillColor(234, 234, 234);
    doc.setDrawColor(234, 234, 234);
    doc.roundedRect(x + 0.55, y + 0.7, cardWidth, cardHeight, 3, 3, 'F');

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(170, 170, 170);
    doc.setLineWidth(0.22);
    doc.roundedRect(x, y, cardWidth, cardHeight, 3, 3, 'FD');

    doc.setDrawColor(226, 226, 226);
    doc.setLineWidth(0.1);
    doc.roundedRect(x + 0.7, y + 0.7, cardWidth - 1.4, cardHeight - 1.4, 2.5, 2.5, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(78, 78, 78);
    doc.text('CONTROL DE ASISTENCIAS', centerX, y + 7.2, { align: 'center' });

    const qrBoxSize = 48;
    const qrBoxX = x + (cardWidth - qrBoxSize) / 2;
    const qrBoxY = y + 11.2;
    doc.setDrawColor(165, 165, 165);
    doc.setLineWidth(0.16);
    doc.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 2.5, 2.5, 'S');

    const dataUrl = qrImages[employee.uuid];
    if (!dataUrl) throw new Error('QR_IMAGE_MISSING');
    doc.addImage(
      dataUrl,
      'PNG',
      qrBoxX + 3,
      qrBoxY + 3,
      qrBoxSize - 6,
      qrBoxSize - 6,
    );

    const name = displayEmployeeName(employee);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(32, 32, 32);
    let fontSize = 9.8;
    let lines = doc.splitTextToSize(name, cardWidth - 8) as string[];

    while (lines.length > 3 && fontSize > 7) {
      fontSize -= 0.4;
      doc.setFontSize(fontSize);
      lines = doc.splitTextToSize(name, cardWidth - 8) as string[];
    }

    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = `${lines[2].replace(/\s+\S*$/, '')}…`;
    }

    doc.setFontSize(fontSize);
    const lineHeight = fontSize * 0.34;
    const nameTop = y + 64.5;
    lines.forEach((line, lineIndex) => {
      doc.text(line, centerX, nameTop + lineIndex * lineHeight, {
        align: 'center',
      });
    });
  });

  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    drawHeader();
    drawFooter(page, totalPages);
  }

  return doc;
}

function dateStamp(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function QrPrintModal({ onClose }: QrPrintModalProps) {
  const { t } = useI18n();
  const alert = useAlert();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pageFormat, setPageFormat] = useState<PageFormat>('letter');
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);

    try {
      const result = await listEmployees({ status: 'active' });
      setEmployees(
        [...result.employees].sort((a, b) =>
          EMPLOYEE_COLLATOR.compare(a.employee_number ?? '', b.employee_number ?? ''),
        ),
      );
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredEmployees = useMemo(() => {
    const query = normalizeSearch(search);
    if (!query) return employees;

    return employees.filter((employee) => {
      const haystack = normalizeSearch(
        `${employee.employee_number ?? ''} ${employeeName(employee)}`,
      );
      return haystack.includes(query);
    });
  }, [employees, search]);

  const selectedEmployees = useMemo(
    () => employees.filter((employee) => selected.has(employee.uuid)),
    [employees, selected],
  );

  const availablePagination = usePagination(filteredEmployees, {
    resetKey: search,
  });
  const selectedPagination = usePagination(selectedEmployees);

  const allFilteredSelected =
    filteredEmployees.length > 0 &&
    filteredEmployees.every((employee) => selected.has(employee.uuid));

  function toggleEmployee(uuid: string) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  }

  function selectAllFiltered() {
    setSelected((previous) => {
      const next = new Set(previous);
      filteredEmployees.forEach((employee) => next.add(employee.uuid));
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function generatePdf() {
    if (selectedEmployees.length === 0 || generating) return;

    setGenerating(true);
    setProgress({ done: 0, total: selectedEmployees.length });

    try {
      const [qrImages, logoDataUrl] = await Promise.all([
        fetchQrImages(selectedEmployees, (done, total) => {
          setProgress({ done, total });
        }),
        fetchLogoDataUrl(),
      ]);
      const doc = await buildQrPdf(selectedEmployees, qrImages, logoDataUrl, pageFormat);
      doc.save(`codigos_qr_${dateStamp()}.pdf`);

      await alert.alert({
        tone: 'success',
        title: t('employees.qr_print.success_title'),
        text: t('employees.qr_print.success_text', {
          count: selectedEmployees.length,
        }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      onClose();
    } catch {
      await alert.alert({
        tone: 'error',
        title: t('employees.qr_print.error_title'),
        text: t('employees.qr_print.error_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Modal
      title={t('employees.qr_print.title')}
      subtitle={t('employees.qr_print.subtitle')}
      icon={<IconQr size={19} />}
      size="xl"
      onClose={onClose}
      footer={(close) => (
        <div className={styles.footerBar}>
          <span className={styles.footerStatus}>
            {generating ? (
              <>
                <span className={ui.spinner} aria-hidden="true" />
                {t('employees.qr_print.progress', progress)}
              </>
            ) : (
              t('employees.qr_print.selected_count', {
                count: selectedEmployees.length,
              })
            )}
          </span>
          <div className={styles.footerButtons}>
            <button
              type="button"
              className={ui.buttonGhost}
              onClick={close}
              disabled={generating}
            >
              {t('alert.cancel')}
            </button>
            <button
              type="button"
              className={ui.buttonPrimary}
              onClick={() => void generatePdf()}
              disabled={selectedEmployees.length === 0 || generating}
            >
              <IconDownload size={15} />
              {generating
                ? t('employees.qr_print.generating')
                : t('employees.qr_print.generate')}
            </button>
          </div>
        </div>
      )}
    >
      <div className={styles.layout}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h3>{t('employees.qr_print.available_title')}</h3>
            <span className={styles.countBadge}>{filteredEmployees.length}</span>
          </div>

          <label className={styles.searchBox}>
            <IconSearch size={15} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('employees.qr_print.search_placeholder')}
              aria-label={t('employees.qr_print.search_placeholder')}
              disabled={loading || generating}
            />
          </label>

          <div className={styles.selectionActions}>
            <button
              type="button"
              className={styles.textButton}
              onClick={selectAllFiltered}
              disabled={allFilteredSelected || filteredEmployees.length === 0 || generating}
            >
              {t('employees.qr_print.select_all')}
            </button>
            <button
              type="button"
              className={styles.textButton}
              onClick={clearSelection}
              disabled={selected.size === 0 || generating}
            >
              {t('employees.qr_print.clear_selection')}
            </button>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.checkColumn} aria-label={t('employees.qr_print.select_all')} />
                  <th className={styles.numberColumn}>
                    {t('employees.qr_print.employee_number')}
                  </th>
                  <th>{t('employees.qr_print.employee_name')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={3} className={styles.stateCell}>
                      <span className={ui.spinner} aria-hidden="true" />
                      {t('employees.qr_print.loading')}
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={3} className={styles.stateCell}>
                      <span className={styles.errorText}>
                        {t('employees.qr_print.load_error')}
                      </span>
                      <button
                        type="button"
                        className={styles.textButton}
                        onClick={() => void load()}
                      >
                        {t('employees.qr_print.retry')}
                      </button>
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={3} className={styles.stateCell}>
                      {t('employees.qr_print.empty_available')}
                    </td>
                  </tr>
                ) : (
                  availablePagination.pageItems.map((employee) => {
                    const isSelected = selected.has(employee.uuid);
                    return (
                      <tr
                        key={employee.uuid}
                        className={isSelected ? styles.rowSelected : ''}
                      >
                        <td className={styles.checkColumn}>
                          <input
                            type="checkbox"
                            className={styles.checkbox}
                            checked={isSelected}
                            onChange={() => toggleEmployee(employee.uuid)}
                            aria-label={t('employees.qr_print.select_employee', {
                              name: employeeName(employee),
                            })}
                            disabled={generating}
                          />
                        </td>
                        <td className={styles.numberColumn}>
                          <span className={styles.employeeNumber}>
                            {employee.employee_number ?? '—'}
                          </span>
                        </td>
                        <td>{employeeName(employee)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!loading && !loadError && filteredEmployees.length > 0 ? (
            <TablePagination
              page={availablePagination.page}
              totalPages={availablePagination.totalPages}
              totalItems={availablePagination.totalItems}
              startIndex={availablePagination.startIndex}
              endIndex={availablePagination.endIndex}
              onPageChange={availablePagination.setPage}
            />
          ) : null}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h3>{t('employees.qr_print.selected_title')}</h3>
            <span className={styles.countBadge}>{selectedEmployees.length}</span>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.numberColumn}>
                    {t('employees.qr_print.employee_number')}
                  </th>
                  <th>{t('employees.qr_print.employee_name')}</th>
                  <th className={styles.removeColumn} aria-label={t('employees.qr_print.remove')} />
                </tr>
              </thead>
              <tbody>
                {selectedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={3} className={styles.stateCell}>
                      {t('employees.qr_print.empty_selected')}
                    </td>
                  </tr>
                ) : (
                  selectedPagination.pageItems.map((employee) => (
                    <tr key={employee.uuid}>
                      <td className={styles.numberColumn}>
                        <span className={styles.employeeNumber}>
                          {employee.employee_number ?? '—'}
                        </span>
                      </td>
                      <td>{employeeName(employee)}</td>
                      <td className={styles.removeColumn}>
                        <button
                          type="button"
                          className={styles.removeButton}
                          title={t('employees.qr_print.remove_employee', {
                            name: employeeName(employee),
                          })}
                          aria-label={t('employees.qr_print.remove_employee', {
                            name: employeeName(employee),
                          })}
                          onClick={() => toggleEmployee(employee.uuid)}
                          disabled={generating}
                        >
                          <IconTrash size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {selectedEmployees.length > 0 ? (
            <TablePagination
              page={selectedPagination.page}
              totalPages={selectedPagination.totalPages}
              totalItems={selectedPagination.totalItems}
              startIndex={selectedPagination.startIndex}
              endIndex={selectedPagination.endIndex}
              onPageChange={selectedPagination.setPage}
            />
          ) : null}
        </section>
      </div>

      <div className={styles.optionsRow}>
        <label className={styles.pageSizeLabel}>
          {t('employees.qr_print.page_size')}
          <SearchableSelect
            className={styles.pageSizeSelect}
            value={pageFormat}
            onChange={(value) => setPageFormat(value as PageFormat)}
            options={[
              { value: 'letter', label: t('employees.qr_print.letter') },
              { value: 'a4', label: t('employees.qr_print.a4') },
            ]}
            disabled={generating}
            ariaLabel={t('employees.qr_print.page_size')}
          />
        </label>
        <span className={styles.optionsHint}>
          CONTROL DE ASISTENCIAS · QR · Nombre
        </span>
      </div>
    </Modal>
  );
}
