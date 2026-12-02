/* QA 2.0: rolling plan edge cases — 1.8-shaped plans, DST, manual plan swapped in mid-roll. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { rollPlan, ensureRolledPlan } from '../rollingPlan';
import { generatePlan } from '../generateWeeklyPlan';
import { setActiveUserId } from '../../storage/userScope';
import { savePlan, loadPlan } from '../../storage/planStorage';
import { saveSubjects, saveTopics } from '../../storage/nailexamsStorage';
import type { Subject, Topic } from '../../../types/models';
import type { PlanConfig, WeeklyPlan } from '../../../types/plan';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  deleteAsync: jest.fn(async () => {}),
}));

const DAY = 24 * 60 * 60 * 1000;
const subject: Subject = {
  id: 's1',
  name: 'Biology',
  examLevel: 'GCSE',
  createdAt: 0,
  updatedAt: 0,
};
const topic = (
  id: string,
  confidence: Topic['confidence'] = 0,
  lastPracticedAt?: number,
): Topic => ({
  id,
  subjectId: 's1',
  name: `Cells: ${id}`,
  confidence,
  lastPracticedAt,
  createdAt: 0,
  updatedAt: 0,
});
const many = Array.from({ length: 60 }, (_, i) => topic(`t${i}`));
const config: PlanConfig = {
  durationDays: 30,
  subjectIds: ['s1'],
  topicsPerDay: 2,
  topicOrder: 'subjects-first',
  studyDays: [0, 1, 2, 3, 4],
};

/** A plan exactly as 1.8 stored it: no `mode`, no `rolledOn`. */
function plan18(startTs: number, topics: Topic[] = many): WeeklyPlan {
  jest.setSystemTime(startTs);
  const p = generatePlan({ subjects: [subject], topics, config });
  const { mode: _m, rolledOn: _r, ...legacy } = p;
  return legacy as WeeklyPlan;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('upgrade from 1.8', () => {
  it('a 1.8 auto plan rolls; every session up to today is kept verbatim (ids, dates, status)', () => {
    const start = new Date(2026, 10, 23, 9).getTime(); // Mon 23 Nov 2026
    const p = plan18(start);
    const now = start + 16 * DAY; // Wed 9 Dec
    jest.setSystemTime(now);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
      now,
    })!;
    expect(rolled).not.toBeNull();
    const upTo = (pl: WeeklyPlan) => pl.sessions.filter((s) => s.date <= '2026-12-09');
    expect(upTo(rolled)).toEqual(upTo(p));
    expect(rolled.id).toBe(p.id);
    expect(rolled.mode).toBe('auto');
  });

  it('a 1.8 manual plan (topicsPerDay 0, no mode) is never rolled', () => {
    const p = {
      ...plan18(new Date(2026, 10, 23, 9).getTime()),
      topicsPerDay: 0,
      sessionsPerDay: 0,
    };
    jest.setSystemTime(new Date(2026, 11, 9, 9));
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
  });
});

describe('DST (Europe/London)', () => {
  it('rolling across the March clock change keeps the end date and never double-books a day', () => {
    const start = new Date(2027, 2, 15, 9).getTime(); // Mon 15 Mar 2027
    const p = plan18(start);
    const now = new Date(2027, 2, 27, 23, 30).getTime(); // Sat 27 Mar, 23:30 (clocks go forward 28th)
    jest.setSystemTime(now);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
      now,
    })!;
    const dates = rolled.sessions.map((s) => s.date);
    expect(dates.every((d) => d <= '2027-04-13')).toBe(true); // 15 Mar + 29 days
    const perDay = new Map<string, number>();
    for (const d of dates) perDay.set(d, (perDay.get(d) ?? 0) + 1);
    expect([...perDay.values()].every((n) => n <= config.topicsPerDay)).toBe(true);
    expect(dates).not.toContain('2027-03-28'); // Sunday: not a study day
    expect(dates).toContain('2027-03-29'); // first study day after the change is filled
  });

  it('rolling across the October clock change: same guarantees', () => {
    const start = new Date(2026, 9, 12, 9).getTime(); // Mon 12 Oct 2026
    const p = plan18(start);
    const now = new Date(2026, 9, 24, 23, 30).getTime(); // Sat 24 Oct (clocks go back 25th)
    jest.setSystemTime(now);
    const rolled = rollPlan({
      plan: p,
      subjects: [subject],
      topics: many,
      config,
      attempts: [],
      blurts: [],
      now,
    })!;
    const dates = rolled.sessions.map((s) => s.date);
    expect(dates.every((d) => d <= '2026-11-10')).toBe(true);
    expect(dates).toContain('2026-10-26');
    expect(new Set(rolled.sessions.map((s) => s.id)).size).toBe(rolled.sessions.length);
  });
});

describe('ensureRolledPlan vs a plan replaced mid-roll', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    setActiveUserId('u1');
  });

  it('a manual plan saved while a roll is in flight is not overwritten', async () => {
    jest.useRealTimers(); // AsyncStorage mock resolves on microtasks; keep it simple
    const auto = generatePlan({
      subjects: [subject],
      topics: many,
      config,
      start: new Date(Date.now() - 3 * DAY),
    });
    await saveSubjects([subject]);
    await saveTopics(many);
    await savePlan(auto);
    const manual: WeeklyPlan = {
      ...auto,
      id: 'manual-1',
      mode: 'manual',
      topicsPerDay: 0,
      sessionsPerDay: 0,
      sessions: [],
    };

    const rolling = ensureRolledPlan({ force: true });
    await savePlan(manual);
    await rolling;
    expect((await loadPlan())?.id).toBe('manual-1');
    expect((await loadPlan())?.sessions).toEqual([]);
  });
});
