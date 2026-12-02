/**
 * Study days (Mon=0 … Sun=6) that fall in the plan window [start, start + durationDays - 1],
 * matching how generatePlan walks the days.
 */
export function countStudyDays(start: Date, durationDays: number, studyDays: number[]): number {
  const set = new Set(studyDays);
  const d = new Date(start);
  d.setHours(0, 0, 0, 0);
  let n = 0;
  for (let i = 0; i < durationDays; i++) {
    if (set.has((d.getDay() + 6) % 7)) n++;
    d.setDate(d.getDate() + 1);
  }
  return n;
}

/** The "~N sessions" estimate on Plan Settings: study days × topics per day, capped by topics. */
export function estimatePlanSessions(
  start: Date,
  durationDays: number,
  studyDays: number[],
  topicsPerDay: number,
  totalTopics: number,
): number {
  return Math.min(countStudyDays(start, durationDays, studyDays) * topicsPerDay, totalTopics);
}
