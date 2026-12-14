/* R11 — subject picker selection logic, Edit-subjects save diff and plan surgery. */
// subjectPicks reads the caps from PlusContext, which pulls in RevenueCat's native module.
import type { Subject } from '../../../types/models';
import type { WeeklyPlan, PlanConfig } from '../../../types/plan';
import { getSubjectIndex, defaultBoardFor } from '../../../data/subjectIndex';
import {
  capFor,
  cleanProfileForDiff,
  chipA11yLabel,
  chipParts,
  diffSubjects,
  dropSubjectsFromConfig,
  dropSubjectsFromPlan,
  hitsWarning,
  makePick,
  picksFromSubjects,
  planHasSubject,
  removeConfirmCopy,
  removePick,
  switchConfirmCopy,
  upsertPick,
} from '../subjectPicks';

// Hoisted by babel-jest; written after the imports for import/first.
jest.mock('../../../services/purchases/purchasesService', () => ({}));

const entry = (level: 'GCSE' | 'A_LEVEL', subject: string) =>
  getSubjectIndex(level).find((e) => e.subject === subject)!;
const opt = (level: 'GCSE' | 'A_LEVEL', subject: string, board: string) =>
  entry(level, subject).boards.find((b) => b.board === board)!;

const subj = (id: string, name: string, extra: Partial<Subject> = {}): Subject => ({
  id,
  name,
  examLevel: 'A_LEVEL',
  createdAt: 1,
  updatedAt: 1,
  ...extra,
});

describe('picks', () => {
  it('"Not sure yet" uses the default board and is flagged', () => {
    const maths = entry('GCSE', 'Maths');
    const p = makePick(maths, defaultBoardFor(maths)!, true);
    expect(p).toEqual({
      subject: 'Maths',
      board: 'Edexcel',
      catalogName: 'Edexcel Math',
      notSure: true,
    });
    expect(chipParts(p)).toEqual({ subject: 'Maths', board: 'Edexcel · to confirm' });
    expect(chipA11yLabel(p)).toBe('Maths, Edexcel, board to confirm. Double tap to change board.');
  });

  it('changing the board replaces in place (keeps colour index); remove drops it', () => {
    const a = makePick(entry('A_LEVEL', 'Maths'), opt('A_LEVEL', 'Maths', 'AQA'), false);
    const b = makePick(entry('A_LEVEL', 'Biology'), opt('A_LEVEL', 'Biology', 'OCR'), false);
    let picks = upsertPick(upsertPick([], a), b);
    picks = upsertPick(
      picks,
      makePick(entry('A_LEVEL', 'Maths'), opt('A_LEVEL', 'Maths', 'OCR'), false),
    );
    expect(picks.map((p) => p.catalogName)).toEqual(['OCR Maths', 'OCR Biology']);
    expect(chipParts(picks[0])).toEqual({ subject: 'Maths', board: 'OCR' });
    expect(removePick(picks, 'Maths').map((p) => p.subject)).toEqual(['Biology']);
  });

  it('stored subjects round-trip to picks; legacy names stay removable', () => {
    const picks = picksFromSubjects('A_LEVEL', [
      subj('1', 'AQA Maths', { boardUnconfirmed: true }),
      subj('2', 'Physics'),
    ]);
    expect(picks).toEqual([
      { subject: 'Maths', board: 'AQA', catalogName: 'AQA Maths', notSure: true },
      { subject: 'Physics', board: null, catalogName: 'Physics', notSure: false },
    ]);
  });

  it('caps unchanged: GCSE 15 warn on the 12th, A-Level 5', () => {
    expect(capFor('GCSE')).toBe(15);
    expect(capFor('A_LEVEL')).toBe(5);
    expect(hitsWarning('GCSE', 11)).toBe(true);
    expect(hitsWarning('GCSE', 12)).toBe(false);
    expect(hitsWarning('A_LEVEL', 4)).toBe(false);
  });
});

