import type { MarkEntry, RedoItem } from '../types/marks';
import type { TodayItem, TodayPlan } from '../types/today';
import { daysBetween, toISODate } from './examDates';
import { dateUrgency } from './readiness';
import { getTopicWeight } from './catalog';
import { paperRowFor, redoList, type MarksModel, type PaperMarks } from './marksReadiness';
import { redoMinutes } from './redo';
import { questionMarks } from '../data/paperQuestions';
import { suggestSeries } from './series';
import { addDays, countStudyDays, isStudyDay, nextStudyDay } from './studyDays';

/**
 * Today (ux.md §4.3) and the per-exam rows (§4.5). Pure and deterministic: the same model and
 * options always give the same list. The service (services/today/todayService.ts) keeps one
 * snapshot per day, so the list doesn't reshuffle while the student works through it.
 */

export const MAX_ITEMS = 5;
export const DRILL_MINUTES = 20;
export const TIMING_MINUTES = 25;
/** When a paper has no `durationMins` ("Whole subject", a few units). */
export const DEFAULT_PAPER_MINUTES = 90;
const FIND_LEVEL_WITHIN_DAYS = 42;
const TIMED_WITHIN_DAYS = 28;
const TIMED_SPRINT_DAYS = 10;
const TIMED_SPRINT_STUDY_DAYS = 3;
const TIMING_NOTE_DAYS = 21;
const MAX_DRILLS_PER_PAPER = 2;
/** Due redos shown next to a timed paper, over the budget if need be. */
const REDOS_WITH_TIMED = 2;
/** Study days without a timed paper after one was put off or left undone. */
const TIMED_PAUSE_STUDY_DAYS = 2;
/** Quick logs on one series adding up to this many marks: the student has seen much of it. */
const SEEN_SERIES_MARKS = 25;

export type TodayOptions = {
  /** minutesPerDayOf(config) */
  minutes: number;
  /** Mon=0 … Sun=6 */
  studyDays: readonly number[];
  /** Topics drilled on the previous day's list: not repeated unless the paper has nothing else. */
  yesterdayTopicIds?: readonly string[];
  /** Items already done today: kept first, and counted in the budget and the caps. */
  done?: readonly TodayItem[];
  /** 'YYYY-MM-DD': one was put off or left undone, so no timed paper before this day. */
  timedFrom?: string;
};

/** First day to offer a timed paper again after it was put off or left undone on `iso`. */
export function timedOfferAgain(iso: string, studyDays: readonly number[]): string {
  let day = iso;
  for (let i = 0; i <= TIMED_PAUSE_STUDY_DAYS; i++) day = nextStudyDay(day, studyDays);
  return day;
}

const daysLeft = (p: PaperMarks) => p.daysUntil ?? Infinity;

/** Visible papers still to be sat (or undated), nearest exam first, then paper order. */
function upcomingPapers(model: MarksModel): PaperMarks[] {
  const list = model.papers.filter((p) => !p.hidden && (p.daysUntil == null || p.daysUntil > 0));
  return list
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (daysLeft(a.p) === daysLeft(b.p) ? a.i - b.i : daysLeft(a.p) - daysLeft(b.p)))
    .map((x) => x.p);
}

/** Visible papers sat today. */
export const examsToday = (model: Pick<MarksModel, 'papers'>): PaperMarks[] =>
  model.papers.filter((p) => !p.hidden && p.daysUntil === 0);

const entryDay = (e: MarkEntry) => toISODate(new Date(e.ts));

function entriesOn(model: MarksModel, paper: PaperMarks): MarkEntry[] {
  return model.entries.filter((e) => paperRowFor(model, e) === paper);
}

function lastWholePaperDay(model: MarksModel, paper: PaperMarks): string | null {
  return entriesOn(model, paper)
    .filter((e) => e.kind === 'paper')
    .reduce<string | null>((max, e) => {
      const d = entryDay(e);
      return max == null || d > max ? d : max;
    }, null);
}

/**
 * Is a timed paper due on `dayISO`? ≤ 28 days out: one whole paper a week. ≤ 10 days out, nearest
 * paper only: every 3rd study day. Never on the last day before the exam.
 */
function timedDue(params: {
  examDate: string;
  dayISO: string;
  lastWhole: string | null;
  nearest: boolean;
  studyDays: readonly number[];
}): boolean {
  const { examDate, dayISO, lastWhole, nearest, studyDays } = params;
  const left = daysBetween(dayISO, examDate);
  if (left < 2 || left > TIMED_WITHIN_DAYS) return false;
  if (lastWhole == null || daysBetween(lastWhole, dayISO) >= 7) return true;
  return (
    nearest &&
    left <= TIMED_SPRINT_DAYS &&
    countStudyDays(lastWhole, dayISO, studyDays) >= TIMED_SPRINT_STUDY_DAYS
  );
}

