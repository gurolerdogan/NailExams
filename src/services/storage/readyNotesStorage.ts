import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';
import { loadMarks } from './marksStorage';
import { PAPER_EVIDENCE } from '../../utils/marksReadiness';

/**
 * Ready's one-time line about its %. Build 17 changed how the % is worked out, so a student who
 * already had one is told that it changed ('changed'); everyone else gets what it means ('new').
 * Decided the first time Ready opens, per account. A local flag only: nothing is sent anywhere.
 */
export type ReadyNote = 'new' | 'changed' | 'done';

export async function readyNote(): Promise<ReadyNote> {
  const stored = await getJson<ReadyNote | null>(STORAGE_KEYS.readyNoteV2, null);
  if (stored) return stored;
  const logged = (await loadMarks()).reduce((n, e) => n + e.available, 0);
  const note: ReadyNote = logged >= PAPER_EVIDENCE ? 'changed' : 'new';
  await setJson(STORAGE_KEYS.readyNoteV2, note);
  return note;
}

export async function readyNoteDone(): Promise<void> {
  await setJson<ReadyNote>(STORAGE_KEYS.readyNoteV2, 'done');
}
