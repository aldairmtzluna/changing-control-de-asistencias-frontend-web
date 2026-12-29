import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError, api } from '../../api/client';
import { useSession } from '../../auth/SessionProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import { ThemeSwitch } from '../../components/theme/ThemeSwitch';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './Login.module.css';

/**
 * Cómo se traduce cada código de error del backend a una alerta.
 *
 * El texto de la alerta no es el mismo que el del campo: bajo el input basta
 * "este campo es obligatorio", mientras que la alerta explica qué pasó y qué
 * hacer. Ambos salen de los archivos de idioma.
 */
const ALERT_BY_CODE: Record<string, { title: string; text: string; tone: 'error' | 'warning' }> = {
  BOTH_REQUIRED: {
    title: 'login.alerts.both_missing_title',
    text: 'login.alerts.both_missing_text',
    tone: 'warning',
  },
  EMAIL_NOT_FOUND: {
    title: 'login.alerts.email_incorrect_title',
    text: 'login.alerts.email_incorrect_text',
    tone: 'error',
  },
  PASSWORD_INCORRECT: {
    title: 'login.alerts.password_incorrect_title',
    text: 'login.alerts.password_incorrect_text',
    tone: 'error',
  },
  CREDENTIALS_INVALID: {
    title: 'login.alerts.credentials_invalid_title',
    text: 'login.alerts.credentials_invalid_text',
    tone: 'error',
  },
  USER_INACTIVE: {
    title: 'login.alerts.inactive_title',
    text: 'login.alerts.inactive_text',
    tone: 'warning',
  },
  NETWORK: {
    title: 'login.alerts.network_title',
    text: 'login.alerts.network_text',
    tone: 'warning',
  },
  TIMEOUT: {
    title: 'login.alerts.network_title',
    text: 'login.alerts.network_text',
    tone: 'warning',
  },
};

type FieldErrors = {
  identifier?: string;
  password?: string;
};

