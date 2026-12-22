import { loadProfile } from '../storage/nailexamsStorage';
import { loadPlanConfig } from '../storage/planStorage';
import { mutateMarks } from '../storage/marksStorage';
import { getActiveUserId } from '../storage/userScope';
import { getPaperDate } from '../../utils/examDates';
import {
  applyRedoTry,
  createRedoItems,
  reconcileRedoItems,
  snoozeRedoItem,
  type RedoOutcome,
} from '../../utils/redo';
import { uuid } from '../../utils/id';
import {
  EVIDENCE_SOURCES,
  LOST_REASONS,
  type LostReason,
  type MarkEntry,
  type MarkEntryDraft,
  type RedoItem,
} from '../../types/marks';

/**
 * Every write the mark bank UI needs. Logs and their redo items always change together. No
 * analytics in here on purpose: callers send the payloads built by markEvents.ts.
 */

export const MAX_AVAILABLE = 200;
/** "Q1, 3, 5, …" of a 26-question paper, every other one picked, still fits. */
export const MAX_QUESTIONS_LEN = 60;
/** Typed by hand (papers whose questions we don't have). */
export const MAX_TYPED_QUESTIONS_LEN = 20;
export const MAX_Q_LEN = 6;

export type MarksError = 'got_over' | 'out_of_zero' | 'out_of_max' | 'missing';

/** Inline validation for the keypad; null = fine. */
export function validateMarks(earned: number | null, available: number | null): MarksError | null {
  if (earned == null || available == null) return 'missing';
  if (!(available >= 1)) return 'out_of_zero';
  if (available > MAX_AVAILABLE) return 'out_of_max';
  if (earned > available) return 'got_over';
  return null;
}

const marks = (n: number | undefined) => Math.max(0, Math.round(Number(n)) || 0);
const reasonOf = (r: LostReason | undefined) =>
  r && LOST_REASONS.includes(r) ? { reason: r } : {};

/** Cleans a draft to exactly the stored shape (no extra fields, capped text). */
function normalise(d: MarkEntryDraft): Omit<MarkEntry, 'id' | 'ts' | 'createdAt' | 'updatedAt'> {
  const error = validateMarks(d.earned, d.available);
  if (error) throw new Error(`Invalid marks: ${error}`);
  const questions = d.questions?.trim().slice(0, MAX_QUESTIONS_LEN);
  const paper = d.kind === 'paper';
  const seen = new Set<string>();
  return {
    subjectId: d.subjectId,
    paperId: d.paperId,
    kind: paper ? 'paper' : 'quick',
    source: EVIDENCE_SOURCES.includes(d.source) ? d.source : 'other',
    ...(d.source === 'past_paper' && d.series ? { series: d.series } : {}),
    ...(questions ? { questions } : {}),
    earned: marks(d.earned),
    available: marks(d.available),
    ...(paper && d.timed != null ? { timed: d.timed } : {}),
    topicTags: paper
      ? []
      : d.topicTags
          .filter((t) => !seen.has(t.topicId) && !!seen.add(t.topicId))
          .map((t) => ({ topicId: t.topicId, lost: marks(t.lost), ...reasonOf(t.reason) })),
    lostQuestions: d.lostQuestions.map((q) => ({
      id: q.id || uuid(),
      q: q.q.trim().slice(0, MAX_Q_LEN),
      lost: marks(q.lost),
      ...(q.outOf ? { outOf: Math.max(marks(q.outOf), marks(q.lost)) } : {}),
      ...(q.topicId ? { topicId: q.topicId } : {}),
      ...reasonOf(q.reason),
    })),
  };
}

async function examDateFor(x: { subjectId: string; paperId: string }): Promise<string | null> {
  const profile = await loadProfile();
  return getPaperDate(profile?.examDates, x.subjectId, x.paperId);
}

/**
 * Saves a log and puts its dropped questions on the redo list. Toast: `redo.length` is the "n
 * questions on your redo list". Throws when the marks don't validate.
 */
export async function addMarkEntry(
  draft: MarkEntryDraft,
): Promise<{ entry: MarkEntry; redo: RedoItem[] }> {
  const now = Date.now();
  const uid = getActiveUserId();
  const entry: MarkEntry = {
    ...normalise(draft),
    id: uuid(),
    ts: draft.ts ?? now,
    createdAt: now,
    updatedAt: now,
  };
  const examDate = await examDateFor(entry);
  const redo = createRedoItems(entry, { examDate, now, newId: uuid });
  await mutateMarks(
    (s) => ({
      state: { entries: [...s.entries, entry], redoItems: [...s.redoItems, ...redo] },
      result: undefined,
    }),
    now,
    uid,
  );
  return { entry, redo };
}

/**
 * Replaces a log's content. Redo progress is kept for questions still in it (matched by
 * LostQuestion.id, so pass the same ids back); the rest are added or dropped. Null if it's gone.
 */
export async function updateMarkEntry(
  id: string,
  draft: MarkEntryDraft,
): Promise<{ entry: MarkEntry; redo: RedoItem[] } | null> {
  const now = Date.now();
  const uid = getActiveUserId();
  const clean = normalise(draft);
  const examDate = await examDateFor(clean);
  return mutateMarks(
    (s) => {
      const before = s.entries.find((e) => e.id === id);
      if (!before) return null;
      const entry: MarkEntry = {
        ...clean,
        id,
        ts: draft.ts ?? before.ts,
        createdAt: before.createdAt,
        updatedAt: now,
      };
      const mine = s.redoItems.filter((i) => i.entryId === id);
      const redo = reconcileRedoItems(before, entry, mine, { examDate, now, newId: uuid });
      return {
        state: {
          entries: s.entries.map((e) => (e.id === id ? entry : e)),
          redoItems: [...s.redoItems.filter((i) => i.entryId !== id), ...redo],
        },
        result: { entry, redo },
      };
    },
    now,
    uid,
  );
}

