import { paperShortLabel } from '../data/paperMap';
import { EXAM_DETAIL_COPY, durationLabel } from './readinessCopy';
import { subjectDisplayName } from '../utils/subjectDisplay';
import { paperRowFor, type MarksModel, type PaperMarks } from '../utils/marksReadiness';
import { seriesLabel } from '../utils/series';
import { isQuickRedo } from '../utils/redo';
import { topicChipLabels } from '../utils/topicLabel';
import { toISODate } from '../utils/examDates';
import type { RedoItem } from '../types/marks';
import type { TodayItem } from '../types/today';

/**
 * Today tab strings (org/specs/2.0-beta/ux.md §4). Papers are named with their subject
 * ("Maths P3", or "Biology" when we don't split it): "P1" alone means nothing with four subjects.
 */

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "Maths P3"; "Biology" for a subject we don't split into papers. */
export function paperLabel(row: Pick<PaperMarks, 'subjectName' | 'paper'>): string {
  return EXAM_DETAIL_COPY.navTitle(subjectDisplayName(row.subjectName), paperShortLabel(row.paper));
}

/** "Sun 3 Jan" */
export function shortDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
}

/** What tells one redo from another: "Differentiation, Moments · logged Tue 8 Dec". */
export function redoDetail(redo: RedoItem, model: MarksModel): string {
  const row = paperRowFor(model, redo);
  const labels = topicChipLabels(row?.topics ?? []);
  const topics = redo.topicIds.flatMap((id) => labels.get(id) ?? []);
  const named = topics.slice(0, 2).join(', ');
  const more = topics.length > 2 ? ` +${topics.length - 2}` : '';
  const ts = model.entries.find((e) => e.id === redo.entryId)?.ts ?? redo.createdAt;
  const logged = `logged ${shortDay(toISODate(new Date(ts)))}`;
  return named
    ? `${named}${more} · ${logged}`
    : `${logged.charAt(0).toUpperCase()}${logged.slice(1)}`;
}

