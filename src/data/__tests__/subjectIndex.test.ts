/* R11 — subject-first index over the catalogue. */
import { ALEVEL_SUBJECT_GROUPS, GCSE_SUBJECT_GROUPS } from '../gcseTopicCatalog';
import {
  buildSubjectIndex,
  defaultBoardFor,
  DEFAULT_BOARD,
  getSubjectIndex,
  isInternationalOnly,
  parseCatalogName,
  POPULAR_SUBJECTS,
  searchSubjects,
  matchesQuery,
} from '../subjectIndex';

const levels = [
  { level: 'GCSE' as const, groups: GCSE_SUBJECT_GROUPS },
  { level: 'A_LEVEL' as const, groups: ALEVEL_SUBJECT_GROUPS },
];

describe.each(levels)('$level index', ({ level, groups }) => {
  const index = getSubjectIndex(level);
  const catalogNames = index.flatMap((e) => e.boards.map((b) => b.catalogName));

  it('every catalogue subject appears exactly once', () => {
    const pickable = groups.flatMap((g) => g.subjects);
    expect([...catalogNames].sort()).toEqual([...pickable].sort());
    expect(new Set(catalogNames).size).toBe(catalogNames.length);
  });

  it('every display subject is listed once, A–Z, with boards in sheet order', () => {
    const names = index.map((e) => e.subject);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en-GB')));
    for (const e of index) {
      expect(e.boards.length).toBeGreaterThan(0);
      expect(e.subject).not.toMatch(/^(AQA|Edexcel|OCR)\b/);
    }
  });

  it('every default board exists for its subject', () => {
    const bySubject = new Map(index.map((e) => [e.subject, e]));
    for (const [subject, board] of Object.entries(DEFAULT_BOARD[level])) {
      const entry = bySubject.get(subject);
      expect({ subject, found: !!entry }).toEqual({ subject, found: true });
      expect({ subject, has: entry!.boards.some((b) => b.board === board) }).toEqual({
        subject,
        has: true,
      });
      expect(board).not.toBe('Edexcel International');
    }
  });

  it('every UK subject with 2+ boards has a default in the table', () => {
    const missing = index
      .filter((e) => e.boards.filter((b) => b.board !== 'Edexcel International').length >= 2)
      .filter((e) => !DEFAULT_BOARD[level][e.subject])
      .map((e) => e.subject);
    expect(missing).toEqual([]);
  });

  it('the Popular six exist', () => {
    const names = new Set(index.map((e) => e.subject));
    expect(POPULAR_SUBJECTS[level]).toHaveLength(6);
    expect(POPULAR_SUBJECTS[level].filter((s) => !names.has(s))).toEqual([]);
  });

  it('the only IAL-only subject is Accounting (A-Level, once IAL lands)', () => {
    const ialOnly = index.filter(isInternationalOnly).map((e) => e.subject);
    expect(ialOnly.filter((s) => s !== 'Accounting')).toEqual([]);
  });
});

describe('GCSE naming quirks', () => {
  const gcse = getSubjectIndex('GCSE');
  it('"Edexcel Math" is Maths, Drama is Drama', () => {
    const maths = gcse.find((e) => e.subject === 'Maths')!;
    expect(maths.boards.map((b) => b.catalogName)).toEqual([
      'AQA Maths',
      'Edexcel Math',
      'OCR Maths',
    ]);
    expect(gcse.find((e) => e.subject === 'Drama')!.boards.map((b) => b.board)).toEqual([
      'AQA',
      'Edexcel',
    ]);
    expect(gcse.find((e) => e.subject === 'Math')).toBeUndefined();
  });
});

