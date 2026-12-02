import AsyncStorage from '@react-native-async-storage/async-storage';

import { rollPlan, isManualPlan, computeResurfaceIds, ensureRolledPlan } from '../rollingPlan';
import { generatePlan } from '../generateWeeklyPlan';
import { setActiveUserId } from '../../storage/userScope';
import { savePlan, loadPlan } from '../../storage/planStorage';
import { saveSubjects, saveTopics } from '../../storage/nailexamsStorage';
import type { Subject, Topic } from '../../../types/models';
import type { PlanConfig, WeeklyPlan } from '../../../types/plan';
import type { Blurt } from '../../../types/blurt';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  deleteAsync: jest.fn(async () => {}),
}));

const DAY = 24 * 60 * 60 * 1000;
// Monday 7 Dec 2026, 10:00 local
const MON = new Date(2026, 11, 7, 10, 0, 0).getTime();

const subject: Subject = {
  id: 's1',
  name: 'Biology',
  examLevel: 'GCSE',
  createdAt: 0,
  updatedAt: 0,
};
function topic(id: string, confidence: Topic['confidence'] = 0, lastPracticedAt?: number): Topic {
  return {
    id,
    subjectId: 's1',
    name: `Cells: ${id}`,
    confidence,
    lastPracticedAt,
    createdAt: 0,
    updatedAt: 0,
  };
}
const config: PlanConfig = {
  durationDays: 30,
  subjectIds: ['s1'],
  topicsPerDay: 2,
  topicOrder: 'round-robin',
  studyDays: [0, 1, 2, 3, 4, 5, 6],
};

function blurt(topicId: string, ts: number, over: Partial<Blurt> = {}): Blurt {
  return {
    id: `b-${topicId}`,
    topicId,
    subjectId: 's1',
    attemptId: 'a',
    ts,
    selfMark: 'some',
    felt: 4,
    saved: 3,
    ...over,
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(MON);
});
afterEach(() => jest.useRealTimers());

function autoPlanStartedDaysAgo(n: number, topics: Topic[]): WeeklyPlan {
  jest.setSystemTime(MON - n * DAY);
  const p = generatePlan({ subjects: [subject], topics, config });
  jest.setSystemTime(MON);
  return p;
}

describe('isManualPlan', () => {
  it('detects explicit and legacy manual plans', () => {
    const base = autoPlanStartedDaysAgo(0, [topic('a')]);
    expect(isManualPlan(base)).toBe(false);
    expect(isManualPlan({ ...base, mode: 'manual' })).toBe(true);
    expect(isManualPlan({ ...base, mode: undefined, topicsPerDay: 0 })).toBe(true);
  });
});

