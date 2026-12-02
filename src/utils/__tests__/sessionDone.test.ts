/* QA 2.0 bug 1: a plan session is done only when its topic was checked in on the session's own
 * date. The rolling plan brings checked-in topics back, and those return visits start as not done. */
import { buildCheckinIndex, datesAllDone, isSessionDone } from '../sessionDone';
import { computeEarnedBadges } from '../../services/badges/badgeService';
import type { PlanSession, WeeklyPlan } from '../../types/plan';
import type { PracticeAttempt } from '../../types/practice';
import type { Topic } from '../../types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h).getTime();
const attempt = (topicId: string, ts: number): PracticeAttempt => ({
  id: `${topicId}-${ts}`,
  subjectId: 's1',
  topicId,
  ts,
  confidence: 2,
});
const session = (
  topicId: string,
  date: string,
  status: PlanSession['status'] = 'PLANNED',
): PlanSession => ({
  id: `${topicId}-${date}`,
  date,
  subjectId: 's1',
  topicId,
  title: `Maths — ${topicId}`,
  status,
  createdAt: 0,
  updatedAt: 0,
});

describe('isSessionDone', () => {
  const idx = buildCheckinIndex([attempt('t1', at(2026, 12, 7))]);

  it('a topic checked in on the session date is done', () => {
    expect(isSessionDone(session('t1', '2026-12-07'), idx)).toBe(true);
  });

  it('a resurfaced review of an already-rated topic is not done (the repro: rated 2, back two days later)', () => {
    expect(isSessionDone(session('t1', '2026-12-09'), idx)).toBe(false);
  });

  it('a check-in on another day does not count for an earlier session either', () => {
    expect(isSessionDone(session('t1', '2026-12-05'), idx)).toBe(false);
  });

  it('uses the local date: 23:30 counts for that day, 00:30 for the next', () => {
    const late = buildCheckinIndex([attempt('t2', new Date(2026, 11, 7, 23, 30).getTime())]);
    expect(isSessionDone(session('t2', '2026-12-07'), late)).toBe(true);
    const early = buildCheckinIndex([attempt('t2', new Date(2026, 11, 8, 0, 30).getTime())]);
    expect(isSessionDone(session('t2', '2026-12-07'), early)).toBe(false);
    expect(isSessionDone(session('t2', '2026-12-08'), early)).toBe(true);
  });

  it('an explicit DONE status still counts', () => {
    expect(isSessionDone(session('t9', '2026-12-07', 'DONE'), idx)).toBe(true);
  });
});

describe('datesAllDone (Plan "All done!" header, Home day pills)', () => {
  it('a future day made only of reviews is not "All done"', () => {
    const idx = buildCheckinIndex([attempt('t1', at(2026, 12, 7)), attempt('t2', at(2026, 12, 7))]);
    const done = datesAllDone(
      [session('t1', '2026-12-07'), session('t2', '2026-12-07'), session('t1', '2026-12-09')],
      idx,
    );
    expect([...done]).toEqual(['2026-12-07']);
  });

  it('a day is done only when every session on it is', () => {
    const idx = buildCheckinIndex([attempt('t1', at(2026, 12, 7))]);
    expect(datesAllDone([session('t1', '2026-12-07'), session('t2', '2026-12-07')], idx).size).toBe(
      0,
    );
  });
});

describe('week_complete badge', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 13, 12)); // Sun 13 Dec
  });
  afterEach(() => jest.useRealTimers());

  const topics: Topic[] = [
    { id: 't1', subjectId: 's1', name: 't1', confidence: 3, createdAt: 0, updatedAt: 0 },
    { id: 't2', subjectId: 's1', name: 't2', confidence: 3, createdAt: 0, updatedAt: 0 },
  ];
  const plan = {
    id: 'p',
    weekStart: '2026-12-07',
    sessionsPerDay: 1,
    createdAt: 0,
    updatedAt: 0,
    sessions: [
      session('t1', '2026-12-07'),
      session('t2', '2026-12-08'),
      session('t1', '2026-12-10'),
    ],
  } as WeeklyPlan;
  const rhythm = { daysThisWeek: 0, rhythmWeeks: 0, revisionDays: 0 };

  it("is not awarded when the week's review of t1 was never done, even though every topic has a confidence", () => {
    const attempts = [attempt('t1', at(2026, 12, 7)), attempt('t2', at(2026, 12, 8))];
    expect(computeEarnedBadges([], topics, attempts, plan, rhythm, null).has('week_complete')).toBe(
      false,
    );
  });

  it('is awarded once every session was checked in on its own date', () => {
    const attempts = [
      attempt('t1', at(2026, 12, 7)),
      attempt('t2', at(2026, 12, 8)),
      attempt('t1', at(2026, 12, 10)),
    ];
    expect(computeEarnedBadges([], topics, attempts, plan, rhythm, null).has('week_complete')).toBe(
      true,
    );
  });
});
