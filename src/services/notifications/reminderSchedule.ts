/**
 * "Kind rhythm" reminder schedule — pure functions, no Expo imports, fully unit-tested
 * (src/services/notifications/__tests__/reminderSchedule.test.ts).
 *
 * notificationService.ts loads storage, calls these, and hands the result to expo-notifications.
 *
 * Rules (founder-approved, org/DECISIONS.md batch 2):
 * - Rolling one-shot reminders for the next WINDOW_DAYS days, rebuilt on app open,
 *   on background and after every check-in.
 * - Each names that day's planned topic; otherwise gentle generic copy.
 * - Fires at the student's usual check-in time (default 18:00, clamped to 07:00–21:30).
 * - After 2 delivered reminders in a row with no check-in: every other day, said kindly once.
 * - The last reminder is the evening BEFORE the last exam: nothing on or after exam day
 *   (founder, DECISIONS batch 4). Nothing on plan rest days. Nothing today once they've checked in.
 * - The optional extra reminder (student-chosen time) follows exactly the same day rules.
 */
import type { PracticeAttempt } from '../../types/practice';
import type { WeeklyPlan } from '../../types/plan';
import type { ExamDate } from '../../types/models';
import {
  BACKOFF_REMINDER,
  BLURT_PLANNED_REMINDERS,
  GENERIC_REMINDERS,
  PLANNED_REMINDERS,
  WEEKLY_FRESH_START,
  WEEKLY_SUMMARY,
  WEEKLY_SUMMARY_GREEN,
} from '../../notifications/messages';
import { computeWeeklyStats, weekStartOf } from '../../utils/weeklyCard';

export const WINDOW_DAYS = 10;
export const DEFAULT_MINUTES = 18 * 60;      // 18:00
export const EARLIEST_MINUTES = 7 * 60;      // 07:00
export const LATEST_MINUTES = 21 * 60 + 30;  // 21:30
export const BACKOFF_AFTER = 2;              // ignored reminders before every-other-day
export const MIN_SAMPLE_DAYS = 3;            // check-in days needed before we trust the learned time
export const LEARN_LOOKBACK_DAYS = 28;
export const ROUND_TO_MINUTES = 15;
export const WEEKLY_HOUR = 20;               // Sunday 8pm

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReminderData =
  | { type: 'reminder'; topicId?: string; subjectId?: string }
  | { type: 'weekly' }
  | { type: 'extra' };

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
  attempts: PracticeAttempt[];
  plan: WeeklyPlan | null;
  topicNames: Map<string, string>;
  subjectNames: Map<string, string>;
  examDates?: ExamDate[];
  /** Fire times (ms) of main reminders already delivered, from NE_REMINDER_STATE_V1. */
  sentTimes: number[];
  /**
   * Fire at this local time (minutes after midnight) instead of the learned usual time.
   * Used for the extra reminder; every day rule (check-in, rest day, exams, back-off) still applies.
   */
  atMinutes?: number;
  /** 2.0: blurting is on (`blurt_enabled`, fail-open) → planned reminders invite a blurt. */
  blurt?: boolean;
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

// ── Usual check-in time ─────────────────────────────────────────────────────

/**
 * Learns the student's usual check-in time from local attempts: the median of the
 * first check-in of each day over the last 28 days, rounded down to 15 min.
 * Fewer than 3 check-in days → 18:00. Always clamped to 07:00–21:30.
 */
