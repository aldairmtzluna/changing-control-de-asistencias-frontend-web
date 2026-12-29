/**
 * Panel principal.
 *
 * Por ahora muestra el estado del día con datos reales de la API. Los módulos
 * de empleados, horarios e incidencias llegan en las siguientes entregas; aquí
 * se deja su lugar marcado para que el cliente vea el avance sin confundirlo
 * con algo terminado.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { api } from '../../api/client';
import { useAdminModules } from '../../auth/AdminModulesProvider';
import { useSession } from '../../auth/SessionProvider';
import { useAlert } from '../../components/alert/AlertProvider';
import { TablePagination } from '../../components/table/TablePagination';
import { usePagination } from '../../components/table/usePagination';
import { ThemeSwitch } from '../../components/theme/ThemeSwitch';
import { useI18n } from '../../i18n/I18nProvider';
import { ADMIN_NAV_ITEMS } from '../Admin/adminNavigation';
import { rememberAdminPath } from '../Admin/adminModules';
import styles from './Home.module.css';

type AttendanceRow = {
  uuid: string;
  employee_id: number;
  movement: string;
  check_status: string;
  checked_at: string;
  /** Se rellena al cruzar con el catálogo de empleados. */
  first_name: string;
  last_name: string;
  department_name: string | null;
};

type EmployeeRow = {
  id: number;
  first_name: string;
  last_name: string;
  department_name: string | null;
};

type Counters = {
  employees: number;
  today: number;
  late: number;
  kiosks: number;
};

