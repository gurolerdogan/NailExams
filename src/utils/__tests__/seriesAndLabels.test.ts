import { seriesLabel, seriesOptions, suggestSeries } from '../series';
import { topicChipLabels } from '../topicLabel';
import { countStudyDays, isStudyDay, minutesPerDayOf, nextStudyDay } from '../studyDays';

const TODAY = '2026-12-13';

describe('series', () => {
  it('ial: Jan/Jun/Oct from the first series, without June 2020', () => {
    const list = seriesOptions({ seriesPattern: 'ial', firstSeries: '2020-01' }, TODAY);
    expect(list.slice(0, 3)).toEqual(['2026-10', '2026-06', '2026-01']);
    expect(list.slice(-4)).toEqual(['2021-06', '2021-01', '2020-10', '2020-01']);
  });

  it('uk: June, plus Nov 2020 and 2021, without the cancelled summers', () => {
    const list = seriesOptions({ seriesPattern: 'uk', firstSeries: '2019-06' }, TODAY);
    expect(list.slice(0, 5)).toEqual(['2026-06', '2025-06', '2024-06', '2023-06', '2022-06']);
    expect(list.slice(5)).toEqual(['2021-11', '2020-11', '2019-06']);
  });

  it('falls back without a pattern or first series; a series counts once its month is over', () => {
    const list = seriesOptions({}, TODAY);
    expect(list[list.length - 1]).toBe('2018-06');
    expect(list).not.toContain('2020-11');
    expect(seriesOptions({ seriesPattern: 'ial' }, TODAY).pop()).toBe('2019-01');
    expect(seriesOptions({}, '2026-06-30')[0]).toBe('2025-06');
  });

  it('suggests the newest one at least 12 months old and not logged yet', () => {
    const paper = { seriesPattern: 'ial' as const, firstSeries: '2025-06' };
    expect(seriesOptions(paper, TODAY)[0]).toBe('2026-10'); // still in the picker
    expect(suggestSeries(paper, [], TODAY)).toBe('2025-10');
    expect(suggestSeries(paper, [], '2027-01-05')).toBe('2026-01');
    expect(suggestSeries(paper, ['2025-10'], TODAY)).toBe('2025-06');
    expect(suggestSeries(paper, ['2025-10', '2025-06'], TODAY)).toBeUndefined();
    expect(seriesLabel('2024-01')).toBe('Jan 2024');
  });
});

it('chip labels: before the dash, or after it when two topics share the start', () => {
  const topics = [
    'P3: Differentiation — chain, product and quotient rules',
    'P3: Differentiation — trigonometric, exponential and log functions',
    'P3: Functions — domain, range, composite and inverse functions',
    'P3: Numerical methods — change of sign and iteration',
    'Pure: Partial fractions',
  ].map((name) => ({ id: name, name }));
  expect([...topicChipLabels(topics).values()]).toEqual([
    'Chain, product and quotient rules',
    'Trigonometric, exponential and log functions',
    'Functions',
    'Numerical methods',
    'Partial fractions',
  ]);
  expect(topicChipLabels(topics, { [topics[0].name]: 'Custom' }).get(topics[0].id)).toBe('Custom');
});

it('study days and minutes', () => {
  expect(isStudyDay(TODAY, [6])).toBe(true); // Sunday
  expect(nextStudyDay('2026-12-11', [0, 1, 2, 3, 4])).toBe('2026-12-14');
  expect(countStudyDays('2026-12-11', '2026-12-15', [0, 1, 2, 3, 4])).toBe(2);
  expect([undefined, 50, 90].map((m) => minutesPerDayOf({ minutesPerDay: m }))).toEqual([
    45, 45, 90,
  ]);
});
