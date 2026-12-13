/**
 * Pure selection logic behind SubjectBoardPicker (onboarding step 2 + Edit subjects).
 * No React here, so it is all unit-tested.
 */
import type { ExamDate, ExamLevel, Subject, UserProfile } from '../../types/models';
import type { WeeklyPlan, PlanConfig } from '../../types/plan';
import {
  BOARD_SHORT_LABEL,
  findByCatalogName,
  legacyDisplaySubject,
  type Board,
  type BoardOption,
  type IndexedSubject,
} from '../../data/subjectIndex';
import {
  MAX_SUBJECTS_ALEVEL,
  MAX_SUBJECTS_GCSE,
  WARN_SUBJECTS_GCSE,
} from '../../context/PlusContext';

export type SubjectPick = {
  /** Display subject ("Maths"); for a legacy/custom stored subject, its stored name. */
  subject: string;
  /** Null for a legacy/custom subject that isn't in the index (can only be removed). */
  board: Board | null;
  /** Stored subject name, e.g. "AQA Maths". */
  catalogName: string;
  /** Picked via "Not sure yet". */
  notSure: boolean;
};

export function makePick(
  entry: IndexedSubject,
  option: BoardOption,
  notSure: boolean,
): SubjectPick {
  return { subject: entry.subject, board: option.board, catalogName: option.catalogName, notSure };
}

/**
 * Replace the pick for the same subject in place (keeps its colour), else append. Any OTHER pick
 * with the same stored name goes (QA R6-6: two pre-2.0 boards of one subject must not save twice).
 */
export function upsertPick(picks: SubjectPick[], pick: SubjectPick): SubjectPick[] {
  const next = picks.filter(
    (p) => p.subject === pick.subject || p.catalogName !== pick.catalogName,
  );
  const i = next.findIndex((p) => p.subject === pick.subject);
  if (i === -1) return [...next, pick];
  next[i] = pick;
  return next;
}

export function removePick(picks: SubjectPick[], subject: string): SubjectPick[] {
  return picks.filter((p) => p.subject !== subject);
}

/** Chip text parts: the subject part may truncate, the board part never does. */
export function chipParts(pick: SubjectPick): { subject: string; board: string } {
  if (!pick.board) return { subject: pick.subject, board: '' };
  const board = BOARD_SHORT_LABEL[pick.board];
  return { subject: pick.subject, board: pick.notSure ? `${board} · to confirm` : board };
}

export function chipA11yLabel(pick: SubjectPick): string {
  if (!pick.board) return pick.subject;
  const unconfirmed = pick.notSure ? ', board to confirm' : '';
  return `${pick.subject}, ${BOARD_SHORT_LABEL[pick.board]}${unconfirmed}. Double tap to change board.`;
}

/** Stored subjects → picks (Edit subjects). Unknown names stay as removable picks. */
export function picksFromSubjects(level: ExamLevel, subjects: Subject[]): SubjectPick[] {
  const picks: SubjectPick[] = [];
  for (const s of subjects) {
    const hit = findByCatalogName(level, s.name);
    const pick: SubjectPick = hit
      ? {
          subject: hit.entry.subject,
          board: hit.board,
          catalogName: s.name,
          notSure: !!s.boardUnconfirmed,
        }
      : { subject: legacyDisplaySubject(s.name), board: null, catalogName: s.name, notSure: false };
    // Two stored boards of one subject (possible pre-2.0): keep both, keyed apart.
    if (picks.some((p) => p.subject === pick.subject)) pick.subject = s.name;
    picks.push(pick);
  }
  return picks;
}

// ─── Caps (unchanged rules: GCSE 15, warn on the 12th; A-Level 5) ──────────────

export function capFor(level: ExamLevel): number {
  return level === 'GCSE' ? MAX_SUBJECTS_GCSE : MAX_SUBJECTS_ALEVEL;
}

/** Adding one more takes the count to the GCSE warning threshold. */
export function hitsWarning(level: ExamLevel, countBeforeAdd: number): boolean {
  return level === 'GCSE' && countBeforeAdd + 1 === WARN_SUBJECTS_GCSE;
}