export function Home() {
  const { user, logout, expiresAt } = useSession();
  const { ready: modulesReady, isEnabled, isSuperAdmin } = useAdminModules();
  const { t, lang, setLang } = useI18n();
  const alert = useAlert();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [counters, setCounters] = useState<Counters>({
    employees: 0,
    today: 0,
    late: 0,
    kiosks: 0,
  });

  const pagination = usePagination(rows);

  useEffect(() => {
    rememberAdminPath('/home');
  }, []);

  const moduleItems = ADMIN_NAV_ITEMS.filter((item) => {
    if (item.key === 'home') return false;
    if (item.key === 'employee-portal') return isSuperAdmin;
    if (item.key === 'superadmin') return isSuperAdmin;
    if (!modulesReady) return false;
    return isSuperAdmin || isEnabled(item.key);
  });

  useEffect(() => {
    let active = true;

    Promise.all([
      // El listado de checadas sólo trae employee_id; el nombre viene del
      // catálogo de empleados, así que se piden ambos y se cruzan aquí.
      api.get<{ ok: true; data: EmployeeRow[]; meta: { total: number } }>(
        '/api/employees?limit=200',
      ),
      api.get<{ ok: true; data: any[] }>('/api/kiosks?limit=50'),
      api.get<{ ok: true; data: AttendanceRow[] }>(
        '/api/attendance_logs?limit=200&sort=id&dir=desc',
      ),
    ])
      .then(([emp, kio, att]) => {
        if (!active) return;

        const employeesById = new Map<number, EmployeeRow>();
        for (const e of emp.data ?? []) employeesById.set(e.id, e);

        // La fecha se calcula en hora local, igual que las checadas del
        // backend. `toISOString()` usaría UTC y cerca de medianoche mostraría
        // el día equivocado.
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
          2,
          '0',
        )}-${String(now.getDate()).padStart(2, '0')}`;

        const todayRows = (att.data ?? []).filter((r) =>
          String(r.checked_at).startsWith(today),
        );

        // Una fila por empleado: la última checada del día.
        const byEmployee = new Map<number, AttendanceRow>();
        for (const row of todayRows) {
          if (byEmployee.has(row.employee_id)) continue;
          const e = employeesById.get(row.employee_id);
          byEmployee.set(row.employee_id, {
            ...row,
            first_name: e?.first_name ?? '—',
            last_name: e?.last_name ?? '',
            department_name: e?.department_name ?? null,
          });
        }

        setRows(Array.from(byEmployee.values()).slice(0, 8));
        setCounters({
          // El total de empleados viene del servicio de conteo, no de contar
          // las filas traídas: la lista está paginada y subestimaría.
          employees: emp.meta?.total ?? 0,
          today: byEmployee.size,
          // Se cuenta por empleado, no por checada: quien llegó tarde tres
          // veces esta semana sigue siendo una persona con retardo hoy.
          late: new Set(
            todayRows.filter((r) => r.check_status === 'late').map((r) => r.employee_id),
          ).size,
          kiosks: (kio.data ?? []).length,
        });
      })
      .catch(() => {
        // Sin datos: la pantalla muestra sus valores en cero.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  /**
   * El número de empleados se pide aparte al servicio de conteo.
   *
   * Es una petición ligera que devuelve un solo número, y se refresca cada
   * minuto para que altas y bajas se reflejen sin recargar la página.
   */
  useEffect(() => {
    let active = true;

    const fetchCount = () => {
      api
        .get<{ ok: true; data: { total: number } }>('/api/stats/employees')
        .then((res) => {
          if (active) {
            setCounters((prev) => ({ ...prev, employees: res.data.total }));
          }
        })
        .catch(() => {
          // Si falla, se conserva el último número conocido.
        });
    };

    fetchCount();
    const timer = window.setInterval(fetchCount, 60_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  /**
   * Cierre de sesión con confirmación.
   *
   * Si el usuario cancela, cierra la alerta o hace clic fuera, la sesión
   * sigue abierta. Sólo el botón de confirmar cierra sesión.
   */
  const handleLogout = async () => {
    const confirmed = await alert.confirm({
      tone: 'question',
      title: t('logout.confirm_title'),
      text: t('logout.confirm_text'),
      acceptLabel: t('logout.accept'),
      cancelLabel: t('logout.cancel'),
      // Sin cierre automático: una decisión sobre la sesión no debe tomarse
      // sola por dejar pasar el tiempo.
      autoCloseMs: 0,
    });

    if (!confirmed) return;

    await logout();
    navigate('/login', { replace: true });
  };

  const greeting = useMemo(
    () => t('home.greeting', { name: user?.first_name ?? '' }),
    [t, user?.first_name],  );

  /**
   * Tiempo restante de sesión, para mostrarlo en el encabezado.
   *
   * Con una sesión de 30 minutos conviene que el usuario sepa cuánto le queda
   * en lugar de que la pantalla se cierre sin aviso a media tarea.
   */
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const sessionLeft = useMemo(() => {
    if (!expiresAt) return null;
    const ms = expiresAt - now;
    if (ms <= 0) return null;

    const mins = Math.floor(ms / 60_000);
    const secs = Math.floor((ms % 60_000) / 1000);

    return mins > 0 ? `${mins} min` : `${secs} s`;
  }, [expiresAt, now]);

  const roleLabel = useMemo(() => {
    const slug = user?.role.slug ?? 'employee';
    return t(`home.role_${slug}`);
  }, [t, user?.role.slug]);

  const initials = useMemo(() => {
    const name = user?.full_name ?? '';
    return name
      .split(' ')
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }, [user?.full_name]);

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.loadingRing} aria-hidden="true" />
        <p className={styles.loadingText}>{t('home.loading')}</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.aurora} aria-hidden="true" />

      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <div className={styles.brand}>
            <img src="/changing-logo.png" alt="" className={styles.logo} />
            <div>
              <div className={styles.wordmark}>CHANGING</div>
              <div className={styles.wordmarkSub}>{t('app.tagline')}</div>
            </div>
          </div>

          <div className={styles.topbarRight}>
            {sessionLeft ? (
              <div className={styles.sessionChip} title={t('session.remaining_label', { time: sessionLeft })}>
                <span className={styles.sessionDot} aria-hidden="true" />
                <span className={styles.sessionTime}>{sessionLeft}</span>
              </div>
            ) : null}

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
              <div className={styles.avatar}>{initials}</div>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{user?.full_name}</span>
                <span className={styles.userRole}>{roleLabel}</span>
              </div>
            </div>

            <button type="button" className={styles.logout} onClick={handleLogout}>
              {t('home.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <div>
            <h1 className={styles.greeting}>{greeting}</h1>
            <p className={styles.subtitle}>{t('home.subtitle')}</p>
          </div>
        </section>

        <section className={styles.cards}>
          <article className={styles.card}>
            <span className={styles.cardLabel}>{t('home.cards.employees')}</span>
            <span className={styles.cardValue}>{counters.employees}</span>
            <div className={styles.cardBar} aria-hidden="true" />
          </article>
          <article className={styles.card}>
            <span className={styles.cardLabel}>{t('home.cards.present')}</span>
            <span className={styles.cardValue}>{counters.today}</span>
            <div className={`${styles.cardBar} ${styles.cardBarSuccess}`} aria-hidden="true" />
          </article>
          <article className={styles.card}>
            <span className={styles.cardLabel}>{t('home.cards.late')}</span>
            <span className={`${styles.cardValue} ${styles.cardValueWarn}`}>
              {counters.late}
            </span>
            <div className={`${styles.cardBar} ${styles.cardBarWarn}`} aria-hidden="true" />
          </article>
          <article className={styles.card}>
            <span className={styles.cardLabel}>{t('home.cards.kiosks')}</span>
            <span className={styles.cardValue}>{counters.kiosks}</span>
            <div className={styles.cardBar} aria-hidden="true" />
          </article>
        </section>

        <section className={styles.modulesPanel}>
          <div className={styles.modulesHead}>
            <div>
              <span className={styles.modulesEyebrow}>{t('admin.shell.workspace')}</span>
              <h2 className={styles.modulesTitle}>{t('admin.modules.title')}</h2>
            </div>
            <p className={styles.modulesSubtitle}>{t('admin.modules.subtitle')}</p>
          </div>

          {!modulesReady ? (
            <p className={styles.modulesLoading}>{t('admin.loading')}</p>
          ) : (
            <div className={styles.moduleGrid}>
              {moduleItems.map((item) => {
                const Icon = item.icon;
                const disabled =
                  item.key !== 'superadmin' && !isEnabled(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`${styles.moduleCard} ${
                      disabled ? styles.moduleCardDisabled : ''
                    }`}
                    onClick={() => navigate(item.path)}
                  >
                    <span className={styles.moduleIcon}>
                      <Icon size={19} />
                    </span>
                    <span className={styles.moduleText}>
                      <strong>{t(item.labelKey)}</strong>
                      <small>{t(item.descriptionKey)}</small>
                    </span>
                    {disabled ? (
                      <span className={styles.moduleStatus}>
                        {t('superadmin.status_off')}
                      </span>
                    ) : null}
                    <span className={styles.moduleArrow} aria-hidden="true">
                      →
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>{t('home.sections.today')}</h2>

          {rows.length === 0 ? (
            <p className={styles.empty}>{t('home.table.empty')}</p>
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t('home.table.employee')}</th>
                    <th>{t('home.table.area')}</th>
                    <th>{t('home.table.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.pageItems.map((row) => (
                    <tr key={row.uuid}>
                      <td>
                        <div className={styles.personCell}>
                          <div className={styles.personAvatar}>
                            {row.first_name.charAt(0)}
                            {row.last_name.charAt(0)}
                          </div>
                          <span>
                            {row.first_name} {row.last_name}
                          </span>
                        </div>
                      </td>
                      <td className={styles.mutedCell}>{row.department_name ?? '—'}</td>
                      <td>
                        <span
                          className={`${styles.pill} ${
                            row.check_status === 'late' ? styles.pillWarn : styles.pillOk
                          }`}
                        >
                          {t(
                            row.movement === 'salida'
                              ? 'home.status.out'
                              : row.movement === 'salida_comida'
                                ? 'home.status.lunch'
                                : row.check_status === 'late'
                                  ? 'home.status.late'
                                  : 'home.status.in',
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
            />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
