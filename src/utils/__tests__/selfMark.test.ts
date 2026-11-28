import {
  suggestConfidence, computeReveal, compareToLastTime, hasBlurtGap, revealCopy,
} from '../selfMark';
import type { Blurt, Confidence, SelfMark } from '../../types/blurt';

describe('self-mark → suggested confidence', () => {
  const cases: [Confidence, SelfMark, Confidence][] = [
    [4, 'some', 3], [5, 'some', 3], [2, 'some', 2], [1, 'some', 2],
    [2, 'most', 4], [4, 'most', 4], [5, 'most', 5],
    [3, 'not_much', 2], [5, 'not_much', 2], [1, 'not_much', 1],
  ];
  it.each(cases)('felt %i + %s → %i', (felt, mark, expected) => {
    expect(suggestConfidence(felt, mark)).toBe(expected);
  });

  it('classifies the reveal', () => {
    expect(computeReveal(4, 'some')).toMatchObject({ suggested: 3, gap: 1, kind: 'overconfident' });
    expect(computeReveal(2, 'most')).toMatchObject({ suggested: 4, gap: -2, kind: 'underconfident' });
    expect(computeReveal(5, 'most')).toMatchObject({ gap: 0, kind: 'calibrated' });
  });

  it('reveal copy never shames', () => {
    for (const felt of [1, 2, 3, 4, 5] as Confidence[]) {
      for (const mark of ['most', 'some', 'not_much'] as SelfMark[]) {
        const { title, sub } = revealCopy(computeReveal(felt, mark), mark);
        expect(`${title} ${sub}`).not.toMatch(/fail|wrong|bad|lazy|behind/i);
      }
    }
  });
});

describe('last time + blurt gap', () => {
  it('compares against the previous mark', () => {
    expect(compareToLastTime(undefined, 'most')).toBeNull();
    expect(compareToLastTime('some', 'most')).toBe('more');
    expect(compareToLastTime('most', 'not_much')).toBe('less');
    expect(compareToLastTime('some', 'some')).toBe('same');
  });

  const b = (felt: Confidence, selfMark: SelfMark): Blurt => ({
    id: 'b', topicId: 't', subjectId: 's', attemptId: 'a', ts: 1, felt, selfMark, saved: felt,
  });
  it('flags overconfidence and "not much" as a gap', () => {
    expect(hasBlurtGap(undefined)).toBe(false);
    expect(hasBlurtGap(b(4, 'some'))).toBe(true);
    expect(hasBlurtGap(b(1, 'not_much'))).toBe(true);
    expect(hasBlurtGap(b(2, 'most'))).toBe(false);
    expect(hasBlurtGap(b(5, 'most'))).toBe(false);
  });
});
