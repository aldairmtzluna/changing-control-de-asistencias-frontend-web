import { useMemo, useState } from 'react';

import { ApiError } from '../../api/client';
import { useAdminModules } from '../../auth/AdminModulesProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import {
  IconAlertTriangle,
  IconPower,
  IconShield,
} from '../../components/icons/Icons';
import { useI18n } from '../../i18n/I18nProvider';
import { AdminLayout } from './AdminLayout';
import { ADMIN_NAV_GROUPS, ADMIN_NAV_ITEMS } from './adminNavigation';
import type { AdminNavItem } from './adminNavigation';
import { isControllableModule } from './adminModules';
import styles from './SuperAdminPage.module.css';

export function SuperAdminPage() {
  const { t } = useI18n();
  const alert = useAlert();
  const { isEnabled, setModuleEnabled } = useAdminModules();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const moduleItems = useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => isControllableModule(item.key)),
    [],
  );

  const activeCount = moduleItems.filter((item) => isEnabled(item.key)).length;

  async function handleToggle(item: AdminNavItem) {
    if (busyKey) return;

    const enabled = isEnabled(item.key);
    const moduleName = t(item.labelKey);
    const confirmed = await alert.confirm({
      tone: 'warning',
      title: enabled
        ? t('superadmin.confirm_off_title', { module: moduleName })
        : t('superadmin.confirm_on_title', { module: moduleName }),
      text: enabled
        ? t('superadmin.confirm_off_text')
        : t('superadmin.confirm_on_text'),
      acceptLabel: enabled
        ? t('superadmin.confirm_off_accept')
        : t('superadmin.confirm_on_accept'),
      cancelLabel: t('alert.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    setBusyKey(item.key);
    try {
      await setModuleEnabled(item.key, !enabled);
      await alert.alert({
        tone: 'success',
        title: enabled
          ? t('superadmin.success_off_title')
          : t('superadmin.success_on_title'),
        text: enabled
          ? t('superadmin.success_off_text', { module: moduleName })
          : t('superadmin.success_on_text', { module: moduleName }),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } catch (error) {
      await alert.alert({
        tone: 'error',
        title: t('superadmin.error_title'),
        text:
          error instanceof ApiError
            ? error.message
            : t('superadmin.error_text'),
        acceptLabel: t('alert.accept'),
        autoCloseMs: 0,
      });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <AdminLayout active="superadmin">
      <div className={styles.page}>
        <section className={styles.hero}>
          <div>
            <span className={styles.eyebrow}>
              <IconPower size={14} />
              {t('superadmin.eyebrow')}
            </span>
            <h1 className={styles.title}>{t('superadmin.title')}</h1>
            <p className={styles.subtitle}>{t('superadmin.subtitle')}</p>
          </div>
          <span className={styles.onlyBadge}>
            <IconShield size={14} />
            {t('superadmin.badge')}
          </span>
        </section>

        <section className={styles.warning}>
          <span className={styles.warningIcon} aria-hidden="true">
            <IconAlertTriangle size={19} />
          </span>
          <div>
            <strong>{t('superadmin.warning_title')}</strong>
            <p>{t('superadmin.warning_text')}</p>
          </div>
        </section>

        <section className={styles.summary}>
          <div>
            <span className={styles.summaryEyebrow}>{t('superadmin.eyebrow')}</span>
            <strong className={styles.summaryValue}>
              {t('superadmin.active_count', {
                active: activeCount,
                total: moduleItems.length,
              })}
            </strong>
          </div>
          <span className={styles.alwaysOn}>{t('superadmin.note_always_on')}</span>
        </section>

        <div className={styles.groups}>
          {ADMIN_NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => isControllableModule(item.key));
            if (items.length === 0) return null;

            return (
              <section key={group.key} className={styles.group}>
                <div className={styles.groupHead}>
                  <h2>{t(group.labelKey)}</h2>
                  <span className={styles.groupLine} aria-hidden="true" />
                </div>

                <div className={styles.moduleGrid}>
                  {items.map((item) => {
                    const enabled = isEnabled(item.key);
                    const Icon = item.icon;
                    const saving = busyKey === item.key;

                    return (
                      <article
                        key={item.key}
                        className={`${styles.moduleCard} ${
                          enabled ? '' : styles.moduleCardOff
                        }`}
                      >
                        <div className={styles.moduleTop}>
                          <span className={styles.moduleIcon} aria-hidden="true">
                            <Icon size={18} />
                          </span>
                          <div className={styles.moduleText}>
                            <h3>{t(item.labelKey)}</h3>
                            <p>{t(item.descriptionKey)}</p>
                          </div>
                        </div>

                        <div className={styles.moduleFooter}>
                          <span
                            className={`${styles.status} ${
                              enabled ? styles.statusOn : styles.statusOff
                            }`}
                          >
                            <span className={styles.statusDot} aria-hidden="true" />
                            {enabled
                              ? t('superadmin.status_on')
                              : t('superadmin.status_off')}
                          </span>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={`${
                              enabled
                                ? t('superadmin.turn_off')
                                : t('superadmin.turn_on')
                            }: ${t(item.labelKey)}`}
                            className={`${styles.switch} ${
                              enabled ? styles.switchOn : ''
                            }`}
                            onClick={() => void handleToggle(item)}
                            disabled={busyKey !== null}
                          >
                            <span className={styles.switchThumb} aria-hidden="true" />
                            {saving ? (
                              <span className={styles.switchSpinner} aria-hidden="true" />
                            ) : null}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
