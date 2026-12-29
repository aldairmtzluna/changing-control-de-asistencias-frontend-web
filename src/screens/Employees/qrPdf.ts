/**
 * Generador del PDF individual de código QR.
 *
 * Reutiliza exactamente el mismo diseño, tipografía y dimensiones de tarjeta
 * (60 × 74 mm) que el PDF masivo de "Imprimir códigos". La única diferencia es
 * que, al ser un solo empleado, la tarjeta se coloca centrada en la hoja.
 */
import type { jsPDF as JsPdfType } from 'jspdf';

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

export type QrPdfEmployee = {
  uuid: string;
  employee_number: string | null;
  first_name: string;
  last_name: string;
};

export function displayEmployeeName(
  employee: Pick<QrPdfEmployee, 'first_name' | 'last_name'>,
): string {
  return `${employee.first_name} ${employee.last_name}`
    .trim()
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

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('FILE_READER_ERROR'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchLogoDataUrl(): Promise<string> {
  const url = new URL('/changing-logo.png', window.location.origin).href;
  const response = await fetch(url);
  if (!response.ok) throw new Error('LOGO_FETCH_FAILED');
  return blobToDataUrl(await response.blob());
}

export type BuildSingleQrPdfInput = {
  employee: QrPdfEmployee;
  qrDataUrl: string;
  logoDataUrl: string;
  format?: 'letter' | 'a4';
};

export async function buildSingleQrPdf({
  employee,
  qrDataUrl,
  logoDataUrl,
  format = 'letter',
}: BuildSingleQrPdfInput): Promise<JsPdfType> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
    compress: true,
  });

  doc.setProperties({
    title: 'Código QR · Control de asistencias',
    subject: 'Código QR de empleado',
    creator: 'Changing by Lighting · Control de asistencias',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const cardWidth = 60;
  const cardHeight = 74;
  const contentTop = 19;
  const footerTop = pageHeight - 11;
  const generatedLabel = formatDateLabel(new Date());
  const logoFormat = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';

  // Misma tarjeta que el PDF masivo, centrada entre el encabezado y el pie.
  const x = (pageWidth - cardWidth) / 2;
  const y = contentTop + Math.max(0, (footerTop - contentTop - cardHeight) / 2);
  const centerX = x + cardWidth / 2;

  function drawGradientBand(bandX: number, bandY: number, width: number, height: number) {
    const steps = 140;
    for (let index = 0; index < steps; index += 1) {
      const [red, green, blue] = brandColorAt(index / (steps - 1));
      doc.setFillColor(red, green, blue);
      doc.rect(bandX + (width * index) / steps, bandY, width / steps + 0.08, height, 'F');
    }
  }

  function drawBrandWord(value: string, startX: number, baseline: number, size: number) {
    const characters = [...value];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    let cursor = startX;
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
    doc.text('CÓDIGO QR', pageWidth - margin, 9.4, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(135, 135, 135);
    doc.text(generatedLabel, pageWidth - margin, 12.4, { align: 'right' });
  }

  function drawFooter() {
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
    doc.text('Página 1 de 1', pageWidth - margin, footerTop + 4.4, {
      align: 'right',
    });
  }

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

  doc.addImage(
    qrDataUrl,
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

  drawHeader();
  drawFooter();

  return doc;
}