export function learnUsualMinutes(attempts: PracticeAttempt[], now: Date): number {
  const since = now.getTime() - LEARN_LOOKBACK_DAYS * DAY_MS;
  const firstPerDay = new Map<string, number>();
  for (const a of attempts) {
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
  const median = samples.length % 2 ? samples[mid] : Math.round((samples[mid - 1] + samples[mid]) / 2);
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
export function ignoredSinceLastCheckin(sentTimes: number[], attempts: PracticeAttempt[], now: Date): number {
  const lastCheckin = attempts.reduce((m, a) => Math.max(m, a.ts), 0);
  return sentTimes.filter((t) => t > lastCheckin && t <= now.getTime()).length;
}

// ── Main schedule ───────────────────────────────────────────────────────────

function plannedContent(
  iso: string,
  input: ReminderInput,
  checkedInToday: Set<string>,
  isToday: boolean,
): { vars: Record<string, string>; topicId: string; subjectId: string } | null {
  const sessions = (input.plan?.sessions ?? []).filter(
    (s) => s.date === iso && s.status !== 'DONE' && !(isToday && checkedInToday.has(s.topicId)),
  );
  if (!sessions.length) return null;
  const first = sessions[0];
  // Session titles look like "Physics — Kinematics"; use them if the topic was since removed.
  const [titleSubject, titleTopic] = first.title.split(' — ');
  const topic = shortTopicName(input.topicNames.get(first.topicId) ?? titleTopic ?? first.title);
  const subject = input.subjectNames.get(first.subjectId) ?? titleSubject ?? 'revision';
  const extra = sessions.length - 1;
  return {
    vars: { topic, subject, more: extra > 0 ? ` ${extra} more planned too.` : '' },
    topicId: first.topicId,
    subjectId: first.subjectId,
  };
}

/** True when the plan covers this date but schedules nothing on it (a rest day). */
function isPlanRestDay(iso: string, plan: WeeklyPlan | null): boolean {
  if (!plan || !plan.sessions.length) return false;
  const dates = plan.sessions.map((s) => s.date);
  const earliest = dates.reduce((a, b) => (a < b ? a : b));
  const first = plan.planStart && plan.planStart < earliest ? plan.planStart : earliest;
  const last = dates.reduce((a, b) => (a > b ? a : b));
  if (iso < first || iso > last) return false;
  return !plan.sessions.some((s) => s.date === iso);
}

/**
 * Builds the next WINDOW_DAYS of main reminders. Assumes no check-ins happen after `now`
 * (a check-in triggers a rebuild), so back-off is simulated forward: a student who stops
 * opening the app gets 2 daily reminders, then every other day, then silence when the
 * window runs out. That silence is deliberate.
 */
export function buildReminderSchedule(input: ReminderInput): ReminderSlot[] {
  const { now, attempts, plan, examDates } = input;
  if (remindersAreOver(examDates, now)) return [];

  const usual = learnUsualMinutes(attempts, now);
  const fireMinutes = input.atMinutes ?? usual;
  const lastExam = lastExamISO(examDates);
  const today = startOfDay(now);
  const todayISO = toISODate(today);
  const checkedInToday = new Set(
    attempts.filter((a) => toISODate(new Date(a.ts)) === todayISO).map((a) => a.topicId),
  );
  const checkedInAnyToday = checkedInToday.size > 0;

  let ignored = ignoredSinceLastCheckin(input.sentTimes, attempts, now);
  const lastCheckin = attempts.reduce((m, a) => Math.max(m, a.ts), 0);
  const lastSent = input.sentTimes.filter((t) => t > lastCheckin && t <= now.getTime()).sort((a, b) => b - a)[0];
  let lastSlotDay: number | null = lastSent !== undefined ? dayDiff(today, new Date(lastSent)) : null;

  const slots: ReminderSlot[] = [];
  for (let d = 0; d < WINDOW_DAYS; d++) {
    const day = addDays(today, d);
    const iso = toISODate(day);
    if (lastExam && iso >= lastExam) break; // last reminder = the evening before the last exam

    const fireAt = new Date(day);
    fireAt.setHours(Math.floor(fireMinutes / 60), fireMinutes % 60, 0, 0);
    if (fireAt.getTime() <= now.getTime()) continue;
    if (d === 0 && checkedInAnyToday) continue;
    if (isPlanRestDay(iso, plan)) continue;
    if (ignored >= BACKOFF_AFTER && lastSlotDay !== null && d - lastSlotDay < 2) continue;

    const backoff = ignored === BACKOFF_AFTER;
    const seed = dayDiff(new Date(2026, 0, 1), day);
    let title: string;
    let body: string;
    let data: ReminderData = { type: 'reminder' };

    const planned = plannedContent(iso, input, checkedInToday, d === 0);
    if (planned) {
      const vars = { ...planned.vars, when: fireMinutes >= 17 * 60 ? 'Tonight' : 'Today' };
      const msg = pick(input.blurt ? BLURT_PLANNED_REMINDERS : PLANNED_REMINDERS, seed);
      title = fill(msg.title, vars);
      body = backoff ? BACKOFF_REMINDER.body : fill(msg.body, vars);
      data = { type: 'reminder', topicId: planned.topicId, subjectId: planned.subjectId };
    } else {
      const msg = backoff ? BACKOFF_REMINDER : pick(GENERIC_REMINDERS, seed);
      title = msg.title;
      body = msg.body;
    }

    slots.push({ date: fireAt, title, body, data, backoff });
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
  const usual = learnUsualMinutes(input.attempts, input.now);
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
 * Weekly summary computed fresh from local attempts for the Mon–Sun week the
 * notification lands in. Rebuilt on every app open and check-in, and check-ins only
 * happen in-app, so the numbers are current when it fires.
 * Zero week → a kind "fresh start" message; never "0 check-ins… keep the momentum going".
 * Returns null on or after the day of the last exam.
 */
export function buildWeeklySummary(
  attempts: PracticeAttempt[],
  now: Date,
  examDates?: ExamDate[],
): ScheduledMessage | null {
  const date = nextWeeklySummaryDate(now);
  const last = lastExamISO(examDates);
  if (last && toISODate(date) >= last) return null;

  const start = weekStartOf(date).getTime();
  const stats = computeWeeklyStats(attempts, { start, end: date.getTime() });
  const seed = Math.round(start / (7 * DAY_MS));
  const plural = (n: number) => (n === 1 ? '' : 's');
  const vars = {
    checkins: String(stats.checkins),
    s: plural(stats.checkins),
    topics: String(stats.topicsRevised),
    ts: plural(stats.topicsRevised),
    green: String(stats.turnedGreen.length),
    gs: plural(stats.turnedGreen.length),
  };

  if (stats.checkins === 0) {
    const msg = pick(WEEKLY_FRESH_START, seed);
    return { date, title: msg.title, body: msg.body, data: { type: 'weekly' } };
  }
  const pool = stats.turnedGreen.length > 0 ? WEEKLY_SUMMARY_GREEN : WEEKLY_SUMMARY;
  const msg = pick(pool, seed);
  return { date, title: fill(msg.title, vars), body: fill(msg.body, vars), data: { type: 'weekly' } };
}
