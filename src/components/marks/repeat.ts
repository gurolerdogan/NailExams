import { REPEAT_COPY } from '../../constants/marksCopy';
import type { MarkEntry } from '../../types/marks';
import { redoList } from '../../utils/marksReadiness';
import { questionsOf, sittingKey } from '../../utils/markLedger';
import {
  draftFromEntry,
  droppedMarks,
  namesQuestions,
  type LogContext,
  type LogDraft,
} from './logDraft';

/** Questions the student is about to log that are already in the mark bank. Pure. */
export type Repeat = {
  /** The answer holds for exactly these questions of this paper. */
  id: string;
  /** Older logs with some of these questions, newest first. */
  logs: MarkEntry[];
  /** Every question of the new log was logged before. */
  all: boolean;
  /**
   * "I'm fixing my old log": the logs this one takes the place of, when it has everything they had.
   * When it has only part of it, the old log to open instead.
   */
  same: { open: string } | { replace: string[] };
  /** Something from those logs can be redone now. */
  redo: boolean;
};

const equal = (a: number[], b: number[]) => a.length === b.length && a.every((q, i) => q === b[i]);

export function findRepeat(ctx: LogContext, d: LogDraft): Repeat | null {
  if (!d.subjectId || !d.paperId) return null;
  const sitting = {
    ...d,
    subjectId: d.subjectId,
    paperId: d.paperId,
    lostQuestions: d.rows,
  };
  const key = sittingKey(sitting);
  const mine = questionsOf(sitting);
  if (!key || !mine) return null;
  const old = ctx.entries
    .filter((e) => sittingKey(e) === key)
    .map((e) => {
      const qs = questionsOf(e) ?? [];
      return { e, qs, shared: qs.filter((q) => mine.includes(q)).length };
    })
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.e.ts - a.e.ts || b.e.createdAt - a.e.createdAt);
  if (old.length === 0) return null;

  const twin = old.find((x) => (x.e.kind === 'paper' && d.kind === 'paper') || equal(x.qs, mine));
  const covers = old.every((x) => x.shared === x.qs.length);
  const closest = old.reduce((best, x) => (x.shared > best.shared ? x : best));
  const ids = new Set(old.map((x) => x.e.id));
  const seen = new Set(old.flatMap((x) => x.qs));
  return {
    id: `${key}:${mine.join(',')}`,
    logs: old.map((x) => x.e),
    all: mine.every((q) => seen.has(q)),
    same: twin ? { replace: [twin.e.id] } : covers ? { replace: [...ids] } : { open: closest.e.id },
    redo: redoList(ctx.model, (i) => ids.has(i.entryId)).due.length > 0,
  };
}

const shortDay = (ts: number) =>
  new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "Q1–5, 14 Dec: 26/33". */
export function repeatLine(e: MarkEntry): string {
  const what = e.kind === 'paper' ? REPEAT_COPY.whole : (e.questions ?? '');
  return REPEAT_COPY.line(what, shortDay(e.ts), e.earned, e.available);
}

/**
 * The new log takes the old one's place, with the score just typed: keep the questions and topics
 * already tapped there, if none are yet.
 */
export function keepOldDetails(ctx: LogContext, d: LogDraft, ids: string[]): LogDraft {
  const logs = ids.flatMap((id) => ctx.entries.find((e) => e.id === id) ?? []);
  if (d.kind === 'paper') {
    const seen = new Set<string>();
    const rows = logs
      .flatMap((e) => e.lostQuestions)
      .filter((r) => !seen.has(r.q) && !!seen.add(r.q));
    const timed = d.timed ?? logs.find((e) => e.timed != null)?.timed;
    return {
      ...d,
      ...(d.rows.length === 0 ? { rows } : {}),
      ...(timed != null ? { timed } : {}),
    };
  }
  if (d.tags.length > 0 || d.rows.length > 0) return d;
  const rows = logs.flatMap((e) => e.lostQuestions).filter((r) => /^\d+$/.test(r.q));
  if (namesQuestions(d) && rows.length > 0) {
    const lost = rows.reduce((n, r) => n + r.lost, 0);
    return { ...d, rows, rowsSet: lost <= droppedMarks(d) };
  }
  const old = logs.filter((e) => e.kind === 'quick');
  const manual: Record<string, number> = {};
  const tags: LogDraft['tags'] = [];
  for (const e of old) {
    for (const t of draftFromEntry(e).tags) {
      if (!tags.some((x) => x.topicId === t.topicId)) tags.push(t);
    }
    for (const t of e.topicTags) manual[t.topicId] = (manual[t.topicId] ?? 0) + t.lost;
  }
  if (tags.length === 0) return d;
  // Fewer marks dropped now than back then: they fixed it, so let the marks be split again.
  const fits = Object.values(manual).reduce((n, x) => n + x, 0) <= droppedMarks(d);
  return { ...d, tags, manual: fits ? manual : null, byTopic: true };
}
