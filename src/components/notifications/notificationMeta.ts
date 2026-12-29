export type NotificationTone = 'purple' | 'success' | 'warning' | 'danger' | 'info';

export function notificationTone(type: string): NotificationTone {
  if (
    type === 'employee_welcome' ||
    type === 'employee_registered' ||
    type === 'qr_generated' ||
    type === 'badge_replaced'
  ) {
    return 'purple';
  }
  if (type === 'schedule_assigned' || type === 'schedule_updated' || type === 'schedule_replaced') {
    return 'info';
  }
  if (type === 'schedule_confirmed' || type === 'employees_bulk_imported') {
    return 'success';
  }
  if (type === 'badge_reported_lost' || type === 'employee_deactivated' || type === 'employee_purged') {
    return 'danger';
  }
  if (type === 'employee_updated' || type === 'password_expiring') return 'warning';
  return 'info';
}

export function notificationTypeLabel(
  t: (key: string) => string,
  type: string,
): string {
  const key = `notifications.types.${type}`;
  const value = t(key);
  return value === key ? type : value;
}
