import { appendBlurt } from '../storage/blurtStorage';
import { storeProcessedPhoto } from './blurtFiles';
import { uuid } from '../../utils/id';
import { now } from '../../utils/time';
import type { Blurt, CheckinMethod, Confidence, SelfMark } from '../../types/blurt';

/**
 * Saves one blurt on the device. Deliberately has NO logging: blurt text and photos must never
 * reach logEvent/PostHog. Analytics go through buildCheckinPayload() only.
 */
export async function recordBlurt(input: {
  topicId: string;
  subjectId: string;
  attemptId: string;
  text: string;
  tempPhotoUri?: string | null;
  selfMark: SelfMark;
  felt: Confidence;
  saved: Confidence;
}): Promise<Blurt> {
  const id = uuid();
  const photoFile = input.tempPhotoUri
    ? await storeProcessedPhoto(input.tempPhotoUri, id)
    : undefined;
  const text = input.text.trim();
  const blurt: Blurt = {
    id,
    topicId: input.topicId,
    subjectId: input.subjectId,
    attemptId: input.attemptId,
    ts: now(),
    ...(text ? { text } : {}),
    ...(photoFile ? { photoFile } : {}),
    selfMark: input.selfMark,
    felt: input.felt,
    saved: input.saved,
  };
  await appendBlurt(blurt);
  return blurt;
}

/** Photo wins over typed when both exist (the page is the richer record). */
export function checkinMethodFor(text: string, photoUri: string | null | undefined): CheckinMethod {
  if (photoUri) return 'photo';
  if (text.trim()) return 'typed';
  return 'tap';
}
