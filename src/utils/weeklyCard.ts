import type { PracticeAttempt } from '../types/practice';

/** Confidence 4 and 5 are the two green bars. */
export const GREEN_CONFIDENCE = 4;

/** Local Monday 00:00 of the week containing `d` (weeks run Mon–Sun, matching Home's weekly goal). */
export function weekStartOf(d: Date): Date {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** The card is offered on Sunday (end of the week) and Monday (the week just gone). */
export function isWeeklyCardDay(now: Date): boolean {
  const dow = now.getDay();
  return dow === 0 || dow === 1;
}

/**
 * Which week the card describes.
 * - Monday: the week that just ended (last Mon 00:00 → this Mon 00:00).
 * - Any other day: the current week so far (this Mon 00:00 → now).
 */
export function weeklyCardWindow(now: Date): { start: number; end: number } {
  const thisWeek = weekStartOf(now);
  if (now.getDay() === 1) {
    const prev = new Date(thisWeek);
    prev.setDate(prev.getDate() - 7);
    return { start: prev.getTime(), end: thisWeek.getTime() };
  }
  return { start: thisWeek.getTime(), end: now.getTime() + 1 };
}

export type WeeklyStats = {
  /** Check-ins recorded inside the window. */
  checkins: number;
  /** Distinct topics checked in inside the window. */
  topicsRevised: number;
  /** Topic ids that turned green inside the window, most recent first. */
  turnedGreen: string[];
};

/**
 * A topic "turned green" this week when its latest check-in inside the window is 4–5
 * and, before the window started, it was not green (never checked in, or last rated 1–3).
 * Derived only from local attempts; nothing is stored.
 */
export function computeWeeklyStats(
  attempts: PracticeAttempt[],
  window: { start: number; end: number },
): WeeklyStats {
  const lastBefore = new Map<string, PracticeAttempt>();
  const lastInside = new Map<string, PracticeAttempt>();
  let checkins = 0;

  for (const a of attempts) {
    if (a.ts < window.start) {
      const prev = lastBefore.get(a.topicId);
      if (!prev || a.ts >= prev.ts) lastBefore.set(a.topicId, a);
    } else if (a.ts < window.end) {
      checkins++;
      const prev = lastInside.get(a.topicId);
      if (!prev || a.ts >= prev.ts) lastInside.set(a.topicId, a);
    }
  }

  const turnedGreen = [...lastInside.values()]
    .filter((a) => {
      if (a.confidence < GREEN_CONFIDENCE) return false;
      const before = lastBefore.get(a.topicId);
      return !before || before.confidence < GREEN_CONFIDENCE;
    })
    .sort((x, y) => y.ts - x.ts)
    .map((a) => a.topicId);

  return { checkins, topicsRevised: lastInside.size, turnedGreen };
}

/** Convenience for the card's date line, e.g. "23–29 Nov". */
export function weeklyCardRangeLabel(window: { start: number; end: number }): string {
  const first = new Date(window.start);
  // The window end is exclusive; the card covers the week through its Sunday.
  const last = new Date(window.start);
  last.setDate(last.getDate() + 6);
  const month = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
  return first.getMonth() === last.getMonth()
    ? `${first.getDate()}–${last.getDate()} ${month(last)}`
    : `${first.getDate()} ${month(first)} – ${last.getDate()} ${month(last)}`;
}
