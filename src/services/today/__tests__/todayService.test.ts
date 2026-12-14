import AsyncStorage from '@react-native-async-storage/async-storage';

import { ensureToday, previewDay, putOffTimed, type TodayView } from '../todayService';
import { addMarkEntry, recordRedoTry, snoozeRedo } from '../../marks/marksService';
import { saveProfile, saveSubjects, saveTopics } from '../../storage/nailexamsStorage';
import { loadPlanConfig, savePlanConfig } from '../../storage/planStorage';
import type { MarkEntryDraft } from '../../../types/marks';
import { ALL_DAYS, CHAIN, MATHS, TOPICS, TRIG } from '../../../utils/__tests__/marksFixture';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));

/** December 2026, noon + seconds. */
const dec = (day: number, s = 0) => new Date(2026, 11, day, 12, 0, s);
let clock: jest.SpyInstance;
const setNow = (d: Date) => clock.mockReturnValue(d.getTime());
const todayAt = (d: Date) => {
  setNow(d);
  return ensureToday(d);
};

const log = (over: Partial<MarkEntryDraft> = {}) =>
  addMarkEntry({
    subjectId: 'maths',
    paperId: 'wma13',
    kind: 'quick',
    source: 'past_paper',
    earned: 20,
    available: 31,
    topicTags: [{ topicId: CHAIN, lost: 11, reason: 'didnt_know' }],
    lostQuestions: [],
    ...over,
  });
const types = (v: TodayView) => v.items.map((i) => `${i.item.type}${i.done ? '*' : ''}`);
const drills = (v: TodayView) =>
  v.items.flatMap((i) => (i.item.type === 'drill' ? [i.item.topicId] : []));

beforeEach(async () => {
  clock = jest.spyOn(Date, 'now');
  setNow(dec(13));
  await AsyncStorage.clear();
  await saveSubjects([MATHS]);
  await saveTopics(TOPICS);
  await saveProfile({
    examLevel: 'A_LEVEL',
    examDates: [{ subjectId: 'maths', paperId: 'wma13', date: '2027-01-14' }],
    hiddenPaperIds: ['wma11', 'wma12', 'wma14', 'wme01', 'wst01'].map((p) => `maths:${p}`),
    createdAt: 0,
    updatedAt: 0,
  });
  await savePlanConfig({
    durationDays: 30,
    subjectIds: [],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    studyDays: ALL_DAYS,
  });
});
afterEach(() => clock.mockRestore());

it('the list stays put all day, items tick off, then "all done"', async () => {
  await log();
  const first = await todayAt(dec(13, 1));
  expect(types(first)).toEqual(['drill', 'drill']); // the earlier log doesn't tick it off
  expect(drills(first)[0]).toBe(CHAIN);

  setNow(dec(13, 2));
  await log({ earned: 15, available: 15, topicTags: [{ topicId: CHAIN, lost: 0 }] });
  const second = await todayAt(dec(13, 3));
  expect(types(second)).toEqual(['drill*', 'drill']);
  expect(second.plan).toEqual(first.plan);

  await log({ topicTags: [{ topicId: drills(first)[1], lost: 1 }] });
  expect((await todayAt(dec(13, 4))).allDone).toBe(true);
});

it('changing the minutes remakes the list and keeps what was done', async () => {
  await log();
  const first = await todayAt(dec(13, 1));
  await log({ topicTags: [{ topicId: CHAIN, lost: 2 }] });
  await savePlanConfig({ ...(await loadPlanConfig()), minutesPerDay: 30 });
  const next = await todayAt(dec(13, 2));
  expect(next.plan.budgetMinutes).toBe(30);
  expect(next.items).toEqual([{ item: first.items[0].item, done: true }]);
});

it("snoozed redos leave the list and it refills; yesterday's drills aren't repeated", async () => {
  await log({ earned: 1, topicTags: [{ topicId: CHAIN, lost: 30, reason: 'didnt_know' }] });
  const mon = await todayAt(dec(14));
  const tue = await todayAt(dec(15));
  expect(types(tue)).toEqual(['redo']); // 1.5 × 30 dropped = 45 min
  const redo = tue.model.redoItems[0];
  await snoozeRedo(redo);
  const refilled = await todayAt(dec(15, 1));
  expect(types(refilled)).toEqual(['drill', 'drill']);
  for (const id of drills(mon)) expect(drills(refilled)).not.toContain(id);

  await todayAt(dec(16));
  await recordRedoTry(redo, 31);
  const done = await todayAt(dec(16, 1));
  expect(types(done)).toEqual(['redo*']);
  expect(done.allDone).toBe(true);
});

it('"Not now" on a timed paper refills the day; it comes back after 2 study days', async () => {
  await log();
  expect(types(await todayAt(dec(20)))).toEqual(['redo', 'timed']);
  setNow(dec(20, 1));
  const off = await putOffTimed(dec(20, 1));
  expect(off.timedFrom).toBe('2026-12-23');
  expect(types(off)).toEqual(['redo', 'drill']);
  expect(await putOffTimed(dec(20, 2))).toEqual(off); // nothing left to put off
  await savePlanConfig({ ...(await loadPlanConfig()), minutesPerDay: 90 });
  expect(types(await todayAt(dec(20, 3)))).toEqual(['redo', 'drill', 'drill']); // stays off today
  for (const d of [21, 22]) {
    expect((await previewDay(dec(d))).items.map((i) => i.type)).not.toContain('timed');
    expect(types(await todayAt(dec(d)))).not.toContain('timed');
  }
  const next = await todayAt(dec(23));
  expect(types(next)).toContain('timed');
  expect(next.timedFrom).toBeUndefined();
});

it('a timed paper left undone waits 2 study days too; days without the app count', async () => {
  await log();
  expect(types(await todayAt(dec(20)))).toContain('timed');
  expect((await previewDay(dec(21))).items.map((i) => i.type)).not.toContain('timed');
  const next = await todayAt(dec(21));
  expect(types(next)).not.toContain('timed');
  expect(next.timedFrom).toBe('2026-12-23');
  expect(types(await todayAt(dec(24)))).toContain('timed');
  expect(types(await todayAt(dec(28)))).toContain('timed');
});

it('a timed paper that was done does not pause the next one', async () => {
  await log();
  await todayAt(dec(20));
  setNow(dec(20, 2));
  await log({ kind: 'paper', earned: 60, available: 75, topicTags: [] });
  const next = await todayAt(dec(21));
  expect(next.timedFrom).toBeUndefined();
});

it('previewDay looks ahead without storing anything', async () => {
  await log({ topicTags: [{ topicId: TRIG, lost: 9 }] });
  const plan = await previewDay(dec(15));
  expect(plan.date).toBe('2026-12-15');
  expect(plan.items[0].type).toBe('redo');
  expect(await AsyncStorage.getItem('NE_TODAY_V1')).toBeNull();
});
