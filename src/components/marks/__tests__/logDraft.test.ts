import type { Subject } from '../../../types/models';
import type { MarkEntry } from '../../../types/marks';
import type { TodayItem } from '../../../types/today';
import type { LogMarksParams } from '../../../navigation/marksLauncher';
import {
  A,
  at,
  B,
  CHAIN,
  entry,
  FUNCTIONS,
  INTEGRATION,
  MATHS,
  model,
  TOPICS,
  topicsOf,
  TRIG,
} from '../../../utils/__tests__/marksFixture';
import {
  draftFromEntry,
  draftTopicIds,
  EMPTY_DRAFT,
  formatQuestions,
  lostRows,
  namesQuestions,
  newDraft,
  pickedQuestions,
  questionPills,
  setKind,
  setPaper,
  setRow,
  setSource,
  setTopicReason,
  splitLost,
  stepRow,
  stepTopic,
  toEntryDraft,
  toggleQuestion,
  toggleRow,
  toggleTopic,
  unplacedMarks,
  untaggedMarks,
  withOutOf,
  type LogContext,
  type LogDraft,
} from '../logDraft';
import { parseQuestions } from '../../../utils/markLedger';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const ctx = (entries: MarkEntry[]): LogContext => ({
  model: model({ entries }),
  subjects: [MATHS],
  topics: TOPICS,
  entries,
});
const NOW = at(0);
const open = (c: LogContext, params: Partial<LogMarksParams> = {}, today?: TodayItem) =>
  newDraft(c, { entryPoint: 'ready', ...params }, { now: NOW, today });

it('a timed mock opens the log as a mock, never as the year we would suggest', () => {
  const d = open(ctx([]), { subjectId: 'maths', paperId: 'wma13', kind: 'paper', source: 'mock' });
  expect(d).toMatchObject({ source: 'mock', kind: 'paper' });
  expect(d.series).toBeUndefined();
});
const paper = (c: LogContext, id: string) => c.model.papers.find((x) => x.paper.id === id)!;
const marks = (over: Partial<LogDraft>): LogDraft => ({
  ...EMPTY_DRAFT,
  subjectId: 'maths',
  paperId: 'wma13',
  got: '18',
  outOf: '26',
  ...over,
});

