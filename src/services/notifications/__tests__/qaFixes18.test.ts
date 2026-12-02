/* Fixes for the QA 1.8.0 report (org/qa/1.8.0-report.md, bugs 1–5), founder batch 4.
 * Runs in Europe/London (jest.globalSetup.js). Now = Tue 1 Dec 2026, 10:00. */
import {
  rescheduleAll,
  scheduleStudyReminder,
  scheduleWeeklySummary,
} from '../notificationService';
import { buildExtraSchedule, remindersAreOver, type ReminderInput } from '../reminderSchedule';
import { EXTRA_REMINDERS } from '../../../notifications/messages';
import { reminderRowState } from '../../../utils/reminderRow';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';
import type { PracticeAttempt } from '../../../types/practice';

type Req = {
  identifier: string;
  trigger: { type: string; date?: Date };
  content: { data: Record<string, unknown> };
};

const mockSchedule = jest.fn(async (req: Req) => req.identifier);
const mockCancel = jest.fn(async (_id: string) => {});
let mockExisting: { identifier: string }[] = [];

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockExisting),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (req: Req) => mockSchedule(req),
}));

let mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
const emptyState = () => ({
  sent: [] as number[],
  pending: [] as number[],
  extraSent: [] as number[],
  extraPending: [] as number[],
});
let mockState = emptyState();
jest.mock('../../storage/notificationStorage', () => ({
  loadNotifSettings: jest.fn(async () => mockSettings),
  loadReminderState: jest.fn(async () => mockState),
  saveReminderState: jest.fn(async (s: typeof mockState) => {
    mockState = s;
  }),
}));
let mockPlan: WeeklyPlan | null = null;
let mockAttempts: PracticeAttempt[] = [];
let mockProfile: unknown = null;
let mockOnboarded = true;
jest.mock('../../storage/planStorage', () => ({ loadPlan: jest.fn(async () => mockPlan) }));
jest.mock('../../storage/practiceStorage', () => ({
  loadAttempts: jest.fn(async () => mockAttempts),
}));
jest.mock('../../storage/nailexamsStorage', () => ({
  getOnboardingDone: jest.fn(async () => mockOnboarded),
  loadTopics: jest.fn(async () => []),
  // 2.0 (R6-5): "exams over" reads each current subject's papers, so the dated subject must exist.
  loadSubjects: jest.fn(async () => [
    { id: 's1', name: 'AQA Biology', examLevel: 'GCSE', createdAt: 0, updatedAt: 0 },
  ]),
  loadProfile: jest.fn(async () => mockProfile),
}));
jest.mock('../../storage/userScope', () => ({ getActiveUserId: () => 'u1' }));

const NOW = new Date(2026, 11, 1, 10, 0);
const reqs = () => mockSchedule.mock.calls.map((c) => c[0]);
const ids = () => reqs().map((r) => r.identifier);
const isoOf = (x: Date) =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const extraDays = () =>
  reqs()
    .filter((r) => r.identifier.startsWith('ne-extra-'))
    .map((r) => isoOf(r.trigger.date as Date));

