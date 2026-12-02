/* Wiring test: storage → reminderSchedule → expo-notifications (mocked).
 * jest.mock calls are hoisted above these imports by babel-jest. */
import { scheduleStudyReminder, scheduleWeeklySummary } from '../notificationService';
import { resolveTapTarget, tapType } from '../notificationTap';

const scheduled: { identifier: string }[] = [];
const mockSchedule = jest.fn(async (req: { identifier: string }) => {
  scheduled.push(req);
  return req.identifier;
});
const mockCancel = jest.fn(async (_id: string) => {});
let mockExisting: { identifier: string }[] = [];

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockExisting),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (req: { identifier: string }) => mockSchedule(req),
}));

let mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
const mockSaveState = jest.fn(async (_s: unknown) => {});
jest.mock('../../storage/notificationStorage', () => ({
  loadNotifSettings: jest.fn(async () => mockSettings),
  loadReminderState: jest.fn(async () => ({
    sent: [],
    pending: [],
    extraSent: [],
    extraPending: [],
  })),
  saveReminderState: (s: unknown) => mockSaveState(s),
}));
jest.mock('../../storage/planStorage', () => ({ loadPlan: jest.fn(async () => null) }));
jest.mock('../../storage/practiceStorage', () => ({ loadAttempts: jest.fn(async () => []) }));
let mockOnboarded = true;
jest.mock('../../storage/nailexamsStorage', () => ({
  getOnboardingDone: jest.fn(async () => mockOnboarded),
  loadTopics: jest.fn(async () => []),
  loadSubjects: jest.fn(async () => []),
  loadProfile: jest.fn(async () => null),
}));
let mockUid: string | null = 'u1';
jest.mock('../../storage/userScope', () => ({ getActiveUserId: () => mockUid }));

type Req = { identifier: string; trigger: { type: string }; content: { data: { type: string } } };
const reqs = () => mockSchedule.mock.calls.map((c) => c[0] as unknown as Req);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 10, 0) }); // Tue 1 Dec 2026, 10:00
  jest.spyOn(console, 'log').mockImplementation(() => {});
  scheduled.length = 0;
  mockSchedule.mockClear();
  mockCancel.mockClear();
  mockSaveState.mockClear();
  mockExisting = [];
  mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
  mockUid = 'u1';
  mockOnboarded = true;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('scheduleStudyReminder', () => {
  it('schedules rolling one-shot DATE reminders, never a repeating DAILY main reminder', async () => {
    await scheduleStudyReminder();
    const main = reqs().filter((r) => r.identifier.startsWith('ne-main-'));
    expect(main.length).toBeGreaterThan(0);
    expect(main.every((r) => r.trigger.type === 'date')).toBe(true);
    expect(main.every((r) => r.content.data.type === 'reminder')).toBe(true);
    expect(mockSaveState).toHaveBeenCalledWith(
      expect.objectContaining({ pending: expect.any(Array) }),
    );
  });

  it('cancels the pre-1.8 frozen 6pm DAILY and the removed 9pm streak nudge', async () => {
    mockExisting = [
      { identifier: 'ne-mandatory-reminder' },
      { identifier: 'ne-streak-nudge' },
      { identifier: 'other-app-thing' },
    ];
    await scheduleStudyReminder();
    expect(mockCancel).toHaveBeenCalledWith('ne-mandatory-reminder');
    expect(mockCancel).toHaveBeenCalledWith('ne-streak-nudge');
    expect(mockCancel).not.toHaveBeenCalledWith('other-app-thing');
  });

  it('schedules no main reminder when the student turned it off, but keeps the extra one', async () => {
    mockSettings = { mainEnabled: false, extraEnabled: true, extraHour: 7, extraMinute: 30 };
    await scheduleStudyReminder();
    const ids = reqs().map((r) => r.identifier);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => id.startsWith('ne-extra-'))).toBe(true);
    // Rolling one-shots, never a repeating DAILY trigger (QA 1.8 bug 3).
    expect(reqs().every((r) => r.trigger.type === 'date')).toBe(true);
  });

  it('schedules nothing when no student is signed in', async () => {
    mockUid = null;
    await scheduleStudyReminder();
    expect(mockSchedule).not.toHaveBeenCalled();
  });
});

describe('scheduleWeeklySummary', () => {
  it('schedules one DATE notification tagged weekly', async () => {
    await scheduleWeeklySummary();
    expect(reqs()).toHaveLength(1);
    expect(reqs()[0].identifier).toBe('ne-weekly-summary');
    expect(reqs()[0].trigger.type).toBe('date');
    expect(reqs()[0].content.data.type).toBe('weekly');
  });
});

describe('notification tap', () => {
  const topics = new Set(['t1']);

  it('deep-links a reminder to that topic', () => {
    expect(resolveTapTarget({ type: 'reminder', topicId: 't1', subjectId: 's1' }, topics)).toEqual({
      kind: 'session',
      topicId: 't1',
      subjectId: 's1',
    });
  });

  it('falls back to Home when the topic is gone or missing', () => {
    expect(
      resolveTapTarget({ type: 'reminder', topicId: 'gone', subjectId: 's1' }, topics),
    ).toEqual({ kind: 'home' });
    expect(resolveTapTarget({ type: 'reminder' }, topics)).toEqual({ kind: 'home' });
    expect(resolveTapTarget({ type: 'extra' }, topics)).toEqual({ kind: 'home' });
    expect(resolveTapTarget(undefined, topics)).toEqual({ kind: 'home' });
  });

  it('opens the weekly card from the weekly summary', () => {
    expect(resolveTapTarget({ type: 'weekly' }, topics)).toEqual({ kind: 'weeklyCard' });
  });

  it('reports only a known type for analytics', () => {
    expect(tapType({ type: 'reminder', topicId: 't1' })).toBe('reminder');
    expect(tapType({ type: 'something else' })).toBe('unknown');
    expect(tapType(null)).toBe('unknown');
  });
});
