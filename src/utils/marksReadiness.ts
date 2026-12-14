import type { ExamDate, Subject, Topic } from '../types/models';
import type { LostReason, MarkEntry, RedoItem } from '../types/marks';
import type { Blurt } from '../types/blurt';
import { NON_EXAM_TOPIC, paperKey, WHOLE_SUBJECT_PAPER_ID, type Paper } from '../data/paperMap';
import {
  daysBetween,
  getPaperDate,
  toISODate,
  topicAwarePapersFor,
  type PaperResolver,
} from './examDates';
import { readinessBucket, readinessColor, toPercent, topicsForPaper } from './readiness';
import { clearedAt, isRedoDue, wonBackFor } from './redo';

/**
 * Readiness from marks (ux.md §2). Pure; computed every time, nothing stored.
 *
 *   ready(paper) = Σ r·earned / Σ r·available     r = 0.5 ^ (age in days / 28)
 *
 * Redo results never count. Hidden papers: their entries count for nothing outside their own row.
 */

export const HALF_LIFE_DAYS = 28;
/**
 * Marks needed before a paper bar / topic score is shown. Plain marks, not recency-weighted: once a
 * % is shown, time alone never takes it away (deleting logs can).
 */
export const PAPER_EVIDENCE = 20;
export const TOPIC_EVIDENCE = 6;
/** Whole paper, topic with no dropped marks: weak evidence that it's fine. */
export const CLEAN_CREDIT = 2;
/** Window for coverage, reasons and "marks logged" on Exam detail. */
export const RECENT_DAYS = 60;
const BLURT_GAP_DAYS = 14;
const EPS = 1e-9;

export type MarksInput = {
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[];
  topics: Topic[];
  entries: MarkEntry[];
  redoItems: RedoItem[];
  blurts?: Blurt[];
  examDates?: ExamDate[];
  hiddenPaperIds?: string[];
  todayISO: string;
  /** Tests only; default = the papers as the student has them. */
  papersFor?: PaperResolver;
};

/** none = nothing logged · early = logged, not enough for a % · shown = show the %. */
export type EvidenceState = 'none' | 'early' | 'shown';

export type PaperMarks = {
  subjectId: string;
  subjectName: string;
  paper: Paper;
  key: string;
  /** The paper's exam topics as the student has them (coursework left out). */
  topics: Topic[];
  state: EvidenceState;
  /** Whole-number %; null unless state = 'shown'. */
  percent: number | null;
  /** Band colour; null unless state = 'shown'. */
  color: string | null;
  /** Recency-weighted marks available. */
  mass: number;
  /** Raw totals, all time: "so far {earned}/{available}". */
  earned: number;
  available: number;
  /** "Log {n} more marks to see a %". 0 once shown. */
  marksToShow: number;
  /** 'YYYY-MM-DD' or null; `daysUntil` is negative once it has passed. */
  date: string | null;
  daysUntil: number | null;
  hidden: boolean;
};

export type TopicScore = {
  topicId: string;
  state: EvidenceState;
  /** Whole-number %; null unless state = 'shown', and always null when `sizeUnknown`. */
  percent: number | null;
  /** Some marks were dropped on a question logged without "of": show the marks, never a %. */
  sizeUnknown: boolean;
  mass: number;
  /** Recency-weighted marks dropped. Show Math.round(leak). */
  leak: number;
  /** Stand-in for 1 − score while there is little evidence (§2.6). Today only, never shown. */
  prior: number;
  /** Ranking value for Today: the leak, or 20 × prior until the score is shown. */
  need: number;
};

export type MarksModel = {
  todayISO: string;
  /** Every paper of every subject, in subject and paper order; hidden ones are flagged. */
  papers: PaperMarks[];
  /** One per topic, in input order. Entries on hidden papers don't count. */
  topicScores: Map<string, TopicScore>;
  /** Entries on visible papers of current subjects. */
  entries: MarkEntry[];
  /** Redo items on visible papers of current subjects (any status). */
  redoItems: RedoItem[];
};

function ageDays(ts: number, todayISO: string): number {
  return Math.max(0, daysBetween(toISODate(new Date(ts)), todayISO));
}

export function recencyWeight(days: number): number {
  return Math.pow(0.5, days / HALF_LIFE_DAYS);
}

export type TopicSlice = {
  topicId: string;
  earned: number;
  available: number;
  /** False = clean credit (the topic wasn't tagged). */
  tagged: boolean;
  /** Dropped marks on a question of unknown size: counts as marks dropped, never in a %. */
  lossOnly?: true;
};

