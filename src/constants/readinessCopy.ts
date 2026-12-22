/**
 * Ready, Exam detail and Exam dates strings in one place. Copy from product:
 * org/specs/2.0-beta/ux.md §5 (marks), org/specs/2.0-readiness-copy.md (dates, hidden papers).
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

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const heroWhen = (days: number | null) =>
  days == null || days < 0 ? '' : days === 1 ? ', tomorrow' : `, in ${days} days`;

export const READY_COPY = {
  title: 'Ready to nail it?',
  /** The ? at the top right: plays the tour again. */
  howItWorks: 'How it works',
  /** Only goes up during the week; a new week starts with the kind zero line. */
  banked: (marks: number) =>
    marks > 0
      ? `${marks} mark${marks === 1 ? '' : 's'} banked this week`
      : "New week. Log some marks when you're ready.",
  /** Hero, under the % of the next exam: "ready for Maths P1, in 26 days". */
  heroReady: (subject: string, short: string | null, days: number | null) =>
    days === 0
      ? `ready for ${named(subject, short)}. It's today, you've got this.`
      : `ready for ${named(subject, short)}${heroWhen(days)}`,
  /** Hero with no % yet: "20 more marks" / "of Maths P1 to see how ready you are. …". */
  heroMarks: (n: number) => `${n} more mark${n === 1 ? '' : 's'}`,
  heroToSee: (subject: string, short: string | null, days: number | null) =>
    days === 0
      ? `${named(subject, short)} is today. You've got this.`
      : `of ${named(subject, short)} to see how ready you are.${
          days == null || days < 0 ? '' : ` Exam ${days === 1 ? 'tomorrow' : `in ${days} days`}.`
        }`,

  topics: 'Topics',
  /** Pane caption for a subject added with "Not sure yet" (2.0-readiness-copy.md, pane table). */
  boardUnconfirmed: (board: string) => `${board} · board?`,
  boardUnconfirmedA11y: (subject: string, board: string) =>
    `${subject}: board ${board} not confirmed yet. Double tap to check it in Edit subjects.`,
  /** Line 2 under a bar. */
  barWhen: (days: number | null) =>
    days == null ? 'no date' : days < 0 ? 'done' : days === 0 ? 'today' : plural(days, 'day'),
  /** Above a bar with no % yet: marks still to log before it shows one, "8 more" (never "x/20",
   *  which reads like a score). */
  progress: (r: { marksToShow: number }) => `${r.marksToShow} more`,
  /** One line under a pane, for the paper closest to showing a %. `short` null = one-bar pane. */
  moreToSee: (n: number, short: string | null) =>
    `${n} more mark${n === 1 ? '' : 's'}${short ? ` of ${short}` : ''} to see your %`,
  /** Same line when that paper has no marks yet; `label` is "P1" or the subject ("Biology"). */
  logToSee: (n: number, label: string, firstInPane: boolean) =>
    `Log ${n} marks of ${label} questions to see ${firstInPane ? 'how ready you are' : 'its %'}`,
  /** Under the ready %: how the student does on the questions they have tried. */
  tried: (percent: number) => `You're getting ${percent}% on what you've tried.`,
  /** Once, the first time any bar shows a %. `label` is "P1" or the subject. */
  percentNote: (percent: number, label: string) =>
    `${percent}% ready counts how much of ${label} you've covered, and how well it went. It goes up as you log more.`,
  /** Instead of it, once, for students who had a % before build 17. */
  percentNoteChanged: (label: string) =>
    `Your % works differently now. It also counts how much of ${label} you've covered, so it starts lower and goes up as you log more.`,
  percentNoteOk: 'Got it',
  percentNoteOkA11y: 'Got it. Hide this explanation',
  /** Middle part of the bar's accessibility label. */
  barStateA11y: (r: {
    state: 'none' | 'early' | 'shown';
    percent: number | null;
    tried: number | null;
    available: number;
    marksToShow: number;
  }) =>
    r.state === 'shown'
      ? `${r.percent} percent ready, getting ${r.tried} percent on what you've tried`
      : r.state === 'early'
        ? `${r.marksToShow} more marks to see a percent`
        : `no marks yet, log ${r.marksToShow} marks to see a percent`,
  barA11y: (subject: string, paperName: string, state: string, days: number | null) =>
    `${subject} ${paperName}, ${state}, ${
      days == null
        ? 'no exam date set'
        : days < 0
          ? 'exam done'
          : days === 0
            ? 'exam today'
            : `${days} days to go`
    }. Double tap for details.`,
  allHidden: 'All papers hidden · Show',
  hiddenChip: (n: number) => `${n} hidden · Show`,
  hiddenChipShowing: 'Hide again',

  nextUp: 'Next up',
  /** Next up's small line: where this item sits in Today's list, and its own time. */
  nextUpOf: (position: number, total: number, time: string) =>
    `${position} of ${total} today · ${time}`,
  /** Small line when Today has just the one item. */
  nextUpOnly: (time: string) => `Next up · ${time}`,
  nextUpA11y: (title: string, small: string) => `${small}. ${title}. Double tap to start.`,
  logMarks: 'Log marks',
  /** Under Next up once anything is logged; zero parts are left out. */
  redoRow: (ready: number, comingUp: number) =>
    ready + comingUp > 0 ? `${plural(ready + comingUp, 'question')} to win back` : 'Redo list',
  redoRowBody: (ready: number, comingUp: number) =>
    ready > 0
      ? `${ready} ready now`
      : comingUp > 0
        ? 'None ready today. They come back when it helps most.'
        : 'Nothing waiting. Questions you drop marks on come back here.',

  addDatesTitle: 'Add your exam dates',
  addDatesBody: 'Mocks count. Swap in the real dates later.',
  allDoneTitle: 'All your exams are done.',
  allDoneBody: "Got resits or next year's dates? Add them in Exam dates.",

  noSubjectsTitle: 'No subjects yet',
  noSubjectsBody: "Add the subjects you're sitting and we'll show how ready you are for each exam.",
  noSubjectsCta: 'Add subjects',
};

