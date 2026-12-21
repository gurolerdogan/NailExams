import {
  buildMarksModel,
  leakPrior,
  marksReadinessBucket,
  marksStats,
  paperDetail,
  redoList,
  topicSlices,
  totalWonBack,
} from '../marksReadiness';
import { weekStartOf } from '../weeklyCard';
import { EXAM_DETAIL_COPY } from '../../constants/readinessCopy';
import { SUBJECTS_COPY } from '../../constants/subjectsCopy';
import type { Subject, Topic } from '../../types/models';
import type { RedoItem } from '../../types/marks';
import {
  at,
  B,
  CHAIN,
  entry,
  ITERATION,
  model,
  paperOf,
  Q6,
  redoFor,
  TODAY,
  TRIG,
} from './marksFixture';

describe('worked example, ux.md §2.4', () => {
  const m = model();

  it('ready(P3) = 53%: 68% on what was tried, over part of the paper; mass 91, raw 81/121', () => {
    const p3 = paperOf(m, 'wma13');
    expect(p3).toMatchObject({
      state: 'shown',
      percent: 53,
      tried: 68,
      earned: 81,
      available: 121,
    });
    expect(p3.mass).toBeCloseTo(91.35, 1);
    expect(p3.marksToShow).toBe(0);
    expect(marksReadinessBucket(p3)).toBe('40-59');
  });

  it('chain rule: 50%, leak 10.3, and it leads the leaks', () => {
    const s = m.topicScores.get(CHAIN)!;
    expect(s).toMatchObject({ state: 'shown', percent: 50 });
    expect(s.mass).toBeCloseTo(20.7, 1);
    expect(s.leak).toBeCloseTo(10.3, 1);
    expect(s.need).toBe(s.leak);
    expect(paperDetail(m, 'maths:wma13')!.leaks[0].topic.id).toBe(CHAIN);
  });

  it('iteration has only clean credit: mass 1.6 → early, not 100%', () => {
    const s = m.topicScores.get(ITERATION)!;
    expect(s).toMatchObject({ state: 'early', percent: null, leak: 0 });
    expect(s.mass).toBeCloseTo(1.6, 1);
    // §2.6 blend: w·(1−score) + (1−w)·0.5, ranked at 20× (ruling 2)
    expect(s.prior).toBeCloseTo((1 - 2 / 6) * 0.5, 6);
    expect(s.need).toBeCloseTo(20 * s.prior, 6);
  });

  it('exam detail: 121 marks logged, reasons 12 / 7 / 6 / 2', () => {
    const d = paperDetail(m, 'maths:wma13')!;
    expect(d.marksLogged).toBe(121);
    // A leaves 4 of 23 unplaced, C has 9 untagged
    expect(d.reasons).toEqual({ didnt_know: 12, careless: 7, time: 6, misread: 2, untagged: 13 });
    expect(d.coverage).toEqual({ covered: 4, total: 10 });
    expect(d.logs.map((e) => e.id)).toEqual(['B', 'A', 'C']);
  });
});

