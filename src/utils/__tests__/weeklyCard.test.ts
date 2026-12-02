import {
  computeWeeklyStats,
  isWeeklyCardDay,
  weekStartOf,
  weeklyCardRangeLabel,
  weeklyCardWindow,
} from '../weeklyCard';
import type { PracticeAttempt } from '../../types/practice';

// Mon 30 Nov – Sun 6 Dec 2026 is "this week" below.
const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h, 0, 0, 0);
const WEEK = { start: at(11, 30, 0).getTime(), end: at(12, 7, 0).getTime() };

let n = 0;
function a(topicId: string, ts: Date, confidence: PracticeAttempt['confidence']): PracticeAttempt {
  n++;
  return { id: `a${n}`, subjectId: 's1', topicId, ts: ts.getTime(), confidence };
}

describe('computeWeeklyStats — "turned green"', () => {
  it('counts a topic first checked in this week at 4 or 5', () => {
    expect(computeWeeklyStats([a('t1', at(12, 1), 4)], WEEK).turnedGreen).toEqual(['t1']);
  });

  it('counts a topic that was red/amber before the week and is green now', () => {
    const attempts = [a('t1', at(11, 20), 2), a('t1', at(12, 2), 3), a('t1', at(12, 3), 5)];
    expect(computeWeeklyStats(attempts, WEEK).turnedGreen).toEqual(['t1']);
  });

  it('does not count a topic that was already green before the week', () => {
    const attempts = [a('t1', at(11, 20), 4), a('t1', at(12, 2), 5)];
    expect(computeWeeklyStats(attempts, WEEK).turnedGreen).toEqual([]);
  });

  it('uses the latest check-in this week: green then back to 3 is not green', () => {
    const attempts = [a('t1', at(12, 1), 5), a('t1', at(12, 4), 3)];
    expect(computeWeeklyStats(attempts, WEEK).turnedGreen).toEqual([]);
  });

  it('uses the latest check-in before the week, regardless of array order', () => {
    // Was green long ago, dropped to 2 just before the week, green again now → counts.
    const attempts = [a('t1', at(11, 28), 2), a('t1', at(11, 1), 5), a('t1', at(12, 1), 4)];
    expect(computeWeeklyStats(attempts, WEEK).turnedGreen).toEqual(['t1']);
  });

  it('ignores check-ins outside the window', () => {
    const attempts = [a('t1', at(12, 8), 5), a('t2', at(11, 29), 5)];
    expect(computeWeeklyStats(attempts, WEEK)).toEqual({
      checkins: 0,
      topicsRevised: 0,
      turnedGreen: [],
    });
  });

  it('lists most recent first and counts check-ins and distinct topics', () => {
    const attempts = [
      a('t1', at(12, 1), 4),
      a('t2', at(12, 3), 5),
      a('t3', at(12, 2), 2),
      a('t3', at(12, 2, 18), 3),
    ];
    expect(computeWeeklyStats(attempts, WEEK)).toEqual({
      checkins: 4,
      topicsRevised: 3,
      turnedGreen: ['t2', 't1'],
    });
  });
});

describe('weekly card window', () => {
  it('weeks start on Monday', () => {
    expect(weekStartOf(at(12, 6, 21))).toEqual(at(11, 30, 0));
    expect(weekStartOf(at(11, 30, 0))).toEqual(at(11, 30, 0));
  });

  it('is offered on Sunday and Monday only', () => {
    expect(isWeeklyCardDay(at(12, 6))).toBe(true); // Sun
    expect(isWeeklyCardDay(at(12, 7))).toBe(true); // Mon
    expect(isWeeklyCardDay(at(12, 8))).toBe(false); // Tue
    expect(isWeeklyCardDay(at(12, 5))).toBe(false); // Sat
  });

  it('on Sunday covers this week so far', () => {
    const now = at(12, 6, 20);
    expect(weeklyCardWindow(now)).toEqual({
      start: at(11, 30, 0).getTime(),
      end: now.getTime() + 1,
    });
  });

  it('on Monday covers the week that just ended', () => {
    expect(weeklyCardWindow(at(12, 7, 9))).toEqual(WEEK);
  });

  it('labels the range', () => {
    expect(weeklyCardRangeLabel(WEEK)).toBe('30 Nov – 6 Dec');
    expect(weeklyCardRangeLabel({ start: at(12, 7, 0).getTime(), end: 0 })).toBe('7–13 Dec');
  });
});
