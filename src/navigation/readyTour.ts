/**
 * The seam between Ready (which knows where its buttons are) and the tour drawn over the tabs
 * (components/readiness/ReadyTour.tsx). Ready offers the tour while it is on screen and takes the
 * offer back when it isn't, so the tour never points at another screen.
 */
export type TourStep = 'bar' | 'log' | 'next' | 'tabs';
/** In window coordinates. */
export type TourRect = { x: number; y: number; width: number; height: number };

export type TourOffer = {
  /** Steps that have something to point at right now, in order. */
  steps: TourStep[];
  /** Brings the target on screen and says where it is; null when it can't be found. */
  measure: (step: TourStep) => Promise<TourRect | null>;
  /** The tour is over: put the screen back as it was. */
  onDone: () => void;
};

/** Device-level like the walkthrough (outside STORAGE_KEYS): sign-out and wipes keep it. */
export const READY_TOUR_KEY = 'NE_READY_TOUR_V1_DONE';

let offer: TourOffer | null = null;
let replay = false;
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

/** Settings → "Show me around": shows it again the next time Ready is on screen. */
export function replayReadyTour(): void {
  replay = true;
  notify();
}

export function endReplay(): void {
  replay = false;
}

export const readyTourState = () => ({ offer, replay });

export function onReadyTourChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
