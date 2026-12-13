/**
 * "Kind rhythm" reminder schedule — pure functions, no Expo imports, fully unit-tested
 * (src/services/notifications/__tests__/reminderSchedule.test.ts).
 *
 * notificationService.ts loads storage, calls these, and hands the result to expo-notifications.
 *
 * Rules (founder-approved, org/DECISIONS.md batch 2):
 * - Rolling one-shot reminders for the next WINDOW_DAYS days, rebuilt on app open,
 *   on background and after every log, redo or rating.
 * - Each names what is on Today for that day; otherwise gentle generic copy.
 * - Fires at the student's usual time (default 18:00, clamped to 07:00–21:30).
 * - After 2 delivered reminders in a row with nothing done: every other day, said kindly once.
 * - The last reminder is the evening BEFORE the last exam: nothing on or after exam day
 *   (founder, DECISIONS batch 4). Nothing on rest days. Nothing today once they've done something.
 * - The optional extra reminder (student-chosen time) follows exactly the same day rules.
 */
import type { Activity } from './activity';
import type { MarkEntry, RedoItem } from '../../types/marks';
import type { ExamDate } from '../../types/models';
import {
  BACKOFF_REMINDER,
  GENERIC_REMINDERS,
  PLANNED_REMINDERS,
  WEEKLY_FRESH_START,
  WEEKLY_SUMMARY,
  WEEKLY_SUMMARY_REDOS,
  WEEKLY_SUMMARY_WON_BACK,
} from '../../notifications/messages';
import { marksStats } from '../../utils/marksReadiness';
import { isStudyDay } from '../../utils/studyDays';
import { weekStartOf } from '../../utils/weeklyCard';

export const WINDOW_DAYS = 10;
export const DEFAULT_MINUTES = 18 * 60; // 18:00
export const EARLIEST_MINUTES = 7 * 60; // 07:00
export const LATEST_MINUTES = 21 * 60 + 30; // 21:30
export const BACKOFF_AFTER = 2; // ignored reminders before every-other-day
export const MIN_SAMPLE_DAYS = 3; // check-in days needed before we trust the learned time
export const LEARN_LOOKBACK_DAYS = 28;
export const ROUND_TO_MINUTES = 15;
export const WEEKLY_HOUR = 20; // Sunday 8pm

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReminderData = { type: 'reminder' } | { type: 'weekly' } | { type: 'extra' };

export type ScheduledMessage = {
  date: Date;
  title: string;
  body: string;
  data: ReminderData;
};

export type ReminderSlot = ScheduledMessage & {
  /** True for the single "every other day for now" reminder. */
  backoff: boolean;
};

export type ReminderInput = {
  now: Date;
  /** Logs, redos, blurts and ratings (activity.ts). */
  activity: Activity[];
  /** Mon=0 … Sun=6. No reminder on the other days. Absent = every day. */
  studyDays?: readonly number[];
  /** 'YYYY-MM-DD' → what Today asks for that day (todayReminder.ts). Missing days get generic copy. */
  summaries?: ReadonlyMap<string, string>;
  examDates?: ExamDate[];
  /** Fire times (ms) of main reminders already delivered, from NE_REMINDER_STATE_V1. */
  sentTimes: number[];
  /**
   * Fire at this local time (minutes after midnight) instead of the learned usual time.
   * Used for the extra reminder; every day rule (check-in, rest day, exams, back-off) still applies.
   */
  atMinutes?: number;
};

// ── Small date helpers (local time) ─────────────────────────────────────────

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfDay(d: Date): Date {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s;
}

function addDays(d: Date, n: number): Date {
  const s = new Date(d);
  s.setDate(s.getDate() + n);
  return s;
}

/** Whole local days from a to b (DST-safe: compares calendar dates, not ms / 24h). */
function dayDiff(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY_MS);
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

function pick<T>(arr: T[], seed: number): T {
  return arr[((seed % arr.length) + arr.length) % arr.length];
}

/** "Algebra: Quadratics" → "Quadratics". Catalogue names carry a "Domain: " prefix. */
export function shortTopicName(name: string): string {
  const i = name.indexOf(': ');
  return i > 0 && i < name.length - 2 ? name.slice(i + 2) : name;
}

