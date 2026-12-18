/* Past-paper PDFs (data/paperPdfs.ts). The links can't be fetched in Jest, so these tests guard the
 * shape: every paper and series is one the app knows, and only Pearson's public folder is used. */
import { PAPER_MAP, type Paper } from '../paperMap';
import { PAPER_PDFS } from '../paperPdfs';
import { getPaperPdfs, paperPdfSeries } from '../pastPaperLinks';
import { seriesOptions, suggestSeries } from '../../utils/series';

const TODAY = '2026-12-19';

const papersById = new Map<string, Paper>();
for (const papers of Object.values(PAPER_MAP)) for (const p of papers) papersById.set(p.id, p);

describe('PAPER_PDFS', () => {
  it('only lists papers that are in the paper map', () => {
    const unknown = Object.keys(PAPER_PDFS).filter((id) => !papersById.has(id));
    expect(unknown).toEqual([]);
  });

  it('only lists series the paper picker offers for that paper', () => {
    const problems: string[] = [];
    for (const [id, bySeries] of Object.entries(PAPER_PDFS)) {
      const offered = new Set(seriesOptions(papersById.get(id)!, TODAY));
      for (const s of Object.keys(bySeries)) if (!offered.has(s)) problems.push(`${id} ${s}`);
    }
    expect(problems).toEqual([]);
  });

  it('keeps to standard papers from the last six years, question paper then mark scheme', () => {
    const problems: string[] = [];
    for (const [id, bySeries] of Object.entries(PAPER_PDFS)) {
      for (const [s, [qp, ms]] of Object.entries(bySeries)) {
        if (s < '2020-01' || s > '2025-12') problems.push(`${id} ${s}: outside 2020–2025`);
        const file = (path: string) => path.split('/').pop()!.toLowerCase();
        if (!file(qp).includes(id) && !file(qp).includes('question-paper'))
          problems.push(`${id} ${s}: question paper is for another unit`);
        if (!file(ms).startsWith(id)) problems.push(`${id} ${s}: mark scheme is for another unit`);
        if (/\b01a\b|01a-|01r/i.test(file(qp))) problems.push(`${id} ${s}: regional paper`);
        if (!/(que|question)/i.test(file(qp))) problems.push(`${id} ${s}: not a question paper`);
        if (!/(rms|msc)/i.test(file(ms))) problems.push(`${id} ${s}: not a mark scheme`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('never points at Pearson files behind its teacher login', () => {
    for (const bySeries of Object.values(PAPER_PDFS))
      for (const [qp, ms] of Object.values(bySeries))
        for (const path of [qp, ms]) {
          expect(path).not.toMatch(/secure|^https?:/i);
          expect(path).toMatch(/\.pdf$/);
        }
  });
});

describe('getPaperPdfs', () => {
  it('gives full Pearson URLs for a paper and series we have', () => {
    expect(getPaperPdfs('wma11', '2025-10')).toEqual({
      qp: 'https://qualifications.pearson.com/content/dam/pdf/International-Advanced-Level/Mathematics/2018/Exam-materials/wma11-01-que-20251010.pdf',
      ms: 'https://qualifications.pearson.com/content/dam/pdf/International-Advanced-Level/Mathematics/2018/Exam-materials/wma11-01-rms-20260122.pdf',
    });
  });

  it('gives nothing for a series, paper or subject we have no PDFs for', () => {
    expect(getPaperPdfs('wma11', '2026-01')).toBeUndefined();
    expect(getPaperPdfs('wma11', undefined)).toBeUndefined();
    expect(getPaperPdfs('9ma0-01', '2024-06')).toBeUndefined();
    expect(getPaperPdfs(undefined, '2024-06')).toBeUndefined();
  });
});

describe('suggestSeries with PDFs', () => {
  const p1 = papersById.get('wma11')!;

  it('suggests the newest paper we can open, even under a year old', () => {
    expect(paperPdfSeries('wma11')![0]).toBe('2025-10');
    expect(suggestSeries(p1, [], TODAY)).toBe('2025-10');
  });

  it('skips papers already done and never offers one we cannot open', () => {
    expect(suggestSeries(p1, ['2025-10', '2025-06'], TODAY)).toBe('2025-01');
    const all = paperPdfSeries('wma11')!;
    expect(suggestSeries(p1, all, TODAY)).toBeUndefined();
  });

  it('leaves papers without PDFs on the 12-month rule', () => {
    const uk = papersById.get('9ma0-01')!;
    expect(suggestSeries(uk, [], TODAY)).toBe('2025-06');
  });
});
