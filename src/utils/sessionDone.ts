/**
 * When does a plan session count as done? Only when the student checked in that topic on the
 * session's own date (local time). Not "the topic has a confidence": the auto-rolling plan
 * brings checked-in topics back on purpose, and those return visits must start as not done.
 * Shared by PlanScreen, HomeScreen and the `week_complete` / `four_week_run` badges.
 */
import type { PlanSession } from '../types/plan';
import type { PracticeAttempt } from '../types/practice';

/** topicId → local ISO dates (YYYY-MM-DD) with at least one check-in. */
export type CheckinIndex = Map<string, Set<string>>;

function localISO(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildCheckinIndex(
  attempts: Pick<PracticeAttempt, 'topicId' | 'ts'>[],
): CheckinIndex {
  const idx: CheckinIndex = new Map();
  for (const a of attempts) {
    let days = idx.get(a.topicId);
    if (!days) {
      days = new Set();
      idx.set(a.topicId, days);
    }
    days.add(localISO(a.ts));
  }
  return idx;
}

export function isSessionDone(
  s: Pick<PlanSession, 'topicId' | 'date' | 'status'>,
  idx: CheckinIndex,
): boolean {
  return s.status === 'DONE' || (idx.get(s.topicId)?.has(s.date) ?? false);
}

/** Dates on which every planned session is done. */
export function datesAllDone(
  sessions: Pick<PlanSession, 'topicId' | 'date' | 'status'>[],
  idx: CheckinIndex,
): Set<string> {
  const byDate = new Map<string, boolean>();
  for (const s of sessions)
    byDate.set(s.date, (byDate.get(s.date) ?? true) && isSessionDone(s, idx));
  return new Set([...byDate].filter(([, done]) => done).map(([d]) => d));
}