/**
 * One log takes the place of older ones of the same work (Q1–5, then the whole paper). It keeps the
 * first one's id and day. Null if they are all gone.
 */
export async function replaceMarkEntries(
  ids: string[],
  draft: MarkEntryDraft,
): Promise<{ entry: MarkEntry; redo: RedoItem[] } | null> {
  const now = Date.now();
  const uid = getActiveUserId();
  const clean = normalise(draft);
  const examDate = await examDateFor(clean);
  return mutateMarks(
    (s) => {
      const old = s.entries.filter((e) => ids.includes(e.id)).sort((a, b) => a.ts - b.ts);
      if (old.length === 0) return null;
      const [first] = old;
      const gone = new Set(old.map((e) => e.id));
      const entry: MarkEntry = {
        ...clean,
        id: first.id,
        ts: first.ts,
        createdAt: first.createdAt,
        updatedAt: now,
      };
      // A question's own redo keeps its progress, whichever of the logs it came from.
      const mine = s.redoItems.filter(
        (i) => i.entryId === first.id || (gone.has(i.entryId) && !!i.lostQuestionId),
      );
      const redo = reconcileRedoItems(first, entry, mine, { examDate, now, newId: uuid });
      return {
        state: {
          entries: s.entries.flatMap((e) =>
            e.id === first.id ? [entry] : gone.has(e.id) ? [] : [e],
          ),
          redoItems: [...s.redoItems.filter((i) => !gone.has(i.entryId)), ...redo],
        },
        result: { entry, redo },
      };
    },
    now,
    uid,
  );
}

export type DeletedMarkEntry = { entry: MarkEntry; redo: RedoItem[] };

/** Deletes a log and its redo items. Keep the result to offer Undo (restoreMarkEntry). */
export async function deleteMarkEntry(id: string): Promise<DeletedMarkEntry | null> {
  return mutateMarks((s) => {
    const entry = s.entries.find((e) => e.id === id);
    if (!entry) return null;
    return {
      state: {
        entries: s.entries.filter((e) => e.id !== id),
        redoItems: s.redoItems.filter((i) => i.entryId !== id),
      },
      result: { entry, redo: s.redoItems.filter((i) => i.entryId === id) },
    };
  });
}

/** Undo for deleteMarkEntry. */
export async function restoreMarkEntry(deleted: DeletedMarkEntry): Promise<void> {
  await mutateMarks((s) =>
    s.entries.some((e) => e.id === deleted.entry.id)
      ? null
      : {
          state: {
            entries: [...s.entries, deleted.entry],
            redoItems: [...s.redoItems, ...deleted.redo],
          },
          result: undefined,
        },
  );
}

function changeRedo<T>(
  id: string,
  change: (item: RedoItem) => { item: RedoItem; result: T } | null,
  uid: string | null = getActiveUserId(),
): Promise<T | null> {
  return mutateMarks(
    (s) => {
      const cur = s.redoItems.find((i) => i.id === id);
      const out = cur ? change(cur) : null;
      if (!out) return null;
      return {
        state: { ...s, redoItems: s.redoItems.map((i) => (i.id === id ? out.item : i)) },
        result: out.result,
      };
    },
    Date.now(),
    uid,
  );
}

/**
 * One attempt. "Got full marks" → pass item.outOf; "Dropped some" → the keypad value. Returns what
 * the toast needs; null if the item isn't open any more.
 */
export async function recordRedoTry(
  item: Pick<RedoItem, 'id' | 'subjectId' | 'paperId'>,
  got: number,
): Promise<{ item: RedoItem; outcome: RedoOutcome } | null> {
  const uid = getActiveUserId();
  const examDate = await examDateFor(item);
  return changeRedo(
    item.id,
    (cur) => {
      if (cur.status !== 'open') return null;
      const out = applyRedoTry(cur, got, { examDate, now: Date.now() });
      return { item: out.item, result: out };
    },
    uid,
  );
}

/**
 * Undo for recordRedoTry ("Got full marks" tapped by mistake): `before` is the item as it was,
 * `after` the one recordRedoTry returned. Does nothing once something else has happened to it.
 */
export async function undoRedoTry(before: RedoItem, after: RedoItem): Promise<void> {
  await changeRedo(before.id, (cur) =>
    cur.updatedAt === after.updatedAt ? { item: before, result: undefined } : null,
  );
}

/** "Not now". Returns the new due date. */
export async function snoozeRedo(
  item: Pick<RedoItem, 'id' | 'subjectId' | 'paperId'>,
): Promise<string | null> {
  const uid = getActiveUserId();
  const [examDate, config] = await Promise.all([examDateFor(item), loadPlanConfig()]);
  return changeRedo(
    item.id,
    (cur) => {
      if (cur.status !== 'open') return null;
      const next = snoozeRedoItem(cur, {
        examDate,
        now: Date.now(),
        studyDays: config.studyDays,
      });
      return { item: next, result: next.dueDate };
    },
    uid,
  );
}

/** "Remove". Undo with undoRemoveRedo(id). */
export async function removeRedo(id: string): Promise<void> {
  await changeRedo(id, (i) =>
    i.status === 'open'
      ? { item: { ...i, status: 'removed', updatedAt: Date.now() }, result: undefined }
      : null,
  );
}

export async function undoRemoveRedo(id: string): Promise<void> {
  await changeRedo(id, (i) =>
    i.status === 'removed'
      ? { item: { ...i, status: 'open', updatedAt: Date.now() }, result: undefined }
      : null,
  );
}