/** One entry → what it says about each topic (§2.3). `paperTopicIds` = the entry's paper. */
export function topicSlices(entry: MarkEntry, paperTopicIds: readonly string[]): TopicSlice[] {
  if (entry.kind === 'quick') {
    const n = entry.topicTags.length;
    if (n === 0) return [];
    const lost = entry.topicTags.reduce((sum, t) => sum + t.lost, 0);
    const untagged = Math.max(0, entry.available - entry.earned - lost);
    return entry.topicTags.map((t) => ({
      topicId: t.topicId,
      earned: entry.earned / n,
      available: entry.earned / n + t.lost + untagged / n,
      tagged: true,
    }));
  }
  const out: TopicSlice[] = [];
  const tagged = new Set<string>();
  for (const q of entry.lostQuestions) {
    if (!q.topicId) continue;
    tagged.add(q.topicId);
    if (!q.outOf) {
      out.push({
        topicId: q.topicId,
        earned: 0,
        available: q.lost,
        tagged: true,
        lossOnly: true,
      });
      continue;
    }
    const available = Math.max(q.outOf, q.lost);
    out.push({ topicId: q.topicId, earned: available - q.lost, available, tagged: true });
  }
  // Clean credit needs to know the paper, and where at least some of the marks went:
  // - "Whole subject": we can't tell which topics that paper examined;
  // - a bare "52/75" says nothing about any topic.
  const placed = tagged.size > 0 || entry.earned >= entry.available;
  if (entry.paperId !== WHOLE_SUBJECT_PAPER_ID && placed) {
    for (const id of paperTopicIds) {
      if (!tagged.has(id))
        out.push({ topicId: id, earned: CLEAN_CREDIT, available: CLEAN_CREDIT, tagged: false });
    }
  }
  return out;
}

/** §2.6: 0.5, moved by the old 1–5 rating and by a recent "not much" blurt. */
export function leakPrior(
  confidence: number | undefined,
  latestBlurt: Pick<Blurt, 'selfMark' | 'ts'> | undefined,
  todayISO: string,
): number {
  const felt = confidence ?? 0;
  let prior = felt >= 4 ? 0.35 : felt >= 1 && felt <= 2 ? 0.65 : 0.5;
  if (latestBlurt?.selfMark === 'not_much' && ageDays(latestBlurt.ts, todayISO) <= BLURT_GAP_DAYS) {
    prior += 0.1;
  }
  return Math.min(0.8, prior);
}

export function buildMarksModel(input: MarksInput): MarksModel {
  const { subjects, topics, todayISO } = input;
  const papersFor = input.papersFor ?? topicAwarePapersFor(topics);
  const hiddenKeys = new Set(input.hiddenPaperIds ?? []);
  const subjectIds = new Set(subjects.map((s) => s.id));
  const current = input.entries.filter((e) => subjectIds.has(e.subjectId));

  const papers: PaperMarks[] = subjects.flatMap((subject) => {
    const examTopics = topics.filter(
      (t) => t.subjectId === subject.id && !NON_EXAM_TOPIC.test(t.name),
    );
    const mine = current.filter((e) => e.subjectId === subject.id);
    return papersFor(subject).map((paper) => {
      const whole = paper.id === WHOLE_SUBJECT_PAPER_ID;
      const date = getPaperDate(input.examDates, subject.id, paper.id);
      return {
        subjectId: subject.id,
        subjectName: subject.name,
        paper,
        key: paperKey(subject.id, paper.id),
        topics: topicsForPaper(paper, examTopics),
        // "Whole subject" counts every entry of the subject, whatever paper it was logged on.
        ...paperEvidence(whole ? mine : mine.filter((e) => e.paperId === paper.id), todayISO),
        date,
        daysUntil: date ? daysBetween(todayISO, date) : null,
        hidden: hiddenKeys.has(paperKey(subject.id, paper.id)),
      };
    });
  });

  const visible = (x: { subjectId: string; paperId: string }) =>
    subjectIds.has(x.subjectId) &&
    !hiddenKeys.has(paperKey(x.subjectId, x.paperId)) &&
    !paperRowFor({ papers }, x)?.hidden;
  const visibleEntries = current.filter(visible);

  return {
    todayISO,
    papers,
    topicScores: scoreTopics(input, papers, visibleEntries),
    entries: visibleEntries,
    redoItems: input.redoItems.filter(visible),
  };
}

function paperEvidence(entries: MarkEntry[], todayISO: string) {
  let earnedW = 0;
  let mass = 0;
  let earned = 0;
  let available = 0;
  for (const e of entries) {
    const r = recencyWeight(ageDays(e.ts, todayISO));
    earnedW += r * e.earned;
    mass += r * e.available;
    earned += e.earned;
    available += e.available;
  }
  const state: EvidenceState =
    entries.length === 0 ? 'none' : available >= PAPER_EVIDENCE ? 'shown' : 'early';
  const percent = state === 'shown' ? toPercent(earnedW / mass) : null;
  return {
    state,
    percent,
    color: percent == null ? null : readinessColor(percent),
    mass,
    earned,
    available,
    marksToShow: state === 'shown' ? 0 : PAPER_EVIDENCE - available,
  };
}

