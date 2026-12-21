import type {
  EvidenceSource,
  LostQuestion,
  LostReason,
  MarkEntry,
  MarkEntryDraft,
} from '../../types/marks';
import type { Subject, Topic } from '../../types/models';
import type { TodayItem } from '../../types/today';
import type { LogMarksParams } from '../../navigation/marksLauncher';
import { paperShortLabel } from '../../data/paperMap';
import { questionMarks } from '../../data/paperQuestions';
import { questionTopics } from '../../data/questionTopics';
import { SOURCE_LABEL } from '../../constants/marksCopy';
import { validateMarks, type MarksError } from '../../services/marks/marksService';
import { parseQuestions } from '../../utils/markLedger';
import { paperRowFor, type MarksModel, type PaperMarks } from '../../utils/marksReadiness';
import { seriesLabel, seriesOptions, suggestSeries } from '../../utils/series';
import { subjectDisplayName } from '../../utils/subjectDisplay';

/** What the log sheet is editing, and the rules for its defaults. Pure: no storage, no React. */

export type LogContext = {
  model: MarksModel;
  subjects: Subject[];
  topics: Topic[];
  /** Every stored log, hidden papers included. */
  entries: MarkEntry[];
};

export type LogDraft = {
  kind: 'quick' | 'paper';
  subjectId: string | null;
  paperId: string | null;
  source: EvidenceSource;
  series?: string;
  questions: string;
  /** Keypad text, so "empty" and 0 stay different. */
  got: string;
  outOf: string;
  /** The student typed "out of": defaults leave it alone. */
  outOfTyped: boolean;
  timed?: boolean;
  /** Quick log, in tap order. */
  tags: { topicId: string; reason?: LostReason }[];
  /** Marks per topic once a stepper was used; null = split evenly. */
  manual: Record<string, number> | null;
  /** Whole paper. */
  rows: LostQuestion[];
};

export const EMPTY_DRAFT: LogDraft = {
  kind: 'quick',
  subjectId: null,
  paperId: null,
  source: 'past_paper',
  questions: '',
  got: '',
  outOf: '',
  outOfTyped: false,
  tags: [],
  manual: null,
  rows: [],
};

/** "Last paper" wins over Today's first item for this long. */
export const LAST_PAPER_HOURS = 3;

export const toNumber = (text: string): number | null => (text === '' ? null : Number(text));

export function draftError(d: Pick<LogDraft, 'got' | 'outOf'>): MarksError | null {
  return validateMarks(toNumber(d.got), toNumber(d.outOf));
}

/** Marks dropped; 0 until the marks are valid. */
export function droppedMarks(d: Pick<LogDraft, 'got' | 'outOf'>): number {
  return draftError(d) ? 0 : Number(d.outOf) - Number(d.got);
}

/**
 * Dropped marks per tapped topic, in tap order: one topic takes them all, several share them evenly
 * (the first ones take the remainder). Stepper values win, cut back when the total shrank.
 */
export function splitLost(d: LogDraft): Record<string, number> {
  const dropped = droppedMarks(d);
  const out: Record<string, number> = {};
  let left = dropped;
  d.tags.forEach(({ topicId }, i) => {
    const even = Math.floor(dropped / d.tags.length) + (i < dropped % d.tags.length ? 1 : 0);
    out[topicId] = Math.min(left, d.manual ? (d.manual[topicId] ?? 0) : even);
    left -= out[topicId];
  });
  return out;
}

export function untaggedMarks(d: LogDraft): number {
  return droppedMarks(d) - Object.values(splitLost(d)).reduce((n, x) => n + x, 0);
}

export function toggleTopic(d: LogDraft, topicId: string): LogDraft {
  if (d.tags.some((t) => t.topicId === topicId)) {
    const tags = d.tags.filter((t) => t.topicId !== topicId);
    return { ...d, tags, manual: tags.length > 1 ? d.manual : null };
  }
  // After a stepper was used, a new topic takes what is left over.
  const manual = d.manual && { ...splitLost(d), [topicId]: untaggedMarks(d) };
  return { ...d, tags: [...d.tags, { topicId }], manual };
}

export function stepTopic(d: LogDraft, topicId: string, by: 1 | -1): LogDraft {
  const split = splitLost(d);
  if (by > 0 ? untaggedMarks(d) === 0 : split[topicId] === 0) return d;
  return { ...d, manual: { ...split, [topicId]: split[topicId] + by } };
}

