import type { ExamDate, Subject, Topic, UserProfile } from '../types/models';
import {
  getPapers,
  paperKey,
  papersForTopics,
  WHOLE_SUBJECT_PAPER_ID,
  type Paper,
} from '../data/paperMap';

/**
 * Per-paper exam dates (2.0). Pure functions, no storage.
 *
 * ≤1.x stored one `{ subjectId, date }` per subject. 2.0 adds `paperId`. Reading rules:
 * - an entry with the paper's own `paperId` wins;
 * - otherwise a subject-wide entry applies to every paper of that subject. Subject-wide = no
 *   `paperId` (old format) or `paperId: 'all'`. Unmapped subjects keep writing the old format, so
 *   a date survives a later release that adds a paper mapping for that subject (e.g. GCSE).
 * No write migration is needed; old entries keep working until the student edits a date.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type PaperResolver = (
  subject: Pick<Subject, 'name' | 'examLevel'> & { id?: string },
) => Paper[];

/** The map alone. Fine where no papers are hidden and dates are subject-wide; prefer topicAwarePapersFor. */
export const defaultPapersFor: PaperResolver = (s) => getPapers(s.name, s.examLevel);

/** Papers as the student has them (falls back to "Whole subject" on poorly matching old topics, R6-1). */
export function topicAwarePapersFor(topics: Pick<Topic, 'subjectId' | 'name'>[]): PaperResolver {
  const bySubject = new Map<string, string[]>();
  for (const t of topics) {
    const list = bySubject.get(t.subjectId);
    if (list) list.push(t.name);
    else bySubject.set(t.subjectId, [t.name]);
  }
  return (s) =>
    s.id == null
      ? getPapers(s.name, s.examLevel)
      : papersForTopics(s.name, s.examLevel, bySubject.get(s.id) ?? []);
}

/** Local-calendar 'YYYY-MM-DD' for a Date. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Whole calendar days from `fromISO` to `toISO` (both 'YYYY-MM-DD'); negative if past. DST-safe. */
export function daysBetween(fromISO: string, toISO: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(toISO) - utc(fromISO)) / DAY_MS);
}

/** The date for one paper: its own entry, else the subject-wide (old-format) entry, else null. */
export function getPaperDate(
  examDates: ExamDate[] | undefined,
  subjectId: string,
  paperId: string,
): string | null {
  let legacy: string | null = null;
  for (const e of examDates ?? []) {
    if (e.subjectId !== subjectId || !e.date) continue;
    if (e.paperId === paperId) return e.date;
    const subjectWide = e.paperId == null || e.paperId === WHOLE_SUBJECT_PAPER_ID;
    if (subjectWide && legacy == null) legacy = e.date;
  }
  return legacy;
}

/**
 * Plan-generator adapter: one `{ subjectId, date }` per subject = the earliest upcoming
 * (today or later) date across that subject's visible papers. Subjects with no upcoming date are
 * left out (the generator ignores past dates anyway). For old data (one subject-wide entry, single
 * "Whole subject" paper) this returns exactly the entries the generator used to act on.
 */
export function earliestUpcomingExamDates(params: {
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[];
  examDates: ExamDate[] | undefined;
  hiddenPaperIds?: string[];
  todayISO: string;
  papersFor?: PaperResolver;
}): { subjectId: string; date: string }[] {
  const { subjects, examDates, todayISO } = params;
  const papersFor = params.papersFor ?? defaultPapersFor;
  const hidden = new Set(params.hiddenPaperIds ?? []);
  const out: { subjectId: string; date: string }[] = [];
  for (const s of subjects) {
    let earliest: string | null = null;
    for (const p of papersFor(s)) {
      if (hidden.has(paperKey(s.id, p.id))) continue;
      const d = getPaperDate(examDates, s.id, p.id);
      if (d && d >= todayISO && (earliest == null || d < earliest)) earliest = d;
    }
    if (earliest) out.push({ subjectId: s.id, date: earliest });
  }
  return out;
}

/** Convenience for callers holding a profile. */
export function planExamDatesFromProfile(
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[],
  profile: Pick<UserProfile, 'examDates' | 'hiddenPaperIds'> | null | undefined,
  today: Date = new Date(),
  papersFor?: PaperResolver,
): { subjectId: string; date: string }[] {
  return earliestUpcomingExamDates({
    subjects,
    examDates: profile?.examDates,
    hiddenPaperIds: profile?.hiddenPaperIds,
    todayISO: toISODate(today),
    papersFor,
  });
}

/**
 * Returns new examDates with one paper's date set (or cleared with `date: null`).
 * If the subject still has an old subject-wide entry, it is first expanded into one entry per
 * paper, so the other papers keep the date they showed before the edit.
 */
export function setPaperDate(params: {
  examDates: ExamDate[] | undefined;
  subject: Pick<Subject, 'id' | 'name' | 'examLevel'>;
  paperId: string;
  date: string | null;
  papersFor?: PaperResolver;
}): ExamDate[] {
  const { subject, paperId, date } = params;
  const papersFor = params.papersFor ?? defaultPapersFor;
  const all = params.examDates ?? [];
  const others = all.filter((e) => e.subjectId !== subject.id);
  const mine = all.filter((e) => e.subjectId === subject.id);
  const papers = papersFor(subject);
  if (papers.length === 1 && papers[0].id === WHOLE_SUBJECT_PAPER_ID) {
    // Unmapped subject: keep the 1.x subject-wide format.
    return date ? [...others, { subjectId: subject.id, date }] : others;
  }
  const next: ExamDate[] = [];
  for (const p of papers) {
    const d = p.id === paperId ? date : getPaperDate(mine, subject.id, p.id);
    if (d) next.push({ subjectId: subject.id, paperId: p.id, date: d });
  }
  return [...others, ...next];
}

/**
 * The dates that decide "exams are over" (reminders end, weekly summary stops, Ready's
 * "All your exams are done"). QA R6-5: with one date per paper, the latest date is only the last
 * exam when EVERY visible paper of every current subject has a date. So:
 * - hidden papers ("I don't sit this paper") are left out;
 * - if any visible paper has no date yet → [] (last exam unknown → never "over");
 * - otherwise one entry per visible paper.
 */
export function examDatesForEndOfExams(params: {
  subjects: Pick<Subject, 'id' | 'name' | 'examLevel'>[];
  examDates: ExamDate[] | undefined;
  hiddenPaperIds?: string[];
  papersFor?: PaperResolver;
}): ExamDate[] {
  const hidden = new Set(params.hiddenPaperIds ?? []);
  const papersFor = params.papersFor ?? defaultPapersFor;
  const out: ExamDate[] = [];
  for (const s of params.subjects) {
    for (const p of papersFor(s)) {
      if (hidden.has(paperKey(s.id, p.id))) continue;
      const date = getPaperDate(params.examDates, s.id, p.id);
      if (!date) return [];
      out.push({ subjectId: s.id, paperId: p.id, date });
    }
  }
  return out;
}
