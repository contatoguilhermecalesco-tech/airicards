// Preferências de notificação (som, vibração, essenciais, modo silencioso).
// Agora fazem parte das preferências da conta (`user-prefs`), sincronizadas
// entre aparelhos. Esta API continua igual para quem já usava.
import { useSyncExternalStore } from "react";
import {
  DEFAULT_NOTIFICATION_PREFS,
  getUserPrefs,
  setUserPrefs,
  subscribeUserPrefs,
  type NotificationPrefs,
} from "@/lib/user-prefs";

export type { NotificationPrefs };
export const DEFAULT_PREFS: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS;

export function getPrefs(): NotificationPrefs {
  return getUserPrefs().notifications;
}

export function setPrefs(patch: Partial<NotificationPrefs>) {
  setUserPrefs({ notifications: patch });
}

export function useNotificationPrefs(): NotificationPrefs {
  return useSyncExternalStore(
    subscribeUserPrefs,
    () => getUserPrefs().notifications,
    () => DEFAULT_PREFS,
  );
}

// Returns true if current time is inside the quiet window.
export function isQuietNow(prefs: NotificationPrefs = getPrefs()): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = prefs.quietStart.split(":").map(Number);
  const [eh, em] = prefs.quietEnd.split(":").map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start === end) return false;
  if (start < end) return cur >= start && cur < end;
  // wraps midnight (e.g. 22:00 -> 07:00)
  return cur >= start || cur < end;
}
