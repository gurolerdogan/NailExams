export { durationLabel } from './readinessCopy';

/** SessionScreen: timed papers, "Blurt it" and "Rate how it feels" (org/specs/2.0-beta/ux.md §5). */
export const SESSION_COPY = {
  tagTimed: 'Timed paper',
  tagTiming: 'Last 3 questions',
  tagBlurt: 'Blurt it',
  tagRate: 'How it feels',

  timedBody:
    "Paper in front of you, notes away. Press Start when you're ready. You can pause if you have to.",
  timingBody: "Just the last 3 questions, against the clock. Press Start when you're ready.",
  start: 'Start',
  openPapers: 'Open past papers ↗',
  /** "Oct 2025" → the exact question paper on the board's site. */
  openPaper: (series: string) => `Open the ${series} paper ↗`,
  markScheme: 'Mark scheme ↗',
  notNow: 'Not now',
  background: 'Keeps running in the background. Lock your phone if you like.',
  backgroundAlert: "Lock your phone if you like. You'll get a notification when time's up.",
  noAlert: "Notifications are off for NailExams, so you won't get an alert when time's up.",
  openSettings: 'Turn them on in Settings',
  finishEarly: 'Finished early',
  finishTopic: "I'm done revising",
  stop: "Stop, don't log it",

  finishedTitle: 'Done. Nice.',
  finishedBody: 'Mark it with the mark scheme, then log it as a whole paper.',
  finishedTimingBody: 'Mark them with the mark scheme, then log what you got.',
  logIt: 'Log it',
  logLater: "I'll log it later",

  feelTitle: 'How does this topic feel?',
  feelBlurt: '1 = no idea, 5 = nailed it. Then see what you can write down.',
  feelRate: "1 = no idea, 5 = nailed it. It's just a feeling: only marks move your bars.",
  blurt: 'Blurt it',
  timeIt: (mins: number) => `Revise it first? Time it · ${mins} min`,
  yourPages: 'Your pages for this topic ›',
  save: 'Save',
  saving: 'Saving…',
  savedTitle: 'Saved.',
  savedSub: 'Log a few past questions on it and your bars move too.',
};

/** The app was closed while a timed paper was running (navigation/offerRunningPaper.ts). */
export const RUNNING_PAPER_COPY = {
  aPaper: 'Your timed paper',
  title: (paper: string) => `${paper} is still running`,
  pausedTitle: (paper: string) => `${paper} is paused`,
  body: (mins: number) => `About ${mins} min left. Carry on?`,
  carryOn: 'Carry on',
  overTitle: (paper: string) => `${paper}: time's up`,
  overBody: 'Mark it with the mark scheme, then log what you got.',
  logIt: 'Log it',
  stop: "Stop, don't log it",
  notNow: 'Not now',
};
