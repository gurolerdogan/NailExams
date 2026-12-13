/** The worked example of ux.md §2.4 / §4.4: Deniz, IAL Maths, today = Sun 13 Dec 2026. */
import { PAPER_MAP, type Paper } from '../../data/paperMap';
import { ALEVEL_TOPIC_CATALOG } from '../../data/gcseTopicCatalog';
import type { Subject, Topic } from '../../types/models';
import type { LostQuestion, MarkEntry } from '../../types/marks';
import { buildMarksModel, type MarksInput, type MarksModel } from '../marksReadiness';
import { createRedoItems } from '../redo';
import { addDays } from '../studyDays';

export const TODAY = '2026-12-13';
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const MATHS: Subject = {
  id: 'maths',
  name: 'Edexcel International Maths',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};

export const topicsOf = (s: Subject): Topic[] =>
  ALEVEL_TOPIC_CATALOG[s.name].map(([name], i) => ({
    id: `${s.id}-${i}`,
    subjectId: s.id,
    name,
    confidence: 0,
    createdAt: 0,
    updatedAt: 0,
  }));

export const TOPICS = topicsOf(MATHS);
export const topicId = (part: string) => TOPICS.find((t) => t.name.includes(part))!.id;
export const CHAIN = topicId('chain, product');
export const TRIG = topicId('addition and double');
export const FUNCTIONS = topicId('P3: Functions');
export const ITERATION = topicId('change of sign');
export const INTEGRATION = topicId('reverse chain rule');
export const MOMENTS = topicId('M1: Moments');

/** Local noon, `days` before `today`. */
export const at = (days: number, today = TODAY) => {
  const [y, m, d] = addDays(today, -days).split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};

export function entry(over: Partial<MarkEntry>): MarkEntry {
  const ts = over.ts ?? at(0);
  return {
    id: 'e',
    subjectId: 'maths',
    paperId: 'wma13',
    kind: 'quick',
    source: 'past_paper',
    earned: 5,
    available: 10,
    topicTags: [],
    lostQuestions: [],
    ts,
    createdAt: ts,
    updatedAt: ts,
    ...over,
  };
}

const row = (
  q: string,
  lost: number,
  outOf: number,
  over: Partial<LostQuestion>,
): LostQuestion => ({
  id: `A-${q}`,
  q,
  lost,
  outOf,
  ...over,
});

export const A = entry({
  id: 'A',
  kind: 'paper',
  series: '2024-01',
  timed: true,
  earned: 52,
  available: 75,
  ts: at(10),
  lostQuestions: [
    row('3', 4, 8, { topicId: FUNCTIONS, reason: 'careless' }),
    row('6', 7, 9, { topicId: CHAIN, reason: 'didnt_know' }),
    row('9', 6, 12, { topicId: INTEGRATION, reason: 'time' }),
    row('10', 2, 5, { reason: 'misread' }),
  ],
});
export const B = entry({
  id: 'B',
  series: '2024-06',
  questions: 'Q4–7',
  earned: 18,
  available: 26,
  ts: at(1),
  topicTags: [
    { topicId: CHAIN, lost: 5, reason: 'didnt_know' },
    { topicId: TRIG, lost: 3, reason: 'careless' },
  ],
});
export const C = entry({
  id: 'C',
  series: '2023-06',
  questions: 'Q1–3',
  earned: 11,
  available: 20,
  ts: at(40),
});

export const P3_EXAM = '2027-01-14'; // 32 days
export const M1_EXAM = '2027-01-20'; // 38 days
export const DATES = [
  { subjectId: 'maths', paperId: 'wma13', date: P3_EXAM },
  { subjectId: 'maths', paperId: 'wme01', date: M1_EXAM },
];

export function model(over: Partial<MarksInput> = {}): MarksModel {
  return buildMarksModel({
    subjects: [MATHS],
    topics: TOPICS,
    entries: [A, B, C],
    redoItems: [],
    examDates: DATES,
    hiddenPaperIds: ['maths:wma14'],
    todayISO: TODAY,
    ...over,
  });
}

let n = 0;
export const newId = () => `r${++n}`;
export const redoFor = (e: MarkEntry, examDate: string | null = null) =>
  createRedoItems(e, { examDate, now: e.ts, newId });
/** "One due redo: P3 Jan 2024 Q6". */
export const Q6 = redoFor(A, P3_EXAM).find((i) => i.label === 'Q6')!;

export const paperOf = (m: MarksModel, id: string) => m.papers.find((p) => p.paper.id === id)!;
export const ialPaper = (id: string): Paper => PAPER_MAP[MATHS.name].find((p) => p.id === id)!;
