import { loadSubjects, loadTopics } from '../../services/storage/nailexamsStorage';
import { loadMarks } from '../../services/storage/marksStorage';
import { loadMarksModel } from '../../services/marks/loadMarksModel';
import { ensureToday } from '../../services/today/todayService';
import type { LogMarksParams } from '../../navigation/marksLauncher';
import type { TodayItem } from '../../types/today';
import { draftFromEntry, lastPaper, LAST_PAPER_HOURS, newDraft } from './logDraft';
import type { LogContext, LogDraft } from './logDraft';

export async function loadLogContext(): Promise<LogContext> {
  const [model, subjects, topics, entries] = await Promise.all([
    loadMarksModel(),
    loadSubjects(),
    loadTopics(),
    loadMarks(),
  ]);
  return { model, subjects, topics, entries };
}

/** First Today item that is still open. A problem with Today must never stop a log. */
async function firstTodayItem(): Promise<TodayItem | null> {
  try {
    const { items } = await ensureToday();
    return items.find((i) => !i.done && i.item.type !== 'review')?.item ?? null;
  } catch {
    return null;
  }
}

/** The starting draft; null when the log to edit is gone. */
export async function startDraft(
  ctx: LogContext,
  params: LogMarksParams,
  now: number,
): Promise<LogDraft | null> {
  if (params.entryId) {
    const entry = ctx.entries.find((e) => e.id === params.entryId);
    return entry ? draftFromEntry(entry) : null;
  }
  const fresh = params.subjectId || lastPaper(ctx, now - LAST_PAPER_HOURS * 3600_000);
  return newDraft(ctx, params, { now, today: fresh ? null : await firstTodayItem() });
}
