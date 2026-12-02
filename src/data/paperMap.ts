import type { ExamLevel } from '../types/models';

/**
 * Exam papers per subject (2.0 Exam Readiness). Spec: org/specs/2.0-readiness.md.
 *
 * Keyed by Subject.name and joined to the student's topics by **topic name** at runtime, so no
 * stored data changes and existing users need no migration. A topic may sit in several papers
 * (e.g. a synoptic Paper 3); `topics: 'ALL'` means the paper covers the whole subject.
 *
 * Scope for 2.0: A-Level only (top ~15 subjects × boards + Pearson Edexcel International units).
 * GCSE and A-Level share subject names ("AQA Physics"), so this map is A-Level only and
 * `getPapers` takes the exam level; GCSE always gets the single "Whole subject" paper.
 *
 * Rules (guarded by src/data/__tests__/paperMap.test.ts):
 * - every topic name must exist in ALEVEL_TOPIC_CATALOG[subject] (exact spelling);
 * - paper ids are unique within a subject, short and stable: they are stored in exam dates
 *   (`ExamDate.paperId`) and in `UserProfile.hiddenPaperIds`, so never rename one after release;
 * - `id: 'all'` is reserved for the fallback paper.
 *
 * Data comes from product (org/specs/catalog-review/*.draft.ts) and is merged in R5.
 */

export type Paper = {
  /** Stable within the subject, e.g. 'p1', 'u3'. Stored on device; never rename after release. */
  id: string;
  /** Full name, e.g. "Paper 1: Pure Mathematics 1". */
  name: string;
  /** Bar label, e.g. "P1". */
  short: string;
  durationMins?: number;
  /** Catalogue topic names in this paper, or 'ALL' for a synoptic / whole-subject paper. */
  topics: string[] | 'ALL';
};

export const WHOLE_SUBJECT_PAPER_ID = 'all';

/** The single bar for any subject without a mapping (all GCSE, A-Level outside the top 15). */
export const WHOLE_SUBJECT_PAPER: Paper = {
  id: WHOLE_SUBJECT_PAPER_ID,
  name: 'Whole subject',
  short: 'All',
  topics: 'ALL',
};

/** A-Level subject name → its papers, in exam order. */
export const PAPER_MAP: Record<string, Paper[]> = {
  // Intentionally empty until product's R1/R0 data is merged (R5).
};

/** Papers for a subject, or the single "Whole subject" paper when it has no mapping. */
export function getPapers(
  subjectName: string,
  examLevel: ExamLevel,
  map: Record<string, Paper[]> = PAPER_MAP,
): Paper[] {
  if (examLevel !== 'A_LEVEL') return [WHOLE_SUBJECT_PAPER];
  const papers = map[subjectName];
  return papers && papers.length > 0 ? papers : [WHOLE_SUBJECT_PAPER];
}

/**
 * Key for a student's paper in `UserProfile.hiddenPaperIds`: `<subjectId>:<paperId>`.
 * Namespaced by the stored subject id because paper ids ('p1', 'all') repeat across subjects;
 * switching board (remove + add subject) gives a new subject id, so hidden units reset with it.
 */
export function paperKey(subjectId: string, paperId: string): string {
  return `${subjectId}:${paperId}`;
}