// ── Usual time ───────────────────────────────────────────────────────────────

/**
 * Learns the student's usual time from what they did on this device: the median of the
 * first check-in of each day over the last 28 days, rounded down to 15 min.
 * Fewer than 3 check-in days → 18:00. Always clamped to 07:00–21:30.
 */
export function learnUsualMinutes(activity: Activity[], now: Date): number {
  const since = now.getTime() - LEARN_LOOKBACK_DAYS * DAY_MS;
  const firstPerDay = new Map<string, number>();
  for (const a of activity) {
    if (a.ts < since || a.ts > now.getTime()) continue;
    const d = new Date(a.ts);
    const key = toISODate(d);
    const mins = d.getHours() * 60 + d.getMinutes();
    const prev = firstPerDay.get(key);
    if (prev === undefined || mins < prev) firstPerDay.set(key, mins);
  }
  const samples = [...firstPerDay.values()].sort((x, y) => x - y);
  if (samples.length < MIN_SAMPLE_DAYS) return DEFAULT_MINUTES;

  const mid = Math.floor(samples.length / 2);
  const median =
    samples.length % 2 ? samples[mid] : Math.round((samples[mid - 1] + samples[mid]) / 2);
  const rounded = Math.floor(median / ROUND_TO_MINUTES) * ROUND_TO_MINUTES;
  return Math.min(LATEST_MINUTES, Math.max(EARLIEST_MINUTES, rounded));
}

// ── Exams ───────────────────────────────────────────────────────────────────

/** Latest exam date (YYYY-MM-DD), or null when none are set. */
export function lastExamISO(examDates?: ExamDate[]): string | null {
  if (!examDates?.length) return null;
  const sorted = examDates.map((e) => e.date).sort();
  return sorted[sorted.length - 1] ?? null;
}

/** True once every exam date is in the past. */
export function examsAreOver(examDates: ExamDate[] | undefined, now: Date): boolean {
  const last = lastExamISO(examDates);
  return last !== null && toISODate(now) > last;
}

/**
 * True from the day of the last exam onwards: no reminders and no weekly summary.
 * The final reminder is the evening before the last exam.
 */
export function remindersAreOver(examDates: ExamDate[] | undefined, now: Date): boolean {
  const last = lastExamISO(examDates);
  return last !== null && toISODate(now) >= last;
}

// ── Back-off ────────────────────────────────────────────────────────────────

/** Delivered main reminders since the student's last check-in. */
export function ignoredSinceLastActivity(
  sentTimes: number[],
  activity: Activity[],
  now: Date,
): number {
  const lastActive = activity.reduce((m, a) => Math.max(m, a.ts), 0);
  return sentTimes.filter((t) => t > lastActive && t <= now.getTime()).length;
}

// ── Main schedule ───────────────────────────────────────────────────────────

/**
 * Builds the next WINDOW_DAYS of main reminders. Assumes nothing is done after `now`
 * (a log, redo or rating triggers a rebuild), so back-off is simulated forward: a student who stops
 * opening the app gets 2 daily reminders, then every other day, then silence when the
 * window runs out. That silence is deliberate.
 */
