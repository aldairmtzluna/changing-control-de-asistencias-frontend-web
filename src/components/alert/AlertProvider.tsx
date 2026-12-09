/**
 * Sistema de alertas de Changing.
 *
 * Una alerta es una modal centrada con fondo semitransparente que bloquea la
 * pantalla. Tiene logo, texto y de uno a dos botones.
 *
 * Comportamiento:
 *   - se cierra con la "x", con el botón de aceptar/cancelar, con Escape o
 *     haciendo clic fuera de la tarjeta
 *   - se cierra sola a los 8 segundos si nadie interactúa
 *   - el foco queda atrapado dentro mientras está abierta
 *
 * El componente no decide cuándo mostrarse: eso lo hace `AlertProvider`, que
 * expone `alert()` y `confirm()` para que cualquier pantalla los invoque.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import styles from './Alert.module.css';

export type AlertTone = 'info' | 'success' | 'warning' | 'error' | 'question';

export type AlertOptions = {
  /** Tono visual: cambia el ícono y el acento. */
  tone?: AlertTone;
  title: string;
  text?: string;
  /** Etiqueta del botón principal. Por defecto "Aceptar". */
  acceptLabel?: string;
  /** Etiqueta del botón secundario. Si falta, la alerta es de un solo botón. */
  cancelLabel?: string;
  /** Milisegundos antes de cerrarse sola. `0` la deja abierta. */
  autoCloseMs?: number;
};

type AlertRequest = AlertOptions & {
  id: string;
  resolve: (accepted: boolean) => void;
};

type AlertApi = {
  /** Muestra una alerta informativa. Se cierra con aceptar. */
  alert: (options: AlertOptions) => Promise<void>;
  /** Muestra una confirmación. Resuelve `true` si acepta, `false` si cancela. */
  confirm: (options: AlertOptions) => Promise<boolean>;
};

const AlertContext = createContext<AlertApi | null>(null);

/** Íconos por tono, dibujados en SVG para no depender de una fuente de íconos. */
function ToneIcon({ tone }: { tone: AlertTone }) {
  const paths: Record<AlertTone, ReactNode> = {
    success: <path d="M20 6 9 17l-5-5" />,
    error: (
      <>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </>
    ),
    warning: (
      <>
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </>
    ),
    question: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
        <path d="M12 17h.01" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[tone]}
    </svg>
  );
}

/** Una alerta concreta. Se desmonta cuando el usuario la cierra. */
function AlertDialog({
  request,
  onResolve,
}: {
  request: AlertRequest;
  onResolve: (accepted: boolean) => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const textId = useId();

  const [visible, setVisible] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);

  const {
    tone = 'info',
    title,
    text,
    acceptLabel,
    cancelLabel,
    autoCloseMs = 8000,
  } = request;

  const isConfirm = Boolean(cancelLabel);

  // Entrada: se monta con la tarjeta desplazada y el fondo transparente, y en
  // el siguiente cuadro pasa a su posición. Así la transición sí se anima.
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const close = useCallback(
    (accepted: boolean) => {
      setVisible(false);
      // Se espera a que termine la animación de salida antes de desmontar.
      window.setTimeout(() => onResolve(accepted), 180);
    },
    [onResolve],
  );

  // Cierre automático. Un valor de 0 lo desactiva: hay decisiones (cerrar
  // sesión, por ejemplo) que no deben tomarse solas por dejar pasar el tiempo.
  useEffect(() => {
    if (!autoCloseMs || autoCloseMs <= 0) return;
    const id = window.setTimeout(() => close(false), autoCloseMs);
    return () => window.clearTimeout(id);
  }, [autoCloseMs, close]);

  // Escape cierra; el foco entra al botón principal al abrir.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(false);
        return;
      }

      // Atrapa el foco dentro de la tarjeta mientras está abierta.
      if (event.key === 'Tab' && cardRef.current) {
        const focusables = cardRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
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
      }
    };

    document.addEventListener('keydown', onKey);
    acceptRef.current?.focus();

    // Bloquea el desplazamiento del fondo mientras la modal está abierta.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [close]);

  return (
    <div
      className={`${styles.backdrop} ${visible ? styles.backdropVisible : ''}`}
      onMouseDown={(event) => {
        // Sólo cierra si el clic empezó y terminó fuera de la tarjeta. Sin esta
        // comprobación, arrastrar texto desde dentro y soltar fuera la cerraría.
        if (event.target === event.currentTarget) close(false);
      }}
      role="presentation"
    >
      <div
        ref={cardRef}
        className={`${styles.card} ${visible ? styles.cardVisible : ''}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={text ? textId : undefined}
        data-tone={tone}
      >
        <button
          type="button"
          className={styles.close}
          onClick={() => close(false)}
          aria-label={t('alert.close')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        <div className={styles.logoWrap}>
          <img
            src="/changing-logo.png"
            alt=""
            className={styles.logo}
            aria-hidden="true"
          />
        </div>

        <div className={styles.iconWrap} aria-hidden="true">
          <ToneIcon tone={tone} />
        </div>

        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>

        {text ? (
          <p id={textId} className={styles.text}>
            {text}
          </p>
        ) : null}

        <div className={styles.actions}>
          {isConfirm ? (
            <button
              type="button"
              className={styles.buttonGhost}
              onClick={() => close(false)}
            >
              {cancelLabel ?? t('alert.cancel')}
            </button>
          ) : null}

          <button
            ref={acceptRef}
            type="button"
            className={styles.buttonPrimary}
            onClick={() => close(true)}
          >
            {acceptLabel ?? t('alert.accept')}
          </button>
        </div>

        {autoCloseMs ? <div className={styles.timer} aria-hidden="true" /> : null}
      </div>
    </div>
  );
}

/**
 * Proveedor de alertas.
 *
 * Mantiene una sola alerta a la vez: si llega otra mientras hay una abierta,
 * la anterior se resuelve como cancelada. Es lo que se espera en una app
 * donde dos errores seguidos no deben encimarse.
 */
export function AlertProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<AlertRequest | null>(null);

  const open = useCallback(
    (options: AlertOptions): Promise<boolean> => {
      return new Promise((resolve) => {
        setCurrent((previous) => {
          if (previous) previous.resolve(false);
          return {
            ...options,
            id: `alert-${Date.now()}`,
            resolve,
          };
        });
      });
    },
    [],
  );

  const api = useMemo<AlertApi>(
    () => ({
      alert: async (options) => {
        await open(options);
      },
      confirm: (options) => open(options),
    }),
    [open],
  );

  const handleResolve = useCallback((accepted: boolean) => {
    setCurrent((request) => {
      request?.resolve(accepted);
      return null;
    });
  }, []);

  return (
    <AlertContext.Provider value={api}>
      {children}
      {current ? (
        <AlertDialog key={current.id} request={current} onResolve={handleResolve} />
      ) : null}
    </AlertContext.Provider>
  );
}

export function useAlert(): AlertApi {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAlert debe usarse dentro de <AlertProvider>');
  return ctx;
}
