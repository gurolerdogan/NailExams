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

/** Reveal copy. No shame (brand voice): an overconfident catch is framed as a win. */
export function revealCopy(r: Reveal, mark: SelfMark): { title: string; sub: string } {
  const label = SELF_MARK_LABEL[mark];
  if (r.kind === 'overconfident') {
    return {
      title: `You felt ${r.felt}, you knew ${label}`,
      sub: "Good catch: that's one you'd have skipped. It'll come back sooner.",
    };
  }
  if (r.kind === 'underconfident') {
    return {
      title: `You felt ${r.felt}, you knew ${label}`,
      sub: 'You know more than you think.',
    };
  }
  return {
    title: `You felt ${r.felt}, you knew ${label}`,
    sub: 'Spot on. Your page backs it up.',
  };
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
  if (cmp === 'less') return 'Less than last time. Normal when it has been a while.';
  return null;
}

/**
 * A topic has a "blurt gap" when its latest blurt showed the student felt more than they knew,
 * or recalled not much. The auto-rolling plan brings these back sooner.
 */
export function hasBlurtGap(latest: Blurt | undefined): boolean {
  if (!latest) return false;
  return latest.selfMark === 'not_much' || latest.felt > suggestConfidence(latest.felt, latest.selfMark);
}
