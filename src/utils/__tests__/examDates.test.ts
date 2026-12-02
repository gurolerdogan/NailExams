/* 2.0 per-paper exam dates (R3): old 1.x format read-compat, plan-generator adapter, edits. */
import {
  daysBetween,
  earliestUpcomingExamDates,
  getPaperDate,
  planExamDatesFromProfile,
  setPaperDate,
} from '../examDates';
import { getPapers, type Paper } from '../../data/paperMap';
import { generatePlan } from '../../services/plan/generateWeeklyPlan';
import type { ExamDate, Subject, Topic } from '../../types/models';
import type { PlanConfig } from '../../types/plan';

const TODAY = '2026-12-02';

const MAP: Record<string, Paper[]> = {
  Mapped: [
    { id: 'p1', name: 'Paper 1', short: 'P1', topics: ['x'] },
    { id: 'p2', name: 'Paper 2', short: 'P2', topics: ['y'] },
  ],
};
const papersFor = (s: Pick<Subject, 'name' | 'examLevel'>) => getPapers(s.name, s.examLevel, MAP);

const mapped: Subject = {
  id: 'm',
  name: 'Mapped',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};
const plain: Subject = {
  id: 'g',
  name: 'AQA Biology',
  examLevel: 'GCSE',
  createdAt: 0,
  updatedAt: 0,
};

describe('getPaperDate', () => {
  it('old format (no paperId) applies to every paper of the subject', () => {
    const old: ExamDate[] = [{ subjectId: 'm', date: '2027-05-20' }];
    expect(getPaperDate(old, 'm', 'p1')).toBe('2027-05-20');
    expect(getPaperDate(old, 'm', 'p2')).toBe('2027-05-20');
    expect(getPaperDate(old, 'm', 'all')).toBe('2027-05-20');
    expect(getPaperDate(old, 'other', 'p1')).toBeNull();
  });

  it("a paper's own date wins over the subject-wide one, whatever the order", () => {
    const d: ExamDate[] = [
      { subjectId: 'm', paperId: 'p2', date: '2027-01-10' },
      { subjectId: 'm', date: '2027-05-20' },
    ];
    expect(getPaperDate(d, 'm', 'p2')).toBe('2027-01-10');
    expect(getPaperDate(d, 'm', 'p1')).toBe('2027-05-20');
  });

  it("paperId 'all' is subject-wide too (survives a later mapping)", () => {
    expect(getPaperDate([{ subjectId: 'm', paperId: 'all', date: '2027-02-01' }], 'm', 'p1')).toBe(
      '2027-02-01',
    );
  });

  it('undefined / empty → null', () => {
    expect(getPaperDate(undefined, 'm', 'p1')).toBeNull();
    expect(getPaperDate([], 'm', 'p1')).toBeNull();
  });
});

describe('daysBetween', () => {
  it('whole calendar days, across the UK clock change', () => {
    expect(daysBetween(TODAY, TODAY)).toBe(0);
    expect(daysBetween(TODAY, '2026-12-25')).toBe(23);
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween(TODAY, '2026-12-01')).toBe(-1);
  });
});