/** Ready's one-time tour, one lit control at a time (components/readiness/ReadyTour.tsx). */
export const TOUR_COPY = {
  bar: {
    title: 'Each card is one exam paper',
    body: 'Tap a card to open that paper. Log your marks for it there, and see which topics cost you the most.',
  },
  log: {
    title: 'Done some questions?',
    body: 'Tap + to log your marks, from any screen. After 20 marks, a paper shows how ready you are. Here is how it works.',
  },
  // The next five point at an example Log marks sheet (MarksHost), never at a real log.
  logPaper: {
    title: 'First, the paper',
    body: 'Check this is the one you did. Tap it to change the paper or year, and to open the question paper and its mark scheme.',
  },
  logKind: {
    title: 'A few questions, or all of it?',
    body: 'Some questions: you did part of a paper. Whole paper: you did every question, so you put in one total.',
  },
  logQuestions: {
    title: 'What did you do?',
    body: 'Put in the questions you did. If we have the paper, what they were worth fills in by itself.',
  },
  logGot: {
    title: 'What did you get?',
    body: 'Mark your work with the mark scheme, then type your marks here. All of them right? One key fills that in.',
  },
  logTopics: {
    title: 'Where did the marks go?',
    body: 'Tap where you dropped them, then what went wrong. It shows you what to work on. Not sure? Just save.',
  },
  next: {
    title: 'Not sure what to do?',
    body: "Tap this. It starts the next thing on today's list.",
  },
  tabs: {
    title: 'The rest of the app',
    body: 'Today is your list for the day. Subjects has all your topics. Exam dates are in Settings.',
  },
  count: (at: number, of: number) => `${at} of ${of}`,
  nextStep: 'Next',
  skip: 'Skip',
  close: 'Close the tour',
  done: 'Got it',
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
  /** A topic with a few marks but no % yet (Where you drop the most). */
  early: 'few marks yet',
  marksLogged: (n: number) => (n === 1 ? 'mark logged' : 'marks logged'),
  /** Tile under "8 more" while there is no % yet (same words as the bar on Ready). */
  progressLabel: 'marks to see your %',
  earlySub: (earned: number, available: number, toShow: number) =>
    `So far you got ${earned} of the ${available} mark${available === 1 ? '' : 's'} you've logged.`,
  /** `label` is "P1" or the subject ("Biology"). */
  noneSub: (toShow: number, label: string) =>
    `Log ${toShow} marks of ${label} questions to see how ready you are. Any questions count.`,
  coverage: (covered: number, total: number) =>
    `Marks on ${covered}/${total} topic${total === 1 ? '' : 's'}`,
  howLink: 'How is this worked out?',
  howBody:
    "It adds up every topic on this paper. A topic fills up as you log marks on it, and it's full after about two papers. The better you do, the more it adds. A question only counts once, and marks you win back count half. Recent work counts more.",
  howOk: 'Got it',
  reasonsHeader: 'Where your marks go (60 days)',
  reasons: {
    didnt_know: "Didn't know how",
    careless: 'Silly mistake',
    time: 'Ran out of time',
    misread: 'Misread the question',
    untagged: 'No reason picked',
  },
  reasonA11y: (reason: string, marks: number) =>
    `${reason}: ${marks} mark${marks === 1 ? '' : 's'}`,
  leaksHeader: 'Where you drop the most',
  dropped: (marks: number) => `dropped ${marks}`,
  leakA11y: (topic: string, percent: number | null, marks: number, sizeUnknown = false) =>
    `${topic}, ${sizeUnknown ? '' : percent == null ? 'few marks yet, ' : `${percent} percent, `}dropped about ${marks} mark${marks === 1 ? '' : 's'} recently`,
  recentHeader: 'Recent logs',
  noLogs: 'Nothing logged on this paper yet.',
  wholePaper: 'whole',
  justMarks: 'Questions',
  editLog: 'Edit',
  deleteLog: 'Delete',
  deleteLogA11y: (label: string) => `Delete ${label}`,
  deleted: 'Log deleted',
  undo: 'Undo',
  showAllLogs: (n: number) => `Show all ${n}`,
  redoHeader: 'Redo',
  redoDue: (n: number) => `${n} ready to redo`,
  redoComing: (n: number) => `${n} coming up`,
  wonBack: (n: number) => `${n} mark${n === 1 ? '' : 's'} won back`,
  openRedo: 'Open redo list',
  logMarks: (short: string | null) => (short ? `Log marks for ${short}` : 'Log marks'),
  timedPaper: 'Start a timed paper',
  editDate: 'Edit exam date',
  addDate: 'Add exam date',
  hidePaper: "I don't sit this paper",
  hideUnit: "I don't sit this unit",
  unhide: 'Show it again',
  hideTitle: (subject: string, short: string | null) => `Hide ${named(subject, short)}?`,
  hideBody:
    "It won't show on Nail it or Today. Your marks on it are kept. You can bring it back in Settings → Exam dates.",
  hideCta: 'Hide it',
  cancel: 'Cancel',
  hiddenNote: 'Hidden: not on Nail it or Today.',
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
