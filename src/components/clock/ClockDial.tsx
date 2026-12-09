/**
 * Reloj de Changing.
 *
 * No usa un selector nativo ni una librería: es una esfera propia con marcas
 * de 60 minutos, manecillas y edición digital. La hora se puede ajustar de
 * tres maneras:
 *   1. tocando o arrastrando sobre la esfera;
 *   2. escribiendo directamente la hora y los minutos;
 *   3. con las flechas arriba/abajo de cada campo.
 *
 * Cada concepto de horario (entrada, comida, salida) recibe su propio reloj y
 * un acento distinto, pero todos comparten este mismo componente.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { IconChevronDown, IconChevronUp } from '../icons/Icons';
import styles from './ClockDial.module.css';

type ClockAccent = 'entry' | 'lunch' | 'return' | 'exit';

type ClockDialProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  accent?: ClockAccent;
  icon?: ReactNode;
  disabled?: boolean;
  hint?: string;
};

function parseTime(value: string): { hour: number; minute: number } {
  const [h, m] = value.split(':').map(Number);
  return {
    hour: Number.isFinite(h) ? ((h % 24) + 24) % 24 : 0,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
  };
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function formatField(value: number): string {
  return String(value).padStart(2, '0');
}

export function ClockDial({
  label,
  value,
  onChange,
  accent = 'entry',
  icon,
  disabled = false,
  hint,
}: ClockDialProps) {
  const { t } = useI18n();
  const inputId = useId();
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const [dragging, setDragging] = useState(false);
  const [hourDraft, setHourDraft] = useState('00');
  const [minuteDraft, setMinuteDraft] = useState('00');

  const faceRef = useRef<HTMLDivElement>(null);
  const hourFocused = useRef(false);
  const minuteFocused = useRef(false);

  const { hour, minute } = parseTime(value);
  const isPm = hour >= 12;

  // La edición externa (esfera, teclado, flechas o cambio de AM/PM) se refleja
  // en los campos digitales. Si el usuario está escribiendo, no se pisa el
  // texto mientras mantiene el foco.
  useEffect(() => {
    if (!hourFocused.current) setHourDraft(formatField(hour));
  }, [hour]);

  useEffect(() => {
    if (!minuteFocused.current) setMinuteDraft(formatField(minute));
  }, [minute]);

  const angles = useMemo(
    () => ({
      hour: ((hour % 12) + minute / 60) * 30,
      minute: minute * 6,
    }),
    [hour, minute],
  );

  const ticks = useMemo(() => Array.from({ length: 60 }, (_, index) => index), []);

  const updateFromPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled || !faceRef.current) return;

      const rect = faceRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;

      let angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (angle < 0) angle += 360;

      if (mode === 'hour') {
        const clickedHour = Math.round(angle / 30) % 12;
        onChange(formatTime(clickedHour + (isPm ? 12 : 0), minute));
      } else {
        const clickedMinute = Math.round(angle / 6) % 60;
        onChange(formatTime(hour, clickedMinute));
      }
    },
    [disabled, mode, isPm, minute, hour, onChange],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromPointer(event);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromPointer(event);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const setPeriod = (period: 'am' | 'pm') => {
    if (disabled) return;
    const nextPm = period === 'pm';
    if (nextPm === isPm) return;
    onChange(formatTime(hour + (nextPm ? 12 : -12), minute));
  };

  const stepHour = (delta: number) => {
    if (disabled) return;
    const next = (hour + delta + 24) % 24;
    setHourDraft(formatField(next));
    onChange(formatTime(next, minute));
  };

  const stepMinute = (delta: number) => {
    if (disabled) return;
    const next = (minute + delta + 60) % 60;
    setMinuteDraft(formatField(next));
    onChange(formatTime(hour, next));
  };

  const commitHour = () => {
    hourFocused.current = false;
    setHourDraft(formatField(hour));
  };

  const commitMinute = () => {
    minuteFocused.current = false;
    setMinuteDraft(formatField(minute));
  };

  return (
    <div
      className={styles.card}
      data-accent={accent}
      data-disabled={disabled ? 'true' : 'false'}
    >
      <div className={styles.head}>
        <span className={styles.iconWrap} aria-hidden="true">
          {icon}
        </span>
        <div className={styles.headText}>
          <span className={styles.label}>{label}</span>
          {hint ? <span className={styles.hint}>{hint}</span> : null}
        </div>
      </div>

      <div
        ref={faceRef}
        className={`${styles.face} ${mode === 'minute' ? styles.faceMinute : ''} ${
          dragging ? styles.faceDragging : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={mode === 'hour' ? 23 : 59}
        aria-valuenow={mode === 'hour' ? hour : minute}
        aria-valuetext={formatTime(hour, minute)}
        aria-disabled={disabled}
        onKeyDown={(event) => {
          if (disabled) return;
          const delta =
            event.key === 'ArrowUp' || event.key === 'ArrowRight'
              ? 1
              : event.key === 'ArrowDown' || event.key === 'ArrowLeft'
                ? -1
                : 0;
          if (!delta) return;
          event.preventDefault();

          if (mode === 'hour') stepHour(delta);
          else stepMinute(delta);
        }}
      >
        <div className={styles.ticks} aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick}
              className={styles.tickRotator}
              style={{ transform: `rotate(${tick * 6}deg)` }}
            >
              <i className={tick % 5 === 0 ? styles.tickMajor : styles.tickMinor} />
            </span>
          ))}
        </div>

        <div className={styles.innerRing} aria-hidden="true" />

        <div className={styles.numerals} aria-hidden="true">
          <span className={styles.numeral12}>12</span>
          <span className={styles.numeral3}>3</span>
          <span className={styles.numeral6}>6</span>
          <span className={styles.numeral9}>9</span>
        </div>

        <div
          className={styles.hourHand}
          style={{ transform: `translateX(-50%) rotate(${angles.hour}deg)` }}
          aria-hidden="true"
        />
        <div
          className={styles.minuteHand}
          style={{ transform: `translateX(-50%) rotate(${angles.minute}deg)` }}
          aria-hidden="true"
        />
        <div className={styles.pin} aria-hidden="true" />
      </div>

      <div className={styles.controls}>
        <div className={styles.modeSwitch} role="group" aria-label={label}>
          <button
            type="button"
            className={mode === 'hour' ? styles.modeActive : styles.modeIdle}
            onClick={() => setMode('hour')}
            disabled={disabled}
          >
            {t('clock.hour')}
          </button>
          <button
            type="button"
            className={mode === 'minute' ? styles.modeActive : styles.modeIdle}
            onClick={() => setMode('minute')}
            disabled={disabled}
          >
            {t('clock.minute')}
          </button>
        </div>

        <div className={styles.periodSwitch} role="group" aria-label={label}>
          <button
            type="button"
            className={!isPm ? styles.periodActive : styles.periodIdle}
            onClick={() => setPeriod('am')}
            disabled={disabled}
          >
            AM
          </button>
          <button
            type="button"
            className={isPm ? styles.periodActive : styles.periodIdle}
            onClick={() => setPeriod('pm')}
            disabled={disabled}
          >
            PM
          </button>
        </div>
      </div>

      <div className={styles.timeEditor}>
        <div className={styles.timeField}>
          <label className={styles.timeLabel} htmlFor={`${inputId}-hour`}>
            {t('clock.hour')}
          </label>
          <div className={styles.timeInputGroup}>
            <input
              id={`${inputId}-hour`}
              className={styles.timeInput}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              autoComplete="off"
              value={hourDraft}
              disabled={disabled}
              aria-label={`${label}: ${t('clock.hour')}`}
              onFocus={() => {
                hourFocused.current = true;
              }}
              onBlur={commitHour}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
                setHourDraft(digits);
                if (digits === '') return;

                const next = Math.min(23, Number(digits));
                onChange(formatTime(next, minute));
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  stepHour(1);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  stepHour(-1);
                }
              }}
            />
            <div className={styles.spinButtons}>
              <button
                type="button"
                className={styles.spinButton}
                title={t('clock.increase_hour')}
                aria-label={`${label}: ${t('clock.increase_hour')}`}
                onClick={() => stepHour(1)}
                disabled={disabled}
              >
                <IconChevronUp size={9} strokeWidth={2.4} />
              </button>
              <button
                type="button"
                className={styles.spinButton}
                title={t('clock.decrease_hour')}
                aria-label={`${label}: ${t('clock.decrease_hour')}`}
                onClick={() => stepHour(-1)}
                disabled={disabled}
              >
                <IconChevronDown size={9} strokeWidth={2.4} />
              </button>
            </div>
          </div>
        </div>

        <span className={styles.timeColon} aria-hidden="true">
          :
        </span>

        <div className={styles.timeField}>
          <label className={styles.timeLabel} htmlFor={`${inputId}-minute`}>
            {t('clock.minute')}
          </label>
          <div className={styles.timeInputGroup}>
            <input
              id={`${inputId}-minute`}
              className={styles.timeInput}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              autoComplete="off"
              value={minuteDraft}
              disabled={disabled}
              aria-label={`${label}: ${t('clock.minute')}`}
              onFocus={() => {
                minuteFocused.current = true;
              }}
              onBlur={commitMinute}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
                setMinuteDraft(digits);
                if (digits === '') return;

                const next = Math.min(59, Number(digits));
                onChange(formatTime(hour, next));
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  stepMinute(1);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  stepMinute(-1);
                }
              }}
            />
            <div className={styles.spinButtons}>
              <button
                type="button"
                className={styles.spinButton}
                title={t('clock.increase_minute')}
                aria-label={`${label}: ${t('clock.increase_minute')}`}
                onClick={() => stepMinute(1)}
                disabled={disabled}
              >
                <IconChevronUp size={9} strokeWidth={2.4} />
              </button>
              <button
                type="button"
                className={styles.spinButton}
                title={t('clock.decrease_minute')}
                aria-label={`${label}: ${t('clock.decrease_minute')}`}
                onClick={() => stepMinute(-1)}
                disabled={disabled}
              >
                <IconChevronDown size={9} strokeWidth={2.4} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
