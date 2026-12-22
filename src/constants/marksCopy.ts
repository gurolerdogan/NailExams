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
  noSubjects: 'Add a subject to log your marks.',
  addSubjects: 'Add subjects',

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
  questionsPick: (count: number) => `Tap the questions you did (Q1–Q${count})`,
  questionsPicked: (n: number, count: number, worth: number) =>
    `${n} of ${count} questions · ${marks(worth)}`,
  questionWorth: (n: number) => marks(n),
  questionPickA11y: (q: number, worth: number) => `Question ${q}, ${marks(worth)}`,

  got: 'You got',
  outOfField: 'out of',
  gotA11y: (v: string) => `Marks you got: ${v || 'empty'}`,
  outOfA11y: (v: string) => `Out of: ${v || 'empty'}`,
  deleteKey: 'Delete',
  nextKey: 'Next field',
  /** Fills in full marks. */
  allKey: (n: number) => `All ${n}`,
  allKeyA11y: (n: number) => `All ${marks(n)}`,

  next: 'Next',
  addTopic: 'Add a topic',
  save: (got: number, outOf: number) => `Save · ${got}/${outOf}`,
  saveBlank: 'Save',
  saveFull: 'Save · full marks',

  errors: {
    got_over: (outOf: number) => `That's more than ${outOf}.`,
    out_of_zero: 'Out of needs to be at least 1.',
    out_of_max: 'Out of can be 200 at most.',
    missing: 'Put in what you got and what it was out of.',
    paper: 'Pick a paper first.',
    save: "That didn't save. Try again.",
  },

  topicsTitle: (n: number) => `You dropped ${marks(n)}`,
  topicsTitleFull: 'Full marks. Which topic?',
  whatTopic: 'What was it on?',
  topicsSub: 'Tap the topics. Not sure? Just save.',
  whatWentWrong: 'What went wrong? (optional)',
  /** When several topics or questions are picked. */
  whatWentWrongOn: (what: string) => `${what}: what went wrong? (optional)`,
  /** Papers whose questions are labelled: the topics follow from the questions. */
  whichDropped: 'Which questions did you drop marks on?',
  whichDroppedSub: 'Tap them. Not sure? Just save.',
  toPlace: (n: number) => `${n} left to place. Not sure? Just save.`,
  /** A question on two topics. */
  whichTopic: (q: string) => `Q${q}: which topic? (optional)`,
  showReasonA11y: (what: string) => `${what}: say what went wrong`,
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
  /** Subjects with one paper only, under the others. */
  moreSubjects: 'More subjects',
  yearTitle: (paper: string) => `${paper}: which year?`,
  /** Years we have no paper to open for. */
  otherYears: 'Other years',
  openPapers: 'Open past papers ↗',
  /** "Oct 2025" → the exact question paper on the board's site. */
  openPaper: (series: string) => `Open the ${series} paper ↗`,
  questionPaper: 'Question paper ↗',
  markScheme: 'Mark scheme ↗',
  done: 'Done',

  edit: 'Edit',
  editTotalA11y: (score: string) => `${score}. Double tap to change your marks.`,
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
  lostField: 'dropped',
  ofField: 'of (optional)',
  lostFieldA11y: (v: string) => `Marks dropped: ${v || 'empty'}`,
  ofFieldA11y: (v: string) => `Question worth: ${v || 'empty'}`,
  lostMissing: 'Put in how many marks you dropped.',
  whereTitle: (q: string, n: number) => `Q${q}: ${marks(n)} dropped`,
  questionTitle: (q: string, worth: number) => `Q${q} · ${marks(worth)}`,
  removeQuestion: 'Remove',
  row: (q: string, lost: number, outOf: number | undefined, topic?: string, reason?: string) =>
    [`Q${q} dropped ${lost}${outOf ? ` of ${outOf}` : ''}`, topic, reason]
      .filter(Boolean)
      .join(' · '),
  allPlaced: (n: number) => `That's all ${n} of the marks you dropped.`,
  placedOver: (a: number, b: number) =>
    `Your questions add up to ${a}, but the total says ${b} dropped. Worth a quick look.`,

  discardTitle: 'Discard this log?',
  discard: 'Discard',
  keepEditing: 'Keep editing',
};

/** These questions of this paper are in the mark bank already (RepeatStep). */
export const REPEAT_COPY = {
  title: (questions: string) => `Did you do ${questions} again?`,
  titleSome: 'Did you do some of these again?',
  thisPaper: 'this paper',
  whole: 'Whole paper',
  line: (what: string, day: string, got: number, outOf: number) =>
    `Last time: ${what}, ${day}, ${got}/${outOf}`,
  again: 'Yes, a second go',
  againBody: 'Extra marks count as won back.',
  same: "No, I'm fixing my old log",
  sameScore: (before: string, now: string) => `${before} becomes ${now}.`,
  sameReplace: 'This replaces your old log.',
  sameOpen: "Opens your old log. The marks you just typed won't be saved.",
  redo: 'I only redid the ones I dropped',
  redoBody: 'Score them on your redo list.',
};

/** Picking the year of a timed paper (TimedPaperSheet). */
export const TIMED_PICK_COPY = {
  /** Under a year, and for VoiceOver after it. */
  done: 'done',
  toTimer: 'Go to the timer',
  use: 'Use this one',
  change: 'Choose another year',
};

export const TOAST_COPY = {
  undo: 'Undo',
  /**
   * After a log. `paper` = "Maths P1 Oct 2025", so a wrong year is easy to spot. `redo` = redo items
   * made, `redoMarks` = the dropped marks in them.
   */
  logged: (x: {
    got: number;
    outOf: number;
    kind: 'quick' | 'paper';
    paper: string;
    redo: number;
    redoMarks: number;
  }) => {
    const on = x.paper ? ` on ${x.paper}` : '';
    if (x.got === x.outOf && x.redo === 0) return `Full marks. Banked ${x.got}${on}.`;
    const head = x.got > 0 ? `Banked ${marks(x.got)}${on}.` : `Logged${on}.`;
    if (x.redo === 0) return head;
    if (x.kind === 'paper') return `${head} ${x.redo} question${s(x.redo)} on your redo list.`;
    const dropped = x.outOf - x.got;
    if (x.redoMarks < dropped)
      return `${head} ${x.redoMarks} of the ${dropped} you dropped ${x.redoMarks === 1 ? 'is' : 'are'} on your redo list.`;
    return `${head} The ${dropped === 1 ? 'one' : dropped} you dropped ${dropped === 1 ? 'is' : 'are'} on your redo list.`;
  },
  /** After a second go on the same questions: only new questions and extra marks count. */
  secondGo: (banked: number, wonBack: number, redo: number, paper: string) =>
    [
      `${
        [
          banked > 0 ? `Banked ${marks(banked)}` : null,
          wonBack > 0 ? `${banked > 0 ? 'won' : 'Won'} back ${marks(wonBack)}` : null,
        ]
          .filter(Boolean)
          .join(' and ') || 'Logged'
      }${paper ? ` on ${paper}` : ''}.`,
      banked + wonBack === 0 ? 'No extra marks this time.' : null,
      redo > 0 ? 'What you dropped is on your redo list.' : null,
    ]
      .filter(Boolean)
      .join(' '),
  updated: 'Log updated.',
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
  /** "Dropped 7 of 9", or "Dropped 7 marks" when we don't know what it was worth. */
  lost: (lost: number, outOf: number, reason: RedoReason) =>
    [outOf > lost ? `Dropped ${lost} of ${outOf}` : `Dropped ${marks(lost)}`, REDO_REASON[reason]]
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
