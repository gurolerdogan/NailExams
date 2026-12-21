import { PAPER_MAP } from '../paperMap';
import { questionMarks } from '../paperQuestions';
import { LABELLED_PAPERS, questionTopics, typicalTopicMarks } from '../questionTopics';

const paper = (id: string) =>
  Object.values(PAPER_MAP)
    .flat()
    .find((p) => p.id === id)!;

/** Every sitting whose questions we have. */
const sittings = (id: string) =>
  [2020, 2021, 2022, 2023, 2024, 2025]
    .flatMap((y) => ['01', '06', '10', '11'].map((m) => `${y}-${m}`))
    .filter((s) => questionMarks(id, s));

it.each(Object.keys(LABELLED_PAPERS))('%s: every sitting is labelled', (id) => {
  expect([...LABELLED_PAPERS[id]].sort()).toEqual(sittings(id).sort());
});

describe.each(Object.entries(LABELLED_PAPERS).flatMap(([id, s]) => s.map((x) => [id, x] as const)))(
  '%s %s',
  (id, series) => {
    it('marks per question match the paper, on topics of that paper', () => {
      const labels = questionTopics(id, series)!;
      expect(labels.map((q) => q.reduce((n, t) => n + t.marks, 0))).toEqual([
        ...questionMarks(id, series)!,
      ]);
      for (const q of labels) {
        expect(new Set(q.map((t) => t.topic)).size).toBe(q.length);
        for (const t of q) expect(paper(id).topics).toContain(t.topic);
      }
    });
  },
);

it('a typical P1 adds up to the paper, and every topic comes up', () => {
  const typical = typicalTopicMarks('wma11')!;
  expect([...typical.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(75);
  expect([...typical.keys()].sort()).toEqual([...(paper('wma11').topics as string[])].sort());
  for (const n of typical.values()) expect(n).toBeGreaterThan(2);
});

it('papers that are not labelled yet say so', () => {
  expect(questionTopics('wma13', '2024-06')).toBeUndefined();
  expect(questionTopics('wma11', '2019-06')).toBeUndefined();
  expect(typicalTopicMarks('wma13')).toBeUndefined();
});
