import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { PAPER_END } from '../../notifications/messages';

/**
 * "Time's up" for a timed paper: one local notification at the end of the countdown, because the
 * phone is usually locked by then.
 *
 * It is not a reminder. Its id matches none of the reminder prefixes, so rebuilds leave it alone,
 * and it is never written to the reminder state, so it can't count towards the back-off.
 */
export const PAPER_END_ID = 'ne-paper-end';

/** Enough to open the log if the timer screen is gone by then. Stays on the device. */
export type TimedPaper = {
  subjectId: string;
  paperId: string;
  series?: string;
  source?: 'specimen' | 'mock';
  minutes?: number;
};

/** Every arm or cancel makes the ones before it stale (a permission prompt can hold one up). */
let latest = 0;
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = chain.then(task, task);
  chain = next.catch(() => {});
  return next;
}

async function allowed(ask: boolean): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  if (status !== 'undetermined' || !ask) return false;
  return (await Notifications.requestPermissionsAsync()).status === 'granted';
}

/** Whether an alert could arrive, for the line on the timer screen. */
export async function canAlertAtPaperEnd(): Promise<boolean> {
  return allowed(false).catch(() => false);
}

/** Countdown started or resumed. Replaces an earlier one. False = the student won't be alerted. */
export function armPaperAlarm(paper: TimedPaper, endsAt: number): Promise<boolean> {
  const mine = ++latest;
  return serial(async () => {
    try {
      if (mine !== latest || !(await allowed(true))) return false;
      if (mine !== latest || endsAt <= Date.now()) return false;
      await Notifications.scheduleNotificationAsync({
        identifier: PAPER_END_ID,
        content: { ...PAPER_END, data: { type: 'paper_end', ...paper }, sound: true },
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: new Date(endsAt) },
      });
      return true;
    } catch {
      return false; // the timer itself never depends on this
    }
  });
}

/** Paused, finished early, left or signed out. Also clears one that was already delivered. */
export function cancelPaperAlarm(): Promise<void> {
  latest++;
  return serial(async () => {
    try {
      await Notifications.cancelScheduledNotificationAsync(PAPER_END_ID);
      await Notifications.dismissNotificationAsync(PAPER_END_ID);
    } catch {
      /* non-critical */
    }
  });
}
