import type { Paper } from '../data/paperMap';
import { paperPdfSeries } from '../data/pastPaperLinks';

/**
 * Exam series labels (ux.md §1.3). Generated, not hosted: a series is only a label, and we never
 * promise its paper is public. 'YYYY-MM' strings sort chronologically.
 */

const IAL_MONTHS = ['01', '06', '10'];
const MONTH_NAMES: Record<string, string> = { '01': 'Jan', '06': 'Jun', '10': 'Oct', '11': 'Nov' };
/** No papers exist for these. IAL June 2021 was cancelled too, but its papers were published. */
const CANCELLED = { ial: ['2020-06'], uk: ['2020-06', '2021-06'] };
const UK_AUTUMN = ['2020-11', '2021-11'];
/** Used until a paper has its own `firstSeries`. */
const DEFAULT_FIRST: Record<'ial' | 'uk', string> = { ial: '2019-01', uk: '2018-06' };

/**
 * Series already sat, newest first. A series counts once its month is over.
 * No `seriesPattern` (GCSE, unmapped, "Whole subject") → June only.
 */
export function seriesOptions(
  paper: Pick<Paper, 'seriesPattern' | 'firstSeries'>,
  todayISO: string,
): string[] {
  const pattern = paper.seriesPattern ?? 'uk';
  const first = paper.firstSeries ?? DEFAULT_FIRST[pattern];
  const thisMonth = todayISO.slice(0, 7);
  const out: string[] = [];
  for (let y = Number(first.slice(0, 4)); y <= Number(thisMonth.slice(0, 4)); y++) {
    if (pattern === 'ial') out.push(...IAL_MONTHS.map((m) => `${y}-${m}`));
    else out.push(`${y}-06`);
  }
  if (paper.seriesPattern === 'uk') out.push(...UK_AUTUMN);
  return out
    .filter((s) => s >= first && s < thisMonth && !CANCELLED[pattern].includes(s))
    .sort()
    .reverse();
}

/** "2024-01" → "Jan 2024". Anything unexpected is returned as it is. */
export function seriesLabel(series: string): string {
  const name = MONTH_NAMES[series.slice(5, 7)];
  return name ? `${name} ${series.slice(0, 4)}` : series;
}

/** Boards hold back recent papers, so we only suggest a series once it is this old. */
const SUGGEST_AFTER_YEARS = 1;

/**
 * Newest series not yet logged as a whole paper; undefined when there is none. A paper with a PDF
 * list (data/paperPdfs.ts) is only offered the series we can open for it. Otherwise: the newest one
 * at least 12 months old. Newer ones are still in seriesOptions() (students may have them from school).
 */
export function suggestSeries(
  paper: Pick<Paper, 'seriesPattern' | 'firstSeries'> & { id?: string },
  loggedWholeSeries: Iterable<string>,
  todayISO: string,
): string | undefined {
  const done = new Set(loggedWholeSeries);
  const withPdfs = paper.id ? paperPdfSeries(paper.id) : undefined;
  if (withPdfs) return withPdfs.find((s) => s < todayISO.slice(0, 7) && !done.has(s));
  const newest = `${Number(todayISO.slice(0, 4)) - SUGGEST_AFTER_YEARS}${todayISO.slice(4, 7)}`;
  return seriesOptions(paper, todayISO).find((s) => s <= newest && !done.has(s));
}
