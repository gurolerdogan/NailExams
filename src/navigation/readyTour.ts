import type { View } from 'react-native';

/**
 * The seam between Ready (which knows where its buttons are) and the tour drawn over the tabs
 * (components/readiness/ReadyTour.tsx). Ready offers the tour while it is on screen and takes the
 * offer back when it isn't, so the tour never points at another screen. The Log marks steps point
 * at an example sheet that MarksHost draws for the tour: it can't be typed in and saves nothing.
 */
export const LOG_TOUR_STEPS = [
  'logPaper',
  'logKind',
  'logQuestions',
  'logGot',
  'logTopics',
] as const;
export type LogTourStep = (typeof LOG_TOUR_STEPS)[number];
/** Steps Ready itself is asked to find. */
export type ScreenTourStep = 'bar' | 'log' | 'next' | 'tabs';
export type TourStep = ScreenTourStep | LogTourStep;
/** In window coordinates. */
export type TourRect = { x: number; y: number; width: number; height: number };

export type TourOffer = {
  /** Steps that have something to point at right now, in order. */
  steps: TourStep[];
  /** Brings the target on screen and says where it is; null when it can't be found. */
  measure: (step: ScreenTourStep) => Promise<TourRect | null>;
  /** The tour is over: put the screen back as it was. */
  onDone: () => void;
};

/** Device-level like the walkthrough (outside STORAGE_KEYS): sign-out and wipes keep it. V2 (build 14)
 * added the Log marks part, so phones that saw V1 get it once more. */
export const READY_TOUR_KEY = 'NE_READY_TOUR_V2_DONE';

let offer: TourOffer | null = null;
let replay = false;
let logStep: LogTourStep | null = null;
let sheetOpen = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Returns the clean-up for useEffect. */
export function offerReadyTour(next: TourOffer): () => void {
  offer = next;
  notify();
  return () => {
    if (offer !== next) return;
    offer = null;
    notify();
  };
}

/** The ? on Ready and Settings → "Show me around": shows it (again) once Ready is on screen. */
export function replayReadyTour(): void {
  replay = true;
  notify();
}

export function endReplay(): void {
  replay = false;
}

export const isLogTourStep = (step: TourStep): step is LogTourStep =>
  (LOG_TOUR_STEPS as readonly string[]).includes(step);

/** Which part of the example sheet the tour is on; null puts the sheet away. */
export function setLogTour(step: LogTourStep | null): void {
  if (logStep === step) return;
  logStep = step;
  notify();
}

/** A real log or redo list is open (a notification can do that): the tour waits under it. */
export function setSheetOpen(open: boolean): void {
  if (sheetOpen === open) return;
  sheetOpen = open;
  notify();
}

export const readyTourState = () => ({ offer, replay, logStep, sheetOpen });

export function onReadyTourChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ─── Where the example sheet's controls are ────────────────────────────────────

const targets = new Map<LogTourStep, View>();

/** `ref` for a control the tour can point at. */
export const logTourTarget: Record<LogTourStep, (view: View | null) => void> = Object.fromEntries(
  LOG_TOUR_STEPS.map((step) => [
    step,
    (view: View | null) => {
      if (view) targets.set(step, view);
      else targets.delete(step);
    },
  ]),
) as Record<LogTourStep, (view: View | null) => void>;

const POLL_MS = 60;
const MAX_POLLS = 30;

const rectOf = (view: View | undefined): Promise<TourRect | null> =>
  new Promise((resolve) => {
    if (!view?.measureInWindow) resolve(null);
    else
      view.measureInWindow((x, y, width, height) =>
        resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
      );
  });

/** Waits for the sheet to load and stop sliding: the same place twice in a row. */
export async function measureLogTarget(step: LogTourStep): Promise<TourRect | null> {
  let last: TourRect | null = null;
  for (let i = 0; i < MAX_POLLS; i++) {
    await new Promise((done) => setTimeout(done, POLL_MS));
    const rect = await rectOf(targets.get(step));
    if (rect && last && Math.abs(rect.y - last.y) < 1 && Math.abs(rect.height - last.height) < 1) {
      return rect;
    }
    last = rect;
  }
  return last;
}
