import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

import { useI18n } from '../../i18n/I18nProvider';
import { IconCalendar, IconChevronLeft, IconChevronRight } from '../icons/Icons';
import styles from './DatePicker.module.css';

type PickerPosition = {
  top: number;
  left: number;
  width: number;
  above: boolean;
  maxHeight: number;
};

type DatePickerProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  ariaLabel?: string;
  matchTriggerWidth?: boolean;
  placement?: 'auto' | 'below';
};

type MonthPickerProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  ariaLabel?: string;
  matchTriggerWidth?: boolean;
  placement?: 'auto' | 'below';
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayKey(): string {
  return dateKey(new Date());
}

function currentMonthKey(): string {
  return todayKey().slice(0, 7);
}

function parseDateKey(key: string): Date | null {
  const match = key.match(DATE_RE);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  return monthKey(new Date(year, month - 1 + delta, 1));
}

function shiftDay(key: string, delta: number): string {
  const date = parseDateKey(key);
  if (!date) return key;
  date.setDate(date.getDate() + delta);
  return dateKey(date);
}

function daysInMonth(month: string): number {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber, 0).getDate();
}

function localeFor(lang: string): string {
  return lang === 'en' ? 'en-US' : 'es-MX';
}

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase() + value.slice(1);
}