describe('Edit subjects save diff', () => {
  let n = 0;
  const newId = () => `new${++n}`;
  beforeEach(() => {
    n = 0;
  });

  it('confirming the default board keeps the id and clears the flag', () => {
    const original = [subj('1', 'AQA Maths', { boardUnconfirmed: true })];
    const picks = [
      { subject: 'Maths', board: 'AQA' as const, catalogName: 'AQA Maths', notSure: false },
    ];
    const d = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 5, newId });
    expect(d.next).toEqual([
      { id: '1', name: 'AQA Maths', examLevel: 'A_LEVEL', createdAt: 1, updatedAt: 5 },
    ]);
    expect(d.added).toEqual([]);
    expect(d.switches).toEqual([]);
    expect(d.removed).toEqual([]);
  });

  it('a different board is a switch (remove + add, new id)', () => {
    const original = [subj('1', 'AQA Maths'), subj('2', 'AQA Biology')];
    const picks = picksFromSubjects('A_LEVEL', original);
    const next = upsertPick(
      picks,
      makePick(entry('A_LEVEL', 'Maths'), opt('A_LEVEL', 'Maths', 'OCR'), false),
    );
    const d = diffSubjects({ level: 'A_LEVEL', original, picks: next, ts: 5, newId });
    expect(d.next.map((s) => [s.id, s.name])).toEqual([
      ['new1', 'OCR Maths'],
      ['2', 'AQA Biology'],
    ]);
    expect(d.removed).toEqual([]);
    expect(d.switches).toHaveLength(1);
    expect(d.switches[0]).toMatchObject({ subject: 'Maths', fromBoard: 'AQA', toBoard: 'OCR' });
    expect(d.switches[0].from.id).toBe('1');
    expect(d.switches[0].to.id).toBe('new1');
  });

  it('plain removal and add are not switches; "Not sure yet" adds carry the flag', () => {
    const original = [subj('1', 'AQA Maths'), subj('2', 'Physics')];
    const bio = entry('A_LEVEL', 'Biology');
    const picks = [
      ...picksFromSubjects('A_LEVEL', [original[0]]),
      makePick(bio, defaultBoardFor(bio)!, true),
    ];
    const d = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 5, newId });
    expect(d.removed.map((s) => s.id)).toEqual(['2']);
    expect(d.switches).toEqual([]);
    expect(d.added).toEqual([
      {
        id: 'new1',
        name: 'AQA Biology',
        examLevel: 'A_LEVEL',
        createdAt: 5,
        updatedAt: 5,
        boardUnconfirmed: true,
      },
    ]);
  });
});

