/* QA M7: marks can't be lost or wrong. Real services on the AsyncStorage mock.
 * `it.failing` = known gap, see org/qa/2.0-mark-bank-report.md. Flip to `it` once fixed. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addMarkEntry,
  deleteMarkEntry,
  recordRedoTry,
  removeRedo,
  restoreMarkEntry,
  snoozeRedo,
  undoRemoveRedo,
  updateMarkEntry,
  type DeletedMarkEntry,
} from '../marksService';
import { loadMarksModel } from '../loadMarksModel';
import { loadMarks, loadRedoItems } from '../../storage/marksStorage';
import {
  migrateToUserScope,
  saveProfile,
  saveSubjects,
  saveTopics,
  wipeAllForUser,
} from '../../storage/nailexamsStorage';
import { setActiveUserId } from '../../storage/userScope';
import { STORAGE_KEYS } from '../../storage/keys';
import { diffSubjects, picksFromSubjects } from '../../../components/subjects/subjectPicks';
import { marksStats, paperDetail, totalWonBack } from '../../../utils/marksReadiness';
import { redoSeeds } from '../../../utils/redo';
import { MATHS, topicsOf, TOPICS } from '../../../utils/__tests__/marksFixture';
import type { LostReason, MarkEntryDraft } from '../../../types/marks';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  deleteAsync: jest.fn(async () => {}),
}));
jest.mock('../../../context/PlusContext', () => ({
  MAX_SUBJECTS_GCSE: 15,
  MAX_SUBJECTS_ALEVEL: 5,
}));

const P1 = TOPICS.filter((t) => t.name.startsWith('P1:'));
const KEY = 'maths:wma11';
const REASONS: (LostReason | undefined)[] = [
  'didnt_know',
  'careless',
  'misread',
  'time',
  undefined,
];

const quick = (earned: number, available: number, over: Partial<MarkEntryDraft> = {}) =>
  ({
    subjectId: 'maths',
    paperId: 'wma11',
    kind: 'quick',
    source: 'past_paper',
    series: '2025-06',
    earned,
    available,
    topicTags: [{ topicId: P1[0].id, lost: available - earned, reason: 'didnt_know' }],
    lostQuestions: [],
    ...over,
  }) as MarkEntryDraft;

async function seed() {
  await saveSubjects([MATHS]);
  await saveTopics(TOPICS);
  await saveProfile({
    examLevel: 'A_LEVEL',
    examDates: [{ subjectId: 'maths', paperId: 'wma11', date: '2027-01-12' }],
    createdAt: 0,
    updatedAt: 0,
  });
}

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 14, 17, 0),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout'],
  });
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  setActiveUserId('deniz');
  await seed();
});
afterEach(() => jest.useRealTimers());

/** Everything on screen must follow from the stored logs, recomputed here the long way. */
async function checkAgainstLogs() {
  const [entries, redo, model] = await Promise.all([
    loadMarks(),
    loadRedoItems(),
    loadMarksModel(),
  ]);
  const now = Date.now();
  const today = new Date(now);
  const midday = (ts: number) => new Date(ts).setHours(12, 0, 0, 0);
  const weight = (ts: number) =>
    Math.pow(0.5, Math.round((midday(today.getTime()) - midday(ts)) / 86_400_000) / 28);

  const row = model.papers.find((p) => p.key === KEY)!;
  const earned = entries.reduce((n, e) => n + e.earned, 0);
  const available = entries.reduce((n, e) => n + e.available, 0);
  expect([row.earned, row.available]).toEqual([earned, available]);
  if (available >= 20) {
    const top = entries.reduce((n, e) => n + weight(e.ts) * e.earned, 0);
    const bottom = entries.reduce((n, e) => n + weight(e.ts) * e.available, 0);
    // First goes only, plus at most half of what was dropped (all of it won back).
    const score = (100 * top) / bottom;
    expect(row.tried!).toBeGreaterThanOrEqual(score - 0.51);
    expect(row.tried!).toBeLessThanOrEqual(score + (100 - score) / 2 + 0.51);
    expect(row.percent!).toBeGreaterThanOrEqual(0);
    expect(row.percent!).toBeLessThanOrEqual(100);
  } else {
    expect(row.percent).toBeNull();
  }
  expect(marksStats(model, { start: 0, end: now + 1 }).banked).toBe(earned);
  expect(totalWonBack(model)).toBe(
    redo.filter((i) => i.status === 'cleared').reduce((n, i) => n + i.lostAtLog, 0),
  );

  // Reasons and leaks never add up to more than was dropped.
  const detail = paperDetail(model, KEY)!;
  const { untagged, ...byReason } = detail.reasons;
  expect(untagged + Object.values(byReason).reduce((a, b) => a + b, 0)).toBe(available - earned);
  for (const l of detail.leaks) {
    expect(l.score.leak).toBeGreaterThanOrEqual(-1e-9);
    if (l.score.percent != null) {
      expect(l.score.percent).toBeGreaterThanOrEqual(0);
      expect(l.score.percent).toBeLessThanOrEqual(100);
    }
  }

  // Exactly the redo items the logs call for: none missing, orphaned or doubled.
  const want = entries.flatMap((e) =>
    redoSeeds(e).map((s) => `${e.id}/${s.lostQuestionId ?? ''}/${s.lostAtLog}/${s.outOf}`),
  );
  const have = redo.map((i) => `${i.entryId}/${i.lostQuestionId ?? ''}/${i.lostAtLog}/${i.outOf}`);
  expect(have.sort()).toEqual(want.sort());
}

