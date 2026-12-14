import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';
import { loadTopics } from './nailexamsStorage';
import { loadAttempts } from './practiceStorage';
import { loadMarks } from './marksStorage';

/** "Ready now runs on marks": answered, or the account was made after the switch to marks. */
export async function markMigrationCardSeen(): Promise<void> {
  await setJson(STORAGE_KEYS.marksCardSeenV1, true);
}

/** Once, only for students who rated topics before the mark bank and haven't logged marks yet. */
export async function shouldShowMigrationCard(): Promise<boolean> {
  if (await getJson<boolean>(STORAGE_KEYS.marksCardSeenV1, false)) return false;
  const [topics, attempts, marks] = await Promise.all([loadTopics(), loadAttempts(), loadMarks()]);
  if (marks.length > 0) return false;
  return attempts.length > 0 || topics.some((t) => (t.confidence ?? 0) > 0);
}
