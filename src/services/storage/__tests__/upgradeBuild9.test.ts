/* QA M7: TestFlight 2.0.0 build 9 → mark bank beta. The phone holds ratings, a rolled (or manual)
 * plan, per-paper and subject-wide dates, hidden papers, blurts and reminders that name old-plan
 * topics. Real services; only native modules are mocked. Now = Tue 15 Dec 2026, 10:00. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setActiveUserId } from '../userScope';
import { STORAGE_KEYS } from '../keys';
import { ensureStorageVersion, loadTopics, migrateToUserScope } from '../nailexamsStorage';
import { loadAttempts } from '../practiceStorage';
import { loadBlurts } from '../blurtStorage';
import { loadPlan, loadPlanConfig } from '../planStorage';
import { loadMarks } from '../marksStorage';
import { shouldShowMigrationCard } from '../marksCardStorage';
import { rescheduleAll } from '../../notifications/notificationService';
import { resolveTapTarget } from '../../notifications/notificationTap';
import { loadMarksModel } from '../../marks/loadMarksModel';
import { addMarkEntry } from '../../marks/marksService';
import { ensureToday } from '../../today/todayService';
import { minutesPerDayOf } from '../../../utils/studyDays';
import { MATHS, topicsOf } from '../../../utils/__tests__/marksFixture';
import type { Subject, Topic } from '../../../types/models';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
jest.mock('../../logging/logEvent', () => ({ logEvent: jest.fn() }));

type Req = {
  identifier: string;
  content: { title: string; body?: string; data?: Record<string, unknown> };
  trigger: unknown;
};
const mockPending = new Map<string, Req>();
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: async () => ({ status: 'granted' }),
  getAllScheduledNotificationsAsync: async () => [...mockPending.values()],
  cancelScheduledNotificationAsync: async (id: string) => {
    mockPending.delete(id);
  },
  scheduleNotificationAsync: async (r: Req) => {
    mockPending.set(r.identifier, r);
    return r.identifier;
  },
}));

const UID = 'deniz';
const ts = new Date(2026, 11, 10, 17, 30).getTime();
const base = { createdAt: ts, updatedAt: ts };
const chem: Subject = { ...MATHS, id: 'chem', name: 'Edexcel International Chemistry' };
const OLD = 'Differentiation';
const topics: Topic[] = [...topicsOf(MATHS), ...topicsOf(chem)].map((t, i) =>
  i % 3 === 0 ? { ...t, confidence: ((i % 5) + 1) as Topic['confidence'], lastPracticedAt: ts } : t,
);
const p1 = topics.filter((t) => t.name.startsWith('P1:'));
const planned = p1.find((t) => t.name.includes(OLD))!;

const session = (date: string, status: PlanSession['status']): PlanSession => ({
  ...base,
  id: `s-${date}`,
  date,
  subjectId: 'maths',
  topicId: planned.id,
  title: `Maths — ${planned.name}`,
  status,
});
const rolling = {
  ...base,
  id: 'plan',
  planStart: '2026-12-07',
  weekStart: '2026-12-07',
  durationDays: 30,
  subjectIds: ['maths', 'chem'],
  topicsPerDay: 2,
  topicOrder: 'round-robin',
  sessionsPerDay: 2,
  mode: 'auto',
  rolledOn: '2026-12-14',
  sessions: [session('2026-12-10', 'DONE'), session('2026-12-15', 'PLANNED')],
} as unknown as WeeklyPlan;
const manual = {
  ...rolling,
  mode: 'manual',
  topicsPerDay: 0,
  topicOrder: 'subjects-first',
} as WeeklyPlan;

const build9 = (plan: WeeklyPlan | null): Record<string, unknown> => ({
  [STORAGE_KEYS.storageVersion]: 1,
  [STORAGE_KEYS.onboardingDone]: true,
  [STORAGE_KEYS.profileV1]: {
    ...base,
    examLevel: 'A_LEVEL',
    examDates: [
      { subjectId: 'maths', paperId: 'wma11', date: '2027-01-12' },
      { subjectId: 'chem', date: '2027-06-01' },
    ],
    hiddenPaperIds: ['maths:wma12', 'maths:wma13', 'maths:wme01'],
  },
  [STORAGE_KEYS.subjectsV1]: [MATHS, chem],
  [STORAGE_KEYS.topicsV1]: topics,
  [STORAGE_KEYS.attemptsV1]: topics
    .filter((t) => t.confidence)
    .map((t) => ({
      id: `a-${t.id}`,
      subjectId: t.subjectId,
      topicId: t.id,
      ts,
      confidence: t.confidence,
      note: 'chain rule!',
    })),
  [STORAGE_KEYS.blurtsV1]: [
    {
      id: 'b1',
      subjectId: 'maths',
      topicId: planned.id,
      attemptId: `a-${planned.id}`,
      ts,
      text: 'dy/dx',
      photoFile: 'b1.jpg',
      selfMark: 'not_much',
      felt: 3,
      saved: 2,
    },
  ],
  ...(plan ? { [STORAGE_KEYS.planV1]: plan } : {}),
  [STORAGE_KEYS.planSettingsV1]: {
    durationDays: 30,
    subjectIds: ['maths', 'chem'],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    studyDays: [0, 1, 2, 3, 4, 5],
  },
  [STORAGE_KEYS.notifSettingsV1]: {
    mainEnabled: true,
    extraEnabled: true,
    extraHour: 7,
    extraMinute: 30,
  },
  [STORAGE_KEYS.badgesSeenV1]: ['first_checkin', 'topic_nailed'],
});

const raw = (key: string) => AsyncStorage.getItem(`${key}_${UID}`);

async function install(plan: WeeklyPlan | null) {
  const data = build9(plan);
  await AsyncStorage.multiSet(
    Object.entries(data).map(([k, v]) => [`${k}_${UID}`, JSON.stringify(v)]),
  );
  for (const id of ['ne-main-0', 'ne-main-4', 'ne-main-9', 'ne-extra-2']) {
    mockPending.set(id, {
      identifier: id,
      content: {
        title: `Tonight: ${OLD} (Maths)`,
        data: { type: 'reminder', subjectId: 'maths', topicId: planned.id },
      },
      trigger: { type: 'date', date: new Date(2026, 11, 16, 18) },
    });
  }
  return data;
}

/** First open after the update, in app order. */
async function launch() {
  setActiveUserId(UID);
  await migrateToUserScope(UID);
  await ensureStorageVersion();
  await rescheduleAll();
  return ensureToday();
}

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 15, 10, 0),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout'],
  });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await AsyncStorage.clear();
  mockPending.clear();
  setActiveUserId(null);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe.each([
  ['rolling plan', rolling],
  ['manual plan', manual],
  ['no plan', null],
])('build 9 phone with a %s', (_name, plan) => {
  it('everything on the phone is unchanged after the first open, a log and a second open', async () => {
    const data = await install(plan);
    await launch();
    await addMarkEntry({
      subjectId: 'maths',
      paperId: 'wma11',
      kind: 'quick',
      source: 'past_paper',
      earned: 18,
      available: 26,
      topicTags: [{ topicId: planned.id, lost: 8, reason: 'didnt_know' }],
      lostQuestions: [],
    });
    await launch();
    for (const [key, value] of Object.entries(data)) {
      expect([key, await raw(key)]).toEqual([key, JSON.stringify(value)]);
    }
    expect(await loadMarks()).toHaveLength(1);
    expect((await loadPlan())?.sessions).toEqual(plan?.sessions);
    expect([(await loadAttempts()).length, (await loadBlurts()).length]).toEqual([
      topics.filter((t) => t.confidence).length,
      1,
    ]);
    expect(await loadTopics()).toEqual(topics);
  });

  it('no reminder names an old-plan topic once the app has been opened', async () => {
    await install(plan);
    await launch();
    expect([...mockPending.keys()].some((id) => id.startsWith('ne-main-'))).toBe(true);
    for (const r of mockPending.values()) {
      expect(`${r.content.title} ${r.content.body ?? ''}`).not.toContain(OLD);
      expect(r.content.data).not.toHaveProperty('topicId');
    }
    const ids = [...mockPending.keys()].sort();
    await rescheduleAll();
    expect([...mockPending.keys()].sort()).toEqual(ids);
  });
});