/** Tapping the same reason again clears it. */
export function setTopicReason(d: LogDraft, topicId: string, reason: LostReason): LogDraft {
  return {
    ...d,
    tags: d.tags.map((t) =>
      t.topicId === topicId ? { topicId, ...(t.reason === reason ? {} : { reason }) } : t,
    ),
  };
}

// ─── Papers and defaults ───────────────────────────────────────────────────────

const newestFirst = (a: MarkEntry, b: MarkEntry) => b.createdAt - a.createdAt || b.ts - a.ts;

const logsFor = (entries: MarkEntry[], subjectId: string, paperId: string) =>
  entries.filter((e) => e.subjectId === subjectId && e.paperId === paperId).sort(newestFirst);

export function visiblePapers(ctx: Pick<LogContext, 'model'>, subjectId?: string): PaperMarks[] {
  return ctx.model.papers.filter(
    (p) => !p.hidden && (subjectId == null || p.subjectId === subjectId),
  );
}

/** The draft's paper row (hidden ones too), or the subject's "Whole subject" row. */
export function rowOf(
  ctx: Pick<LogContext, 'model'>,
  d: Pick<LogDraft, 'subjectId' | 'paperId'>,
): PaperMarks | null {
  if (!d.subjectId || !d.paperId) return null;
  return paperRowFor(ctx.model, { subjectId: d.subjectId, paperId: d.paperId });
}

/** "Maths · P3"; the short label is left out for "Whole subject". */
export function paperTitle(row: PaperMarks | null): string {
  if (!row) return '';
  return [subjectDisplayName(row.subjectName), paperShortLabel(row.paper)]
    .filter(Boolean)
    .join(' · ');
}

export function sourceLabel(d: Pick<LogDraft, 'source' | 'series'>): string | null {
  if (d.source !== 'past_paper') return SOURCE_LABEL[d.source];
  return d.series ? seriesLabel(d.series) : null;
}

/**
 * Series for a paper: the one used last, or, when that was already logged as a whole paper (or the
 * paper was never logged), the series worth suggesting next.
 */
function defaultSource(ctx: LogContext, row: PaperMarks): Pick<LogDraft, 'source' | 'series'> {
  const logs = logsFor(ctx.entries, row.subjectId, row.paper.id);
  const last = logs[0];
  const whole = new Set(logs.flatMap((e) => (e.kind === 'paper' && e.series ? [e.series] : [])));
  // A new spec with no sitting yet only has sample papers.
  if (!last && seriesOptions(row.paper, ctx.model.todayISO).length === 0)
    return { source: 'specimen', series: undefined };
  const suggested = {
    source: 'past_paper' as const,
    series: suggestSeries(row.paper, whole, ctx.model.todayISO),
  };
  if (!last) return suggested;
  if (last.source === 'past_paper') {
    if (!last.series) return { source: 'past_paper', series: undefined };
    return whole.has(last.series) ? suggested : { source: 'past_paper', series: last.series };
  }
  return last.kind === 'paper' ? suggested : { source: last.source, series: undefined };
}

/** Marks for Q1, Q2 … of the draft's paper, when it is a sitting we have. */
export function draftQuestionMarks(
  d: Pick<LogDraft, 'source' | 'paperId' | 'series'>,
): number[] | undefined {
  return d.source === 'past_paper' ? questionMarks(d.paperId, d.series) : undefined;
}

/** [4, 5, 6, 9] → "Q4–6, 9". */
export function formatQuestions(picked: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const q of [...new Set(picked)].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1];
    if (last && q === last[1] + 1) last[1] = q;
    else runs.push([q, q]);
  }
  const text = runs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
  return text && `Q${text}`;
}

/**
 * The questions ticked on the paper's own list. Null when we don't have the paper, or when the log
 * says something a tick can't ("6b" typed in an older log): the text box is shown instead.
 */
export function pickedQuestions(d: LogDraft): number[] | null {
  const worth = d.kind === 'quick' ? draftQuestionMarks(d) : undefined;
  return worth ? parseQuestions(d.questions, worth.length) : null;
}

