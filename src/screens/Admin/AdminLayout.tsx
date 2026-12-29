import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import { useAdminModules } from '../../auth/AdminModulesProvider';
import { useSession } from '../../auth/SessionProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import { IconLogout, IconMenu, IconX } from '../../components/icons/Icons';
import { ThemeSwitch } from '../../components/theme/ThemeSwitch';
import { useI18n } from '../../i18n/I18nProvider';
import { ADMIN_NAV_GROUPS, adminNavItem } from './adminNavigation';
import type { AdminModuleKey } from './adminNavigation';
import styles from './AdminLayout.module.css';

type AdminLayoutProps = {
  active: AdminModuleKey;
  children: ReactNode;
};

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

const SIDEBAR_SCROLL_KEY = 'changing.admin.sidebar.scrollTop';

function readSidebarScroll(): number {
  try {
    const saved = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
    return saved ? Number(saved) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveSidebarScroll(value: number): void {
  try {
    sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(Math.max(0, value)));
  } catch {
    // Sin persistencia: el scroll se reinicia.
  }
}

export function AdminLayout({ active, children }: AdminLayoutProps) {
  const { user, logout } = useSession();
  const { ready: modulesReady, isEnabled, isSuperAdmin } = useAdminModules();
  const { t, lang, setLang } = useI18n();
  const alert = useAlert();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const isEmployee = user?.role.slug === 'employee';

  const current = adminNavItem(active);

  const visibleGroups = ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (isEmployee) return item.key === 'employee-portal';
      if (item.key === 'employee-portal') return isSuperAdmin;
      if (item.key === 'home') return true;
      if (item.key === 'superadmin') return isSuperAdmin;
      if (!modulesReady) return false;
      return isSuperAdmin || isEnabled(item.key);
    }),
  })).filter((group) => group.items.length > 0);

  useEffect(() => {
    setMenuOpen(false);
  }, [active]);

  // La navegación lateral se monta de nuevo en cada módulo. Restaurar el
  // scroll antes del pintado evita el salto visual al cambiar de pantalla.
  useLayoutEffect(() => {
    const element = sidebarRef.current;
    if (!element) return;
    element.scrollTop = readSidebarScroll();
  }, [active]);

  useEffect(() => {
    const element = sidebarRef.current;
    if (!element) return;

    const onScroll = () => saveSidebarScroll(element.scrollTop);
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => element.removeEventListener('scroll', onScroll);
  }, []);

  async function handleLogout() {
    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('logout.confirm_title'),
      text: t('logout.confirm_text'),
      acceptLabel: t('logout.accept'),
      cancelLabel: t('logout.cancel'),
      autoCloseMs: 0,
    });

    if (!confirmed) return;
    await logout();
    navigate('/login', { replace: true });
  }

  const name = user?.full_name ?? '';
  const initials = initialsOf(name);

  return (
    <div className={styles.page}>
      <div className={styles.aurora} aria-hidden="true" />

      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen((value) => !value)}
            title={t('admin.nav.open_menu')}
            aria-label={t('admin.nav.open_menu')}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <IconX size={19} /> : <IconMenu size={19} />}
          </button>

          <button
            type="button"
            className={styles.brand}
            onClick={() => navigate(isEmployee ? '/my-space' : '/home')}
            title={isEmployee ? t('employeePortal.nav_label') : t('admin.nav.dashboard')}
          >
            <img src="/changing-logo.png" alt="" className={styles.logo} />
            <span className={styles.brandText}>
              <span className={styles.wordmark}>CHANGING</span>
              <span className={styles.wordmarkSub}>{t('app.tagline')}</span>
            </span>
          </button>

          <span className={styles.brandDivider} aria-hidden="true" />

          <div className={styles.currentModule}>
            <span className={styles.currentEyebrow}>
              {isEmployee ? t('employeePortal.eyebrow') : t('admin.shell.admin')}
            </span>
            <span className={styles.currentLabel}>
              {isEmployee ? t('employeePortal.nav_label') : t(current.labelKey)}
            </span>
          </div>

          <div className={styles.topbarRight}>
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

            <ThemeSwitch />

            <div className={styles.userChip}>
              <span className={styles.avatar}>{initials || 'CH'}</span>
              <span className={styles.userInfo}>
                <span className={styles.userName}>{name}</span>
                <span className={styles.userRole}>{user?.role.name ?? ''}</span>
              </span>
            </div>

            <button
              type="button"
              className={styles.logout}
              onClick={handleLogout}
              title={t('home.logout')}
            >
              <IconLogout size={16} />
              <span>{t('home.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className={styles.shell}>
        <div
          className={`${styles.sidebarOverlay} ${menuOpen ? styles.sidebarOverlayVisible : ''}`}
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />

        <aside
          ref={sidebarRef}
          className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`}
        >
          <div className={styles.sidebarIntro}>
            <span className={styles.sidebarEyebrow}>
              {isEmployee ? t('employeePortal.eyebrow') : t('admin.shell.workspace')}
            </span>
            <p className={styles.sidebarText}>
              {isEmployee
                ? t('employeePortal.sidebar_text')
                : t('admin.shell.workspace_text')}
            </p>
          </div>

          <nav className={styles.nav} aria-label={t('admin.nav.label')}>
            {visibleGroups.map((group) => (
              <div key={group.key} className={styles.navGroup}>
                <span className={styles.navGroupLabel}>{t(group.labelKey)}</span>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const disabled =
                    item.key !== 'home' &&
                    item.key !== 'superadmin' &&
                    !isEnabled(item.key);

                  return (
                    <NavLink
                      key={item.key}
                      to={item.path}
                      className={({ isActive }) =>
                        `${styles.navItem} ${
                          isActive ? styles.navItemActive : ''
                        } ${disabled ? styles.navItemDisabled : ''}`
                      }
                      onClick={() => {
                        saveSidebarScroll(sidebarRef.current?.scrollTop ?? 0);
                        setMenuOpen(false);
                      }}
                    >
                      <span className={styles.navIcon}>
                        <Icon size={17} />
                      </span>
                      <span className={styles.navItemLabel}>
                        {isEmployee && item.key === 'employee-portal'
                          ? t('employeePortal.nav_label')
                          : t(item.labelKey)}
                      </span>
                      {disabled ? (
                        <span className={styles.navDisabledBadge}>
                          {t('superadmin.status_off')}
                        </span>
                      ) : null}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className={styles.sidebarFooter}>
            <span className={styles.statusDot} aria-hidden="true" />
            <span>{t('admin.shell.connected')}</span>
          </div>
        </aside>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
