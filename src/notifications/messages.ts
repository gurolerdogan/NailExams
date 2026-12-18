/**
 * Push notification copy. Edit freely, but follow org/BRAND_VOICE.md:
 * short, specific, warm. Never shame, guilt, fear or loss aversion (UK Children's Code):
 * no "don't break your streak", no "you're falling behind", no fake urgency.
 *
 * Placeholders:
 *   {summary} what Today asks for: "1 redo + practice on Moments (Maths)"
 *   {when}    "Tonight" (usual time 17:00+) or "Today"
 *   {banked} {won} {redone}   weekly counts; {bs} {rs} plural suffixes for banked / redone
 */

export type NotificationMessage = {
  title: string;
  body: string;
};

/** Main reminder when Today has something to name that day. */
export const PLANNED_REMINDERS: NotificationMessage[] = [
  { title: '{when}: {summary}', body: 'Do what you can. Half of it counts.' },
  { title: '{when}: {summary}', body: 'Past paper, pen, off you go.' },
  { title: '{when}: {summary}', body: 'Then log what you got. That part takes a minute.' },
  { title: '{when}: {summary}', body: 'Ready when you are.' },
];

/** Main reminder when there is nothing to name. */
export const GENERIC_REMINDERS: NotificationMessage[] = [
  { title: 'NailExams', body: 'Got ten minutes? A few past-paper questions is plenty.' },
  { title: 'NailExams', body: 'Done some questions lately? Log what you got.' },
  { title: 'NailExams', body: 'Not sure where to start? Open Today.' },
  { title: 'NailExams', body: 'Any paper, any question. They all count.' },
];

/**
 * Sent once, on the first reminder after two in a row went by with nothing done.
 * From then on reminders come every other day until the student does something again.
 */
export const BACKOFF_REMINDER: NotificationMessage = {
  title: 'NailExams',
  body: "We'll nudge you every other day for now. Come back whenever suits you.",
};

/** The user-chosen extra reminder (rolling one-shots; generic so it doesn't repeat the main one). */
export const EXTRA_REMINDERS: NotificationMessage[] = [
  { title: 'NailExams', body: 'Your reminder: a few questions whenever you’re ready.' },
];

/** A timed paper's countdown ended (paperAlarm.ts). Neutral: it can show on a locked screen. */
export const PAPER_END: NotificationMessage = {
  title: "Time's up",
  body: "Log your marks when you're ready.",
};

/** Weekly summary, Sunday 8pm, when marks were banked that week. Never a score or a %. */
export const WEEKLY_SUMMARY: NotificationMessage[] = [
  { title: 'Your week in NailExams', body: '{banked} mark{bs} banked. Tap to see your week.' },
  { title: 'Week done', body: '{banked} mark{bs} banked this week. Tap to see it.' },
];

/** Marks banked and some won back through redos. */
export const WEEKLY_SUMMARY_WON_BACK: NotificationMessage[] = [
  {
    title: 'Your week in NailExams',
    body: '{banked} mark{bs} banked, {won} won back. Tap to see your week.',
  },
  { title: 'Nice week', body: 'You won back {won} of the marks you dropped. Tap to see it.' },
];

/** A week of redos only. */
export const WEEKLY_SUMMARY_REDOS: NotificationMessage[] = [
  { title: 'Your week in NailExams', body: '{redone} question{rs} redone. Tap to see your week.' },
];

/** Nothing logged that week: a fresh start, never a telling-off. */
export const WEEKLY_FRESH_START: NotificationMessage[] = [
  { title: 'New week, fresh start', body: 'A few past-paper questions is all it takes.' },
  { title: 'New week, fresh start', body: 'Pick a paper, do the first three questions, log them.' },
];
