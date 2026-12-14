/**
 * What the Settings "Daily reminder" row shows. Pure, unit-tested
 * (services/notifications/__tests__/qaFixes18.test.ts).
 *
 * The row must tell the truth: if iOS blocks notifications, or every exam is done, nothing
 * will arrive, so it must not say "On".
 */
export type NotifPermission = 'granted' | 'denied' | 'undetermined';

export type ReminderRow = {
  label: string;
  hint: string;
  status: string;
  /** Green "On" only when reminders will actually arrive. */
  on: boolean;
  /** What tapping the row does. */
  action: 'toggle' | 'openSettings' | 'none';
};

export function reminderRowState(opts: {
  mainEnabled: boolean;
  permission: NotifPermission;
  remindersOver: boolean;
  timeLabel: string;
}): ReminderRow {
  const { mainEnabled, permission, remindersOver, timeLabel } = opts;
  if (permission === 'denied') {
    return {
      label: 'Daily reminder · Off',
      hint: 'Off — notifications are blocked in iOS Settings. Tap to open Settings.',
      status: 'Open Settings',
      on: false,
      action: 'openSettings',
    };
  }
  if (!mainEnabled) {
    return {
      label: 'Daily reminder · Off',
      hint: 'Tap to turn back on. Also covers the Sunday summary.',
      status: 'Off',
      on: false,
      action: 'toggle',
    };
  }
  if (remindersOver) {
    return {
      label: 'Daily reminder · Off',
      hint: 'Off — your exams are done, so reminders have stopped.',
      status: 'Done',
      on: false,
      action: 'toggle',
    };
  }
  return {
    label: `Daily reminder · ${timeLabel}`,
    hint: "Names what's on Today, plus a Sunday summary. Moves to when you usually log.",
    status: 'On',
    on: true,
    action: 'toggle',
  };
}
