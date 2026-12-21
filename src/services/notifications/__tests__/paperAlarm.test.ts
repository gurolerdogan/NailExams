/* "Time's up" for a timed paper: one notification, replaced on resume, gone on cancel. */
import { PAPER_END_ID, armPaperAlarm, canAlertAtPaperEnd, cancelPaperAlarm } from '../paperAlarm';
import { resolveTapTarget, tapType } from '../notificationTap';

type Req = {
  identifier: string;
  content: { title: string; body: string; data: Record<string, unknown> };
  trigger: { type: string; date: Date };
};
/** What iOS holds, by identifier. */
const mockPending = new Map<string, Req>();
let mockStatus = 'granted';
let mockAsk: () => Promise<{ status: string }> = async () => ({ status: mockStatus });
const mockDismiss = jest.fn(async (_id: string) => {});
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ status: mockStatus }),
  requestPermissionsAsync: () => mockAsk(),
  scheduleNotificationAsync: async (r: Req) => void mockPending.set(r.identifier, r),
  cancelScheduledNotificationAsync: async (id: string) => void mockPending.delete(id),
  dismissNotificationAsync: (id: string) => mockDismiss(id),
}));

const paper = { subjectId: 's1', paperId: '7357-1', series: '2024-06' };
const inMins = (m: number) => Date.now() + m * 60_000;

beforeEach(() => {
  mockPending.clear();
  mockDismiss.mockClear();
  mockStatus = 'granted';
  mockAsk = async () => ({ status: mockStatus });
});

it('one notification at the end time, with nothing about marks or the paper in the text', async () => {
  const end = inMins(120);
  expect(await armPaperAlarm(paper, end)).toBe(true);
  const n = mockPending.get(PAPER_END_ID)!;
  expect(n.trigger.date.getTime()).toBe(end);
  expect(`${n.content.title}. ${n.content.body}`).toBe(
    "Time's up. Log your marks when you're ready.",
  );
});

it('resuming moves it; cancelling removes it, also once it has been delivered', async () => {
  await armPaperAlarm(paper, inMins(120));
  const later = inMins(130);
  await armPaperAlarm(paper, later);
  expect([...mockPending.values()].map((n) => n.trigger.date.getTime())).toEqual([later]);
  await cancelPaperAlarm();
  expect(mockPending.size).toBe(0);
  expect(mockDismiss).toHaveBeenCalledWith(PAPER_END_ID);
});

it('leaving while the permission prompt is up schedules nothing', async () => {
  mockStatus = 'undetermined';
  let answer!: (r: { status: string }) => void;
  mockAsk = () => new Promise((res) => (answer = res));
  const armed = armPaperAlarm(paper, inMins(90));
  await new Promise((res) => setImmediate(res));
  const cancelled = cancelPaperAlarm();
  answer({ status: 'granted' });
  expect(await armed).toBe(false);
  await cancelled;
  expect(mockPending.size).toBe(0);
});

it('not allowed → says so, and throws nothing', async () => {
  mockStatus = 'denied';
  expect(await canAlertAtPaperEnd()).toBe(false);
  expect(await armPaperAlarm(paper, inMins(90))).toBe(false);
  expect(mockPending.size).toBe(0);
});

it('a tap leads back to that paper; a broken payload opens Ready', async () => {
  await armPaperAlarm({ ...paper, minutes: 25 }, inMins(25));
  const { data } = mockPending.get(PAPER_END_ID)!.content;
  expect(resolveTapTarget(data)).toEqual({ kind: 'paperEnd', paper: { ...paper, minutes: 25 } });
  const mock = { subjectId: 's1', paperId: 'wma11', source: 'mock' };
  expect(resolveTapTarget({ type: 'paper_end', ...mock })).toEqual({
    kind: 'paperEnd',
    paper: mock,
  });
  expect(resolveTapTarget({ type: 'paper_end' })).toEqual({ kind: 'home' });
  // No new analytics value: notification_opened keeps its approved types.
  expect(tapType(data)).toBe('unknown');
});