describe('defaults for a new log', () => {
  const hoursAgo = (h: number) => NOW - h * 3600_000;

  it('uses the last paper and its last series', () => {
    expect(open(ctx([A, B]))).toMatchObject({
      subjectId: 'maths',
      paperId: 'wma13',
      source: 'past_paper',
      series: '2024-06',
      outOf: '',
      tags: [],
    });
  });

  it('starts on sample papers for a subject nobody has sat yet', () => {
    const cs: Subject = { ...MATHS, id: 'cs', name: 'Edexcel International Computer Science' };
    const c: LogContext = {
      model: model({ subjects: [cs], topics: topicsOf(cs), examDates: [] }),
      subjects: [cs],
      topics: topicsOf(cs),
      entries: [],
    };
    const d = setPaper(c, open(c), paper(c, 'wcp01'));
    expect(d).toMatchObject({ subjectId: 'cs', paperId: 'wcp01', source: 'specimen' });
    expect(d.series).toBeUndefined();
  });

  it("prefers Today's first item once the last log is over 3 hours old", () => {
    const today: TodayItem = {
      id: 't',
      type: 'find_level',
      half: false,
      subjectId: 'maths',
      paperId: 'wme01',
      minutes: 90,
    };
    const log = (h: number) => entry({ createdAt: hoursAgo(h), ts: hoursAgo(h) });
    expect(open(ctx([log(4)]), {}, today).paperId).toBe('wme01');
    expect(open(ctx([log(2)]), {}, today).paperId).toBe('wma13');
  });

  it('skips a hidden last paper, then takes the next exam; asks when there is no date either', () => {
    expect(open(ctx([entry({ paperId: 'wma14' })])).paperId).toBe('wma13');
    expect(open(ctx([])).paperId).toBe('wma13');
    const undated = { ...ctx([]), model: model({ entries: [], examDates: [] }) };
    expect(open(undated).paperId).toBeNull();
  });

  it("the + takes Today's year and questions too, unless a paper was logged just now", () => {
    const today: TodayItem = {
      id: 't',
      type: 'find_level',
      half: true,
      upToQuestion: 5,
      series: '2025-10',
      subjectId: 'maths',
      paperId: 'wma11',
      minutes: 45,
    };
    expect(open(ctx([]), {}, today)).toMatchObject({
      paperId: 'wma11',
      series: '2025-10',
      questions: 'Q1–5',
      outOf: '33',
    });
    const justNow = entry({ createdAt: hoursAgo(1), ts: hoursAgo(1) });
    expect(open(ctx([justNow]), {}, today)).toMatchObject({ paperId: 'wma13', questions: '' });
  });

  it('moves on from a series already done as a whole paper, to one at least a year old', () => {
    // 13 Dec 2026: the newest one that is 12 months old is Oct 2025.
    expect(open(ctx([A])).series).toBe('2025-10');
    expect(open(ctx([]), { subjectId: 'maths', paperId: 'wme01' }).series).toBe('2025-10');
  });

  it('remembers "not a past paper", and an explicit series wins', () => {
    const worksheet = ctx([entry({ source: 'other' })]);
    expect(open(worksheet)).toMatchObject({ source: 'other', series: undefined });
    const params = { subjectId: 'maths', paperId: 'wma13', series: '2023-01' };
    expect(open(worksheet, params)).toMatchObject({ source: 'past_paper', series: '2023-01' });
  });

  it('finds the paper for a topic, and tags it', () => {
    expect(open(ctx([]), { subjectId: 'maths', topicId: CHAIN })).toMatchObject({
      paperId: 'wma13',
      tags: [{ topicId: CHAIN }],
    });
  });

  it('remembers "out of" for the same chunk only, and never over a typed value', () => {
    const old = { ...B, series: '2018-06' }; // a sitting whose questions we don't have
    const c = ctx([A, old]);
    const d = open(c);
    expect(withOutOf(c, { ...d, questions: 'q4-7' }).outOf).toBe('26');
    expect(withOutOf(c, { ...d, questions: 'Q8' }).outOf).toBe('');
    expect(withOutOf(c, { ...d, questions: 'q4-7', outOf: '9', outOfTyped: true }).outOf).toBe('9');
    expect(open(c, { kind: 'paper' }).outOf).toBe('75');
  });

  it('keeps only topics the new paper has', () => {
    const c = ctx([]);
    const d = marks({
      kind: 'paper',
      tags: [{ topicId: CHAIN }],
      rows: [{ id: 'x', q: '1', lost: 2, topicId: CHAIN }],
    });
    const moved = setPaper(c, d, paper(c, 'wme01'));
    expect(moved).toMatchObject({ paperId: 'wme01', tags: [] });
    expect(moved.rows).toEqual([{ id: 'x', q: '1', lost: 2 }]);
  });
});

describe('splitting dropped marks', () => {
  it('one topic takes all, more share evenly, steppers move the rest', () => {
    let d = toggleTopic(marks({ got: '17' }), CHAIN); // 9 dropped
    expect(splitLost(d)).toEqual({ [CHAIN]: 9 });
    d = toggleTopic(d, TRIG);
    expect(splitLost(d)).toEqual({ [CHAIN]: 5, [TRIG]: 4 });
    expect(stepTopic(d, TRIG, 1)).toBe(d); // nothing left to add
    d = stepTopic(stepTopic(d, CHAIN, -1), CHAIN, -1);
    expect(untaggedMarks(d)).toBe(2);
    d = toggleTopic(d, FUNCTIONS); // takes what is left over
    expect(splitLost(d)).toEqual({ [CHAIN]: 3, [TRIG]: 4, [FUNCTIONS]: 2 });
  });

  it('never tags more than was dropped after the marks change', () => {
    let d = toggleTopic(toggleTopic(marks({}), CHAIN), TRIG);
    d = { ...stepTopic(d, TRIG, -1), got: '24' };
    expect(splitLost(d)).toEqual({ [CHAIN]: 2, [TRIG]: 0 });
  });

  it('full marks keep the topic at 0 and drop its reason', () => {
    const d = setTopicReason(toggleTopic(marks({}), CHAIN), CHAIN, 'careless');
    expect(toEntryDraft({ ...d, got: '26' })!.topicTags).toEqual([{ topicId: CHAIN, lost: 0 }]);
  });
});