function formatDateLabel(key: string, lang: string): string {
  const date = parseDateKey(key);
  if (!date) return '';
  return new Intl.DateTimeFormat(localeFor(lang), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatMonthLabel(key: string, lang: string): string {
  if (!MONTH_RE.test(key)) return '';
  const [year, month] = key.split('-').map(Number);
  return capitalize(
    new Intl.DateTimeFormat(localeFor(lang), {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month - 1, 1)),
  );
}

function monthTitle(key: string, lang: string): string {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return '';
  return capitalize(
    new Intl.DateTimeFormat(localeFor(lang), {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month - 1, 1)),
  );
}

function weekdayLabels(lang: string): string[] {
  const formatter = new Intl.DateTimeFormat(localeFor(lang), { weekday: 'short' });
  return Array.from({ length: 7 }, (_, index) => {
    const value = formatter.format(new Date(2024, 0, 1 + index)).replace('.', '');
    return capitalize(value);
  });
}

function monthShortLabels(lang: string): string[] {
  const formatter = new Intl.DateTimeFormat(localeFor(lang), { month: 'short' });
  return Array.from({ length: 12 }, (_, index) => {
    const value = formatter.format(new Date(2024, index, 1)).replace('.', '');
    return capitalize(value);
  });
}

function monthCells(month: string): Array<string | null> {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return [];
  const first = new Date(year, monthNumber - 1, 1);
  const leading = (first.getDay() + 6) % 7;
  const total = daysInMonth(month);
  const cells: Array<string | null> = Array.from({ length: leading }, () => null);

  for (let day = 1; day <= total; day += 1) {
    cells.push(`${month}-${pad(day)}`);
  }

  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function outOfBounds(key: string, min?: string, max?: string): boolean {
  return Boolean((min && key < min) || (max && key > max));
}

function usePopoverDismiss(
  open: boolean,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
  popoverRef: React.RefObject<HTMLDivElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      close();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };

    const onScroll = (event: Event) => {
      if (popoverRef.current?.contains(event.target as Node)) return;
      close();
    };

    const onResize = () => close();

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [close, open, popoverRef, triggerRef]);
}

export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled = false,
  className = '',
  placeholder,
  ariaInvalid = false,
  ariaLabel,
  matchTriggerWidth = false,
  placement = 'auto',
}: DatePickerProps) {
  const { t, lang } = useI18n();
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PickerPosition | null>(null);
  const [viewMonth, setViewMonth] = useState(value.slice(0, 7) || currentMonthKey());
  const [focusDate, setFocusDate] = useState(value || todayKey());

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dayRefs = useRef(new Map<string, HTMLButtonElement>());

  const today = todayKey();
  const selected = parseDateKey(value) ? value : '';
  const cells = useMemo(() => monthCells(viewMonth), [viewMonth]);
  const weekdays = useMemo(() => weekdayLabels(lang), [lang]);
  const label = placeholder ?? t('date_picker.select_date');
  const isDayDisabled = (key: string) => outOfBounds(key, min, max);

  const close = () => {
    setOpen(false);
    setPosition(null);
  };

  usePopoverDismiss(open, triggerRef, popoverRef, close);

  useEffect(() => {
    const next = value || todayKey();
    setFocusDate(next);
    if (!open) setViewMonth(next.slice(0, 7));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const target = dayRefs.current.get(focusDate) ?? dayRefs.current.get(selected);
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, focusDate, selected, viewMonth]);

  function updatePosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(
      matchTriggerWidth ? rect.width : 304,
      window.innerWidth - 16,
    );
    const height = 360;
    const spaceBelow = window.innerHeight - rect.bottom;
    const above =
      placement === 'below'
        ? false
        : spaceBelow < height && rect.top > spaceBelow;
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    );
    const top = above ? rect.top - 6 : rect.bottom + 6;
    const maxHeight = Math.max(
      150,
      above ? rect.top - 14 : window.innerHeight - top - 8,
    );

    setPosition({
      top,
      left,
      width,
      above,
      maxHeight,
    });
  }

  function openPopup() {
    if (disabled) return;
    const next = selected || todayKey();
    setViewMonth(next.slice(0, 7));
    setFocusDate(next);
    updatePosition();
    setOpen(true);
  }

  function select(key: string) {
    if (isDayDisabled(key)) return;
    onChange(key);
    close();
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function moveFocus(deltaDays: number) {
    const next = shiftDay(focusDate, deltaDays);
    if (isDayDisabled(next)) return;
    setFocusDate(next);
    setViewMonth(next.slice(0, 7));
  }

  function moveMonth(delta: number) {
    const focus = parseDateKey(focusDate);
    const day = focus ? focus.getDate() : 1;
    const nextMonth = shiftMonth(viewMonth, delta);
    const nextDay = Math.min(day, daysInMonth(nextMonth));
    const next = `${nextMonth}-${pad(nextDay)}`;
    if (isDayDisabled(next)) return;
    setViewMonth(nextMonth);
    setFocusDate(next);
  }

  function handleGridKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveFocus(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveFocus(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-7);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(7);
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      moveMonth(-1);
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      moveMonth(1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(focusDate);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${className}`}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-invalid={ariaInvalid || undefined}
        aria-label={ariaLabel ?? label}
        onClick={() => {
          if (open) close();
          else openPopup();
        }}
      >
        <span className={`${styles.triggerValue} ${selected ? '' : styles.placeholder}`}>
          {selected ? formatDateLabel(selected, lang) : label}
        </span>
        <span className={styles.triggerIcon} aria-hidden="true">
          <IconCalendar size={15} />
        </span>
      </button>

      {open && position
        ? createPortal(
            <div
              ref={popoverRef}
              id={popoverId}
              className={`${styles.popover} ${position.above ? styles.popoverAbove : ''}`}
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: position.maxHeight,
              }}
              role="dialog"
              aria-label={ariaLabel ?? label}
            >
              <div className={styles.calendarHead}>
                <button
                  type="button"
                  className={styles.navButton}
                  title={t('date_picker.previous_month')}
                  aria-label={t('date_picker.previous_month')}
                  onClick={() => setViewMonth((previous) => shiftMonth(previous, -1))}
                >
                  <IconChevronLeft size={16} />
                </button>
                <strong>{monthTitle(viewMonth, lang)}</strong>
                <button
                  type="button"
                  className={styles.navButton}
                  title={t('date_picker.next_month')}
                  aria-label={t('date_picker.next_month')}
                  onClick={() => setViewMonth((previous) => shiftMonth(previous, 1))}
                >
                  <IconChevronRight size={16} />
                </button>
              </div>

              <div className={styles.weekdays} aria-hidden="true">
                {weekdays.map((weekday) => (
                  <span key={weekday}>{weekday}</span>
                ))}
              </div>

              <div className={styles.days} role="grid" onKeyDown={handleGridKeyDown}>
                {cells.map((key, index) =>
                  key ? (
                    <button
                      key={key}
                      ref={(node) => {
                        if (node) dayRefs.current.set(key, node);
                        else dayRefs.current.delete(key);
                      }}
                      type="button"
                      role="gridcell"
                      className={`${styles.day} ${
                        key === selected ? styles.daySelected : ''
                      } ${key === today ? styles.dayToday : ''}`}
                      aria-selected={key === selected}
                      aria-label={formatDateLabel(key, lang)}
                      tabIndex={key === focusDate ? 0 : -1}
                      disabled={isDayDisabled(key)}
                      onClick={() => select(key)}
                    >
                      {Number(key.slice(8))}
                    </button>
                  ) : (
                    <span key={`blank-${index}`} className={styles.blankDay} aria-hidden="true" />
                  ),
                )}
              </div>

              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.footerButton}
                  disabled={isDayDisabled(today)}
                  onClick={() => select(today)}
                >
                  {t('date_picker.today')}
                </button>
                <button
                  type="button"
                  className={styles.footerButton}
                  onClick={() => {
                    onChange('');
                    close();
                    requestAnimationFrame(() => triggerRef.current?.focus());
                  }}
                >
                  {t('date_picker.clear')}
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function MonthPicker({
  id,
  value,
  onChange,
  disabled = false,
  className = '',
  placeholder,
  ariaInvalid = false,
  ariaLabel,
  matchTriggerWidth = false,
  placement = 'auto',
}: MonthPickerProps) {
  const { t, lang } = useI18n();
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PickerPosition | null>(null);
  const [viewYear, setViewYear] = useState(
    MONTH_RE.test(value) ? Number(value.slice(0, 4)) : new Date().getFullYear(),
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const monthButtonRef = useRef<HTMLButtonElement>(null);

  const currentMonth = currentMonthKey();
  const selected = MONTH_RE.test(value) ? value : '';
  const months = useMemo(() => monthShortLabels(lang), [lang]);
  const label = placeholder ?? t('date_picker.select_month');
  const close = () => {
    setOpen(false);
    setPosition(null);
  };

  usePopoverDismiss(open, triggerRef, popoverRef, close);

  useEffect(() => {
    if (!MONTH_RE.test(value)) return;
    setViewYear(Number(value.slice(0, 4)));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => monthButtonRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function updatePosition() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(
      matchTriggerWidth ? rect.width : 286,
      window.innerWidth - 16,
    );
    const height = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const above =
      placement === 'below'
        ? false
        : spaceBelow < height && rect.top > spaceBelow;
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    );
    const top = above ? rect.top - 6 : rect.bottom + 6;
    const maxHeight = Math.max(
      150,
      above ? rect.top - 14 : window.innerHeight - top - 8,
    );

    setPosition({
      top,
      left,
      width,
      above,
      maxHeight,
    });
  }

  function openPopup() {
    if (disabled) return;
    setViewYear(
      MONTH_RE.test(value) ? Number(value.slice(0, 4)) : new Date().getFullYear(),
    );
    updatePosition();
    setOpen(true);
  }

  function select(month: string) {
    onChange(month);
    close();
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${className}`}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-invalid={ariaInvalid || undefined}
        aria-label={ariaLabel ?? label}
        onClick={() => {
          if (open) close();
          else openPopup();
        }}
      >
        <span className={`${styles.triggerValue} ${selected ? '' : styles.placeholder}`}>
          {selected ? formatMonthLabel(selected, lang) : label}
        </span>
        <span className={styles.triggerIcon} aria-hidden="true">
          <IconCalendar size={15} />
        </span>
      </button>

      {open && position
        ? createPortal(
            <div
              ref={popoverRef}
              id={popoverId}
              className={`${styles.popover} ${position.above ? styles.popoverAbove : ''}`}
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: position.maxHeight,
              }}
              role="dialog"
              aria-label={ariaLabel ?? label}
            >
              <div className={styles.calendarHead}>
                <button
                  type="button"
                  className={styles.navButton}
                  title={t('date_picker.previous_year')}
                  aria-label={t('date_picker.previous_year')}
                  onClick={() => setViewYear((previous) => previous - 1)}
                >
                  <IconChevronLeft size={16} />
                </button>
                <strong>{viewYear}</strong>
                <button
                  type="button"
                  className={styles.navButton}
                  title={t('date_picker.next_year')}
                  aria-label={t('date_picker.next_year')}
                  onClick={() => setViewYear((previous) => previous + 1)}
                >
                  <IconChevronRight size={16} />
                </button>
              </div>

              <div className={styles.monthGrid}>
                {months.map((month, index) => {
                  const key = `${viewYear}-${pad(index + 1)}`;
                  return (
                    <button
                      key={key}
                      ref={key === selected ? monthButtonRef : undefined}
                      type="button"
                      className={`${styles.monthButton} ${
                        key === selected ? styles.monthSelected : ''
                      } ${key === currentMonth ? styles.monthCurrent : ''}`}
                      aria-pressed={key === selected}
                      onClick={() => select(key)}
                    >
                      {month}
                    </button>
                  );
                })}
              </div>

              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.footerButton}
                  onClick={() => {
                    setViewYear(Number(currentMonth.slice(0, 4)));
                    select(currentMonth);
                  }}
                >
                  {t('date_picker.current_month')}
                </button>
                <button
                  type="button"
                  className={styles.footerButton}
                  onClick={() => {
                    onChange('');
                    close();
                    requestAnimationFrame(() => triggerRef.current?.focus());
                  }}
                >
                  {t('date_picker.clear')}
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function DateTimePicker({
  id,
  value,
  onChange,
  disabled = false,
  className = '',
  ariaInvalid = false,
  ariaLabel,
}: DatePickerProps) {
  const { t } = useI18n();
  const datePart = DATE_RE.test(value.slice(0, 10)) ? value.slice(0, 10) : '';
  const timePart = /^\d{2}:\d{2}/.test(value.slice(11, 16))
    ? value.slice(11, 16)
    : '';

  function changeDate(nextDate: string) {
    if (!nextDate) {
      onChange('');
      return;
    }
    onChange(`${nextDate}T${timePart || '00:00'}`);
  }

  function changeTime(nextTime: string) {
    if (!datePart) return;
    onChange(`${datePart}T${nextTime || '00:00'}`);
  }

  return (
    <div className={styles.dateTimeRow}>
      <DatePicker
        id={id}
        value={datePart}
        onChange={changeDate}
        disabled={disabled}
        className={className}
        ariaInvalid={ariaInvalid}
        ariaLabel={ariaLabel}
      />
      <input
        type="time"
        className={`${styles.timeNative} ${className}`}
        value={timePart}
        disabled={disabled || !datePart}
        aria-label={ariaLabel ? `${ariaLabel} ${t('date_picker.time')}` : t('date_picker.time')}
        aria-invalid={ariaInvalid || undefined}
        onChange={(event) => changeTime(event.target.value)}
      />
    </div>
  );
}
