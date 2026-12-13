import AsyncStorage from '@react-native-async-storage/async-storage';

import { ensureToday, previewDay, type TodayView } from '../todayService';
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
  await log();
  const mon = await todayAt(dec(14));
  const tue = await todayAt(dec(15));
  expect(types(tue)).toEqual(['redo']); // 1.5 × 31 = 47 min, first item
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

it('previewDay looks ahead without storing anything', async () => {
  await log({ topicTags: [{ topicId: TRIG, lost: 9 }] });
  const plan = await previewDay(dec(15));
  expect(plan.date).toBe('2026-12-15');
  expect(plan.items[0].type).toBe('redo');
  expect(await AsyncStorage.getItem('NE_TODAY_V1')).toBeNull();
});
