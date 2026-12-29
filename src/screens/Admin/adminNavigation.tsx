import type { ComponentType } from 'react';

import {
  IconBell,
  IconBriefcase,
  IconBuilding,
  IconClock,
  IconClipboard,
  IconHistory,
  IconHome,
  IconPower,
  IconQr,
  IconShield,
  IconTablet,
  IconUserPlus,
  IconUsers,
} from '../../components/icons/Icons';

export type AdminModuleKey =
  | 'home'
  | 'employee-portal'
  | 'employees'
  | 'schedules'
  | 'attendance'
  | 'roles'
  | 'departments'
  | 'positions'
  | 'users'
  | 'kiosks'
  | 'notifications'
  | 'code-history'
  | 'badge-events'
  | 'superadmin';

export type AdminNavItem = {
  key: AdminModuleKey;
  path: string;
  labelKey: string;
  descriptionKey: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
};

export type AdminNavGroup = {
  key: 'principal' | 'administracion' | 'operacion' | 'auditoria';
  labelKey: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    key: 'principal',
    labelKey: 'admin.nav.groups.principal',
    items: [
      {
        key: 'home',
        path: '/home',
        labelKey: 'admin.nav.dashboard',
        descriptionKey: 'admin.modules.dashboard.description',
        icon: IconHome,
      },
      {
        key: 'employee-portal',
        path: '/my-space',
        labelKey: 'admin.nav.employeePortal',
        descriptionKey: 'admin.modules.employeePortal.description',
        icon: IconQr,
      },
      {
        key: 'employees',
        path: '/employees',
        labelKey: 'admin.nav.employees',
        descriptionKey: 'admin.modules.employees.description',
        icon: IconUsers,
      },
      {
        key: 'schedules',
        path: '/schedules',
        labelKey: 'admin.nav.schedules',
        descriptionKey: 'admin.modules.schedules.description',
        icon: IconClock,
      },
      {
        key: 'attendance',
        path: '/attendance',
        labelKey: 'admin.nav.attendance',
        descriptionKey: 'admin.modules.attendance.description',
        icon: IconClipboard,
      },
    ],
  },
  {
    key: 'administracion',
    labelKey: 'admin.nav.groups.administration',
    items: [
      {
        key: 'roles',
        path: '/roles',
        labelKey: 'admin.nav.roles',
        descriptionKey: 'admin.modules.roles.description',
        icon: IconShield,
      },
      {
        key: 'departments',
        path: '/departments',
        labelKey: 'admin.nav.departments',
        descriptionKey: 'admin.modules.departments.description',
        icon: IconBuilding,
      },
      {
        key: 'positions',
        path: '/positions',
        labelKey: 'admin.nav.positions',
        descriptionKey: 'admin.modules.positions.description',
        icon: IconBriefcase,
      },
      {
        key: 'users',
        path: '/users',
        labelKey: 'admin.nav.users',
        descriptionKey: 'admin.modules.users.description',
        icon: IconUserPlus,
      },
      {
        key: 'superadmin',
        path: '/superadmin',
        labelKey: 'admin.nav.superadmin',
        descriptionKey: 'admin.modules.superadmin.description',
        icon: IconPower,
      },
    ],
  },
  {
    key: 'operacion',
    labelKey: 'admin.nav.groups.operation',
    items: [
      {
        key: 'kiosks',
        path: '/kiosks',
        labelKey: 'admin.nav.kiosks',
        descriptionKey: 'admin.modules.kiosks.description',
        icon: IconTablet,
      },
      {
        key: 'notifications',
        path: '/notifications',
        labelKey: 'admin.nav.notifications',
        descriptionKey: 'admin.modules.notifications.description',
        icon: IconBell,
      },
    ],
  },
  {
    key: 'auditoria',
    labelKey: 'admin.nav.groups.audit',
    items: [
      {
        key: 'code-history',
        path: '/code-history',
        labelKey: 'admin.nav.codeHistory',
        descriptionKey: 'admin.modules.codeHistory.description',
        icon: IconHistory,
      },
      {
        key: 'badge-events',
        path: '/badge-events',
        labelKey: 'admin.nav.badgeEvents',
        descriptionKey: 'admin.modules.badgeEvents.description',
        icon: IconQr,
      },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

export function adminNavItem(key: AdminModuleKey): AdminNavItem {
  return ADMIN_NAV_ITEMS.find((item) => item.key === key) ?? ADMIN_NAV_ITEMS[0];
}
