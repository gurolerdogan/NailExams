/* 2.0 R5: display names, copy variants (R2), hidden papers leave reminder dates. */
import { boardShort, isInternationalSubject, subjectDisplayName } from '../subjectDisplay';
import { examDatesForEndOfExams } from '../examDates';
import { EXAM_DATES_COPY, READY_COPY, durationLabel } from '../../constants/readinessCopy';
import { getPapers, paperShortLabel, WHOLE_SUBJECT_PAPER, type Paper } from '../../data/paperMap';
import { lastExamISO, remindersAreOver } from '../../services/notifications/reminderSchedule';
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
    expect(subjectDisplayName('AQA Food Preparation and Nutrition')).toBe(
      'Food Prep and Nutrition',
    );
  });

  it('every pickable subject has a known board', () => {
    const all = [...GCSE_SUBJECT_GROUPS, ...ALEVEL_SUBJECT_GROUPS].flatMap((g) => g.subjects);
    expect(all.filter((s) => boardShort(s) == null)).toEqual([]);
  });
});

describe('R2 copy', () => {
  it('hero with a %: in N days / tomorrow / today; fallback has no short label, no date says nothing', () => {
    expect(READY_COPY.heroReady('Chemistry', 'P2', 23)).toBe('ready for Chemistry P2, in 23 days');
    expect(READY_COPY.heroReady('Chemistry', 'P2', 1)).toBe('ready for Chemistry P2, tomorrow');
    expect(READY_COPY.heroReady('Chemistry', 'P2', 0)).toBe(
      "ready for Chemistry P2. It's today, you've got this.",
    );
    expect(READY_COPY.heroReady('Biology', paperShortLabel(WHOLE_SUBJECT_PAPER), 5)).toBe(
      'ready for Biology, in 5 days',
    );
    expect(READY_COPY.heroReady('Biology', null, null)).toBe('ready for Biology');
  });

  it('hero with no % yet: marks to go, then the exam', () => {
    expect(READY_COPY.heroMarks(1)).toBe('1 more mark');
    expect(READY_COPY.heroMarks(20)).toBe('20 more marks');
    expect(READY_COPY.heroToSee('Maths', 'P1', 26)).toBe(
      'of Maths P1 to see how ready you are. Exam in 26 days.',
    );
    expect(READY_COPY.heroToSee('Maths', 'P1', null)).toBe('of Maths P1 to see how ready you are.');
  });

  it('marks banked this week; a new week is kind, never a zero', () => {
    expect(READY_COPY.banked(214)).toBe('214 marks banked this week');
    expect(READY_COPY.banked(1)).toBe('1 mark banked this week');
    expect(READY_COPY.banked(0)).toBe("New week. Log some marks when you're ready.");
  });

  it('durations and exam-date rows', () => {
    expect([90, 120, 45, 105].map(durationLabel)).toEqual(['1h 30m', '2h', '45m', '1h 45m']);
    expect(EXAM_DATES_COPY.rowSet('15 Jun', 23)).toBe('15 Jun · 23d');
    expect(EXAM_DATES_COPY.rowSet('14 Nov', -3)).toBe('14 Nov · done');
  });
});

describe('examDatesForEndOfExams (R6-5: over only when every visible paper is dated and past)', () => {
  const MAP: Record<string, Paper[]> = {
    M: [
      { id: 'u1', name: 'U1', short: 'U1', topics: ['a'] },
      { id: 'u2', name: 'U2', short: 'U2', topics: ['b'] },
    ],
  };
  const papersFor = (s: Pick<Subject, 'name' | 'examLevel'>) => getPapers(s.name, s.examLevel, MAP);
  const m: Subject = { id: 'm', name: 'M', examLevel: 'A_LEVEL', createdAt: 0, updatedAt: 0 };
  const g: Subject = {
    id: 'g',
    name: 'AQA Biology',
    examLevel: 'GCSE',
    createdAt: 0,
    updatedAt: 0,
  };
  const dates: ExamDate[] = [
    { subjectId: 'm', paperId: 'u1', date: '2027-01-10' },
    { subjectId: 'm', paperId: 'u2', date: '2027-06-10' },
  ];
  const after = (iso: string) => new Date(`${iso}T12:00:00`);

  it('all papers dated → the latest one ends reminders', () => {
    const d = examDatesForEndOfExams({ subjects: [m], examDates: dates, papersFor });
    expect(lastExamISO(d)).toBe('2027-06-10');
    expect(remindersAreOver(d, after('2027-02-01'))).toBe(false);
    expect(remindersAreOver(d, after('2027-06-10'))).toBe(true);
  });

  it('a paper without a date → never over (January units only)', () => {
    const d = examDatesForEndOfExams({ subjects: [m], examDates: dates.slice(0, 1), papersFor });
    expect(d).toEqual([]);
    expect(remindersAreOver(d, after('2027-03-01'))).toBe(false);
  });

  it('a subject without any date keeps it open too (1.x partial dates)', () => {
    const d = examDatesForEndOfExams({ subjects: [m, g], examDates: dates, papersFor });
    expect(d).toEqual([]);
  });

  it('a hidden last unit no longer keeps reminders running', () => {
    const d = examDatesForEndOfExams({
      subjects: [m],
      examDates: dates,
      hiddenPaperIds: ['m:u2'],
      papersFor,
    });
    expect(lastExamISO(d)).toBe('2027-01-10');
  });

  it('old subject-wide date covers every paper; undefined → []', () => {
    expect(
      examDatesForEndOfExams({
        subjects: [m],
        examDates: [{ subjectId: 'm', date: '2027-05-01' }],
        papersFor,
      }),
    ).toEqual([
      { subjectId: 'm', paperId: 'u1', date: '2027-05-01' },
      { subjectId: 'm', paperId: 'u2', date: '2027-05-01' },
    ]);
    expect(examDatesForEndOfExams({ subjects: [m], examDates: undefined, papersFor })).toEqual([]);
  });
});