it('Ready and Today start from marks: ratings give no %, dates and hidden papers carry over', async () => {
  await install(rolling);
  const view = await launch();
  const model = await loadMarksModel();
  const visible = model.papers.filter((p) => !p.hidden);
  expect(visible.every((p) => p.percent === null && p.state === 'none')).toBe(true);
  expect(model.papers.find((p) => p.key === 'maths:wma11')!.daysUntil).toBe(28);
  expect(visible.filter((p) => p.subjectId === 'chem').every((p) => p.date === '2027-06-01')).toBe(
    true,
  );
  expect(model.papers.filter((p) => p.hidden).map((p) => p.key)).toEqual([
    'maths:wma12',
    'maths:wma13',
    'maths:wme01',
  ]);
  const hidden = new Set(['wma12', 'wma13', 'wme01']);
  expect(view.items.length).toBeGreaterThan(0);
  expect(view.items.some((i) => hidden.has(i.item.paperId))).toBe(false);
  expect(view.items[0].item).toMatchObject({ type: 'find_level', paperId: 'wma11' });
});

it('study days carry over, minutes fall back to a default, and the "now runs on marks" card shows', async () => {
  await install(rolling);
  await launch();
  const config = await loadPlanConfig();
  expect(config.studyDays).toEqual([0, 1, 2, 3, 4, 5]);
  expect([30, 45, 60, 90]).toContain(minutesPerDayOf(config));
  expect(await shouldShowMigrationCard()).toBe(true);
});

it('tapping a reminder build 9 had already delivered does not open an old topic', () => {
  const target = resolveTapTarget(
    { type: 'reminder', subjectId: 'maths', topicId: planned.id },
    new Set([planned.id]),
  );
  expect(JSON.stringify(target)).not.toContain(planned.id);
});