it.each([1, 2, 3, 4, 5])(
  '60 random actions over three weeks: every number still follows from the logs (seed %i)',
  async (start) => {
    let s = start * 7919;
    const rnd = (n: number) => {
      s = (s * 48271) % 2147483647;
      return s % n;
    };
    const makeDraft = (): MarkEntryDraft => {
      const available = 1 + rnd(75);
      const earned = rnd(available + 1);
      const lost = available - earned;
      if (rnd(2) === 0) {
        const a = rnd(lost + 1);
        const b = rnd(lost - a + 1);
        return quick(earned, available, {
          topicTags: [
            { topicId: P1[rnd(4)].id, lost: a, reason: REASONS[rnd(5)] },
            { topicId: P1[4 + rnd(4)].id, lost: b, reason: REASONS[rnd(5)] },
          ].slice(rnd(3)),
        });
      }
      const a = rnd(lost + 1);
      return quick(earned, available, {
        kind: 'paper',
        // No year: a second go on the same paper has its own rules (utils/markLedger.test.ts).
        series: undefined,
        timed: true,
        topicTags: [],
        lostQuestions: [
          { id: `r${s}a`, q: '3', lost: a, topicId: P1[rnd(8)].id, reason: REASONS[rnd(5)] },
          { id: `r${s}b`, q: '6b', lost: lost - a, outOf: lost - a + rnd(5) },
        ].filter((q) => q.lost > 0),
      });
    };
    let undo: DeletedMarkEntry | null = null;
    for (let step = 0; step < 60; step++) {
      jest.setSystemTime(Date.now() + rnd(12) * 3600_000);
      const entries = await loadMarks();
      const redo = await loadRedoItems();
      const e = entries[rnd(Math.max(1, entries.length))];
      const item = redo[rnd(Math.max(1, redo.length))];
      const pick = rnd(10);
      if (pick <= 2 || !e) await addMarkEntry(makeDraft());
      else if (pick === 3) await updateMarkEntry(e.id, makeDraft());
      else if (pick === 4) undo = await deleteMarkEntry(e.id);
      else if (pick === 5 && undo) await restoreMarkEntry(undo);
      else if (item && pick === 6) await snoozeRedo(item);
      else if (item && pick === 7) {
        await removeRedo(item.id);
        if (rnd(2)) await undoRemoveRedo(item.id);
      } else if (item) await recordRedoTry(item, rnd(2) ? item.outOf : rnd(item.outOf + 1));
      await checkAgainstLogs();
    }
  },
);

it('ten saves, a redo and a delete fired together all land', async () => {
  const { entry, redo } = await addMarkEntry(quick(5, 10));
  const { entry: doomed } = await addMarkEntry(quick(1, 2));
  await Promise.all([
    ...Array.from({ length: 10 }, (_, i) => addMarkEntry(quick(i, 10))),
    recordRedoTry(redo[0], redo[0].outOf),
    deleteMarkEntry(doomed.id),
  ]);
  expect(await loadMarks()).toHaveLength(11);
  expect((await loadRedoItems()).find((i) => i.entryId === entry.id)!.tries).toHaveLength(1);
  await checkAgainstLogs();
});

it('editing a log after a redo keeps the tries; undoing a delete brings them back', async () => {
  const { entry, redo } = await addMarkEntry(quick(5, 10));
  await recordRedoTry(redo[0], 10);
  await updateMarkEntry(entry.id, quick(6, 10));
  expect((await loadRedoItems())[0]).toMatchObject({ lostAtLog: 4, step: 1 });
  const gone = await deleteMarkEntry(entry.id);
  expect(await loadRedoItems()).toEqual([]);
  await restoreMarkEntry(gone!);
  await restoreMarkEntry(gone!); // Undo tapped twice
  expect(await loadMarks()).toHaveLength(1);
  expect((await loadRedoItems())[0].tries).toHaveLength(1);
});