/** "Ran out of time" rows and tags: one note each, derived from the logs (§3.1). */
function timingNotes(model: MarksModel, paper: PaperMarks): number[] {
  return entriesOn(model, paper).flatMap((e) =>
    (e.kind === 'quick' ? e.topicTags : e.lostQuestions)
      .filter((x) => x.reason === 'time' && x.lost > 0)
      .map(() => e.ts),
  );
}

/** Two notes in 21 days, and nothing logged on the paper since the last one. */
function needsTimingDrill(model: MarksModel, paper: PaperMarks): boolean {
  const notes = timingNotes(model, paper);
  const recent = notes.filter(
    (ts) => daysBetween(toISODate(new Date(ts)), model.todayISO) <= TIMING_NOTE_DAYS,
  );
  if (recent.length < 2) return false;
  const latest = Math.max(...notes);
  return !entriesOn(model, paper).some((e) => e.ts > latest);
}

/**
 * The series to suggest: never one logged as a whole paper. `fresh` (timed and find-level papers)
 * also skips one whose quick logs add up to a good part of the paper.
 */
function seriesFor(model: MarksModel, paper: PaperMarks, fresh: boolean): { series?: string } {
  const done = new Set<string>();
  const quick = new Map<string, number>();
  for (const e of entriesOn(model, paper)) {
    if (!e.series) continue;
    if (e.kind === 'paper') done.add(e.series);
    else quick.set(e.series, (quick.get(e.series) ?? 0) + e.available);
  }
  if (fresh) for (const [s, marks] of quick) if (marks >= SEEN_SERIES_MARKS) done.add(s);
  const series = suggestSeries(paper.paper, done, model.todayISO);
  return series ? { series } : {};
}

const ref = (p: PaperMarks) => ({ subjectId: p.subjectId, paperId: p.paper.id });