describe('paper states', () => {
  it('none, early and shown', () => {
    const m = model({ entries: [entry({ earned: 4, available: 4 })] });
    expect(paperOf(m, 'wme01')).toMatchObject({ state: 'none', percent: null, marksToShow: 20 });
    expect(paperOf(m, 'wma13')).toMatchObject({
      state: 'early',
      percent: null,
      color: null,
      earned: 4,
      available: 4,
      marksToShow: 16,
    });
    const m20 = model({ entries: [entry({ earned: 20, available: 20 })] });
    expect(paperOf(m20, 'wma13')).toMatchObject({
      state: 'shown',
      tried: 100,
      percent: 13, // 20 of two papers' 150 marks
    });
  });

  it('time alone never takes a shown % away; deleting logs can', () => {
    const e = entry({
      earned: 14,
      available: 20,
      ts: at(200),
      topicTags: [{ topicId: CHAIN, lost: 6 }],
    });
    const old = model({ entries: [e] });
    expect(paperOf(old, 'wma13')).toMatchObject({ state: 'shown', tried: 70, marksToShow: 0 });
    expect(old.topicScores.get(CHAIN)).toMatchObject({ state: 'shown', percent: 70 });
    const ten = entry({ available: 10, ts: at(200) });
    expect(paperOf(model({ entries: [ten, { ...ten, id: 'e2' }] }), 'wma13').state).toBe('shown');
    expect(paperOf(model({ entries: [ten] }), 'wma13')).toMatchObject({
      state: 'early',
      marksToShow: 10,
    });
  });

  it('a hidden paper counts for nothing outside its own row; un-hiding brings it back', () => {
    const hidden = model({ hiddenPaperIds: ['maths:wma13'], redoItems: [Q6] });
    expect(paperOf(hidden, 'wma13')).toMatchObject({ hidden: true, percent: 53 });
    expect(hidden.topicScores.get(CHAIN)!.state).toBe('none');
    expect(hidden.entries).toEqual([]);
    expect(redoList(hidden).due).toEqual([]);
    expect(marksStats(hidden, { start: 0, end: Infinity })).toEqual({
      banked: 0,
      wonBack: 0,
      redone: 0,
    });
    expect(model().entries).toHaveLength(3);
  });

  it('ignores logs of unknown subjects and slices of deleted topics', () => {
    const m = model({
      entries: [
        entry({ subjectId: 'gone', earned: 30, available: 30 }),
        entry({ topicTags: [{ topicId: 'deleted', lost: 5 }] }),
      ],
    });
    expect(m.entries).toHaveLength(1);
    expect(m.topicScores.has('deleted')).toBe(false);
  });
});

describe('"Whole subject" subjects', () => {
  const gcse: Subject = {
    id: 'g',
    name: 'AQA Physics',
    examLevel: 'GCSE',
    createdAt: 0,
    updatedAt: 0,
  };
  const topics = ['Energy', 'Waves', 'NEA: project'].map(
    (name): Topic => ({ id: name, subjectId: 'g', name, createdAt: 0, updatedAt: 0 }),
  );
  const base = { subjects: [gcse], topics, redoItems: [], todayISO: TODAY };

  it('one row over every entry of the subject; coursework left out; no clean credit', () => {
    const m = buildMarksModel({
      ...base,
      entries: [
        entry({
          subjectId: 'g',
          paperId: 'all',
          kind: 'paper',
          earned: 30,
          available: 40,
          lostQuestions: [{ id: 'x', q: '1', lost: 6, outOf: 8, topicId: 'Energy' }],
        }),
        entry({ subjectId: 'g', paperId: 'old-paper', earned: 10, available: 10 }),
      ],
    });
    expect(m.papers).toHaveLength(1);
    expect(m.papers[0]).toMatchObject({ tried: 80, available: 50 });
    expect(m.papers[0].topics.map((t) => t.id)).toEqual(['Energy', 'Waves']);
    expect(m.topicScores.get('Energy')).toMatchObject({ state: 'shown', percent: 25 });
    expect(m.topicScores.get('Waves')!.state).toBe('none');
    expect(paperDetail(m, 'g:all')!.logs).toHaveLength(2);
  });
});

