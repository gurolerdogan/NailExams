import type { EvidenceSource, LostReason, RedoReason } from '../types/marks';

/**
 * Strings for logging marks and the redo list. Base copy: org/specs/2.0-beta/ux.md §1 and §3.
 * Voice: org/BRAND_VOICE.md. Nothing here blames the student for dropped marks or late redos.
 */

const s = (n: number) => (n === 1 ? '' : 's');
const marks = (n: number) => `${n} mark${s(n)}`;

export const REASON_LABEL: Record<LostReason, string> = {
  didnt_know: "Didn't know how",
  careless: 'Silly mistake',
  time: 'Ran out of time',
  misread: 'Misread the question',
};

export const SOURCE_LABEL: Record<Exclude<EvidenceSource, 'past_paper'>, string> = {
  specimen: 'Specimen',
  mock: 'School mock',
  other: 'Not a past paper',
};

export const LOG_COPY = {
  title: 'Log marks',
  editTitle: 'Edit log',
  close: 'Close',
  back: 'Back',
  loading: 'Loading…',
  loadError: "Couldn't load your papers. Close this and try again.",
  noSubjects: 'Add a subject in Settings first, then log your marks here.',

  someQuestions: 'Some questions',
  someQuestionsSub: 'You did part of it',
  someQuestionsA11y: 'Log some questions. You did part of the paper.',
  wholePaper: 'Whole paper',
  wholePaperSub: 'You did all of it',
  wholePaperA11y: 'Log a whole paper. You did all of it.',
  pickPaper: 'Pick a paper',
  changePaper: 'Change',
  changePaperA11y: (paper: string) => `${paper}. Double tap to change the paper.`,
  /** Log sheet title when no past-paper year is picked yet. */
  noSeries: 'which year?',

  questionsLabel: 'Which questions? (optional)',
  questionsPlaceholder: 'Which questions? e.g. Q4–7',
  /** Above the paper's own questions, as buttons. */
  questionsPick: 'Tap the questions you did',
  questionsPicked: (n: number, worth: number) => `${n} question${s(n)} · ${marks(worth)}`,
  questionWorth: (n: number) => marks(n),
  questionPickA11y: (q: number, worth: number) => `Question ${q}, ${marks(worth)}`,

  got: 'You got',
  outOfField: 'out of',
  gotA11y: (v: string) => `Marks you got: ${v || 'empty'}`,
  outOfA11y: (v: string) => `Out of: ${v || 'empty'}`,
  deleteKey: 'Delete',
  nextKey: 'Next field',

  next: 'Next',
  addTopic: 'Add a topic',
  save: (got: number, outOf: number) => `Save · ${got}/${outOf}`,
  saveBlank: 'Save',
  saveFull: 'Save · full marks',

  errors: {
    got_over: "That's more than the question was worth.",
    got_over_paper: "That's more than the paper was worth.",
    out_of_zero: 'Out of needs to be at least 1.',
    out_of_max: 'Out of can be 200 at most.',
    missing: 'Put in what you got and what it was out of.',
    paper: 'Pick a paper first.',
    save: "That didn't save. Try again.",
  },

  topicsTitle: (n: number) => `You dropped ${marks(n)}`,
  topicsTitleFull: 'Full marks. Which topic?',
  whatTopic: 'What was it on?',
  topicsSub: 'Tap the topic, then say what went wrong. Not sure? Just save.',
  whatWentWrong: 'What went wrong?',
  topicsSubFull: 'One tap and it counts for that topic too. Skip if unsure.',
  /** Next to the − 3 + of a topic: says these are marks they didn't get. */
  lost: 'missed',
  lostLess: (topic: string) => `One mark less on ${topic}`,
  lostMore: (topic: string) => `One mark more on ${topic}`,
  lostA11y: (topic: string, n: number) => `${topic}: ${marks(n)} dropped`,
  untagged: (n: number) => `${marks(n)} not tagged. That's fine.`,
  removeTopicA11y: (topic: string) => `Remove topic ${topic}`,
  searchTopics: 'Search topics',
  /** When only the topics of the ticked questions are listed. */
  otherTopics: 'Other topics',
  noTopicMatch: 'No topic like that. You can skip this.',

  pickerTitle: 'Which paper?',
  subjectRow: 'Subject',
  paperRow: 'Paper',
  seriesRow: 'Which year',
  openPapers: 'Open past papers ↗',
  /** "Oct 2025" → the exact question paper on the board's site. */
  openPaper: (series: string) => `Open the ${series} paper ↗`,
  questionPaper: 'Question paper ↗',
  markScheme: 'Mark scheme ↗',
  done: 'Done',

  total: 'Total',
  timed: 'Timed?',
  timedYes: 'Yes, full time',
  timedNo: 'No',
  droppedOn: (n: number) =>
    n > 0
      ? `You dropped ${marks(n)}. On which questions?`
      : 'Which questions did you drop marks on?',
  droppedOnSub: 'Tap a question you lost marks on. Not sure? Just save.',
  /** Under a question number, once its dropped marks are in. */
  lostOn: (n: number) => `−${n}`,
  howMany: 'How many marks did you drop?',
  lostPickA11y: (n: number) => `${marks(n)} dropped`,
  otherQuestion: '+',
  otherQuestionA11y: 'Add another question, like 6b',
  questionA11y: (q: string, has: boolean) => `Question ${q}${has ? ', added' : ''}`,
  question: (q: string) => `Q${q}`,
  newQuestion: 'Which question?',
  questionPlaceholder: 'e.g. 6b',
  questionTaken: (q: string) => `Q${q} is already on the list.`,
  lostField: 'lost',
  ofField: 'of (optional)',
  lostFieldA11y: (v: string) => `Marks dropped: ${v || 'empty'}`,
  ofFieldA11y: (v: string) => `Question worth: ${v || 'empty'}`,
  lostMissing: 'Put in how many marks you dropped.',
  whereTitle: (q: string, n: number) => `Q${q}: ${marks(n)} dropped`,
  questionTitle: (q: string, worth: number) => `Q${q} · ${marks(worth)}`,
  removeQuestion: 'Remove',
  row: (q: string, lost: number, outOf: number | undefined, topic?: string, reason?: string) =>
    [`Q${q} lost ${lost}${outOf ? ` of ${outOf}` : ''}`, topic, reason].filter(Boolean).join(' · '),
  placed: (a: number, b: number) =>
    a === b
      ? `That's all ${b} of the marks you dropped.`
      : `That's ${a} of the ${b} marks you dropped. You can save any time.`,
  placedOver: (a: number, b: number) =>
    `Your questions add up to ${a}, but the total says ${b} dropped. Worth a quick look.`,

  discardTitle: 'Discard this log?',
  discard: 'Discard',
  keepEditing: 'Keep editing',
};

