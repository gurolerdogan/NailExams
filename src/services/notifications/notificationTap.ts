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
 * @param existingTopicIds topics on this device now; a tapped topic that was since
 *   removed falls back to Home instead of opening an empty session.
 */
export function resolveTapTarget(data: unknown, existingTopicIds: Set<string>): TapTarget {
  const d = (data ?? {}) as { type?: unknown; topicId?: unknown; subjectId?: unknown };
  const type = tapType(d);
  if (type === 'weekly') return { kind: 'weeklyCard' };
  if (
    type === 'reminder' &&
    typeof d.topicId === 'string' &&
    typeof d.subjectId === 'string' &&
    existingTopicIds.has(d.topicId)
  ) {
    return { kind: 'session', topicId: d.topicId, subjectId: d.subjectId };
  }
  return { kind: 'home' };
}
