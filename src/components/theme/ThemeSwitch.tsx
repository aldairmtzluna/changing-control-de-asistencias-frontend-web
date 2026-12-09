import { useI18n } from '../../i18n/I18nProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { IconMoon, IconSun } from '../icons/Icons';
import styles from './ThemeSwitch.module.css';

export function ThemeSwitch() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();

  return (
    <div className={styles.switch} role="group" aria-label={t('theme.label')}>
      <button
        type="button"
        className={theme === 'dark' ? styles.active : styles.idle}
        onClick={() => setTheme('dark')}
        title={t('theme.dark')}
        aria-label={t('theme.dark')}
        aria-pressed={theme === 'dark'}
      >
        <IconMoon size={12} />
      </button>
      <button
        type="button"
        className={theme === 'light' ? styles.active : styles.idle}
        onClick={() => setTheme('light')}
        title={t('theme.light')}
        aria-label={t('theme.light')}
        aria-pressed={theme === 'light'}
      >
        <IconSun size={13} />
      </button>
    </div>
  );
}
