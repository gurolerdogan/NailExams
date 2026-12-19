/* 2.0 paper map guard (R3). PAPER_MAP is joined to students' topics by NAME, so a typo silently
 * drops a topic from a paper's readiness. These tests fail the build instead. */
import {
  NON_EXAM_TOPIC,
  PAPER_MAP,
  WHOLE_SUBJECT_PAPER_ID,
  getPapers,
  papersForTopics,
  type Paper,
} from '../paperMap';
import { seriesOptions } from '../../utils/series';
import { ALEVEL_TOPIC_CATALOG, type CatalogTopic } from '../gcseTopicCatalog';

/** Non-exam assessment topics: allowed to sit in no paper (decision 2 Dec, R5). */

/** Problems with a paper map against a catalogue (exported shape for product's draft files too). */
function paperMapProblems(
  map: Record<string, Paper[]>,
  catalog: Record<string, CatalogTopic[]>,
): string[] {
  const problems: string[] = [];
  for (const [subject, papers] of Object.entries(map)) {
    const names = catalog[subject]?.map(([n]) => n);
    if (!names) {
      problems.push(`${subject}: not an A-Level catalogue subject`);
      continue;
    }
    const known = new Set(names);
    const ids = new Set<string>();
    if (papers.length === 0) problems.push(`${subject}: no papers`);
    const covered = new Set<string>();
    for (const p of papers) {
      if (!p.id || !p.name || !p.short) problems.push(`${subject}: paper missing id/name/short`);
      if (ids.has(p.id)) problems.push(`${subject}: duplicate paper id "${p.id}"`);
      if (p.id === WHOLE_SUBJECT_PAPER_ID) problems.push(`${subject}: paper id "all" is reserved`);
      ids.add(p.id);
      if (p.durationMins != null && !(p.durationMins > 0))
        problems.push(`${subject} ${p.id}: bad duration`);
      const whole = (n: number | undefined, max: number) =>
        n == null || (Number.isInteger(n) && n > 0 && n <= max);
      if (!whole(p.totalMarks, 200)) problems.push(`${subject} ${p.id}: bad totalMarks`);
      if (!whole(p.questionCount, 60)) problems.push(`${subject} ${p.id}: bad questionCount`);
      const months = p.seriesPattern === 'ial' ? /^20\d\d-(01|06|10)$/ : /^20\d\d-06$/;
      if (p.firstSeries != null && (!p.seriesPattern || !months.test(p.firstSeries)))
        problems.push(`${subject} ${p.id}: bad firstSeries`);
      if (p.topics === 'ALL') {
        names.forEach((n) => covered.add(n));
        continue;
      }
      if (p.topics.length === 0) problems.push(`${subject} ${p.id}: no topics`);
      const seen = new Set<string>();
      for (const t of p.topics) {
        if (!known.has(t)) problems.push(`${subject} ${p.id}: unknown topic "${t}"`);
        if (seen.has(t)) problems.push(`${subject} ${p.id}: "${t}" listed twice`);
        seen.add(t);
        covered.add(t);
      }
    }
    // Coursework (NEA) is not sat in a paper, so it may sit in none; every other topic must be examined.
    for (const n of names) {
      if (!covered.has(n) && !NON_EXAM_TOPIC.test(n))
        problems.push(`${subject}: topic "${n}" is in no paper`);
    }
  }
  return problems;
}

describe('PAPER_MAP', () => {
  it('every topic name exists in the A-Level catalogue for that subject (and the map is well-formed)', () => {
    expect(paperMapProblems(PAPER_MAP, ALEVEL_TOPIC_CATALOG)).toEqual([]);
  });

  it('the guard catches typos, unknown subjects, reserved ids and orphan topics', () => {
    const catalog: Record<string, CatalogTopic[]> = {
      S: [
        ['Alpha', 2],
        ['Beta', 1],
        ['NEA: project', 2],
      ],
    };
    expect(
      paperMapProblems(
        {
          S: [
            { id: 'p1', name: 'P1', short: 'P1', topics: ['Alpha', 'alpha '] },
            { id: 'all', name: 'X', short: 'X', topics: ['Alpha'] },
          ],
          Ghost: [{ id: 'p1', name: 'P1', short: 'P1', topics: 'ALL' }],
        },
        catalog,
      ),
    ).toEqual([
      'S p1: unknown topic "alpha "',
      'S: paper id "all" is reserved',
      'S: topic "Beta" is in no paper',
      'Ghost: not an A-Level catalogue subject',
    ]);
    expect(
      paperMapProblems({ S: [{ id: 'p3', name: 'P3', short: 'P3', topics: 'ALL' }] }, catalog),
    ).toEqual([]);
  });

  it('getPapers falls back to one "Whole subject" paper', () => {
    expect(getPapers('Not A Subject', 'A_LEVEL')).toEqual([
      { id: 'all', name: 'Whole subject', short: 'All', topics: 'ALL' },
    ]);
  });
});

