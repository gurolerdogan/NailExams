/**
 * Subject-first index over the topic catalogue (2.0 onboarding, spec: org/specs/2.0-onboarding.md).
 *
 * The catalogue stores subjects as "<Board> <Subject>" ("AQA Maths", "Edexcel International Physics").
 * That stays the stored subject name (no migration). This file derives, per level, one entry per
 * subject with the boards we have for it, so the picker can ask "subject first, then board".
 *
 * Derived from *_SUBJECT_GROUPS only, so legacy unbranded A-Level keys ("Physics", "Math" …) are
 * never shown. Board prefixes are matched longest-first ("Edexcel International" before "Edexcel").
 */
import type { ExamLevel } from '../types/models';
import { ALEVEL_SUBJECT_GROUPS, GCSE_SUBJECT_GROUPS } from './gcseTopicCatalog';

export type Board = 'AQA' | 'Edexcel' | 'OCR' | 'Edexcel International';

/** Longest first: a name starting "Edexcel International" must not parse as Edexcel. */
export const BOARD_PREFIXES: readonly Board[] = ['Edexcel International', 'Edexcel', 'AQA', 'OCR'];

/** Board sheet order. */
export const BOARD_ORDER: readonly Board[] = ['AQA', 'Edexcel', 'OCR', 'Edexcel International'];

/** Chip labels. */
export const BOARD_SHORT_LABEL: Record<Board, string> = {
  AQA: 'AQA',
  Edexcel: 'Edexcel',
  OCR: 'OCR',
  'Edexcel International': 'Edexcel Intl',
};

/** Catalogue spellings that must map onto one display subject. */
const SUBJECT_NAME_FIXES: Record<string, string> = {
  Math: 'Maths',
  Mathematics: 'Maths',
  'Further Math': 'Further Maths',
  'Further Mathematics': 'Further Maths',
};

export type BoardOption = { board: Board; catalogName: string };

export type IndexedSubject = {
  level: ExamLevel;
  /** Display name with no board: "Maths", "Drama and Theatre". */
  subject: string;
  /** In BOARD_ORDER. */
  boards: BoardOption[];
};

export type SubjectGroups = readonly { provider: string; subjects: readonly string[] }[];

/** "Edexcel International Maths" → { board: 'Edexcel International', subject: 'Maths' }. */
export function parseCatalogName(catalogName: string): { board: Board; subject: string } | null {
  for (const board of BOARD_PREFIXES) {
    if (catalogName.startsWith(`${board} `)) {
      const raw = catalogName.slice(board.length + 1).trim();
      if (!raw) return null;
      return { board, subject: SUBJECT_NAME_FIXES[raw] ?? raw };
    }
  }
  return null;
}

/**
 * Display subject for a stored name the index doesn't know: legacy unbranded A-Level keys
 * ("Physics", "Math" → "Maths") and custom names. Lets a legacy subject line up with its row.
 */
export function legacyDisplaySubject(storedName: string): string {
  const raw = storedName.trim();
  return SUBJECT_NAME_FIXES[raw] ?? raw;
}

/** Pure: exported for tests (fixture groups) as well as the real catalogue. */
export function buildSubjectIndex(level: ExamLevel, groups: SubjectGroups): IndexedSubject[] {
  const bySubject = new Map<string, IndexedSubject>();
  for (const group of groups) {
    for (const catalogName of group.subjects) {
      const parsed = parseCatalogName(catalogName);
      if (!parsed) continue; // unbranded/legacy: not shown
      let entry = bySubject.get(parsed.subject);
      if (!entry) {
        entry = { level, subject: parsed.subject, boards: [] };
        bySubject.set(parsed.subject, entry);
      }
      if (!entry.boards.some((b) => b.board === parsed.board)) {
        entry.boards.push({ board: parsed.board, catalogName });
      }
    }
  }
  const list = Array.from(bySubject.values());
  for (const e of list) {
    e.boards.sort((a, b) => BOARD_ORDER.indexOf(a.board) - BOARD_ORDER.indexOf(b.board));
  }
  return list.sort((a, b) => a.subject.localeCompare(b.subject, 'en-GB'));
}

const cache = new Map<ExamLevel, IndexedSubject[]>();

export function getSubjectIndex(level: ExamLevel): IndexedSubject[] {
  let idx = cache.get(level);
  if (!idx) {
    idx = buildSubjectIndex(level, level === 'GCSE' ? GCSE_SUBJECT_GROUPS : ALEVEL_SUBJECT_GROUPS);
    cache.set(level, idx);
  }
  return idx;
}

/** Look up a stored subject name ("AQA Maths") in the index. Null for legacy/custom names. */
export function findByCatalogName(
  level: ExamLevel,
  catalogName: string,
): { entry: IndexedSubject; board: Board } | null {
  for (const entry of getSubjectIndex(level)) {
    const hit = entry.boards.find((b) => b.catalogName === catalogName);
    if (hit) return { entry, board: hit.board };
  }
  return null;
}

/** True when the only board we have is the International A Level (Accounting): always show the sheet. */
export function isInternationalOnly(entry: IndexedSubject): boolean {
  return entry.boards.length === 1 && entry.boards[0].board === 'Edexcel International';
}

// ─── Popular six (product, JCQ 2025 entry volumes; display order) ──────────────

export const POPULAR_SUBJECTS: Record<ExamLevel, readonly string[]> = {
  GCSE: [
    'Maths',
    'English Language',
    'English Literature',
    'Combined Science',
    'History',
    'Geography',
  ],
  A_LEVEL: ['Maths', 'Psychology', 'Biology', 'Chemistry', 'Business', 'History'],
};

