import { getJson, setJsonTogether } from './storage';
import { getActiveUserId } from './userScope';
import { STORAGE_KEYS } from './keys';
import type { MarkEntry, RedoItem } from '../../types/marks';

/**
 * NE_MARKS_V1 + NE_REDO_V1: device-only. Screens should use services/marks/marksService.ts, which
 * keeps the two in step; this file only loads, saves, caps and prunes.
 */
export const MAX_ENTRIES = 3000;
/** Removed redo items. */
export const REDO_KEEP_DAYS = 120;
/** Cleared ones: their marks count toward ready % and "won back", so they stay for both exam years. */
export const CLEARED_KEEP_DAYS = 730;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MarksState = { entries: MarkEntry[]; redoItems: RedoItem[] };

/** Every log, in the order they were added. */
export async function loadMarks(): Promise<MarkEntry[]> {
  return getJson<MarkEntry[]>(STORAGE_KEYS.marksV1, []);
}

export async function loadRedoItems(): Promise<RedoItem[]> {
  return getJson<RedoItem[]>(STORAGE_KEYS.redoV1, []);
}

/**
 * Over the cap → the oldest logs go, with their redo items. Finished redo items
 * go after REDO_KEEP_DAYS / CLEARED_KEEP_DAYS. Pure.
 */
export function pruneMarks(state: MarksState, now: number, maxEntries = MAX_ENTRIES): MarksState {
  let { entries, redoItems } = state;
  if (entries.length > maxEntries) {
    const dropped = new Set(
      [...entries]
        .sort((a, b) => a.ts - b.ts || a.createdAt - b.createdAt)
        .slice(0, entries.length - maxEntries)
        .map((e) => e.id),
    );
    entries = entries.filter((e) => !dropped.has(e.id));
    redoItems = redoItems.filter((i) => !dropped.has(i.entryId));
  }
  const keepDays = { cleared: CLEARED_KEEP_DAYS, removed: REDO_KEEP_DAYS, open: Infinity };
  redoItems = redoItems.filter((i) => now - i.updatedAt <= keepDays[i.status] * DAY_MS);
  return { entries, redoItems };
}

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called after every change to logs or redo items (App.tsx: rebuild reminders). */
export function onMarksChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * The only way to write marks. Read → change → write runs one at a time, so two quick taps can't
 * lose a log. Return null from `change` to leave everything as it is. `uid` = the account the marks
 * belong to: pass the one that was signed in when the save started if anything is awaited first.
 */
export function mutateMarks<T>(
  change: (state: MarksState) => { state: MarksState; result: T } | null,
  now: number = Date.now(),
  uid: string | null = getActiveUserId(),
): Promise<T | null> {
  const run = queue.then(async () => {
    const [entries, redoItems] = await Promise.all([
      getJson<MarkEntry[]>(STORAGE_KEYS.marksV1, [], uid),
      getJson<RedoItem[]>(STORAGE_KEYS.redoV1, [], uid),
    ]);
    const out = change({ entries, redoItems });
    if (!out) return null;
    const next = pruneMarks(out.state, now);
    await setJsonTogether(
      [
        [STORAGE_KEYS.marksV1, next.entries],
        [STORAGE_KEYS.redoV1, next.redoItems],
      ],
      uid,
    );
    for (const l of listeners) {
      try {
        l();
      } catch {
        /* a listener must never break a log */
      }
    }
    return out.result;
  });
  queue = run.catch(() => {});
  return run;
}

/** Drops logs and redo items of every subject not in the list. No write when nothing goes. */
export async function keepMarksForSubjects(
  subjectIds: string[],
  uid: string | null = getActiveUserId(),
): Promise<void> {
  const keep = new Set(subjectIds);
  await mutateMarks(
    (s) => {
      const entries = s.entries.filter((e) => keep.has(e.subjectId));
      const redoItems = s.redoItems.filter((i) => keep.has(i.subjectId));
      if (entries.length === s.entries.length && redoItems.length === s.redoItems.length)
        return null;
      return { state: { entries, redoItems }, result: undefined };
    },
    Date.now(),
    uid,
  );
}
