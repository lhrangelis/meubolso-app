import type { ExitReason } from './domain/notificationSetup';

export function Alerts() {
  return null;
}
export function Listener() {
  return null;
}
export async function stopAlerts(owner: string, reason: ExitReason) {
  return Boolean(owner) && reason === 'signOut';
}
