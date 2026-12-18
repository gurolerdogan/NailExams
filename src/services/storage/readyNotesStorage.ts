import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';

/**
 * Ready's one-time "62% = marks you got on …" line. Per account; once dismissed, never again.
 * A local flag only: nothing about it is sent anywhere.
 */
export async function percentNoteSeen(): Promise<boolean> {
  return getJson<boolean>(STORAGE_KEYS.percentNoteSeenV1, false);
}

export async function markPercentNoteSeen(): Promise<void> {
  await setJson(STORAGE_KEYS.percentNoteSeenV1, true);
}