describe('plan-generator adapter: earliest upcoming paper date per subject', () => {
  it('old data → exactly the old upcoming entries (behaviour unchanged)', () => {
    const old: ExamDate[] = [
      { subjectId: 'g', date: '2027-06-01' },
      { subjectId: 'm', date: '2027-05-20' },
      { subjectId: 'gone', date: '2027-05-01' }, // subject deleted: generator never used it
    ];
    expect(
      earliestUpcomingExamDates({
        subjects: [plain, mapped],
        examDates: old,
        todayISO: TODAY,
        papersFor,
      }),
    ).toEqual([
      { subjectId: 'g', date: '2027-06-01' },
      { subjectId: 'm', date: '2027-05-20' },
    ]);
  });

  it('per-paper dates → earliest upcoming; past papers ignored', () => {
    const d: ExamDate[] = [
      { subjectId: 'm', paperId: 'p1', date: '2026-11-30' }, // past
      { subjectId: 'm', paperId: 'p2', date: '2027-01-12' },
    ];
    expect(
      earliestUpcomingExamDates({ subjects: [mapped], examDates: d, todayISO: TODAY, papersFor }),
    ).toEqual([{ subjectId: 'm', date: '2027-01-12' }]);
  });

  it('a date today still counts as upcoming', () => {
    expect(
      earliestUpcomingExamDates({
        subjects: [plain],
        examDates: [{ subjectId: 'g', date: TODAY }],
        todayISO: TODAY,
        papersFor,
      }),
    ).toEqual([{ subjectId: 'g', date: TODAY }]);
  });

  it('a subject-wide date only counts for papers without their own date', () => {
    const d: ExamDate[] = [
      { subjectId: 'm', date: '2027-01-05' },
      { subjectId: 'm', paperId: 'p1', date: '2027-06-01' },
      { subjectId: 'm', paperId: 'p2', date: '2027-06-08' },
    ];
    expect(
      earliestUpcomingExamDates({ subjects: [mapped], examDates: d, todayISO: TODAY, papersFor }),
    ).toEqual([{ subjectId: 'm', date: '2027-06-01' }]);
  });

  it('hidden papers are left out; all papers hidden → no date', () => {
    const d: ExamDate[] = [
      { subjectId: 'm', paperId: 'p1', date: '2027-01-12' },
      { subjectId: 'm', paperId: 'p2', date: '2027-06-01' },
    ];
    expect(
      earliestUpcomingExamDates({
        subjects: [mapped],
        examDates: d,
        hiddenPaperIds: ['m:p1'],
        todayISO: TODAY,
        papersFor,
      }),
    ).toEqual([{ subjectId: 'm', date: '2027-06-01' }]);
    expect(
      earliestUpcomingExamDates({
        subjects: [mapped],
        examDates: d,
        hiddenPaperIds: ['m:p1', 'm:p2'],
        todayISO: TODAY,
        papersFor,
      }),
    ).toEqual([]);
  });

  it('profile helper: null profile → []', () => {
    expect(planExamDatesFromProfile([plain], null, new Date(2026, 11, 2))).toEqual([]);
    expect(
      planExamDatesFromProfile(
        [plain],
        { examDates: [{ subjectId: 'g', date: '2027-06-01' }] },
        new Date(2026, 11, 2),
      ),
    ).toEqual([{ subjectId: 'g', date: '2027-06-01' }]);
  });

  it('generatePlan output is identical for old data fed raw vs through the adapter', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 2, 10, 0, 0));
    try {
      const topics: Topic[] = Array.from({ length: 12 }, (_, i) => ({
        id: `t${i}`,
        subjectId: i % 2 ? 'g' : 'm',
        name: `topic ${i}`,
        confidence: (i % 6) as Topic['confidence'],
        lastPracticedAt: i % 6 ? Date.now() - i * 86400000 : undefined,
        createdAt: 0,
        updatedAt: 0,
      }));
      const config: PlanConfig = {
        durationDays: 30,
        subjectIds: ['m', 'g'],
        topicsPerDay: 2,
        topicOrder: 'round-robin',
        studyDays: [0, 1, 2, 3, 4],
      };
      // One exam in 'final' range (≤7 days), one past, as 1.x would have stored them.
      const old: ExamDate[] = [
        { subjectId: 'm', date: '2026-12-06' },
        { subjectId: 'g', date: '2026-11-01' },
      ];
      const strip = (p: ReturnType<typeof generatePlan>) =>
        p.sessions.map((s) => [s.date, s.topicId]);
      const raw = generatePlan({ subjects: [mapped, plain], topics, config, examDates: old });
      const adapted = generatePlan({
        subjects: [mapped, plain],
        topics,
        config,
        examDates: planExamDatesFromProfile(
          [mapped, plain],
          { examDates: old },
          new Date(),
          papersFor,
        ),
      });
      expect(strip(adapted)).toEqual(strip(raw));
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('setPaperDate', () => {
  it('unmapped subject keeps the 1.x subject-wide format', () => {
    const next = setPaperDate({
      examDates: [{ subjectId: 'm', date: '2027-01-01' }],
      subject: plain,
      paperId: 'all',
      date: '2027-06-01',
      papersFor,
    });
    expect(next).toEqual([
      { subjectId: 'm', date: '2027-01-01' },
      { subjectId: 'g', date: '2027-06-01' },
    ]);
    expect(
      setPaperDate({ examDates: next, subject: plain, paperId: 'all', date: null, papersFor }),
    ).toEqual([{ subjectId: 'm', date: '2027-01-01' }]);
  });

  it('editing one paper expands an old subject-wide date so the other papers keep it', () => {
    const next = setPaperDate({
      examDates: [{ subjectId: 'm', date: '2027-05-20' }],
      subject: mapped,
      paperId: 'p2',
      date: '2027-01-10',
      papersFor,
    });
    expect(next).toEqual([
      { subjectId: 'm', paperId: 'p1', date: '2027-05-20' },
      { subjectId: 'm', paperId: 'p2', date: '2027-01-10' },
    ]);
  });

  it('clearing a paper removes only that paper', () => {
    const next = setPaperDate({
      examDates: [
        { subjectId: 'm', paperId: 'p1', date: '2027-05-20' },
        { subjectId: 'm', paperId: 'p2', date: '2027-01-10' },
      ],
      subject: mapped,
      paperId: 'p1',
      date: null,
      papersFor,
    });
    expect(next).toEqual([{ subjectId: 'm', paperId: 'p2', date: '2027-01-10' }]);
  });
});
