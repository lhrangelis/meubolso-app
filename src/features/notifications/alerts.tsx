import type { ExitReason } from '@/domain/notificationSetup';

export async function enableDeviceNotices() { return false; }
export async function notifyDevice(_owner: string, _title: string) {}

export function Alerts() {
  return null;
}
export function Listener() {
  return null;
}
export async function stopAlerts(owner: string, reason: ExitReason) {
  return Boolean(owner) && reason !== 'inactivity';
}