describe('PAPER_MAP data (R5)', () => {
  it('paper ids are unique across all subjects (they are the PostHog paper_id)', () => {
    const ids = Object.values(PAPER_MAP)
      .flat()
      .map((p) => p.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
  });

  it('every IAL subject in the picker has a unit map, each unit = its code-prefixed topics', () => {
    const ial = Object.keys(ALEVEL_TOPIC_CATALOG).filter((s) =>
      s.startsWith('Edexcel International '),
    );
    expect(ial).toHaveLength(10);
    for (const s of ial) {
      const papers = PAPER_MAP[s];
      expect(papers?.length).toBeGreaterThan(1);
      for (const p of papers) {
        expect(p.topics).not.toBe('ALL');
        expect((p.topics as string[]).every((t) => t.startsWith(`${p.short}: `))).toBe(true);
      }
    }
  });

  it('every paper has its marks and series pattern (mark bank facts, 13 Dec)', () => {
    for (const [subject, papers] of Object.entries(PAPER_MAP)) {
      const pattern = subject.startsWith('Edexcel International ') ? 'ial' : 'uk';
      for (const p of papers) {
        expect([p.id, p.totalMarks != null, p.durationMins != null]).toEqual([p.id, true, true]);
        expect([p.id, p.seriesPattern]).toEqual([p.id, pattern]);
        // A spec that hasn't been examined yet (IAL Computer Science) has nothing to pick.
        const sat = (p.firstSeries ?? '') < '2026-12';
        expect([p.id, seriesOptions(p, '2026-12-13').length > 0]).toEqual([p.id, sat]);
      }
    }
    for (const s of ['Edexcel International Maths', 'Edexcel International Further Maths'])
      for (const p of PAPER_MAP[s]) expect(p).toMatchObject({ totalMarks: 75, durationMins: 90 });
  });

  it('subjects decided to stay "Whole subject" for 2.0 have no map', () => {
    for (const s of Object.keys(PAPER_MAP))
      expect(s).not.toMatch(/English Literature|History|Geography/);
  });
});

describe('papersForTopics (QA R6-1: old topic names fall back to "Whole subject")', () => {
  const MAP: Record<string, Paper[]> = {
    S: [
      { id: 'p1', name: 'P1', short: 'P1', topics: ['a', 'b', 'c', 'd', 'e'] },
      { id: 'p2', name: 'P2', short: 'P2', topics: ['f', 'g', 'h', 'i', 'j'] },
      { id: 'p3', name: 'P3', short: 'P3', topics: 'ALL' },
    ],
  };
  const ids = (names: string[]) => papersForTopics('S', 'A_LEVEL', names, MAP).map((p) => p.id);

  it('current catalogue names (new adds) keep the map for every mapped subject', () => {
    for (const subject of Object.keys(PAPER_MAP)) {
      const names = ALEVEL_TOPIC_CATALOG[subject].map(([n]) => n);
      expect([subject, papersForTopics(subject, 'A_LEVEL', names)]).toEqual([
        subject,
        PAPER_MAP[subject],
      ]);
    }
  });

  it('>= 80% matched and every named paper has a topic → map', () => {
    expect(ids(['a', 'b', 'c', 'd', 'f', 'g', 'h', 'i', 'old1', 'old2'])).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
  });

  it('< 80% matched → Whole subject', () => {
    expect(ids(['a', 'b', 'c', 'f', 'g', 'h', 'i', 'old1', 'old2', 'old3'])).toEqual(['all']);
  });

  it('a named paper with 0 matches → Whole subject, even at a high match rate', () => {
    expect(ids(['a', 'b', 'c', 'd', 'e'])).toEqual(['all']);
  });

  it('NEA topics are not counted; no stored topics → plain map; unmapped/GCSE → Whole subject', () => {
    expect(ids(['a', 'f', 'NEA: project', 'Coursework: essay'])).toEqual(['p1', 'p2', 'p3']);
    expect(ids([])).toEqual(['p1', 'p2', 'p3']);
    expect(papersForTopics('S', 'GCSE', ['a'], MAP).map((p) => p.id)).toEqual(['all']);
    expect(papersForTopics('Nope', 'A_LEVEL', ['a'], MAP).map((p) => p.id)).toEqual(['all']);
  });

  it('matching ignores case and surrounding spaces, like topicsForPaper', () => {
    expect(ids([' A ', 'B', 'f', 'G'])).toEqual(['p1', 'p2', 'p3']);
  });
});