export function buildToday(model: MarksModel, options: TodayOptions): TodayPlan {
  const { minutes: budget, studyDays } = options;
  const { todayISO } = model;
  const examToday = examsToday(model).length > 0;
  // The morning of an exam is no time for a paper that has no date yet.
  const papers = upcomingPapers(model).filter((p) => !examToday || p.date != null);
  const items: TodayItem[] = [...(options.done ?? [])];
  const used = () => items.reduce((n, i) => n + i.minutes, 0);
  const plan = (kind: TodayPlan['kind'], lightFor: string[] = []): TodayPlan => ({
    date: todayISO,
    kind,
    budgetMinutes: budget,
    totalMinutes: used(),
    items,
    lightFor,
    noDates:
      !model.papers.some((p) => !p.hidden && p.daysUntil != null && p.daysUntil >= 0) &&
      model.papers.some((p) => !p.hidden && p.date == null),
  });

  // 1. Rest day.
  if (!isStudyDay(todayISO, studyDays)) return plan('rest');

  const redoItem = (i: RedoItem): TodayItem => ({
    id: `redo:${i.id}`,
    type: 'redo',
    subjectId: i.subjectId,
    paperId: i.paperId,
    redoItemId: i.id,
    minutes: redoMinutes(i),
  });
  const redosDone = items.filter((i) => i.type === 'redo').length;

  // 2. Day before an exam: at most 2 redos from that paper and a look over the list.
  const tomorrow = papers.filter((p) => p.daysUntil === 1);
  if (tomorrow.length > 0) {
    const due = redoList(model, (i) => tomorrow.includes(paperRowFor(model, i)!)).due;
    items.push(...due.slice(0, Math.max(0, 2 - redosDone)).map(redoItem));
    items.push(
      ...tomorrow.map(
        (p): TodayItem => ({ id: `review:${p.key}`, type: 'review', ...ref(p), minutes: 0 }),
      ),
    );
    return plan(
      'light',
      tomorrow.map((p) => p.key),
    );
  }

  // 5. A timed paper that is due may take the whole day, whatever the budget.
  const noLongItems = examToday || items.some((i) => i.type === 'find_level' || i.type === 'timed');
  const dated = papers.filter((p) => p.date != null);
  const timedPaper =
    noLongItems || (options.timedFrom != null && todayISO < options.timedFrom)
      ? undefined
      : dated.find(
          (p) =>
            p.state === 'shown' &&
            timedDue({
              examDate: p.date!,
              dayISO: todayISO,
              lastWhole: lastWholePaperDay(model, p),
              nearest: p === dated[0],
              studyDays,
            }),
        );
  const dueRedos = redoList(model).due.filter((i) => {
    const row = paperRowFor(model, i);
    return !!row && row.daysUntil !== 0 && papers.includes(row);
  });
  let redos = redosDone;

  // Redos come with it, so a paper that isn't done never hides them.
  if (timedPaper || items.some((i) => i.type === 'timed')) {
    for (const i of dueRedos) {
      if (redos >= REDOS_WITH_TIMED) break;
      items.push(redoItem(i));
      redos++;
    }
  }
  if (timedPaper) {
    items.push({
      id: `timed:${timedPaper.key}`,
      type: 'timed',
      ...ref(timedPaper),
      ...seriesFor(model, timedPaper, true),
      minutes: timedPaper.paper.durationMins ?? DEFAULT_PAPER_MINUTES,
    });
  }

  // Anything else goes in only if it fits in the minutes left. The first item always does, so the
  // budget never leaves Today empty.
  const fits = (min: number) =>
    items.length < MAX_ITEMS && (items.length === 0 || used() + min <= budget);

  // 3. Redos: capped; after the first, only while a drill still fits next to them.
  const cap = budget <= 30 ? 2 : 3;
  const waiting: RedoItem[] = [];
  for (const i of dueRedos) {
    if (items.some((x) => x.type === 'redo' && x.redoItemId === i.id)) continue;
    const min = redoMinutes(i);
    if (redos < cap && fits(items.length === 0 ? min : min + DRILL_MINUTES)) {
      items.push(redoItem(i));
      redos++;
    } else {
      waiting.push(i);
    }
  }

  // 4. Find your level, for the nearest exam that needs it. One long item a day; none on exam days.
  const levelPaper =
    noLongItems || timedPaper
      ? undefined
      : papers.find((p) => needsLevel(p) && fits(findLevelItem(model, p, budget - used()).minutes));
  if (levelPaper) items.push(findLevelItem(model, levelPaper, budget - used()));
  const longPaper = timedPaper ?? levelPaper;

  // §3.1 timing drill, unless that paper already has a whole paper today.
  if (fits(TIMING_MINUTES) && !items.some((i) => i.type === 'timing')) {
    const p = papers.find((x) => x !== longPaper && needsTimingDrill(model, x));
    if (p) {
      items.push({
        id: `timing:${p.key}`,
        type: 'timing',
        ...ref(p),
        ...seriesFor(model, p, false),
        minutes: TIMING_MINUTES,
      });
    }
  }

  // 6 + 7. Drills fill what's left.
  for (const d of rankDrills(model, papers, options.yesterdayTopicIds ?? [])) {
    if (!fits(DRILL_MINUTES)) break;
    const drills = items.filter((i) => i.type === 'drill');
    if (drills.some((i) => i.topicId === d.topicId)) continue;
    const onPaper = drills.filter(
      (i) => i.subjectId === d.paper.subjectId && i.paperId === d.paper.paper.id,
    );
    if (onPaper.length >= MAX_DRILLS_PER_PAPER) continue;
    items.push({
      id: `drill:${d.paper.key}:${d.topicId}`,
      type: 'drill',
      ...ref(d.paper),
      topicId: d.topicId,
      minutes: DRILL_MINUTES,
    });
  }

  // No fresh questions fitted: use the minutes for the redos that were waiting.
  if (!items.some((i) => i.type !== 'redo')) {
    for (const i of waiting) {
      if (redos >= cap || !fits(redoMinutes(i))) continue;
      items.push(redoItem(i));
      redos++;
    }
  }
  return plan('study');
}

/** Exam ≤ 42 days away and not enough marks for a %. */
function needsLevel(p: PaperMarks): boolean {
  return p.date != null && p.state !== 'shown' && daysLeft(p) <= FIND_LEVEL_WITHIN_DAYS;
}

/** The whole paper when it fits in the minutes left, else half of it. */
function findLevelItem(model: MarksModel, p: PaperMarks, minutesLeft: number): TodayItem {
  const full = p.paper.durationMins ?? DEFAULT_PAPER_MINUTES;
  const half = full > minutesLeft;
  const sitting = seriesFor(model, p, true);
  // The sitting's own count when we have it: papers of one unit run from 9 to 11 questions.
  const count = questionMarks(p.paper.id, sitting.series)?.length ?? p.paper.questionCount;
  const mid = count ? Math.ceil(count / 2) : undefined;
  return {
    id: `find_level:${p.key}`,
    type: 'find_level',
    ...ref(p),
    ...sitting,
    half,
    ...(half && mid ? { upToQuestion: mid } : {}),
    minutes: half ? Math.ceil(full / 2) : full,
  };
}

