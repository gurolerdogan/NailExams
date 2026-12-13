/**
 * Notification tap → where to go. Pure, unit-tested; RootNavigator does the navigating.
 * Only `{ type }` is ever sent to analytics (`notification_opened`); topic ids stay on device.
 */
export type TapTarget =
  | { kind: 'session'; topicId: string; subjectId: string }
  | { kind: 'weeklyCard' }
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
  return tapType(data) === 'weekly' ? { kind: 'weeklyCard' } : { kind: 'home' };
}
