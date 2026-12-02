/**
 * 2.0 Exam Readiness strings in one place.
 * PLACEHOLDER copy from org/specs/2.0-readiness.md. Replace with product's final copy
 * (org/specs/2.0-readiness-copy.md, R2) when it lands; screens only read from here.
 */

export function daysLabel(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export function durationLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const READY_COPY = {
  title: 'Ready to nail it?',
  rhythm: (days: number, target: number) => `${Math.min(days, 7)}/${target} this week`,
  nextExam: (subject: string, paper: string, days: number) => `Next exam: ${subject} ${paper} ${daysLabel(days)}`,
  topics: 'Topics ›',
  noDate: 'no date',
  barDays: (days: number) => (days < 0 ? 'done' : days === 0 ? 'today' : `${days}d`),
  checkInToStart: 'Check in a topic to start',
  addDatesNudge: 'Add your exam dates',
  addDatesNudgeBody: 'See how many days you have for each paper.',
  hiddenChip: (n: number) => `${n} hidden`,
  hiddenChipShowing: 'Hide',
  reviseWeakest: (subject: string, paper: string) => `Revise weakest: ${subject} ${paper}`,
  allReady: 'Everything is at 100%. Nailed it.',
  todayCard: (n: number) => `Today: ${n} topic${n === 1 ? '' : 's'}`,
  todayDone: 'Today: all done',
  todayRest: 'Today: no topics planned',
  todayStart: 'Start',
  todayOpenPlan: 'Plan ›',
  noPlan: 'No plan yet',
  setUpPlan: 'Set up ›',
  noSubjectsTitle: 'No subjects yet',
  noSubjectsBody: 'Add your subjects to see how ready you are for each exam.',
  noSubjectsCta: 'Edit subjects',
};

export const EXAM_DETAIL_COPY = {
  noDate: 'No date yet',
  countdown: (days: number) => (days < 0 ? 'Exam done' : days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'} to go`),
  readiness: 'Ready',
  checkedIn: 'Checked in',
  topicsHeader: 'Topics, weakest first',
  notCheckedIn: 'Not checked in',
  startWeakest: 'Start a session on the weakest',
  editDate: 'Edit exam date',
  topicsInSubject: 'All topics in this subject',
  noTopics: 'No topics in this paper yet.',
  hideUnit: "I don't sit this paper",
  unhideUnit: 'I do sit this paper',
  hideConfirmTitle: 'Hide this paper?',
  hideConfirmBody: "It leaves your Ready screen, Revise weakest and your plan. You can bring it back here.",
  hideConfirmCta: 'Hide',
  hiddenNote: "Hidden: not counted in readiness or your plan.",
};

export const EXAM_DATES_COPY = {
  hint: 'Add a date for each exam paper. Use your mock dates now, swap in the real ones later.',
  setDate: 'Set date',
  passed: 'Passed',
  notSitting: 'Not sitting',
};
