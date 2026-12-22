import type { EntryPoint } from '../services/marks/markEvents';

/**
 * The seam between the logging UI (M4) and every screen that opens it (M5). Screens call
 * openLogMarks() / openRedoList(); the logging UI registers itself once, near the navigation root.
 * Before it has, the calls do nothing.
 */
export type LogMarksParams = {
  entryPoint: EntryPoint;
  /** Preselects. Leave out for "last paper used". */
  subjectId?: string;
  paperId?: string;
  topicId?: string;
  /** 'YYYY-MM', e.g. from a timed-paper item. */
  series?: string;
  /** A paper without a year (timed specimen or mock). */
  source?: 'specimen' | 'mock';
  /** Questions to start with, e.g. "Q1–5" from a Today item. */
  questions?: string;
  /** 'paper' opens the whole-paper screen (timed, find_level). Default 'quick'. */
  kind?: 'quick' | 'paper';
  /** It was sat against our full-paper timer. */
  timed?: boolean;
  /** A log to edit. */
  entryId?: string;
};

export type RedoListParams = { subjectId?: string; paperId?: string };

export type MarksUi = {
  openLogMarks: (params: LogMarksParams) => void;
  openRedoList: (params: RedoListParams) => void;
};

let ui: MarksUi | null = null;

/** Returns the clean-up for useEffect. */
export function registerMarksUi(next: MarksUi): () => void {
  ui = next;
  return () => {
    if (ui === next) ui = null;
  };
}

export const openLogMarks = (params: LogMarksParams) => ui?.openLogMarks(params);
/** No params = every paper. */
export const openRedoList = (params: RedoListParams = {}) => ui?.openRedoList(params);
