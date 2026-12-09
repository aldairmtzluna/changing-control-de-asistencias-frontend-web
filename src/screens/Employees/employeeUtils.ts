/** Utilidades de fecha, estado y etiquetas compartidas por las modales. */
import type { Lang } from '../../i18n/I18nProvider';

export type AttendanceTone = 'ok' | 'warn' | 'danger';

export function localeFor(lang: Lang): string {
  return lang === 'en' ? 'en-US' : 'es-MX';
}

/** Fecha local AAAA-MM-DD sin convertir a UTC. */
export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return localDateKey(date);
}

export function currentMonthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(key: string, months: number): string {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(year, month - 1 + months, 1);
  return currentMonthKey(date);
}

export function monthTitle(month: string, lang: Lang): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 1, 1);
  const value = new Intl.DateTimeFormat(localeFor(lang), {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateOnly(value: string | null | undefined, lang: Lang): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(localeFor(lang), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | null | undefined, lang: Lang): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(localeFor(lang), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function weekdayHeaders(lang: Lang): string[] {
  // El 1 de enero de 2024 fue lunes; se usa como semana de referencia.
  const formatter = new Intl.DateTimeFormat(localeFor(lang), { weekday: 'short' });
  return Array.from({ length: 7 }, (_, index) => {
    const label = formatter.format(new Date(2024, 0, 1 + index)).replace('.', '');
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
}

export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/**
 * Al pegar CURP desde PDFs o sitios web pueden colarse caracteres cirílicos
 * o griegos visualmente idénticos. Se convierten a su equivalente latino.
 */
const CURP_CONFUSABLES: Record<string, string> = {
  'А': 'A',
  'В': 'B',
  'С': 'C',
  'Е': 'E',
  'Н': 'H',
  'К': 'K',
  'М': 'M',
  'О': 'O',
  'Р': 'P',
  'Т': 'T',
  'У': 'Y',
  'Х': 'X',
  'З': '3',
  'І': 'I',
  'Ї': 'I',
  'Ј': 'J',
  'Ԛ': 'Q',
  'Ѵ': 'V',
  'Ԝ': 'W',
  'Α': 'A',
  'Β': 'B',
  'Ε': 'E',
  'Ζ': 'Z',
  'Η': 'H',
  'Ι': 'I',
  'Κ': 'K',
  'Μ': 'M',
  'Ν': 'N',
  'Ο': 'O',
  'Ρ': 'P',
  'Τ': 'T',
  'Υ': 'Y',
  'Χ': 'X',
  'Ϲ': 'C',
};

export function normalizeCurp(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[^\x00-\x7F]/g, (character) => CURP_CONFUSABLES[character] ?? character);
}

export function attendanceTone(checkStatus: string): AttendanceTone {
  if (checkStatus === 'on_time') return 'ok';
  if (checkStatus === 'late') return 'warn';
  return 'danger';
}

export function movementLabel(t: (key: string) => string, movement: string): string {
  const key = `employees.attendance.movement_labels.${movement}`;
  const value = t(key);
  return value === key ? movement : value;
}

export function checkStatusLabel(t: (key: string) => string, status: string): string {
  const key = `employees.attendance.check_status.${status}`;
  const value = t(key);
  return value === key ? status : value;
}

export function originLabel(t: (key: string) => string, origin: string): string {
  const key = `employees.attendance.origin_labels.${origin}`;
  const value = t(key);
  return value === key ? origin : value;
}
