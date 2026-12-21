import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addMarkEntry,
  deleteMarkEntry,
  recordRedoTry,
  removeRedo,
  restoreMarkEntry,
  snoozeRedo,
  undoRedoTry,
  undoRemoveRedo,
  updateMarkEntry,
  validateMarks,
} from '../marksService';
import { ensureToday } from '../../today/todayService';
import {
  loadMarks,
  loadRedoItems,
  MAX_ENTRIES,
  onMarksChanged,
  pruneMarks,
} from '../../storage/marksStorage';
import {
  saveProfile,
  saveSubjects,
  saveTopics,
  wipeAll,
  wipeAllForUser,
} from '../../storage/nailexamsStorage';
import { savePlanConfig } from '../../storage/planStorage';
import { setActiveUserId } from '../../storage/userScope';
import { STORAGE_KEYS } from '../../storage/keys';
import type { MarkEntry, MarkEntryDraft, RedoItem } from '../../../types/marks';
import { toISODate } from '../../../utils/examDates';
import { addDays } from '../../../utils/studyDays';
import { ALL_DAYS, CHAIN, entry, MATHS, Q6, TOPICS } from '../../../utils/__tests__/marksFixture';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  deleteAsync: jest.fn(async () => {}),
}));

const today = toISODate(new Date());
const draft = (over: Partial<MarkEntryDraft> = {}): MarkEntryDraft => ({
  subjectId: 'maths',
  paperId: 'wma13',
  kind: 'quick',
  source: 'past_paper',
  series: '2024-01',
  questions: 'Q4–7',
  earned: 18,
  available: 26,
  topicTags: [{ topicId: CHAIN, lost: 8, reason: 'didnt_know' }],
  lostQuestions: [],
  ...over,
});