describe('topic slices', () => {
  it('full marks with a tagged topic (lost 0) is evidence for that topic (ruling 1)', () => {
    const e = entry({ earned: 12, available: 12, topicTags: [{ topicId: CHAIN, lost: 0 }] });
    expect(topicSlices(e, [])).toEqual([
      { topicId: CHAIN, earned: 12, available: 12, tagged: true },
    ]);
    expect(model({ entries: [e] }).topicScores.get(CHAIN)).toMatchObject({
      state: 'shown',
      percent: 100,
      leak: 0,
    });
    // Next to a topic that did lose marks, it still shares the marks earned.
    const two = entry({
      earned: 8,
      available: 12,
      topicTags: [
        { topicId: CHAIN, lost: 0 },
        { topicId: TRIG, lost: 4 },
      ],
    });
    expect(topicSlices(two, []).map((s) => [s.earned, s.available])).toEqual([
      [4, 4],
      [4, 8],
    ]);
  });

  it('untagged lost marks are split; no topics → no slices', () => {
    const e = entry({
      earned: 4,
      available: 10,
      topicTags: [
        { topicId: CHAIN, lost: 2 },
        { topicId: TRIG, lost: 2 },
      ],
    });
    expect(topicSlices(e, [])[0]).toMatchObject({ earned: 2, available: 5 });
    expect(topicSlices(entry({}), ['x'])).toEqual([]);
  });

  it('whole paper: skipped "of" is marks dropped, not a score; a bare total says nothing about topics', () => {
    const e = entry({
      kind: 'paper',
      lostQuestions: [{ id: '1', q: '1', lost: 3, topicId: CHAIN }],
    });
    expect(topicSlices(e, [CHAIN, TRIG])).toEqual([
      { topicId: CHAIN, earned: 0, available: 3, tagged: true, lossOnly: true },
      { topicId: TRIG, earned: 2, available: 2, tagged: false },
    ]);
    expect(topicSlices(entry({ kind: 'paper', earned: 52, available: 75 }), [CHAIN])).toEqual([]);
    expect(topicSlices(entry({ kind: 'paper', earned: 75, available: 75 }), [CHAIN])).toHaveLength(
      1,
    );
  });
});

it('a question with no "of" never makes a topic %, but still counts as marks dropped', () => {
  const paper = (outOf?: number) =>
    entry({
      kind: 'paper',
      earned: 65,
      available: 75,
      lostQuestions: [{ id: '1', q: '1', lost: 10, topicId: CHAIN, ...(outOf ? { outOf } : {}) }],
    });
  const score = (...entries: ReturnType<typeof paper>[]) =>
    model({ entries }).topicScores.get(CHAIN)!;
  expect(score(paper())).toMatchObject({ state: 'early', percent: null, leak: 10 });
  expect(score(paper(20))).toMatchObject({ percent: 50, sizeUnknown: false, leak: 10 });
  const mixed = score(paper(20), paper());
  expect(mixed).toMatchObject({ percent: null, sizeUnknown: true, leak: 20, need: 20 });
  expect(SUBJECTS_COPY.score(mixed)).toBe('−20');
  expect(EXAM_DETAIL_COPY.leakA11y('Chain', null, 20, true)).toBe(
    'Chain, dropped about 20 marks recently',
  );
});

it('prior from old ratings and blurts (§2.6)', () => {
  expect([0, 1, 2, 3, 4, 5].map((c) => leakPrior(c, undefined, TODAY))).toEqual([
    0.5, 0.65, 0.65, 0.5, 0.35, 0.35,
  ]);
  expect(leakPrior(1, { selfMark: 'not_much', ts: at(14) }, TODAY)).toBeCloseTo(0.75);
  expect(leakPrior(0, { selfMark: 'not_much', ts: at(15) }, TODAY)).toBe(0.5);
  expect(leakPrior(0, { selfMark: 'some', ts: at(1) }, TODAY)).toBe(0.5);
});

describe('banked and won back (§7, ruling 3)', () => {
  it('counts the week, and lostAtLog once, only when an item clears', () => {
    const now = at(0);
    const cleared: RedoItem = {
      ...Q6,
      status: 'cleared',
      tries: [
        { ts: at(8), got: 9 },
        { ts: at(1), got: 9 },
      ],
    };
    const halfway: RedoItem = { ...redoFor(B)[0], tries: [{ ts: at(1), got: 26 }] };
    const m = model({ redoItems: [cleared, halfway] });
    const week = { start: weekStartOf(new Date(now)).getTime(), end: now + 1 };
    expect(marksStats(m, week)).toEqual({ banked: 18, wonBack: 7, redone: 2 });
    expect(totalWonBack(m)).toBe(7);
    expect(marksStats(m, { start: at(9), end: at(2) })).toMatchObject({ wonBack: 0, redone: 1 });
  });

  it('redos never move the bar or the topic score', () => {
    const done = { ...Q6, tries: [{ ts: at(0), got: 9 }] };
    expect(model({ redoItems: [done] }).papers).toEqual(model().papers);
  });
});
