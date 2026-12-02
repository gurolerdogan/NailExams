import * as StoreReview from 'expo-store-review';
import { getJson, setJson } from '../services/storage/storage';
import { STORAGE_KEYS } from '../services/storage/keys';
import { logEvent } from '../services/logging/logEvent';

async function hasBeenPrompted(): Promise<boolean> {
  return getJson<boolean>(STORAGE_KEYS.reviewPrompted, false);
}

async function markPrompted(): Promise<void> {
  await setJson(STORAGE_KEYS.reviewPrompted, true);
}

/**
 * Attempt to show the in-app review dialog.
 * Safe to call speculatively — guards against double-prompting and
 * only fires when the OS allows it.
 */
async function tryRequestReview(trigger: string): Promise<void> {
  if (await hasBeenPrompted()) return;
  const available = await StoreReview.isAvailableAsync();
  if (!available) return;
  await markPrompted();
  await StoreReview.requestReview();
  void logEvent('review_prompted', { trigger });
}

/**
 * Call after the weekly rhythm is computed on HomeScreen (2.0, replaces the 7-day streak).
 * Prompts once the student has had a rhythm (3+ check-in days) in 2 different weeks.
 */
export async function maybePromptOnRhythm(rhythmWeeks: number): Promise<void> {
  if (rhythmWeeks >= 2) await tryRequestReview('rhythm_2w');
}

/**
 * Call after a successful check-in save in PracticeScreen.
 * Prompts when the user rates their 10th topic as 5/5 ("Nailed it").
 */
export async function maybePromptOnNailedIt(
  confidence: number,
  totalAttempts: number,
): Promise<void> {
  if (confidence === 5 && totalAttempts >= 10) await tryRequestReview('nailed_it_10');
}
