import { computeCheckinStreak } from '../streak';
import type { PracticeAttempt } from '../../types/practice';

const DAY = 24 * 60 * 60 * 1000;

function attemptDaysAgo(daysAgo: number): PracticeAttempt {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return {
    id: `a${daysAgo}`,
    subjectId: 's',
    topicId: 't',
    ts: d.getTime() - daysAgo * DAY,
    confidence: 3,
  };
}

describe('computeCheckinStreak', () => {
  it('is 0 with no attempts', () => {
    expect(computeCheckinStreak([])).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    expect(computeCheckinStreak([0, 1, 2].map(attemptDaysAgo))).toBe(3);
  });

  it('breaks on a missed day', () => {
    expect(computeCheckinStreak([0, 2, 3].map(attemptDaysAgo))).toBe(1);
  });
});
