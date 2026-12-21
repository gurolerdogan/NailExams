/* QA M7 re-check: a redo from a quick log is worth only the marks dropped. Redoing never
 * moves topic scores, a cleared one counts half toward ready %, and the same marks can't be won back
 * twice.
 * `it.failing` = open finding in org/qa/2.0-mark-bank-report.md. Flip to `it` once fixed. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addMarkEntry, recordRedoTry, undoRedoTry, updateMarkEntry } from '../marksService';
import { loadMarksModel } from '../loadMarksModel';
import { loadMarks, loadRedoItems } from '../../storage/marksStorage';
import { saveSubjects, saveTopics } from '../../storage/nailexamsStorage';
import { totalWonBack, type MarksModel } from '../../../utils/marksReadiness';
import { MATHS, TOPICS } from '../../../utils/__tests__/marksFixture';
import type { LostQuestion, MarkEntryDraft } from '../../../types/marks';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));

const [T1, T2] = TOPICS.filter((t) => t.name.startsWith('P1:')).map((t) => t.id);
const quick = (earned: number, available: number, over: Partial<MarkEntryDraft> = {}) =>
  ({
    subjectId: 'maths',
    paperId: 'wma11',
    kind: 'quick',
    source: 'past_paper',
    earned,
    available,
    topicTags: [{ topicId: T1, lost: available - earned, reason: 'didnt_know' }],
    lostQuestions: [],
    ...over,
  }) as MarkEntryDraft;
const paper = (earned: number, lostQuestions: LostQuestion[]) =>
  quick(earned, 75, { kind: 'paper', topicTags: [], lostQuestions });

const scores = (m: MarksModel) => ({
  papers: m.papers.map((p) => [p.key, p.percent, p.earned, p.available]),
  topics: [...m.topicScores.values()],
});

beforeEach(async () => {
  await AsyncStorage.clear();
  await saveSubjects([MATHS]);
  await saveTopics(TOPICS);
});

it('clearing a 35/38 chunk wins back 3 marks, once, and moves no topic score', async () => {
  const { redo } = await addMarkEntry(quick(35, 38));
  expect(redo[0]).toMatchObject({ outOf: 3, lostAtLog: 3 });
  const before = scores(await loadMarksModel());
  let undo = redo[0];
  for (let i = 0; i < 3; i++) {
    undo = (await loadRedoItems())[0];
    await recordRedoTry(undo, 3);
  }
  const model = await loadMarksModel();
  expect(scores(model).topics).toEqual(before.topics);
  const p1 = (m: { papers: unknown[][] }) => m.papers.find((p) => p[0] === 'maths:wma11')!;
  expect(p1(scores(model)).slice(2)).toEqual([35, 38]);
  expect(p1(scores(model))[1]).toBeGreaterThanOrEqual(p1(before)[1] as number);
  expect(totalWonBack(model)).toBe(3);
  expect(await recordRedoTry(redo[0], 3)).toBeNull();
  // Undo the last tap: nothing is won back until it is done again.
  await undoRedoTry(undo, (await loadRedoItems())[0]);
  expect(totalWonBack(await loadMarksModel())).toBe(0);
  await recordRedoTry(undo, 3);
  expect(totalWonBack(await loadMarksModel())).toBe(3);
});

it('getting more back than was dropped is stored as what was dropped', async () => {
  const { redo } = await addMarkEntry(quick(35, 38));
  const out = await recordRedoTry(redo[0], 38);
  expect(out!.item.tries[0].got).toBeLessThanOrEqual(3);
});

it('all logs together never win back more marks than were dropped', async () => {
  await addMarkEntry(quick(10, 16));
  await addMarkEntry(quick(0, 9, { topicTags: [] }));
  await addMarkEntry(
    paper(60, [
      { id: 'a', q: '3', lost: 5, outOf: 8, topicId: T1 },
      { id: 'b', q: '7', lost: 10, topicId: T2 },
    ]),
  );
  for (let i = 0; i < 4; i++) {
    for (const r of await loadRedoItems()) await recordRedoTry(r, r.outOf);
  }
  const dropped = (await loadMarks()).reduce((n, e) => n + e.available - e.earned, 0);
  expect(totalWonBack(await loadMarksModel())).toBe(dropped);
});

it('a topic % only uses questions whose size we know', async () => {
  await addMarkEntry(paper(68, [{ id: 'a', q: '3', lost: 7, topicId: T1 }]));
  expect((await loadMarksModel()).topicScores.get(T1)).toMatchObject({
    state: 'early',
    percent: null,
  });
});

// Report N1
it('a topic that dropped 7 marks on a question of unknown size never reads 100%', async () => {
  await addMarkEntry(paper(68, [{ id: 'a', q: '3', lost: 7, topicId: T1 }]));
  // Three papers where that topic simply wasn't tagged: 2/2 "clean credit" each.
  for (const id of ['b', 'c', 'd']) {
    await addMarkEntry(paper(70, [{ id, q: '9', lost: 5, outOf: 8, topicId: T2 }]));
  }
  const score = (await loadMarksModel()).topicScores.get(T1)!;
  expect(Math.round(score.leak)).toBe(7);
  expect(score.percent).not.toBe(100);
});

// Report N2
it('correcting a log after its redo was cleared does not win back marks never redone', async () => {
  const { entry, redo } = await addMarkEntry(quick(35, 38));
  for (let i = 0; i < 3; i++) await recordRedoTry(redo[0], 3);
  await updateMarkEntry(entry.id, quick(20, 38));
  expect(totalWonBack(await loadMarksModel())).toBeLessThanOrEqual(3);
});
