import type { Blurt, Confidence, SelfMark } from '../types/blurt';

/**
 * Each self-mark maps to a confidence band. The suggestion is the felt confidence clamped into
 * that band, so we move the student's own number as little as possible:
 *   most     → 4–5
 *   some     → 2–3
 *   not_much → 1–2
 * e.g. felt 4 + "some" → 3; felt 2 + "most" → 4; felt 5 + "most" → 5.
 */
export const SELF_MARK_BANDS: Record<SelfMark, { min: Confidence; max: Confidence }> = {
  most: { min: 4, max: 5 },
  some: { min: 2, max: 3 },
  not_much: { min: 1, max: 2 },
};

export const SELF_MARK_LABEL: Record<SelfMark, string> = {
  most: 'most of it',
  some: 'some of it',
  not_much: 'not much',
};

const MARK_RANK: Record<SelfMark, number> = { not_much: 0, some: 1, most: 2 };

export function suggestConfidence(felt: Confidence, mark: SelfMark): Confidence {
  const { min, max } = SELF_MARK_BANDS[mark];
  return Math.min(max, Math.max(min, felt)) as Confidence;
}

export type Reveal = {
  felt: Confidence;
  suggested: Confidence;
  /** felt − suggested. > 0 = felt more than they knew; < 0 = knew more than they felt. */
  gap: number;
  kind: 'overconfident' | 'underconfident' | 'calibrated';
};

export function computeReveal(felt: Confidence, mark: SelfMark): Reveal {
  const suggested = suggestConfidence(felt, mark);
  const gap = felt - suggested;
  return {
    felt,
    suggested,
    gap,
    kind: gap > 0 ? 'overconfident' : gap < 0 ? 'underconfident' : 'calibrated',
  };
}

/**
 * Reveal copy (product review 2.0, R1–R3). One scale: both numbers are confidence levels, and the
 * credit goes to the page, not the student, so it never reads as a verdict on them. `_mark` kept
 * for call-site compatibility.
 */
export function revealCopy(r: Reveal, _mark?: SelfMark): { title: string; sub: string } {
  const title = `You said ${r.felt}. Your page says ${r.suggested}.`;
  if (r.kind === 'overconfident') {
    return { title, sub: "Good catch. Now you know, and it'll come back sooner." };
  }
  if (r.kind === 'underconfident') {
    return { title, sub: 'You know more than you think.' };
  }
  return {
    title,
    sub:
      r.suggested >= 4
        ? 'Spot on. Your page backs it up.'
        : "Honest call. It'll come back soon, so you get another go.",
  };
}

/** Helper under the "Save as" pills (R6): the app picked the number, the student stays in control. */
export function suggestedHelperCopy(suggested: Confidence): string {
  return `We picked ${suggested} from your page. Tap to change it.`;
}

/** "Last time" comparison against the previous blurt of the same topic. */
export function compareToLastTime(
  previous: SelfMark | undefined,
  current: SelfMark,
): 'more' | 'same' | 'less' | null {
  if (!previous) return null;
  const d = MARK_RANK[current] - MARK_RANK[previous];
  return d > 0 ? 'more' : d < 0 ? 'less' : 'same';
}

export function lastTimeCopy(cmp: 'more' | 'same' | 'less' | null): string | null {
  if (cmp === 'more') return 'More than last time.';
  if (cmp === 'same') return 'Same as last time.';
  if (cmp === 'less') return "Less than last time. Normal after a break: that's why it's back.";
  return null;
}

/**
 * A topic has a "blurt gap" when its latest blurt showed the student felt more than they knew,
 * or recalled not much. The auto-rolling plan brings these back sooner.
 */
export function hasBlurtGap(latest: Blurt | undefined): boolean {
  if (!latest) return false;
  return (
    latest.selfMark === 'not_much' || latest.felt > suggestConfidence(latest.felt, latest.selfMark)
  );
}
