import type { LostReason, MarkEntry, RedoItem, RedoReason } from '../types/marks';
import { daysBetween, toISODate } from './examDates';
import { addDays, nextStudyDay } from './studyDays';

/**
 * Redo queue (ux.md §3). Pure: no storage, no clock. Every question with dropped marks comes back
 * on a schedule until it gets full marks often enough.
 */

const LONG = [2, 7, 21];
const SHORT = [3, 10];
/** Days after dropping marks again on a redo. */
export const RETRY_DAYS = 2;

/** Gaps in days. Their number = full-mark redos needed to clear the item. */
export function redoSchedule(reason: RedoReason): readonly number[] {
  return reason === 'careless' || reason === 'misread' ? SHORT : LONG;
}

/**
 * Days to wait, squeezed to the exam: a date on or after the exam becomes
 * min(step, floor((exam − from) / 2)); never later than 2 days before the exam; within 2 days → 0.
 * `examDate` null or already past → the plain gap.
 */
export function squeezedGap(stepDays: number, fromISO: string, examDate: string | null): number {
  const left = examDate ? daysBetween(fromISO, examDate) : -1;
  if (left < 0) return stepDays;
  const days = stepDays >= left ? Math.min(stepDays, Math.floor(left / 2)) : stepDays;
  return Math.max(0, Math.min(days, left - 2));
}

const REASON_RANK: LostReason[] = ['didnt_know', 'misread', 'careless'];

/** Worst given reason ("didn't know" first); none given → 'unknown' (long schedule). */
function worstReason(reasons: (LostReason | undefined)[]): RedoReason {
  return (REASON_RANK.find((r) => reasons.includes(r)) as RedoReason | undefined) ?? 'unknown';
}

type RedoSeed = Omit<
  RedoItem,
  'id' | 'step' | 'dueDate' | 'status' | 'tries' | 'createdAt' | 'updatedAt'
>;

const seedKey = (s: Pick<RedoItem, 'lostQuestionId'>) => s.lostQuestionId ?? '';

/**
 * The redo items an entry should have: one per question with dropped marks. A quick log also gets
 * one for the marks nobody put on a question (all of them, when no question was named).
 */
export function redoSeeds(entry: MarkEntry): RedoSeed[] {
  const base = {
    entryId: entry.id,
    subjectId: entry.subjectId,
    paperId: entry.paperId,
    ...(entry.series ? { series: entry.series } : {}),
  };
  const rows = entry.lostQuestions
    .filter((q) => q.lost > 0 && q.reason !== 'time')
    .map((q) => ({
      ...base,
      lostQuestionId: q.id,
      topicIds: q.topicId ? [q.topicId] : [],
      label: /^q/i.test(q.q) ? q.q : `Q${q.q}`,
      outOf: Math.max(q.outOf ?? q.lost, q.lost),
      lostAtLog: q.lost,
      reason: worstReason([q.reason]),
    }));
  if (entry.kind === 'paper') return rows;
  const named = entry.lostQuestions.reduce((n, q) => n + q.lost, 0);
  const dropped = entry.available - entry.earned - named;
  if (dropped <= 0) return rows;
  const lossy = entry.topicTags.filter((t) => t.lost > 0);
  const toTime = lossy.filter((t) => t.reason === 'time').reduce((n, t) => n + t.lost, 0);
  if (toTime >= dropped) return rows; // all of it was time: a timing note, not a redo
  const kept = lossy.filter((t) => t.reason !== 'time');
  // The job is the questions that lost marks, not the whole chunk, so it's scored on those marks.
  const questions = entry.questions?.trim();
  return [
    ...rows,
    {
      ...base,
      topicIds: kept.map((t) => t.topicId),
      label: named
        ? `${dropped} other mark${dropped === 1 ? '' : 's'} you dropped`
        : questions
          ? questions.replace(/^(?=\d)/, 'Q')
          : `${dropped} mark${dropped === 1 ? '' : 's'} you dropped`,
      outOf: dropped,
      lostAtLog: dropped,
      reason: worstReason(kept.map((t) => t.reason)),
    },
  ];
}

const dayOf = (ts: number) => toISODate(new Date(ts));

function itemFromSeed(
  seed: RedoSeed,
  entry: MarkEntry,
  opts: { examDate: string | null; now: number; newId: () => string },
): RedoItem {
  const logDay = dayOf(entry.ts);
  return {
    ...seed,
    id: opts.newId(),
    step: 0,
    dueDate: addDays(logDay, squeezedGap(redoSchedule(seed.reason)[0], logDay, opts.examDate)),
    status: 'open',
    tries: [],
    createdAt: opts.now,
    updatedAt: opts.now,
  };
}

export function createRedoItems(
  entry: MarkEntry,
  opts: { examDate: string | null; now: number; newId: () => string },
): RedoItem[] {
  return redoSeeds(entry).map((s) => itemFromSeed(s, entry, opts));
}

/**
 * The entry's redo items after an edit. Progress (tries, step, status) is kept for questions that
 * are still there; items for removed rows go; new rows get new items. An item that was already
 * pruned (cleared long ago) is not created again.
 */
