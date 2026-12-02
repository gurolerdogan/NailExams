import { getJson, setJson } from './storage';
import { STORAGE_KEYS } from './keys';
import type { PracticeAttempt } from '../../types/practice';

const MAX_ATTEMPTS = 500;

type AttemptListener = (attempt: PracticeAttempt) => void;
const listeners = new Set<AttemptListener>();

/**
 * Subscribe to saved check-ins (App.tsx uses it to rebuild reminders after every
 * check-in without touching SessionScreen). Returns an unsubscribe function.
 */
export function onAttemptSaved(listener: AttemptListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function loadAttempts(): Promise<PracticeAttempt[]> {
  return getJson<PracticeAttempt[]>(STORAGE_KEYS.attemptsV1, []);
}

export async function appendAttempt(attempt: PracticeAttempt): Promise<void> {
  const current = await loadAttempts();
  // Append at the end and keep the newest MAX_ATTEMPTS entries.
  // Avoid prepend+slice(0,N) which reverses the growth direction each time.
  const next =
    current.length >= MAX_ATTEMPTS
      ? [...current.slice(1), attempt] // drop oldest, add newest
      : [...current, attempt];
  await setJson(STORAGE_KEYS.attemptsV1, next);
  for (const l of listeners) {
    try {
      l(attempt);
    } catch {
      /* a listener must never break a check-in */
    }
  }
}
