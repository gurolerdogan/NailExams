import type { TimedPaper } from './paperAlarm';

/**
 * Notification tap → where to go. Pure, unit-tested; RootNavigator does the navigating.
 * Only `{ type }` is ever sent to analytics (`notification_opened`); topic ids stay on device.
 */
export type TapTarget =
  | { kind: 'session'; topicId: string; subjectId: string }
  | { kind: 'weeklyCard' }
  | { kind: 'paperEnd'; paper: TimedPaper }
  | { kind: 'home' };

export type TapType = 'reminder' | 'weekly' | 'extra' | 'unknown';

export function tapType(data: unknown): TapType {
  const t = (data as { type?: unknown } | null | undefined)?.type;
  return t === 'reminder' || t === 'weekly' || t === 'extra' ? t : 'unknown';
}

/**
 * Reminders open Ready, where "Next up" is the thing they named. Reminders scheduled by a version
 * before the mark bank still carry a topic from the old plan: it is ignored on purpose.
 * (RootNavigator still handles 'session', so a later version can deep-link again.)
 */
export function resolveTapTarget(data: unknown, _existingTopicIds?: Set<string>): TapTarget {
  const d = (data ?? {}) as Partial<Record<keyof TimedPaper | 'type', unknown>>;
  if (d.type === 'paper_end' && typeof d.subjectId === 'string' && typeof d.paperId === 'string') {
    return {
      kind: 'paperEnd',
      paper: {
        subjectId: d.subjectId,
        paperId: d.paperId,
        ...(typeof d.series === 'string' ? { series: d.series } : {}),
        ...(d.source === 'mock' || d.source === 'specimen' ? { source: d.source } : {}),
        ...(typeof d.minutes === 'number' ? { minutes: d.minutes } : {}),
      },
    };
  }
  return tapType(data) === 'weekly' ? { kind: 'weeklyCard' } : { kind: 'home' };
}