export type RankedDrill = { paper: PaperMarks; topicId: string; score: number };

/**
 * (paper, topic) pairs by need × topic weight × date urgency, best first. A topic in two papers is
 * listed once, under the paper where it ranks highest.
 */
export function rankDrills(
  model: MarksModel,
  papers: PaperMarks[] = upcomingPapers(model),
  yesterdayTopicIds: readonly string[] = [],
): RankedDrill[] {
  const yesterday = new Set(yesterdayTopicIds);
  const all = papers.flatMap((paper) => {
    const hasOther = paper.topics.some(
      (t) => !yesterday.has(t.id) && model.topicScores.get(t.id)!.need > 0,
    );
    return paper.topics
      .filter((t) => !yesterday.has(t.id) || !hasOther)
      .map((t) => ({
        paper,
        topicId: t.id,
        score:
          model.topicScores.get(t.id)!.need * getTopicWeight(t.name) * dateUrgency(paper.daysUntil),
      }));
  });
  const order = new Map(all.map((d, i) => [d, i]));
  all.sort((a, b) =>
    Math.abs(b.score - a.score) > 1e-9 ? b.score - a.score : order.get(a)! - order.get(b)!,
  );
  const seen = new Set<string>();
  return all.filter((d) => !seen.has(d.topicId) && !!seen.add(d.topicId));
}

export type ExamRow = {
  paper: PaperMarks;
  daysUntil: number;
  /** Open redo items on this paper (due or not). */
  redoCount: number;
  /** "early · find your level first". */
  findLevelFirst: boolean;
  /** Next study day a timed paper falls due; null when there is none before the exam. */
  nextTimed: string | null;
};

/** "One row per dated, visible paper, nearest first" (§4.5). Exams today are included. */
export function buildExamRows(
  model: MarksModel,
  options: Pick<TodayOptions, 'studyDays' | 'timedFrom'>,
): ExamRow[] {
  const dated = model.papers
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.hidden && p.daysUntil != null && p.daysUntil >= 0)
    .sort((a, b) => daysLeft(a.p) - daysLeft(b.p) || a.i - b.i)
    .map(({ p }) => p);
  return dated.map((paper) => {
    const findLevelFirst = paper.state !== 'shown';
    const list = redoList(model, (i) => paperRowFor(model, i) === paper);
    let nextTimed: string | null = null;
    if (!findLevelFirst) {
      const lastWhole = lastWholePaperDay(model, paper);
      const { timedFrom } = options;
      const from = timedFrom && timedFrom > model.todayISO ? timedFrom : model.todayISO;
      for (let day = from; day < paper.date!; day = addDays(day, 1)) {
        // Nearest on that day = no other exam between that day and this one.
        const nearest = dated.find((p) => p.date! > day) === paper;
        if (
          isStudyDay(day, options.studyDays) &&
          timedDue({
            examDate: paper.date!,
            dayISO: day,
            lastWhole,
            nearest,
            studyDays: options.studyDays,
          })
        ) {
          nextTimed = day;
          break;
        }
      }
    }
    return {
      paper,
      daysUntil: paper.daysUntil!,
      redoCount: list.due.length + list.comingUp.length,
      findLevelFirst,
      nextTimed,
    };
  });
}

/**
 * Has this Today item been done? Derived from what was logged after the list was made (`since`):
 * - redo: tried today;
 * - drill: a quick log that tags the topic, or an untagged log on the paper;
 * - timed: a whole paper logged; find_level / timing: anything logged on the paper.
 * 'review' has nothing to log: never "done", and ignored by allDone.
 */
export function isTodayItemDone(item: TodayItem, model: MarksModel, since: number): boolean {
  if (item.type === 'review') return false;
  if (item.type === 'redo') {
    const r = model.redoItems.find((x) => x.id === item.redoItemId);
    return !!r && r.tries.some((t) => toISODate(new Date(t.ts)) === model.todayISO);
  }
  const today = model.entries.filter((e) => e.subjectId === item.subjectId && e.createdAt >= since);
  if (item.type === 'drill') {
    return today.some((e) => {
      if (e.kind === 'paper') return false;
      return e.topicTags.length > 0
        ? e.topicTags.some((t) => t.topicId === item.topicId)
        : e.paperId === item.paperId;
    });
  }
  const onPaper = today.filter((e) => e.paperId === item.paperId);
  return item.type === 'timed' ? onPaper.some((e) => e.kind === 'paper') : onPaper.length > 0;
}
