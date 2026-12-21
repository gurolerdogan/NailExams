import { buildExamRows, buildToday, rankDrills, timedOfferAgain } from '../buildToday';
import { PAPER_MAP } from '../../data/paperMap';
import type { MarksInput } from '../marksReadiness';
import type { RedoItem } from '../../types/marks';
import { addDays } from '../studyDays';
import {
  A,
  ALL_DAYS,
  at,
  B,
  C,
  CHAIN,
  DATES,
  entry,
  M1_EXAM,
  model,
  MOMENTS,
  P3_EXAM,
  Q6,
  redoFor,
  TODAY,
} from './marksFixture';

const OPTS = { minutes: 45, studyDays: ALL_DAYS };
const build = (over: Partial<MarksInput> = {}, opts = {}) =>
  buildToday(model(over), { ...OPTS, ...opts });
const brief = (p: ReturnType<typeof buildToday>) => p.items.map((i) => [i.type, i.minutes]);
const IAL_MATHS = PAPER_MAP['Edexcel International Maths'];
/** Product's facts for M1: 8 questions, 1h30. */
const withCount = () =>
  IAL_MATHS.map((p) =>
    p.id === 'wme01' ? { ...p, questionCount: 8, seriesPattern: 'ial' as const } : p,
  );
const hideAllBut = (id: string) => IAL_MATHS.filter((p) => p.id !== id).map((p) => `maths:${p.id}`);
const day7 = addDays(TODAY, 7);
const redo = (over: Partial<RedoItem>): RedoItem => ({ ...Q6, ...over });

describe('worked example, ux.md §4.4 (with the 13 Dec budget ruling)', () => {
  it('Sun 13 Dec, 45 min: the redo (14), then a drill: half of M1 (45) does not fit in 31', () => {
    const plan = build({ redoItems: [Q6] });
    expect(plan).toMatchObject({ kind: 'study', noDates: false, totalMinutes: 34 });
    expect(plan.items).toMatchObject([
      { type: 'redo', redoItemId: Q6.id, minutes: 14 },
      { type: 'drill', paperId: 'wma13', topicId: CHAIN, minutes: 20 }, // "it leads Today"
    ]);
  });

  it('with nothing due, half of M1 (Q1–4) is the first item', () => {
    const plan = build({ papersFor: withCount });
    expect(plan.items).toMatchObject([
      { type: 'find_level', paperId: 'wme01', half: true, upToQuestion: 4, minutes: 45 },
    ]);
    const whole = build({ papersFor: withCount }, { minutes: 90 }).items[0];
    expect(whole).toMatchObject({ type: 'find_level', half: false, minutes: 90 });
    expect(whole).not.toHaveProperty('upToQuestion');
  });

  // Seven days later (day7 below): M1 logged 41/75 (Moments −9, didn't know) three days ago, P3 Q6 redone.
  const M = entry({
    id: 'M',
    paperId: 'wme01',
    kind: 'paper',
    series: '2024-01',
    earned: 41,
    available: 75,
    ts: at(3, day7),
    lostQuestions: [
      { id: 'M5', q: '5', lost: 9, outOf: 9, topicId: MOMENTS, reason: 'didnt_know' },
    ],
  });
  const later = { todayISO: day7, entries: [A, B, C, M], redoItems: redoFor(M, M1_EXAM) };

  it('day 7: a timed P3 is due (25 days out, last whole paper 17 days ago) and comes with the due redo', () => {
    for (const minutes of [30, 45, 90]) {
      const plan = build(later, { minutes });
      expect(plan.items).toMatchObject([
        { type: 'redo', paperId: 'wme01', minutes: 14 },
        { type: 'timed', paperId: 'wma13', minutes: 90, series: '2025-10' },
      ]);
    }
  });

  it('day 7, put off, 45 min: redo M1 Q5 and the chain-rule drill; a second does not fit', () => {
    const plan = build(later, { timedFrom: addDays(day7, 1) });
    expect(plan.items).toMatchObject([
      { type: 'redo', paperId: 'wme01', minutes: 14 },
      { type: 'drill', paperId: 'wma13', topicId: CHAIN },
    ]);
    expect(plan.totalMinutes).toBe(34);
  });

  it('day 7, put off, 60 min: a second drill fits (14 + 20 + 20)', () => {
    expect(brief(build(later, { minutes: 60, timedFrom: addDays(day7, 1) }))).toEqual([
      ['redo', 14],
      ['drill', 20],
      ['drill', 20],
    ]);
  });

  it('put off: offered again from the given day, in Today and in the exam rows', () => {
    const from = addDays(day7, 3);
    const p3 = (todayISO: string) =>
      buildExamRows(model({ ...later, todayISO }), { ...OPTS, timedFrom: from })[0].nextTimed;
    expect(p3(day7)).toBe(from);
    expect(build({ ...later, todayISO: from }, { timedFrom: from }).items).toContainEqual(
      expect.objectContaining({ type: 'timed' }),
    );
    // Mon–Fri, put off on Thursday 17 Dec: not Fri 18 or Mon 21, but Tue 22.
    expect(timedOfferAgain('2026-12-17', [0, 1, 2, 3, 4])).toBe('2026-12-22');
  });

  it('at most 2 redos come with a timed paper, however many are due', () => {
    const redoItems = ['a', 'b', 'c'].map((id) => redo({ id }));
    for (const minutes of [30, 90]) {
      const types = build({ ...later, redoItems }, { minutes }).items.map((i) => i.type);
      expect(types).toEqual(['redo', 'redo', 'timed']);
    }
  });

  it('a series with about 25 quick marks logged is not offered whole; one drill on it is fine', () => {
    const timedSeries = (available: number, kind: 'quick' | 'paper' = 'quick') => {
      const e = entry({ id: 'x', series: '2025-10', earned: 5, available, kind, ts: at(8, day7) });
      const plan = build({ ...later, entries: [...later.entries, e] });
      return plan.items.flatMap((i) => (i.type === 'timed' ? [i.series] : []))[0];
    };
    expect(timedSeries(12)).toBe('2025-10');
    expect(timedSeries(24)).toBe('2025-10');
    expect(timedSeries(25)).toBe('2025-06');
  });

  it('per-exam rows (§4.5)', () => {
    const rows = buildExamRows(model({ redoItems: redoFor(A, P3_EXAM) }), OPTS);
    expect(rows.map((r) => [r.paper.paper.short, r.daysUntil, r.findLevelFirst])).toEqual([
      ['P3', 32, false],
      ['M1', 38, true],
    ]);
    expect(rows[0]).toMatchObject({ redoCount: 3, nextTimed: '2026-12-17' }); // exam − 28
    expect(rows[0].paper).toMatchObject({ percent: 53, tried: 68 });
    expect(rows[1].nextTimed).toBeNull();
  });
});

