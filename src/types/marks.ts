/**
 * Mark bank (2.0 beta). Everything here stays on the device (NE_MARKS_V1 / NE_REDO_V1).
 * Analytics only ever see the output of services/marks/markEvents.ts. Never pass these records to
 * logEvent.
 */
export type LostReason = 'didnt_know' | 'careless' | 'time' | 'misread';
export type EvidenceSource = 'past_paper' | 'specimen' | 'mock' | 'other';

export const LOST_REASONS: readonly LostReason[] = ['didnt_know', 'careless', 'time', 'misread'];
export const EVIDENCE_SOURCES: readonly EvidenceSource[] = [
  'past_paper',
  'specimen',
  'mock',
  'other',
];

/** Quick log: one topic the questions covered, and the marks dropped on it. */
export type TopicTag = { topicId: string; lost: number; reason?: LostReason };

/** One question with dropped marks. Keep `id` stable across edits (redo items use it). */
export type LostQuestion = {
  id: string;
  /** "6", "6b" (≤ 6 chars). */
  q: string;
  lost: number;
  outOf?: number;
  topicId?: string;
  reason?: LostReason;
};

/** One logged result. */
export type MarkEntry = {
  id: string;
  subjectId: string;
  /** Paper.id from paperMap; 'all' = Whole subject fallback. */
  paperId: string;
  /** 'paper' = whole-paper log. */
  kind: 'quick' | 'paper';
  source: EvidenceSource;
  /** 'YYYY-MM' (e.g. '2024-01'); absent for specimen / mock / other. */
  series?: string;
  /** "Q4–7, 9": picked from the paper, or typed (≤ 20 chars). Never leaves the device. */
  questions?: string;
  earned: number;
  available: number;
  /** Whole paper only. */
  timed?: boolean;
  /** Quick log: covered topics (+ lost marks). [] for a whole paper, and when `lostQuestions` says it. */
  topicTags: TopicTag[];
  /** Whole-paper rows, and quick logs on papers whose questions are labelled (build 18). Else []. */
  lostQuestions: LostQuestion[];
  /** When the work was done (default = save time). */
  ts: number;
  createdAt: number;
  updatedAt: number;
};

/** What the log UI hands to addMarkEntry(). */
export type MarkEntryDraft = Omit<MarkEntry, 'id' | 'ts' | 'createdAt' | 'updatedAt'> & {
  ts?: number;
};

export type RedoReason = Exclude<LostReason, 'time'> | 'unknown';

export type RedoItem = {
  id: string;
  entryId: string;
  /** The question it is for; absent = marks of a quick log that aren't on a question. */
  lostQuestionId?: string;
  subjectId: string;
  paperId: string;
  topicIds: string[];
  /** "Q6" | "Q4–7" | "8 marks you dropped" (a quick log without question numbers) */
  label: string;
  series?: string;
  /**
   * Marks to get for "full marks": what the question is worth. The marks dropped (= lostAtLog) for
   * a quick log, or when the student didn't say what the question was worth.
   */
  outOf: number;
  lostAtLog: number;
  reason: RedoReason;
  /** 0-based index into the schedule for its reason. */
  step: number;
  /** 'YYYY-MM-DD'. Read it through effectiveDueDate() / isRedoDue(), which apply the exam date. */
  dueDate: string;
  status: 'open' | 'cleared' | 'removed';
  tries: { ts: number; got: number }[];
  createdAt: number;
  updatedAt: number;
};
