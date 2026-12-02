/**
 * Weekly rhythm (2.0): replaces the daily streak everywhere (Home, Plan, Session, Settings,
 * share cards, badges). Pure, unit-tested (src/utils/__tests__/rhythm.test.ts).
 *
 * Why: a daily streak is loss aversion (one missed day wipes it), which the Children's Code
 * (ICO Std 13) rules out for 14–18s. A week resets every Monday for everyone, and every
 * cumulative number here only ever goes up: missing a day can never take anything away.
 */
import type { PracticeAttempt } from '../types/practice';
import { weekStartOf } from './weeklyCard';

/** Check-in days in one Mon–Sun week that count as "a week with a rhythm" (capped by the plan's study days). */
export const RHYTHM_DAYS = 3;

export type WeeklyRhythm = {
  /** Distinct days with a check-in in the current Mon–Sun week. */
  daysThisWeek: number;
  /** Study days per week from Plan settings (1–7, default 5). */
  target: number;
  /** All-time count of weeks with ≥ rhythmDays check-in days. Never decreases. */
  rhythmWeeks: number;
  /** All-time count of distinct check-in days. Never decreases. */
  revisionDays: number;
  /** Days needed in a week for it to count: min(RHYTHM_DAYS, target). */
  rhythmDays: number;
};

function isoDay(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeWeeklyRhythm(
  attempts: PracticeAttempt[],
  now: Date = new Date(),
  studyDaysPerWeek = 5,
): WeeklyRhythm {
  const target = Math.min(7, Math.max(1, Math.round(studyDaysPerWeek) || 5));
  const rhythmDays = Math.min(RHYTHM_DAYS, target);
  const weekStart = weekStartOf(now).getTime();

  const days = new Set<string>();
  const thisWeek = new Set<string>();
  const perWeek = new Map<number, Set<string>>();
  for (const a of attempts) {
    if (a.ts > now.getTime()) continue;
    const day = isoDay(a.ts);
    days.add(day);
    if (a.ts >= weekStart) thisWeek.add(day);
    const wk = weekStartOf(new Date(a.ts)).getTime();
    let set = perWeek.get(wk);
    if (!set) {
      set = new Set();
      perWeek.set(wk, set);
    }
    set.add(day);
  }
  let rhythmWeeks = 0;
  for (const set of perWeek.values()) if (set.size >= rhythmDays) rhythmWeeks++;

  return { daysThisWeek: thisWeek.size, target, rhythmWeeks, revisionDays: days.size, rhythmDays };
}

/** "2 of 5 days" — the Home / Plan / Settings stat. */
export function rhythmLabel(r: WeeklyRhythm): string {
  return `${Math.min(r.daysThisWeek, 7)} of ${r.target} day${r.target === 1 ? '' : 's'}`;
}

/**
 * Popup after the first check-in of the day (SessionScreen). Kind, never "don't lose it":
 * celebrates the day and the week so far, and says nothing about days missed.
 * "Rhythm week" has one meaning everywhere (badge "Found your rhythm" included): a week with
 * `rhythmDays` check-in days (product review 2.0, W2/W3).
 */
export function rhythmPopupCopy(
  daysThisWeek: number,
  target: number,
  rhythmDays: number = Math.min(RHYTHM_DAYS, target),
): { title: string; body: string } {
  const title = `${daysThisWeek} days this week`;
  if (daysThisWeek <= 1) return { title: 'First day this week', body: 'One down. Nice start.' };
  if (daysThisWeek > target) return { title, body: 'Bonus day. Your week’s already done.' };
  if (daysThisWeek === target)
    return { title, body: 'Every planned day done. Anything more is a bonus.' };
  if (daysThisWeek === rhythmDays)
    return { title, body: 'That’s a rhythm week. Anything more is a bonus.' };
  return { title, body: 'Nice and steady.' };
}
