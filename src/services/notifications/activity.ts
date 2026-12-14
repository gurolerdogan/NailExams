import { loadMarks, loadRedoItems } from '../storage/marksStorage';
import { loadAttempts } from '../storage/practiceStorage';

export type Activity = { ts: number };

/**
 * Every time the student did something: a log, a redo, a blurt or a rating. Reminders learn the
 * usual time from it, go quiet for the day after it, and stop backing off.
 * A log counts when it was saved, not when the paper was sat.
 */
export async function loadActivity(): Promise<Activity[]> {
  const [attempts, entries, redoItems] = await Promise.all([
    loadAttempts(),
    loadMarks(),
    loadRedoItems(),
  ]);
  return [
    ...attempts.map((a) => ({ ts: a.ts })),
    ...entries.map((e) => ({ ts: e.createdAt })),
    ...redoItems.flatMap((r) => r.tries.map((t) => ({ ts: t.ts }))),
  ];
}
