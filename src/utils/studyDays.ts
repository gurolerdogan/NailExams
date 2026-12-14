import type { MinutesPerDay } from '../types/today';

/** Calendar helpers on 'YYYY-MM-DD' strings (timezone- and DST-free). Days: Mon=0 … Sun=6. */

export const DEFAULT_STUDY_DAYS = [0, 1, 2, 3, 4];
export const MINUTES_OPTIONS: readonly MinutesPerDay[] = [30, 45, 60, 90];
export const DEFAULT_MINUTES: MinutesPerDay = 45;

/** Plan setting with its default (absent or unknown value → 45). */
export function minutesPerDayOf(
  config: { minutesPerDay?: number } | null | undefined,
): MinutesPerDay {
  return MINUTES_OPTIONS.find((m) => m === config?.minutesPerDay) ?? DEFAULT_MINUTES;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function isStudyDay(iso: string, studyDays: readonly number[]): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  return studyDays.includes((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7);
}

/** First study day after `iso` (the next calendar day when no study days are set). */
export function nextStudyDay(iso: string, studyDays: readonly number[]): string {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(iso, i);
    if (isStudyDay(day, studyDays)) return day;
  }
  return addDays(iso, 1);
}

/** Study days after `fromISO` up to and including `toISO`. */
export function countStudyDays(
  fromISO: string,
  toISO: string,
  studyDays: readonly number[],
): number {
  let n = 0;
  for (let day = addDays(fromISO, 1); day <= toISO; day = addDays(day, 1)) {
    if (isStudyDay(day, studyDays)) n++;
  }
  return n;
}