export function Login() {
  const { t, lang, setLang } = useI18n();
  const { login } = useSession();
  const alert = useAlert();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [stats, setStats] = useState<{ employees: number; kiosks: number } | null>(null);

  /**
   * Cifras de la pantalla de acceso.
   *
   * Se consultan al abrir, antes de que exista sesión, para que el panel de
   * marca muestre la plantilla real en lugar de un número fijo. Si el servicio
   * no responde, se muestra un guion en vez de una cifra inventada.
   */
  useEffect(() => {
    let active = true;

    api
      .get<{ ok: true; data: { employees: number; kiosks: number } }>('/api/stats-public')
      .then((res) => {
        if (active) setStats(res.data);
      })
      .catch(() => {
        // Sin datos: la pantalla sigue siendo utilizable.
      });

    return () => {
      active = false;
    };
  }, []);


  /**
   * Valida antes de enviar.
   *
   * - Si falta un solo campo, el aviso va debajo de ese input, sin alerta.
   * - Si faltan ambos, se muestra la alerta de "faltan datos".
   */
  const validate = useCallback(async (): Promise<boolean> => {
    const missingIdentifier = identifier.trim() === '';
    const missingPassword = password === '';

    if (missingIdentifier && missingPassword) {
      setFieldErrors({
        identifier: t('login.required_field'),
        password: t('login.required_field'),
      });
      await alert.alert({
        tone: 'warning',
        title: t('login.alerts.both_missing_title'),
        text: t('login.alerts.both_missing_text'),
        acceptLabel: t('alert.accept'),
      });
      return false;
    }

    const errors: FieldErrors = {};
    if (missingIdentifier) errors.identifier = t('login.required_field');
    if (missingPassword) errors.password = t('login.required_field');

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return false;
    }

    setFieldErrors({});
    return true;
  }, [identifier, password, t, alert]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const ok = await validate();
    if (!ok) return;

    setSubmitting(true);
    try {
      const sessionUser = await login(identifier.trim(), password);
      const mustChange = Boolean(
        sessionUser.must_change_password || sessionUser.password_expired,
      );

      await alert.alert({
        tone: 'success',
        title: t('login.alerts.success_title'),
        text: mustChange
          ? t('changePassword.login_notice')
          : t('login.alerts.success_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 1800,
      });

      navigate(mustChange ? '/change-password' : '/home', { replace: true });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'UNKNOWN';
      const mapped = ALERT_BY_CODE[code];

      // Los errores de campo también se marcan bajo su input.
      if (code === 'EMAIL_NOT_FOUND' || code === 'EMAIL_INVALID_FORMAT') {
        setFieldErrors({ identifier: t('login.errors.identifier_not_found') });
      } else if (code === 'PASSWORD_INCORRECT') {
        setFieldErrors({ password: t('login.errors.password_incorrect') });
      }

      await alert.alert({
        tone: mapped?.tone ?? 'error',
        title: t(mapped?.title ?? 'login.alerts.error_generic_title'),
        text: t(mapped?.text ?? 'login.alerts.error_generic_text'),
        acceptLabel: t('alert.accept'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      {/* Fondo: halos de marca */}
      <div className={styles.aurora} aria-hidden="true">
        <div className={styles.auroraPurple} />
        <div className={styles.auroraPink} />
        <div className={styles.grid} />
      </div>

      <div className={styles.shell}>
        {/* Panel de marca */}
        <aside className={styles.brandPanel}>
          <div className={styles.brandTop}>
            <img src="/changing-logo.png" alt="Changing" className={styles.logo} />
            <div>
              <div className={styles.wordmark}>CHANGING</div>
              <div className={styles.wordmarkSub}>{t('app.tagline')}</div>
            </div>
          </div>

          <div className={styles.brandBody}>
            <h1 className={styles.brandHeadline}>
              Toda la jornada,
              <br />
              <span className={styles.brandAccent}>en un solo punto.</span>
            </h1>
            <p className={styles.brandText}>
              Asistencias, horarios y personal en un mismo lugar. Visible desde
              la computadora de Recursos Humanos o desde el celular del supervisor.
            </p>
          </div>

          <div className={styles.brandFooter}>
            <div className={styles.stat}>
              <span className={styles.statValue}>
                {stats ? stats.employees : '—'}
              </span>
              <span className={styles.statLabel}>Empleados</span>
            </div>
            <div className={styles.statSep} />
            <div className={styles.stat}>
              <span className={styles.statValue}>
                {stats ? stats.kiosks : '—'}
              </span>
              <span className={styles.statLabel}>
                {stats && stats.kiosks === 1 ? 'Kiosco en línea' : 'Kioscos en línea'}
              </span>
            </div>
            <div className={styles.statSep} />
            <div className={styles.stat}>
              <span className={styles.statValue}>24/7</span>
              <span className={styles.statLabel}>Disponible</span>
            </div>
          </div>
        </aside>

        {/* Formulario */}
        <section className={styles.formPanel}>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <header className={styles.formHeader}>
              <h2 className={styles.formTitle}>{t('login.title')}</h2>
              <p className={styles.formSubtitle}>{t('login.subtitle')}</p>
            </header>

            <div className={styles.field}>
              <label htmlFor="identifier" className={styles.label}>
                {t('login.identifier_label')}
              </label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t('login.identifier_placeholder')}
                className={`${styles.input} ${fieldErrors.identifier ? styles.inputError : ''}`}
                value={identifier}
                onChange={(event) => {
                  setIdentifier(event.target.value);
                  if (fieldErrors.identifier)
                    setFieldErrors((e) => ({ ...e, identifier: undefined }));
                }}
                aria-invalid={Boolean(fieldErrors.identifier)}
                aria-describedby={fieldErrors.identifier ? 'identifier-error' : undefined}
                disabled={submitting}
              />
              {fieldErrors.identifier ? (
                <p id="identifier-error" className={styles.fieldError} role="alert">
                  {fieldErrors.identifier}
                </p>
              ) : null}
            </div>

            <div className={styles.field}>
              <label htmlFor="password" className={styles.label}>
                {t('login.password_label')}
              </label>
              <div className={styles.passwordWrap}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={t('login.password_placeholder')}
                  className={`${styles.input} ${styles.inputPassword} ${
                    fieldErrors.password ? styles.inputError : ''
                  }`}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (fieldErrors.password)
                      setFieldErrors((e) => ({ ...e, password: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className={styles.togglePassword}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? t('login.hide_password') : t('login.show_password')
                  }
                  tabIndex={-1}
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              {fieldErrors.password ? (
                <p id="password-error" className={styles.fieldError} role="alert">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? (
                <>
                  <span className={styles.spinner} aria-hidden="true" />
                  {t('login.submitting')}
                </>
              ) : (
                t('login.submit')
              )}
            </button>

            <div className={styles.formFooter}>
              <span className={styles.footerNote}>
                Acceso exclusivo para personal autorizado
              </span>
              <div className={styles.footerControls}>
                <ThemeSwitch />
                <div className={styles.langSwitch} role="group" aria-label={t('common.language')}>
                  <button
                    type="button"
                    className={lang === 'es' ? styles.langActive : styles.langIdle}
                    onClick={() => setLang('es')}
                  >
                    ES
                  </button>
                  <button
                    type="button"
                    className={lang === 'en' ? styles.langActive : styles.langIdle}
                    onClick={() => setLang('en')}
                  >
                    EN
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