export const CAP_COPY: Record<ExamLevel, { title: string; body: string }> = {
  A_LEVEL: {
    title: '5 is the max',
    body: 'Most A Level students take 3 or 4. Remove one to add another.',
  },
  GCSE: { title: '15 is the max', body: 'Remove one to add another.' },
};

export const WARN_COPY = {
  title: "That's a lot of GCSEs",
  body: "Most students take 8 to 11. Just check these are all exams you're sitting.",
  button: 'Got it',
};

// ─── Edit subjects: save diff ──────────────────────────────────────────────────

export type BoardSwitch = {
  subject: string;
  from: Subject;
  to: Subject;
  /** Null when the old subject is a legacy unbranded one ("Physics" → "AQA Physics", QA R6-4). */
  fromBoard: Board | null;
  toBoard: Board;
};

export type SubjectsDiff = {
  next: Subject[];
  added: Subject[];
  /** Removed outright (not part of a board switch). */
  removed: Subject[];
  switches: BoardSwitch[];
};

/**
 * Existing subjects keep their id (topics and check-ins stay attached). A board change is
 * remove + add: the old subject goes, a new one (new id, fresh topics) comes in.
 */
export function diffSubjects(params: {
  level: ExamLevel;
  original: Subject[];
  picks: SubjectPick[];
  ts: number;
  newId: () => string;
}): SubjectsDiff {
  const { level, original, picks, ts, newId } = params;
  const byName = new Map(original.map((s) => [s.name, s]));

  const next: Subject[] = picks.map((p) => {
    const existing = byName.get(p.catalogName);
    if (existing) {
      const wasUnconfirmed = !!existing.boardUnconfirmed;
      if (wasUnconfirmed === p.notSure) return existing;
      const { boardUnconfirmed: _drop, ...rest } = existing;
      return p.notSure
        ? { ...rest, boardUnconfirmed: true, updatedAt: ts }
        : { ...rest, updatedAt: ts };
    }
    const fresh: Subject = {
      id: newId(),
      name: p.catalogName,
      examLevel: level,
      createdAt: ts,
      updatedAt: ts,
    };
    if (p.notSure) fresh.boardUnconfirmed = true;
    return fresh;
  });

  const nextNames = new Set(next.map((s) => s.name));
  const added = next.filter((s) => !byName.has(s.name));
  const gone = original.filter((s) => !nextNames.has(s.name));

  const switches: BoardSwitch[] = [];
  const removed: Subject[] = [];
  for (const from of gone) {
    const parsedFrom = findByCatalogName(level, from.name);
    // Legacy unbranded names ("Physics", "Math") line up by display subject (QA R6-4).
    const fromSubject = parsedFrom ? parsedFrom.entry.subject : legacyDisplaySubject(from.name);
    const to = added.find((a) => findByCatalogName(level, a.name)?.entry.subject === fromSubject);
    const toBoard = to ? findByCatalogName(level, to.name)?.board : undefined;
    if (to && toBoard && !switches.some((sw) => sw.to.id === to.id)) {
      switches.push({
        subject: fromSubject,
        from,
        to,
        fromBoard: parsedFrom?.board ?? null,
        toBoard,
      });
    } else {
      removed.push(from);
    }
  }
  return { next, added, removed, switches };
}

// ─── Board switch inside an active plan: drop the old subject instead of blocking ─

/**
 * Board switch inside an active plan (spec open question 2, QA R6-3): only the old subject's
 * PLANNED sessions from today on go. Past days and DONE sessions stay as plan history (they carry
 * their own title). The old id leaves `subjectIds`, so rolling never schedules it again.
 */
export function dropSubjectsFromPlan(
  plan: WeeklyPlan,
  subjectIds: string[],
  ts: number,
  todayISO: string,
): WeeklyPlan {
  const drop = new Set(subjectIds);
  return {
    ...plan,
    subjectIds: plan.subjectIds.filter((id) => !drop.has(id)),
    sessions: plan.sessions.filter(
      (s) => !drop.has(s.subjectId) || s.date < todayISO || s.status === 'DONE',
    ),
    updatedAt: ts,
  };
}

const isSubjectWide = (e: ExamDate) => e.paperId == null || e.paperId === 'all';