export const TODAY_COPY = {
  title: 'Today',
  weekday: (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' }),
  /** Under the title: "Saturday, about 45 minutes". */
  header: (iso: string, mins: number) => `${TODAY_COPY.weekday(iso)}, about ${mins} minutes`,
  weekA11y: (days: number) => `You did some work on ${plural(days, 'day')} this week`,
  weekHeader: 'This week',
  weekBanked: (n: number) => (n === 1 ? 'mark banked' : 'marks banked'),
  weekWonBack: (n: number) => (n === 1 ? 'mark won back' : 'marks won back'),
  change: 'Change',
  about: (mins: number) => `about ${mins} min`,
  doneLog: 'Done? Log it',
  startTimer: 'Start timer',
  redoIt: 'Open redo',
  openPapers: 'Open past papers ↗',
  /** "Oct 2025" → the exact question paper on the board's site. */
  openPaper: (series: string) => `Open the ${series} paper ↗`,
  markScheme: 'Mark scheme ↗',
  notNow: 'Not now',
  notNowA11y: 'Not now. Swap this paper for shorter work today',
  notNowHint:
    'No time for a whole paper? Tap "Not now" and you\'ll get shorter work today. It comes back in a few days.',
  done: 'Done',
  allDone: 'Today: all done. Nice.',
  allDoneMore: "Fancy more? Log anything you've done.",
  restDay: 'Rest day. Enjoy it.',
  restDayBody: (nextDay: string) =>
    `Nothing planned today. Next study day: ${TODAY_COPY.weekday(nextDay)}.`,
  /** Until the student has picked their own days: what Today is for, instead of "Rest day". */
  planWeek: 'Plan your week',
  planWeekShort: 'Pick your study days. Today then lists what to do on each one.',
  planWeekBody:
    'Pick the days you want to revise, and for how long. Today then lists what to do on each one: past papers, topics to practise and questions to win back.',
  planWeekCta: 'Pick my days',
  planWeekSave: 'Save my week',
  light: (paper: string, logged: boolean) =>
    `Light day before ${paper}. ${logged ? "You've done the work." : 'Keep it easy tonight.'}`,
  examDay: (papers: string[]) => `${papers.join(' and ')} today. Good luck.`,
  examDayBody: 'Nothing else on the list today.',
  examsDone: "That's your exams done.",
  examsDoneBody: "Got resits or next year's dates? Add them in Exam dates.",
  noDates: 'Add your exam dates and Today works back from them.',
  addDates: 'Add dates',
  nothing: 'Nothing lined up for today.',
  nothingBody: 'Done some questions anyway? Log them and your bars move.',
  logMarks: 'Log marks',
  noSubjectsTitle: 'No subjects yet',
  noSubjectsBody: "Add the subjects you're sitting and Today fills up.",
  noSubjectsCta: 'Add subjects',
  examsHeader: 'Your exams',
  examDays: (days: number) =>
    days === 0 ? 'today' : days === 1 ? 'tomorrow' : `${plural(days, 'day')}`,
  examRow: (when: string, percent: number, redos: number) =>
    [when, `ready ${percent}%`, redos > 0 ? `redo ${redos}` : null].filter(Boolean).join(' · '),
  /** No % yet: "25 days · 15 more · start with a first go" ("N more" as on Ready). */
  examRowEarly: (when: string, marksToShow: number, started: boolean) =>
    [when, started ? `${marksToShow} more` : null, 'start with a first go']
      .filter(Boolean)
      .join(' · '),
  nextTimed: (day: string | null) => (day ? `next timed paper: ${day}` : 'next timed paper: today'),
  /** One line on Ready. */
  ready: (count: number, mins: number) => `Today: ${plural(count, 'thing')} · ${mins} min`,
  readyStart: 'Start',
};

export type TodayItemText = { title: string; body: string };

/** Everything a Today card says. Null when the paper or redo has gone since the list was made. */
export function todayItemText(item: TodayItem, model: MarksModel): TodayItemText | null {
  const row = paperRowFor(model, item);
  if (!row) return null;
  const paper = paperLabel(row);
  const series = 'series' in item && item.series ? ` ${seriesLabel(item.series)}` : '';

  switch (item.type) {
    case 'redo': {
      const redo = model.redoItems.find((r) => r.id === item.redoItemId);
      if (!redo) return null;
      const from = redo.series ? ` ${seriesLabel(redo.series)}` : '';
      const quick = isQuickRedo(redo);
      // "Q6 (9 marks)", "Q4–7", or "6 marks you dropped" (logged without question numbers).
      const worth = !quick && redo.outOf > redo.lostAtLog ? ` (${plural(redo.outOf, 'mark')})` : '';
      const which = redo.label.startsWith('Q') ? ` ${redo.label}${worth}` : `, ${redo.label}`;
      return {
        title: `Redo · ${paper}${from}${which}`,
        body: `${redoDetail(redo, model)}. ${quick ? 'Only the questions you dropped marks on.' : 'Same question, fresh page.'}`,
      };
    }
    case 'drill': {
      const labels = topicChipLabels(row.topics);
      const topic = labels.get(item.topicId);
      if (!topic) return null;
      return {
        title: `Practise · ${topic}`,
        body: `${paper}: 15–20 marks of past questions on this. Any year.`,
      };
    }
    case 'timed':
      return {
        title: `Timed paper · ${paper}${series}`,
        body: row.paper.durationMins
          ? `${durationLabel(row.paper.durationMins)}, exam conditions. Log it as a whole paper after.`
          : 'Exam conditions. Log it as a whole paper after.',
      };
    case 'find_level':
      return {
        title: `First go · ${paper}${series}`,
        body: item.half
          ? `${item.upToQuestion ? `Half of it: Q1–${item.upToQuestion}` : 'Half of it: the first half'}. Tells us where your marks go. Untimed is fine.`
          : 'One past paper tells us where your marks go. Untimed is fine.',
      };
    case 'timing':
      return {
        title: `Last 3 questions of ${paper}${series}, ${item.minutes} min`,
        body: 'Only the last few, against the clock.',
      };
    case 'review':
      return {
        title: model.redoItems.some((r) => r.status === 'open' && paperRowFor(model, r) === row)
          ? `Look over your redo list for ${paper}`
          : `Look over your notes for ${paper}`,
        body: 'Nothing new tonight.',
      };
  }
}

/** "about 25 min", "about 1h 30m". */
const aboutTime = (mins: number) =>
  mins >= 60 ? `about ${durationLabel(mins)}` : `about ${mins} min`;

/** Next up's time: "about 25 min"; the last 3 questions are timed, so exactly "20 min". */
export function nextUpTime(item: TodayItem): string {
  return item.type === 'timing' ? `${item.minutes} min` : aboutTime(item.minutes);
}

/**
 * Next up on Ready: the item as one action, "Do Q1–5 of Maths P1 Oct 2025". Its time goes on
 * Next up's small line (nextUpTime), so large text never cuts it off.
 * Null when the paper or redo has gone since the list was made (same as todayItemText).
 */
export function nextUpTitle(item: TodayItem, model: MarksModel): string | null {
  const row = paperRowFor(model, item);
  if (!row) return null;
  const paper = paperLabel(row);
  const series = 'series' in item && item.series ? ` ${seriesLabel(item.series)}` : '';
  switch (item.type) {
    case 'redo': {
      const redo = model.redoItems.find((r) => r.id === item.redoItemId);
      if (!redo) return null;
      const from = redo.series ? ` ${seriesLabel(redo.series)}` : '';
      return redo.label.startsWith('Q')
        ? `Redo ${redo.label} of ${paper}${from}`
        : `Redo ${paper}${from}, ${redo.label}`;
    }
    case 'drill': {
      const topic = topicChipLabels(row.topics).get(item.topicId);
      return topic ? `Practise ${topic} (${paper})` : null;
    }
    case 'timed':
      return `Sit ${paper}${series} timed`;
    case 'find_level':
      return !item.half
        ? `Do ${paper}${series}`
        : item.upToQuestion
          ? `Do Q1–${item.upToQuestion} of ${paper}${series}`
          : `Do the first half of ${paper}${series}`;
    case 'timing':
      return `Do the last 3 questions of ${paper}${series}`;
    case 'review':
      return null;
  }
}