function session(date: string): PlanSession {
  return {
    id: `p-${date}`,
    date,
    subjectId: 's1',
    topicId: 't1',
    title: 'Maths — Quadratics',
    status: 'PLANNED',
    createdAt: 0,
    updatedAt: 0,
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockSchedule.mockClear();
  mockCancel.mockClear();
  mockExisting = [];
  mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
  mockPlan = null;
  mockAttempts = [];
  mockProfile = null;
  mockOnboarded = true;
  mockState = emptyState();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('bug 1: no reminders before onboarding is done', () => {
  it('schedules nothing (main, extra or weekly) for a signed-in student who is not onboarded', async () => {
    mockOnboarded = false;
    mockSettings = { ...mockSettings, extraEnabled: true };
    await rescheduleAll();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('schedules again once onboarding is done', async () => {
    await rescheduleAll();
    expect(ids().some((id) => id.startsWith('ne-main-'))).toBe(true);
  });
});

describe('bug 2: last reminder is the evening before the last exam', () => {
  it('exam tomorrow → only tonight, no extra or weekly on exam day', async () => {
    mockProfile = { examDates: [{ subjectId: 's1', date: '2026-12-02' }] };
    mockSettings = { ...mockSettings, extraEnabled: true, extraHour: 21, extraMinute: 0 };
    await rescheduleAll();
    const days = reqs().map((r) => isoOf(r.trigger.date as Date));
    expect(days.every((x) => x < '2026-12-02')).toBe(true);
    expect(ids()).not.toContain('ne-weekly-summary');
  });

  it('remindersAreOver is true on the day of the last exam, false the day before', () => {
    const exams = [{ subjectId: 's1', date: '2026-12-01' }];
    expect(remindersAreOver(exams, NOW)).toBe(true);
    expect(remindersAreOver(exams, new Date(2026, 10, 30, 23, 0))).toBe(false);
    expect(remindersAreOver([], NOW)).toBe(false);
  });
});

describe('bug 3: extra reminder follows the same rules (rolling one-shots)', () => {
  const base = (): Omit<ReminderInput, 'atMinutes'> => ({
    now: NOW,
    attempts: [],
    plan: null,
    topicNames: new Map(),
    subjectNames: new Map(),
    examDates: [],
    sentTimes: [],
  });

  it('is a set of DATE one-shots, never a DAILY repeat, and backs off then goes quiet', async () => {
    mockSettings = {
      ...mockSettings,
      mainEnabled: false,
      extraEnabled: true,
      extraHour: 20,
      extraMinute: 0,
    };
    await scheduleStudyReminder();
    const extras = reqs().filter((r) => r.identifier.startsWith('ne-extra-'));
    expect(extras.every((r) => r.trigger.type === 'date')).toBe(true);
    // Same back-off as the main reminder: 2 daily, then every other day, within 10 days.
    expect(extraDays()).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-04',
      '2026-12-06',
      '2026-12-08',
      '2026-12-10',
    ]);
    expect(extras.every((r) => r.content.data.type === 'extra')).toBe(true);
  });

  it('skips today after a check-in', async () => {
    mockAttempts = [
      {
        id: 'a1',
        subjectId: 's1',
        topicId: 't1',
        ts: new Date(2026, 11, 1, 8, 0).getTime(),
        confidence: 3,
      },
    ];
    mockSettings = { ...mockSettings, extraEnabled: true, extraHour: 20, extraMinute: 0 };
    await scheduleStudyReminder();
    expect(extraDays()).not.toContain('2026-12-01');
    expect(extraDays().length).toBeGreaterThan(0);
  });

  it('skips plan rest days', async () => {
    // Plan covers 1–7 Dec with nothing on Sat 5 / Sun 6.
    mockPlan = {
      id: 'p',
      weekStart: '2026-11-30',
      sessionsPerDay: 1,
      createdAt: 0,
      updatedAt: 0,
      sessions: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07'].map(session),
    } as WeeklyPlan;
    const slots = buildExtraSchedule(
      { ...base(), plan: mockPlan },
      20 * 60,
      EXTRA_REMINDERS[0],
      false,
    );
    const days = slots.map((s) => isoOf(s.date));
    expect(days).not.toContain('2026-12-05');
    expect(days).not.toContain('2026-12-06');
  });

  it('stops after exams and is skipped when it lands on the same minute as the main reminder', () => {
    const exams = [{ subjectId: 's1', date: '2026-12-01' }];
    expect(
      buildExtraSchedule({ ...base(), examDates: exams }, 20 * 60, EXTRA_REMINDERS[0], false),
    ).toEqual([]);
    expect(buildExtraSchedule(base(), 18 * 60, EXTRA_REMINDERS[0], true)).toEqual([]); // 18:00 = default usual
    expect(buildExtraSchedule(base(), 18 * 60, EXTRA_REMINDERS[0], false).length).toBeGreaterThan(
      0,
    );
  });

  it('main off, extra on: backs off across rebuilds (app opened daily, no check-in)', async () => {
    mockSettings = {
      ...mockSettings,
      mainEnabled: false,
      extraEnabled: true,
      extraHour: 20,
      extraMinute: 0,
    };
    const fired: string[] = [];
    // Open the app at 10:00 every day for 8 days without checking in. Each rebuild replaces the
    // schedule, so what actually reaches the student is the first extra still pending from the
    // previous rebuild once its time has passed.
    for (let d = 0; d < 8; d++) {
      jest.setSystemTime(new Date(2026, 11, 1 + d, 10, 0));
      mockSchedule.mockClear();
      await scheduleStudyReminder();
      const first = extraDays()[0];
      if (first === isoOf(new Date(2026, 11, 1 + d))) fired.push(first);
    }
    // Same back-off as the main reminder: 2 daily, then every other day (not every day).
    expect(fired).toEqual(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-06', '2026-12-08']);
    expect(mockState.extraSent.length).toBe(4); // 1, 2, 4, 6 Dec delivered before the 8 Dec rebuild
    expect(mockState.sent).toEqual([]); // main reminder off: nothing counted as main
  });

  it('main off, extra on: a check-in resets the extra back-off', async () => {
    mockSettings = {
      ...mockSettings,
      mainEnabled: false,
      extraEnabled: true,
      extraHour: 20,
      extraMinute: 0,
    };
    mockState = {
      ...emptyState(),
      extraSent: [new Date(2026, 10, 29, 20).getTime(), new Date(2026, 10, 30, 20).getTime()],
    };
    await scheduleStudyReminder();
    expect(extraDays()[0]).toBe('2026-12-02'); // 2 ignored → every other day: not tonight
    mockSchedule.mockClear();
    mockAttempts = [
      {
        id: 'a1',
        subjectId: 's1',
        topicId: 't1',
        ts: new Date(2026, 11, 1, 9, 0).getTime(),
        confidence: 3,
      },
    ];
    await scheduleStudyReminder();
    expect(extraDays().slice(0, 2)).toEqual(['2026-12-02', '2026-12-03']); // back to daily after the check-in
  });

  it('cancels the old repeating ne-extra-reminder from the 1.8 beta', async () => {
    mockExisting = [{ identifier: 'ne-extra-reminder' }, { identifier: 'ne-extra-3' }];
    await scheduleStudyReminder();
    expect(mockCancel).toHaveBeenCalledWith('ne-extra-reminder');
    expect(mockCancel).toHaveBeenCalledWith('ne-extra-3');
  });
});

describe('bug 4: Settings row tells the truth', () => {
  const opts = {
    mainEnabled: true,
    permission: 'granted' as const,
    remindersOver: false,
    timeLabel: '6:00 pm',
  };

  it('shows On with the time when reminders will arrive', () => {
    const r = reminderRowState(opts);
    expect(r).toMatchObject({
      label: 'Daily reminder · 6:00 pm',
      status: 'On',
      on: true,
      action: 'toggle',
    });
  });

  it('iOS permission denied → Off, says why, and taps through to iOS Settings', () => {
    const r = reminderRowState({ ...opts, permission: 'denied' });
    expect(r.on).toBe(false);
    expect(r.hint).toContain('Off — notifications are blocked in iOS Settings');
    expect(r.action).toBe('openSettings');
  });

  it('exams done → not shown as On', () => {
    const r = reminderRowState({ ...opts, remindersOver: true });
    expect(r.on).toBe(false);
    expect(r.status).not.toBe('On');
  });

  it('turned off → Off, toggles back on', () => {
    expect(reminderRowState({ ...opts, mainEnabled: false })).toMatchObject({
      on: false,
      status: 'Off',
      action: 'toggle',
    });
  });
});

describe('bug 5: the reminder toggle also controls the Sunday summary', () => {
  it('toggle on → weekly summary scheduled', async () => {
    await scheduleWeeklySummary();
    expect(ids()).toEqual(['ne-weekly-summary']);
  });

  it('toggle off → weekly summary cancelled and not rescheduled', async () => {
    mockSettings = { ...mockSettings, mainEnabled: false };
    mockExisting = [{ identifier: 'ne-weekly-summary' }];
    await scheduleWeeklySummary();
    expect(mockCancel).toHaveBeenCalledWith('ne-weekly-summary');
    expect(mockSchedule).not.toHaveBeenCalled();
  });
});
