/**
 * Cambio de contraseña obligatorio / voluntario.
 *
 * Se muestra cuando la cuenta tiene una contraseña temporal (primer acceso),
 * cuando la contraseña cumplió 60 días, o cuando el usuario llega desde el
 * recordatorio de vencimiento.
 */
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { ApiError } from '../../api/client';
import { changePassword } from '../../api/auth';
import { useSession } from '../../auth/SessionProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import { IconCheck, IconLogout, IconShield } from '../../components/icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import styles from './ChangePassword.module.css';

type RuleKey = 'length' | 'lowercase' | 'uppercase' | 'number' | 'special';

function passwordRules(password: string): Record<RuleKey, boolean> {
  return {
    length: password.length >= 8,
    lowercase: /[a-záéíóúüñ]/.test(password),
    uppercase: /[A-ZÁÉÍÓÚÜÑ]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s]/.test(password),
  };
}

function formatDate(value: string | null | undefined, lang: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date);
}

export function ChangePassword() {
  const { t, lang } = useI18n();
  const { user, logout, refresh } = useSession();
  const alert = useAlert();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const forced = Boolean(user?.must_change_password || user?.password_expired);
  const rules = useMemo(() => passwordRules(newPassword), [newPassword]);
  const allRulesOk = Object.values(rules).every(Boolean);

  const subtitle = user?.password_expired
    ? t('changePassword.subtitle_expired')
    : user?.must_change_password
      ? t('changePassword.subtitle_first')
      : t('changePassword.subtitle_optional');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const errors: Record<string, string> = {};
    if (!currentPassword) errors.current = t('changePassword.current_required');
    if (!newPassword) errors.new = t('changePassword.new_required');
    else if (!allRulesOk) errors.new = t('changePassword.policy');
    else if (newPassword === currentPassword) {
      errors.new = t('changePassword.same_as_current');
    }
    if (!confirmPassword) errors.confirm = t('changePassword.confirm_required');
    else if (confirmPassword !== newPassword) {
      errors.confirm = t('changePassword.mismatch');
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      await alert.alert({
        tone: 'success',
        title: t('changePassword.success_title'),
        text: result.message || t('changePassword.success_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
      await refresh();
      navigate('/home', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'PASSWORD_INCORRECT') {
          setFieldErrors({ current: error.message || t('changePassword.current_incorrect') });
        } else if (error.code === 'WEAK_PASSWORD') {
          setFieldErrors({ new: error.message || t('changePassword.policy') });
        } else if (error.code === 'PASSWORD_SAME_AS_CURRENT') {
          setFieldErrors({ new: error.message || t('changePassword.same_as_current') });
        } else {
          await alert.alert({
            tone: 'error',
            title: t('changePassword.error_title'),
            text: error.message || t('changePassword.error_text'),
            acceptLabel: t('alert.accept'),
            autoCloseMs: 0,
          });
        }
      } else {
        await alert.alert({
          tone: 'error',
          title: t('changePassword.error_title'),
          text: t('changePassword.error_text'),
          acceptLabel: t('alert.accept'),
          autoCloseMs: 0,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <main className={styles.page}>
      <div className={styles.aurora} aria-hidden="true">
        <div className={styles.auroraPurple} />
        <div className={styles.auroraPink} />
      </div>

      <section className={styles.card}>
        <div className={styles.brand}>
          <img src="/changing-logo.png" alt="" className={styles.logo} />
          <div>
            <span className={styles.wordmark}>CHANGING</span>
            <span className={styles.tagline}>{t('app.tagline')}</span>
          </div>
        </div>

        <div className={styles.heading}>
          <span className={styles.eyebrow}>
            <IconShield size={14} />
            {forced ? t('changePassword.eyebrow_forced') : t('changePassword.eyebrow')}
          </span>
          <h1 className={styles.title}>
            {forced ? t('changePassword.title_forced') : t('changePassword.title')}
          </h1>
          <p className={styles.subtitle}>{subtitle}</p>
          {user?.password_expires_at ? (
            <p className={styles.expiryNote}>
              {t('changePassword.expires_at', {
                date: formatDate(user.password_expires_at, lang),
              })}
            </p>
          ) : null}
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="current-password">
              {t('changePassword.current')}
            </label>
            <input
              id="current-password"
              type={showPasswords ? 'text' : 'password'}
              className={`${styles.input} ${fieldErrors.current ? styles.inputError : ''}`}
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setFieldErrors((prev) => ({ ...prev, current: '' }));
              }}
              autoComplete="current-password"
              maxLength={128}
              aria-invalid={Boolean(fieldErrors.current)}
            />
            {fieldErrors.current ? (
              <span className={styles.fieldError}>{fieldErrors.current}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="new-password">
              {t('changePassword.new')}
            </label>
            <input
              id="new-password"
              type={showPasswords ? 'text' : 'password'}
              className={`${styles.input} ${fieldErrors.new ? styles.inputError : ''}`}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setFieldErrors((prev) => ({ ...prev, new: '' }));
              }}
              autoComplete="new-password"
              maxLength={128}
              aria-invalid={Boolean(fieldErrors.new)}
            />
            {fieldErrors.new ? (
              <span className={styles.fieldError}>{fieldErrors.new}</span>
            ) : null}
          </div>

          <ul className={styles.rules} aria-label={t('changePassword.policy_title')}>
            {(
              [
                ['length', 'changePassword.rule_length'],
                ['uppercase', 'changePassword.rule_uppercase'],
                ['lowercase', 'changePassword.rule_lowercase'],
                ['number', 'changePassword.rule_number'],
                ['special', 'changePassword.rule_special'],
              ] as Array<[RuleKey, string]>
            ).map(([key, labelKey]) => (
              <li
                key={key}
                className={`${styles.rule} ${rules[key] ? styles.ruleOk : ''}`}
              >
                <span className={styles.ruleMark} aria-hidden="true">
                  {rules[key] ? <IconCheck size={12} /> : null}
                </span>
                {t(labelKey)}
              </li>
            ))}
          </ul>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="confirm-password">
              {t('changePassword.confirm')}
            </label>
            <input
              id="confirm-password"
              type={showPasswords ? 'text' : 'password'}
              className={`${styles.input} ${fieldErrors.confirm ? styles.inputError : ''}`}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setFieldErrors((prev) => ({ ...prev, confirm: '' }));
              }}
              autoComplete="new-password"
              maxLength={128}
              aria-invalid={Boolean(fieldErrors.confirm)}
            />
            {fieldErrors.confirm ? (
              <span className={styles.fieldError}>{fieldErrors.confirm}</span>
            ) : null}
          </div>

          <label className={styles.showToggle}>
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(event) => setShowPasswords(event.target.checked)}
            />
            <span>{t('changePassword.show_password')}</span>
          </label>

          <button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? t('changePassword.submitting') : t('changePassword.submit')}
          </button>
        </form>

        <button type="button" className={styles.logout} onClick={() => void handleLogout()}>
          <IconLogout size={15} />
          {t('home.logout')}
        </button>
      </section>
    </main>
  );
}
