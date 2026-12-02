import type { CheckinMethod, SelfMark, Confidence } from '../../types/blurt';

/**
 * Payload for `practice_checkin_saved`. Built from an explicit allow-list so blurt text, photo
 * file names or URIs can never reach logEvent/PostHog, even if a caller passes a whole Blurt.
 * Approved by founder (DECISIONS 2026-11-29 batch 2): `checkin_method` + `selfMark` only.
 */
export type CheckinEventPayload = {
  subjectId: string;
  topicId: string;
  confidence: Confidence;
  noteLen: number;
  checkin_method: CheckinMethod;
  selfMark?: SelfMark;
};

export function buildCheckinPayload(input: {
  subjectId: string;
  topicId: string;
  confidence: Confidence;
  noteLen: number;
  method: CheckinMethod;
  selfMark?: SelfMark;
  [extra: string]: unknown;
}): CheckinEventPayload {
  const payload: CheckinEventPayload = {
    subjectId: String(input.subjectId),
    topicId: String(input.topicId),
    confidence: input.confidence,
    noteLen: Math.max(0, Math.floor(Number(input.noteLen) || 0)),
    checkin_method: input.method === 'typed' || input.method === 'photo' ? input.method : 'tap',
  };
  if (
    input.method !== 'tap' &&
    (input.selfMark === 'most' || input.selfMark === 'some' || input.selfMark === 'not_much')
  ) {
    payload.selfMark = input.selfMark;
  }
  return payload;
}