/** These questions of this paper are in the mark bank already (RepeatStep). */
export const REPEAT_COPY = {
  title: "You've logged these before",
  titleSome: "You've logged some of these before",
  whole: 'Whole paper',
  line: (what: string, day: string, got: number, outOf: number) =>
    `${what} on ${day}: ${got}/${outOf}`,
  ask: 'What happened this time?',
  again: 'I did them again',
  againBody: 'A second go. Any extra marks count as won back.',
  same: "It's the same work",
  sameOpen: 'Opens your old log, so you can fix it or add to it.',
  sameReplace: 'This log takes the place of the old one, so nothing counts twice.',
  redo: 'Redo just the ones I dropped',
  redoBody: 'Opens your redo list.',
};

/** Picking the year of a timed paper (TimedPaperSheet). */
export const TIMED_PICK_COPY = {
  sub: (paper: string) => `${paper}. Pick the year you want to sit.`,
  done: (year: string) => `${year} · done`,
  other: 'Not one of these?',
  toTimer: 'Go to the timer',
  use: 'Use this one',
  change: 'Choose another year',
};

export const TOAST_COPY = {
  undo: 'Undo',
  /** After a log. `redo` = redo items made; a quick log makes one for the whole chunk. */
  logged: (got: number, outOf: number, kind: 'quick' | 'paper', redo: number) => {
    if (got === outOf && redo === 0) return `Full marks. Banked ${got}.`;
    const head = got > 0 ? `Banked ${marks(got)}.` : 'Logged.';
    if (redo === 0) return head;
    const dropped = outOf - got;
    return kind === 'quick'
      ? `${head} The ${dropped === 1 ? 'one' : dropped} you dropped ${dropped === 1 ? 'is' : 'are'} on your redo list.`
      : `${head} ${redo} question${s(redo)} on your redo list.`;
  },
  /** After a second go on the same questions: only new questions and extra marks count. */
  secondGo: (banked: number, wonBack: number, redo: number) =>
    [
      banked > 0 ? `Banked ${marks(banked)}.` : null,
      wonBack > 0 ? `Won back ${marks(wonBack)}.` : null,
      banked + wonBack === 0 ? 'Logged. No extra marks this time.' : null,
      redo > 0 ? 'What you dropped is on your redo list.' : null,
    ]
      .filter(Boolean)
      .join(' '),
  updated: 'Log updated.',
  undone: 'Log removed.',
  failed: "That didn't work. Try again.",

  wonBack: (n: number) => `Won back ${marks(n)}.`,
  nice: (days: number) => `Nice. Back ${days === 1 ? 'tomorrow' : `in ${days} days`}.`,
  dropped: (days: number) =>
    `Logged. It'll come back ${days === 1 ? 'tomorrow' : `in ${days} days`}.`,
  snoozed: (when: string) => `OK. Back ${when}.`,
  removed: 'Removed',
};

