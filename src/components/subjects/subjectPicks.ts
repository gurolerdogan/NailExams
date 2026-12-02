/**
 * Pure selection logic behind SubjectBoardPicker (onboarding step 2 + Edit subjects).
 * No React here, so it is all unit-tested.
 */
import type { ExamLevel, Subject } from '../../types/models';
import type { WeeklyPlan, PlanConfig } from '../../types/plan';
import {
  BOARD_SHORT_LABEL,
  findByCatalogName,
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

export function makePick(entry: IndexedSubject, option: BoardOption, notSure: boolean): SubjectPick {
  return { subject: entry.subject, board: option.board, catalogName: option.catalogName, notSure };
}

/** Replace the pick for the same subject in place (keeps its colour), else append. */
export function upsertPick(picks: SubjectPick[], pick: SubjectPick): SubjectPick[] {
  const i = picks.findIndex((p) => p.subject === pick.subject);
  if (i === -1) return [...picks, pick];
  const next = [...picks];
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
      ? { subject: hit.entry.subject, board: hit.board, catalogName: s.name, notSure: !!s.boardUnconfirmed }
      : { subject: s.name, board: null, catalogName: s.name, notSure: false };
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
  A_LEVEL: { title: '5 is the max', body: 'Most A Level students take 3 or 4. Remove one to add another.' },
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
  fromBoard: Board;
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
      return p.notSure ? { ...rest, boardUnconfirmed: true, updatedAt: ts } : { ...rest, updatedAt: ts };
    }
    const fresh: Subject = { id: newId(), name: p.catalogName, examLevel: level, createdAt: ts, updatedAt: ts };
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
    const to = parsedFrom
      ? added.find((a) => findByCatalogName(level, a.name)?.entry.subject === parsedFrom.entry.subject)
      : undefined;
    const toBoard = to ? findByCatalogName(level, to.name)?.board : undefined;
    if (parsedFrom && to && toBoard && !switches.some((sw) => sw.to.id === to.id)) {
      switches.push({ subject: parsedFrom.entry.subject, from, to, fromBoard: parsedFrom.board, toBoard });
    } else {
      removed.push(from);
    }
  }
  return { next, added, removed, switches };
}

// ─── Board switch inside an active plan: drop the old subject instead of blocking ─

export function dropSubjectsFromPlan(plan: WeeklyPlan, subjectIds: string[], ts: number): WeeklyPlan {
  const drop = new Set(subjectIds);
  return {
    ...plan,
    subjectIds: plan.subjectIds.filter((id) => !drop.has(id)),
    sessions: plan.sessions.filter((s) => !drop.has(s.subjectId)),
    updatedAt: ts,
  };
}

export function dropSubjectsFromConfig(config: PlanConfig, subjectIds: string[]): PlanConfig {
  const drop = new Set(subjectIds);
  return { ...config, subjectIds: config.subjectIds.filter((id) => !drop.has(id)) };
}

export function planHasSubject(plan: WeeklyPlan | null, subjectId: string): boolean {
  return !!plan && plan.sessions.some((s) => s.subjectId === subjectId);
}

/** Copy for the native confirm before a board switch (product spec, plus the in-plan variant). */
export function switchConfirmCopy(sw: BoardSwitch, opts: { hasData: boolean; inPlan: boolean }) {
  const from = boardDisplay(sw.fromBoard);
  const to = boardDisplay(sw.toBoard);
  const lines: string[] = [];
  if (opts.hasData) {
    lines.push("Switching board resets this subject's topics and check-ins. Your other subjects stay as they are.");
  }
  if (opts.inPlan) {
    lines.push(`${sw.subject} is in your plan. Switching board takes it out of your plan. You can rebuild the plan after.`);
  }
  return {
    title: `Switch ${sw.subject} to ${to}?`,
    body: lines.join('\n\n'),
    confirm: 'Switch board',
    cancel: opts.inPlan ? 'Cancel' : `Keep ${from}`,
  };
}

/** Name used in sentences: "Edexcel International" reads as Pearson Edexcel International. */
export function boardDisplay(board: Board): string {
  return board === 'Edexcel International' ? 'Pearson Edexcel International' : board;
}