describe('editing', () => {
  it('opens and saves a log unchanged', () => {
    const partly = entry({
      earned: 1,
      available: 10,
      topicTags: [{ topicId: CHAIN, lost: 4, reason: 'misread' }],
    });
    for (const e of [A, B, partly]) {
      const { id: _id, ts: _ts, createdAt: _c, updatedAt: _u, ...stored } = e;
      expect(toEntryDraft(draftFromEntry(e))).toEqual(stored);
    }
  });

  it('is null while the marks or the paper are missing', () => {
    expect(toEntryDraft(marks({ outOf: '' }))).toBeNull();
    expect(toEntryDraft(marks({ got: '27' }))).toBeNull();
    expect(toEntryDraft(marks({ paperId: null }))).toBeNull();
  });
});

describe("ticking the paper's own questions", () => {
  // P3 Jun 2024: 6 7 6 9 10 9 8 10 10.
  const c = ctx([A, B]);
  const ticks = (d: LogDraft, ...qs: number[]) => qs.reduce((x, q) => toggleQuestion(c, x, q), d);

  it('"out of" is what they are worth, and follows every tap', () => {
    let d = ticks(open(c), 4, 6, 5, 7);
    expect(d).toMatchObject({ series: '2024-06', questions: 'Q4–7', outOf: '36' });
    d = ticks({ ...d, outOf: '9', outOfTyped: true }, 5);
    expect(d).toMatchObject({ questions: 'Q4, 6–7', outOf: '26' });
    expect(ticks(d, 4, 6, 7)).toMatchObject({ questions: '', outOf: '' });
  });

  it('another year keeps the ticks with its own marks; another paper drops them', () => {
    const d = ticks(open(c), 1, 2);
    expect(setSource(c, d, 'past_paper', '2024-01')).toMatchObject({
      questions: 'Q1–2',
      outOf: '10',
    });
    expect(setSource(c, d, 'mock')).toMatchObject({ questions: 'Q1–2', outOf: '' });
    expect(setPaper(c, d, paper(c, 'wme01'))).toMatchObject({ questions: '', outOf: '' });
  });

  it('shows the text box for a paper we do not have, and for "6b" in an older log', () => {
    expect(pickedQuestions({ ...open(c), series: '2018-06' })).toBeNull();
    expect(pickedQuestions({ ...open(c), source: 'mock', series: undefined })).toBeNull();
    expect(pickedQuestions({ ...open(c), questions: '6b' })).toBeNull();
    expect(pickedQuestions(draftFromEntry(B))).toEqual([4, 5, 6, 7]);
  });

  it("starts with a Today item's questions", () => {
    const d = open(c, {
      subjectId: 'maths',
      paperId: 'wma13',
      series: '2024-01',
      questions: 'Q1–5',
    });
    expect(d).toMatchObject({ questions: 'Q1–5', outOf: '37' });
  });

  it('reads back what it writes', () => {
    for (const q of [[1], [1, 2], [1, 3, 5], [2, 3, 4, 9]]) {
      expect(parseQuestions(formatQuestions(q), 9)).toEqual(q);
    }
    expect(parseQuestions('Q8–12', 9)).toBeNull();
    expect(parseQuestions('', 9)).toEqual([]);
  });
});

it('question pills: the number of questions plus sub-parts', () => {
  const c = ctx([]);
  const rows = [{ id: 'x', q: '6b', lost: 1, topicId: INTEGRATION }];
  expect(questionPills(paper(c, 'wma13'), rows)).toEqual([...'123456789', '6b']);
  expect(questionPills(null, [])).toHaveLength(12);
});

