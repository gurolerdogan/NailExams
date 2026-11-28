import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { loadPlan } from '../storage/planStorage';
import { loadProfile, loadSubjects, loadTopics } from '../storage/nailexamsStorage';
import { loadAttempts } from '../storage/practiceStorage';
import {
  loadNotifSettings,
  loadReminderState,
  saveReminderState,
} from '../storage/notificationStorage';
import { getActiveUserId } from '../storage/userScope';
import { EXTRA_REMINDERS } from '../../notifications/messages';
import {
  buildReminderSchedule,
  buildWeeklySummary,
  examsAreOver,
  learnUsualMinutes,
  type ReminderData,
} from './reminderSchedule';

// ── Notification identifiers ───────────────────────────────────────────────────
const MAIN_PREFIX     = 'ne-main-';                // ne-main-0 … ne-main-9 (rolling one-shots)
const EXTRA_ID        = 'ne-extra-reminder';
const WEEKLY_ID       = 'ne-weekly-summary';
/** Pre-1.8 ids: always cancelled so upgraded installs stop the frozen 6pm DAILY and 9pm nudge. */
const LEGACY_IDS      = ['ne-mandatory-reminder', 'ne-streak-nudge'];

function isOurs(id: string): boolean {
  return id.startsWith(MAIN_PREFIX) || id === EXTRA_ID || id === WEEKLY_ID || LEGACY_IDS.includes(id);
}

async function cancelWhere(pred: (id: string) => boolean): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => pred(n.identifier))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch { /* non-critical */ }
}

async function canSchedule(): Promise<boolean> {
  if (!getActiveUserId()) return false; // logged out / deleted account: no reminders
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

function content(title: string, body: string, data: ReminderData) {
  return { title, body, data, sound: true };
}

// Serialise rebuilds: app open, background, check-in and Settings can all fire together.
let chain: Promise<void> = Promise.resolve();
function serial(task: () => Promise<void>): Promise<void> {
  chain = chain.then(task, task);
  return chain;
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Cancels every NailExams reminder (logout). */
export function cancelAllReminders(): Promise<void> {
  return serial(() => cancelWhere(isOurs));
}

/**
 * Rebuilds the main "kind rhythm" reminders (rolling one-shot DATE triggers for the next
 * 10 days) and the user's extra DAILY reminder. Safe to call often: on app open,
 * on background, after every check-in and after a Settings change.
 * Schedule rules live in reminderSchedule.ts (pure, unit-tested).
 */
export function scheduleStudyReminder(): Promise<void> {
  return serial(async () => {
    try {
      // Not signed in yet (cold start before auth resolves) or no permission: leave the
      // existing schedule alone. Sign-out clears it via cancelAllReminders().
      if (!(await canSchedule())) return;
      const now = new Date();
      const [settings, attempts, plan, topics, subjects, profile, state] = await Promise.all([
        loadNotifSettings(), loadAttempts(), loadPlan(), loadTopics(), loadSubjects(),
        loadProfile(), loadReminderState(),
      ]);

      // Reminders whose time has passed since the last rebuild were delivered.
      const delivered = state.pending.filter((t) => t <= now.getTime());
      const sent = [...new Set([...state.sent, ...delivered])];

      const slots = settings.mainEnabled
        ? buildReminderSchedule({
            now,
            attempts,
            plan,
            topicNames: new Map(topics.map((t) => [t.id, t.name])),
            subjectNames: new Map(subjects.map((s) => [s.id, s.name])),
            examDates: profile?.examDates,
            sentTimes: sent,
          })
        : [];

      await cancelWhere((id) => id.startsWith(MAIN_PREFIX) || id === EXTRA_ID || LEGACY_IDS.includes(id));

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        await Notifications.scheduleNotificationAsync({
          identifier: `${MAIN_PREFIX}${i}`,
          content: content(s.title, s.body, s.data),
          trigger: { type: SchedulableTriggerInputTypes.DATE, date: s.date },
        });
      }
      await saveReminderState({ sent, pending: slots.map((s) => s.date.getTime()) });

      // ── Extra reminder — daily repeating at the user-chosen time ──────────────
      const usual = learnUsualMinutes(attempts, now);
      const sameAsMain =
        settings.mainEnabled && settings.extraHour * 60 + settings.extraMinute === usual;
      if (settings.extraEnabled && !sameAsMain && !examsAreOver(profile?.examDates, now)) {
        const msg = EXTRA_REMINDERS[0];
        await Notifications.scheduleNotificationAsync({
          identifier: EXTRA_ID,
          content: content(msg.title, msg.body, { type: 'extra' }),
          trigger: {
            type: SchedulableTriggerInputTypes.DAILY,
            hour: settings.extraHour,
            minute: settings.extraMinute,
          },
        });
      }

      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log(
          `[NailExams] Scheduled ${slots.length} main reminder(s)` +
            ` | usual=${Math.floor(usual / 60)}:${String(usual % 60).padStart(2, '0')}` +
            ` | extra=${settings.extraEnabled ? `${settings.extraHour}:${String(settings.extraMinute).padStart(2, '0')}` : 'off'}`,
          slots.map((s) => `${s.date.toLocaleString()} ${s.title}${s.backoff ? ' [backoff]' : ''}`),
        );
      }
    } catch (e) {
      if (__DEV__) console.warn('[NailExams] scheduleStudyReminder failed', e); // eslint-disable-line no-console
    }
  });
}

/**
 * Weekly summary: one-shot, next Sunday 8pm, computed fresh from local attempts every
 * time it is rebuilt. A zero week gets a "fresh start" message; nothing after the last exam.
 */
export function scheduleWeeklySummary(): Promise<void> {
  return serial(async () => {
    try {
      if (!(await canSchedule())) return;
      const [attempts, profile] = await Promise.all([loadAttempts(), loadProfile()]);
      const summary = buildWeeklySummary(attempts, new Date(), profile?.examDates);

      await cancelWhere((id) => id === WEEKLY_ID);
      if (!summary) return;
      await Notifications.scheduleNotificationAsync({
        identifier: WEEKLY_ID,
        content: content(summary.title, summary.body, summary.data),
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: summary.date },
      });
    } catch (e) {
      if (__DEV__) console.warn('[NailExams] scheduleWeeklySummary failed', e); // eslint-disable-line no-console
    }
  });
}

/** Rebuild everything. */
export function rescheduleAll(): Promise<void> {
  return Promise.all([scheduleStudyReminder(), scheduleWeeklySummary()]).then(() => undefined);
}