it('a redo moves ready % only once it is cleared, and then by half of the marks', async () => {
  const { redo } = await addMarkEntry(quick(20, 30));
  const p1 = async () => (await loadMarksModel()).papers.find((p) => p.key === KEY)!;
  const before = await p1();
  expect(before.tried).toBe(67);
  for (let n = 0; n < 2; n++) await recordRedoTry(redo[0], 30);
  expect(await p1()).toEqual(before);
  await recordRedoTry(redo[0], 30);
  const model = await loadMarksModel();
  const after = await p1();
  expect(after.tried).toBe(83); // 20 + half of 10, of 30
  expect(after.percent!).toBeGreaterThan(before.percent!);
  expect([after.earned, after.available]).toEqual([20, 30]);
  expect(totalWonBack(model)).toBe(10);
  // Already cleared: a late tap changes nothing.
  expect(await recordRedoTry(redo[0], 30)).toBeNull();
});

it('a second account sees none of the first one’s marks, and the first gets them back', async () => {
  await addMarkEntry(quick(20, 30));
  setActiveUserId(null); // signed out
  expect(await loadMarks()).toEqual([]);
  setActiveUserId('friend');
  await migrateToUserScope('friend');
  expect(await loadMarks()).toEqual([]);
  await seed();
  await addMarkEntry(quick(1, 2));
  setActiveUserId('deniz');
  await migrateToUserScope('deniz');
  await checkAgainstLogs();
  expect(await loadMarks()).toHaveLength(1);
  await wipeAllForUser('deniz');
  expect(await loadMarks()).toEqual([]);
  setActiveUserId('friend');
  expect(await loadMarks()).toHaveLength(1);
});

it('confirming the board keeps every log; switching it or removing the subject drops only its own', async () => {
  const unsure = { ...MATHS, boardUnconfirmed: true };
  const chem = { ...MATHS, id: 'chem', name: 'Edexcel International Chemistry' };
  await saveSubjects([unsure, chem]);
  await saveTopics([...TOPICS, ...topicsOf(chem)]);
  await addMarkEntry(quick(20, 30));
  await addMarkEntry(quick(5, 10, { subjectId: 'chem', paperId: 'wch11', topicTags: [] }));
  const apply = (picks: ReturnType<typeof picksFromSubjects>, original: (typeof MATHS)[]) =>
    diffSubjects({ level: 'A_LEVEL', original, picks, ts: 1, newId: () => 'new' });

  const picks = picksFromSubjects('A_LEVEL', [unsure, chem]);
  const confirmed = apply(
    picks.map((p) => ({ ...p, notSure: false })),
    [unsure, chem],
  );
  await saveSubjects(confirmed.next);
  expect(await loadMarks()).toHaveLength(2);

  const switched = apply(
    picksFromSubjects('A_LEVEL', [{ ...MATHS, name: 'AQA Maths' }, chem]),
    confirmed.next,
  );
  expect(switched.switches).toHaveLength(1);
  await saveSubjects(switched.next);
  expect((await loadMarks()).map((e) => e.subjectId)).toEqual(['chem']);
  expect((await loadRedoItems()).map((i) => i.subjectId)).toEqual(['chem']);
});

it('a hidden paper keeps its logs and gives them back when it is shown again', async () => {
  await addMarkEntry(quick(20, 30));
  const profile = { examLevel: 'A_LEVEL' as const, createdAt: 0, updatedAt: 0 };
  await saveProfile({ ...profile, hiddenPaperIds: [KEY] });
  const hidden = await loadMarksModel();
  expect([hidden.entries, hidden.redoItems]).toEqual([[], []]);
  await saveProfile({ ...profile, hiddenPaperIds: [] });
  await checkAgainstLogs();
});

// Report L: logs and redo items are two separate writes.
it('a save that stops half-way leaves neither a log without its redo nor a half save', async () => {
  const setItem = AsyncStorage.setItem as jest.Mock;
  const real = setItem.getMockImplementation()!;
  setItem.mockImplementation((key: string, value: string) =>
    key.startsWith(STORAGE_KEYS.redoV1) ? Promise.reject(new Error('killed')) : real(key, value),
  );
  try {
    await addMarkEntry(quick(5, 10)).catch(() => {});
  } finally {
    setItem.mockImplementation(real);
  }
  const [entries, redo] = [await loadMarks(), await loadRedoItems()];
  expect(redo.length).toBe(entries.length);
});

// Report L: the account is read at write time, not when the save started.
it('signing out during a save still stores the marks under the account that made them', async () => {
  const saving = addMarkEntry(quick(5, 10));
  setActiveUserId(null);
  await saving;
  setActiveUserId('deniz');
  expect(await loadMarks()).toHaveLength(1);
});
