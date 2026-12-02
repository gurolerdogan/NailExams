/* QA 1.8.0 — catalogue review spot-check: every subject a student can pick seeds topics,
 * no duplicates, valid weights, and past-paper links are per level and HTTPS. */
import {
  ALEVEL_SUBJECT_GROUPS,
  ALEVEL_SUBJECT_PRESETS,
  ALEVEL_TOPIC_CATALOG,
  GCSE_SUBJECT_GROUPS,
  GCSE_SUBJECT_PRESETS,
  GCSE_TOPIC_CATALOG,
} from '../gcseTopicCatalog';
import { getPastPaperLink } from '../pastPaperLinks';

const levels = [
  {
    level: 'GCSE' as const,
    groups: GCSE_SUBJECT_GROUPS,
    presets: GCSE_SUBJECT_PRESETS,
    catalog: GCSE_TOPIC_CATALOG,
  },
  {
    level: 'A_LEVEL' as const,
    groups: ALEVEL_SUBJECT_GROUPS,
    presets: ALEVEL_SUBJECT_PRESETS,
    catalog: ALEVEL_TOPIC_CATALOG,
  },
];

describe.each(levels)('$level catalogue', ({ level, groups, presets, catalog }) => {
  const pickable = groups.flatMap((g) => g.subjects);

  it('every subject in the onboarding picker seeds at least 5 topics', () => {
    const thin = pickable.filter((s) => (catalog[s]?.length ?? 0) < 5);
    expect(thin).toEqual([]);
  });

  it('every Edit Subjects preset seeds topics', () => {
    expect(presets.filter((s) => !catalog[s]?.length)).toEqual([]);
  });

  it('no subject listed twice in the picker', () => {
    expect(pickable.length).toBe(new Set(pickable).size);
  });

  it('onboarding picker and Edit Subjects offer the same subjects', () => {
    expect([...new Set(presets)].sort()).toEqual([...new Set(pickable)].sort());
  });

  it('no duplicate topic names within a subject, weights are 1–3, names non-empty', () => {
    const problems: string[] = [];
    for (const [subject, topics] of Object.entries(catalog)) {
      const seen = new Set<string>();
      for (const [name, weight] of topics) {
        const key = name.trim().toLowerCase();
        if (!key) problems.push(`${subject}: empty topic name`);
        if (seen.has(key)) problems.push(`${subject}: duplicate "${name}"`);
        if (![1, 2, 3].includes(weight)) problems.push(`${subject}: "${name}" weight ${weight}`);
        seen.add(key);
      }
    }
    expect(problems).toEqual([]);
  });

  it('past-paper links, where present, are HTTPS', () => {
    const bad = pickable
      .map((s) => [s, getPastPaperLink(level, s)] as const)
      .filter(([, url]) => url !== undefined && !/^https:\/\//.test(url));
    expect(bad).toEqual([]);
  });
});
