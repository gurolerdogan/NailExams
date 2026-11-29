import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';

export type NotifSettings = {
  /**
   * Main "kind rhythm" reminder (1.8+): rolling, named, at the student's usual time.
   * Missing in data written by ≤1.7 → defaults to true, so no migration is needed.
   */
  mainEnabled: boolean;
  /** Extra reminder on top of the main one. */
  extraEnabled: boolean;
  extraHour: number;    // 0–23
  extraMinute: number;  // 0–59
};

export const DEFAULT_NOTIF_SETTINGS: NotifSettings = {
  mainEnabled: true,
  extraEnabled: false,
  extraHour: 20,   // 8 pm default for extra
  extraMinute: 0,
};

export async function loadNotifSettings(): Promise<NotifSettings> {
  const raw = await getJson<Partial<NotifSettings>>(STORAGE_KEYS.notifSettingsV1, {});
  return {
    mainEnabled:  raw.mainEnabled  ?? DEFAULT_NOTIF_SETTINGS.mainEnabled,
    extraEnabled: raw.extraEnabled ?? DEFAULT_NOTIF_SETTINGS.extraEnabled,
    extraHour:    raw.extraHour    ?? DEFAULT_NOTIF_SETTINGS.extraHour,
    extraMinute:  raw.extraMinute  ?? DEFAULT_NOTIF_SETTINGS.extraMinute,
  };
}

export async function saveNotifSettings(settings: NotifSettings): Promise<void> {
  await setJson(STORAGE_KEYS.notifSettingsV1, settings);
}

/**
 * Bookkeeping for back-off: fire times (ms) of main reminders. Device-local only, never
 * sent anywhere. `pending` = scheduled last time; on reschedule, the ones now in the past
 * are treated as delivered and moved to `sent`. `extraSent` / `extraPending` do the same for
 * the extra reminder, so it backs off across rebuilds when the main reminder is off.
 */
export type ReminderState = {
  sent: number[];
  pending: number[];
  extraSent: number[];
  extraPending: number[];
};

const MAX_SENT = 30;

export async function loadReminderState(): Promise<ReminderState> {
  const raw = await getJson<Partial<ReminderState>>(STORAGE_KEYS.reminderStateV1, {});
  return {
    sent: raw.sent ?? [],
    pending: raw.pending ?? [],
    extraSent: raw.extraSent ?? [],
    extraPending: raw.extraPending ?? [],
  };
}

export async function saveReminderState(state: ReminderState): Promise<void> {
  await setJson(STORAGE_KEYS.reminderStateV1, {
    sent: [...state.sent].sort((a, b) => a - b).slice(-MAX_SENT),
    pending: state.pending,
    extraSent: [...state.extraSent].sort((a, b) => a - b).slice(-MAX_SENT),
    extraPending: state.extraPending,
  });
}
