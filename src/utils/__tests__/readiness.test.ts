/* 2.0 Exam Readiness (R3): readiness maths, fallback paper, synoptic 'ALL', multi-paper topics,
 * hidden papers, Revise weakest. Spec: org/specs/2.0-readiness.md. */
import {
  coverageOf,
  dateUrgency,
  hiddenTopicIds,
  nextExam,
  pickReviseWeakest,
  readinessBucket,
  readinessColor,
  readinessOf,
  sortWeakestFirst,
  subjectReadiness,
  toPercent,
  topicsForPaper,
  topicsForPlan,
  type PaperReadiness,
} from '../readiness';
import { getPapers, paperKey, WHOLE_SUBJECT_PAPER, type Paper } from '../../data/paperMap';
import type { Subject, Topic } from '../../types/models';

// Weights by name prefix so the maths is visible: "h…" heavy 3, "l…" light 1, anything else 2.
jest.mock('../catalog', () => ({
  getTopicWeight: (name: string) => (name.startsWith('h') ? 3 : name.startsWith('l') ? 1 : 2),
}));

const TODAY = '2026-12-02';

function topic(
  id: string,
  name: string,
  confidence: Topic['confidence'] = 0,
  subjectId = 's1',
  lastPracticedAt?: number,
): Topic {
  return { id, subjectId, name, confidence, lastPracticedAt, createdAt: 0, updatedAt: 0 };
}

const maths: Subject = {
  id: 's1',
  name: 'Test Maths',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};
const bio: Subject = {
  id: 's2',
  name: 'Test Biology',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};

// P1: a, hb · P2: hb, lc (hb is in both) · P3 synoptic.
const MAP: Record<string, Paper[]> = {
  'Test Maths': [
    { id: 'p1', name: 'Paper 1', short: 'P1', durationMins: 120, topics: ['a', 'hb'] },
    { id: 'p2', name: 'Paper 2', short: 'P2', topics: ['HB ', 'lc'] },
    { id: 'p3', name: 'Paper 3', short: 'P3', topics: 'ALL' },
  ],
};
const papersFor = (s: Pick<Subject, 'name' | 'examLevel'>) => getPapers(s.name, s.examLevel, MAP);

const mathsTopics = [
  topic('t1', 'a', 5),
  topic('t2', 'hb', 0),
  topic('t3', 'lc', 3),
  topic('t4', 'd', 1),
];

describe('readiness maths', () => {
  it('Σ(weight × confidence/5) / Σweight; never-checked-in counts as 0', () => {
    // a(2)×5/5 = 2 · hb(3)×0 = 0 · lc(1)×3/5 = 0.6  → 2.6 / 6
    expect(readinessOf([topic('1', 'a', 5), topic('2', 'hb', 0), topic('3', 'lc', 3)])).toBeCloseTo(
      2.6 / 6,
    );
  });

  it('undefined confidence = 0; empty list = 0; all 5s = 1', () => {
    expect(readinessOf([{ name: 'a', confidence: undefined }])).toBe(0);
    expect(readinessOf([])).toBe(0);
    expect(readinessOf([topic('1', 'a', 5), topic('2', 'hb', 5)])).toBe(1);
  });

  it('heavier topics move readiness more', () => {
    const heavyDone = readinessOf([topic('1', 'hx', 5), topic('2', 'lx', 0)]);
    const lightDone = readinessOf([topic('1', 'hx', 0), topic('2', 'lx', 5)]);
    expect(heavyDone).toBeCloseTo(0.75);
    expect(lightDone).toBeCloseTo(0.25);
  });

  it('coverage counts checked-in topics', () => {
    expect(coverageOf(mathsTopics)).toEqual({ checkedIn: 3, total: 4 });
  });

  it('percent is a clamped whole number', () => {
    expect(toPercent(2.6 / 6)).toBe(43);
    expect(toPercent(-1)).toBe(0);
    expect(toPercent(1.2)).toBe(100);
  });

  it('colour bands <20 <40 <60 <80 ≥80', () => {
    expect([0, 19, 20, 39, 40, 59, 60, 79, 80, 100].map(readinessColor)).toEqual([
      '#E24B4A',
      '#E24B4A',
      '#EF9F27',
      '#EF9F27',
      '#FAC775',
      '#FAC775',
      '#97C459',
      '#97C459',
      '#1D9E75',
      '#1D9E75',
    ]);
  });

  it('analytics bucket carries no content, only a band', () => {
    expect([0, 19, 20, 55, 79, 80, 100].map(readinessBucket)).toEqual([
      '0-19',
      '0-19',
      '20-39',
      '40-59',
      '60-79',
      '80-100',
      '80-100',
    ]);
  });
});