export function reconcileRedoItems(
  before: MarkEntry,
  after: MarkEntry,
  existing: RedoItem[],
  opts: { examDate: string | null; now: number; newId: () => string },
): RedoItem[] {
  const had = new Set(redoSeeds(before).map(seedKey));
  const byKey = new Map(existing.map((i) => [seedKey(i), i]));
  const out: RedoItem[] = [];
  for (const seed of redoSeeds(after)) {
    const cur = byKey.get(seedKey(seed));
    if (!cur) {
      if (!had.has(seedKey(seed))) out.push(itemFromSeed(seed, after, opts));
      continue;
    }
    const { series: _oldSeries, ...rest } = cur;
    const next: RedoItem = { ...rest, ...seed, updatedAt: opts.now };
    next.step = Math.min(next.step, redoSchedule(next.reason).length - 1);
    const rescheduled =
      cur.status === 'open' &&
      cur.tries.length === 0 &&
      (cur.reason !== next.reason ||
        cur.paperId !== next.paperId ||
        dayOf(before.ts) !== dayOf(after.ts));
    // Cleared, but the log now says more marks were dropped than were redone: back on the list.
    const reopened = cur.status === 'cleared' && next.lostAtLog > cur.lostAtLog;
    if (reopened) {
      next.status = 'open';
      next.step = 0;
    }
    if (rescheduled || reopened) next.dueDate = itemFromSeed(seed, after, opts).dueDate;
    out.push(next);
  }
  return out;
}

export type RedoOutcome =
  /** Full marks, comes back. Toast: "Nice. Back in {backInDays} days." */
  | { result: 'full'; cleared: false; backInDays: number }
  /** Full marks on the last step. Toast: "Won back {wonBack} marks." */
  | { result: 'full'; cleared: true; wonBack: number }
  /** Dropped marks again. Toast: "Logged. It'll come back in {backInDays} days." */
  | { result: 'partial'; cleared: false; backInDays: number };

/** One redo attempt. `got` ≥ outOf = full marks. A redo never comes back on the same day. */
export function applyRedoTry(
  item: RedoItem,
  got: number,
  opts: { examDate: string | null; now: number },
): { item: RedoItem; outcome: RedoOutcome } {
  const today = dayOf(opts.now);
  const score = Math.min(item.outOf, Math.max(0, Math.round(got) || 0));
  const tries = [...item.tries, { ts: opts.now, got: score }];
  const next = { ...item, tries, updatedAt: opts.now };
  const steps = redoSchedule(item.reason);
  const full = score >= item.outOf;
  if (full && item.step >= steps.length - 1) {
    const cleared: RedoItem = { ...next, status: 'cleared' };
    return {
      item: cleared,
      outcome: { result: 'full', cleared: true, wonBack: wonBackFor(cleared) },
    };
  }
  const step = full ? item.step + 1 : 0;
  const gap = full ? steps[step] : RETRY_DAYS;
  const backInDays = Math.max(1, squeezedGap(gap, today, opts.examDate));
  return {
    item: { ...next, step, dueDate: addDays(today, backInDays) },
    outcome: full
      ? { result: 'full', cleared: false, backInDays }
      : { result: 'partial', cleared: false, backInDays },
  };
}

/** "Not now": the next study day, or tomorrow when that would be on or after the exam. */
export function snoozeRedoItem(
  item: RedoItem,
  opts: { examDate: string | null; now: number; studyDays: readonly number[] },
): RedoItem {
  const today = dayOf(opts.now);
  let due = nextStudyDay(today, opts.studyDays);
  if (opts.examDate && opts.examDate >= today && due >= opts.examDate) due = addDays(today, 1);
  return { ...item, dueDate: due, updatedAt: opts.now };
}

/**
 * Stored due date, pulled in when the exam date was added or moved after the item was scheduled:
 * never later than 2 days before the exam. Tomorrow or earlier is left alone, so "Not now" holds.
 */
export function effectiveDueDate(
  item: Pick<RedoItem, 'dueDate'>,
  examDate: string | null,
  todayISO: string,
): string {
  if (!examDate || examDate < todayISO || item.dueDate <= addDays(todayISO, 1)) return item.dueDate;
  const latest = addDays(examDate, -2);
  const capped = latest < todayISO ? todayISO : latest;
  return item.dueDate < capped ? item.dueDate : capped;
}

/** Open, due, and not already tried today. */
export function isRedoDue(item: RedoItem, examDate: string | null, todayISO: string): boolean {
  if (item.status !== 'open') return false;
  if (item.tries.some((t) => dayOf(t.ts) === todayISO)) return false;
  return effectiveDueDate(item, examDate, todayISO) <= todayISO;
}

/** For "Redo {step} of {total}", or "Try {tryNo}" after dropping marks on the last attempt. */
export function redoProgress(item: RedoItem): {
  step: number;
  total: number;
  retry: boolean;
  tryNo: number;
} {
  const last = item.tries[item.tries.length - 1];
  return {
    step: item.step + 1,
    total: redoSchedule(item.reason).length,
    retry: item.status === 'open' && !!last && last.got < item.outOf,
    tryNo: item.tries.length + 1,
  };
}

/** From a quick log without questions: we know the marks dropped, but not which questions or what they were worth. */
export const isQuickRedo = (item: Pick<RedoItem, 'lostQuestionId'>) => !item.lostQuestionId;

/**
 * Estimated minutes: 1.5 × the question's marks, at least 5. From a quick log: 1.5 × the marks
 * dropped, at least 10, because the questions they were in are worth more than that.
 */
export function redoMinutes(
  item: Pick<RedoItem, 'outOf' | 'lostAtLog' | 'lostQuestionId'>,
): number {
  return isQuickRedo(item)
    ? Math.max(10, Math.round(1.5 * item.lostAtLog))
    : Math.max(5, Math.round(1.5 * item.outOf));
}

/** Marks won back on one item: what was dropped at the log, counted once, when the item clears. */
export function wonBackFor(item: Pick<RedoItem, 'status' | 'lostAtLog'>): number {
  return item.status === 'cleared' ? item.lostAtLog : 0;
}

/** When a cleared item cleared (its last try); null while it isn't. */
export function clearedAt(item: Pick<RedoItem, 'status' | 'tries'>): number | null {
  return item.status === 'cleared' ? (item.tries[item.tries.length - 1]?.ts ?? null) : null;
}