function scoreTopics(
  input: MarksInput,
  papers: PaperMarks[],
  entries: MarkEntry[],
): Map<string, TopicScore> {
  const paperTopicIds = new Map(papers.map((p) => [p.key, p.topics.map((t) => t.id)]));
  // `rawLoss` = the part of raw on questions of unknown size.
  const zero = { earned: 0, mass: 0, raw: 0, rawLoss: 0 };
  const sums = new Map<string, typeof zero>();
  for (const e of entries) {
    const r = recencyWeight(ageDays(e.ts, input.todayISO));
    for (const s of topicSlices(e, paperTopicIds.get(paperKey(e.subjectId, e.paperId)) ?? [])) {
      const cur = sums.get(s.topicId) ?? { ...zero };
      cur.earned += r * s.earned;
      cur.mass += r * s.available;
      cur.raw += s.available;
      if (s.lossOnly) cur.rawLoss += s.available;
      sums.set(s.topicId, cur);
    }
  }
  const latestBlurt = new Map<string, Blurt>();
  for (const b of input.blurts ?? []) {
    const cur = latestBlurt.get(b.topicId);
    if (!cur || b.ts > cur.ts) latestBlurt.set(b.topicId, b);
  }
  return new Map(
    input.topics.map((t) => {
      const { earned, mass, raw, rawLoss } = sums.get(t.id) ?? zero;
      const score = mass > 0 ? earned / mass : 0;
      const state: EvidenceState =
        mass <= 0 ? 'none' : raw - rawLoss >= TOPIC_EVIDENCE - EPS ? 'shown' : 'early';
      const base = leakPrior(t.confidence, latestBlurt.get(t.id), input.todayISO);
      const w = Math.min(1, raw / TOPIC_EVIDENCE);
      const prior = w * (1 - score) + (1 - w) * base;
      const leak = mass - earned;
      return [
        t.id,
        {
          topicId: t.id,
          state,
          percent: state === 'shown' && rawLoss === 0 ? toPercent(score) : null,
          sizeUnknown: rawLoss > 0,
          mass,
          leak,
          prior,
          need: state === 'shown' ? leak : 20 * prior,
        },
      ];
    }),
  );
}

/** The row for an entry / redo item: its own paper, else the subject's "Whole subject" row. */
export function paperRowFor(
  model: Pick<MarksModel, 'papers'>,
  x: { subjectId: string; paperId: string },
): PaperMarks | null {
  return (
    model.papers.find((p) => p.subjectId === x.subjectId && p.paper.id === x.paperId) ??
    model.papers.find(
      (p) => p.subjectId === x.subjectId && p.paper.id === WHOLE_SUBJECT_PAPER_ID,
    ) ??
    null
  );
}

/** `readiness_bucket` value for analytics: 'none' | 'early' | '0-19' … '80-100'. */
export function marksReadinessBucket(row: Pick<PaperMarks, 'state' | 'percent'>): string {
  return row.state === 'shown' && row.percent != null ? readinessBucket(row.percent) : row.state;
}

// ─── Exam detail ───────────────────────────────────────────────────────────────

export type LeakRow = { topic: Topic; score: TopicScore };

/** Marks dropped per reason. `untagged` = dropped marks with no reason given. */
export type ReasonTotals = Record<LostReason, number> & { untagged: number };

export function reasonTotals(entries: MarkEntry[]): ReasonTotals {
  const out: ReasonTotals = { didnt_know: 0, careless: 0, time: 0, misread: 0, untagged: 0 };
  for (const e of entries) {
    let withReason = 0;
    for (const x of e.kind === 'quick' ? e.topicTags : e.lostQuestions) {
      if (!x.reason) continue;
      out[x.reason] += x.lost;
      withReason += x.lost;
    }
    out.untagged += Math.max(0, e.available - e.earned - withReason);
  }
  return out;
}

export type PaperDetail = {
  row: PaperMarks;
  /** Σ available, last 60 days. */
  marksLogged: number;
  /** "Marks on {covered}/{total} topics": tagged at least once in the last 60 days. */
  coverage: { covered: number; total: number };
  /** Last 60 days. */
  reasons: ReasonTotals;
  /** Topics with evidence, biggest leak first. Topics with no marks at all are left out. */
  leaks: LeakRow[];
  /** Every log on this paper, newest first. */
  logs: MarkEntry[];
  redo: RedoList;
};

/**
 * Everything Exam detail shows for one paper; null for an unknown key. For a hidden paper the row
 * has its own numbers but leaks, logs and redo are empty (un-hiding brings them back).
 */