describe('papers', () => {
  it('unmapped subject and every GCSE subject → one "Whole subject" paper covering all topics', () => {
    expect(getPapers('Nope', 'A_LEVEL', MAP)).toEqual([WHOLE_SUBJECT_PAPER]);
    expect(getPapers('Test Maths', 'GCSE', MAP)).toEqual([WHOLE_SUBJECT_PAPER]);
    const rows = subjectReadiness({
      subject: bio,
      topics: [topic('b1', 'a', 5, 's2'), topic('b2', 'a2', 0, 's2')],
      todayISO: TODAY,
      papersFor,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].paper.id).toBe('all');
    expect(rows[0].total).toBe(2);
    expect(rows[0].percent).toBe(50);
    expect(rows[0].key).toBe('s2:all');
  });

  it('joins topics by name, ignoring case and surrounding spaces', () => {
    expect(topicsForPaper(MAP['Test Maths'][1], mathsTopics).map((t) => t.id)).toEqual([
      't2',
      't3',
    ]);
  });

  it("synoptic 'ALL' paper covers every topic of the subject, and only that subject", () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: [...mathsTopics, topic('x', 'a', 5, 's2')],
      todayISO: TODAY,
      papersFor,
    });
    expect(rows[2].topics.map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('a topic in several papers counts in each', () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: mathsTopics,
      todayISO: TODAY,
      papersFor,
    });
    expect(rows.map((r) => r.paper.id)).toEqual(['p1', 'p2', 'p3']);
    expect(rows[0].topics.map((t) => t.id)).toContain('t2');
    expect(rows[1].topics.map((t) => t.id)).toContain('t2');
    // P1: a(2)×1 + hb(3)×0 → 2/5 = 40% · P2: hb 0 + lc(1)×0.6 → 0.6/4 = 15%
    expect(rows[0].percent).toBe(40);
    expect(rows[1].percent).toBe(15);
    expect(rows[1].color).toBe('#E24B4A');
    expect(rows[0].checkedIn).toBe(1);
  });

  it('a mapped topic the student does not have is simply absent', () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: [topic('t1', 'a', 5)],
      todayISO: TODAY,
      papersFor,
    });
    expect(rows[1].total).toBe(0);
    expect(rows[1].percent).toBe(0);
  });

  it('dates and countdown per paper; old subject-wide date applies to every paper', () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: mathsTopics,
      todayISO: TODAY,
      papersFor,
      examDates: [
        { subjectId: 's1', date: '2027-06-01' },
        { subjectId: 's1', paperId: 'p2', date: '2026-12-25' },
      ],
    });
    expect(rows.map((r) => [r.date, r.daysUntil])).toEqual([
      ['2027-06-01', 181],
      ['2026-12-25', 23],
      ['2027-06-01', 181],
    ]);
  });

  it('no date → null, shown as "no date"', () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: mathsTopics,
      todayISO: TODAY,
      papersFor,
    });
    expect(rows.every((r) => r.date === null && r.daysUntil === null)).toBe(true);
  });
});

