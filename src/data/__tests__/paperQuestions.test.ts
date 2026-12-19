import { PAPER_MAP } from '../paperMap';
import { PAPER_PDFS } from '../paperPdfs';
import { CHOICE_TOTALS, questionMarks } from '../paperQuestions';

const totals = new Map(
  Object.values(PAPER_MAP).flatMap((papers) => papers.map((p) => [p.id, p.totalMarks] as const)),
);

it('every sitting we link to has its questions, and they add up to the paper', () => {
  const problems: string[] = [];
  let sittings = 0;
  for (const [id, bySeries] of Object.entries(PAPER_PDFS)) {
    for (const series of Object.keys(bySeries)) {
      sittings++;
      const marks = questionMarks(id, series);
      const sum = marks?.reduce((n, m) => n + m, 0);
      if (!marks?.every((m) => Number.isInteger(m) && m > 0)) problems.push(`${id} ${series}`);
      else if (sum !== (CHOICE_TOTALS[id] ?? totals.get(id)))
        problems.push(`${id} ${series} ${sum}`);
    }
  }
  expect(problems).toEqual([]);
  expect(sittings).toBe(828);
});

it('P1 October 2025, as printed', () => {
  expect(questionMarks('wma11', '2025-10')).toEqual([6, 5, 5, 7, 10, 9, 9, 8, 6, 10]);
});

it('knows nothing about other papers', () => {
  expect(questionMarks('wma11', '2014-01')).toBeUndefined();
  expect(questionMarks('wma11', undefined)).toBeUndefined();
  expect(questionMarks(null, '2025-10')).toBeUndefined();
});
