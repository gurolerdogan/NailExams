/* 2.0 beta: reminders name what's on Today, never a topic from the pre-beta topic plan.
 * Real storage, marks and Today code; only expo-notifications is mocked. Tue 1 Dec 2026, 10:00. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { rescheduleAll } from '../notificationService';
import { loadActivity } from '../activity';
import { todaySummary } from '../todayReminder';
import { addMarkEntry, recordRedoTry } from '../../marks/marksService';
import { loadMarksModel } from '../../marks/loadMarksModel';
import { setActiveUserId } from '../../storage/userScope';
import {
  saveProfile,
  saveSubjects,
  saveTopics,
  setOnboardingDone,
} from '../../storage/nailexamsStorage';
import { loadPlanConfig, savePlan, savePlanConfig } from '../../storage/planStorage';
import { appendAttempt } from '../../storage/practiceStorage';
import { loadRedoItems } from '../../storage/marksStorage';
import type { Subject, Topic } from '../../../types/models';
import type { TodayItem } from '../../../types/today';
import type { WeeklyPlan } from '../../../types/plan';

type Req = {
  identifier: string;
  content: { title: string; data: object };
  trigger: { date: Date };
};
const mockSchedule = jest.fn(async (_r: Req) => '');
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ status: 'granted' }),
  getAllScheduledNotificationsAsync: async () => [],
  cancelScheduledNotificationAsync: async () => {},
  scheduleNotificationAsync: (r: Req) => mockSchedule(r),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
jest.mock('../../logging/logEvent', () => ({ logEvent: jest.fn() }));

const NOW = new Date(2026, 11, 1, 10, 0);
const base = { createdAt: 1, updatedAt: 1 };
const maths: Subject = { id: 's1', name: 'AQA Maths', examLevel: 'GCSE', ...base };
const topics: Topic[] = ['Quadratics', 'Circle theorems', 'Probability'].map((name, i) => ({
  id: `t${i}`,
  subjectId: 's1',
  name,
  ...base,
}));
/** What a build 9 student has: Probability planned every day. */
const oldPlan = {
  ...base,
  id: 'p',
  planStart: '2026-11-30',
  topicOrder: 'round-robin',
  weekStart: '2026-11-30',
  sessionsPerDay: 1,
  subjectIds: ['s1'],
  sessions: ['2026-12-01', '2026-12-02', '2026-12-04'].map((date) => ({
    ...base,
    id: date,
    date,
    subjectId: 's1',
    topicId: 't2',
    title: 'Maths — Probability',
    status: 'PLANNED',
  })),
} as unknown as WeeklyPlan;

const main = () =>
  mockSchedule.mock.calls.map((c) => c[0]).filter((r) => r.identifier.startsWith('ne-main-'));

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await AsyncStorage.clear();
  mockSchedule.mockClear();
  setActiveUserId('u1');
  await saveSubjects([maths]);
  await saveTopics(topics);
  await saveProfile({
    examLevel: 'GCSE',
    examDates: [{ subjectId: 's1', date: '2027-05-13' }],
    ...base,
  });
  await savePlan(oldPlan);
  await savePlanConfig({ ...(await loadPlanConfig()), studyDays: [0, 1, 2, 3, 4, 5, 6] });
  await setOnboardingDone(true);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const log = () =>
  addMarkEntry({
    subjectId: 's1',
    paperId: 'all',
    kind: 'quick',
    source: 'past_paper',
    earned: 5,
    available: 20,
    topicTags: [{ topicId: 't0', lost: 15, reason: 'didnt_know' }],
    lostQuestions: [],
  });

it('a student updating from build 9 is never reminded of an old-plan topic', async () => {
  await rescheduleAll();
  expect(main().length).toBeGreaterThan(0);
  for (const r of main()) {
    expect(r.content.title).not.toMatch(/Probability/);
    expect(r.content.data).toEqual({ type: 'reminder' });
  }
  expect(main()[0].content.title).toMatch(/^Tonight: .*Maths/);
});

it('a log today: no reminder tonight, and tomorrow names the next thing on Today', async () => {
  await log();
  await rescheduleAll();
  expect(main()[0].trigger.date.getDate()).toBe(2);
  expect(main()[0].content.title).toMatch(/^Tonight: .*Maths/);
});

it('logs, redo tries and old ratings all count as activity', async () => {
  await log();
  const [item] = await loadRedoItems();
  await recordRedoTry(item, 3);
  await appendAttempt({ id: 'a', subjectId: 's1', topicId: 't1', ts: 5, confidence: 3 });
  const times = (await loadActivity()).map((a) => a.ts);
  expect(times).toEqual([5, NOW.getTime(), NOW.getTime()]);
});

describe('todaySummary', () => {
  const at = { subjectId: 's1', paperId: 'all', minutes: 10 };
  const redo = (id: string): TodayItem => ({ ...at, id, type: 'redo', redoItemId: id });
  const drill: TodayItem = { ...at, id: 'd', type: 'drill', topicId: 't0' };

  it('names redos and the next thing', async () => {
    const model = await loadMarksModel(NOW);
    expect(todaySummary([redo('a'), drill], model)).toBe('1 redo + practice on Quadratics (Maths)');
    expect(todaySummary([redo('a'), redo('b')], model)).toBe('2 redos (Maths)');
    expect(todaySummary([{ ...at, id: 'x', type: 'timed' }], model)).toBe('a timed Maths paper');
    expect(todaySummary([], model)).toBeNull();
  });

  it('a subject or topic that has gone is left out', async () => {
    const model = await loadMarksModel(NOW);
    expect(todaySummary([{ ...drill, topicId: 'gone' }], model)).toBeNull();
    expect(todaySummary([{ ...drill, subjectId: 'gone' }], model)).toBeNull();
  });
});
