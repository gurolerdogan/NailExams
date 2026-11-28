import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { loadPlan } from '../storage/planStorage';
import { loadTopics } from '../storage/nailexamsStorage';
import { loadAttempts } from '../storage/practiceStorage';
import { loadNotifSettings } from '../storage/notificationStorage';
import { computeStreak } from '../../utils/streak';
import { PLAN_REMINDERS, GENERIC_REMINDERS, WEEKLY_SUMMARY } from '../../notifications/messages';
import type { NotificationMessage } from '../../notifications/messages';

// ── Notification identifiers ───────────────────────────────────────────────────
const MANDATORY_ID    = 'ne-mandatory-reminder';
const EXTRA_ID        = 'ne-extra-reminder';
const STREAK_NUDGE_ID = 'ne-streak-nudge';
const WEEKLY_ID       = 'ne-weekly-summary';

const MANDATORY_HOUR:   number = 18;
const MANDATORY_MINUTE: number = 0;

// ── Helpers ───────────────────────────────────────────────────────────────────

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function applyTemplate(msg: NotificationMessage, count: number) {
  const s = count === 1 ? '' : 's';
  return {
    title: msg.title,
    body: msg.body.replace('{count}', String(count)).replace('{s}', s),
  };
}

async function cancelById(id: string): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    if (scheduled.some((n) => n.identifier === id)) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  } catch { /* swallow — non-critical */ }
}

async function buildReminderContent(): Promise<{ title: string; body: string }> {
  const [plan, topics] = await Promise.all([loadPlan(), loadTopics()]);
  const todayISO = toISODate(new Date());

  if (plan && plan.sessions.length > 0) {
    const topicConf = new Map(topics.map((t) => [t.id, t.confidence ?? 0]));
    const uncheckedToday = plan.sessions.filter(
      (s) => s.date === todayISO && (topicConf.get(s.topicId) ?? 0) === 0,
    );
    if (uncheckedToday.length > 0) {
      return applyTemplate(pickRandom(PLAN_REMINDERS), uncheckedToday.length);
    }
  }
  const msg = pickRandom(GENERIC_REMINDERS);
  return { title: msg.title, body: msg.body };
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/**
 * Schedules all daily reminders. Safe to call on every app open.
 *
 * Mandatory 6pm and user extra use DAILY repeating triggers — they fire every
 * day at the set time without requiring the app to reopen and reschedule.
 *
 * Weekly summary remains one-shot (content depends on live data). The 9pm streak nudge was removed.
 */
export async function scheduleStudyReminder(): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const settings = await loadNotifSettings();
    const content = await buildReminderContent();

    // ── Mandatory 6pm — daily repeating ──────────────────────────────────────
    await cancelById(MANDATORY_ID);
    await Notifications.scheduleNotificationAsync({
      identifier: MANDATORY_ID,
      content: { title: content.title, body: content.body, sound: true },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour: MANDATORY_HOUR,
        minute: MANDATORY_MINUTE,
      },
    });

    // ── Extra reminder — daily repeating at user-chosen time ──────────────────
    await cancelById(EXTRA_ID);
    if (settings.extraEnabled) {
      const isDuplicate =
        settings.extraHour === MANDATORY_HOUR && settings.extraMinute === MANDATORY_MINUTE;
      if (!isDuplicate) {
        await Notifications.scheduleNotificationAsync({
          identifier: EXTRA_ID,
          content: { title: content.title, body: content.body, sound: true },
          trigger: {
            type: SchedulableTriggerInputTypes.DAILY,
            hour: settings.extraHour,
            minute: settings.extraMinute,
          },
        });
      }
    }

    // ── 9pm streak nudge: REMOVED (founder decision 2026-11-29) ─────────────
    // Loss-aversion copy ("Don't break your streak!") is not OK for minors under the
    // UK Children's Code. Still cancel it so nudges scheduled by older builds stop firing.
    await cancelById(STREAK_NUDGE_ID);

    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log(
        `[NailExams] Scheduled: mandatory=daily@18:00 | extra=${settings.extraEnabled ? `daily@${settings.extraHour}:${String(settings.extraMinute).padStart(2,'0')}` : 'off'}`,
      );
    }
  } catch (e) {
    if (__DEV__) console.warn('[NailExams] scheduleStudyReminder failed', e); // eslint-disable-line no-console
  }
}

export async function scheduleWeeklySummary(): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const now = new Date();
    const next = new Date(now);
    const dow = now.getDay();
    const daysUntilSunday = dow === 0 ? 7 : 7 - dow;
    next.setDate(now.getDate() + daysUntilSunday);
    next.setHours(20, 0, 0, 0);

    const attempts = await loadAttempts();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    weekStart.setHours(0, 0, 0, 0);
    const weekCheckins = attempts.filter((a) => a.ts >= weekStart.getTime()).length;

    const plan = await loadPlan();
    const streak = plan ? computeStreak(plan.sessions) : 0;

    const s = weekCheckins === 1 ? '' : 's';
    const msg = pickRandom(WEEKLY_SUMMARY);
    const body = msg.body
      .replace('{checkins}', String(weekCheckins))
      .replace('{s}', s)
      .replace('{streak}', String(streak));

    await cancelById(WEEKLY_ID);
    await Notifications.scheduleNotificationAsync({
      identifier: WEEKLY_ID,
      content: { title: msg.title, body, sound: true },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: next,
      },
    });
  } catch (e) {
    if (__DEV__) console.warn('[NailExams] scheduleWeeklySummary failed', e); // eslint-disable-line no-console
  }
}
