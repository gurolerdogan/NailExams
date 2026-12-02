import type { ExamDate, Subject, Topic } from '../types/models';
import { paperKey, type Paper } from '../data/paperMap';
import { getTopicWeight } from './catalog';
import { daysBetween, getPaperDate, topicAwarePapersFor, type PaperResolver } from './examDates';

/**
 * Exam readiness (2.0). Spec: org/specs/2.0-readiness.md. Pure functions; nothing is stored.
 *
 *   readiness(paper) = Σ(weight × confidence/5) / Σ(weight)   over the paper's topics
 *
 * weight = catalogue weight 1–3 (getTopicWeight); confidence 0 (never checked in) counts as 0
 * (founder decision 2 Dec). coverage = checked-in topics / topics. A topic can be in several papers.
 */

export const READINESS_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'] as const;

type TopicLike = Pick<Topic, 'name' | 'confidence'>;

const norm = (s: string) => s.trim().toLowerCase();

/** The student's topics that belong to a paper ('ALL' = every topic of the subject). */
export function topicsForPaper<T extends Pick<Topic, 'name'>>(
  paper: Paper,
  subjectTopics: T[],
): T[] {
  if (paper.topics === 'ALL') return subjectTopics;
  const names = new Set(paper.topics.map(norm));
  return subjectTopics.filter((t) => names.has(norm(t.name)));
}

/** 0…1. Empty → 0. */
export function readinessOf(topics: TopicLike[]): number {
  let num = 0;
  let den = 0;
  for (const t of topics) {
    const w = getTopicWeight(t.name);
    num += (w * (t.confidence ?? 0)) / 5;
    den += w;
  }
  return den === 0 ? 0 : num / den;
}

export function coverageOf(topics: TopicLike[]): { checkedIn: number; total: number } {
  return { checkedIn: topics.filter((t) => (t.confidence ?? 0) > 0).length, total: topics.length };
}

/** Whole-number % as shown on the bar. */
export function toPercent(readiness: number): number {
  return Math.round(Math.min(1, Math.max(0, readiness)) * 100);
}

/** Bar colour for a whole-number %: <20 · <40 · <60 · <80 · ≥80. */
export function readinessColor(percent: number): string {
  if (percent < 20) return READINESS_COLORS[0];
  if (percent < 40) return READINESS_COLORS[1];
  if (percent < 60) return READINESS_COLORS[2];
  if (percent < 80) return READINESS_COLORS[3];
  return READINESS_COLORS[4];
}

/** Analytics bucket (no content): '0-19' | '20-39' | … | '80-100'. */
export function readinessBucket(percent: number): string {
  if (percent >= 80) return '80-100';
  const lo = Math.floor(Math.max(0, percent) / 20) * 20;
  return `${lo}-${lo + 19}`;
}

export type PaperReadiness = {
  subjectId: string;
  paper: Paper;
  /** `paperKey(subjectId, paper.id)` — the hiddenPaperIds value. */
  key: string;
  topics: Topic[];
  readiness: number;
  percent: number;
  color: string;
  checkedIn: number;
  total: number;
  /** ISO date or null ("no date"). Past dates are kept; `daysUntil` is then negative. */
  date: string | null;
  daysUntil: number | null;
  hidden: boolean;
};

/** One row per paper of a subject, in paper order (hidden papers included, flagged). */
export function subjectReadiness(params: {
  subject: Pick<Subject, 'id' | 'name' | 'examLevel'>;
  topics: Topic[];
  examDates?: ExamDate[];
  hiddenPaperIds?: string[];
  todayISO: string;
  papersFor?: PaperResolver;
}): PaperReadiness[] {
  const { subject, todayISO } = params;
  const papersFor = params.papersFor ?? topicAwarePapersFor(params.topics);
  const hidden = new Set(params.hiddenPaperIds ?? []);
  const subjectTopics = params.topics.filter((t) => t.subjectId === subject.id);
  return papersFor(subject).map((paper) => {
    const topics = topicsForPaper(paper, subjectTopics);
    const readiness = readinessOf(topics);
    const percent = toPercent(readiness);
    const { checkedIn, total } = coverageOf(topics);
    const date = getPaperDate(params.examDates, subject.id, paper.id);
    const key = paperKey(subject.id, paper.id);
    return {
      subjectId: subject.id,
      paper,
      key,
      topics,
      readiness,
      percent,
      color: readinessColor(percent),
      checkedIn,
      total,
      date,
      daysUntil: date ? daysBetween(todayISO, date) : null,
      hidden: hidden.has(key),
    };
  });
}