// ─── "Not sure yet" default board (product table; IAL is never the default) ────

export const DEFAULT_BOARD: Record<ExamLevel, Readonly<Record<string, Board>>> = {
  GCSE: {
    Maths: 'Edexcel',
    'English Language': 'AQA',
    'English Literature': 'AQA',
    Biology: 'AQA',
    Chemistry: 'AQA',
    Physics: 'AQA',
    'Combined Science': 'AQA',
    'Computer Science': 'OCR',
    History: 'Edexcel',
    Geography: 'AQA',
    French: 'AQA',
    Spanish: 'AQA',
    German: 'AQA',
    Business: 'AQA',
    Psychology: 'AQA',
    Sociology: 'AQA',
    'Religious Studies': 'AQA',
    Drama: 'AQA',
    'Art and Design': 'AQA',
    Music: 'Edexcel',
    'Physical Education': 'AQA',
    'Media Studies': 'AQA',
    'Food Preparation and Nutrition': 'AQA',
    'Design and Technology': 'AQA',
    Statistics: 'Edexcel',
  },
  A_LEVEL: {
    Maths: 'Edexcel',
    'Further Maths': 'Edexcel',
    Physics: 'AQA',
    Chemistry: 'AQA',
    Biology: 'AQA',
    'Computer Science': 'AQA',
    Economics: 'Edexcel',
    'English Language': 'AQA',
    'English Literature': 'AQA',
    History: 'AQA',
    Geography: 'AQA',
    Psychology: 'AQA',
    Sociology: 'AQA',
    Business: 'Edexcel',
    French: 'AQA',
    Spanish: 'AQA',
    German: 'AQA',
    Politics: 'Edexcel',
    'Religious Studies': 'OCR',
    'Art and Design': 'AQA',
    Music: 'Edexcel',
    'Physical Education': 'AQA',
    'Drama and Theatre': 'AQA',
    'Design and Technology': 'AQA',
    Law: 'AQA',
    // Accounting: IAL only, no "Not sure yet".
  },
};

/** Board for "Not sure yet": the table's pick, else the first UK board, else null (IAL-only). */
export function defaultBoardFor(entry: IndexedSubject): BoardOption | null {
  const want = DEFAULT_BOARD[entry.level][entry.subject];
  const hit = want ? entry.boards.find((b) => b.board === want) : undefined;
  if (hit) return hit;
  return entry.boards.find((b) => b.board !== 'Edexcel International') ?? null;
}

// ─── Search ───────────────────────────────────────────────────────────────────

/** Alias → display subjects. Subjects missing at a level are simply not matched. */
const SEARCH_ALIASES: Record<string, readonly string[]> = {
  math: ['Maths', 'Further Maths'],
  maths: ['Maths', 'Further Maths'],
  'further math': ['Further Maths'],
  bio: ['Biology'],
  chem: ['Chemistry'],
  phys: ['Physics'],
  psych: ['Psychology'],
  econ: ['Economics'],
  soc: ['Sociology'],
  geog: ['Geography'],
  'comp sci': ['Computer Science'],
  cs: ['Computer Science'],
  computing: ['Computer Science'],
  eng: ['English Language', 'English Literature'],
  english: ['English Language', 'English Literature'],
  lang: ['English Language'],
  lit: ['English Literature'],
  pe: ['Physical Education'],
  sport: ['Physical Education'],
  rs: ['Religious Studies'],
  re: ['Religious Studies'],
  rps: ['Religious Studies'],
  religion: ['Religious Studies'],
  philosophy: ['Religious Studies'],
  ethics: ['Religious Studies'],
  dt: ['Design and Technology'],
  'd&t': ['Design and Technology'],
  'product design': ['Design and Technology'],
  art: ['Art and Design'],
  drama: ['Drama', 'Drama and Theatre'],
  theatre: ['Drama', 'Drama and Theatre'],
  science: ['Combined Science'],
  combined: ['Combined Science'],
  trilogy: ['Combined Science'],
  double: ['Combined Science'],
  govt: ['Politics'],
  government: ['Politics'],
  politics: ['Politics'],
  food: ['Food Preparation and Nutrition'],
  cooking: ['Food Preparation and Nutrition'],
  stats: ['Statistics'],
};

/** Typed queries that mean "subjects with an International A Level board". */
const IAL_ALIASES = ['ial', 'international'];

function normalise(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Case-insensitive: every typed word must start a word of the subject name ("lit", "english lit",
 * "comp sci"), or the query matches an alias (exactly, or as a prefix once 3+ letters are typed).
 */
export function matchesQuery(entry: IndexedSubject, query: string): boolean {
  const q = normalise(query);
  if (!q) return true;
  const words = normalise(entry.subject).split(' ');
  const tokens = q.split(' ');
  if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return true;

  const aliasHit = (alias: string) => alias === q || (q.length >= 3 && alias.startsWith(q));
  for (const [alias, subjects] of Object.entries(SEARCH_ALIASES)) {
    if (aliasHit(alias) && subjects.includes(entry.subject)) return true;
  }
  if (IAL_ALIASES.some(aliasHit)) {
    return entry.boards.some((b) => b.board === 'Edexcel International');
  }
  return false;
}

export function searchSubjects(level: ExamLevel, query: string): IndexedSubject[] {
  return getSubjectIndex(level).filter((e) => matchesQuery(e, query));
}