/**
 * Topics of the ticked questions (or of question `q`), when the sitting's questions are labelled.
 * Undefined = show all the paper's topics.
 */
export function draftTopicIds(
  ctx: Pick<LogContext, 'model'>,
  d: LogDraft,
  q?: number,
): string[] | undefined {
  const labels = d.source === 'past_paper' ? questionTopics(d.paperId, d.series) : undefined;
  const qs = q ? [q] : d.kind === 'quick' ? (pickedQuestions(d) ?? []) : [];
  const names = new Set(qs.flatMap((n) => labels?.[n - 1] ?? []).map((t) => t.topic));
  const ids = (rowOf(ctx, d)?.topics ?? []).filter((t) => names.has(t.name)).map((t) => t.id);
  return ids.length > 0 && ids.length === names.size ? ids : undefined;
}

/** Ticks or unticks a question; "out of" follows, even if it was typed before. */
export function toggleQuestion(ctx: LogContext, d: LogDraft, q: number): LogDraft {
  const picked = pickedQuestions(d) ?? [];
  const next = picked.includes(q) ? picked.filter((x) => x !== q) : [...picked, q];
  return withOutOf(ctx, { ...d, questions: formatQuestions(next), outOfTyped: false });
}

/**
 * After a move: ticks stay when only the year changed (the student did those questions, just picked
 * the wrong year first), cut to what that sitting has. On another paper they go.
 */
function moveTicks(before: LogDraft, after: LogDraft): LogDraft {
  const had = draftQuestionMarks(before);
  const ticked = had && parseQuestions(before.questions, had.length);
  if (!ticked?.length) return after;
  if (before.paperId !== after.paperId) return { ...after, questions: '', outOfTyped: false };
  const count = draftQuestionMarks(after)?.length ?? Infinity;
  return { ...after, questions: formatQuestions(ticked.filter((q) => q <= count)) };
}

/** Moves the draft to another year or kind of paper. */
export function setSource(
  ctx: LogContext,
  d: LogDraft,
  source: EvidenceSource,
  series?: string,
): LogDraft {
  return withOutOf(ctx, moveTicks(d, { ...d, source, series }));
}

const normQuestions = (q: string) => q.toLowerCase().replace(/[\s.]/g, '').replace(/[–—]/g, '-');

/**
 * Fills "out of" unless the student typed it. Whole paper: the paper's total. Quick log: what the
 * ticked questions are worth, or (a paper whose questions we don't have) what the same chunk (paper, series, questions) was out of last time.
 */
export function withOutOf(ctx: LogContext, d: LogDraft): LogDraft {
  if (d.outOfTyped || !d.subjectId || !d.paperId) return d;
  const logs = logsFor(ctx.entries, d.subjectId, d.paperId).filter((e) => e.kind === d.kind);
  let outOf: number | undefined;
  if (d.kind === 'paper') {
    outOf = rowOf(ctx, d)?.paper.totalMarks ?? logs[0]?.available;
  } else if (pickedQuestions(d)?.length) {
    const worth = draftQuestionMarks(d)!;
    outOf = pickedQuestions(d)!.reduce((n, q) => n + worth[q - 1], 0);
  } else if (d.questions.trim()) {
    const q = normQuestions(d.questions);
    outOf = logs.find(
      (e) =>
        e.source === d.source && e.series === d.series && normQuestions(e.questions ?? '') === q,
    )?.available;
  }
  return { ...d, outOf: outOf ? String(outOf) : '' };
}

/** Moves the draft to a paper: its series default, its topics only, its "out of". */
export function setPaper(ctx: LogContext, d: LogDraft, row: PaperMarks): LogDraft {
  if (d.subjectId === row.subjectId && d.paperId === row.paper.id) return d;
  const ids = new Set(row.topics.map((t) => t.id));
  const tags = d.tags.filter((t) => ids.has(t.topicId));
  const moved: LogDraft = {
    ...d,
    subjectId: row.subjectId,
    paperId: row.paper.id,
    ...defaultSource(ctx, row),
    tags,
    manual: tags.length === d.tags.length ? d.manual : null,
    rows: d.rows.map((r) => {
      if (!r.topicId || ids.has(r.topicId)) return r;
      const { topicId: _gone, ...rest } = r;
      return rest;
    }),
  };
  return withOutOf(ctx, moveTicks(d, moved));
}