async function setup(examIn = 32) {
  await saveSubjects([MATHS]);
  await saveTopics(TOPICS);
  await saveProfile({
    examLevel: 'A_LEVEL',
    examDates: [{ subjectId: 'maths', paperId: 'wma13', date: addDays(today, examIn) }],
    createdAt: 0,
    updatedAt: 0,
  });
  await savePlanConfig({
    durationDays: 30,
    subjectIds: [],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    studyDays: ALL_DAYS,
    minutesPerDay: 45,
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  setActiveUserId('uidA');
  await setup();
});

describe('logs and their redo items', () => {
  it('adds both, scheduled against the exam date, and tells listeners', async () => {
    const heard = jest.fn();
    const off = onMarksChanged(heard);
    const { entry: e, redo } = await addMarkEntry(draft());
    off();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(await loadMarks()).toEqual([e]);
    expect(await loadRedoItems()).toEqual(redo);
    expect(redo).toMatchObject([
      { entryId: e.id, dueDate: addDays(today, 2), label: 'Q4–7', topicIds: [CHAIN] },
    ]);
    await setup(3);
    expect((await addMarkEntry(draft())).redo[0].dueDate).toBe(addDays(today, 1));
  });

  it('keeps a lost-0 tag on full marks, cleans text, and rejects impossible marks', async () => {
    const { entry: e, redo } = await addMarkEntry({
      ...draft({
        earned: 26,
        questions: ` ${'x'.repeat(80)} `,
        source: 'mock',
        topicTags: [{ topicId: CHAIN, lost: 0 }],
      }),
      ...({ extra: 'nope' } as object),
    });
    expect(redo).toEqual([]);
    expect(e.topicTags).toEqual([{ topicId: CHAIN, lost: 0 }]);
    expect(e.questions).toHaveLength(60);
    expect(e).not.toHaveProperty('series'); // mocks have none
    expect(e).not.toHaveProperty('extra');
    await expect(addMarkEntry(draft({ earned: 27 }))).rejects.toThrow('got_over');
    expect([validateMarks(5, 4), validateMarks(0, 0), validateMarks(1, 201)]).toEqual([
      'got_over',
      'out_of_zero',
      'out_of_max',
    ]);
    expect([validateMarks(null, 4), validateMarks(4, 4)]).toEqual(['missing', null]);
  });

  it('two saves at once both land', async () => {
    await Promise.all([addMarkEntry(draft()), addMarkEntry(draft())]);
    expect(await loadMarks()).toHaveLength(2);
    expect(await loadRedoItems()).toHaveLength(2);
  });

  it('edit to full marks drops the redo; delete drops both; undo restores both', async () => {
    const a = await addMarkEntry(draft());
    const b = await addMarkEntry(draft());
    const edited = await updateMarkEntry(a.entry.id, draft({ earned: 26, topicTags: [] }));
    expect(edited!.redo).toEqual([]);
    expect((await loadRedoItems()).map((i) => i.entryId)).toEqual([b.entry.id]);
    const gone = await deleteMarkEntry(b.entry.id);
    expect(await loadRedoItems()).toEqual([]);
    expect(await loadMarks()).toHaveLength(1);
    await restoreMarkEntry(gone!);
    await restoreMarkEntry(gone!); // a double tap on Undo
    expect(await loadMarks()).toHaveLength(2);
    expect(await loadRedoItems()).toEqual(b.redo);
    expect(await updateMarkEntry('nope', draft())).toBeNull();
  });

  it('redo: snooze, try, remove, undo', async () => {
    const [item] = (await addMarkEntry(draft())).redo;
    expect(await snoozeRedo(item)).toBe(addDays(today, 1));
    expect((await recordRedoTry(item, 26))!.outcome).toEqual({
      result: 'full',
      cleared: false,
      backInDays: 7,
    });
    await removeRedo(item.id);
    expect((await loadRedoItems())[0].status).toBe('removed');
    expect(await recordRedoTry(item, 26)).toBeNull();
    await undoRemoveRedo(item.id);
    expect((await loadRedoItems())[0]).toMatchObject({ status: 'open', step: 1 });
  });

  it('undoing a redo try puts the item back, unless something happened to it since', async () => {
    const [item] = (await addMarkEntry(draft())).redo;
    const first = (await recordRedoTry(item, 26))!;
    await undoRedoTry(item, first.item);
    expect(await loadRedoItems()).toEqual([item]);

    const second = (await recordRedoTry(item, 26))!;
    const changed = { ...second.item, updatedAt: second.item.updatedAt + 1 };
    await undoRedoTry(item, changed); // a stale Undo
    expect(await loadRedoItems()).toEqual([second.item]);
  });
});

describe('caps, pruning, clean-up and wipes', () => {
  it('over the cap the oldest logs go with their redos; removed redos go after 120 days, cleared ones after two years', () => {
    const now = Date.now();
    const day = 86_400_000;
    const entries = Array.from(
      { length: MAX_ENTRIES + 1 },
      (_, i): MarkEntry => entry({ id: `e${i}`, ts: i }),
    ).reverse();
    const item = (over: Partial<RedoItem>): RedoItem => ({ ...Q6, entryId: 'e5', ...over });
    const out = pruneMarks(
      {
        entries,
        redoItems: [
          item({ id: 'orphan', entryId: 'e0' }),
          item({ id: 'old-open', updatedAt: 0 }),
          item({ id: 'old-cleared', status: 'cleared', updatedAt: now - 731 * day }),
          item({ id: 'cleared', status: 'cleared', updatedAt: now - 729 * day }),
          item({ id: 'old-removed', status: 'removed', updatedAt: now - 121 * day }),
        ],
      },
      now,
    );
    expect(out.entries).toHaveLength(MAX_ENTRIES);
    expect(out.entries.some((e) => e.id === 'e0')).toBe(false);
    expect(out.redoItems.map((i) => i.id)).toEqual(['old-open', 'cleared']);
  });

  it('removing a subject or switching its board (new id) drops only its logs and redos', async () => {
    const physics = { ...MATHS, id: 'phys', name: 'Edexcel International Physics' };
    await saveSubjects([MATHS, physics]);
    await addMarkEntry(draft());
    await addMarkEntry(draft({ subjectId: 'phys', paperId: 'wph11' }));
    await saveSubjects([{ ...MATHS, id: 'maths-2', name: 'AQA Maths' }, physics]);
    expect((await loadMarks()).map((e) => e.subjectId)).toEqual(['phys']);
    expect((await loadRedoItems()).map((i) => i.subjectId)).toEqual(['phys']);
  });

  it('wipeAll and wipeAllForUser remove marks, redos and Today', async () => {
    const keys = [STORAGE_KEYS.marksV1, STORAGE_KEYS.redoV1, STORAGE_KEYS.todayV1];
    const stored = () => Promise.all(keys.map((k) => AsyncStorage.getItem(`${k}_uidA`)));
    await addMarkEntry(draft());
    await ensureToday();
    expect((await stored()).every(Boolean)).toBe(true);
    await wipeAll();
    expect(await stored()).toEqual([null, null, null]);

    await setup();
    await addMarkEntry(draft());
    await ensureToday();
    setActiveUserId(null); // sign-out fires mid-deletion
    await wipeAllForUser('uidA');
    expect(await stored()).toEqual([null, null, null]);
  });
});