describe('rollPlan', () => {
  const many = Array.from({ length: 40 }, (_, i) => topic(`t${i}`));

  it('never overwrites a manual plan', () => {
    const p = { ...autoPlanStartedDaysAgo(3, many), mode: 'manual' as const };
    expect(
      rollPlan({
        plan: p,
        subjects: [subject],
        topics: many,
        config,
        attempts: [],
        blurts: [],
        force: true,
      }),
    ).toBeNull();
    const legacy = { ...autoPlanStartedDaysAgo(3, many), mode: undefined, topicsPerDay: 0 };
    expect(
      rollPlan({
        plan: legacy,
        subjects: [subject],
        topics: many,
        config,
        attempts: [],
        blurts: [],
        force: true,
      }),
    ).toBeNull();
  });

  it('rolls at most once a day unless forced', () => {
    const p = autoPlanStartedDaysAgo(3, many);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
    })!;
    expect(rolled.rolledOn).toBe('2026-12-07');
    expect(
      rollPlan({
        plan: rolled,
        subjects: [subject],
        topics: many,
        config,
        attempts: [],
        blurts: [],
      }),
    ).toBeNull();
    expect(
      rollPlan({
        plan: rolled,
        subjects: [subject],
        topics: many,
        config,
        attempts: [],
        blurts: [],
        force: true,
      }),
    ).not.toBeNull();
  });

  it('keeps past days and today untouched and keeps the plan end date', () => {
    const p = autoPlanStartedDaysAgo(3, many);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
    })!;
    const upToToday = (pl: WeeklyPlan) => pl.sessions.filter((s) => s.date <= '2026-12-07');
    expect(upToToday(rolled)).toEqual(upToToday(p));
    expect(rolled.id).toBe(p.id);
    expect(rolled.planStart).toBe(p.planStart);
    const last = [...rolled.sessions].sort((a, b) => a.date.localeCompare(b.date)).pop()!;
    expect(last.date <= '2027-01-02').toBe(true); // planStart 4 Dec + 30 days − 1
  });

  it("doesn't repeat today's topics tomorrow", () => {
    const p = autoPlanStartedDaysAgo(1, many);
    const today = p.sessions.filter((s) => s.date === '2026-12-07').map((s) => s.topicId);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
    })!;
    const tomorrow = rolled.sessions.filter((s) => s.date === '2026-12-08').map((s) => s.topicId);
    expect(tomorrow.some((id) => today.includes(id))).toBe(false);
  });

  it('brings a blurt-gap topic back, ahead of untouched topics', () => {
    // "gap" was checked in 3 days ago at a felt 4 but blurt said "some" → saved 3
    const gapTopic = topic('gap', 3, MON - 3 * DAY);
    const topics = [...many, gapTopic];
    const p = autoPlanStartedDaysAgo(5, topics);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics,
      config,
      attempts: [],
      blurts: [blurt('gap', MON - 3 * DAY + 1000)],
    })!;
    const tomorrow = rolled.sessions.filter((s) => s.date === '2026-12-08').map((s) => s.topicId);
    expect(tomorrow[0]).toBe('gap');
  });

  it('returns null once the plan has ended', () => {
    const p = autoPlanStartedDaysAgo(30, many);
    expect(
      rollPlan({ plan: p, subjects: [subject], topics: many, config, attempts: [], blurts: [] }),
    ).toBeNull();
  });
});

describe('computeResurfaceIds', () => {
  it('orders gap first, then weakest; skips strong, not-due and unchecked topics', () => {
    const topics = [
      topic('weak', 1, MON - 4 * DAY), // due (3d)
      topic('mid', 3, MON - 8 * DAY), // due (7d)
      topic('fresh', 1, MON - 1 * DAY), // not due
      topic('strong', 5, MON - 30 * DAY), // strong, no gap → normal scheduling
      topic('gap', 4, MON - 2 * DAY), // gap → due after 2d
      topic('new', 0),
    ];
    const blurts = [blurt('gap', MON - 2 * DAY + 1000, { felt: 5, selfMark: 'some' })];
    expect(computeResurfaceIds(topics, blurts, MON)).toEqual(['gap', 'weak', 'mid']);
  });

  it('ignores a blurt superseded by a later tap check-in', () => {
    const topics = [topic('x', 4, MON - 5 * DAY)];
    const blurts = [blurt('x', MON - 10 * DAY)];
    expect(computeResurfaceIds(topics, blurts, MON)).toEqual([]);
  });
});

describe('ensureRolledPlan (storage)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    setActiveUserId('u1');
  });

  it('saves a rolled auto plan', async () => {
    const topics = Array.from({ length: 20 }, (_, i) => topic(`t${i}`));
    await saveSubjects([subject]);
    await saveTopics(topics);
    await savePlan(autoPlanStartedDaysAgo(2, topics));
    const rolled = await ensureRolledPlan();
    expect(rolled?.rolledOn).toBe('2026-12-07');
    expect((await loadPlan())?.rolledOn).toBe('2026-12-07');
  });

  it('leaves a stored manual plan byte-for-byte unchanged', async () => {
    const topics = Array.from({ length: 20 }, (_, i) => topic(`t${i}`));
    await saveSubjects([subject]);
    await saveTopics(topics);
    const manual: WeeklyPlan = {
      ...autoPlanStartedDaysAgo(2, topics),
      mode: 'manual',
      topicsPerDay: 0,
      sessionsPerDay: 0,
    };
    await savePlan(manual);
    const before = await AsyncStorage.getItem('NE_PLAN_V1_u1');
    expect(await ensureRolledPlan({ force: true })).toBeNull();
    expect(await AsyncStorage.getItem('NE_PLAN_V1_u1')).toBe(before);
  });
});