describe('board switch in an active plan', () => {
  const plan: WeeklyPlan = {
    id: 'p',
    planStart: '2026-12-01',
    weekStart: '2026-12-01',
    durationDays: 30,
    subjectIds: ['1', '2'],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    sessionsPerDay: 2,
    sessions: [
      {
        id: 'a',
        date: '2026-12-01',
        subjectId: '1',
        topicId: 't1',
        title: 'x',
        status: 'DONE',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'b',
        date: '2026-12-03',
        subjectId: '1',
        topicId: 't2',
        title: 'x',
        status: 'PLANNED',
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'c',
        date: '2026-12-03',
        subjectId: '2',
        topicId: 't3',
        title: 'x',
        status: 'PLANNED',
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    createdAt: 1,
    updatedAt: 1,
  };

  it('drops the old subject future PLANNED sessions and its subjectId, keeps history (R6-3)', () => {
    expect(planHasSubject(plan, '1')).toBe(true);
    const next = dropSubjectsFromPlan(plan, ['1'], 9, '2026-12-02');
    expect(next.sessions.map((s) => s.id)).toEqual(['a', 'c']);
    expect(next.subjectIds).toEqual(['2']);
    expect(next.updatedAt).toBe(9);
    const config: PlanConfig = {
      durationDays: 30,
      subjectIds: ['1', '2'],
      topicsPerDay: 2,
      topicOrder: 'round-robin',
      studyDays: [0],
    };
    expect(dropSubjectsFromConfig(config, ['1']).subjectIds).toEqual(['2']);
  });

  it('confirm copy follows the spec', () => {
    const sw = {
      subject: 'Maths',
      from: subj('1', 'AQA Maths'),
      to: subj('n', 'Edexcel International Maths'),
      fromBoard: 'AQA' as const,
      toBoard: 'Edexcel International' as const,
    };
    expect(switchConfirmCopy(sw, { hasMarks: true, hasRatings: true })).toEqual({
      title: 'Switch Maths to Pearson Edexcel International?',
      body: [
        "The marks and redo questions you've logged for Maths will be deleted, because the papers are different. You can't undo this.",
        'Its topics start again without your old ratings.',
        'Your other subjects stay as they are.',
      ].join('\n\n'),
      confirm: 'Switch board',
      cancel: 'Keep AQA',
    });
    // Only old ratings: says nothing about marks.
    expect(switchConfirmCopy(sw, { hasMarks: false, hasRatings: true }).body).not.toMatch(
      /marks|undo/,
    );
  });

  it('removing a subject with logged marks says they are deleted for good', () => {
    const one = removeConfirmCopy(['Maths'], { hasMarks: true, hasRatings: true });
    expect(one.title).toBe('Remove Maths?');
    expect(one.body).toMatch(/for Maths will be deleted. You can't undo this/);
    const two = removeConfirmCopy(['Maths', 'Biology'], { hasMarks: false, hasRatings: true });
    expect(two.title).toBe('Remove 2 subjects?');
    expect(two.body).toBe("Your ratings and blurts for Maths and Biology won't show any more.");
  });
});

describe('cleanProfileForDiff (QA R6-7)', () => {
  const bio = subj('bio', 'AQA Biology');
  const ocrBio = subj('ocrbio', 'OCR Biology');
  const law = subj('law', 'AQA Law');

  it('removed subject: its dates and hidden papers go; others stay', () => {
    const r = cleanProfileForDiff(
      {
        examDates: [
          { subjectId: 'law', date: '2027-06-01' },
          { subjectId: 'chem', paperId: '7405-1', date: '2027-06-02' },
        ],
        hiddenPaperIds: ['law:7162-3', 'chem:7405-3'],
      },
      { removed: [law], switches: [] },
    );
    expect(r.examDates).toEqual([{ subjectId: 'chem', paperId: '7405-1', date: '2027-06-02' }]);
    expect(r.hiddenPaperIds).toEqual(['chem:7405-3']);
    expect(r.changed).toBe(true);
    expect(r.datesLost).toEqual([]);
  });

  it('switch: a subject-wide date carries to the new subject; per-paper dates are reported lost', () => {
    const sw = {
      subject: 'Biology',
      from: bio,
      to: ocrBio,
      fromBoard: 'AQA' as const,
      toBoard: 'OCR' as const,
    };
    const wide = cleanProfileForDiff(
      { examDates: [{ subjectId: 'bio', date: '2027-06-08' }] },
      { removed: [], switches: [sw] },
    );
    expect(wide.examDates).toEqual([{ subjectId: 'ocrbio', date: '2027-06-08' }]);
    expect(wide.datesLost).toEqual([]);
    const perPaper = cleanProfileForDiff(
      {
        examDates: [{ subjectId: 'bio', paperId: '7402-1', date: '2027-06-08' }],
        hiddenPaperIds: ['bio:7402-2'],
      },
      { removed: [], switches: [sw] },
    );
    expect(perPaper.examDates).toEqual([]);
    expect(perPaper.hiddenPaperIds).toEqual([]);
    expect(perPaper.datesLost).toEqual(['Biology']);
    expect(
      switchConfirmCopy(sw, { hasMarks: false, hasRatings: false, datesLost: true }).body,
    ).toMatch(/exam dates are cleared/);
  });

  it('nothing gone → unchanged', () => {
    const r = cleanProfileForDiff(
      { examDates: [{ subjectId: 'chem', date: '2027-06-02' }] },
      { removed: [], switches: [] },
    );
    expect(r.changed).toBe(false);
  });
});
