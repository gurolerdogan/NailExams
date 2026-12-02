import { ensureRolledPlan } from './rollingPlan';
import { rescheduleAll } from '../notifications/notificationService';

/**
 * Roll the auto plan (if due), THEN rebuild reminders, so future named reminders match the
 * rolled plan. Today's sessions never change in a roll, so tonight's reminder is always safe;
 * this is about tomorrow onwards.
 *
 * - App foreground (App.tsx): `rollAndReschedule()` — rolls once a day, always rebuilds.
 * - After a check-in (SessionScreen): `rollAndReschedule({ force: true })` — the forced roll
 *   sees the new confidence/blurt, and the rebuild runs after it (not racing it).
 * - Plan tab focus: `rollAndReschedule({ onlyIfRolled: true })` — rebuilds only when a roll happened.
 * A failed roll never blocks the rebuild.
 */
export async function rollAndReschedule(
  opts: { force?: boolean; onlyIfRolled?: boolean } = {},
): Promise<void> {
  const rolled = await ensureRolledPlan({ force: opts.force }).catch(() => null);
  if (opts.onlyIfRolled && !rolled) return;
  await rescheduleAll();
}
