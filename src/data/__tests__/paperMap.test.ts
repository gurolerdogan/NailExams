/* 2.0 paper map guard (R3). PAPER_MAP is joined to students' topics by NAME, so a typo silently
 * drops a topic from a paper's readiness. These tests fail the build instead. */
import { PAPER_MAP, WHOLE_SUBJECT_PAPER_ID, getPapers, type Paper } from '../paperMap';
import { ALEVEL_TOPIC_CATALOG, type CatalogTopic } from '../gcseTopicCatalog';

/** Problems with a paper map against a catalogue (exported shape for product's draft files too). */
function paperMapProblems(map: Record<string, Paper[]>, catalog: Record<string, CatalogTopic[]>): string[] {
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
      if (p.durationMins != null && !(p.durationMins > 0)) problems.push(`${subject} ${p.id}: bad duration`);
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
    for (const n of names) if (!covered.has(n)) problems.push(`${subject}: topic "${n}" is in no paper`);
  }
  return problems;
}

describe('PAPER_MAP', () => {
  it('every topic name exists in the A-Level catalogue for that subject (and the map is well-formed)', () => {
    expect(paperMapProblems(PAPER_MAP, ALEVEL_TOPIC_CATALOG)).toEqual([]);
  });

  it('the guard catches typos, unknown subjects, reserved ids and orphan topics', () => {
    const catalog: Record<string, CatalogTopic[]> = { 'S': [['Alpha', 2], ['Beta', 1]] };
    expect(
      paperMapProblems(
        {
          'S': [
            { id: 'p1', name: 'P1', short: 'P1', topics: ['Alpha', 'alpha '] },
            { id: 'all', name: 'X', short: 'X', topics: ['Alpha'] },
          ],
          'Ghost': [{ id: 'p1', name: 'P1', short: 'P1', topics: 'ALL' }],
        },
        catalog,
      ),
    ).toEqual([
      'S p1: unknown topic "alpha "',
      'S: paper id "all" is reserved',
      'S: topic "Beta" is in no paper',
      'Ghost: not an A-Level catalogue subject',
    ]);
    expect(paperMapProblems({ 'S': [{ id: 'p3', name: 'P3', short: 'P3', topics: 'ALL' }] }, catalog)).toEqual([]);
  });

  it('getPapers falls back to one "Whole subject" paper', () => {
    expect(getPapers('Not A Subject', 'A_LEVEL')).toEqual([
      { id: 'all', name: 'Whole subject', short: 'All', topics: 'ALL' },
    ]);
  });
});
