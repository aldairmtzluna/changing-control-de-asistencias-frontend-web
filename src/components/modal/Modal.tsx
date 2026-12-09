/**
 * Modal base de Changing.
 *
 * Comportamiento común a todas las acciones del panel:
 *   - fondo desenfocado
 *   - cierre con la X, con Cancelar, con Escape o haciendo clic fuera
 *   - animación discreta de entrada y salida
 *   - sin cierre automático
 *   - una sola acción abierta; las modales anidadas de la misma acción usan
 *     `nested` para quedar por encima sin cerrar la anterior
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useI18n } from '../../i18n/I18nProvider';
import { IconX } from '../icons/Icons';
import styles from './Modal.module.css';

type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

export type ModalClose = () => void;

type ModalProps = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  size?: ModalSize;
  nested?: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Puede usar `close` para disparar la animación de salida. */
  footer?: (close: ModalClose) => ReactNode;
  headerExtra?: ReactNode;
};

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
  xl: styles.sizeXl,
};

/**
 * Pila de modales abiertas.
 * Escape sólo cierra la superior; así una modal anidada no se lleva consigo
 * a la que la abrió.
 */
const modalStack: string[] = [];

export function Modal({
  title,
  subtitle,
  icon,
  size = 'md',
  nested = false,
  onClose,
  children,
  footer,
  headerExtra,
}: ModalProps) {
  const { t } = useI18n();
  const id = useId();
  const titleId = useId();

  const [visible, setVisible] = useState(false);
  const closingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    modalStack.push(id);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = requestAnimationFrame(() => setVisible(true));
    const focusFrame = requestAnimationFrame(() => {
      const first = dialogRef.current?.querySelector<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
      );
      first?.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(focusFrame);
      const index = modalStack.lastIndexOf(id);
      if (index >= 0) modalStack.splice(index, 1);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      document.body.style.overflow = previousOverflow;
    };
  }, [id]);

  const close = useCallback<ModalClose>(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setVisible(false);
    // Se espera a que termine la transición de salida antes de desmontar.
    timerRef.current = window.setTimeout(() => onClose(), 190);
  }, [onClose]);

  // Escape, trampa de foco y bloqueo del scroll del fondo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTop = modalStack[modalStack.length - 1] === id;

      if (event.key === 'Escape' && isTop) {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current || !isTop) return;

      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [close, id]);

  return createPortal(
    <div
      className={`${styles.backdrop} ${nested ? styles.nested : ''} ${
        visible ? styles.backdropVisible : ''
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${SIZE_CLASS[size]} ${visible ? styles.dialogVisible : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          type="button"
          className={styles.close}
          onClick={close}
          aria-label={t('common.close')}
          title={t('common.close')}
        >
          <IconX size={15} strokeWidth={2} />
        </button>

        <header className={styles.header}>
          {icon ? (
            <div className={styles.iconWrap} aria-hidden="true">
              {icon}
            </div>
          ) : null}
          <div className={styles.headerText}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>
          {headerExtra ? <div className={styles.headerExtra}>{headerExtra}</div> : null}
        </header>

        <div className={styles.body}>{children}</div>

        <footer className={styles.footer}>
          {footer ? (
            footer(close)
          ) : (
            <button type="button" className={styles.defaultButton} onClick={close}>
              {t('common.close')}
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