const REDO_REASON: Record<RedoReason, string | null> = {
  didnt_know: REASON_LABEL.didnt_know,
  careless: REASON_LABEL.careless,
  misread: REASON_LABEL.misread,
  unknown: null,
};

export const REDO_COPY = {
  title: 'Redo list',
  titleFor: (paper: string) => `Redo list · ${paper}`,
  sub: "Questions you dropped marks on. Get them right a few times and they're banked.",
  due: (n: number) => `Ready to redo: ${n}`,
  comingUp: (n: number) => `Coming up: ${n}`,
  wonBack: (n: number) => `Won back: ${marks(n)}`,
  /** "Lost 7 of 9", or "Lost 7 marks" when we don't know what it was worth. */
  lost: (lost: number, outOf: number, reason: RedoReason) =>
    [outOf > lost ? `Lost ${lost} of ${outOf}` : `Lost ${marks(lost)}`, REDO_REASON[reason]]
      .filter(Boolean)
      .join(' · '),
  step: (i: number, n: number) => `Redo ${i} of ${n}`,
  retry: (n: number) => `Try ${n}`,
  openPaper: 'Open paper ↗',
  markScheme: 'Mark scheme ↗',
  full: 'Got full marks',
  some: 'Dropped some',
  notNow: 'Not now',
  remove: 'Remove',
  cancel: 'Cancel',
  a11y: (action: string, title: string) => `${action}: ${title}`,
  /** A quick log: the student redoes only what went wrong. */
  quickJob: 'Redo only the questions you dropped these on.',
  tooManyBack: (lost: number) => `You dropped ${marks(lost)}, so that's the most you can get back.`,
  tryTitle: (label: string, lost: number, outOf: number) =>
    outOf > lost
      ? `${label}: how many this time?`
      : lost === 1
        ? 'Did you get the mark back?'
        : `How many of the ${marks(lost)} did you get back?`,
  when: (days: number) => (days <= 0 ? 'later today' : days === 1 ? 'tomorrow' : `in ${days} days`),
  won: (n: number) => `+${n}`,
  empty: 'Nothing to redo. Log some marks and the questions you drop show up here.',
  noneDue: 'Nothing to redo right now.',
};