/**
 * Profile clean-up on Save (QA R6-7): exam dates and hidden papers of subjects that are gone
 * (removed or switched away) are dropped, so they can't end reminders or count for badges.
 * A board switch carries the old subject's subject-wide date over to the new subject; per-paper
 * dates can't carry (paper ids differ between boards), `datesLost` lists those subjects.
 */
export function cleanProfileForDiff(
  profile: Pick<UserProfile, 'examDates' | 'hiddenPaperIds'>,
  diff: Pick<SubjectsDiff, 'removed' | 'switches'>,
): { examDates?: ExamDate[]; hiddenPaperIds?: string[]; datesLost: string[]; changed: boolean } {
  const goneIds = new Set(
    [...diff.removed, ...diff.switches.map((sw) => sw.from)].map((s) => s.id),
  );
  const before = profile.examDates;
  let examDates = before?.filter((e) => !goneIds.has(e.subjectId));
  const datesLost: string[] = [];
  for (const sw of diff.switches) {
    const old = (before ?? []).filter((e) => e.subjectId === sw.from.id);
    const wide = old.find(isSubjectWide);
    if (wide) examDates = [...(examDates ?? []), { subjectId: sw.to.id, date: wide.date }];
    else if (old.length > 0) datesLost.push(sw.subject);
  }
  const hiddenPaperIds = profile.hiddenPaperIds?.filter(
    (k) => !goneIds.has(k.slice(0, k.lastIndexOf(':'))),
  );
  const changed =
    JSON.stringify(examDates ?? null) !== JSON.stringify(before ?? null) ||
    JSON.stringify(hiddenPaperIds ?? null) !== JSON.stringify(profile.hiddenPaperIds ?? null);
  return { examDates, hiddenPaperIds, datesLost, changed };
}

export function dropSubjectsFromConfig(config: PlanConfig, subjectIds: string[]): PlanConfig {
  const drop = new Set(subjectIds);
  return { ...config, subjectIds: config.subjectIds.filter((id) => !drop.has(id)) };
}

export function planHasSubject(plan: WeeklyPlan | null, subjectId: string): boolean {
  return !!plan && plan.sessions.some((s) => s.subjectId === subjectId);
}

/** What a student would lose with a subject. */
export type SubjectData = {
  /** Mark logs or redo questions: saving deletes these for good. */
  hasMarks: boolean;
  /** Ratings or blurts from any version. */
  hasRatings: boolean;
};

/** Copy for the native confirm before a board switch. Shown only when there is something to lose. */
export function switchConfirmCopy(sw: BoardSwitch, opts: SubjectData & { datesLost?: boolean }) {
  const to = boardDisplay(sw.toBoard);
  const lines: string[] = [];
  if (opts.hasMarks) {
    lines.push(
      `The marks and redo questions you've logged for ${sw.subject} will be deleted, because the papers are different. You can't undo this.`,
    );
  }
  if (opts.hasRatings) lines.push('Its topics start again without your old ratings.');
  if (opts.datesLost) {
    lines.push(
      `Its exam dates are cleared, because papers differ between boards. Add them again in Exam dates.`,
    );
  }
  lines.push('Your other subjects stay as they are.');
  return {
    title: `Switch ${sw.subject} to ${to}?`,
    body: lines.join('\n\n'),
    confirm: 'Switch board',
    // A legacy subject had no board to keep.
    cancel: !sw.fromBoard ? 'Cancel' : `Keep ${boardDisplay(sw.fromBoard)}`,
  };
}

/** Copy for the confirm before removing subjects that have data. One confirm for all of them. */
export function removeConfirmCopy(names: string[], data: SubjectData) {
  const many = names.length > 1;
  const list = many ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return {
    title: many ? `Remove ${names.length} subjects?` : `Remove ${list}?`,
    body: data.hasMarks
      ? `The marks and redo questions you've logged for ${list} will be deleted. You can't undo this.`
      : `Your ratings and blurts for ${list} won't show any more.`,
    confirm: 'Remove',
    cancel: many ? 'Keep them' : 'Keep it',
  };
}

/** Name used in sentences: "Edexcel International" reads as Pearson Edexcel International. */
export function boardDisplay(board: Board): string {
  return board === 'Edexcel International' ? 'Pearson Edexcel International' : board;
}