/** Weakest first: not checked in → 1 → 5; then heavier topic, then least recently practised, then name. */
export function sortWeakestFirst<T extends Pick<Topic, 'name' | 'confidence' | 'lastPracticedAt'>>(
  topics: T[],
): T[] {
  return [...topics].sort(
    (a, b) =>
      (a.confidence ?? 0) - (b.confidence ?? 0) ||
      getTopicWeight(b.name) - getTopicWeight(a.name) ||
      (a.lastPracticedAt ?? 0) - (b.lastPracticedAt ?? 0) ||
      a.name.localeCompare(b.name),
  );
}

/**
 * Date urgency 0…1 for "Revise weakest": 1 today, 0.5 in two weeks, ~0.18 in two months.
 * No date (or already past) counts like an exam ~11 weeks away.
 */
export const URGENCY_HALF_LIFE_DAYS = 14;
export const NO_DATE_URGENCY = 0.15;

export function dateUrgency(daysUntil: number | null): number {
  if (daysUntil == null || daysUntil < 0) return NO_DATE_URGENCY;
  return 1 / (1 + daysUntil / URGENCY_HALF_LIFE_DAYS);
}

/**
 * "Revise weakest: <subject> <paper>": highest (1 − readiness) × date urgency among visible papers
 * that have topics. Ties (e.g. everything at 100%): lower readiness, then nearer date, then input
 * order. Returns the paper and its weakest topic, or null when no visible paper has topics.
 * (When every paper is ≥ 80% the UI says "Top up your weakest"; same pick.)
 */
export function pickReviseWeakest(
  rows: PaperReadiness[],
): { row: PaperReadiness; topic: Topic } | null {
  let best: { row: PaperReadiness; score: number } | null = null;
  const usable = rows.filter((r) => !r.hidden && r.total > 0);
  // QA R6-9: a paper already sat (date passed) is only picked when nothing else is left.
  const notSat = usable.filter((r) => r.daysUntil == null || r.daysUntil >= 0);
  for (const row of notSat.length > 0 ? notSat : usable) {
    const score = (1 - row.readiness) * dateUrgency(row.daysUntil);
    if (
      !best ||
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 &&
        (row.readiness < best.row.readiness ||
          (row.readiness === best.row.readiness && nearer(row.daysUntil, best.row.daysUntil))))
    ) {
      best = { row, score };
    }
  }
  if (!best) return null;
  return { row: best.row, topic: sortWeakestFirst(best.row.topics)[0] };
}

function nearer(a: number | null, b: number | null): boolean {
  const ua = a == null || a < 0 ? Infinity : a;
  const ub = b == null || b < 0 ? Infinity : b;
  return ua < ub;
}

/** The next upcoming visible paper exam across subjects ("Next exam: <paper> in N days"). */
export function nextExam(rows: PaperReadiness[]): PaperReadiness | null {
  let best: PaperReadiness | null = null;
  for (const r of rows) {
    if (r.hidden || r.daysUntil == null || r.daysUntil < 0) continue;
    if (!best || r.daysUntil < best.daysUntil!) best = r;
  }
  return best;
}

/**
 * Topic ids to leave out of plan generation: topics in a hidden paper and in no visible paper.
 * Topics in no paper at all (unmapped) stay in. Subjects with nothing hidden are skipped.
 */
export function hiddenTopicIds(params: {
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[];
  topics: Topic[];
  hiddenPaperIds?: string[];
  papersFor?: PaperResolver;
}): Set<string> {
  const out = new Set<string>();
  const hidden = new Set(params.hiddenPaperIds ?? []);
  if (hidden.size === 0) return out;
  const papersFor = params.papersFor ?? topicAwarePapersFor(params.topics);
  for (const s of params.subjects) {
    const papers = papersFor(s);
    const hiddenPapers = papers.filter((p) => hidden.has(paperKey(s.id, p.id)));
    if (hiddenPapers.length === 0) continue;
    const visiblePapers = papers.filter((p) => !hidden.has(paperKey(s.id, p.id)));
    const subjectTopics = params.topics.filter((t) => t.subjectId === s.id);
    const visibleIds = new Set(
      visiblePapers.flatMap((p) => topicsForPaper(p, subjectTopics)).map((t) => t.id),
    );
    for (const p of hiddenPapers) {
      for (const t of topicsForPaper(p, subjectTopics)) if (!visibleIds.has(t.id)) out.add(t.id);
    }
  }
  return out;
}

/** Plan input with hidden-paper topics removed. Returns the same array when nothing is hidden. */
export function topicsForPlan(params: {
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[];
  topics: Topic[];
  hiddenPaperIds?: string[];
  papersFor?: PaperResolver;
}): Topic[] {
  const drop = hiddenTopicIds(params);
  return drop.size === 0 ? params.topics : params.topics.filter((t) => !drop.has(t.id));
}