export function buildReminderSchedule(input: ReminderInput): ReminderSlot[] {
  const { now, activity, studyDays, examDates } = input;
  if (remindersAreOver(examDates, now)) return [];

  const usual = learnUsualMinutes(activity, now);
  const fireMinutes = input.atMinutes ?? usual;
  const lastExam = lastExamISO(examDates);
  const today = startOfDay(now);
  const todayISO = toISODate(today);
  const activeToday = activity.some((a) => toISODate(new Date(a.ts)) === todayISO);

  let ignored = ignoredSinceLastActivity(input.sentTimes, activity, now);
  const lastActive = activity.reduce((m, a) => Math.max(m, a.ts), 0);
  const lastSent = input.sentTimes
    .filter((t) => t > lastActive && t <= now.getTime())
    .sort((a, b) => b - a)[0];
  let lastSlotDay: number | null =
    lastSent !== undefined ? dayDiff(today, new Date(lastSent)) : null;

  const slots: ReminderSlot[] = [];
  for (let d = 0; d < WINDOW_DAYS; d++) {
    const day = addDays(today, d);
    const iso = toISODate(day);
    if (lastExam && iso >= lastExam) break; // last reminder = the evening before the last exam

    const fireAt = new Date(day);
    fireAt.setHours(Math.floor(fireMinutes / 60), fireMinutes % 60, 0, 0);
    if (fireAt.getTime() <= now.getTime()) continue;
    if (d === 0 && activeToday) continue;
    if (studyDays && !isStudyDay(iso, studyDays)) continue;
    if (ignored >= BACKOFF_AFTER && lastSlotDay !== null && d - lastSlotDay < 2) continue;

    const backoff = ignored === BACKOFF_AFTER;
    const seed = dayDiff(new Date(2026, 0, 1), day);
    let title: string;
    let body: string;

    const summary = input.summaries?.get(iso);
    if (summary) {
      const vars = { summary, when: fireMinutes >= 17 * 60 ? 'Tonight' : 'Today' };
      const msg = pick(PLANNED_REMINDERS, seed);
      title = fill(msg.title, vars);
      body = backoff ? BACKOFF_REMINDER.body : fill(msg.body, vars);
    } else {
      const msg = backoff ? BACKOFF_REMINDER : pick(GENERIC_REMINDERS, seed);
      title = msg.title;
      body = msg.body;
    }

    slots.push({ date: fireAt, title, body, data: { type: 'reminder' }, backoff });
    ignored++;
    lastSlotDay = d;
  }
  return slots;
}

/**
 * Extra reminder (student-chosen time) as rolling one-shots with the same day rules as the
 * main one: not after today's check-in, not on rest days, nothing on or after the last exam,
 * same back-off, silence when the window runs out. Skips days where it would land at the
 * same minute as the main reminder.
 */
export function buildExtraSchedule(
  input: Omit<ReminderInput, 'atMinutes'>,
  extraMinutes: number,
  extraMessage: { title: string; body: string },
  mainEnabled: boolean,
): ScheduledMessage[] {
  const usual = learnUsualMinutes(input.activity, input.now);
  if (mainEnabled && extraMinutes === usual) return [];
  return buildReminderSchedule({ ...input, atMinutes: extraMinutes }).map((s) => ({
    date: s.date,
    title: extraMessage.title,
    body: extraMessage.body,
    data: { type: 'extra' },
  }));
}

// ── Weekly summary ──────────────────────────────────────────────────────────

/** Next Sunday 20:00 strictly after `now` (today if it's Sunday before 8pm). */
export function nextWeeklySummaryDate(now: Date): Date {
  const target = startOfDay(now);
  target.setDate(target.getDate() + ((7 - target.getDay()) % 7));
  target.setHours(WEEKLY_HOUR, 0, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 7);
  return target;
}

/**
 * Weekly summary on marks, for the Mon–Sun week the notification lands in. Rebuilt on every app
 * open, log and redo, so the numbers are current when it fires. It never shows a score.
 * Zero week → a kind "fresh start" message, never "0 marks".
 * Returns null on or after the day of the last exam.
 */
export function buildWeeklySummary(
  marks: { entries: MarkEntry[]; redoItems: RedoItem[] },
  now: Date,
  examDates?: ExamDate[],
): ScheduledMessage | null {
  const date = nextWeeklySummaryDate(now);
  const last = lastExamISO(examDates);
  if (last && toISODate(date) >= last) return null;

  const start = weekStartOf(date).getTime();
  const { banked, wonBack, redone } = marksStats(marks, { start, end: date.getTime() });
  const seed = Math.round(start / (7 * DAY_MS));
  const plural = (n: number) => (n === 1 ? '' : 's');
  const vars = {
    banked: String(banked),
    bs: plural(banked),
    won: String(wonBack),
    redone: String(redone),
    rs: plural(redone),
  };
  const pool =
    banked > 0 && wonBack > 0
      ? WEEKLY_SUMMARY_WON_BACK
      : banked > 0
        ? WEEKLY_SUMMARY
        : redone > 0
          ? WEEKLY_SUMMARY_REDOS
          : WEEKLY_FRESH_START;
  const msg = pick(pool, seed);
  return {
    date,
    title: fill(msg.title, vars),
    body: fill(msg.body, vars),
    data: { type: 'weekly' },
  };
}