/** Which paper to start on when only the subject (or a topic in it) is known. */
export function guessPaper(
  ctx: LogContext,
  subjectId: string,
  topicId?: string,
): PaperMarks | null {
  const all = visiblePapers(ctx, subjectId);
  const withTopic = topicId ? all.filter((p) => p.topics.some((t) => t.id === topicId)) : [];
  const papers = withTopic.length > 0 ? withTopic : all;
  const last = ctx.entries
    .filter((e) => papers.some((p) => p.subjectId === e.subjectId && p.paper.id === e.paperId))
    .sort(newestFirst)[0];
  if (last) return papers.find((p) => p.paper.id === last.paperId) ?? null;
  const next = papers
    .filter((p) => p.daysUntil != null && p.daysUntil >= 0)
    .sort((a, b) => a.daysUntil! - b.daysUntil!)[0];
  if (next) return next;
  return papers.length === 1 || topicId ? (papers[0] ?? null) : null;
}

/** The last paper logged, when it's still one of the student's visible papers. */
export function lastPaper(ctx: LogContext, sinceTs = 0): PaperMarks | null {
  const visible = visiblePapers(ctx);
  const last = [...ctx.entries].sort(newestFirst)[0];
  if (!last || last.createdAt < sinceTs) return null;
  return visible.find((p) => p.subjectId === last.subjectId && p.paper.id === last.paperId) ?? null;
}

/**
 * A new log. Params win; otherwise the last paper if it was logged in the past 3 hours, then the
 * first open Today item, then the last paper at all. No paper → the sheet starts in the picker.
 */
export function newDraft(
  ctx: LogContext,
  params: LogMarksParams,
  opts: { now: number; today?: TodayItem | null },
): LogDraft {
  const { subjectId, paperId, topicId, series, source, questions } = params;
  const row = subjectId
    ? (paperId &&
        ctx.model.papers.find((p) => p.subjectId === subjectId && p.paper.id === paperId)) ||
      guessPaper(ctx, subjectId, topicId)
    : (lastPaper(ctx, opts.now - LAST_PAPER_HOURS * 3600_000) ??
      (opts.today ? rowOf(ctx, opts.today) : null) ??
      lastPaper(ctx) ??
      onlyPaper(ctx));
  const start: LogDraft = {
    ...EMPTY_DRAFT,
    kind: params.kind ?? 'quick',
    subjectId: subjectId ?? onlySubject(ctx),
  };
  if (!row) return start;
  let d = setPaper(ctx, { ...start, subjectId: null }, row);
  if (series) d = { ...d, source: 'past_paper', series };
  else if (source) d = { ...d, source, series: undefined };
  if (questions) d = { ...d, questions };
  if (topicId && ctx.topics.some((t) => t.id === topicId && t.subjectId === row.subjectId)) {
    d = { ...d, tags: [{ topicId }] };
  }
  return withOutOf(ctx, d);
}

const onlyPaper = (ctx: LogContext) => {
  const all = visiblePapers(ctx);
  return all.length === 1 ? all[0] : null;
};

/** One subject: no need to ask which. */
const onlySubject = (ctx: LogContext) => {
  const ids = new Set(visiblePapers(ctx).map((p) => p.subjectId));
  return ids.size === 1 ? [...ids][0] : null;
};

/** The tour's made-up log, on one of the student's own papers. It is only looked at, never saved. */
export function exampleDraft(ctx: LogContext, start: LogDraft): LogDraft {
  const row = rowOf(ctx, start) ?? visiblePapers(ctx)[0];
  if (!row) return start;
  const d = setPaper(ctx, EMPTY_DRAFT, row);
  const known = draftQuestionMarks(d);
  const example: LogDraft = known
    ? withOutOf(ctx, { ...d, questions: formatQuestions([1, 2, 3]) })
    : { ...d, questions: 'Q1–3', outOf: '15', outOfTyped: true };
  const outOf = Number(example.outOf);
  // Some papers open with 1-mark questions: 2 out of 3 there, never 0.
  return { ...example, got: String(outOf - Math.min(4, Math.ceil(outOf / 3))) };
}