describe('weakest first', () => {
  it('not checked in → 1 → 5, then heavier, then least recently practised', () => {
    const sorted = sortWeakestFirst([
      topic('5', 'a', 5),
      topic('1', 'a', 1, 's1', 200),
      topic('0', 'a', 0),
      topic('1h', 'h', 1, 's1', 300),
      topic('1old', 'a', 1, 's1', 100),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['0', '1h', '1old', '1', '5']);
  });
});

function row(over: Partial<PaperReadiness> & { id: string }): PaperReadiness {
  const topics = over.topics ?? [topic(`${over.id}-t`, 'a', 0)];
  return {
    subjectId: 's1',
    paper: { id: over.id, name: over.id, short: over.id, topics: 'ALL' },
    key: `s1:${over.id}`,
    topics,
    readiness: 0,
    percent: 0,
    color: '',
    checkedIn: 0,
    total: topics.length,
    date: null,
    daysUntil: null,
    hidden: false,
    ...over,
  };
}

describe('pickReviseWeakest', () => {
  it('lowest readiness wins when dates are equal', () => {
    const pick = pickReviseWeakest([
      row({ id: 'a', readiness: 0.6 }),
      row({ id: 'b', readiness: 0.2 }),
    ]);
    expect(pick?.row.paper.id).toBe('b');
  });

  it('a near exam beats a weaker paper with no date', () => {
    const pick = pickReviseWeakest([
      row({ id: 'far', readiness: 0.2 }),
      row({ id: 'near', readiness: 0.7, daysUntil: 14, date: '2026-12-16' }),
    ]);
    expect(pick?.row.paper.id).toBe('near');
  });

  it('a much weaker paper beats a slightly nearer one', () => {
    const pick = pickReviseWeakest([
      row({ id: 'ok', readiness: 0.8, daysUntil: 20 }),
      row({ id: 'weak', readiness: 0.1, daysUntil: 30 }),
    ]);
    expect(pick?.row.paper.id).toBe('weak');
  });

  it('past dates count as no date', () => {
    expect(dateUrgency(-3)).toBe(dateUrgency(null));
    expect(dateUrgency(0)).toBe(1);
    expect(dateUrgency(14)).toBeCloseTo(0.5);
  });

  it('ties → nearer date', () => {
    const pick = pickReviseWeakest([
      row({ id: 'nodate', readiness: 0.5 }),
      row({ id: 'dated', readiness: 0.5, daysUntil: 200 }),
    ]);
    // 200 days ≈ 0.065 urgency < NO_DATE 0.15, so the undated one scores higher here.
    expect(pick?.row.paper.id).toBe('nodate');
    const tie = pickReviseWeakest([
      row({ id: 'x', readiness: 0.5, daysUntil: 10 }),
      row({ id: 'y', readiness: 0.5, daysUntil: 10 }),
    ]);
    expect(tie?.row.paper.id).toBe('x');
  });

  it('skips hidden and empty papers; null when nothing left', () => {
    expect(
      pickReviseWeakest([
        row({ id: 'h', readiness: 0, hidden: true }),
        row({ id: 'e', readiness: 0, topics: [] }),
      ]),
    ).toBeNull();
    expect(pickReviseWeakest([])).toBeNull();
  });

  it('everything at 100% still picks one ("Top up your weakest"), the nearest exam first', () => {
    const pick = pickReviseWeakest([
      row({ id: 'later', readiness: 1, daysUntil: 40 }),
      row({ id: 'sooner', readiness: 1, daysUntil: 5 }),
    ]);
    expect(pick?.row.paper.id).toBe('sooner');
  });

  it("returns the paper's weakest topic", () => {
    const pick = pickReviseWeakest([
      row({
        id: 'p',
        readiness: 0.3,
        topics: [topic('t5', 'a', 5), topic('t2', 'a', 2), topic('t0', 'a', 0)],
      }),
    ]);
    expect(pick?.topic.id).toBe('t0');
  });

  it('end to end on real rows: hidden P2 is never picked', () => {
    const rows = subjectReadiness({
      subject: maths,
      topics: mathsTopics,
      todayISO: TODAY,
      papersFor,
      hiddenPaperIds: [paperKey('s1', 'p2')],
    });
    expect(rows[1].hidden).toBe(true);
    expect(pickReviseWeakest(rows)?.row.paper.id).not.toBe('p2');
  });
});

describe('nextExam', () => {
  it('earliest upcoming visible paper', () => {
    expect(
      nextExam([
        row({ id: 'past', daysUntil: -1 }),
        row({ id: 'hidden', daysUntil: 2, hidden: true }),
        row({ id: 'p', daysUntil: 9 }),
        row({ id: 'q', daysUntil: 5 }),
        row({ id: 'none' }),
      ])?.paper.id,
    ).toBe('q');
    expect(nextExam([row({ id: 'none' })])).toBeNull();
  });
});

describe('hidden papers → plan topics', () => {
  const subjects = [maths, bio];
  const topics = [...mathsTopics, topic('b1', 'a', 0, 's2')];
  const noSynoptic: Record<string, Paper[]> = {
    'Test Maths': MAP['Test Maths'].filter((p) => p.id !== 'p3'),
  };
  const pf = (s: Pick<Subject, 'name' | 'examLevel'>) => getPapers(s.name, s.examLevel, noSynoptic);

  it('nothing hidden → same array, unchanged', () => {
    expect(topicsForPlan({ subjects, topics, papersFor: pf })).toBe(topics);
    expect(topicsForPlan({ subjects, topics, hiddenPaperIds: [], papersFor: pf })).toBe(topics);
  });

  it('hiding P2 drops its topics except those also in a visible paper; unmapped topics stay', () => {
    const ids = hiddenTopicIds({ subjects, topics, hiddenPaperIds: ['s1:p2'], papersFor: pf });
    // lc only in P2 → dropped; hb also in P1 → kept; d is in no paper → kept.
    expect([...ids]).toEqual(['t3']);
    expect(
      topicsForPlan({ subjects, topics, hiddenPaperIds: ['s1:p2'], papersFor: pf }).map(
        (t) => t.id,
      ),
    ).toEqual(['t1', 't2', 't4', 'b1']);
  });

  it("a visible synoptic 'ALL' paper keeps every topic", () => {
    expect(hiddenTopicIds({ subjects, topics, hiddenPaperIds: ['s1:p2'], papersFor }).size).toBe(0);
  });

  it("keys are per subject: hiding s2's paper doesn't touch s1", () => {
    const ids = hiddenTopicIds({ subjects, topics, hiddenPaperIds: ['s2:all'], papersFor: pf });
    expect([...ids]).toEqual(['b1']);
  });
});

describe('QA R6-9: Revise weakest skips papers already sat', () => {
  it('a weaker paper whose date has passed loses to an upcoming one', () => {
    const pick = pickReviseWeakest([
      row({ id: 'sat', readiness: 0.05, daysUntil: -3 }),
      row({ id: 'next', readiness: 0.6, daysUntil: 60 }),
    ]);
    expect(pick?.row.paper.id).toBe('next');
  });

  it('papers without a date still count as not sat', () => {
    const pick = pickReviseWeakest([
      row({ id: 'sat', readiness: 0.05, daysUntil: -3 }),
      row({ id: 'nodate', readiness: 0.9 }),
    ]);
    expect(pick?.row.paper.id).toBe('nodate');
  });

  it('only sat papers left → still offers the weakest of them', () => {
    const pick = pickReviseWeakest([
      row({ id: 'a', readiness: 0.5, daysUntil: -3 }),
      row({ id: 'b', readiness: 0.2, daysUntil: -10 }),
    ]);
    expect(pick?.row.paper.id).toBe('b');
  });
});
