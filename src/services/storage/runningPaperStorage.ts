import { getJson, removeKey, setJson } from './storage';
import { STORAGE_KEYS } from './keys';

/**
 * The timed paper on the countdown screen (NE_RUNNING_PAPER_V1), so it isn't lost when iOS closes
 * the app. Written when the countdown starts, resumes or is paused; gone when it is finished early,
 * left or logged. Device-only.
 */
export type RunningPaper = {
  subjectId: string;
  paperId: string;
  series?: string;
  source?: 'specimen' | 'mock';
  minutes?: number;
  /** When the countdown reaches zero (ms); for a paused one, when it would have. */
  endsAt: number;
  /** Paused: seconds left. The clock isn't running. */
  pausedLeft?: number;
};

/** Long after the end nobody wants to be asked about it any more. */
const FORGET_AFTER_MS = 24 * 60 * 60 * 1000;

export async function saveRunningPaper(paper: RunningPaper): Promise<void> {
  await setJson(STORAGE_KEYS.runningPaperV1, paper).catch(() => {});
}

export async function clearRunningPaper(): Promise<void> {
  await removeKey(STORAGE_KEYS.runningPaperV1).catch(() => {});
}

export async function loadRunningPaper(now: number = Date.now()): Promise<RunningPaper | null> {
  const paper = await getJson<RunningPaper | null>(STORAGE_KEYS.runningPaperV1, null);
  return paper && now - paper.endsAt < FORGET_AFTER_MS ? paper : null;
}