describe('IAL group parsing (fixture; holds before and after the IAL catalogue commit)', () => {
  const fixture = [
    { provider: 'AQA', subjects: ['AQA Maths', 'AQA Biology', 'AQA Law'] },
    { provider: 'Edexcel', subjects: ['Edexcel Maths', 'Edexcel Biology'] },
    { provider: 'OCR', subjects: ['OCR Maths'] },
    {
      provider: 'Pearson Edexcel International',
      subjects: [
        'Edexcel International Maths',
        'Edexcel International Further Maths',
        'Edexcel International Biology',
        'Edexcel International Accounting',
      ],
    },
    { provider: 'Legacy', subjects: ['Physics', 'Math'] },
  ];
  const index = buildSubjectIndex('A_LEVEL', fixture);
  const by = (s: string) => index.find((e) => e.subject === s)!;

  it('parses "Edexcel International" before "Edexcel"', () => {
    expect(parseCatalogName('Edexcel International Maths')).toEqual({
      board: 'Edexcel International',
      subject: 'Maths',
    });
    expect(parseCatalogName('Edexcel Maths')).toEqual({ board: 'Edexcel', subject: 'Maths' });
    expect(by('Maths').boards).toEqual([
      { board: 'AQA', catalogName: 'AQA Maths' },
      { board: 'Edexcel', catalogName: 'Edexcel Maths' },
      { board: 'OCR', catalogName: 'OCR Maths' },
      { board: 'Edexcel International', catalogName: 'Edexcel International Maths' },
    ]);
  });

  it('hides unbranded legacy keys', () => {
    expect(index.map((e) => e.subject)).toEqual([
      'Accounting',
      'Biology',
      'Further Maths',
      'Law',
      'Maths',
    ]);
  });

  it('Accounting is IAL-only with no "Not sure yet" default; IAL is never a default', () => {
    expect(isInternationalOnly(by('Accounting'))).toBe(true);
    expect(defaultBoardFor(by('Accounting'))).toBeNull();
    expect(defaultBoardFor(by('Maths'))?.board).toBe('Edexcel');
    // Further Maths has only IAL here: still no default → sheet without "Not sure yet".
    expect(defaultBoardFor(by('Further Maths'))).toBeNull();
  });

  it('"ial" / "international" search finds subjects with an IAL board', () => {
    const hits = index.filter((e) => matchesQuery(e, 'ial')).map((e) => e.subject);
    expect(hits).toEqual(['Accounting', 'Biology', 'Further Maths', 'Maths']);
    expect(index.filter((e) => matchesQuery(e, 'Internat')).map((e) => e.subject)).toEqual(hits);
  });
});

describe('search', () => {
  const g = (q: string) => searchSubjects('GCSE', q).map((e) => e.subject);
  const a = (q: string) => searchSubjects('A_LEVEL', q).map((e) => e.subject);

  it('matches the start of any word, case-insensitively', () => {
    expect(g('lit')).toEqual(['English Literature']);
    expect(g('ENGLISH L')).toEqual(['English Language', 'English Literature']);
    expect(g('')).toHaveLength(getSubjectIndex('GCSE').length);
  });

  it('aliases', () => {
    expect(a('math')).toEqual(['Further Maths', 'Maths']);
    expect(g('comp sci')).toEqual(['Computer Science']);
    expect(g('cs')).toEqual(['Computer Science']);
    expect(g('pe')).toEqual(['Physical Education']);
    expect(g('rs')).toEqual(['Religious Studies']);
    expect(g('d&t')).toEqual(['Design and Technology']);
    expect(g('trilogy')).toEqual(['Combined Science']);
    expect(a('government')).toEqual(['Politics']);
    expect(g('stats')).toEqual(['Statistics']);
    expect(g('cooking')).toEqual(['Food Preparation and Nutrition']);
    expect(a('drama')).toEqual(['Drama and Theatre']);
    expect(a('combined')).toEqual([]); // GCSE-only subject
  });

  it('nothing for unknown subjects', () => {
    expect(g('astrophysics')).toEqual([]);
  });
});

describe('real A-Level catalogue with IAL (R0)', () => {
  const al = getSubjectIndex('A_LEVEL');
  const ialSubjects = al.filter((e) => e.boards.some((b) => b.board === 'Edexcel International'));

  it('the 10 IAL subjects carry an Edexcel International board, listed last', () => {
    expect(ialSubjects.map((e) => e.subject)).toEqual([
      'Accounting',
      'Biology',
      'Business',
      'Chemistry',
      'Computer Science',
      'Economics',
      'Further Maths',
      'Maths',
      'Physics',
      'Psychology',
    ]);
    for (const e of ialSubjects)
      expect(e.boards[e.boards.length - 1].board).toBe('Edexcel International');
    expect(al.find((e) => e.subject === 'Maths')!.boards.map((b) => b.board)).toEqual([
      'AQA',
      'Edexcel',
      'OCR',
      'Edexcel International',
    ]);
  });

  it('Accounting is the only IAL-only subject; search "ial" finds all 10', () => {
    expect(al.filter(isInternationalOnly).map((e) => e.subject)).toEqual(['Accounting']);
    expect(searchSubjects('A_LEVEL', 'ial').map((e) => e.subject)).toEqual(
      ialSubjects.map((e) => e.subject),
    );
  });
});