export function paperDetail(model: MarksModel, key: string): PaperDetail | null {
  const row = model.papers.find((p) => p.key === key);
  if (!row) return null;
  const mine = <T extends { subjectId: string; paperId: string }>(x: T) =>
    paperRowFor(model, x) === row;
  const logs = model.entries.filter(mine).sort((a, b) => b.ts - a.ts || b.createdAt - a.createdAt);
  const recent = logs.filter((e) => ageDays(e.ts, model.todayISO) <= RECENT_DAYS);
  const topicIds = new Set(row.topics.map((t) => t.id));
  // A topic in two papers has one score, so tags from the subject's other papers cover it too.
  const tagged = new Set(
    model.entries
      .filter((e) => e.subjectId === row.subjectId && ageDays(e.ts, model.todayISO) <= RECENT_DAYS)
      .flatMap((e) => topicSlices(e, []).map((s) => s.topicId))
      .filter((id) => topicIds.has(id)),
  );
  return {
    row,
    marksLogged: recent.reduce((n, e) => n + e.available, 0),
    coverage: { covered: row.hidden ? 0 : tagged.size, total: row.topics.length },
    reasons: reasonTotals(recent),
    leaks: row.hidden ? [] : leaksFor(model, row),
    logs,
    redo: redoList(model, (i) => mine(i)),
  };
}

/** "Biggest leaks": topics with evidence, most marks dropped first. */
export function leaksFor(
  model: Pick<MarksModel, 'topicScores'>,
  row: Pick<PaperMarks, 'topics'>,
): LeakRow[] {
  return row.topics
    .map((topic) => ({ topic, score: model.topicScores.get(topic.id)! }))
    .filter((r) => r.score.state !== 'none')
    .sort((a, b) => b.score.leak - a.score.leak || a.topic.name.localeCompare(b.topic.name));
}

// ─── Redo list ─────────────────────────────────────────────────────────────────

export type RedoList = {
  /** Nearest exam first, then oldest due date. Same order Today uses. */
  due: RedoItem[];
  /** Soonest first. */
  comingUp: RedoItem[];
  /** Cleared items, newest first (kept for 120 days). */
  wonBack: RedoItem[];
};

/** Items whose exam has passed are in neither `due` nor `comingUp`. */
export function redoList(
  model: Pick<MarksModel, 'papers' | 'redoItems' | 'todayISO'>,
  filter: (i: RedoItem) => boolean = () => true,
): RedoList {
  const { todayISO } = model;
  const rows = model.redoItems
    .filter(filter)
    .map((item) => ({ item, row: paperRowFor(model, item) }));
  const open = rows.filter(
    (r) => r.item.status === 'open' && !(r.row?.daysUntil != null && r.row.daysUntil < 0),
  );
  const exam = (r: (typeof rows)[number]) => r.row?.daysUntil ?? Infinity;
  const byAge = (a: RedoItem, b: RedoItem) =>
    a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt || a.id.localeCompare(b.id);
  return {
    due: open
      .filter((r) => isRedoDue(r.item, r.row?.date ?? null, todayISO))
      .sort((a, b) => (exam(a) === exam(b) ? 0 : exam(a) - exam(b)) || byAge(a.item, b.item))
      .map((r) => r.item),
    comingUp: open
      .filter((r) => !isRedoDue(r.item, r.row?.date ?? null, todayISO))
      .map((r) => r.item)
      .sort(byAge),
    wonBack: rows
      .map((r) => r.item)
      .filter((i) => i.status === 'cleared')
      .sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

// ─── Motivation numbers (§7) ───────────────────────────────────────────────────

export type MarksStats = {
  /** Σ earned on logs in the window. */
  banked: number;
  /** Marks won back: items cleared in the window. */
  wonBack: number;
  /** Redo attempts in the window. */
  redone: number;
};

/**
 * Stats for [start, end). Use weeklyCardWindow() for the card, and
 * `{ start: weekStartOf(now).getTime(), end: now.getTime() + 1 }` for "banked this week".
 */
export function marksStats(
  model: Pick<MarksModel, 'entries' | 'redoItems'>,
  window: { start: number; end: number },
): MarksStats {
  const inside = (ts: number) => ts >= window.start && ts < window.end;
  return {
    banked: model.entries.filter((e) => inside(e.ts)).reduce((n, e) => n + e.earned, 0),
    wonBack: model.redoItems
      .filter((i) => inside(clearedAt(i) ?? -1))
      .reduce((n, i) => n + wonBackFor(i), 0),
    redone: model.redoItems.reduce((n, i) => n + i.tries.filter((t) => inside(t.ts)).length, 0),
  };
}

/** All-time "won back" (cleared items are kept for 120 days). */
export function totalWonBack(model: Pick<MarksModel, 'redoItems'>): number {
  return model.redoItems.reduce((n, i) => n + wonBackFor(i), 0);
}
