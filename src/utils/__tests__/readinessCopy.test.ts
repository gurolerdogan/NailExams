/* 2.0 R5: display names, copy variants (R2), hidden papers leave reminder dates. */
import { boardShort, isInternationalSubject, subjectDisplayName } from '../subjectDisplay';
import { visibleExamDates } from '../examDates';
import { EXAM_DATES_COPY, READY_COPY, durationLabel } from '../../constants/readinessCopy';
import { getPapers, paperShortLabel, WHOLE_SUBJECT_PAPER, type Paper } from '../../data/paperMap';
import { lastExamISO } from '../../services/notifications/reminderSchedule';
import { ALEVEL_SUBJECT_GROUPS, GCSE_SUBJECT_GROUPS } from '../../data/gcseTopicCatalog';
import type { ExamDate, Subject } from '../../types/models';

describe('subject display names', () => {
  it('strips the board, Edexcel International before Edexcel', () => {
    expect(subjectDisplayName('AQA Chemistry')).toBe('Chemistry');
    expect(subjectDisplayName('Edexcel International Further Maths')).toBe('Further Maths');
    expect(subjectDisplayName('Edexcel Biology')).toBe('Biology');
    expect(boardShort('Edexcel International Physics')).toBe('Edexcel Intl');
    expect(boardShort('OCR Law')).toBe('OCR');
    expect(isInternationalSubject('Edexcel International Maths')).toBe(true);
    expect(isInternationalSubject('Edexcel Maths')).toBe(false);
  });

  it('legacy unbranded names stay as stored; Food Prep gets its short name', () => {
    expect(subjectDisplayName('Math')).toBe('Math');
    expect(boardShort('Math')).toBeNull();
    expect(subjectDisplayName('AQA Food Preparation and Nutrition')).toBe('Food Prep and Nutrition');
  });

  it('every pickable subject has a known board', () => {
    const all = [...GCSE_SUBJECT_GROUPS, ...ALEVEL_SUBJECT_GROUPS].flatMap((g) => g.subjects);
    expect(all.filter((s) => boardShort(s) == null)).toEqual([]);
  });
});

describe('R2 copy', () => {
  it('next exam: in N days / tomorrow / today; fallback has no short label', () => {
    expect(READY_COPY.nextExam('Chemistry', 'P2', 23)).toBe('Next exam: Chemistry P2 in 23 days');
    expect(READY_COPY.nextExam('Chemistry', 'P2', 1)).toBe('Next exam: Chemistry P2 tomorrow');
    expect(READY_COPY.nextExam('Chemistry', 'P2', 0)).toBe("Chemistry P2 is today. You've got this.");
    expect(READY_COPY.nextExam('Biology', paperShortLabel(WHOLE_SUBJECT_PAPER), 5)).toBe('Next exam: Biology in 5 days');
  });

  it('rhythm with and without a plan; revise weakest line 2', () => {
    expect(READY_COPY.rhythm(2, 5)).toBe('2/5 days this week');
    expect(READY_COPY.rhythm(2, null)).toBe('2 days this week');
    expect(READY_COPY.reviseWeakestLine2('Chemistry', 'P2', 41)).toBe('Chemistry · P2 · 41% ready');
    expect(READY_COPY.reviseWeakestLine2('Biology', null, 41)).toBe('Biology · 41% ready');
  });

  it('durations and exam-date rows', () => {
    expect([90, 120, 45, 105].map(durationLabel)).toEqual(['1h 30m', '2h', '45m', '1h 45m']);
    expect(EXAM_DATES_COPY.rowSet('15 Jun', 23)).toBe('15 Jun · 23d');
    expect(EXAM_DATES_COPY.rowSet('14 Nov', -3)).toBe('14 Nov · done');
  });
});

describe('visibleExamDates (reminders ignore hidden papers)', () => {
  const MAP: Record<string, Paper[]> = {
    M: [
      { id: 'u1', name: 'U1', short: 'U1', topics: ['a'] },
      { id: 'u2', name: 'U2', short: 'U2', topics: ['b'] },
    ],
  };
  const papersFor = (s: Pick<Subject, 'name' | 'examLevel'>) => getPapers(s.name, s.examLevel, MAP);
  const m: Subject = { id: 'm', name: 'M', examLevel: 'A_LEVEL', createdAt: 0, updatedAt: 0 };
  const dates: ExamDate[] = [
    { subjectId: 'm', paperId: 'u1', date: '2027-01-10' },
    { subjectId: 'm', paperId: 'u2', date: '2027-06-10' },
  ];

  it('nothing hidden → input unchanged (1.x behaviour)', () => {
    expect(visibleExamDates({ subjects: [m], examDates: dates, papersFor })).toBe(dates);
    expect(visibleExamDates({ subjects: [m], examDates: undefined, hiddenPaperIds: ['m:u2'], papersFor })).toBeUndefined();
  });

  it('a hidden last unit no longer keeps reminders running', () => {
    expect(lastExamISO(dates)).toBe('2027-06-10');
    const visible = visibleExamDates({ subjects: [m], examDates: dates, hiddenPaperIds: ['m:u2'], papersFor });
    expect(lastExamISO(visible)).toBe('2027-01-10');
  });

  it('old subject-wide date still counts for visible papers', () => {
    const visible = visibleExamDates({
      subjects: [m], examDates: [{ subjectId: 'm', date: '2027-05-01' }], hiddenPaperIds: ['m:u1'], papersFor,
    });
    expect(visible).toEqual([{ subjectId: 'm', paperId: 'u2', date: '2027-05-01' }]);
  });
});
