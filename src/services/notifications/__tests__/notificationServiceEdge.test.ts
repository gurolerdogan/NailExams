/* QA 1.8.0 — scheduling edges at the expo-notifications boundary:
 * permission denied, the iOS 64-pending cap, ids, exams over, delivered bookkeeping, extra reminder. */
import { rescheduleAll, scheduleStudyReminder, cancelAllReminders } from '../notificationService';

type Req = {
  identifier: string;
  trigger: { type: string; date?: Date };
  content: { title: string; body: string; data: Record<string, unknown> };
};

const mockSchedule = jest.fn(async (req: Req) => req.identifier);
const mockCancel = jest.fn(async (_id: string) => {});
let mockExisting: { identifier: string }[] = [];
let mockPermission = 'granted';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: jest.fn(async () => ({ status: mockPermission })),
  requestPermissionsAsync: jest.fn(async () => ({ status: mockPermission })),
  getAllScheduledNotificationsAsync: jest.fn(async () => mockExisting),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (req: Req) => mockSchedule(req),
}));

let mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
let mockState = {
  sent: [] as number[],
  pending: [] as number[],
  extraSent: [] as number[],
  extraPending: [] as number[],
};
const mockSaveState = jest.fn(async (_s: unknown) => {});
jest.mock('../../storage/notificationStorage', () => ({
  loadNotifSettings: jest.fn(async () => mockSettings),
  loadReminderState: jest.fn(async () => mockState),
  saveReminderState: (s: unknown) => mockSaveState(s),
}));
let mockAttempts: unknown[] = [];
let mockProfile: unknown = null;
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../storage/planStorage', () => ({
  loadPlan: jest.fn(async () => null),
  loadPlanConfig: jest.fn(async () => ({ studyDays: [0, 1, 2, 3, 4, 5, 6] })),
}));
jest.mock('../../storage/practiceStorage', () => ({
  loadAttempts: jest.fn(async () => mockAttempts),
}));
let mockOnboarded = true;
jest.mock('../../storage/nailexamsStorage', () => ({
  getOnboardingDone: jest.fn(async () => mockOnboarded),
  loadTopics: jest.fn(async () => []),
  // 2.0 (R6-5): "exams over" reads each current subject's papers, so the dated subject must exist.
  loadSubjects: jest.fn(async () => [
    { id: 's1', name: 'AQA Biology', examLevel: 'GCSE', createdAt: 0, updatedAt: 0 },
  ]),
  loadProfile: jest.fn(async () => mockProfile),
}));
let mockUid: string | null = 'u1';
jest.mock('../../storage/userScope', () => ({
  getActiveUserId: () => mockUid,
  scopedKey: (k: string) => k,
}));

const reqs = () => mockSchedule.mock.calls.map((c) => c[0]);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 10, 0) }); // Tue 1 Dec 2026, 10:00 GMT
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockSchedule.mockClear();
  mockCancel.mockClear();
  mockSaveState.mockClear();
  mockExisting = [];
  mockPermission = 'granted';
  mockSettings = { mainEnabled: true, extraEnabled: false, extraHour: 20, extraMinute: 0 };
  mockState = { sent: [], pending: [], extraSent: [], extraPending: [] };
  mockAttempts = [];
  mockProfile = null;
  mockUid = 'u1';
  mockOnboarded = true;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('permission denied', () => {
  it('schedules nothing and leaves the existing schedule alone', async () => {
    mockPermission = 'denied';
    mockExisting = [{ identifier: 'ne-main-0' }];
    await rescheduleAll();
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(mockCancel).not.toHaveBeenCalled();
    expect(mockSaveState).not.toHaveBeenCalled();
  });
});

describe('iOS 64 pending-notification cap', () => {
  it('everything we schedule (main + extra + weekly) stays far under 64, with unique ids', async () => {
    mockSettings = { ...mockSettings, extraEnabled: true, extraHour: 7, extraMinute: 0 };
    await rescheduleAll();
    const ids = reqs().map((r) => r.identifier);
    expect(ids.length).toBeLessThanOrEqual(21); // 10 main + 10 extra + 1 weekly
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('ne-extra-0');
    expect(ids).toContain('ne-weekly-summary');
  });

  it('rebuilding many times never accumulates: old main reminders are cancelled first', async () => {
    mockExisting = Array.from({ length: 10 }, (_, i) => ({ identifier: `ne-main-${i}` }));
    await scheduleStudyReminder();
    const cancelled = mockCancel.mock.calls.map((c) => c[0]);
    for (let i = 0; i < 10; i++) expect(cancelled).toContain(`ne-main-${i}`);
  });

  it("never cancels notifications that aren't ours", async () => {
    mockExisting = [{ identifier: 'some-other-lib' }, { identifier: 'ne-main-3' }];
    await cancelAllReminders();
    expect(mockCancel.mock.calls.map((c) => c[0]).sort()).toEqual(['ne-main-3', 'ne-paper-end']);
  });

  it("a rebuild leaves a timed paper's alert alone; signing out clears it", async () => {
    mockExisting = [{ identifier: 'ne-paper-end' }, { identifier: 'ne-main-0' }];
    await rescheduleAll();
    expect(mockCancel).not.toHaveBeenCalledWith('ne-paper-end');
    await cancelAllReminders();
    expect(mockCancel).toHaveBeenCalledWith('ne-paper-end');
  });
});

describe('delivered bookkeeping (back-off input)', () => {
  it('pending times now in the past are recorded as sent; new pending = what was just scheduled', async () => {
    const yesterday6pm = new Date(2026, 10, 30, 18, 0).getTime();
    const tomorrow6pm = new Date(2026, 11, 2, 18, 0).getTime();
    mockState = { sent: [], pending: [yesterday6pm, tomorrow6pm], extraSent: [], extraPending: [] };
    await scheduleStudyReminder();
    const saved = mockSaveState.mock.calls[0][0] as { sent: number[]; pending: number[] };
    expect(saved.sent).toEqual([yesterday6pm]);
    expect(saved.pending).toEqual(
      reqs()
        .filter((r) => r.trigger.type === 'date')
        .map((r) => (r.trigger.date as Date).getTime()),
    );
  });
});

describe('exams over', () => {
  it('cancels main + extra and schedules nothing, even with the extra reminder on', async () => {
    mockSettings = { ...mockSettings, extraEnabled: true };
    mockProfile = { examLevel: 'GCSE', examDates: [{ subjectId: 's1', date: '2026-11-30' }] };
    mockExisting = [
      { identifier: 'ne-main-0' },
      { identifier: 'ne-extra-reminder' },
      { identifier: 'ne-weekly-summary' },
    ];
    await rescheduleAll();
    expect(mockSchedule).not.toHaveBeenCalled();
    const cancelled = mockCancel.mock.calls.map((c) => c[0]);
    expect(cancelled).toEqual(
      expect.arrayContaining(['ne-main-0', 'ne-extra-reminder', 'ne-weekly-summary']),
    );
  });
});

describe('payload privacy', () => {
  it('notification data carries only the type: no ids, names or marks', async () => {
    await rescheduleAll();
    for (const r of reqs()) {
      expect(Object.keys(r.content.data)).toEqual(['type']);
    }
  });
});