describe('rules (§4.3)', () => {
  it('rest day: nothing', () => {
    expect(build({ redoItems: [Q6] }, { studyDays: [0, 1, 2, 3, 4] })).toMatchObject({
      kind: 'rest',
      items: [],
    });
  });

  it('day before an exam: at most 2 redos from that paper and a look over the list', () => {
    const examDates = [{ subjectId: 'maths', paperId: 'wma13', date: addDays(TODAY, 1) }];
    const other = redo({ id: 'm1', paperId: 'wme01' });
    const plan = build({ examDates, redoItems: [other, ...redoFor(A)] });
    expect(plan.kind).toBe('light');
    expect(plan.lightFor).toEqual(['maths:wma13']);
    expect(plan.items.map((i) => [i.type, i.paperId])).toEqual([
      ['redo', 'wma13'],
      ['redo', 'wma13'],
      ['review', 'wma13'],
    ]);
  });

  it('redos: nearest exam first, then oldest; 3 a day, 2 at 30 min; room kept for a drill', () => {
    const items = [
      redo({ id: 'm1', paperId: 'wme01', outOf: 2, dueDate: '2026-11-01' }),
      redo({ id: 'b', outOf: 2, dueDate: '2026-12-12' }),
      redo({ id: 'a', outOf: 2, dueDate: '2026-12-10' }),
      redo({ id: 'm2', paperId: 'wme01', outOf: 2, dueDate: '2026-12-01' }),
    ];
    const ids = (minutes: number) =>
      build({ redoItems: items }, { minutes }).items.map((i) =>
        i.type === 'redo' ? i.redoItemId : i.type,
      );
    expect(ids(45)).toEqual(['a', 'b', 'm1', 'drill']);
    expect(ids(30)).toEqual(['a', 'b', 'drill']);
    // 14 + 20 doesn't fit in 30, so the minutes go to the next redo instead.
    const big = items.map((i) => ({ ...i, outOf: 9 }));
    expect(brief(build({ redoItems: big }, { minutes: 30 }))).toEqual([
      ['redo', 14],
      ['redo', 14],
    ]);
  });

  it('only the first item may go over the budget; never empty, never more than 5', () => {
    expect(brief(build({ redoItems: [redo({ outOf: 60 })] }))).toEqual([['redo', 90]]);
    for (const minutes of [30, 45, 60, 90]) {
      const plan = build({ redoItems: redoFor(A, P3_EXAM) }, { minutes });
      expect(plan.totalMinutes).toBeLessThanOrEqual(minutes);
      expect(plan.items.length).toBeGreaterThan(0);
      expect(plan.items.length).toBeLessThanOrEqual(5);
    }
  });

  it('within 10 days: a timed paper for the nearest exam every 3rd study day', () => {
    const today = addDays(P3_EXAM, -9);
    const type = (daysSince: number) =>
      build(
        {
          todayISO: today,
          entries: [{ ...A, ts: at(daysSince, today) }],
          examDates: DATES.slice(0, 1),
        },
        { minutes: 90 },
      ).items[0].type;
    expect(type(2)).toBe('drill');
    expect(type(3)).toBe('timed');
  });

  it('no timed paper on the day of, or the day before, any exam', () => {
    const types = (m1In: number) =>
      build({
        todayISO: day7,
        examDates: [DATES[0], { ...DATES[1], date: addDays(day7, m1In) }],
      }).items.map((i) => i.type);
    expect(types(2)).toEqual(['timed']);
    expect(types(1)).toEqual(['review']);
    expect(types(0)).toEqual(['drill', 'drill']);
  });

  it('exam morning: nothing from papers without a date', () => {
    const plan = build({
      examDates: [{ subjectId: 'maths', paperId: 'wma13', date: TODAY }],
      redoItems: [Q6, redo({ id: 'm1', paperId: 'wme01' })],
    });
    expect(plan.items).toEqual([]);
  });

  it('a shorter timed paper: redos first, still inside the budget', () => {
    const papersFor = () => IAL_MATHS.map((p) => ({ ...p, durationMins: 75 }));
    const over = { todayISO: day7, papersFor, redoItems: [Q6] };
    expect(brief(build(over, { minutes: 90 }))).toEqual([
      ['redo', 14],
      ['timed', 75],
    ]);
  });

  it('two timing notes in 21 days → a timing drill, until something is logged on that paper', () => {
    const timeRow = (q: string) => ({ id: q, q, lost: 4, outOf: 8, reason: 'time' as const });
    const e = { ...A, lostQuestions: [timeRow('8'), timeRow('9')] };
    const over = { entries: [e], examDates: DATES.slice(0, 1) };
    expect(build(over).items[0]).toMatchObject({ type: 'timing', paperId: 'wma13', minutes: 25 });
    expect(build({ ...over, entries: [e, B] }).items[0].type).toBe('drill');
    expect(build({ ...over, entries: [{ ...e, ts: at(22) }] }).items[0].type).toBe('drill');
  });

  it("drills: max 2 per paper, yesterday's topic skipped, a topic never twice", () => {
    const one = { examDates: DATES.slice(0, 1), hiddenPaperIds: hideAllBut('wma13') };
    expect(brief(build(one, { minutes: 90 }))).toEqual([
      ['drill', 20],
      ['drill', 20],
    ]);
    const next = build(one, { yesterdayTopicIds: [CHAIN] });
    expect(next.items.some((i) => i.type === 'drill' && i.topicId === CHAIN)).toBe(false);
    const ranked = rankDrills(model()).map((d) => d.topicId);
    expect(new Set(ranked).size).toBe(ranked.length);
  });

  it('hidden and already-sat papers never appear', () => {
    const past = [{ subjectId: 'maths', paperId: 'wma13', date: addDays(TODAY, -1) }];
    const plan = build({ redoItems: [Q6], examDates: past }, { minutes: 90 });
    expect(plan.items.length).toBeGreaterThan(0);
    expect(plan.items.some((i) => ['wma13', 'wma14'].includes(i.paperId))).toBe(false);
    expect(plan.noDates).toBe(true);
    expect(build({ redoItems: [Q6], hiddenPaperIds: hideAllBut('wme01') }).items).toMatchObject([
      { type: 'find_level', paperId: 'wme01' },
    ]);
  });

  it('is deterministic, and keeps items already done at the top', () => {
    const input = { redoItems: redoFor(A, P3_EXAM) };
    const first = build(input);
    expect(build(input)).toEqual(first);
    const done = [first.items[first.items.length - 1]];
    const again = build(input, { done });
    expect(again.items[0]).toBe(done[0]);
    expect(again.totalMinutes).toBeLessThanOrEqual(45);
  });

  it('works for "Whole subject" and with nothing logged or dated', () => {
    const plan = build({
      subjects: [{ id: 'g', name: 'AQA Physics', examLevel: 'GCSE' }],
      topics: ['Energy', 'Waves', 'Forces'].map((name) => ({
        id: name,
        subjectId: 'g',
        name,
        createdAt: 0,
        updatedAt: 0,
      })),
      entries: [],
      examDates: [],
    });
    expect(plan.noDates).toBe(true);
    expect(plan.items.map((i) => [i.type, i.paperId])).toEqual([
      ['drill', 'all'],
      ['drill', 'all'],
    ]);
    expect(build({ subjects: [], topics: [], entries: [] })).toMatchObject({
      items: [],
      noDates: false,
    });
  });
});
