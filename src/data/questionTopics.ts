import { PAPER_MAP } from './paperMap';

/**
 * What each question is on: paper id → series → topics and marks for Q1, Q2, Q3 … in order.
 *
 * Read by hand from the question papers in paperPdfs.ts (IAL P1, all 17 sittings, 2026-12-21): the
 * marks printed on each part went to the topic that part tests. A question on two topics lists both
 * ("Q4E3" = 4 marks quadratics, 3 marks equations). Papers not in here work without it, only less
 * exactly (utils/markLedger.ts). Guarded by data/__tests__/questionTopics.test.ts: every question
 * adds up to its marks in paperQuestions.ts. Facts only: no question text.
 */

type Labels = {
  /** Letter → the start of the topic's name in paperMap.ts, up to the dash. */
  topics: Record<string, string>;
  series: Record<string, string>;
};

const LABELS: Record<string, Labels> = {
  wma11: {
    topics: {
      A: 'P1: Algebraic expressions',
      Q: 'P1: Quadratic functions',
      E: 'P1: Equations and inequalities',
      G: 'P1: Graphs and transformations',
      L: 'P1: Straight-line graphs',
      T: 'P1: Trigonometry',
      R: 'P1: Radians',
      W: 'P1: Trigonometric graphs',
      D: 'P1: Differentiation',
      I: 'P1: Integration',
    },
    series: {
      '2025-10': 'D6 I5 T5 A3E4 Q3E7 G4Q5 R9 D4I4 W6 D10',
      '2025-06': 'A5 D5 I5 W6 L7 T3R6 G5E5 D7I4 G4E6 Q7',
      '2025-01': 'I4 L5 E5 A9 D4E4 D2I7G1 G3Q5 T5R8 Q5W3E5',
      '2024-10': 'L6 A7 I4D5 Q3G3E4 R5T4 G3Q6 W8 D3I4 E1D7G2',
      '2024-06': 'I3 A6 G6 Q3E3 R5T2 E7 D5E3 G4Q3 L9 D4I6 W6',
      '2024-01': 'I5 T5 D7 A6 L10 W6 G4Q5 R9 Q5E5 D4I4',
      '2023-10': 'D5 A4 A6 G5A2 T7 Q6 D4I6 E7 R7 W6 Q4L3E3',
      '2023-06': 'E4 E6 Q6 A4D3 R10 A7 L4E2 D5I5 W9 L5E5',
      '2023-01': 'D5 L5 I5 Q4 A6 R6T4 G4E6 L2Q4E2 W4 E2A3D5 D2I6',
      '2022-10': 'D6 A2I5 L5 E4A2 I5D4 G6 G8 R5T9 Q5D6E3',
      '2022-06': 'I4 T5 A5 G6 Q4L3E2 E7 D4I5 R10 W8 D10E2',
      '2022-01': 'I4 Q6 A7 E7 R7 D4I7 G4D4E3 L9 W4 G4Q5',
      '2021-10': 'I5 D5 E6 W5 L8 G3A3D4 T4R6 Q5D5 G3A6 D3I4',
      '2021-06': 'D8 E5A5 T4E5 I6 Q4E4 D3I5 L4R6 Q4G5 W5G2',
      '2021-01': 'D8 E6 W5 L3Q3E2 T3R6 G5Q5 E4D5 E6A3 I11',
      '2020-10': 'A3 Q7 R5T5 E7 G6W3 L11 G3Q8 D11 I6',
      '2020-01': 'I4 A5 D6 R9 E3A4 L8 W5 Q6 D6 G8 D3I8',
    },
  },
};

export type TopicMarks = { topic: string; marks: number };

/** Catalogue topic names of a paper, by their start. */
const fullNames = (paperId: string, topics: Labels['topics']): Record<string, string> => {
  const paper = Object.values(PAPER_MAP)
    .flat()
    .find((p) => p.id === paperId);
  const names = paper && paper.topics !== 'ALL' ? paper.topics : [];
  return Object.fromEntries(
    Object.entries(topics).map(([k, start]) => [
      k,
      names.find((n) => n.startsWith(`${start} `)) ?? names.find((n) => n === start) ?? start,
    ]),
  );
};

const parsed = new Map<string, Map<string, TopicMarks[][]>>();

function labelsOf(paperId: string): Map<string, TopicMarks[][]> | undefined {
  const cached = parsed.get(paperId);
  if (cached) return cached;
  const raw = LABELS[paperId];
  if (!raw) return undefined;
  const names = fullNames(paperId, raw.topics);
  const out = new Map(
    Object.entries(raw.series).map(([series, text]) => [
      series,
      text.split(' ').map((q) =>
        [...q.matchAll(/([A-Z])(\d+)/g)].map((m) => ({
          topic: names[m[1]],
          marks: Number(m[2]),
        })),
      ),
    ]),
  );
  parsed.set(paperId, out);
  return out;
}

/** Topics and marks for Q1, Q2 … of a sitting; undefined when it isn't labelled yet. */
export function questionTopics(
  paperId?: string | null,
  series?: string,
): TopicMarks[][] | undefined {
  return paperId && series ? labelsOf(paperId)?.get(series) : undefined;
}

/** Marks per topic on a typical sitting (the average of the labelled ones); undefined if none are. */
export function typicalTopicMarks(paperId: string): Map<string, number> | undefined {
  const all = labelsOf(paperId);
  if (!all) return undefined;
  const out = new Map<string, number>();
  for (const { topic, marks } of [...all.values()].flat(2)) {
    out.set(topic, (out.get(topic) ?? 0) + marks / all.size);
  }
  return out;
}

/** For the tests. */
export const LABELLED_PAPERS = Object.fromEntries(
  Object.entries(LABELS).map(([id, l]) => [id, Object.keys(l.series)]),
);
