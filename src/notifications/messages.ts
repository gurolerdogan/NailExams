/**
 * Push notification copy. Edit freely, but follow org/BRAND_VOICE.md:
 * short, specific, warm. Never shame, guilt, fear or loss aversion (UK Children's Code):
 * no "don't break your streak", no "you're falling behind", no fake urgency.
 *
 * Placeholders:
 *   {topic}   topic name             {subject} subject name
 *   {when}    "Tonight" (usual time 17:00+) or "Today"
 *   {more}    " 1 more planned too." or ""   (other topics planned that day)
 *   {checkins} {green} {topics}      weekly summary counts
 *   {s} {gs} {ts}                    plural suffixes for checkins / green / topics
 */

export type NotificationMessage = {
  title: string;
  body: string;
};

/** Main reminder when the plan has a topic that day. Title carries the topic. */
export const PLANNED_REMINDERS: NotificationMessage[] = [
  { title: '{when}: {topic} ({subject})', body: 'One focused session is plenty.{more}' },
  { title: '{when}: {topic} ({subject})', body: 'Ready when you are. Ten minutes counts.{more}' },
  { title: '{when}: {topic} ({subject})', body: 'Have a go, then rate how it felt.{more}' },
  { title: '{when}: {topic} ({subject})', body: 'Quick session, honest rating, done.{more}' },
];

/**
 * 2.0 "Prove it": main reminder when the plan has a topic that day and blurting is on
 * (`blurt_enabled` flag, fail-open). Invites a blurt; no pressure, no loss aversion, no "!".
 */
export const BLURT_PLANNED_REMINDERS: NotificationMessage[] = [
  {
    title: '{when}: {topic} ({subject})',
    body: 'Write what you remember, then check your notes.{more}',
  },
  {
    title: '{when}: {topic} ({subject})',
    body: 'Notes away. What do you remember? 3 minutes.{more}',
  },
  { title: '{when}: {topic} ({subject})', body: 'Rate it, then prove it. 3 minutes.{more}' },
  { title: '{when}: {topic} ({subject})', body: 'Quick blurt, honest mark, done.{more}' },
];

/** Main reminder when there is no plan for that day (or no plan at all). */
export const GENERIC_REMINDERS: NotificationMessage[] = [
  { title: 'NailExams', body: 'Pick one topic and see how it feels.' },
  { title: 'NailExams', body: 'Got ten minutes? One topic is plenty.' },
  { title: 'NailExams', body: 'Fancy a quick check-in? Any topic counts.' },
  { title: 'NailExams', body: 'Know what to revise today: open your plan.' },
];

/**
 * Sent once, on the first reminder after two in a row went by without a check-in.
 * From then on reminders come every other day until the student checks in again.
 */
export const BACKOFF_REMINDER: NotificationMessage = {
  title: 'NailExams',
  body: "We'll nudge you every other day for now. Come back whenever suits you.",
};

/** The user-chosen extra reminder (rolling one-shots; generic so it doesn't repeat the main one). */
export const EXTRA_REMINDERS: NotificationMessage[] = [
  { title: 'NailExams', body: 'Your reminder: a quick session whenever you’re ready.' },
];

/** Weekly summary, Sunday 8pm, when the week had at least one check-in. */
export const WEEKLY_SUMMARY: NotificationMessage[] = [
  {
    title: 'Your week in NailExams',
    body: '{checkins} check-in{s} across {topics} topic{ts}. Tap to see your week.',
  },
  {
    title: 'Week done',
    body: '{checkins} check-in{s} this week. Tap to see what you covered.',
  },
];

/** Weekly summary variant when topics turned green that week. */
export const WEEKLY_SUMMARY_GREEN: NotificationMessage[] = [
  {
    title: 'Your week in NailExams',
    body: '{green} topic{gs} turned green this week. Tap to see your week.',
  },
  {
    title: 'Nice week',
    body: '{green} topic{gs} went green from {checkins} check-in{s}. Tap to see them.',
  },
];

/** Weekly summary for a week with no check-ins: a fresh start, never a telling-off. */
export const WEEKLY_FRESH_START: NotificationMessage[] = [
  { title: 'New week, fresh start', body: 'One topic is all it takes to get going.' },
  { title: 'New week, fresh start', body: 'Pick something you half-know and give it ten minutes.' },
];