/** An existing log, ready to edit. */
export function draftFromEntry(e: MarkEntry): LogDraft {
  const tags = e.topicTags.map((t) => ({
    topicId: t.topicId,
    ...(t.reason ? { reason: t.reason } : {}),
  }));
  const d: LogDraft = {
    kind: e.kind,
    subjectId: e.subjectId,
    paperId: e.paperId,
    source: e.source,
    series: e.series,
    questions: e.questions ?? '',
    got: String(e.earned),
    outOf: String(e.available),
    outOfTyped: true,
    timed: e.timed,
    tags,
    manual: null,
    rows: e.lostQuestions,
  };
  const split = splitLost(d);
  return e.topicTags.every((t) => split[t.topicId] === t.lost)
    ? d
    : { ...d, manual: Object.fromEntries(e.topicTags.map((t) => [t.topicId, t.lost])) };
}

/** Null while it can't be saved (no paper, or marks missing / not valid). */
export function toEntryDraft(d: LogDraft): MarkEntryDraft | null {
  if (!d.subjectId || !d.paperId || draftError(d)) return null;
  const split = splitLost(d);
  const paper = d.kind === 'paper';
  return {
    subjectId: d.subjectId,
    paperId: d.paperId,
    kind: d.kind,
    source: d.source,
    ...(d.series ? { series: d.series } : {}),
    ...(!paper && d.questions.trim() ? { questions: d.questions.trim() } : {}),
    earned: Number(d.got),
    available: Number(d.outOf),
    ...(paper && d.timed != null ? { timed: d.timed } : {}),
    topicTags: paper
      ? []
      : d.tags.map((t) => ({
          topicId: t.topicId,
          lost: split[t.topicId],
          // A reason says why marks were dropped: none dropped, none kept.
          ...(t.reason && split[t.topicId] > 0 ? { reason: t.reason } : {}),
        })),
    lostQuestions: paper ? d.rows : [],
  };
}

// ─── Topics and questions ──────────────────────────────────────────────────────

/** Up to this many topics are shown as chips; longer lists get a search field. */
export const MAX_TOPIC_CHIPS = 15;
const SUGGESTED_TOPICS = 6;

/** The paper's topics, the ones tagged most recently first. */
export function topicsByRecency(ctx: LogContext, row: PaperMarks): Topic[] {
  const last = new Map<string, number>();
  for (const e of ctx.entries) {
    const ids = [...e.topicTags, ...e.lostQuestions].flatMap((x) => (x.topicId ? [x.topicId] : []));
    for (const id of ids) last.set(id, Math.max(last.get(id) ?? 0, e.createdAt));
  }
  return [...row.topics].sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0));
}

/** Suggestions for a long list: recently tagged, then where Today would look first. */
export function suggestedTopics(ctx: LogContext, row: PaperMarks): Topic[] {
  const tagged = new Set(
    ctx.entries.flatMap((e) => [...e.topicTags, ...e.lostQuestions].map((x) => x.topicId)),
  );
  const need = (t: Topic) => ctx.model.topicScores.get(t.id)?.need ?? 0;
  const recent = topicsByRecency(ctx, row).filter((t) => tagged.has(t.id));
  const rest = row.topics.filter((t) => !tagged.has(t.id)).sort((a, b) => need(b) - need(a));
  return [...recent, ...rest].slice(0, SUGGESTED_TOPICS);
}

/** "Q6b " → "6b". */
export const cleanQuestion = (q: string) => q.trim().replace(/^q\s*/i, '').slice(0, 6);

export const sameQuestion = (a: string, b: string) =>
  cleanQuestion(a).toLowerCase() === cleanQuestion(b).toLowerCase();

export function sortRows(rows: LostQuestion[]): LostQuestion[] {
  return [...rows].sort((a, b) => a.q.localeCompare(b.q, 'en', { numeric: true }));
}

const DEFAULT_QUESTIONS = 12;

/** "1" … "N" plus any sub-parts the student added. `known`: the sitting's real questions. */
export function questionPills(
  row: PaperMarks | null,
  rows: LostQuestion[],
  known?: readonly number[],
): string[] {
  const count = known?.length ?? row?.paper.questionCount ?? DEFAULT_QUESTIONS;
  const base = Array.from({ length: count }, (_, i) => String(i + 1));
  const extra = sortRows(rows)
    .map((r) => r.q)
    .filter((q) => !base.some((b) => sameQuestion(b, q)));
  return [...base, ...extra];
}
