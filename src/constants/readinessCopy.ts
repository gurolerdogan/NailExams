/**
 * 2.0 Exam Readiness strings in one place. Final copy from product: org/specs/2.0-readiness-copy.md (R2).
 * Voice: "ready", never score/grade/progress; countdowns are information (neutral colour); no emoji.
 * `subject` arguments are display names without the board (src/utils/subjectDisplay.ts).
 */

/** "1h 30m", "2h", "45m". */
export function durationLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Joins "Chemistry" + "P2" → "Chemistry P2"; fallback papers have no short label. */
function named(subject: string, short: string | null): string {
  return short ? `${subject} ${short}` : subject;
}

export const READY_COPY = {
  title: 'Ready to nail it?',
  rhythm: (n: number, target: number | null) =>
    target == null ? `${n} days this week` : `${Math.min(n, 7)}/${target} days this week`,
  nextExam: (subject: string, short: string | null, days: number) =>
    days === 0
      ? `${named(subject, short)} is today. You've got this.`
      : days === 1
        ? `Next exam: ${named(subject, short)} tomorrow`
        : `Next exam: ${named(subject, short)} in ${days} days`,

  topics: 'Topics ›',
  /** Pane caption for a subject added with "Not sure yet" (2.0-readiness-copy.md, pane table). */
  boardUnconfirmed: (board: string) => `${board} · board?`,
  boardUnconfirmedA11y: (subject: string, board: string) =>
    `${subject}: board ${board} not confirmed yet. Double tap to check it in Edit subjects.`,
  /** Line 2 under a bar. */
  barWhen: (days: number | null) =>
    days == null ? 'no date' : days < 0 ? 'done' : days === 0 ? 'today' : `${days}d`,
  barA11y: (subject: string, paperName: string, pct: number, days: number | null) =>
    `${subject} ${paperName}, ${pct} percent ready, ${
      days == null
        ? 'no exam date set'
        : days < 0
          ? 'exam done'
          : days === 0
            ? 'exam today'
            : `${days} days to go`
    }. Double tap for details.`,
  checkInToStart: 'Check in a topic to start',
  allHidden: 'All papers hidden · Show',
  hiddenChip: (n: number) => `${n} hidden · Show`,
  hiddenChipShowing: 'Hide again',

  reviseWeakest: 'Revise weakest',
  topUpWeakest: 'Top up your weakest',
  reviseWeakestLine2: (subject: string, short: string | null, pct: number) =>
    short ? `${subject} · ${short} · ${pct}% ready` : `${subject} · ${pct}% ready`,
  reviseWeakestA11y: (subject: string, paperName: string, pct: number) =>
    `Revise weakest: ${subject} ${paperName}, ${pct} percent ready`,

  todayCard: (n: number) => `Today: ${n} topic${n === 1 ? '' : 's'}`,
  todayStart: 'Start',
  todayDone: 'Today: all done. Nice.',
  todayRest: 'Rest day. Enjoy it.',
  noPlan: 'No plan yet',
  makePlan: 'Make one',

  addDatesTitle: 'Add your exam dates',
  addDatesBody: 'Mocks count. Swap in the real dates later.',
  allDoneTitle: 'All your exams are done.',
  allDoneBody: "Got resits or next year's dates? Add them in Exam dates.",

  noSubjectsTitle: 'No subjects yet',
  noSubjectsBody: "Add the subjects you're sitting and we'll show how ready you are for each exam.",
  noSubjectsCta: 'Add subjects',
};

export const EXAM_DETAIL_COPY = {
  navTitle: (subject: string, short: string | null) => named(subject, short),
  wholeSubject: 'Whole subject',
  wholeSubjectExplainer: (subject: string) =>
    `We don't split ${subject} into papers yet, so this covers every topic.`,
  noDate: 'No date yet',
  today: 'Today',
  done: 'done',
  inDays: (days: number) => (days === 1 ? 'in 1 day' : `in ${days} days`),
  ready: 'ready',
  checkedIn: 'checked in',
  howLink: 'How is this worked out?',
  howBody:
    "Each topic counts by how confident you rated it, and big topics count more. Topics you haven't checked in count as 0, so checking in more topics moves this the fastest.",
  howOk: 'Got it',
  topicsHeader: 'Topics, weakest first',
  notCheckedIn: 'Not checked in',
  noTopics: 'No topics in this paper yet.',
  startWeakest: 'Start a session on the weakest',
  topUpWeakest: 'Top up the weakest',
  editDate: 'Edit exam date',
  addDate: 'Add exam date',
  topicsInPaper: 'Topics in this paper',
  hidePaper: "I don't sit this paper",
  hideUnit: "I don't sit this unit",
  unhide: 'Show it again',
  hideTitle: (subject: string, short: string | null) => `Hide ${named(subject, short)}?`,
  hideBody:
    "It won't show on Ready or in your plan, and its topics won't count. You can bring it back in Settings → Exam dates.",
  hideCta: 'Hide it',
  cancel: 'Cancel',
  hiddenNote: 'Hidden: not on Ready, in your plan or in readiness.',
};

export const EXAM_DATES_COPY = {
  hint: 'Use your mock dates now, swap in the real ones later.',
  ialHint: 'Sitting units in January? Add those first.',
  groupHeader: (subject: string, board: string | null) =>
    board ? `${subject} · ${board}` : subject,
  rowLeft: (short: string, paperName: string) => `${short} · ${paperName}`,
  wholeSubjectRow: 'All · Whole subject',
  setDate: 'Set date',
  rowSet: (dMon: string, days: number) => (days < 0 ? `${dMon} · done` : `${dMon} · ${days}d`),
  hiddenShow: 'Hidden · Show',
  legacyNote: 'Using one date for every paper. Tap a paper to set its own.',
  pickerTitle: (subject: string, short: string | null) => named(subject, short),
  pickDate: 'Pick a date',
  setButton: (dMonth: string) => `Set ${dMonth}`,
  clearTitle: 'Clear this date?',
  clearBody: (subject: string, short: string | null) =>
    `Remove the date for ${named(subject, short)}?`,
  remove: 'Remove',
  cancel: 'Cancel',
};