describe('which questions lost marks (labelled papers)', () => {
  // P1 Oct 2025: Q1 6 differentiation, Q2 5 integration, Q3 5 triangles, Q4 7 on two topics, Q5 10.
  const c = ctx([]);
  const start = (over: Partial<LogDraft> = {}): LogDraft => ({
    ...open(c, { subjectId: 'maths', paperId: 'wma11', series: '2025-10', questions: 'Q1–5' }),
    got: '26',
    ...over,
  });
  const tap = (d: LogDraft, ...qs: number[]) => qs.reduce((x, q) => toggleRow(c, x, q, `r${q}`), d);
  const lost = (d: LogDraft) => lostRows(d).map((r) => [r.q, r.lost]);

  it('is asked on a labelled sitting with ticked questions only', () => {
    expect(namesQuestions(start())).toBe(true);
    expect(namesQuestions(start({ questions: '' }))).toBe(false);
    expect(namesQuestions(start({ kind: 'paper' }))).toBe(false);
    expect(namesQuestions(marks({ series: '2024-06', questions: 'Q1' }))).toBe(false);
  });

  it('shares the marks evenly, never more than a question is worth, and fills in the topic', () => {
    let d = tap(start(), 3);
    expect(lost(d)).toEqual([['3', 5]]); // 7 dropped, Q3 is worth 5
    expect(unplacedMarks(d)).toBe(2);
    expect(lostRows(d)[0].topicId).toBe(draftTopicIds(c, d, 3)![0]);
    d = tap(d, 4);
    expect(lost(d)).toEqual([
      ['3', 4],
      ['4', 3],
    ]);
    expect(lostRows(d)[1].topicId).toBeUndefined(); // on two topics: the student may say which
    expect(lost(tap(d, 3))).toEqual([['4', 7]]);
  });

  it('steppers win, stop at what is left, and are cut back when the score goes up', () => {
    let d = stepRow(tap(start(), 3, 4), 'r3', -1);
    expect(unplacedMarks(d)).toBe(1);
    d = stepRow(d, 'r4', 1);
    expect(lost(d)).toEqual([
      ['3', 3],
      ['4', 4],
    ]);
    expect(stepRow(d, 'r4', 1)).toBe(d);
    expect(lost({ ...d, got: '29' })).toEqual([
      ['3', 3],
      ['4', 1],
    ]);
  });

  it('saves questions instead of topics, and opens again as it was', () => {
    const d = setRow(stepRow(tap(start(), 3, 4), 'r3', -1), 'r3', { reason: 'careless' });
    const saved = toEntryDraft(d)!;
    expect(saved.topicTags).toEqual([]);
    expect(saved.lostQuestions).toMatchObject([
      { q: '3', lost: 3, outOf: 5, reason: 'careless' },
      { q: '4', lost: 3, outOf: 7 },
    ]);
    const e = entry({ ...saved });
    expect(toEntryDraft(draftFromEntry(e))).toEqual(saved);
    expect(toEntryDraft({ ...d, got: '33' })!.lostQuestions).toEqual([]);
  });

  it('an older log that was split by topic stays that way', () => {
    const old = entry({
      paperId: 'wma11',
      series: '2025-10',
      questions: 'Q1–5',
      earned: 26,
      available: 33,
      topicTags: [{ topicId: draftTopicIds(c, start(), 1)![0], lost: 4 }],
    });
    expect(namesQuestions(draftFromEntry(old))).toBe(false);
    expect(toEntryDraft(draftFromEntry(old))!.topicTags).toEqual(old.topicTags);
  });

  it('another year keeps the questions but not their topics; unticking one drops it', () => {
    const d = tap(start(), 1, 3);
    const moved = setSource(c, d, 'past_paper', '2025-06'); // Q1 is algebra there
    expect(lostRows(moved).map((r) => r.q)).toEqual(['1', '3']);
    expect(lostRows(moved)[0].topicId).toBe(draftTopicIds(c, moved, 1)![0]);
    expect(lostRows(moved)[0].topicId).not.toBe(lostRows(d)[0].topicId);
    expect(lostRows(toggleQuestion(c, d, 1)).map((r) => r.q)).toEqual(['3']);
    // A year whose questions we don't know: nothing left to save by question.
    expect(toEntryDraft({ ...setSource(c, d, 'mock'), outOf: '33' })!.lostQuestions).toEqual([]);
  });

  it('switching to the whole paper brings the questions along', () => {
    const d = setKind(c, tap(start(), 1, 3), 'paper');
    expect(d).toMatchObject({ kind: 'paper', outOf: '75' });
    expect(d.rows.map((r) => [r.q, r.lost])).toEqual([
      ['1', 4],
      ['3', 3],
    ]);
  });
});
